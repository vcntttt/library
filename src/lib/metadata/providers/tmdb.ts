import type { ObraType } from "@/lib/types";
import type { MetadataDetails } from "../types";
import { fetchJson, parseYear } from "./shared";

export async function searchTmdb(query: string, obraType?: ObraType) {
	const apiKey = process.env.TMDB_API_KEY;
	if (!apiKey) {
		throw new Error("Falta configurar TMDB_API_KEY.");
	}

	const endpoint = obraType === "movie" ? "movie" : "tv";
	const url = new URL(`https://api.themoviedb.org/3/search/${endpoint}`);
	url.searchParams.set("query", query);
	url.searchParams.set("api_key", apiKey);
	url.searchParams.set("language", "es-ES");

	const data = await fetchJson<{ results?: TmdbResult[] }>(url.toString());
	return (
		data.results?.slice(0, 6).map((result) => ({
			source: "tmdb" as const,
			id: String(result.id),
			title: result.title ?? result.name ?? "Sin título",
			creator: undefined,
			year: parseYear(result.release_date ?? result.first_air_date),
			coverUrl: result.poster_path
				? `https://image.tmdb.org/t/p/original${result.poster_path}`
				: undefined,
		})) ?? []
	);
}

export async function getTmdbDetails(
	id: string,
	obraType?: ObraType,
): Promise<MetadataDetails> {
	const apiKey = process.env.TMDB_API_KEY;
	if (!apiKey) {
		throw new Error("Falta configurar TMDB_API_KEY.");
	}

	const isMovie = obraType === "movie";
	const endpoint = isMovie ? "movie" : "tv";
	const detailUrl = new URL(
		`https://api.themoviedb.org/3/${endpoint}/${encodeURIComponent(id)}`,
	);
	detailUrl.searchParams.set("api_key", apiKey);
	detailUrl.searchParams.set("language", "es-ES");
	detailUrl.searchParams.set("append_to_response", "credits");

	const data = await fetchJson<TmdbDetails>(detailUrl.toString());
	let watchProviders: string[] | undefined;
	if (obraType === "movie" || obraType === "series") {
		try {
			const providersUrl = new URL(
				`https://api.themoviedb.org/3/${endpoint}/${id}/watch/providers`,
			);
			providersUrl.searchParams.set("api_key", apiKey);
			const providersData = await fetchJson<TmdbWatchProviders>(
				providersUrl.toString(),
			);
			watchProviders =
				providersData.results?.CL?.flatrate?.map(
					(provider) => provider.provider_name,
				) ?? [];
		} catch (error) {
			void error;
		}
	}

	const seasonDetails =
		obraType !== "movie"
			? data.seasons
					?.map((season) => ({
						seasonNumber: season.season_number,
						episodeCount: season.episode_count,
					}))
					.filter(
						(
							season,
						): season is { seasonNumber: number; episodeCount: number } =>
							typeof season.seasonNumber === "number" &&
							season.seasonNumber > 0 &&
							typeof season.episodeCount === "number" &&
							season.episodeCount > 0,
					)
					.sort((a, b) => a.seasonNumber - b.seasonNumber)
			: undefined;
	const latestEpisode = data.last_episode_to_air;
	const nextEpisode = data.next_episode_to_air;
	const latestSeasonNumber =
		latestEpisode?.season_number ?? nextEpisode?.season_number;
	const latestEpisodeNumber =
		latestEpisode?.episode_number ??
		(nextEpisode?.episode_number
			? Math.max(nextEpisode.episode_number - 1, 0)
			: undefined);
	const previousSeasonEpisodes =
		latestSeasonNumber && seasonDetails
			? seasonDetails
					.filter((season) => season.seasonNumber < latestSeasonNumber)
					.reduce((total, season) => total + season.episodeCount, 0)
			: 0;
	const episodesAired =
		data.status === "Ended" && typeof data.number_of_episodes === "number"
			? data.number_of_episodes
			: typeof latestEpisodeNumber === "number"
				? previousSeasonEpisodes + latestEpisodeNumber
				: undefined;

	return {
		source: "tmdb",
		id,
		title: data.title ?? data.name ?? undefined,
		creator: getTmdbCreator(data, isMovie),
		year: parseYear(data.release_date ?? data.first_air_date),
		coverUrl: data.poster_path
			? `https://image.tmdb.org/t/p/original${data.poster_path}`
			: undefined,
		status: data.status ?? undefined,
		seasons: data.number_of_seasons,
		episodes: data.number_of_episodes,
		episodesAired,
		latestSeasonNumber,
		latestEpisodeNumber,
		seasonDetails,
		nextEpisodeDate: data.next_episode_to_air?.air_date
			? new Date(data.next_episode_to_air.air_date).getTime()
			: undefined,
		latestEpisodeCheckedAt: Date.now(),
		runtime: data.runtime ?? data.episode_run_time?.[0],
		watchProviders,
	};
}

function getTmdbCreator(data: TmdbDetails, isMovie: boolean) {
	if (!isMovie) {
		return (
			data.created_by
				?.map((creator) => creator.name)
				.filter(Boolean)
				.join(", ") || undefined
		);
	}

	return (
		data.credits?.crew
			?.filter((person) => person.job === "Director")
			.map((person) => person.name)
			.filter(Boolean)
			.join(", ") || undefined
	);
}

export function extractTmdbId(value: string) {
	try {
		const url = new URL(value);
		const hostname = url.hostname.replace(/^www\./, "");
		if (hostname !== "themoviedb.org") return undefined;

		const segments = url.pathname.split("/").filter(Boolean);
		const kind = segments[0];
		const id = segments[1]?.match(/^\d+/)?.[0];
		if ((kind === "movie" || kind === "tv") && id) {
			return { type: kind, id };
		}
		return undefined;
	} catch {
		return undefined;
	}
}

interface TmdbResult {
	id: number;
	name?: string;
	title?: string;
	first_air_date?: string;
	release_date?: string;
	poster_path?: string | null;
}

interface TmdbDetails {
	title?: string;
	name?: string;
	release_date?: string;
	first_air_date?: string;
	poster_path?: string | null;
	status?: string;
	number_of_seasons?: number;
	number_of_episodes?: number;
	runtime?: number | null;
	episode_run_time?: number[] | null;
	created_by?: Array<{ name?: string }>;
	credits?: {
		crew?: Array<{ job?: string; name?: string }>;
	};
	next_episode_to_air?: {
		episode_number?: number;
		season_number?: number;
		air_date?: string;
	} | null;
	last_episode_to_air?: {
		episode_number?: number;
		season_number?: number;
		air_date?: string;
	} | null;
	seasons?: Array<{
		season_number?: number;
		episode_count?: number;
		name?: string;
	}>;
}

interface TmdbWatchProviders {
	results?: {
		CL?: {
			flatrate?: Array<{
				provider_name: string;
			}>;
		};
	};
}
