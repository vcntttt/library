import type { api as convexApi } from "@convex/_generated/api";
import { useAuthToken } from "@convex-dev/auth/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { searchMetadata } from "@/lib/metadata/client";
import type { MetadataSearchResult } from "@/lib/metadata/types";
import { pickCandidate } from "@/lib/reading/matching";
import type { ObraType } from "@/lib/types";

export type ReadingDocumentView = FunctionReturnType<
	typeof convexApi.reading.listInboxDocuments
>[number];

const shortDate = new Intl.DateTimeFormat("es-CL", {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "UTC",
});

export function describeReading(reading: ReadingDocumentView["reading"]) {
	if (reading?.completed) {
		return reading.finishedAt
			? `Terminado el ${shortDate.format(reading.finishedAt)}`
			: "Terminado";
	}
	const percent = Math.round((reading?.percent ?? 0) * 100);
	return percent >= 2 ? `${percent} % leído` : "Sin empezar";
}

// La ficha del buscador para lo detectado: `undefined` mientras busca, `null` si ninguna coincide.
export function useCandidate(
	{
		title,
		originalTitle,
		author,
		year,
	}: {
		title: string;
		originalTitle?: string;
		author?: string;
		year?: number;
	},
	type: ObraType = "book",
) {
	const token = useAuthToken();
	const [candidate, setCandidate] = useState<MetadataSearchResult | null>();
	useEffect(() => {
		const query = [title, author].filter(Boolean).join(" ");
		if (!query || !token) return;
		const controller = new AbortController();
		searchMetadata(type, query, { token, signal: controller.signal })
			.then(({ results }) =>
				setCandidate(
					pickCandidate({ title, originalTitle, author, year }, results),
				),
			)
			.catch(() => {
				if (!controller.signal.aborted) setCandidate(null);
			});
		return () => controller.abort();
	}, [title, originalTitle, author, year, type, token]);
	return candidate;
}
