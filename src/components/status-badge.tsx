import { statusColors, statusDots } from "@/components/status-tokens";
import { Badge } from "@/components/ui/badge";
import { getStatusLabel } from "@/lib/status";
import type { ObraStatus, ObraType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
	status: ObraStatus;
	type?: ObraType;
	className?: string;
}

export function StatusBadge({ status, type, className }: StatusBadgeProps) {
	return (
		<Badge
			className={cn(
				"gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium",
				statusColors[status],
				className,
			)}
		>
			<span className={cn("h-1.5 w-1.5 rounded-full", statusDots[status])} />
			{getStatusLabel(status, type)}
		</Badge>
	);
}
