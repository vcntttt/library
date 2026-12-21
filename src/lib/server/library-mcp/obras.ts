import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ConvexHttpClient } from "convex/browser";
import { z } from "zod";
import { buildCreateInput } from "@/components/add-obra/obra-draft";
import { buildProgressPatch } from "@/components/obra-edit-patches";
import { resolveCustomPatchValue } from "@/lib/custom-fields";
import { getMetadataHealth } from "@/lib/metadata/health";
import {
	getMetadataDetails,
	providerByType,
	searchMetadata,
} from "@/lib/metadata/providers";
import {
	buildMetadataRefreshPatch,
	mergeProviderProgress,
} from "@/lib/metadata/refresh";
import { getInitialProgressTotal } from "@/lib/progress";
import type { Obra } from "@/lib/types";
import { parseDateInput } from "@/lib/utils";
import { run } from "./result";

const obraType = z.enum([
	"book",
	"movie",
	"series",
	"anime",
	"manga",
	"manhwa",
]);
const obraStatus = z.enum([
	"backlog",
	"in-progress",
	"paused",
	"hiatus",
	"finished",
	"dropped",
]);
const obraFormat = z.enum(["physical", "ebook", "audiobook"]);
const metadataSource = z.enum([
	"google-books",
	"open-library",
	"apple-books",
	"amazon",
	"tmdb",
	"anilist",
	"manhwaweb",
]);
const obraId = z.string().min(1);
const year = z.number().int().min(1).max(9999);
const progress = z
	.object({ current: z.number().min(0), total: z.number().min(0) })
	.describe("Páginas, capítulos o episodios actuales sobre el total.");
const date = z
	.string()
	.refine((value) => parseDateInput(value) !== undefined, {
		message: "La fecha debe existir y usar el formato YYYY-MM-DD.",
	})
	.describe("Fecha YYYY-MM-DD en Chile.");

function summarizeObra(obra: Obra) {
	return {
		id: obra.id,
		title: obra.title,
		type: obra.type,
		status: obra.status,
		creator: obra.creator,
		year: obra.year,
		tags: obra.tags,
		progress: obra.progress,
		readingProgressPercent: obra.readingProgressPercent,
		reviewStatus: obra.reviewStatus,
		startedAt: obra.startedAt,
		finishedAt: obra.finishedAt,
		updatedAt: obra.updatedAt,
	};
}

// `undefined` deja el valor como está y `null` lo vacía.
function toTimestamp(value: string | null | undefined) {
	return value == null ? value : parseDateInput(value);
}

export function registerObraTools(server: McpServer, client: ConvexHttpClient) {
	async function requireObra(id: string): Promise<Obra> {
		const obra = await client.query(api.obras.get, { id: id as Id<"obras"> });
		if (!obra) throw new Error("Obra no encontrada.");
		return obra;
	}

	server.registerTool(
		"library_list_obras",
		{
			title: "Listar obras",
			description:
				"Lista obras de la biblioteca con un resumen compacto (estado, progreso, etiquetas). Filtra por estado, tipo, texto del título o información faltante. Para 'qué estoy leyendo/viendo' usa status=in-progress; para el backlog, status=backlog.",
			inputSchema: {
				status: obraStatus.optional(),
				type: obraType.optional(),
				search: z
					.string()
					.min(1)
					.optional()
					.describe(
						"Texto contenido en el título o el autor, sin distinguir mayúsculas.",
					),
				incomplete: z
					.boolean()
					.optional()
					.describe(
						"Con true, solo obras a las que les falta información (la vista Sanidad), con missingMetadata.",
					),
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
		({ status, type, search, incomplete, limit }) =>
			run(async () => {
				const take = limit ?? 50;
				const obras: Obra[] = await client.query(api.obras.list, {
					status,
					type,
					limit: search || incomplete ? 500 : take,
				});
				const needle = search?.toLowerCase();
				const matches = needle
					? obras.filter(
							(obra) =>
								obra.title.toLowerCase().includes(needle) ||
								obra.creator?.toLowerCase().includes(needle),
						)
					: obras;
				if (!incomplete) return matches.slice(0, take).map(summarizeObra);
				return matches
					.map((obra) => ({
						...summarizeObra(obra),
						missingMetadata: getMetadataHealth(obra).missing,
					}))
					.filter((obra) => obra.missingMetadata.length > 0)
					.slice(0, take);
			}),
	);

	server.registerTool(
		"library_get_obra",
		{
			title: "Obtener obra",
			description:
				"Devuelve una obra completa: metadatos, reseña, citas, progreso y estado de lectura.",
			inputSchema: { id: obraId },
			annotations: { readOnlyHint: true },
		},
		({ id }) => run(() => requireObra(id)),
	);

	server.registerTool(
		"library_search_metadata",
		{
			title: "Buscar en proveedores",
			description:
				"Busca una obra en su proveedor externo (TMDB, AniList, Google Books…) por título o enlace. Usa el source e id del resultado como external en library_create_obra.",
			inputSchema: {
				query: z.string().min(1),
				type: obraType,
				provider: metadataSource
					.optional()
					.describe("Por defecto, el proveedor habitual del tipo."),
			},
			annotations: { readOnlyHint: true, openWorldHint: true },
		},
		({ query, type, provider }) =>
			run(() => searchMetadata(provider ?? providerByType[type], query, type)),
	);

	server.registerTool(
		"library_create_obra",
		{
			title: "Crear obra",
			description:
				"Agrega una obra a la biblioteca. Con external trae portada, autor, año y total desde el proveedor; sin él, title es obligatorio. Si la obra ya existe se rechaza: cambia la existente con library_update_obra. Pide confirmación antes de crearla.",
			inputSchema: {
				type: obraType,
				external: z
					.object({ source: metadataSource, id: z.string().min(1) })
					.optional()
					.describe("Resultado elegido de library_search_metadata."),
				title: z.string().min(1).optional(),
				status: obraStatus.optional().describe("Por defecto backlog."),
				creator: z.string().optional(),
				year: year.optional(),
				format: obraFormat
					.optional()
					.describe("Solo libros. Por defecto ebook."),
				coverUrl: z.string().url().optional(),
				progress: progress.optional(),
				startedAt: date.optional(),
				finishedAt: date.optional(),
				review: z.string().optional(),
				tags: z.array(z.string()).optional(),
				recommendedBy: z.string().optional(),
				readingUrl: z.string().url().optional(),
				sourceUrl: z.string().url().optional(),
			},
		},
		(input) =>
			run(async () => {
				const { type, external } = input;
				const details = external
					? await getMetadataDetails(external.source, external.id, type)
					: null;
				const title = input.title ?? details?.title;
				if (!title?.trim()) throw new Error("El título es obligatorio.");
				const base = buildCreateInput(
					{ type, details, selected: external ? { ...external, title } : null },
					{
						title,
						creator: input.creator,
						year: input.year?.toString(),
						format: input.format ?? "ebook",
					},
					input.status ?? "backlog",
					"",
				);
				const obra = await client.mutation(api.obras.create, {
					...base,
					progress: input.progress ?? base.progress,
					sourceUrl: input.sourceUrl ?? base.sourceUrl,
					customCoverUrl: input.coverUrl,
					startedAt: toTimestamp(input.startedAt) ?? undefined,
					finishedAt: toTimestamp(input.finishedAt) ?? undefined,
					review: input.review,
					tags: input.tags,
					recommendedBy: input.recommendedBy,
					readingUrl: input.readingUrl,
				});
				return summarizeObra(obra);
			}),
	);

	server.registerTool(
		"library_update_obra",
		{
			title: "Actualizar obra",
			description:
				"Edita cualquier dato de una obra. Lo que se omite no cambia y null lo vacía; title=null recupera el título del proveedor. Para terminarla usa status=finished; al registrar avance en una pendiente, envía también status=in-progress. tags y quotes reemplazan la lista completa. El progreso de obras con documento de lectura vinculado lo controla KOReader y no se puede editar. Pide confirmación antes de modificar.",
			inputSchema: {
				id: obraId,
				status: obraStatus.optional(),
				title: z.string().min(1).nullable().optional(),
				creator: z.string().min(1).nullable().optional(),
				year: year.nullable().optional(),
				coverUrl: z.string().url().nullable().optional(),
				format: obraFormat.nullable().optional().describe("Solo libros."),
				progress: progress.nullable().optional(),
				progressSeasons: z
					.array(
						z.object({
							seasonNumber: z.number().int().min(0),
							episodeCount: z.number().int().min(0),
						}),
					)
					.nullable()
					.optional()
					.describe("Episodios de cada temporada; reemplaza la lista."),
				startedAt: date
					.nullable()
					.optional()
					.describe(
						"Fecha YYYY-MM-DD en Chile. En películas equivale a finishedAt.",
					),
				finishedAt: date.nullable().optional(),
				review: z.string().min(1).nullable().optional(),
				quotes: z
					.array(
						z.object({
							id: z
								.string()
								.optional()
								.describe("El de library_get_obra, para conservar la cita."),
							content: z.string().min(1),
							characterName: z.string().optional(),
						}),
					)
					.optional()
					.describe("Reemplaza todas las citas: incluye las que se conservan."),
				tags: z.array(z.string()).optional(),
				recommendedBy: z.string().nullable().optional(),
				readingUrl: z.string().url().nullable().optional(),
				sourceUrl: z.string().url().nullable().optional(),
			},
		},
		({ id, ...changes }) =>
			run(async () => {
				if (Object.values(changes).every((value) => value === undefined)) {
					throw new Error("No hay cambios que aplicar.");
				}
				const obra = await requireObra(id);
				const {
					title,
					creator,
					year: nextYear,
					coverUrl,
					quotes,
					...rest
				} = changes;
				let startedAt = toTimestamp(changes.startedAt);
				let finishedAt = toTimestamp(changes.finishedAt);
				if (obra.type === "movie") {
					finishedAt = finishedAt === undefined ? startedAt : finishedAt;
					startedAt = finishedAt;
				}
				const updated = await client.mutation(api.obras.update, {
					id: id as Id<"obras">,
					patch: {
						...rest,
						startedAt,
						finishedAt,
						customTitle: title,
						customCreator:
							creator === null
								? resolveCustomPatchValue({
										next: undefined,
										custom: obra.customCreator,
										original: obra.originalCreator,
										blank: "",
									})
								: creator,
						customYear:
							nextYear === null
								? resolveCustomPatchValue({
										next: undefined,
										custom: obra.customYear,
										original: obra.originalYear,
										blank: 0,
									})
								: nextYear,
						customCoverUrl:
							coverUrl === null
								? resolveCustomPatchValue({
										next: undefined,
										custom: obra.customCoverUrl,
										original: obra.originalCoverUrl,
										blank: "",
									})
								: coverUrl,
						quotes: quotes?.map((quote) => ({
							...quote,
							id: quote.id as Id<"obraQuotes"> | undefined,
						})),
					},
				});
				return summarizeObra(updated);
			}),
	);

	server.registerTool(
		"library_refresh_metadata",
		{
			title: "Actualizar información",
			description:
				"Vuelve a consultar el proveedor de una obra y actualiza título, autor, año, portada, temporadas y total. Conserva lo personalizado y el avance. Pide confirmación antes de usarla.",
			inputSchema: { id: obraId },
			annotations: { openWorldHint: true },
		},
		({ id }) =>
			run(async () => {
				const obra = await requireObra(id);
				if (!obra.external) {
					throw new Error("La obra no tiene un proveedor externo.");
				}
				const details = await getMetadataDetails(
					obra.external.source,
					obra.external.id,
					obra.type,
					true,
				);
				const progressValues = mergeProviderProgress(
					{
						progressCurrent: obra.progress?.current ?? 0,
						progressTotal: getInitialProgressTotal(obra),
						progressSeasons: obra.progressSeasons ?? [],
					},
					details,
				);
				const updated = await client.mutation(api.obras.update, {
					id: id as Id<"obras">,
					patch: {
						...buildMetadataRefreshPatch(obra, details),
						...buildProgressPatch(progressValues, obra),
					},
				});
				return {
					...summarizeObra(updated),
					missingMetadata: getMetadataHealth(updated).missing,
				};
			}),
	);

	server.registerTool(
		"library_delete_obra",
		{
			title: "Eliminar obra",
			description:
				"Elimina una obra con su reseña y sus citas, y desvincula su documento de lectura. No se puede deshacer: revisa la obra con library_get_obra, di cuál es (título, año y estado) y pide confirmación antes de eliminarla.",
			inputSchema: { id: obraId },
			annotations: { destructiveHint: true },
		},
		({ id }) =>
			run(async () => {
				const obra = await requireObra(id);
				await client.mutation(api.obras.remove, { id: id as Id<"obras"> });
				return { deleted: summarizeObra(obra) };
			}),
	);

	server.registerTool(
		"library_list_pending_reviews",
		{
			title: "Reseñas pendientes",
			description: "Lista obras terminadas que aún esperan una reseña.",
			inputSchema: { limit: z.number().int().min(1).max(100).optional() },
			annotations: { readOnlyHint: true },
		},
		({ limit }) =>
			run(async () => {
				const obras: Obra[] = await client.query(api.obras.listPendingReviews, {
					limit,
				});
				return obras.map(summarizeObra);
			}),
	);

	server.registerTool(
		"library_save_review",
		{
			title: "Guardar reseña",
			description:
				"Guarda la reseña de una obra terminada. Redacta la reseña con la persona y confirma el texto antes de guardar.",
			inputSchema: { id: obraId, review: z.string().min(1) },
		},
		({ id, review }) =>
			run(async () => {
				const obra = await client.mutation(api.obras.saveReview, {
					id: id as Id<"obras">,
					review,
				});
				return summarizeObra(obra);
			}),
	);

	server.registerTool(
		"library_set_review_status",
		{
			title: "Posponer u omitir reseña",
			description:
				"Para una obra terminada sin reseña: pending la deja pendiente para después y skipped la omite.",
			inputSchema: { id: obraId, status: z.enum(["pending", "skipped"]) },
		},
		({ id, status }) =>
			run(async () => {
				await client.mutation(
					status === "skipped" ? api.obras.skipReview : api.obras.snoozeReview,
					{ id: id as Id<"obras"> },
				);
				return { id, reviewStatus: status };
			}),
	);
}
