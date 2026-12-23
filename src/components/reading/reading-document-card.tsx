import type { api as convexApi } from "@convex/_generated/api";
import { useAuthToken } from "@convex-dev/auth/react";
import type { FunctionReturnType } from "convex/server";
import { BookOpen, MoreHorizontal, Plus } from "lucide-react";
import { useEffect, useState } from "react";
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
import { searchMetadata } from "@/lib/metadata/client";
import type { MetadataSearchResult } from "@/lib/metadata/types";

export type ReadingDocumentView = FunctionReturnType<
	typeof convexApi.reading.listDocuments
>[number];

const shortDate = new Intl.DateTimeFormat("es-CL", {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "UTC",
});

export function describeReading(reading: ReadingDocumentView["reading"]) {
	if (reading?.completed) {
		return reading.finishedAt
			? `Terminado el ${shortDate.format(reading.finishedAt)}`
			: "Terminado";
	}
	const percent = Math.round((reading?.percent ?? 0) * 100);
	return percent >= 2 ? `${percent} % leído` : "Sin empezar";
}

// El primer resultado del buscador para este libro: `undefined` mientras busca, `null` si no hay.
export function useCandidate(query: string) {
	const token = useAuthToken();
	const [candidate, setCandidate] = useState<MetadataSearchResult | null>();
	useEffect(() => {
		if (!query || !token) return;
		const controller = new AbortController();
		searchMetadata("book", query, { token, signal: controller.signal })
			.then(({ results }) =>
				setCandidate(
					results.find((result) => result.coverUrl) ?? results[0] ?? null,
				),
			)
			.catch(() => {
				if (!controller.signal.aborted) setCandidate(null);
			});
		return () => controller.abort();
	}, [query, token]);
	return candidate;
}

interface ReadingDocumentCardProps {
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

// Un libro de la galería: portada, qué se leyó y la acción que toca.
export function ReadingDocumentCard({
	title,
	creator,
	coverUrl,
	isSearchingCover,
	status,
	actions,
	primary,
}: ReadingDocumentCardProps) {
	const Icon = primary.isAdd ? Plus : BookOpen;
	return (
		<ActionContextMenu actions={actions}>
			<article className="flex min-w-0 flex-col gap-3">
				<div className="aspect-[2/3] overflow-hidden rounded-md bg-muted">
					{isSearchingCover ? (
						<Skeleton className="size-full rounded-none" />
					) : coverUrl ? (
						<img
							src={coverUrl}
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
