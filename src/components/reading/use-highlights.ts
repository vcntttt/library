import { api as convexApi } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import { useMemo } from "react";
import { describeBook } from "@/lib/reading/book";

// Los subrayados visibles y cómo se llama el libro de cada documento. `enabled` evita pedirlos
// sin acceso a la integración.
export function useHighlights(enabled = true) {
	const highlights = useQuery(
		convexApi.reading.listHighlights,
		enabled ? {} : "skip",
	);
	const obras = useQuery(
		convexApi.obras.list,
		enabled ? { limit: 500 } : "skip",
	);
	const books = useMemo(() => {
		const obrasById = new Map<string, NonNullable<typeof obras>[number]>(
			(obras ?? []).map((obra) => [obra.id, obra]),
		);
		return new Map(
			(highlights ?? []).map(({ annotation, document }) => {
				const obra = document?.obraId
					? obrasById.get(document.obraId)
					: undefined;
				return [
					annotation.documentId,
					{
						...describeBook(document?.title, obra),
						obraId: obra?.id,
						coverUrl: obra?.customCoverUrl ?? obra?.coverUrl,
					},
				];
			}),
		);
	}, [highlights, obras]);

	return { highlights: obras && highlights, books };
}
