import { useConvexAuth } from "@convex-dev/auth/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ObraAuthed } from "@/components/obra/obra-authed";
import { ObraPageSkeleton } from "@/components/obra/obra-page-skeleton";
import type { ObraId } from "@/lib/types";

export const Route = createFileRoute("/obra/$obraId")({
	ssr: false,
	component: ObraPage,
});

function ObraPage() {
	const { obraId } = Route.useParams();
	const id = obraId as ObraId;
	const { isAuthenticated, isLoading } = useConvexAuth();

	if (isLoading) {
		return <ObraPageSkeleton />;
	}

	if (!isAuthenticated) {
		return (
			<div className="mx-auto max-w-6xl px-6 py-10">
				<div className="max-w-lg border border-border bg-card p-6 space-y-3">
					<p className="text-sm text-muted-foreground">
						Inicia sesión para ver esta obra.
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

	return <ObraAuthed id={id} />;
}
