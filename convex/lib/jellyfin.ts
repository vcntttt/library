import type { Doc } from "../_generated/dataModel";
import { normalizeTitle } from "./obras";
import { mergeImportedProgress } from "./stremio";

/** Lo que Library guarda de cada serie o película de Jellyfin. */
export interface JellyfinItem {
	itemId: string;
	kind: "series" | "movie";
	title: string;
	originalTitle?: string;
	year?: number;
	tmdbId?: string;
	isAnime: boolean;
	ended: boolean;
	// Hay algo visto, aunque sea un capítulo a medias.
	started: boolean;
	// Visto entero; solo lo usan las películas.
	played: boolean;
	episodesTotal: number;
	episodesWatched: number;
}

export interface RawJellyfinItem {
	Id: string;
	Type: string;
	Name: string;
	OriginalTitle?: string;
	ProductionYear?: number;
	ProviderIds?: { Tmdb?: string };
	Genres?: string[];
	Path?: string;
	Status?: string;
	SeriesId?: string;
	ParentIndexNumber?: number;
	UserData?: { Played?: boolean; PlaybackPositionTicks?: number };
}

export function toJellyfinItems(
	items: RawJellyfinItem[],
	episodes: RawJellyfinItem[],
): JellyfinItem[] {
	const bySeries = new Map<string | undefined, RawJellyfinItem[]>();
	for (const episode of episodes) {
		// Los especiales (temporada 0) no cuentan para el avance.
		if (episode.ParentIndexNumber === 0) continue;
		const group = bySeries.get(episode.SeriesId);
		if (group) group.push(episode);
		else bySeries.set(episode.SeriesId, [episode]);
	}
	return items.map((item) => {
		const kind = item.Type === "Movie" ? "movie" : "series";
		const own = bySeries.get(item.Id) ?? [];
		const watched = own.filter((episode) => episode.UserData?.Played).length;
		return {
			itemId: item.Id,
			kind,
			title: item.Name,
			originalTitle: item.OriginalTitle,
			year: item.ProductionYear,
			tmdbId: item.ProviderIds?.Tmdb,
			isAnime:
				Boolean(item.Genres?.includes("Anime")) ||
				Boolean(item.Path?.toLowerCase().includes("/anime/")),
			ended: item.Status === "Ended",
			started:
				watched > 0 ||
				[item, ...own].some(
					({ UserData }) =>
						UserData?.Played || (UserData?.PlaybackPositionTicks ?? 0) > 0,
				),
			played: Boolean(item.UserData?.Played),
			episodesTotal: own.length,
			episodesWatched: watched,
		};
	});
}

/** La obra que sin duda es este título: mismo id de TMDB o, si no, el único con el mismo nombre. */
export function findObraForJellyfin(
	item: JellyfinItem,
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

/** Lo que cambia en la obra por lo visto en Jellyfin; `null` si nada. El avance nunca retrocede. */
export function getJellyfinPatch(
	obra: Doc<"obras">,
	item: JellyfinItem,
	now: number,
) {
	if (!item.started) return null;
	const patch: Partial<Doc<"obras">> = {};
	const isSeries = item.kind === "series";
	const progress = mergeImportedProgress(
		obra.progressCurrent,
		obra.progressTotal,
		isSeries ? item.episodesWatched : undefined,
		isSeries ? item.episodesTotal : undefined,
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
	if (isSeries && seasonsTotal && seasonsTotal !== progress.total) {
		patch.progressSeasons = undefined;
	}

	const finished = isSeries
		? item.ended &&
			item.episodesWatched >= item.episodesTotal &&
			(progress.current ?? 0) >= (progress.total ?? 0)
		: item.played;
	// Pausada, abandonada o terminada son decisiones de la persona: no se pisan.
	if (obra.status === "backlog" || obra.status === "in-progress") {
		const status = finished ? "finished" : "in-progress";
		if (status !== obra.status) {
			patch.status = status;
			patch.startedAt = obra.startedAt ?? now;
			if (finished) {
				patch.finishedAt = obra.finishedAt ?? now;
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
