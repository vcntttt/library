import type { ObraType } from "@/lib/types";
import type { MetadataDetails } from "../types";
import { resolveLatestMangaChapter } from "./manga-latest";
import type { AnilistDetailsResponse } from "./shared";
import { fetchJson } from "./shared";

export async function searchAnilist(query: string, obraType?: ObraType) {
	const mediaType =
		obraType === "manga" || obraType === "manhwa" ? "MANGA" : "ANIME";
	const response = await fetchJson<AnilistResponse>(
		"https://graphql.anilist.co",
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				query: ANILIST_QUERY,
				variables: {
					search: query,
					type: mediaType,
				},
			}),
		},
	);

	if (!response.data?.Page) {
		throw new Error("No se pudo consultar AniList.");
	}

	return (
		response.data.Page.media?.map((media) => ({
			source: "anilist" as const,
			id: String(media.id),
			title:
				media.title.english ??
				media.title.romaji ??
				media.title.native ??
				"Sin título",
			creator: getAnilistCreator(media, obraType),
			year: media.startDate?.year ?? undefined,
			coverUrl: media.coverImage?.extraLarge ?? media.coverImage?.large,
			episodes: media.episodes ?? undefined,
			volumes: media.volumes ?? undefined,
			status: media.status ?? undefined,
			season: media.season ?? undefined,
			seasonYear: media.seasonYear ?? undefined,
		})) ?? []
	);
}

export async function getAnilistDetails(
	id: string,
	obraType?: ObraType,
): Promise<MetadataDetails> {
	const response = await fetchJson<AnilistDetailsResponse>(
		"https://graphql.anilist.co",
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				query: ANILIST_DETAILS_QUERY,
				variables: {
					id: Number(id),
				},
			}),
		},
	);

	const media = response.data?.Media;
	if (!media) {
		throw new Error("No se encontraron metadatos en AniList.");
	}
	const nextEpisode = media.nextAiringEpisode;
	const latestChapterInfo =
		obraType === "manga" || obraType === "manhwa"
			? await resolveLatestMangaChapter(media)
			: undefined;
	const resolvedChapter =
		latestChapterInfo?.latestChapter ??
		(typeof media.chapters === "number" ? media.chapters : undefined);
	const episodesAired =
		media.status === "FINISHED" && typeof media.episodes === "number"
			? media.episodes
			: nextEpisode?.episode
				? Math.max(nextEpisode.episode - 1, 0)
				: undefined;

	return {
		source: "anilist",
		id: String(media.id),
		title:
			media.title.english ??
			media.title.romaji ??
			media.title.native ??
			undefined,
		creator: getAnilistCreator(media, obraType),
		year: media.startDate?.year ?? undefined,
		coverUrl: media.coverImage?.extraLarge ?? media.coverImage?.large,
		season: media.season ?? undefined,
		seasonYear: media.seasonYear ?? undefined,
		status: media.status ?? undefined,
		episodes: media.episodes ?? undefined,
		episodesAired,
		latestSeasonNumber:
			obraType === "anime" && typeof episodesAired === "number" ? 1 : undefined,
		latestEpisodeNumber: obraType === "anime" ? episodesAired : undefined,
		latestEpisodeCheckedAt: obraType === "anime" ? Date.now() : undefined,
		seasonDetails:
			obraType === "anime" && media.episodes
				? [{ seasonNumber: 1, episodeCount: media.episodes }]
				: undefined,
		volumes: media.volumes ?? undefined,
		nextEpisodeDate: nextEpisode?.airingAt
			? nextEpisode.airingAt * 1000
			: undefined,
		latestChapter: resolvedChapter,
		latestChapterSource: latestChapterInfo?.source,
		latestChapterCheckedAt: latestChapterInfo?.checkedAt,
		mangaPlusTitleId: latestChapterInfo?.mangaPlusTitleId,
		mangaDexId: latestChapterInfo?.mangaDexId,
	};
}

export function extractAnilistId(value: string) {
	try {
		const url = new URL(value);
		const hostname = url.hostname.replace(/^www\./, "");
		if (hostname !== "anilist.co") return undefined;

		const segments = url.pathname.split("/").filter(Boolean);
		const kind = segments[0];
		const id = segments[1];
		if ((kind === "anime" || kind === "manga") && /^\d+$/.test(id)) {
			return { type: kind, id };
		}
		return undefined;
	} catch {
		return undefined;
	}
}

interface AnilistResponse {
	data: {
		Page: {
			media?: Array<{
				id: number;
				title: {
					romaji?: string;
					english?: string;
					native?: string;
				};
				coverImage?: {
					extraLarge?: string;
					large?: string;
				};
				studios?: {
					nodes?: Array<{
						name?: string;
					}>;
				};
				staff?: {
					edges?: Array<{
						role?: string;
						node?: {
							name?: {
								full?: string;
							};
						};
					}>;
				};
				startDate?: {
					year?: number;
				};
				episodes?: number;
				chapters?: number;
				volumes?: number;
				status?: string;
				season?: string;
				seasonYear?: number;
			}>;
		};
	};
}

function getAnilistCreator(
	media: {
		studios?: { nodes?: Array<{ name?: string }> };
		staff?: {
			edges?: Array<{
				role?: string;
				node?: { name?: { full?: string } };
			}>;
		};
	},
	obraType?: ObraType,
) {
	const studioName = media.studios?.nodes?.find((node) => node?.name)?.name;
	const staffEdges = media.staff?.edges ?? [];
	const staffName = pickStaffName(staffEdges, obraType);

	if (obraType === "anime") {
		return studioName ?? staffName;
	}

	return staffName ?? studioName;
}

function pickStaffName(
	edges: Array<{
		role?: string;
		node?: { name?: { full?: string } };
	}>,
	obraType?: ObraType,
) {
	const rolePriority =
		obraType === "anime"
			? ["director", "original creator", "creator"]
			: [
					"story",
					"story & art",
					"story and art",
					"original creator",
					"creator",
					"author",
				];

	for (const role of rolePriority) {
		const match = edges.find((edge) => edge.role?.toLowerCase().includes(role));
		const name = match?.node?.name?.full;
		if (name) return name;
	}

	return edges.find((edge) => edge.node?.name?.full)?.node?.name?.full;
}

const ANILIST_QUERY = `
query ($search: String, $type: MediaType) {
  Page(perPage: 6) {
    media(search: $search, type: $type) {
      id
      title {
        romaji
        english
        native
      }
      coverImage {
        extraLarge
        large
      }
      studios(isMain: true) {
        nodes {
          name
        }
      }
      staff(perPage: 3) {
        edges {
          role
          node {
            name {
              full
            }
          }
        }
      }
      startDate {
        year
      }
      episodes
      chapters
      volumes
      status
      season
      seasonYear
    }
  }
}
`;

const ANILIST_DETAILS_QUERY = `
query ($id: Int) {
  Media(id: $id) {
    id
    idMal
    title {
      romaji
      english
      native
    }
    coverImage {
      extraLarge
      large
    }
    startDate {
      year
    }
    studios(isMain: true) {
      nodes {
        name
      }
    }
    staff(perPage: 6) {
      edges {
        role
        node {
          name {
            full
          }
        }
      }
    }
    season
    seasonYear
    status
    episodes
    chapters
    volumes
    nextAiringEpisode {
      episode
      airingAt
    }
    externalLinks {
      site
      url
    }
  }
}
`;
