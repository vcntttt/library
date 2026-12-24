import { api as convexApi } from "@convex/_generated/api";
import { useAuthToken } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Image, Link2, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { buildCreateInput } from "@/components/add-obra/obra-draft";
import { CoverPickerDialog } from "@/components/cover-picker-dialog";
import { useObraActions } from "@/components/obra-actions";
import { LinkObraDialog } from "@/components/reading/link-obra-dialog";
import { useCandidate } from "@/components/reading/reading-document-card";
import { SuggestionCard } from "@/components/suggestion-card";
import { fetchMetadataDetails } from "@/lib/metadata/client";
import type { MetadataSearchResult } from "@/lib/metadata/types";
import type { ObraType } from "@/lib/types";

type Suggestion = FunctionReturnType<
	typeof convexApi.videos.listSuggestions
>[number];

const watchedDay = new Intl.DateTimeFormat("es-CL", {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "America/Santiago",
});

function describeWatched(item: Suggestion) {
	if (!item.started) return "Sin empezar";
	const on = item.watchedAt ? ` el ${watchedDay.format(item.watchedAt)}` : "";
	if (item.kind === "movie") {
		return `${item.played ? "Vista" : "A medias"}${on}`;
	}
	// Sin lista de episodios no hay cuenta que mostrar.
	if (!item.episodesTotal) return `Vista por última vez${on}`;
	return `${item.episodesWatched} de ${item.episodesTotal} capítulos`;
}

// La ficha de TMDB ya identificada, que se usa tal cual. El anime se busca en AniList.
function knownCandidate(
	item: Suggestion,
	type: ObraType,
): MetadataSearchResult | undefined {
	if (type === "anime" || !("coverUrl" in item) || !item.tmdbId) return;
	const { tmdbId: id, title, year, coverUrl } = item;
	return { source: "tmdb", id, title, year, coverUrl };
}

// Una serie o película de Jellyfin o Stremio que aún no está en la biblioteca.
export function VideoTile({ item }: { item: Suggestion }) {
	const type: ObraType = item.isAnime ? "anime" : item.kind;
	const known = knownCandidate(item, type);
	const searched = useCandidate(known ? { title: "" } : item, type);
	const found = known ?? searched;
	const [coverUrl, setCoverUrl] = useState<string>();
	const [isPickingCover, setIsPickingCover] = useState(false);
	const candidate = found && { ...found, coverUrl: coverUrl ?? found.coverUrl };
	const createObra = useMutation(convexApi.obras.create);
	const removeObra = useMutation(convexApi.obras.remove);
	const link = useMutation(convexApi.videos.link);
	const token = useAuthToken();
	const { openAdd } = useObraActions();
	const [isBusy, setIsBusy] = useState(false);
	const [isLinking, setIsLinking] = useState(false);

	// Crea la obra, la enlaza (el avance lo pone el servidor) y permite deshacer.
	const addResult = async (selected: MetadataSearchResult) => {
		setIsBusy(true);
		try {
			// Sin el detalle bastan los datos de la búsqueda.
			const details = await fetchMetadataDetails(type, selected, {
				token,
			}).catch(() => undefined);
			const created = await createObra({
				...buildCreateInput(
					{ type, selected, details: details ?? null },
					// El formato solo lo usan los libros.
					{ format: "ebook" },
					"backlog",
					"",
				),
				// La portada del resultado es la que se vio al elegirlo.
				...(selected.coverUrl && { coverUrl: selected.coverUrl }),
			});
			await link({ id: item._id, obraId: created.id });
			toast.success(`«${created.title}» ya está en tu biblioteca`, {
				action: {
					label: "Deshacer",
					onClick: () => void removeObra({ id: created.id }),
				},
			});
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "No se pudo completar.",
			);
		}
		setIsBusy(false);
	};

	const searchOther = () =>
		openAdd({
			query: item.title,
			type,
			onPick: addResult,
			onAdded: (obraId) => void link({ id: item._id, obraId }),
		});

	const add = () => (candidate ? void addResult(candidate) : searchOther());

	return (
		<>
			<SuggestionCard
				title={candidate?.title ?? item.title}
				creator={candidate?.creator}
				coverUrl={candidate?.coverUrl}
				isSearchingCover={candidate === undefined}
				status={describeWatched(item)}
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
				]}
				primary={{
					label: candidate === null ? "Buscar" : "Agregar",
					isBusy: isBusy || candidate === undefined,
					onSelect: add,
					isAdd: true,
				}}
			/>
			{isPickingCover && (
				<CoverPickerDialog
					type={type}
					title={candidate?.title ?? item.title}
					tmdbId={known?.id}
					onClose={() => setIsPickingCover(false)}
					onSelect={(url) => {
						setCoverUrl(url);
						setIsPickingCover(false);
					}}
				/>
			)}
			{isLinking && (
				<LinkObraDialog
					title={item.title}
					types={new Set<ObraType>([item.kind, "anime"])}
					onClose={() => setIsLinking(false)}
					onSelect={(obraId) => {
						setIsLinking(false);
						void link({ id: item._id, obraId });
					}}
				/>
			)}
		</>
	);
}
