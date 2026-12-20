import type { MetadataDetails, MetadataSearchResult } from "../types";
import { mergeBookMetadata } from "./book-utils";
import {
	searchGoogleBooksForEnrichment,
	selectBestGoogleBookMatch,
} from "./google-books";
import { fetchJson, parseYear, stripHtml } from "./shared";

export async function searchAppleBooks(query: string) {
	const url = new URL("https://itunes.apple.com/search");
	url.searchParams.set("term", query);
	url.searchParams.set("entity", "ebook");
	url.searchParams.set("country", "ES");
	url.searchParams.set("limit", "6");

	const data = await fetchJson<AppleBooksSearchResponse>(url.toString());
	return data.results?.map(mapAppleBookItem) ?? [];
}

async function enrichAppleBookResult(result: MetadataSearchResult) {
	if (result.source !== "apple-books") return result;
	if (result.pages && result.isbn13) return result;

	const isbn13 = result.isbn13 ?? extractAppleBookIsbn(result);
	const candidates = await searchGoogleBooksForEnrichment({
		isbn13,
		title: result.title,
		creator: result.creator,
	});
	const bestMatch = selectBestGoogleBookMatch(candidates, {
		...result,
		isbn13,
	});
	if (!bestMatch) {
		return isbn13 ? { ...result, isbn13 } : result;
	}

	return mergeBookMetadata(result, {
		...bestMatch,
		isbn13: bestMatch.isbn13 ?? isbn13,
	});
}

export function extractAppleBookId(value: string) {
	try {
		const url = new URL(value);
		if (url.hostname.replace(/^www\./, "") !== "books.apple.com") {
			return undefined;
		}
		for (const segment of url.pathname.split("/").filter(Boolean)) {
			const match = segment.match(/^id(\d+)$/i);
			if (match?.[1]) return match[1];
		}
		return undefined;
	} catch {
		return undefined;
	}
}

function mapAppleBookItem(item: AppleBooksItem): MetadataSearchResult {
	return {
		source: "apple-books",
		id: String(item.trackId),
		title: item.trackName,
		creator: item.artistName,
		year: parseYear(item.releaseDate),
		coverUrl: upgradeAppleArtwork(item.artworkUrl100),
		publisher: item.publisher,
		publishedDate: item.releaseDate?.slice(0, 10),
		language: item.language,
		categories: item.genres,
		description: stripHtml(item.description),
		canonicalUrl: item.trackViewUrl,
	};
}

export async function getAppleBookDetails(
	id: string,
): Promise<MetadataDetails> {
	const url = new URL("https://itunes.apple.com/lookup");
	url.searchParams.set("id", id);
	url.searchParams.set("entity", "ebook");
	url.searchParams.set("country", "ES");

	const data = await fetchJson<AppleBooksSearchResponse>(url.toString());
	const item = data.results?.[0];
	if (!item) throw new Error("No se encontraron metadatos en Apple Books.");
	const details = mapAppleBookItem(item);
	return enrichAppleBookResult(details);
}

function upgradeAppleArtwork(url?: string) {
	return url?.replace(/\/\d+x\d+bb\.jpg$/i, "/600x900bb.jpg");
}

export function extractAppleBookIsbn(
	result: Pick<MetadataSearchResult, "source" | "coverUrl" | "canonicalUrl">,
) {
	if (result.source !== "apple-books") return undefined;
	for (const value of [result.coverUrl, result.canonicalUrl]) {
		const match = value?.match(/(?:^|\/)(97[89]\d{10})(?:[/.?]|$)/);
		if (match?.[1]) return match[1];
	}
	return undefined;
}

interface AppleBooksSearchResponse {
	results?: AppleBooksItem[];
}

interface AppleBooksItem {
	trackId: number;
	trackName: string;
	artistName?: string;
	releaseDate?: string;
	description?: string;
	genres?: string[];
	language?: string;
	publisher?: string;
	trackViewUrl?: string;
	artworkUrl100?: string;
}
