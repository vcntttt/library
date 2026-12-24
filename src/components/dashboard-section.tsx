import { type ReactNode, useState } from "react";
import type { Obra } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ObraCard } from "./obra-card";
import { PosterCarousel } from "./poster-carousel";

interface DashboardSectionProps {
	id?: string;
	title?: string;
	obras: Obra[];
	variant?: "default" | "compact" | "grid" | "poster";
	previewLimit?: number;
	emptyMessage?: string;
	getSecondaryText?: (obra: Obra) => string | undefined;
	className?: string;
}

const GRID_VARIANT_CLASSES: Record<
	Exclude<NonNullable<DashboardSectionProps["variant"]>, "poster">,
	string
> = {
	default: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
	grid: "grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5",
	compact: "grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2",
};

// Encabezado y acción de las secciones del Panel.
export function SectionHeader({
	title,
	count,
	action,
}: {
	title: string;
	count: number;
	action?: ReactNode;
}) {
	return (
		<div className="flex items-baseline justify-between gap-4">
			<div className="flex items-baseline gap-2">
				<h2 className="font-serif text-lg font-medium tracking-tight text-foreground sm:text-xl">
					{title}
				</h2>
				<span className="text-xs tabular-nums text-muted-foreground">
					{count}
				</span>
			</div>
			{action}
		</div>
	);
}

export function SectionAction({
	onClick,
	children,
}: {
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="text-xs font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
		>
			{children}
		</button>
	);
}

export function DashboardSection({
	id,
	title,
	obras,
	variant = "default",
	previewLimit,
	emptyMessage = "No hay nada aún.",
	getSecondaryText,
	className,
}: DashboardSectionProps) {
	const [expanded, setExpanded] = useState(false);
	const canExpand = previewLimit !== undefined && obras.length > previewLimit;
	const visibleObras =
		canExpand && !expanded ? obras.slice(0, previewLimit) : obras;

	return (
		<section id={id} className={cn("space-y-3.5 scroll-mt-20", className)}>
			{title && (
				<SectionHeader
					title={title}
					count={obras.length}
					action={
						canExpand && (
							<SectionAction onClick={() => setExpanded((prev) => !prev)}>
								{expanded ? "Ver menos" : `Ver todas (${obras.length})`}
							</SectionAction>
						)
					}
				/>
			)}
			{visibleObras.length === 0 ? (
				<div className="rounded-lg bg-muted/40 py-8 text-center">
					<p className="text-sm text-muted-foreground">{emptyMessage}</p>
				</div>
			) : variant === "poster" ? (
				<PosterCarousel obras={visibleObras} />
			) : (
				<div className={GRID_VARIANT_CLASSES[variant]}>
					{visibleObras.map((obra) => (
						<ObraCard
							key={obra.id}
							obra={obra}
							variant={variant}
							secondaryText={getSecondaryText?.(obra)}
						/>
					))}
				</div>
			)}
		</section>
	);
}
