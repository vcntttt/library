import { createFileRoute } from "@tanstack/react-router";
import {
	AnnotationContextError,
	readAnnotationContext,
} from "@/lib/server/annotation-context";
import {
	createConvexServerClient,
	isForbiddenIntegrationError,
	isIntegrationOwnerNotConfiguredError,
	isUnauthorizedError,
	requireReadingIntegrationOwner,
} from "@/lib/server/convex";
import { json, jsonError, readJson } from "@/lib/server/http";

export const Route = createFileRoute("/api/reading/context")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				try {
					await requireReadingIntegrationOwner(request);
				} catch (error) {
					if (isIntegrationOwnerNotConfiguredError(error)) {
						return jsonError(
							"Falta configurar READING_INTEGRATION_OWNER_ID.",
							503,
						);
					}
					if (isForbiddenIntegrationError(error))
						return jsonError("No autorizado.", 403);
					return jsonError(
						!isUnauthorizedError(error)
							? "No se pudo validar la sesión."
							: "No autorizado.",
						!isUnauthorizedError(error) ? 500 : 401,
					);
				}

				const body = await readJson<{ annotationId?: string; text?: string }>(
					request,
				);
				const token = request.headers
					.get("authorization")
					?.replace(/^Bearer\s+/i, "");
				if (!token) return jsonError("No autorizado.", 401);
				if (!body?.annotationId) return jsonError("Falta annotationId.");

				try {
					const client = createConvexServerClient();
					client.setAuth(token);
					return json(
						await readAnnotationContext(
							client,
							process.env.READING_BOOKS_PATH,
							body.annotationId,
							body.text,
						),
					);
				} catch (error) {
					if (error instanceof AnnotationContextError) {
						return jsonError(error.message, error.status);
					}
					console.error("[reading/context] extraction failed", error);
					return jsonError(
						error instanceof Error
							? error.message
							: "No se pudo extraer el contexto.",
						500,
					);
				}
			},
		},
	},
});
