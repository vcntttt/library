import type { ObraType } from "@/lib/types";
import { normalizeReadingUrl } from "@/lib/url";
import type { MetadataDetails, MetadataSource } from "../types";
import { getAmazonBookDetails } from "./amazon";
import { getAnilistDetails } from "./anilist";
import { getAppleBookDetails } from "./apple-books";
import { getCubariReadingUrlDetails } from "./cubari";
import { getGoogleBookDetails } from "./google-books";
import {
	extractMangaDexTitleId,
	getMangaDexLatestFromChapterFeed,
} from "./mangadex";
import { extractManhwaWebId, getManhwaWebDetails } from "./manhwaweb";
import { getOpenLibraryDetails } from "./open-library";
import {
	CACHE_TTL_MS,
	DETAILS_CACHE_VERSION,
	detailsCache,
	enforceRateLimit,
} from "./shared";
import { getTmdbDetails } from "./tmdb";

export async function getMangaReadingUrlDetails(
	readingUrl: string | undefined,
	obraType?: ObraType,
): Promise<MetadataDetails | undefined> {
	if (!readingUrl || (obraType !== "manga" && obraType !== "manhwa")) {
		return undefined;
	}

	const normalizedUrl = normalizeReadingUrl(readingUrl);
	if (!normalizedUrl) return undefined;

	const manhwaWebId = extractManhwaWebId(normalizedUrl);
	if (manhwaWebId) {
		return await getManhwaWebDetails(manhwaWebId, obraType);
	}

	const mangaDexId = extractMangaDexTitleId(normalizedUrl);
	if (mangaDexId) {
		const latestChapter = await getMangaDexLatestFromChapterFeed(mangaDexId);
		if (latestChapter === undefined) return undefined;

		return {
			source: "anilist",
			id: mangaDexId,
			canonicalUrl: normalizedUrl,
			latestChapter,
			latestChapterSource: "scraping",
			latestChapterCheckedAt: Date.now(),
			mangaDexId,
		};
	}

	return await getCubariReadingUrlDetails(normalizedUrl);
}

export async function getMetadataDetails(
	source: MetadataSource,
	id: string,
	obraType?: ObraType,
	forceRefresh = false,
) {
	const cacheKey = `${DETAILS_CACHE_VERSION}:${source}:${id}:${obraType ?? ""}`;
	const cached = detailsCache.get(cacheKey);
	const shouldBypassCachedManga =
		source === "anilist" &&
		(obraType === "manga" || obraType === "manhwa") &&
		cached?.value.status === "RELEASING" &&
		cached.value.latestChapter === undefined;

	if (
		!forceRefresh &&
		cached &&
		cached.expiresAt > Date.now() &&
		!shouldBypassCachedManga
	) {
		return cached.value;
	}

	await enforceRateLimit(source);
	let details: MetadataDetails;

	switch (source) {
		case "google-books":
			details = await getGoogleBookDetails(id);
			break;
		case "open-library":
			details = await getOpenLibraryDetails(id);
			break;
		case "apple-books":
			details = await getAppleBookDetails(id);
			break;
		case "amazon":
			details = await getAmazonBookDetails(id);
			break;
		case "tmdb":
			details = await getTmdbDetails(id, obraType);
			break;
		case "anilist":
			details = await getAnilistDetails(id, obraType);
			break;
		case "manhwaweb":
			details = await getManhwaWebDetails(id, obraType);
			break;
	}

	detailsCache.set(cacheKey, {
		expiresAt: Date.now() + CACHE_TTL_MS,
		value: details,
	});

	return details;
}
