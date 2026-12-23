import { useAuthToken } from "@convex-dev/auth/react";
import { useEffect, useRef, useState } from "react";
import { fetchMetadataDetails, searchMetadata } from "@/lib/metadata/client";
import type {
	MetadataDetails,
	MetadataDirectUrlFallback,
	MetadataSearchResult,
} from "@/lib/metadata/types";
import type { ObraType } from "@/lib/types";

// Tope de espera por el detalle al agregar; pasado ese tiempo bastan los datos de la búsqueda.
const DETAILS_WAIT_MS = 4000;

interface UseObraMetadataOptions {
	open: boolean;
	activeType: ObraType | "";
	initialQuery?: string;
}

// Busca metadatos con debounce y carga el detalle del resultado elegido; una búsqueda o detalle nuevo cancela al anterior.
export function useObraMetadata({
	open,
	activeType,
	initialQuery = "",
}: UseObraMetadataOptions) {
	const [query, setQuery] = useState(initialQuery);
	const [results, setResults] = useState<MetadataSearchResult[]>([]);
	const [directUrlFallback, setDirectUrlFallback] =
		useState<MetadataDirectUrlFallback | null>(null);
	const [selected, setSelected] = useState<MetadataSearchResult | null>(null);
	const [details, setDetails] = useState<MetadataDetails | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isSearching, setIsSearching] = useState(false);
	// El detalle en curso vive en estado: su ausencia es el fin de la carga, sin banderas que limpiar.
	const [detailsRequest, setDetailsRequest] = useState<AbortController | null>(
		null,
	);
	const metadataAbortRef = useRef<AbortController | null>(null);
	const detailsPromise = useRef<Promise<MetadataDetails | null> | null>(null);
	const metadataDebounceRef = useRef<number | null>(null);
	const authToken = useAuthToken();

	useEffect(() => {
		if (!open || selected || !activeType) return;

		const trimmedQuery = query.trim();
		if (trimmedQuery.length < 3) {
			setResults([]);
			setDirectUrlFallback(null);
			setError(null);
			setIsSearching(false);
			return;
		}

		if (metadataDebounceRef.current) {
			window.clearTimeout(metadataDebounceRef.current);
		}
		metadataAbortRef.current?.abort();

		const controller = new AbortController();
		metadataAbortRef.current = controller;

		metadataDebounceRef.current = window.setTimeout(async () => {
			setIsSearching(true);
			setError(null);
			setDirectUrlFallback(null);
			try {
				const { results: nextResults, directUrlFallback: fallback } =
					await searchMetadata(activeType, trimmedQuery, {
						token: authToken,
						signal: controller.signal,
					});
				setResults(nextResults);
				setDirectUrlFallback(fallback);
				if (nextResults.length === 0 && !fallback) {
					setError("No hay resultados.");
				}
			} catch (fetchError) {
				if (fetchError instanceof Error && fetchError.name === "AbortError") {
					return;
				}
				setDirectUrlFallback(null);
				setError(
					fetchError instanceof Error
						? fetchError.message
						: "No se pudo buscar metadatos.",
				);
			} finally {
				setIsSearching(false);
			}
		}, 350);

		return () => {
			controller.abort();
			if (metadataDebounceRef.current) {
				window.clearTimeout(metadataDebounceRef.current);
			}
		};
	}, [open, query, activeType, selected, authToken]);

	const cancelDetails = () => {
		detailsRequest?.abort();
		setDetailsRequest(null);
	};

	const loadDetails = async (result: MetadataSearchResult) => {
		cancelDetails();
		const controller = new AbortController();
		setDetailsRequest(controller);
		setSelected(result);
		setDetails(null);
		setError(null);

		try {
			const nextDetails = await fetchMetadataDetails(activeType, result, {
				token: authToken,
				signal: controller.signal,
			});
			if (!nextDetails || controller.signal.aborted) return null;
			setDetails(nextDetails);
			return nextDetails;
		} catch (fetchError) {
			if (controller.signal.aborted) return null;
			setError(
				fetchError instanceof Error
					? fetchError.message
					: "No se pudo cargar metadatos.",
			);
			return null;
		} finally {
			setDetailsRequest((current) => (current === controller ? null : current));
		}
	};

	const selectResult = (result: MetadataSearchResult) => {
		detailsPromise.current = loadDetails(result);
	};

	// Entrega el detalle del resultado elegido, o `null` si falló, se canceló o tarda más de `DETAILS_WAIT_MS`.
	const waitForDetails = () =>
		Promise.race([
			detailsPromise.current,
			new Promise<null>((resolve) =>
				setTimeout(() => resolve(null), DETAILS_WAIT_MS),
			),
		]);

	const clearSelection = () => {
		cancelDetails();
		detailsPromise.current = null;
		setSelected(null);
		setDetails(null);
		setError(null);
	};

	const clearResults = () => {
		setResults([]);
		setDirectUrlFallback(null);
	};

	const reset = () => {
		metadataAbortRef.current?.abort();
		if (metadataDebounceRef.current) {
			window.clearTimeout(metadataDebounceRef.current);
		}
		clearSelection();
		setQuery("");
		clearResults();
		setError(null);
		setIsSearching(false);
	};

	return {
		query,
		setQuery,
		results,
		directUrlFallback,
		error,
		isSearching,
		selected,
		details,
		isLoadingDetails: detailsRequest !== null,
		selectResult,
		waitForDetails,
		clearSelection,
		clearResults,
		reset,
	};
}
