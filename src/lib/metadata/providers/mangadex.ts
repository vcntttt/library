import { fetchJson, parseChapterNumber } from "./shared";

export async function getMangaDexLatestFromChapterFeed(mangaId: string) {
	const url = new URL("https://api.mangadex.org/chapter");
	url.searchParams.set("manga", mangaId);
	url.searchParams.set("limit", "10");
	url.searchParams.set("order[readableAt]", "desc");

	try {
		const response = await fetchJson<MangaDexChapterResponse>(url.toString());
		const chapterNumbers = (response.data ?? [])
			.map((chapter) => parseChapterNumber(chapter.attributes?.chapter))
			.filter((value): value is number => value !== undefined);

		if (!chapterNumbers.length) return undefined;
		return Math.max(...chapterNumbers);
	} catch (error) {
		void error;
		return undefined;
	}
}

export function extractMangaDexTitleId(value: string) {
	try {
		const url = new URL(value);
		if (url.hostname.replace(/^www\./, "") !== "mangadex.org") {
			return undefined;
		}

		const segments = url.pathname.split("/").filter(Boolean);
		const titleIndex = segments.indexOf("title");
		const id = titleIndex >= 0 ? segments[titleIndex + 1] : undefined;
		if (!id || !isUuid(id)) return undefined;
		return id;
	} catch {
		return undefined;
	}
}

function isUuid(value: string) {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
		value,
	);
}

export interface MangaDexSearchResponse {
	data?: MangaDexManga[];
}

export interface MangaDexManga {
	id: string;
	attributes?: {
		title?: Record<string, string>;
		altTitles?: Array<Record<string, string>>;
		lastChapter?: string | null;
		links?: {
			al?: string;
			mal?: string;
		};
	};
}

interface MangaDexChapterResponse {
	data?: Array<{
		attributes?: {
			chapter?: string | null;
		};
	}>;
}
