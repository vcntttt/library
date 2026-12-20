import type { ObraType } from "@/lib/types";
import type { MetadataDirectUrlFallback, MetadataSource } from "../types";
import {
	extractAmazonAsin,
	getAmazonBookDetailsFromUrl,
	searchAmazonBooks,
} from "./amazon";
import { extractAnilistId, searchAnilist } from "./anilist";
import {
	extractAppleBookId,
	extractAppleBookIsbn,
	searchAppleBooks,
} from "./apple-books";
import { dedupeBookResults, isIsbn10 } from "./book-utils";
import { getMetadataDetails } from "./details";
import { extractGoogleBookId, searchGoogleBooks } from "./google-books";
import {
	extractManhwaWebId,
	getManhwaWebDetails,
	searchManhwaWeb,
} from "./manhwaweb";
import { extractOpenLibraryBookId, searchOpenLibrary } from "./open-library";
import type { MetadataSearchOutcome } from "./shared";
import {
	CACHE_TTL_MS,
	enforceRateLimit,
	isGoogleBooksQuotaError,
	metadataDetailsToSearchResult,
	normalizeUrlCandidate,
	providerCache,
} from "./shared";
import { extractTmdbId, searchTmdb } from "./tmdb";

export const providerByType: Record<ObraType, MetadataSource> = {
	book: "google-books",
	movie: "tmdb",
	series: "tmdb",
	anime: "anilist",
	manga: "anilist",
	manhwa: "manhwaweb",
};

export async function searchMetadata(
	provider: MetadataSource,
	query: string,
	obraType?: ObraType,
): Promise<MetadataSearchOutcome> {
	const trimmedQuery = query.trim();
	if (!trimmedQuery) {
		return { provider, results: [] };
	}

	const cacheKey = `${provider}:${trimmedQuery.toLowerCase()}:${obraType ?? ""}`;
	const cached = providerCache.get(cacheKey);
	if (cached && cached.expiresAt > Date.now()) {
		return cached.value;
	}

	const outcome =
		(await resolveDirectUrlSearch(trimmedQuery, obraType)) ??
		(await searchMetadataForProvider(provider, trimmedQuery, obraType));

	const outcomeCacheKey = `${outcome.provider}:${trimmedQuery.toLowerCase()}:${obraType ?? ""}`;
	providerCache.set(cacheKey, {
		expiresAt: Date.now() + CACHE_TTL_MS,
		value: outcome,
	});
	providerCache.set(outcomeCacheKey, {
		expiresAt: Date.now() + CACHE_TTL_MS,
		value: outcome,
	});

	return outcome;
}

async function searchMetadataForProvider(
	provider: MetadataSource,
	query: string,
	obraType?: ObraType,
): Promise<MetadataSearchOutcome> {
	await enforceRateLimit(provider);

	switch (provider) {
		case "google-books":
			return obraType === "book"
				? {
						provider: "google-books",
						results: await searchBookCatalog(query),
					}
				: searchGoogleBooks(query, { fallbackToOpenLibrary: true });
		case "open-library":
			return {
				provider: "open-library",
				results:
					obraType === "book"
						? await searchBookCatalog(query)
						: await searchOpenLibrary(query),
			};
		case "apple-books":
			return {
				provider: "apple-books",
				results: await searchAppleBooks(query),
			};
		case "amazon":
			return {
				provider: "amazon",
				results: await searchAmazonBooks(query, obraType),
			};
		case "tmdb":
			return {
				provider: "tmdb",
				results: await searchTmdb(query, obraType),
			};
		case "anilist":
			return {
				provider: "anilist",
				results: await searchAnilist(query, obraType),
			};
		case "manhwaweb":
			return {
				provider: "manhwaweb",
				results: await searchManhwaWeb(query, obraType),
			};
	}

	throw new Error("Proveedor de metadatos inválido.");
}

async function searchBookCatalog(query: string) {
	const [openLibraryResults, googleOutcome, appleBooksResults] =
		await Promise.allSettled([
			searchOpenLibrary(query),
			searchGoogleBooks(query),
			searchAppleBooks(query),
		]);

	const googleResults =
		googleOutcome.status === "fulfilled" ? googleOutcome.value.results : [];
	const openLibrary =
		openLibraryResults.status === "fulfilled" ? openLibraryResults.value : [];
	const appleBooks =
		appleBooksResults.status === "fulfilled"
			? appleBooksResults.value.map((result) => {
					const isbn13 = extractAppleBookIsbn(result);
					return isbn13 ? { ...result, isbn13 } : result;
				})
			: [];

	const results = [...googleResults, ...appleBooks, ...openLibrary];

	if (!results.length) {
		if (openLibraryResults.status === "rejected")
			throw openLibraryResults.reason;
		if (
			googleOutcome.status === "rejected" &&
			!isGoogleBooksQuotaError(googleOutcome.reason)
		) {
			throw googleOutcome.reason;
		}
		if (appleBooksResults.status === "rejected") throw appleBooksResults.reason;
	}

	return dedupeBookResults(results).slice(0, 8);
}

async function resolveDirectUrlSearch(
	query: string,
	obraType?: ObraType,
): Promise<MetadataSearchOutcome | undefined> {
	const normalizedUrl = normalizeUrlCandidate(query);
	if (!normalizedUrl) return undefined;

	const manhwaWebId = extractManhwaWebId(normalizedUrl);
	if (manhwaWebId && (!obraType || obraType === "manhwa")) {
		try {
			const details = await getManhwaWebDetails(manhwaWebId, obraType);
			return {
				provider: "manhwaweb",
				results: [metadataDetailsToSearchResult(details)],
				directUrlFallback: buildDirectUrlFallback({
					url: details.canonicalUrl ?? normalizedUrl,
					label: "ManhwaWeb",
					identifier: manhwaWebId,
				}),
			};
		} catch {
			return undefined;
		}
	}

	if (!obraType || obraType === "book") {
		const googleBookId = extractGoogleBookId(normalizedUrl);
		if (googleBookId) {
			const details = await getMetadataDetails(
				"google-books",
				googleBookId,
				"book",
			);
			return {
				provider: "google-books",
				results: [metadataDetailsToSearchResult(details)],
				directUrlFallback: buildDirectUrlFallback({
					url: details.canonicalUrl ?? normalizedUrl,
					label: "Google Books",
					identifier: googleBookId,
				}),
			};
		}

		const openLibraryId = extractOpenLibraryBookId(normalizedUrl);
		if (openLibraryId) {
			const details = await getMetadataDetails(
				"open-library",
				openLibraryId,
				"book",
			);
			return {
				provider: "open-library",
				results: [metadataDetailsToSearchResult(details)],
				directUrlFallback: buildDirectUrlFallback({
					url: details.canonicalUrl ?? normalizedUrl,
					label: "Open Library",
					identifier: openLibraryId,
				}),
			};
		}

		const appleBookId = extractAppleBookId(normalizedUrl);
		if (appleBookId) {
			const details = await getMetadataDetails(
				"apple-books",
				appleBookId,
				"book",
			);
			return {
				provider: "apple-books",
				results: [metadataDetailsToSearchResult(details)],
				directUrlFallback: buildDirectUrlFallback({
					url: details.canonicalUrl ?? normalizedUrl,
					label: "Apple Books",
					identifier: appleBookId,
				}),
			};
		}

		const amazonAsin = extractAmazonAsin(normalizedUrl);
		if (amazonAsin) {
			const canonicalUrl = `https://www.amazon.com/dp/${amazonAsin}`;
			await enforceRateLimit("amazon");
			const amazonDetails = await getAmazonBookDetailsFromUrl(
				amazonAsin,
				normalizedUrl,
			).catch(() => undefined);
			if (amazonDetails) {
				return {
					provider: "amazon",
					results: [metadataDetailsToSearchResult(amazonDetails)],
					directUrlFallback: buildDirectUrlFallback({
						url: amazonDetails.canonicalUrl ?? canonicalUrl,
						label: "Amazon",
						identifier: amazonAsin,
					}),
				};
			}

			const query = isIsbn10(amazonAsin) ? `isbn:${amazonAsin}` : amazonAsin;
			const results = await searchBookCatalog(query).catch(() => []);
			if (results.length) {
				return {
					provider: "google-books",
					results,
					directUrlFallback: buildDirectUrlFallback({
						url: canonicalUrl,
						label: "Amazon",
						identifier: amazonAsin,
					}),
				};
			}

			return {
				provider: "google-books",
				results: [],
				directUrlFallback: {
					url: canonicalUrl,
					label: "Amazon",
					identifier: amazonAsin,
					reason:
						"No encontré metadatos confiables para este enlace de Amazon.",
				},
			};
		}
	}

	const tmdbMatch = extractTmdbId(normalizedUrl);
	if (
		tmdbMatch &&
		((tmdbMatch.type === "movie" && obraType === "movie") ||
			(tmdbMatch.type === "tv" && obraType === "series") ||
			!obraType)
	) {
		const resolvedType = tmdbMatch.type === "movie" ? "movie" : "series";
		const details = await getMetadataDetails(
			"tmdb",
			tmdbMatch.id,
			resolvedType,
		);
		return {
			provider: "tmdb",
			results: [metadataDetailsToSearchResult(details)],
			directUrlFallback: buildDirectUrlFallback({
				url: normalizedUrl,
				label: "TMDB",
				identifier: tmdbMatch.id,
			}),
		};
	}

	const anilistMatch = extractAnilistId(normalizedUrl);
	if (
		anilistMatch &&
		((anilistMatch.type === "anime" && obraType === "anime") ||
			(anilistMatch.type === "manga" &&
				(obraType === "manga" || obraType === "manhwa")) ||
			!obraType)
	) {
		const resolvedType =
			obraType ?? (anilistMatch.type === "anime" ? "anime" : "manga");
		const details = await getMetadataDetails(
			"anilist",
			anilistMatch.id,
			resolvedType,
		);
		return {
			provider: "anilist",
			results: [metadataDetailsToSearchResult(details)],
			directUrlFallback: buildDirectUrlFallback({
				url: normalizedUrl,
				label: "AniList",
				identifier: anilistMatch.id,
			}),
		};
	}

	return undefined;
}

function buildDirectUrlFallback(input: {
	url: string;
	label: string;
	identifier?: string;
}): MetadataDirectUrlFallback {
	return {
		...input,
		reason: "Puedes crear la obra manualmente con este enlace cargado.",
	};
}
