import { createFileRoute } from "@tanstack/react-router";
import { searchCovers } from "@/lib/metadata/providers";
import {
	isUnauthorizedError,
	requireConvexSessionFromRequest,
} from "@/lib/server/convex";
import { json, jsonError } from "@/lib/server/http";
import { isObraType } from "@/lib/types";

export const Route = createFileRoute("/api/metadata/covers")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				try {
					await requireConvexSessionFromRequest(request);
				} catch (error) {
					if (!isUnauthorizedError(error)) {
						console.error("[metadata/covers] session validation failed", error);
						return jsonError("No se pudo validar la sesion.", 500);
					}
					return jsonError("No autorizado.", 401);
				}

				const params = new URL(request.url).searchParams;
				const type = params.get("type") ?? "";
				const title = params.get("title")?.trim() ?? "";
				if (!title || !isObraType(type)) {
					return jsonError("Parametros invalidos.");
				}

				try {
					const covers = await searchCovers({
						type,
						title,
						author: params.get("author") ?? undefined,
						tmdbId: params.get("tmdbId") ?? undefined,
					});
					return json({ covers });
				} catch (error) {
					return jsonError(
						error instanceof Error
							? error.message
							: "No se pudieron buscar portadas.",
					);
				}
			},
		},
	},
});
