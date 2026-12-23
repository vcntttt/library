import { api as convexApi } from "@convex/_generated/api";
import { useAuthToken } from "@convex-dev/auth/react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { useState } from "react";
import { ReadingGallery } from "@/components/reading/reading-gallery";
import { Button } from "@/components/ui/button";

export function ReadingDashboard() {
	const pendingAnnotations = useQuery(convexApi.reading.listAnnotations, {
		status: "unprocessed",
		limit: 500,
	});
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
				`Se procesaron ${payload.importedDocuments ?? 0} documentos, ${payload.importedAnnotations ?? 0} anotaciones y ${payload.errors?.length ?? 0} errores.`,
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
							Decide qué hacer con tus capturas y documentos de KOReader.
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

				<section className="grid gap-4 md:grid-cols-2">
					<ReadingDashboardCard
						to="/lectura/inbox"
						count={pendingAnnotations?.length}
						title="Anotaciones nuevas"
						description="Revisa tus capturas recientes y decide cuáles conservar."
					/>
					<ReadingDashboardCard
						to="/lectura/documentos"
						count={unlinkedDocuments?.length}
						title="Pendientes de enlazar"
						description="Relaciona los libros importados con una obra de tu biblioteca."
					/>
				</section>

				<ReadingGallery />

				<section className="space-y-3 rounded-lg bg-muted/40 p-5">
					<h2 className="font-serif text-lg font-medium tracking-tight">
						De la captura a la colección
					</h2>
					<div className="grid gap-3 sm:grid-cols-3">
						<p className="text-xs text-muted-foreground">
							<strong className="font-medium text-foreground">1.</strong> Revisa
							el inbox.
						</p>
						<p className="text-xs text-muted-foreground">
							<strong className="font-medium text-foreground">2.</strong> Enlaza
							tus documentos.
						</p>
						<p className="text-xs text-muted-foreground">
							<strong className="font-medium text-foreground">3.</strong> Vuelve
							a tus pasajes.
						</p>
					</div>
				</section>
			</div>
		</main>
	);
}

function ReadingDashboardCard({
	to,
	count,
	title,
	description,
}: {
	to: "/lectura/inbox" | "/lectura/documentos";
	count: number | undefined;
	title: string;
	description: string;
}) {
	return (
		<Link
			to={to}
			className="group flex flex-col justify-between gap-4 rounded-lg border border-border/70 bg-card p-5 transition-[border-color,box-shadow] duration-150 hover:border-primary/50 hover:shadow-xs"
		>
			<div className="flex items-baseline justify-between gap-4">
				<h2 className="font-serif text-xl font-medium tracking-tight transition-colors duration-150 group-hover:text-primary">
					{title}
				</h2>
				<span className="font-serif text-3xl font-medium leading-none tabular-nums">
					{count ?? "…"}
				</span>
			</div>
			<p className="text-xs leading-relaxed text-muted-foreground">
				{description}
			</p>
		</Link>
	);
}
