import { api as convexApi } from "@convex/_generated/api";
import type { ConvexHttpClient } from "convex/browser";
import { mapWithConcurrency } from "@/lib/async";
import { listIdeaFiles } from "@/lib/server/idea-files";

// Indexa en Convex todas las notas de ideas del vault. Las notas no se modifican.
export async function syncIdeas(client: ConvexHttpClient, vaultPath: string) {
	const files = await listIdeaFiles(vaultPath);
	await mapWithConcurrency(files, 1, async (idea) => {
		const { content: _content, ...ideaIndex } = idea;
		await client.mutation(convexApi.ideas.upsert, { idea: ideaIndex });
	});
	return { syncedIdeas: files.length };
}
