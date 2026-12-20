import { api as convexApi } from "@convex/_generated/api";
import { isSameSecret } from "@convex/lib/notifications";
import type { ConvexHttpClient } from "convex/browser";
import { json, jsonError, readJson } from "@/lib/server/http";

export type AlfredRouteDeps = {
	env: Record<string, string | undefined>;
	createClient: () => Pick<ConvexHttpClient, "mutation">;
};

// Valida el secreto de Alfred antes de tocar Convex; Convex lo vuelve a comprobar con el mismo valor.
// Sin secreto configurado responde el mismo 401, para no revelar la configuración a quien no se autenticó.
function checkAlfredSecret(request: Request, env: AlfredRouteDeps["env"]) {
	const expected = env.ALFRED_NOTIFY_SECRET;
	if (!expected) console.error("[alfred] falta ALFRED_NOTIFY_SECRET");

	const received = request.headers.get("x-library-secret");
	if (!expected || !received || !isSameSecret(received, expected)) {
		return jsonError("No autorizado.", 401);
	}
	return null;
}

export async function handleAlfredPull(
	request: Request,
	deps: AlfredRouteDeps,
): Promise<Response> {
	const authError = checkAlfredSecret(request, deps.env);
	if (authError) return authError;

	const body = await readJson<{ limit?: number }>(request);
	const client = deps.createClient();
	return json(
		await client.mutation(convexApi.notifications.pull, {
			secret: request.headers.get("x-library-secret") ?? "",
			limit: typeof body?.limit === "number" ? body.limit : undefined,
		}),
	);
}

export async function handleAlfredAck(
	request: Request,
	deps: AlfredRouteDeps,
): Promise<Response> {
	const authError = checkAlfredSecret(request, deps.env);
	if (authError) return authError;

	const body = await readJson<{
		eventId?: string;
		status?: "delivered" | "failed";
		error?: string;
	}>(request);
	if (
		!body ||
		typeof body.eventId !== "string" ||
		(body.status !== "delivered" && body.status !== "failed")
	) {
		return jsonError("Payload invalido.");
	}

	const client = deps.createClient();
	return json(
		await client.mutation(convexApi.notifications.ack, {
			secret: request.headers.get("x-library-secret") ?? "",
			eventId: body.eventId,
			status: body.status,
			error: typeof body.error === "string" ? body.error : undefined,
		}),
	);
}

export async function handleAlfredMarkRead(
	request: Request,
	deps: AlfredRouteDeps,
): Promise<Response> {
	const authError = checkAlfredSecret(request, deps.env);
	if (authError) return authError;

	const body = await readJson<{ eventId?: string }>(request);
	if (!body || typeof body.eventId !== "string" || !body.eventId.trim()) {
		return jsonError("Payload invalido.");
	}

	const client = deps.createClient();
	return json(
		await client.mutation(convexApi.notifications.markRead, {
			secret: request.headers.get("x-library-secret") ?? "",
			eventId: body.eventId,
		}),
	);
}
