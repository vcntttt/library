import { Badge } from "@/components/ui/badge";
import { getBookFormatLabel } from "@/lib/progress";
import type { ObraFormat, ObraType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TypeIcons } from "./icon-maps";

const typeTextColors: Record<ObraType, string> = {
	book: "text-emerald-800 dark:text-emerald-300",
	movie: "text-slate-700 dark:text-slate-300",
	series: "text-amber-800 dark:text-amber-300",
	anime: "text-destructive",
	manga: "text-primary",
	manhwa: "text-sky-700 dark:text-sky-300",
};

const typeBorderColors: Record<ObraType, string> = {
	book: "border-emerald-700/40",
	movie: "border-slate-700/40",
	series: "border-amber-700/40",
	anime: "border-destructive/30",
	manga: "border-primary/30",
	manhwa: "border-sky-500/30",
};

const typeLabels: Record<ObraType, string> = {
	book: "Libro",
	movie: "Película",
	series: "Serie",
	anime: "Anime",
	manga: "Manga",
	manhwa: "Manhwa",
};

interface TypeBadgeProps {
	type: ObraType;
	format?: ObraFormat;
	showIcon?: boolean;
	variant?: "badge" | "inline";
	className?: string;
}

export function TypeBadge({
	type,
	format,
	showIcon = true,
	variant = "badge",
	className,
}: TypeBadgeProps) {
	const Icon = TypeIcons[type];
	const label = type === "book" ? getBookFormatLabel(format) : typeLabels[type];

	if (variant === "inline") {
		return (
			<span
				className={cn(
					"inline-flex items-center gap-1 text-xs font-medium",
					typeTextColors[type],
					className,
				)}
			>
				{showIcon && <Icon className="size-3 shrink-0" />}
				{label}
			</span>
		);
	}

	return (
		<Badge
			className={cn(
				"gap-1.5 rounded-none border bg-transparent px-2.5 py-1 text-xs font-medium uppercase tracking-[0.12em]",
				typeBorderColors[type],
				typeTextColors[type],
				className,
			)}
		>
			{showIcon && <Icon className="size-3" />}
			{label}
		</Badge>
	);
}
