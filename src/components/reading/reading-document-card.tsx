import type { api as convexApi } from "@convex/_generated/api";
import { useAuthToken } from "@convex-dev/auth/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { searchMetadata } from "@/lib/metadata/client";
import type { MetadataSearchResult } from "@/lib/metadata/types";
import type { ObraType } from "@/lib/types";

export type ReadingDocumentView = FunctionReturnType<
	typeof convexApi.reading.listDocuments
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

// El resultado del buscador para este título, prefiriendo el año: `undefined` mientras busca,
// `null` si no hay.
export function useCandidate(
	query: string,
	type: ObraType = "book",
	year?: number,
) {
	const token = useAuthToken();
	const [candidate, setCandidate] = useState<MetadataSearchResult | null>();
	useEffect(() => {
		if (!query || !token) return;
		const controller = new AbortController();
		searchMetadata(type, query, { token, signal: controller.signal })
			.then(({ results }) =>
				setCandidate(
					results.find((result) => year && result.year === year) ??
						results.find((result) => result.coverUrl) ??
						results[0] ??
						null,
				),
			)
			.catch(() => {
				if (!controller.signal.aborted) setCandidate(null);
			});
		return () => controller.abort();
	}, [query, type, year, token]);
	return candidate;
}
