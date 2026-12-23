import type { DetailItem } from "@/lib/obra-detail-items";
import { formatDateShort } from "@/lib/utils";

export function TechnicalInfoSection({
	items,
	updatedAt,
	layout = "compact",
}: {
	items: DetailItem[];
	updatedAt: number;
	layout?: "compact" | "wide";
}) {
	return (
		<section className="rounded-lg border border-border/70 bg-card px-4 py-3.5">
			<div
				className={
					layout === "wide"
						? "mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
						: "mb-3 flex flex-col gap-1"
				}
			>
				<p className="text-sm font-medium">Ficha técnica</p>
				<p className="text-xs text-muted-foreground">
					Actualizado {formatDateShort(updatedAt)}
				</p>
			</div>
			{items.length > 0 ? (
				<div
					className={
						layout === "wide" ? "grid gap-2 sm:grid-cols-2" : "grid gap-2"
					}
				>
					{items.map((item) => (
						<div key={item.label} className="min-w-0 text-sm wrap-anywhere">
							<span className="text-muted-foreground">{item.label}:</span>{" "}
							<span className="text-card-foreground">{item.value}</span>
						</div>
					))}
				</div>
			) : (
				<p className="text-sm text-muted-foreground">Sin datos técnicos.</p>
			)}
		</section>
	);
}
