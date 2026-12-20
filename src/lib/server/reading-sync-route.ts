import { isSameSecret } from "@convex/lib/notifications";
import type { ConvexHttpClient } from "convex/browser";
import { json, jsonError } from "@/lib/server/http";
import type { runReadingSync } from "@/lib/server/reading-sync";

export type ReadingSyncRouteDeps = {
	env: Record<string, string | undefined>;
	createClient: (ownerId: string) => ConvexHttpClient;
	runReadingSync: typeof runReadingSync;
};

// POST del job de lectura. Config incompleta responde 503 genérico sin revelar la variable: el detalle solo va al log.
export async function handleReadingSyncPost(
	request: Request,
	deps: ReadingSyncRouteDeps,
): Promise<Response> {
	const ownerId = deps.env.READING_INTEGRATION_OWNER_ID?.trim();
	const expectedSecret = deps.env.READING_SYNC_SECRET;
	const rootPath = deps.env.READING_BOOKS_PATH;
	const missingConfig = [
		["READING_INTEGRATION_OWNER_ID", ownerId],
		["READING_SYNC_SECRET", expectedSecret],
		["READING_BOOKS_PATH", rootPath],
	].filter(([, value]) => !value);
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
