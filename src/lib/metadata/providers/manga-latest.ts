import type { MangaChapterSource } from "../types";
import type { MangaDexManga, MangaDexSearchResponse } from "./mangadex";
import { getMangaDexLatestFromChapterFeed } from "./mangadex";
import {
	extractMangaPlusTitleId,
	getMangaPlusLatestChapter,
} from "./mangaplus";
import type { AnilistDetailsResponse } from "./shared";
import { fetchJson, normalizeTitle, parseChapterNumber } from "./shared";

interface MangaLatestChapterInfo {
	latestChapter?: number;
	source?: MangaChapterSource;
	checkedAt: number;
	mangaPlusTitleId?: string;
	mangaDexId?: string;
}

export async function resolveLatestMangaChapter(
	media: AnilistDetailsResponse["data"]["Media"],
) {
	const checkedAt = Date.now();
	const mangaPlusTitleId = extractMangaPlusTitleId(media.externalLinks);

	if (mangaPlusTitleId) {
		const mangaPlusChapter = await getMangaPlusLatestChapter(mangaPlusTitleId);
		if (mangaPlusChapter !== undefined) {
			return {
				latestChapter: mangaPlusChapter,
				source: "manga-plus" as const,
				checkedAt,
				mangaPlusTitleId,
			} satisfies MangaLatestChapterInfo;
		}
	}

	const mangaDexInfo = await resolveMangaDexLatestChapter(media);
	if (mangaDexInfo?.latestChapter !== undefined) {
		return {
			latestChapter: mangaDexInfo.latestChapter,
			source: "mangadex" as const,
			checkedAt,
			mangaPlusTitleId,
			mangaDexId: mangaDexInfo.mangaDexId,
		} satisfies MangaLatestChapterInfo;
	}

	if (typeof media.chapters === "number") {
		return {
			latestChapter: media.chapters,
			source: "anilist" as const,
			checkedAt,
			mangaPlusTitleId,
			mangaDexId: mangaDexInfo?.mangaDexId,
		} satisfies MangaLatestChapterInfo;
	}

	if (mangaPlusTitleId || mangaDexInfo?.mangaDexId) {
		return {
			checkedAt,
			mangaPlusTitleId,
			mangaDexId: mangaDexInfo?.mangaDexId,
		};
	}

	return undefined;
}

async function resolveMangaDexLatestChapter(
	media: AnilistDetailsResponse["data"]["Media"],
) {
	const primaryTitle =
		media.title.english ?? media.title.romaji ?? media.title.native ?? "";
	if (!primaryTitle) return undefined;

	try {
		const searchUrl = new URL("https://api.mangadex.org/manga");
		searchUrl.searchParams.set("title", primaryTitle);
		searchUrl.searchParams.set("limit", "20");

		const response = await fetchJson<MangaDexSearchResponse>(
			searchUrl.toString(),
		);
		const candidates = response.data ?? [];
		const selected = pickMangaDexCandidate(candidates, media);
		if (!selected) return undefined;

		const latestChapter =
			parseChapterNumber(selected.attributes?.lastChapter) ??
			(await getMangaDexLatestFromChapterFeed(selected.id));

		return {
			latestChapter,
			mangaDexId: selected.id,
		};
	} catch (error) {
		void error;
		return undefined;
	}
}

function pickMangaDexCandidate(
	candidates: MangaDexManga[],
	media: AnilistDetailsResponse["data"]["Media"],
) {
	if (!candidates.length) return undefined;

	const anilistId = String(media.id);
	const malId = media.idMal ? String(media.idMal) : undefined;

	const byAnilistLink = candidates.find(
		(candidate) => candidate.attributes?.links?.al === anilistId,
	);
	if (byAnilistLink) return byAnilistLink;

	if (malId) {
		const byMalLink = candidates.find(
			(candidate) => candidate.attributes?.links?.mal === malId,
		);
		if (byMalLink) return byMalLink;
	}

	const normalizedTarget = normalizeTitle(
		media.title.english ?? media.title.romaji ?? media.title.native,
	);
	if (!normalizedTarget) return undefined;

	return candidates.find((candidate) => {
		const titles = [
			...Object.values(candidate.attributes?.title ?? {}),
			...(candidate.attributes?.altTitles ?? []).flatMap((entry) =>
				Object.values(entry),
			),
		];
		return titles.some((title) => normalizeTitle(title) === normalizedTarget);
	});
}
