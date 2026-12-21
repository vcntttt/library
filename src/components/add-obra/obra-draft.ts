import { buildMetadataPayload } from "@/lib/metadata/payload";
import type {
	MetadataDetails,
	MetadataSearchResult,
} from "@/lib/metadata/types";
import { getProgressTotalFromMetadata } from "@/lib/progress";
import type {
	CreateObraInput,
	ObraFormat,
	ObraStatus,
	ObraType,
} from "@/lib/types";

// Lo que la persona cambió a mano. Un campo ausente sigue al proveedor, también si su detalle llega después.
export interface ObraDraft {
	format: ObraFormat;
	title?: string;
	creator?: string;
	year?: string;
	total?: string;
}

export interface ObraSource {
	type: ObraType;
	selected: MetadataSearchResult | null;
	details: MetadataDetails | null;
}

export function resolveDraft(
	{ type, selected, details }: ObraSource,
	draft: ObraDraft,
) {
	const totalFrom = (source: MetadataDetails | MetadataSearchResult | null) =>
		getProgressTotalFromMetadata(
			type,
			buildMetadataPayload(source),
			draft.format,
		);
	return {
		format: type === "book" ? draft.format : undefined,
		title: draft.title ?? (details?.title || selected?.title || ""),
		creator: draft.creator ?? (details?.creator || selected?.creator || ""),
		year: draft.year ?? String(details?.year ?? selected?.year ?? ""),
		total:
			draft.total ?? String(totalFrom(details) || totalFrom(selected) || ""),
	};
}

export function buildCreateInput(
	source: ObraSource,
	draft: ObraDraft,
	status: ObraStatus,
	manualSourceUrl: string,
): CreateObraInput {
	const { type, selected, details } = source;
	const values = resolveDraft(source, draft);
	const year = Number.parseInt(values.year, 10);
	const total = Number.parseInt(values.total, 10);

	return {
		type,
		status,
		format: values.format,
		title: values.title.trim(),
		creator: values.creator.trim() || undefined,
		year: Number.isFinite(year) ? year : undefined,
		sourceUrl:
			details?.canonicalUrl ||
			selected?.canonicalUrl ||
			manualSourceUrl ||
			undefined,
		external: selected
			? { source: selected.source, id: selected.id }
			: undefined,
		metadata: buildMetadataPayload(details ?? selected),
		coverUrl: details?.coverUrl ?? selected?.coverUrl,
		progress: type !== "movie" && total > 0 ? { current: 0, total } : undefined,
		progressSeasons:
			type === "series" || type === "anime"
				? (details?.seasonDetails ?? selected?.seasonDetails)
				: undefined,
	};
}
