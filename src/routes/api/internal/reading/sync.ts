import { createFileRoute } from "@tanstack/react-router";
import { createConvexServiceClient } from "@/lib/server/convex";
import { runReadingSync } from "@/lib/server/reading-sync";
import { handleReadingSyncPost } from "@/lib/server/reading-sync-route";

export const Route = createFileRoute("/api/internal/reading/sync")({
	server: {
		handlers: {
			POST: async ({ request }) =>
				handleReadingSyncPost(request, {
					env: process.env,
					createClient: createConvexServiceClient,
					runReadingSync,
				}),
		},
	},
});
