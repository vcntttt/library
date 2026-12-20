import type { MetadataDetails, MetadataSearchResult } from "../types";
import { normalizeTitle } from "./shared";

export function isIsbn10(value: string) {
	const normalized = normalizeIsbn(value);
	if (!/^\d{9}[\dX]$/.test(normalized)) return false;

	let sum = 0;
	for (let index = 0; index < normalized.length; index += 1) {
		const char = normalized[index];
		const digit = char === "X" ? 10 : Number(char);
		sum += digit * (10 - index);
	}
	return sum % 11 === 0;
}

export function mergeBookMetadata(
	base: MetadataSearchResult | MetadataDetails,
	enrichment: MetadataSearchResult,
): MetadataSearchResult {
	return {
		...enrichment,
		...base,
		pages: base.pages ?? enrichment.pages,
		subtitle: base.subtitle ?? enrichment.subtitle,
		publisher: base.publisher ?? enrichment.publisher,
		publishedDate: base.publishedDate ?? enrichment.publishedDate,
		language: base.language ?? enrichment.language,
		isbn10: base.isbn10 ?? enrichment.isbn10,
		isbn13: base.isbn13 ?? enrichment.isbn13,
		categories: base.categories?.length
			? base.categories
			: enrichment.categories,
		description: base.description ?? enrichment.description,
		canonicalUrl: base.canonicalUrl ?? enrichment.canonicalUrl,
		coverUrl: pickMergedBookCover(base, enrichment),
	};
}

function pickMergedBookCover(
	base: MetadataSearchResult | MetadataDetails,
	enrichment: MetadataSearchResult,
) {
	if (!enrichment.coverUrl) return base.coverUrl;
	if (!base.coverUrl) return enrichment.coverUrl;
	if (
		base.source === "google-books" &&
		(enrichment.source === "apple-books" ||
			enrichment.source === "open-library")
	) {
		return enrichment.coverUrl;
	}
	return base.coverUrl;
}

export function dedupeBookResults(results: MetadataSearchResult[]) {
	const indexByKey = new Map<string, number>();
	const deduped: MetadataSearchResult[] = [];

	for (const result of results) {
		const keys = getBookResultMergeKeys(result);
		const existingIndex = keys
			.map((key) => indexByKey.get(key))
			.find((index): index is number => index !== undefined);

		if (existingIndex !== undefined) {
			deduped[existingIndex] = mergeBookMetadata(
				deduped[existingIndex],
				result,
			);
			for (const key of getBookResultMergeKeys(deduped[existingIndex])) {
				indexByKey.set(key, existingIndex);
			}
			continue;
		}

		const index = deduped.length;
		for (const key of keys) {
			indexByKey.set(key, index);
		}
		deduped.push(result);
	}

	return deduped.sort((a, b) => getBookResultScore(b) - getBookResultScore(a));
}

function getBookResultMergeKeys(result: MetadataSearchResult) {
	return [
		result.isbn13 ? `isbn13:${normalizeIsbn(result.isbn13)}` : undefined,
		result.isbn10 ? `isbn10:${normalizeIsbn(result.isbn10)}` : undefined,
		`${normalizeTitle(result.title)}:${normalizeTitle(result.creator)}`,
	].filter((key): key is string => Boolean(key));
}

function getBookResultScore(result: MetadataSearchResult) {
	let score = 0;
	if (result.coverUrl) score += 3;
	if (result.isbn13) score += 3;
	if (result.isbn10) score += 2;
	if (result.pages) score += 2;
	if (result.publisher) score += 1;
	if (result.description) score += 1;
	if (result.source === "google-books") score += 1;
	return score;
}

export function pickIsbn(values: string[] | undefined, length: 10 | 13) {
	return values?.find((value) => normalizeIsbn(value).length === length);
}

export function normalizeIsbn(value: string) {
	return value.replace(/[^0-9X]/gi, "").toUpperCase();
}
