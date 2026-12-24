import { BookOpen, MoreHorizontal, Plus } from "lucide-react";
import {
	ActionContextMenu,
	type ContextAction,
} from "@/components/action-context-menu";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { coverSrc } from "@/lib/cover";

export const SUGGESTION_GRID =
	"grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

interface SuggestionCardProps {
	title: string;
	creator?: string;
	coverUrl?: string;
	isSearchingCover: boolean;
	status: string;
	actions: ContextAction[];
	primary: {
		label: string;
		isBusy: boolean;
		onSelect: () => void;
		isAdd: boolean;
	};
}

// Portada de una galería de sugerencias: qué se vio o leyó y la acción que toca.
export function SuggestionCard({
	title,
	creator,
	coverUrl,
	isSearchingCover,
	status,
	actions,
	primary,
}: SuggestionCardProps) {
	const Icon = primary.isAdd ? Plus : BookOpen;
	return (
		<ActionContextMenu actions={actions}>
			<article className="flex min-w-0 flex-col gap-3">
				<div className="aspect-[2/3] overflow-hidden rounded-md bg-muted">
					{isSearchingCover ? (
						<Skeleton className="size-full rounded-none" />
					) : coverUrl ? (
						<img
							// Al cambiar de portada no se queda la anterior mientras carga la nueva.
							key={coverUrl}
							src={coverSrc(coverUrl)}
							alt={`Portada de ${title}`}
							className="size-full object-cover"
							loading="lazy"
						/>
					) : (
						<p className="flex size-full items-center p-4 text-center font-serif text-lg text-muted-foreground">
							{title}
						</p>
					)}
				</div>
				<div className="flex-1 space-y-1">
					<h2 className="line-clamp-2 font-medium leading-snug" title={title}>
						{title}
					</h2>
					{creator && (
						<p className="truncate text-sm text-muted-foreground">{creator}</p>
					)}
					<p className="text-sm">{status}</p>
				</div>
				<div className="flex gap-1">
					<Button
						type="button"
						size="sm"
						variant={primary.isAdd ? "default" : "outline"}
						className="min-w-0 flex-1"
						disabled={primary.isBusy}
						onClick={primary.onSelect}
					>
						<Icon />
						{primary.label}
					</Button>
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									aria-label={`Más acciones de ${title}`}
								/>
							}
						>
							<MoreHorizontal />
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="w-56">
							{actions.map((action) => (
								<DropdownMenuItem key={action.label} onClick={action.onSelect}>
									<action.icon />
									{action.label}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</article>
		</ActionContextMenu>
	);
}
