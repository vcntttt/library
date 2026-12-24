import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useAuthToken } from "@convex-dev/auth/react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { BookOpen, Copy, Image, Link2, Search, Unlink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { ContextAction } from "@/components/action-context-menu";
import { buildCreateInput } from "@/components/add-obra/obra-draft";
import { CoverPickerDialog } from "@/components/cover-picker-dialog";
import { useObraActions } from "@/components/obra-actions";
import { LinkObraDialog } from "@/components/reading/link-obra-dialog";
import {
	describeReading,
	type ReadingDocumentView,
	useCandidate,
} from "@/components/reading/reading-document-card";
import { SUGGESTION_GRID, SuggestionCard } from "@/components/suggestion-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { VideoTile } from "@/components/video-tile";
import { copyText } from "@/lib/clipboard";
import { fetchMetadataDetails } from "@/lib/metadata/client";
import type { MetadataSearchResult } from "@/lib/metadata/types";
import { datesForStatus } from "@/lib/reading/dates";
import { parseFileName } from "@/lib/reading/matching";
import type { Obra } from "@/lib/types";

// Todo lo que KOReader, Jellyfin y Stremio encontraron y falta agregar a la biblioteca.
export function Inbox() {
	const documents = useQuery(convexApi.reading.listDocuments, { limit: 100 });
	const obras = useQuery(convexApi.obras.list, { limit: 500 });
	const videos = useQuery(convexApi.videos.listSuggestions, {});
	const stremio = useQuery(convexApi.stremio.status);
	const [onlyUnlinked, setOnlyUnlinked] = useState(true);
	const unlinkedCount =
		documents &&
		videos &&
		documents.filter((document) => !document.obraId).length + videos.length;
	const visible = documents?.filter(
		(document) => !onlyUnlinked || !document.obraId,
	);

	return (
		<section className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<span className="text-sm text-muted-foreground">
					{unlinkedCount ?? "…"} sin agregar
				</span>
				<Button
					variant="outline"
					size="sm"
					onClick={() => setOnlyUnlinked((current) => !current)}
				>
					{onlyUnlinked ? "Ver todos" : "Ver solo pendientes"}
				</Button>
			</div>

			{stremio?.lastError && (
				<p role="alert" className="text-sm text-destructive">
					Stremio: {stremio.lastError}
				</p>
			)}

			{visible === undefined || videos === undefined || obras === undefined ? (
				<div className={SUGGESTION_GRID}>
					{["a", "b", "c", "d", "e"].map((key) => (
						<Skeleton key={key} className="aspect-[2/3]" />
					))}
				</div>
			) : visible.length + videos.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Todo lo que leíste y viste ya está en tu biblioteca.
				</p>
			) : (
				<div className={SUGGESTION_GRID}>
					{videos.map((item) => (
						<VideoTile key={item._id} item={item} />
					))}
					{visible.map((document) =>
						document.obraId ? (
							<LinkedTile
								key={document._id}
								document={document}
								obra={obras.find((obra) => obra.id === document.obraId)}
							/>
						) : (
							<PendingTile key={document._id} document={document} />
						),
					)}
				</div>
			)}
		</section>
	);
}

// Crea la obra con el estado y las fechas de KOReader, la enlaza y permite deshacer.
function useAddFromReading() {
	const createObra = useMutation(convexApi.obras.create);
	const updateObra = useMutation(convexApi.obras.update);
	const removeObra = useMutation(convexApi.obras.remove);
	const linkDocument = useMutation(convexApi.reading.linkDocument);
	const token = useAuthToken();

	return async (
		{ _id: id, reading }: ReadingDocumentView,
		result: MetadataSearchResult,
	) => {
		const status = reading?.completed
			? "finished"
			: (reading?.percent ?? 0) >= 0.02
				? "in-progress"
				: "backlog";
		// Sin el detalle bastan los datos de la búsqueda.
		const details = await fetchMetadataDetails("book", result, {
			token,
		}).catch(() => undefined);
		const dates = datesForStatus(status, reading);
		const created = await createObra({
			...buildCreateInput(
				{ type: "book", selected: result, details: details ?? null },
				{ format: "ebook" },
				status,
				"",
			),
			// La portada del resultado es la que se vio al elegirlo.
			...(result.coverUrl && { coverUrl: result.coverUrl }),
			...dates,
		});
		// Crear una obra terminada fecha hoy por defecto: si no se sabe cuándo, queda vacío.
		if (status === "finished" && !dates.finishedAt) {
			await updateObra({ id: created.id, patch: { finishedAt: null } });
		}
		await linkDocument({ id, obraId: created.id });
		toast.success(`«${created.title}» ya está en tu biblioteca`, {
			action: {
				label: "Deshacer",
				onClick: () => void removeObra({ id: created.id }),
			},
		});
	};
}

// El enlace y sus errores, comunes a los libros pendientes y a los ya agregados.
function useDocumentLink(id: Id<"readingDocuments">) {
	const linkDocument = useMutation(convexApi.reading.linkDocument);
	const [isBusy, setIsBusy] = useState(false);
	const run = async (action: () => Promise<unknown>) => {
		setIsBusy(true);
		try {
			await action();
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "No se pudo completar.",
			);
		}
		setIsBusy(false);
	};
	const link = (obraId: Id<"obras"> | null) =>
		run(() => linkDocument({ id, obraId }));
	return { isBusy, run, link };
}

function copyPathAction(sourcePath: string): ContextAction {
	return {
		label: "Copiar ruta del archivo",
		icon: Copy,
		onSelect: () => void copyText(sourcePath, "Ruta copiada"),
	};
}

// Un libro que ya está en la biblioteca: muestra su obra y permite abrirla o desvincularla.
function LinkedTile({
	document,
	obra,
}: {
	document: ReadingDocumentView;
	obra?: Obra;
}) {
	const { isBusy, link } = useDocumentLink(document._id);
	const navigate = useNavigate();
	const openObra = () =>
		obra && void navigate({ to: "/obra/$obraId", params: { obraId: obra.id } });

	return (
		<SuggestionCard
			title={obra?.customTitle ?? obra?.title ?? document.title}
			creator={obra?.customCreator ?? obra?.creator}
			coverUrl={obra?.customCoverUrl ?? obra?.coverUrl}
			isSearchingCover={false}
			status={describeReading(document.reading)}
			actions={[
				{ label: "Abrir obra", icon: BookOpen, onSelect: openObra },
				{ label: "Desvincular", icon: Unlink, onSelect: () => void link(null) },
				copyPathAction(document.sourcePath),
			]}
			primary={{
				label: "Abrir obra",
				isBusy,
				onSelect: openObra,
				isAdd: false,
			}}
		/>
	);
}

// Un libro pendiente: agregarlo de un clic, buscar otra edición o decir cuál es.
function PendingTile({ document }: { document: ReadingDocumentView }) {
	const { sourcePath, reading } = document;
	const file = parseFileName(sourcePath);
	const author = document.author ?? file.author;
	const found = useCandidate({ title: file.title, author });
	const [coverUrl, setCoverUrl] = useState<string>();
	const [isPickingCover, setIsPickingCover] = useState(false);
	const candidate = found && { ...found, coverUrl: coverUrl ?? found.coverUrl };
	const { isBusy, run, link } = useDocumentLink(document._id);
	const addObra = useAddFromReading();
	const { openAdd } = useObraActions();
	const [isLinking, setIsLinking] = useState(false);

	// La edición elegida entra igual que la sugerida: estado, fechas y enlace ya se saben.
	const searchOther = () =>
		openAdd({
			query: file.title,
			onPick: (result) => run(() => addObra(document, result)),
			dates: reading,
			onAdded: (added) => void link(added),
		});

	return (
		<>
			<SuggestionCard
				title={candidate?.title ?? file.title}
				creator={candidate?.creator ?? author}
				coverUrl={candidate?.coverUrl}
				isSearchingCover={candidate === undefined}
				status={describeReading(reading)}
				actions={[
					{
						label: "Cambiar portada…",
						icon: Image,
						onSelect: () => setIsPickingCover(true),
					},
					{
						label: "Buscar otra edición…",
						icon: Search,
						onSelect: searchOther,
					},
					{
						label: "Ya está en mi biblioteca…",
						icon: Link2,
						onSelect: () => setIsLinking(true),
					},
					copyPathAction(sourcePath),
				]}
				primary={{
					label: candidate === null ? "Buscar" : "Agregar",
					isBusy: isBusy || candidate === undefined,
					onSelect: () =>
						candidate
							? void run(() => addObra(document, candidate))
							: searchOther(),
					isAdd: true,
				}}
			/>
			{isPickingCover && (
				<CoverPickerDialog
					type="book"
					query={[candidate?.title ?? file.title, author]
						.filter(Boolean)
						.join(" ")}
					onClose={() => setIsPickingCover(false)}
					onSelect={(url) => {
						setCoverUrl(url);
						setIsPickingCover(false);
					}}
				/>
			)}
			{isLinking && (
				<LinkObraDialog
					title={file.title}
					onClose={() => setIsLinking(false)}
					onSelect={(obraId) => {
						setIsLinking(false);
						void link(obraId);
					}}
				/>
			)}
		</>
	);
}
