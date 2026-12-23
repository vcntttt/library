import { api as convexApi } from "@convex/_generated/api";
import { useConvexAuth } from "@convex-dev/auth/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { AddObraButton } from "@/components/add-obra-button";
import { ExplorarGrid } from "@/components/explorar-grid";
import { Skeleton } from "@/components/ui/skeleton";
import { obraFromDoc } from "@/lib/obras";

export const Route = createFileRoute("/explorar")({
	ssr: false,
	component: ExplorarPage,
});

function ExplorarPage() {
	const { isAuthenticated, isLoading } = useConvexAuth();
	if (isLoading) {
		return <ExplorarPageSkeleton />;
	}

	if (!isAuthenticated) {
		return (
			<div className="mx-auto max-w-6xl px-6 py-10">
				<div className="max-w-lg border border-border bg-card p-6 space-y-3">
					<h1 className="text-2xl font-semibold tracking-tight font-serif">
						Explorar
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

	return <ExplorarAuthed />;
}

function ExplorarPageSkeleton() {
	return (
		<main className="min-h-[calc(100vh-3.5rem)]">
			<div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<Skeleton className="h-8 w-40 rounded-md" />
						<Skeleton className="h-4 w-64 max-w-full rounded-md" />
					</div>
					<Skeleton className="h-9 w-32 rounded-full" />
				</div>

				<ExplorarGrid obras={[]} isLoading />
			</div>
		</main>
	);
}

function ExplorarAuthed() {
	const docs = useQuery(convexApi.obras.list, {});
	const isLoading = docs === undefined;
	const obras = (docs ?? []).map(obraFromDoc);

	return (
		<main className="min-h-[calc(100vh-3.5rem)]">
			<div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-1">
						<h1 className="font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
							Explorar
						</h1>
						<p className="text-xs text-muted-foreground">
							Navega por tus obras en modo galería de portadas.
						</p>
					</div>
					<div className="hidden sm:block">
						<AddObraButton />
					</div>
				</div>

				<ExplorarGrid obras={obras} isLoading={isLoading} />

				<div className="fixed bottom-5 right-4 z-40 sm:hidden">
					<AddObraButton variant="fab" />
				</div>
			</div>
		</main>
	);
}
