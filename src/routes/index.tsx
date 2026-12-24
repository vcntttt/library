import { api as convexApi } from "@convex/_generated/api";
import { useConvexAuth } from "@convex-dev/auth/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { useId } from "react";
import { AddObraButton } from "@/components/add-obra-button";
import { DashboardSection } from "@/components/dashboard-section";
import { JellyfinSuggestions } from "@/components/jellyfin-suggestions";
import { PendingReviewSection } from "@/components/pending-review-section";
import { Skeleton } from "@/components/ui/skeleton";
import { isObraUpToDate } from "@/lib/metadata/format";
import { obraFromDoc } from "@/lib/obras";
import { isPausedStatus } from "@/lib/status";

export const Route = createFileRoute("/")({
	ssr: false,
	component: DashboardPage,
});

function DashboardPage() {
	const { isAuthenticated, isLoading } = useConvexAuth();
	if (isLoading) {
		return <DashboardPageSkeleton />;
	}

	if (!isAuthenticated) {
		return (
			<div className="mx-auto max-w-6xl px-6 py-10">
				<div className="max-w-lg border border-border bg-card p-6 space-y-3">
					<h1 className="text-2xl font-semibold tracking-tight font-serif">
						Biblioteca
					</h1>
					<p className="text-sm text-muted-foreground">
						Inicia sesión para ver tu biblioteca.
					</p>
					<Link
						to="/login"
						className="text-sm underline underline-offset-4 text-primary"
					>
						Ir a login
					</Link>
				</div>
			</div>
		);
	}

	return <DashboardAuthed />;
}

const SECTION_PREVIEW_LIMIT = 6;

function DashboardPageSkeleton() {
	return (
		<div className="min-h-[calc(100vh-3.5rem)]">
			<div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-6 sm:py-8">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<Skeleton className="h-8 w-44 rounded-md" />
						<Skeleton className="h-4 w-64 rounded-md" />
					</div>
					<Skeleton className="h-9 w-32 rounded-full" />
				</div>

				<div className="flex gap-4 overflow-hidden">
					{["p1", "p2", "p3", "p4", "p5", "p6"].map((key) => (
						<div
							key={key}
							className="w-[calc((100%-1rem)/2.15)] shrink-0 space-y-2.5 sm:w-[calc((100%-3rem)/3.3)] lg:w-[calc((100%-5rem)/5.3)]"
						>
							<Skeleton className="aspect-[2/3] w-full rounded-lg" />
							<div className="space-y-1.5">
								<Skeleton className="h-3 w-14 rounded-md" />
								<Skeleton className="h-4 w-4/5 rounded-md" />
								<Skeleton className="h-3 w-3/5 rounded-md" />
							</div>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}

function DashboardAuthed() {
	const baseId = useId();
	const docs = useQuery(convexApi.obras.list, {});
	if (docs === undefined) {
		return <DashboardPageSkeleton />;
	}

	const obras = docs.map(obraFromDoc);

	const inProgress = obras.filter((w) => w.status === "in-progress");
	const followingOngoing = inProgress.filter(isObraUpToDate);
	const activelyWatching = inProgress.filter((w) => !isObraUpToDate(w));
	const paused = obras.filter((w) => isPausedStatus(w.status));
	const backlog = obras
		.filter((w) => w.status === "backlog")
		.sort((a, b) => {
			return (
				Number(Boolean(b.recommendedBy)) - Number(Boolean(a.recommendedBy))
			);
		});
	const finished = obras
		.filter((w) => w.status === "finished")
		.sort(
			(a, b) =>
				(b.finishedAt ?? b.updatedAt ?? 0) - (a.finishedAt ?? a.updatedAt ?? 0),
		);

	const sectionIds = {
		emision: `${baseId}-emision`,
		pendiente: `${baseId}-pendiente`,
		pausadas: `${baseId}-pausadas`,
		terminadas: `${baseId}-terminadas`,
	};

	const summaryLinks = [
		{
			id: sectionIds.pendiente,
			count: backlog.length,
			label: backlog.length === 1 ? "pendiente" : "pendientes",
		},
		{
			id: sectionIds.terminadas,
			count: finished.length,
			label: finished.length === 1 ? "terminada" : "terminadas",
		},
		{
			id: sectionIds.pausadas,
			count: paused.length,
			label: paused.length === 1 ? "pausada" : "pausadas",
		},
		{
			id: sectionIds.emision,
			count: followingOngoing.length,
			label: "en emisión",
		},
	].filter((stat) => stat.count > 0);

	return (
		<main className="min-h-[calc(100vh-3.5rem)]">
			<div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-6 sm:py-8">
				<section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-1">
						<h1 className="font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
							Viendo ahora
						</h1>
						<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
							<span>
								<span className="font-medium text-foreground">
									{activelyWatching.length}
								</span>{" "}
								en curso
							</span>
							{summaryLinks.map((stat) => (
								<a
									key={stat.id}
									href={`#${stat.id}`}
									className="transition-colors duration-150 hover:text-foreground"
								>
									<span className="font-medium text-foreground">
										{stat.count}
									</span>{" "}
									{stat.label}
								</a>
							))}
						</div>
					</div>
					<div className="flex items-center">
						<AddObraButton />
					</div>
				</section>

				<PendingReviewSection />

				<DashboardSection
					obras={activelyWatching}
					variant="poster"
					emptyMessage="Empieza algo nuevo agregando una obra."
				/>

				<JellyfinSuggestions />

				{followingOngoing.length > 0 && (
					<DashboardSection
						id={sectionIds.emision}
						title="Siguiendo en emisión"
						obras={followingOngoing}
						variant="compact"
						previewLimit={SECTION_PREVIEW_LIMIT}
					/>
				)}

				{backlog.length > 0 && (
					<DashboardSection
						id={sectionIds.pendiente}
						title="Pendiente"
						obras={backlog}
						variant="compact"
						previewLimit={SECTION_PREVIEW_LIMIT}
					/>
				)}

				{paused.length > 0 && (
					<DashboardSection
						id={sectionIds.pausadas}
						title="Pausadas"
						obras={paused}
						variant="compact"
						previewLimit={SECTION_PREVIEW_LIMIT}
					/>
				)}

				{finished.length > 0 && (
					<DashboardSection
						id={sectionIds.terminadas}
						title="Terminadas"
						obras={finished}
						variant="compact"
						previewLimit={SECTION_PREVIEW_LIMIT}
					/>
				)}
			</div>
		</main>
	);
}
