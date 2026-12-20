import { createFileRoute } from "@tanstack/react-router";
import { handleAlfredPull } from "@/lib/server/alfred-handlers";
import { createConvexServerClient } from "@/lib/server/convex";

export const Route = createFileRoute("/internal/alfred/notifications/pull")({
	server: {
		handlers: {
			POST: async ({ request }) =>
				handleAlfredPull(request, {
					env: process.env,
					createClient: createConvexServerClient,
				}),
		},
	},
});
