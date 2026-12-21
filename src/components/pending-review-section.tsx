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
		<section className="space-y-4 border border-primary/40 bg-primary/5 p-5">
			<div className="flex items-end justify-between gap-4">
				<div>
					<p className="text-xs uppercase tracking-[0.16em] text-primary">
						Pendiente editorial
					</p>
					<h2 className="font-serif text-2xl font-semibold">
						{reviews.length === 1
							? "Una reseña espera tu atención"
							: `${reviews.length} reseñas esperan tu atención`}
					</h2>
				</div>
				<Link to="/lectura" className="text-sm underline underline-offset-4">
					Ir a Lectura
				</Link>
			</div>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{reviews.map((obra) => (
					<ObraContextMenu key={obra.id} obra={obra}>
						<div className="flex items-center justify-between gap-3 border border-border bg-card p-4">
							<div className="min-w-0">
								<p className="truncate font-medium">{obra.title}</p>
								<p className="mt-1 text-xs text-muted-foreground">
									Obra terminada
								</p>
							</div>
							<Button
								size="sm"
								className="shrink-0 rounded-none"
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
