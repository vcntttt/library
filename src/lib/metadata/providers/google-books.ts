import type { MetadataDetails, MetadataSearchResult } from "../types";
import { searchOpenLibrary } from "./open-library";
import type { MetadataSearchOutcome } from "./shared";
import {
	fetchJson,
	isGoogleBooksQuotaError,
	normalizeTitle,
	parseYear,
	stripHtml,
} from "./shared";

export async function searchGoogleBooks(
	query: string,
	options: { fallbackToOpenLibrary?: boolean } = {},
): Promise<MetadataSearchOutcome> {
	const url = new URL("https://www.googleapis.com/books/v1/volumes");
	url.searchParams.set("q", query);
	url.searchParams.set("maxResults", "6");

	const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
	if (apiKey) {
		url.searchParams.set("key", apiKey);
	}

	try {
		const data = await fetchJson<{ items?: GoogleBooksItem[] }>(url.toString());
		return {
			provider: "google-books",
			results: await Promise.all(
				(data.items ?? []).map((item) =>
					withRealCover(mapGoogleBookItem(item)),
				),
			),
		};
	} catch (error) {
		if (options.fallbackToOpenLibrary && isGoogleBooksQuotaError(error)) {
			return {
				provider: "open-library",
				results: await searchOpenLibrary(query),
			};
		}

		throw error;
	}
}

export async function getGoogleBookDetails(
	id: string,
): Promise<MetadataDetails> {
	const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
	const url = new URL(
		`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(id)}`,
	);
	if (apiKey) {
		url.searchParams.set("key", apiKey);
	}
	const data = await fetchJson<GoogleBooksItem>(url.toString());

	return withRealCover<MetadataDetails>({
		source: "google-books",
		id,
		title: data.volumeInfo.title,
		subtitle: data.volumeInfo.subtitle,
		creator: data.volumeInfo.authors?.join(", "),
		year: parseYear(data.volumeInfo.publishedDate),
		coverUrl: pickGoogleCover(data.volumeInfo.imageLinks),
		pages: data.volumeInfo.pageCount,
		publisher: data.volumeInfo.publisher,
		publishedDate: data.volumeInfo.publishedDate,
		language: data.volumeInfo.language,
		isbn10: getGoogleIndustryIdentifier(data.volumeInfo, "ISBN_10"),
		isbn13: getGoogleIndustryIdentifier(data.volumeInfo, "ISBN_13"),
		categories: data.volumeInfo.categories,
		description: stripHtml(data.volumeInfo.description),
		canonicalUrl:
			data.volumeInfo.canonicalVolumeLink ?? data.volumeInfo.infoLink,
	});
}

export function extractGoogleBookId(value: string) {
	try {
		const url = new URL(value);
		const hostname = url.hostname.replace(/^www\./, "");
		if (
			hostname === "books.google.com" ||
			hostname.endsWith(".books.google.com") ||
			hostname === "play.google.com"
		) {
			const id = url.searchParams.get("id");
			return id?.trim() || undefined;
		}
		return undefined;
	} catch {
		return undefined;
	}
}

function mapGoogleBookItem(item: GoogleBooksItem): MetadataSearchResult {
	return {
		source: "google-books",
		id: item.id,
		title: item.volumeInfo.title,
		subtitle: item.volumeInfo.subtitle,
		creator: item.volumeInfo.authors?.join(", "),
		year: parseYear(item.volumeInfo.publishedDate),
		coverUrl: pickGoogleCover(item.volumeInfo.imageLinks),
		pages: item.volumeInfo.pageCount,
		publisher: item.volumeInfo.publisher,
		publishedDate: item.volumeInfo.publishedDate,
		language: item.volumeInfo.language,
		isbn10: getGoogleIndustryIdentifier(item.volumeInfo, "ISBN_10"),
		isbn13: getGoogleIndustryIdentifier(item.volumeInfo, "ISBN_13"),
		categories: item.volumeInfo.categories,
		description: stripHtml(item.volumeInfo.description),
		canonicalUrl:
			item.volumeInfo.canonicalVolumeLink ?? item.volumeInfo.infoLink,
	};
}

export async function searchGoogleBooksForEnrichment(input: {
	isbn13?: string;
	title: string;
	creator?: string;
}) {
	const queries = [
		input.isbn13 ? `isbn:${input.isbn13}` : undefined,
		[input.title, input.creator].filter(Boolean).join(" "),
	].filter((value): value is string => Boolean(value));

	for (const query of queries) {
		try {
			const outcome = await searchGoogleBooks(query);
			if (outcome.results.length > 0) return outcome.results;
		} catch (error) {
			if (isGoogleBooksQuotaError(error)) return [];
			throw error;
		}
	}

	return [];
}

export function selectBestGoogleBookMatch(
	candidates: MetadataSearchResult[],
	target: MetadataSearchResult,
) {
	const targetTitle = normalizeTitle(target.title);
	const targetCreator = normalizeTitle(target.creator);
	return candidates.find((candidate) => {
		const sameIsbn =
			Boolean(target.isbn13) && candidate.isbn13 === target.isbn13;
		const sameTitle = normalizeTitle(candidate.title) === targetTitle;
		const sameCreator =
			!targetCreator || normalizeTitle(candidate.creator) === targetCreator;
		return sameIsbn || (sameTitle && sameCreator);
	});
}

function getGoogleIndustryIdentifier(
	volumeInfo: GoogleBooksItem["volumeInfo"],
	type: "ISBN_10" | "ISBN_13",
) {
	return volumeInfo.industryIdentifiers?.find(
		(identifier) => identifier.type === type,
	)?.identifier;
}

function pickGoogleCover(
	imageLinks?: GoogleBooksItem["volumeInfo"]["imageLinks"],
) {
	const coverUrl =
		imageLinks?.extraLarge ??
		imageLinks?.large ??
		imageLinks?.medium ??
		imageLinks?.small ??
		imageLinks?.thumbnail;
	return coverUrl ? upgradeGoogleCover(coverUrl) : undefined;
}

function upgradeGoogleCover(url: string) {
	return url.replace(/zoom=\d+/g, "zoom=2");
}

// Sin imagen grande, Google responde 200 con un PNG que dice «image not available»; las
// portadas reales son JPEG. Ante la duda queda la chica, que siempre existe.
async function withRealCover<T extends { coverUrl?: string }>(book: T) {
	const { coverUrl } = book;
	if (!coverUrl?.includes("zoom=2")) return book;
	const isReal = await fetch(coverUrl, {
		method: "HEAD",
		signal: AbortSignal.timeout(3000),
	})
		.then((response) => response.headers.get("content-type") === "image/jpeg")
		.catch(() => false);
	return isReal
		? book
		: { ...book, coverUrl: coverUrl.replace("zoom=2", "zoom=1") };
}

interface GoogleBooksItem {
	id: string;
	volumeInfo: {
		title: string;
		subtitle?: string;
		authors?: string[];
		publisher?: string;
		publishedDate?: string;
		description?: string;
		industryIdentifiers?: Array<{
			type?: string;
			identifier?: string;
		}>;
		pageCount?: number;
		categories?: string[];
		language?: string;
		infoLink?: string;
		canonicalVolumeLink?: string;
		imageLinks?: {
			thumbnail?: string;
			small?: string;
			medium?: string;
			large?: string;
			extraLarge?: string;
		};
	};
}
