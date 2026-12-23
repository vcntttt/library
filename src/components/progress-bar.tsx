import { formatProgressSummary } from "@/lib/progress";
import type { ObraFormat, ObraType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ProgressBarProps {
	current: number;
	total: number;
	type: ObraType;
	format?: ObraFormat;
	showLabel?: boolean;
	className?: string;
}

export function ProgressBar({
	current,
	total,
	type,
	format,
	showLabel = true,
	className,
}: ProgressBarProps) {
	const percentage = total > 0 ? Math.min((current / total) * 100, 100) : 0;
	const obra = { type, format };

	return (
		<div className={cn("space-y-1.5", className)}>
			<div className="h-1 w-full overflow-hidden rounded-full bg-muted">
				<div
					className="h-full rounded-full bg-primary transition-[width] duration-200"
					style={{ width: `${percentage}%` }}
				/>
			</div>
			{showLabel && (
				<p className="text-xs tabular-nums text-muted-foreground">
					{formatProgressSummary(current, total, obra)}
				</p>
			)}
		</div>
	);
}
