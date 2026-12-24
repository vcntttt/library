import { api } from "@convex/_generated/api";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ConvexHttpClient } from "convex/browser";
import { z } from "zod";
import { run } from "./result";

// Conectar Stremio pide la contraseña de la cuenta, así que solo se hace en la interfaz.
export function registerPlatformTools(
	server: McpServer,
	client: ConvexHttpClient,
) {
	server.registerTool(
		"library_get_platforms",
		{
			title: "Consultar plataformas",
			description:
				"Devuelve las plataformas de streaming elegidas y el estado de la conexión con Stremio.",
			annotations: { readOnlyHint: true },
		},
		() =>
			run(async () => {
				const [preferences, connection] = await Promise.all([
					client.query(api.platforms.getPreferences, {}),
					client.query(api.stremio.status, {}),
				]);
				return {
					...preferences,
					stremio: connection
						? {
								connected: true,
								lastSyncedAt: connection.lastSyncedAt,
								lastError: connection.lastError,
								nextSyncAt: connection.nextSyncAt,
							}
						: { connected: false },
				};
			}),
	);

	server.registerTool(
		"library_save_platforms",
		{
			title: "Guardar plataformas",
			description:
				"Cambia las plataformas de streaming disponibles o si se ofrecen enlaces a Stremio. providers reemplaza la lista completa; lo que se omite no cambia. Pide confirmación antes de guardar.",
			inputSchema: {
				providers: z.array(z.string().min(1)).max(30).optional(),
				stremioEnabled: z.boolean().optional(),
			},
		},
		({ providers, stremioEnabled }) =>
			run(async () => {
				if (providers === undefined && stremioEnabled === undefined) {
					throw new Error("No hay cambios que aplicar.");
				}
				const current = await client.query(api.platforms.getPreferences, {});
				await client.mutation(api.platforms.savePreferences, {
					providers: providers ?? current.providers,
					stremioEnabled: stremioEnabled ?? current.stremioEnabled,
				});
				return client.query(api.platforms.getPreferences, {});
			}),
	);

	server.registerTool(
		"library_sync_stremio",
		{
			title: "Sincronizar Stremio",
			description:
				"Lee ahora lo visto en Stremio: actualiza el progreso y sugiere lo que falta en la Bandeja. Requiere una cuenta conectada desde la interfaz.",
		},
		() =>
			run(async () => {
				if (!(await client.query(api.stremio.status, {}))) {
					throw new Error("Stremio no está conectado.");
				}
				await client.action(api.stremio.syncNow, {});
				const connection = await client.query(api.stremio.status, {});
				return {
					lastSyncedAt: connection?.lastSyncedAt,
					lastError: connection?.lastError,
				};
			}),
	);

	server.registerTool(
		"library_disconnect_stremio",
		{
			title: "Desconectar Stremio",
			description:
				"Desconecta la cuenta de Stremio. Volver a conectarla exige la contraseña y solo se puede en la interfaz. Pide confirmación antes de usarla.",
			annotations: { destructiveHint: true },
		},
		() =>
			run(async () => {
				await client.mutation(api.stremio.disconnect, {});
				return { connected: false };
			}),
	);
}
