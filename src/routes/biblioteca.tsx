import { api as convexApi } from "@convex/_generated/api";
import { useConvexAuth } from "@convex-dev/auth/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import type { ReactNode } from "react";
import { AddObraButton } from "@/components/add-obra-button";
import { BibliotecaTable } from "@/components/biblioteca-table";
import { Skeleton } from "@/components/ui/skeleton";
import { obraFromDoc } from "@/lib/obras";

export const Route = createFileRoute("/biblioteca")({
	ssr: false,
	component: BibliotecaPage,
});

function BibliotecaPage() {
	const { isAuthenticated, isLoading } = useConvexAuth();
	if (isLoading) {
		return <BibliotecaPageSkeleton />;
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

	return <BibliotecaAuthed />;
}

function BibliotecaPageSkeleton() {
	return (
		<BibliotecaLayout>
			<BibliotecaHeader isLoading />
			<BibliotecaTable obras={[]} isLoading />
		</BibliotecaLayout>
	);
}
function BibliotecaAuthed() {
	const docs = useQuery(convexApi.obras.list, {});
	const isLoading = docs === undefined;
	const obras = (docs ?? []).map(obraFromDoc);
	return (
		<BibliotecaLayout>
			<BibliotecaHeader />
			<BibliotecaTable obras={obras} isLoading={isLoading} />
			<div className="fixed bottom-5 right-4 z-40 sm:hidden">
				<AddObraButton variant="fab" />
			</div>
		</BibliotecaLayout>
	);
}
function BibliotecaHeader({ isLoading = false }: { isLoading?: boolean }) {
	return (
		<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div className="space-y-1">
				{isLoading ? (
					<>
						<Skeleton className="h-8 w-40 rounded-md" />
						<Skeleton className="h-4 w-64 max-w-full rounded-md" />
					</>
				) : (
					<>
						<h1 className="font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
							Biblioteca
						</h1>
						<p className="text-xs text-muted-foreground">
							Busca, filtra y ordena todas tus obras.
						</p>
					</>
				)}
			</div>
			{isLoading ? (
				<Skeleton className="h-9 w-32 rounded-full" />
			) : (
				<div className="hidden sm:block">
					<AddObraButton />
				</div>
			)}
		</div>
	);
}

function BibliotecaLayout({ children }: { children: ReactNode }) {
	return (
		<main className="min-h-[calc(100vh-3.5rem)]">
			<div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
				{children}
			</div>
		</main>
	);
}
