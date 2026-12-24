import { TypeIcons } from "@/components/icon-maps";
import { coverSrc } from "@/lib/cover";
import type { ObraType } from "@/lib/types";
import { cn } from "@/lib/utils";

// Portada decorativa: el título siempre se lee al lado.
export function ObraCover({
	type,
	url,
	className,
}: {
	type: ObraType;
	url?: string;
	className?: string;
}) {
	const Icon = TypeIcons[type];
	return url ? (
		<img
			src={coverSrc(url)}
			alt=""
			className={cn("shrink-0 object-cover", className)}
		/>
	) : (
		<div
			className={cn(
				"grid shrink-0 place-items-center bg-muted text-muted-foreground",
				className,
			)}
		>
			<Icon className="size-6" />
		</div>
	);
}
