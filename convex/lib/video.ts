import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { normalizeTitle } from "./obras";
import { mergeImportedProgress } from "./stremio";

/** Una serie o película detectada en Jellyfin o Stremio. */
export const videoFields = {
	title: v.string(),
	originalTitle: v.optional(v.string()),
	year: v.optional(v.number()),
	tmdbId: v.optional(v.string()),
	isAnime: v.boolean(),
	ended: v.boolean(),
	started: v.boolean(),
	// Visto entero; solo lo usan las películas.
	played: v.boolean(),
	episodesTotal: v.number(),
	episodesWatched: v.number(),
	// La última vez que se vio.
	watchedAt: v.optional(v.number()),
};

// Los enlaces antiguos pueden apuntar a obras ya borradas. Solo los verificados
// se excluyen de la Bandeja por índice y se deshacen al eliminar la obra.
export function videoLink(obraId?: Id<"obras">) {
	return { obraId, linkVerified: obraId ? (true as const) : undefined };
}

export type VideoItem = {
	kind: "series" | "movie";
	title: string;
	originalTitle?: string;
	year?: number;
	tmdbId?: string;
	isAnime: boolean;
	ended: boolean;
	started: boolean;
	played: boolean;
	episodesTotal: number;
	episodesWatched: number;
	watchedAt?: number;
};

export async function applyVideoProgress(
	ctx: MutationCtx,
	obra: Doc<"obras">,
	item: VideoItem,
) {
	const patch = getVideoPatch(obra, item, Date.now());
	if (patch) await ctx.db.patch(obra._id, patch);
}

const localDay = new Intl.DateTimeFormat("en-CA", {
	timeZone: "America/Santiago",
});

// El día en Chile, al mediodía UTC como las demás fechas: verlo de noche no lo pasa al siguiente.
function toDay(timestamp: number) {
	return Date.parse(`${localDay.format(timestamp)}T12:00:00Z`);
}

/** La obra que sin duda es este título: mismo id de TMDB o, si no, el único con el mismo nombre. */
export function findObraForVideo(
	item: VideoItem,
	obras: Doc<"obras">[],
) {
	const candidates = obras.filter((obra) =>
		item.kind === "movie"
			? obra.type === "movie" || obra.type === "anime"
			: obra.type === "series" || obra.type === "anime",
	);
	const byTmdb = candidates.find(
		(obra) =>
			obra.externalSource === "tmdb" &&
			obra.externalId === item.tmdbId &&
			(obra.type === item.kind || obra.type === "anime"),
	);
	if (byTmdb) return byTmdb;
	const titles = new Set(
		[item.title, item.originalTitle ?? ""].filter(Boolean).map(normalizeTitle),
	);
	const byTitle = candidates.filter((obra) =>
		[obra.title, obra.customTitle ?? ""].some((title) =>
			titles.has(normalizeTitle(title)),
		),
	);
	return byTitle.length === 1 ? byTitle[0] : undefined;
}

/** Lo que cambia en la obra por lo visto, con la fecha en que se vio; `null` si nada. El avance nunca retrocede. */
export function getVideoPatch(
	obra: Doc<"obras">,
	item: VideoItem,
	now: number,
) {
	if (!item.started) return null;
	const patch: Partial<Doc<"obras">> = {};
	const isSeries = item.kind === "series";
	// Sin lista de episodios no se sabe cuánto va: no se toca el avance.
	const counted = isSeries && item.episodesTotal > 0;
	const watchedOn = toDay(item.watchedAt ?? now);
	const progress = mergeImportedProgress(
		obra.progressCurrent,
		obra.progressTotal,
		counted ? item.episodesWatched : undefined,
		counted ? item.episodesTotal : undefined,
	);
	if (progress.current !== obra.progressCurrent) {
		patch.progressCurrent = progress.current;
	}
	if (progress.total !== obra.progressTotal) {
		patch.progressTotal = progress.total;
	}
	// AniList ficha cada temporada aparte: sus temporadas no sirven para el total de Jellyfin.
	const seasonsTotal = obra.progressSeasons?.reduce(
		(total, season) => total + season.episodeCount,
		0,
	);
	if (counted && seasonsTotal && seasonsTotal !== progress.total) {
		patch.progressSeasons = undefined;
	}

	const finished = isSeries
		? counted &&
			item.ended &&
			item.episodesWatched >= item.episodesTotal &&
			(progress.current ?? 0) >= (progress.total ?? 0)
		: item.played;
	// Pausada, abandonada o terminada son decisiones de la persona: no se pisan.
	if (obra.status === "backlog" || obra.status === "in-progress") {
		const status = finished ? "finished" : "in-progress";
		if (status !== obra.status) {
			patch.status = status;
			patch.startedAt = obra.startedAt ?? watchedOn;
			if (finished) {
				patch.finishedAt = obra.finishedAt ?? watchedOn;
				if (!obra.reviewStatus) {
					patch.reviewStatus = obra.review ? "completed" : "pending";
					if (!obra.review) patch.reviewRequestedAt = now;
				}
			}
		}
	}
	if (Object.keys(patch).length === 0) return null;
	return { ...patch, updatedAt: now };
}
