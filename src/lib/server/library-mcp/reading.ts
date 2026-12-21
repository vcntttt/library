import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ConvexHttpClient } from "convex/browser";
import { z } from "zod";
import { readAnnotationContext } from "@/lib/server/annotation-context";
import { runReadingSync } from "@/lib/server/reading-sync";
import { run } from "./result";

function requireBooksPath(booksPath: string | undefined) {
	if (!booksPath) throw new Error("Falta configurar READING_BOOKS_PATH.");
	return booksPath;
}

export function registerReadingTools(
	server: McpServer,
	client: ConvexHttpClient,
	booksPath: string | undefined,
) {
	server.registerTool(
		"library_list_annotations",
		{
			title: "Listar anotaciones",
			description:
				"Lista anotaciones de lectura (subrayados y notas de KOReader) con su documento. Por defecto solo las pendientes de procesar.",
			inputSchema: {
				status: z
					.enum(["unprocessed", "kept", "ignored"])
					.optional()
					.describe("Por defecto unprocessed."),
				limit: z
					.number()
					.int()
					.min(1)
					.max(100)
					.optional()
					.describe("Por defecto 30."),
			},
			annotations: { readOnlyHint: true },
		},
		({ status, limit }) =>
			run(async () => {
				const rows = await client.query(api.reading.listAnnotations, {
					status: status ?? "unprocessed",
					limit: limit ?? 30,
				});
				return rows.map(({ annotation, document }) => ({
					id: annotation._id,
					status: annotation.status,
					text: annotation.text,
					comment: annotation.comment,
					note: annotation.note,
					chapter: annotation.chapter,
					document: document && {
						title: document.title,
						obraId: document.obraId,
					},
				}));
			}),
	);

	server.registerTool(
		"library_set_annotation_status",
		{
			title: "Cambiar estado de anotación",
			description:
				"Marca una anotación como conservada (kept), ignorada (ignored) o la devuelve a pendiente (unprocessed). Confirma con la persona antes de procesar varias.",
			inputSchema: {
				id: z.string().min(1),
				status: z.enum(["unprocessed", "kept", "ignored"]),
			},
		},
		({ id, status }) =>
			run(async () => {
				await client.mutation(api.reading.setAnnotationStatus, {
					id: id as Id<"readingAnnotations">,
					status,
				});
				return { id, status };
			}),
	);

	server.registerTool(
		"library_keep_all_annotations",
		{
			title: "Conservar todas las anotaciones pendientes",
			description:
				"Marca como conservadas todas las anotaciones sin procesar de una sola vez. Indica cuántas hay y pide confirmación antes de usarla.",
		},
		() =>
			run(() => client.mutation(api.reading.keepAllUnprocessedAnnotations, {})),
	);

	server.registerTool(
		"library_curate_annotation",
		{
			title: "Curar anotación",
			description:
				"Guarda el texto corregido y el comentario de una anotación, y la marca como conservada. Reemplaza ambos campos: envía el valor actual del que no cambie, o vacío para borrarlo. Un texto vacío recupera el subrayado original.",
			inputSchema: {
				id: z.string().min(1),
				curatedText: z.string(),
				comment: z.string(),
			},
		},
		({ id, curatedText, comment }) =>
			run(async () => {
				await client.mutation(api.reading.updateAnnotationCuration, {
					id: id as Id<"readingAnnotations">,
					curatedText,
					comment,
				});
				return { id, status: "kept" };
			}),
	);

	server.registerTool(
		"library_get_annotation_context",
		{
			title: "Contexto de anotación",
			description:
				"Busca en el EPUB los párrafos que rodean una anotación. Los demás formatos responden status=unsupported.",
			inputSchema: { id: z.string().min(1) },
			annotations: { readOnlyHint: true },
		},
		({ id }) => run(() => readAnnotationContext(client, booksPath, id)),
	);

	server.registerTool(
		"library_list_reading_documents",
		{
			title: "Listar documentos de lectura",
			description:
				"Lista los libros detectados en KOReader, la obra a la que está vinculado cada uno y la obra sugerida si aún no tiene.",
			inputSchema: {
				limit: z
					.number()
					.int()
					.min(1)
					.max(200)
					.optional()
					.describe("Por defecto 50."),
			},
			annotations: { readOnlyHint: true },
		},
		({ limit }) =>
			run(async () => {
				const documents = await client.query(api.reading.listDocuments, {
					limit: limit ?? 50,
				});
				return documents.map((document) => ({
					id: document.id,
					title: document.title,
					author: document.author,
					format: document.format,
					obraId: document.obraId,
					suggestion: document.suggestion,
					updatedAt: document.updatedAt,
				}));
			}),
	);

	server.registerTool(
		"library_link_reading_document",
		{
			title: "Vincular documento de lectura",
			description:
				"Vincula un documento de lectura con una obra; desde entonces KOReader controla su progreso. Con obraId=null lo desvincula y quita el progreso que venía de él. Pide confirmación antes de usarla.",
			inputSchema: {
				id: z.string().min(1),
				obraId: z.string().min(1).nullable(),
			},
		},
		({ id, obraId }) =>
			run(async () => {
				await client.mutation(api.reading.linkDocument, {
					id: id as Id<"readingDocuments">,
					obraId: obraId as Id<"obras"> | null,
				});
				return { id, obraId };
			}),
	);

	server.registerTool(
		"library_sync_reading",
		{
			title: "Sincronizar lecturas",
			description:
				"Importa ahora el progreso y las anotaciones de los libros de KOReader. Puede tardar varios segundos.",
		},
		() =>
			run(() => runReadingSync(client, requireBooksPath(booksPath), "manual")),
	);

	server.registerTool(
		"library_list_reading_syncs",
		{
			title: "Historial de sincronización de lecturas",
			description:
				"Lista las últimas sincronizaciones de lectura con su resultado y sus errores.",
			inputSchema: {
				limit: z
					.number()
					.int()
					.min(1)
					.max(50)
					.optional()
					.describe("Por defecto 10."),
			},
			annotations: { readOnlyHint: true },
		},
		({ limit }) =>
			run(() => client.query(api.reading.listSyncRuns, { limit: limit ?? 10 })),
	);
}
