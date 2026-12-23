import { api as convexApi } from "@convex/_generated/api";
import { useAuthToken } from "@convex-dev/auth/react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { useState } from "react";
import { ReadingGallery } from "@/components/reading/reading-gallery";
import { Button } from "@/components/ui/button";

export function ReadingDashboard() {
	const documents = useQuery(convexApi.reading.listDocuments, { limit: 500 });
	const syncRuns = useQuery(convexApi.reading.listSyncRuns, { limit: 1 });
	const authToken = useAuthToken();
	const [isSyncing, setIsSyncing] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	const unlinkedDocuments = documents?.filter((document) => !document.obraId);

	const handleSync = async () => {
		if (!authToken) {
			setMessage(
				"No se encontró la sesión autenticada. Recarga la página e inténtalo de nuevo.",
			);
			return;
		}
		setIsSyncing(true);
		setMessage(null);
		try {
			const response = await fetch("/api/reading/sync", {
				method: "POST",
				headers: { authorization: `Bearer ${authToken}` },
			});
			if (!response.ok) {
				const errorPayload = await response.json().catch(() => null);
				throw new Error(
					typeof errorPayload?.error === "string"
						? errorPayload.error
						: "No se pudo sincronizar la lectura.",
				);
			}
			const payload = await response.json();
			setMessage(
				`Se procesaron ${payload.importedDocuments ?? 0} documentos, ${payload.importedAnnotations ?? 0} subrayados, se enlazaron ${payload.linkedDocuments ?? 0} y ${payload.errors?.length ?? 0} errores.`,
			);
		} catch (error) {
			setMessage(
				error instanceof Error
					? error.message
					: "No se pudo sincronizar la lectura.",
			);
		} finally {
			setIsSyncing(false);
		}
	};

	return (
		<main className="min-h-[calc(100vh-3.5rem)]">
			<div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
				<header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-1">
						<h1 className="font-serif text-2xl font-medium tracking-tight sm:text-3xl">
							Lectura
						</h1>
						<p className="max-w-2xl text-xs text-muted-foreground">
							Tus libros y subrayados de KOReader.
						</p>
					</div>
					<Button
						onClick={handleSync}
						disabled={isSyncing}
						size="sm"
						className="h-9 rounded-full px-4 text-xs font-medium"
					>
						{isSyncing ? "Sincronizando…" : "Sincronizar ahora"}
					</Button>
				</header>

				{message && (
					<p className="rounded-lg bg-muted/60 px-4 py-3 text-sm">{message}</p>
				)}

				{syncRuns?.[0] && (
					<section className="rounded-lg border border-border/70 bg-card px-4 py-3 text-xs">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<span className="font-medium text-foreground">
								Última sincronización:{" "}
								{syncRuns[0].status === "completed"
									? "completa"
									: syncRuns[0].status === "partial"
										? "parcial"
										: syncRuns[0].status === "failed"
											? "fallida"
											: "en curso"}
							</span>
							<span className="tabular-nums text-muted-foreground">
								{syncRuns[0].processedDocuments} procesados ·{" "}
								{syncRuns[0].skippedFiles} sin cambios
							</span>
						</div>
						{syncRuns[0].errors.length > 0 && (
							<ul className="mt-2 space-y-1 text-xs text-destructive">
								{syncRuns[0].errors.slice(0, 3).map((error) => (
									<li key={`${error.path}-${error.message}`}>
										{error.path || "sync"}: {error.message}
									</li>
								))}
							</ul>
						)}
					</section>
				)}

				{unlinkedDocuments && unlinkedDocuments.length > 0 && (
					<Link
						to="/lectura/documentos"
						className="block rounded-lg bg-muted/60 px-4 py-3 text-sm transition-colors hover:bg-muted"
					>
						{unlinkedDocuments.length === 1
							? "1 libro todavía no está en tu biblioteca"
							: `${unlinkedDocuments.length} libros todavía no están en tu biblioteca`}
					</Link>
				)}

				<ReadingGallery />
			</div>
		</main>
	);
}
