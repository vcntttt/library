import type { api as convexApi } from "@convex/_generated/api";
import type { FunctionReturnType } from "convex/server";

export type GalleryEntry = FunctionReturnType<
	typeof convexApi.reading.listAnnotations
>[number];
// Fisher-Yates con semilla: la misma semilla repite el orden.
export function shuffleEntries<T>(array: readonly T[], seed: number): T[] {
	const result = [...array];
	let s = seed;
	for (let i = result.length - 1; i > 0; i--) {
		// Simple mulberry32-style PRNG step
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		const j = Math.floor(r * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
}

interface GalleryFilter {
	searchQuery: string;
	selectedDocumentId: string;
	books: ReadonlyMap<string, { title: string; author?: string }>;
}

// Busca en pasajes, notas, comentarios, capítulo, libro y autor; "all" no filtra por libro.
export function filterGalleryEntries(
	entries: readonly GalleryEntry[],
	{ searchQuery, selectedDocumentId, books }: GalleryFilter,
) {
	const term = searchQuery.trim().toLocaleLowerCase();

	return entries.filter(({ annotation }) => {
		if (
			selectedDocumentId !== "all" &&
			annotation.documentId !== selectedDocumentId
		) {
			return false;
		}
		if (!term) return true;

		const book = books.get(annotation.documentId);
		return [
			annotation.text,
			annotation.originalText,
			annotation.curatedText,
			annotation.note,
			annotation.comment,
			annotation.chapter,
			book?.title,
			book?.author,
		].some((value) => value?.toLocaleLowerCase().includes(term));
	});
}
