import { isSameSecret } from "@convex/lib/notifications";
import { createFileRoute } from "@tanstack/react-router";
import { createConvexServiceClient } from "@/lib/server/convex";
import { json, jsonError } from "@/lib/server/http";
import { runReadingSync } from "@/lib/server/reading-sync";

export const Route = createFileRoute("/api/internal/reading/sync")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				const ownerId = process.env.READING_INTEGRATION_OWNER_ID?.trim();
				const expectedSecret = process.env.READING_SYNC_SECRET;
				const rootPath = process.env.READING_BOOKS_PATH;
				const missingConfig = [
					["READING_INTEGRATION_OWNER_ID", ownerId],
					["READING_SYNC_SECRET", expectedSecret],
					["READING_BOOKS_PATH", rootPath],
				].filter(([, value]) => !value);
				// Antes de autenticar no se revela qué variable falta; queda en el log del servidor.
				if (!ownerId || !expectedSecret || !rootPath) {
					console.error(
						"[reading/internal-sync] config incompleta",
						missingConfig.map(([name]) => name),
					);
					return jsonError("Servicio no disponible.", 503);
				}

				const receivedSecret =
					request.headers.get("x-reading-sync-secret") ??
					request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
				if (!receivedSecret || !isSameSecret(receivedSecret, expectedSecret)) {
					return jsonError("No autorizado.", 401);
				}

				try {
					const client = createConvexServiceClient(ownerId);
					return json(await runReadingSync(client, rootPath, "automatic"));
				} catch (error) {
					console.error("[reading/internal-sync] import failed", error);
					return jsonError(
						error instanceof Error
							? error.message
							: "No se pudo importar la biblioteca de lectura.",
						500,
					);
				}
			},
		},
	},
});
