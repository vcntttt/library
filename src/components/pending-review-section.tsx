import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { useObraActions } from "@/components/obra-actions";
import { ObraContextMenu } from "@/components/obra-context-menu";
import { Button } from "@/components/ui/button";

export function PendingReviewSection() {
	const reviews = useQuery(convexApi.obras.listPendingReviews, { limit: 12 });
	const { openReview } = useObraActions();
	const skipReview = useMutation(convexApi.obras.skipReview);
	// Posponer la devuelve a pendiente: sirve para deshacer.
	const snoozeReview = useMutation(convexApi.obras.snoozeReview);

	const skip = async ({ id, title }: { id: Id<"obras">; title: string }) => {
		try {
			await skipReview({ id });
		} catch {
			toast.error(`No se pudo omitir la reseña de «${title}».`);
			return;
		}
		toast.success("Reseña omitida", {
			description: title,
			action: {
				label: "Deshacer",
				onClick: () =>
					snoozeReview({ id }).catch(() => toast.error("No se pudo deshacer.")),
			},
		});
	};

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
							<div className="flex shrink-0 items-center gap-1">
								<Button
									size="sm"
									variant="ghost"
									className="h-7 rounded-md px-2 text-xs text-muted-foreground"
									aria-label={`Omitir la reseña de ${obra.title}`}
									onClick={() => void skip(obra)}
								>
									Omitir
								</Button>
								<Button
									size="sm"
									variant="secondary"
									className="h-7 rounded-md px-2.5 text-xs"
									onClick={() => openReview(obra)}
								>
									Escribir
								</Button>
							</div>
						</div>
					</ObraContextMenu>
				))}
			</div>
		</section>
	);
}
