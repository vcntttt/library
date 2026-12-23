import { Copy } from "lucide-react";
import { ActionContextMenu } from "@/components/action-context-menu";
import { useObraActions } from "@/components/obra-actions";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import type { DetailItem } from "@/lib/obra-detail-items";
import type { Obra } from "@/lib/types";
import { formatDateShort } from "@/lib/utils";

export function PersonalNotesSection({ obra }: { obra: Obra }) {
	const { openReview } = useObraActions();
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
		<section className="space-y-7">
			{obra.reviewStatus === "pending" && (
				<div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-primary/8 px-4 py-3.5">
					<div>
						<p className="text-sm font-medium text-foreground">
							Reseña pendiente
						</p>
						<p className="mt-0.5 text-xs text-muted-foreground">
							La obra está terminada. Puedes escribir una reseña cuando quieras.
						</p>
					</div>
					<Button
						type="button"
						size="sm"
						className="h-8 rounded-md px-3 text-xs"
						onClick={() => openReview(obra)}
					>
						Escribir reseña
					</Button>
				</div>
			)}
			{obra.review && (
				<div className="border-l-2 border-primary py-1 pl-5">
					<p className="mb-1.5 text-xs font-medium text-muted-foreground">
						Reseña
					</p>
					<p className="whitespace-pre-wrap font-serif text-lg leading-relaxed text-foreground">
						{obra.review}
					</p>
				</div>
			)}
			{obra.quotes.length > 0 && (
				<div className="space-y-3">
					<p className="text-xs font-medium text-muted-foreground">Citas</p>
					<div className="grid gap-3 sm:grid-cols-2">
						{obra.quotes.map((quote) => (
							<ActionContextMenu
								key={quote.id}
								actions={[
									{
										label: "Copiar cita",
										icon: Copy,
										onSelect: () =>
											void copyText(quote.content, "Cita copiada"),
									},
								]}
							>
								<figure className="rounded-lg border border-border/70 bg-card p-4">
									<blockquote className="whitespace-pre-wrap font-serif text-base leading-relaxed text-foreground">
										{quote.content}
									</blockquote>
									{quote.characterName && (
										<figcaption className="mt-2.5 text-xs text-muted-foreground">
											{quote.characterName}
										</figcaption>
									)}
								</figure>
							</ActionContextMenu>
						))}
					</div>
				</div>
			)}
			{dateItems.length > 0 && (
				<div className="flex flex-wrap gap-x-8 gap-y-2">
					{dateItems.map((item) => (
						<div key={item.label}>
							<p className="text-xs text-muted-foreground">{item.label}</p>
							<p className="mt-0.5 text-sm font-medium">{item.value}</p>
						</div>
					))}
				</div>
			)}
			{obra.tags.length > 0 && (
				<div className="space-y-2">
					<p className="text-xs font-medium text-muted-foreground">Etiquetas</p>
					<div className="flex flex-wrap gap-1.5">
						{obra.tags.map((tag) => (
							<span
								key={tag}
								className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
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
