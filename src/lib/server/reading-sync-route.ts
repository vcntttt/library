import { isSameSecret } from "@convex/lib/notifications";
import type { ConvexHttpClient } from "convex/browser";
import { json, jsonError } from "@/lib/server/http";
import type { runReadingSync } from "@/lib/server/reading-sync";

export type ReadingSyncRouteDeps = {
	env: Record<string, string | undefined>;
	createClient: (ownerId: string) => ConvexHttpClient;
	runReadingSync: typeof runReadingSync;
};

// POST del job de lectura. Autentica antes de mirar el resto de la config, así una petición anónima
// no distingue si falta algo: sin secreto configurado responde el mismo 401, con el detalle en el log.
export async function handleReadingSyncPost(
	request: Request,
	deps: ReadingSyncRouteDeps,
): Promise<Response> {
	const expectedSecret = deps.env.READING_SYNC_SECRET;
	const receivedSecret =
		request.headers.get("x-reading-sync-secret") ??
		request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
	if (!expectedSecret) {
		console.error("[reading/internal-sync] falta READING_SYNC_SECRET");
	}
	if (
		!expectedSecret ||
		!receivedSecret ||
		!isSameSecret(receivedSecret, expectedSecret)
	) {
		return jsonError("No autorizado.", 401);
	}

	const ownerId = deps.env.READING_INTEGRATION_OWNER_ID?.trim();
	const rootPath = deps.env.READING_BOOKS_PATH;
	if (!ownerId || !rootPath) {
		console.error("[reading/internal-sync] config incompleta", {
			ownerId: Boolean(ownerId),
			rootPath: Boolean(rootPath),
		});
		return jsonError("Servicio no disponible.", 503);
	}

	try {
		const client = deps.createClient(ownerId);
		return json(await deps.runReadingSync(client, rootPath, "automatic"));
	} catch (error) {
		console.error("[reading/internal-sync] import failed", error);
		return jsonError(
			error instanceof Error
				? error.message
				: "No se pudo importar la biblioteca de lectura.",
			500,
		);
	}
}
