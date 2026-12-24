import { api as convexApi } from "@convex/_generated/api";
import { useAuthToken } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Link2, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { buildCreateInput } from "@/components/add-obra/obra-draft";
import { useObraActions } from "@/components/obra-actions";
import { LinkObraDialog } from "@/components/reading/link-obra-dialog";
import { useCandidate } from "@/components/reading/reading-document-card";
import { SUGGESTION_GRID, SuggestionCard } from "@/components/suggestion-card";
import { fetchMetadataDetails } from "@/lib/metadata/client";
import type { ObraType } from "@/lib/types";

type Suggestion = FunctionReturnType<
	typeof convexApi.jellyfin.listSuggestions
>[number];

// Las series y películas de Jellyfin que aún no están en la biblioteca.
export function JellyfinSuggestions() {
	const items = useQuery(convexApi.jellyfin.listSuggestions, {});
	if (!items?.length) return null;

	return (
		<section className="space-y-3.5">
			<h2 className="font-serif text-lg font-medium tracking-tight sm:text-xl">
				En Jellyfin, sin agregar
			</h2>
			<div className={SUGGESTION_GRID}>
				{items.map((item) => (
					<SuggestionTile key={item._id} item={item} />
				))}
			</div>
		</section>
	);
}

function describeWatched(item: Suggestion) {
	if (!item.started) return "Sin empezar";
	if (item.kind === "movie") return item.played ? "Vista" : "A medias";
	return `${item.episodesWatched} de ${item.episodesTotal} capítulos`;
}

function SuggestionTile({ item }: { item: Suggestion }) {
	const type: ObraType = item.isAnime ? "anime" : item.kind;
	const candidate = useCandidate(item.title, type, item.year);
	const createObra = useMutation(convexApi.obras.create);
	const removeObra = useMutation(convexApi.obras.remove);
	const link = useMutation(convexApi.jellyfin.link);
	const token = useAuthToken();
	const { openAdd } = useObraActions();
	const [isBusy, setIsBusy] = useState(false);
	const [isLinking, setIsLinking] = useState(false);

	const searchOther = () =>
		openAdd({
			query: item.title,
			type,
			onAdded: (obraId) => void link({ id: item._id, obraId }),
		});

	// Crea la obra, la enlaza (el avance lo pone el servidor) y permite deshacer.
	const add = async () => {
		if (!candidate) return searchOther();
		setIsBusy(true);
		try {
			// Sin el detalle bastan los datos de la búsqueda.
			const details = await fetchMetadataDetails(type, candidate, {
				token,
			}).catch(() => undefined);
			const created = await createObra(
				buildCreateInput(
					{ type, selected: candidate, details: details ?? null },
					// El formato solo lo usan los libros.
					{ format: "ebook" },
					"backlog",
					"",
				),
			);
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
					onSelect: () => void add(),
					isAdd: true,
				}}
			/>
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
