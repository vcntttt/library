import { fetchJson, parseChapterNumber } from "./shared";

export function extractMangaPlusTitleId(
	externalLinks?: Array<{ site?: string; url?: string }> | null,
) {
	if (!externalLinks?.length) return undefined;

	for (const link of externalLinks) {
		if (!link?.url) continue;
		if (!link.site?.toLowerCase().includes("manga plus")) continue;
		const match = link.url.match(/\/titles\/(\d+)/i);
		if (match?.[1]) return match[1];
	}

	return undefined;
}

export async function getMangaPlusLatestChapter(titleId: string) {
	try {
		const response = await fetchJson<MangaPlusTitleDetailResponse>(
			`https://jumpg-webapi.tokyo-cdn.com/api/title_detailV3?title_id=${encodeURIComponent(titleId)}&format=json`,
		);
		const groups = response?.success?.titleDetailView?.chapterListGroup ?? [];
		const chapters = groups.flatMap((group) => [
			...(group.firstChapterList ?? []),
			...(group.midChapterList ?? []),
			...(group.lastChapterList ?? []),
		]);
		const numbers = chapters
			.map((chapter) => {
				return (
					parseChapterNumber(chapter.name) ??
					parseChapterNumber(chapter.subTitle)
				);
			})
			.filter((value): value is number => value !== undefined);

		if (!numbers.length) return undefined;
		return Math.max(...numbers);
	} catch (error) {
		void error;
		return undefined;
	}
}

interface MangaPlusTitleDetailResponse {
	success?: {
		titleDetailView?: {
			chapterListGroup?: Array<{
				firstChapterList?: MangaPlusChapter[];
				midChapterList?: MangaPlusChapter[];
				lastChapterList?: MangaPlusChapter[];
			}>;
		};
	};
}

interface MangaPlusChapter {
	name?: string;
	subTitle?: string;
}
