import type { VideoItem } from "./video";

export type JellyfinItem = VideoItem & { itemId: string };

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
	UserData?: {
		Played?: boolean;
		PlaybackPositionTicks?: number;
		LastPlayedDate?: string;
	};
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
		const playedAt = [item, ...own]
			.map(({ UserData }) => Date.parse(UserData?.LastPlayedDate ?? ""))
			.filter(Number.isFinite);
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
			watchedAt: playedAt.length ? Math.max(...playedAt) : undefined,
		};
	});
}

