import { readFile, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { ConvexHttpClient } from "convex/browser";
import { extractEpubContext } from "@/lib/server/epub-context";
import { assertInsideRoot } from "@/lib/server/reading-files";

// El EPUB se lee completo en memoria; los libros reales pesan pocos MB.
const MAX_EPUB_BYTES = 50 * 1024 * 1024;

export class AnnotationContextError extends Error {
	constructor(
		message: string,
		readonly status: number,
	) {
		super(message);
		this.name = "AnnotationContextError";
	}
}

// Busca en el libro los párrafos que rodean una anotación del usuario de `client`. `text` reemplaza al texto guardado.
export async function readAnnotationContext(
	client: ConvexHttpClient,
	booksPath: string | undefined,
	annotationId: string,
	text?: string,
) {
	const source = await client.query(
		convexApi.reading.getAnnotationContextSource,
		{ id: annotationId as Id<"readingAnnotations"> },
	);
	if (!source)
		throw new AnnotationContextError("Anotación no encontrada.", 404);
	if (source.format !== "epub") {
		return { status: "unsupported" as const, candidates: [] };
	}
	if (!booksPath) {
		throw new AnnotationContextError(
			"Falta configurar READING_BOOKS_PATH.",
			503,
		);
	}

	const root = resolve(booksPath);
	const path = resolve(root, source.sourcePath);
	if (path !== root && !path.startsWith(`${root}${sep}`)) {
		throw new AnnotationContextError("La fuente de lectura no es válida.", 400);
	}
	await assertInsideRoot(root, path);
	if ((await stat(path)).size > MAX_EPUB_BYTES) {
		throw new AnnotationContextError(
			"El archivo es demasiado grande para extraer contexto.",
			413,
		);
	}
	return extractEpubContext(await readFile(path), text ?? source.text);
}
