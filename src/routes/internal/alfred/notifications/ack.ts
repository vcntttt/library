import { createFileRoute } from "@tanstack/react-router";
import { handleAlfredAck } from "@/lib/server/alfred-handlers";
import { createConvexServerClient } from "@/lib/server/convex";

export const Route = createFileRoute("/internal/alfred/notifications/ack")({
	server: {
		handlers: {
			POST: async ({ request }) =>
				handleAlfredAck(request, {
					env: process.env,
					createClient: createConvexServerClient,
				}),
		},
	},
});
