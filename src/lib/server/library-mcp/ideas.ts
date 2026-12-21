import { api } from "@convex/_generated/api";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ConvexHttpClient } from "convex/browser";
import { z } from "zod";
import {
	createIdeaFile,
	readIdeaFile,
	writeIdeaFile,
} from "@/lib/server/idea-files";
import { syncIdeas } from "@/lib/server/idea-sync";
import { run } from "./result";

function requireVaultPath(vaultPath: string | undefined) {
	if (!vaultPath) throw new Error("Falta configurar OBSIDIAN_VAULT_PATH.");
	return vaultPath;
}

export function registerIdeaTools(
	server: McpServer,
	client: ConvexHttpClient,
	vaultPath: string | undefined,
) {
	server.registerTool(
		"library_list_ideas",
		{
			title: "Listar ideas",
			description:
				"Lista las ideas revisables (notas de Obsidian indexadas). Con dueOnly=true devuelve solo las que toca repasar hoy.",
			inputSchema: {
				dueOnly: z.boolean().optional(),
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
		({ dueOnly, limit }) =>
			run(async () => {
				const take = limit ?? 30;
				const ideas = dueOnly
					? await client.query(api.ideas.listDue, { limit: take })
					: (await client.query(api.ideas.list, {})).slice(0, take);
				return ideas.map((idea) => ({
					relativePath: idea.relativePath,
					title: idea.title,
					reviewDueAt: idea.reviewDueAt,
					reviewedAt: idea.reviewedAt,
					updatedAt: idea.updatedAt,
				}));
			}),
	);

	server.registerTool(
		"library_read_idea",
		{
			title: "Leer idea",
			description:
				"Devuelve el Markdown de una idea y su contentHash, necesario para editarla después.",
			inputSchema: { relativePath: z.string().min(1) },
			annotations: { readOnlyHint: true },
		},
		({ relativePath }) =>
			run(async () => {
				const file = await readIdeaFile(
					requireVaultPath(vaultPath),
					relativePath,
				);
				return {
					relativePath: file.relativePath,
					title: file.title,
					contentHash: file.contentHash,
					content: file.content,
				};
			}),
	);

	server.registerTool(
		"library_create_idea",
		{
			title: "Crear idea",
			description:
				"Crea una nota de idea en el vault de Obsidian y la indexa para repasarla. El contenido es Markdown libre; el título se agrega como encabezado si falta. Pide confirmación antes de crear.",
			inputSchema: {
				title: z.string().trim().min(1),
				content: z.string().optional(),
			},
		},
		({ title, content }) =>
			run(async () => {
				const file = await createIdeaFile(
					requireVaultPath(vaultPath),
					title,
					content ?? "",
				);
				await client.mutation(api.ideas.upsert, {
					idea: {
						relativePath: file.relativePath,
						title: file.title,
						contentHash: file.contentHash,
						fileModifiedAt: file.fileModifiedAt,
					},
				});
				return {
					relativePath: file.relativePath,
					title: file.title,
					contentHash: file.contentHash,
				};
			}),
	);

	server.registerTool(
		"library_update_idea",
		{
			title: "Editar idea",
			description:
				"Reemplaza el Markdown completo de una idea existente. Exige el contentHash obtenido con library_read_idea; si la nota cambió desde entonces (por ejemplo en Obsidian), devuelve conflict=true con el contenido actual y no escribe. Muestra el cambio a la persona y confirma antes de guardar.",
			inputSchema: {
				relativePath: z.string().min(1),
				content: z.string().min(1),
				contentHash: z.string().min(1),
			},
		},
		({ relativePath, content, contentHash }) =>
			run(async () => {
				const outcome = await writeIdeaFile(
					requireVaultPath(vaultPath),
					relativePath,
					content,
					contentHash,
				);
				if (outcome.conflict) {
					return {
						conflict: true,
						message:
							"La idea cambió desde que la leíste. Revisa el contenido actual y vuelve a intentarlo.",
						current: outcome.current && {
							contentHash: outcome.current.contentHash,
							content: outcome.current.content,
						},
					};
				}
				const file = outcome.current;
				await client.mutation(api.ideas.upsert, {
					idea: {
						relativePath: file.relativePath,
						title: file.title,
						contentHash: file.contentHash,
						fileModifiedAt: file.fileModifiedAt,
					},
				});
				return {
					conflict: false,
					relativePath: file.relativePath,
					title: file.title,
					contentHash: file.contentHash,
				};
			}),
	);

	server.registerTool(
		"library_review_idea",
		{
			title: "Registrar repaso de idea",
			description:
				"Registra cómo salió el repaso de una idea (again, hard, good, easy) y programa el siguiente.",
			inputSchema: {
				relativePath: z.string().min(1),
				rating: z.enum(["again", "hard", "good", "easy"]),
			},
		},
		({ relativePath, rating }) =>
			run(async () => {
				await client.mutation(api.ideas.review, { relativePath, rating });
				return { relativePath, rating };
			}),
	);

	server.registerTool(
		"library_sync_ideas",
		{
			title: "Sincronizar ideas",
			description:
				"Vuelve a leer las notas de ideas del vault de Obsidian e indexa las nuevas o cambiadas para repasarlas.",
		},
		() => run(() => syncIdeas(client, requireVaultPath(vaultPath))),
	);
}
