import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { useState } from "react";
import { CompletionReviewDialog } from "@/components/completion-review-dialog";
import { Button } from "@/components/ui/button";
import type { DetailItem } from "@/lib/obra-detail-items";
import type { Obra } from "@/lib/types";
import { formatDateShort } from "@/lib/utils";

export function PersonalNotesSection({ obra }: { obra: Obra }) {
	const saveReview = useMutation(convexApi.obras.saveReview);
	const snoozeReview = useMutation(convexApi.obras.snoozeReview);
	const skipReview = useMutation(convexApi.obras.skipReview);
	const [isReviewOpen, setIsReviewOpen] = useState(false);
	const dateItems: DetailItem[] = [];
	if (obra.type === "movie") {
		const watchedAt = obra.finishedAt ?? obra.startedAt;
		if (watchedAt) {
			dateItems.push({
				label: "Fecha",
				value: formatDateShort(watchedAt),
			});
		}
	} else if (obra.startedAt) {
		dateItems.push({
			label: "Fecha de inicio",
			value: formatDateShort(obra.startedAt),
		});
	}
	if (obra.type !== "movie" && obra.finishedAt) {
		dateItems.push({
			label: "Fecha de término",
			value: formatDateShort(obra.finishedAt),
		});
	}

	return (
		<section className="space-y-8">
			{obra.reviewStatus === "pending" && (
				<div className="flex flex-wrap items-center justify-between gap-4 border border-primary/40 bg-primary/5 p-5">
					<div>
						<p className="text-xs uppercase tracking-[0.2em] text-primary">
							Reseña pendiente
						</p>
						<p className="mt-1 text-sm text-muted-foreground">
							La obra está terminada. Puedes escribir una reseña cuando quieras.
						</p>
					</div>
					<Button
						type="button"
						className="rounded-none"
						onClick={() => setIsReviewOpen(true)}
					>
						Escribir reseña
					</Button>
				</div>
			)}
			{obra.review && (
				<div className="border-l-2 border-primary py-1 pl-6">
					<p className="mb-2 text-[0.65rem] uppercase tracking-[0.3em] text-muted-foreground">
						Reseña
					</p>
					<p className="whitespace-pre-wrap font-serif text-xl leading-relaxed text-foreground">
						{obra.review}
					</p>
				</div>
			)}
			<CompletionReviewDialog
				open={isReviewOpen}
				onOpenChange={setIsReviewOpen}
				title={obra.title}
				initialReview={obra.review}
				onSave={(review) => saveReview({ id: obra.id as Id<"obras">, review })}
				onLater={() => snoozeReview({ id: obra.id as Id<"obras"> })}
				onSkip={() => skipReview({ id: obra.id as Id<"obras"> })}
			/>
			{obra.quotes.length > 0 && (
				<div className="space-y-3">
					<p className="mb-3 text-[0.65rem] uppercase tracking-[0.3em] text-muted-foreground">
						Citas
					</p>
					<div className="grid gap-3 sm:grid-cols-2">
						{obra.quotes.map((quote) => (
							<figure
								key={quote.id}
								className="border border-border bg-card p-4"
							>
								<blockquote className="whitespace-pre-wrap font-serif text-lg leading-relaxed text-foreground">
									{quote.content}
								</blockquote>
								{quote.characterName && (
									<figcaption className="mt-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">
										{quote.characterName}
									</figcaption>
								)}
							</figure>
						))}
					</div>
				</div>
			)}
			{dateItems.length > 0 && (
				<div className="grid gap-3 sm:grid-cols-2">
					{dateItems.map((item) => (
						<div key={item.label} className="border-l border-border pl-4">
							<p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">
								{item.label}
							</p>
							<p className="mt-1 text-sm">{item.value}</p>
						</div>
					))}
				</div>
			)}
			{obra.tags.length > 0 && (
				<div className="space-y-2">
					<p className="text-[0.65rem] uppercase tracking-[0.3em] text-muted-foreground">
						Etiquetas
					</p>
					<div className="flex flex-wrap gap-2">
						{obra.tags.map((tag) => (
							<span
								key={tag}
								className="border-b border-border pb-0.5 text-xs text-muted-foreground"
							>
								{tag}
							</span>
						))}
					</div>
				</div>
			)}
		</section>
	);
}
