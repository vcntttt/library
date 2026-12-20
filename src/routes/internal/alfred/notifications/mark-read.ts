import { createFileRoute } from "@tanstack/react-router";
import { handleAlfredMarkRead } from "@/lib/server/alfred-handlers";
import { createConvexServerClient } from "@/lib/server/convex";

export const Route = createFileRoute(
	"/internal/alfred/notifications/mark-read",
)({
	server: {
		handlers: {
			POST: async ({ request }) =>
				handleAlfredMarkRead(request, {
					env: process.env,
					createClient: createConvexServerClient,
				}),
		},
	},
});
