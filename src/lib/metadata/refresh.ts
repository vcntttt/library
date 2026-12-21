import { buildMetadataPayload } from "@/lib/metadata/payload";
import type { MetadataDetails } from "@/lib/metadata/types";
import { mergeSeasons, totalEpisodesForSeasons } from "@/lib/season-progress";
import type { Obra, ObraSeason } from "@/lib/types";

interface ProgressValues {
	progressCurrent: number;
	progressTotal: number;
	progressSeasons: ObraSeason[];
}

// Parche con los datos nuevos del proveedor. Lo que el proveedor no entrega y lo personalizado se conservan.
export function buildMetadataRefreshPatch(
	obra: Obra,
	details: MetadataDetails,
) {
	return {
		title: details.title ?? obra.originalTitle ?? obra.title,
		creator: details.creator ?? obra.originalCreator,
		year: details.year ?? obra.originalYear,
		coverUrl: details.coverUrl ?? obra.originalCoverUrl,
		metadata: {
			...obra.metadata,
			...buildMetadataPayload(details, {
				initializeNotificationBaseline: false,
				previousMetadata: obra.metadata,
			}),
		},
	};
}

// Suma las temporadas y el total del proveedor sin perder lo avanzado ni reducir el total conocido.
export function mergeProviderProgress(
	values: ProgressValues,
	details: MetadataDetails,
): ProgressValues {
	const seasons = mergeSeasons(
		values.progressSeasons,
		details.seasonDetails ?? [],
	);
	return {
		progressCurrent: values.progressCurrent,
		progressTotal: Math.max(
			totalEpisodesForSeasons(seasons),
			details.episodes ?? 0,
			values.progressTotal,
		),
		progressSeasons: seasons.length > 0 ? seasons : values.progressSeasons,
	};
}
