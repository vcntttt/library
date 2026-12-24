import { api as convexApi } from "@convex/_generated/api";
import { Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { useObraActions } from "@/components/obra-actions";
import { ObraContextMenu } from "@/components/obra-context-menu";
import { Button } from "@/components/ui/button";

export function PendingReviewSection() {
	const reviews = useQuery(convexApi.obras.listPendingReviews, { limit: 12 });
	const { openReview } = useObraActions();

	if (reviews === undefined || reviews.length === 0) return null;

	return (
		<section className="space-y-2.25 rounded-lg bg-primary/8 px-4 py-2.5">
			<div className="flex items-baseline justify-between gap-4">
				<h2 className="font-serif text-lg font-medium tracking-tight text-foreground">
					{reviews.length === 1
						? "Una reseña pendiente"
						: `${reviews.length} reseñas pendientes`}
				</h2>
				<Link
					to="/lectura"
					className="text-xs font-medium text-primary underline-offset-4 hover:underline"
				>
					Ir a Lectura
				</Link>
			</div>
			<div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
				{reviews.map((obra) => (
					<ObraContextMenu key={obra.id} obra={obra}>
						<div className="flex items-center justify-between gap-3 rounded-md bg-background/70 px-3 py-2 transition-colors duration-150 hover:bg-background">
							<div className="min-w-0">
								<p className="truncate text-sm font-medium text-foreground">
									{obra.title}
								</p>
							</div>
							<Button
								size="sm"
								variant="secondary"
								className="h-7 shrink-0 rounded-md px-2.5 text-xs"
								onClick={() => openReview(obra)}
							>
								Escribir
							</Button>
						</div>
					</ObraContextMenu>
				))}
			</div>
		</section>
	);
}
