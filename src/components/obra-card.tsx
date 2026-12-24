import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { coverSrc } from "@/lib/cover";
import { getObraMetaLine } from "@/lib/metadata/format";
import { formatProgressSummary, isAudiobook } from "@/lib/progress";
import type { Obra } from "@/lib/types";
import { normalizeReadingUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import { ChevronRight } from "./icons";
import { ObraContextMenu } from "./obra-context-menu";
import { ObraStatusPicker } from "./obra-status-picker";
import { ProgressBar } from "./progress-bar";
import { RecommendationBadge } from "./recommendation-badge";
import { StatusBadge } from "./status-badge";
import { TypeBadge } from "./type-badge";

interface ObraCardProps {
	obra: Obra;
	variant?: "default" | "compact" | "grid" | "poster";
	secondaryText?: string;
	className?: string;
}

interface CardViewProps extends ObraCardProps {
	showProgress: boolean;
	metaLine?: string;
	readingUrl?: string;
}
export function ObraCard(props: ObraCardProps) {
	const { obra, variant = "default" } = props;
	const viewProps = {
		...props,
		showProgress: Boolean(
			obra.progress &&
				obra.type !== "movie" &&
				obra.status !== "backlog" &&
				obra.status !== "finished",
		),
		metaLine: getObraMetaLine(obra),
		readingUrl: normalizeReadingUrl(obra.readingUrl),
	};
	if (variant === "poster") return <PosterObraCard {...viewProps} />;
	if (variant === "grid") return <GridObraCard {...viewProps} />;
	if (variant === "compact") return <CompactObraCard {...viewProps} />;
	return <DefaultObraCard {...viewProps} />;
}

function getCardSubtitle(obra: Obra, metaLine?: string) {
	const cleanedMeta =
		metaLine && isAudiobook(obra)
			? metaLine.replace(/^Audiolibro(?:\s*•\s*)?/i, "").trim() || undefined
			: metaLine;
	return [obra.creator, cleanedMeta].filter(Boolean).join(" · ") || undefined;
}

function PosterProgressOverlay({ obra }: { obra: Obra }) {
	const progress = obra.progress;
	if (!progress) return null;
	const percentage =
		progress.total > 0
			? Math.min((progress.current / progress.total) * 100, 100)
			: 0;

	return (
		<>
			<div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
			<div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 space-y-1.5">
				<p className="truncate text-xs font-medium tabular-nums text-white/95">
					{formatProgressSummary(progress.current, progress.total, obra)}
				</p>
				<div className="h-1 w-full overflow-hidden rounded-full bg-white/30">
					<div
						className="h-full rounded-full bg-primary transition-[width] duration-200"
						style={{ width: `${percentage}%` }}
					/>
				</div>
			</div>
		</>
	);
}

function PosterObraCard({
	obra,
	className,
	showProgress,
	metaLine,
	readingUrl,
}: CardViewProps) {
	const subtitle = obra.creator || getCardSubtitle(obra, metaLine);

	return (
		<ObraContextMenu obra={obra}>
			<article
				className={cn("group relative flex flex-col gap-2.5", className)}
			>
				<div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-muted shadow-sm transition-[transform,box-shadow] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
					{obra.coverUrl ? (
						<img
							src={coverSrc(obra.coverUrl)}
							alt={`Portada de ${obra.title}`}
							className="h-full w-full object-cover"
							loading="lazy"
						/>
					) : (
						<div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
							Sin portada
						</div>
					)}
					{showProgress && <PosterProgressOverlay obra={obra} />}
					{readingUrl && (
						<a
							href={readingUrl}
							target="_blank"
							rel="noreferrer"
							className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs transition-[opacity,transform,background-color,color] duration-150 hover:bg-primary hover:text-primary-foreground focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:translate-y-0.5 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
						>
							Leer
							<ExternalLink className="size-3" />
						</a>
					)}
				</div>

				<div className="min-w-0 space-y-0.5">
					<div className="flex items-center justify-between gap-1.5">
						<TypeBadge
							type={obra.type}
							format={obra.format}
							variant="inline"
							showIcon={false}
						/>
						{obra.recommendedBy && (
							<span className="relative z-10">
								<RecommendationBadge
									variant="icon"
									recommendedBy={obra.recommendedBy}
								/>
							</span>
						)}
					</div>
					<Link
						to="/obra/$obraId"
						params={{ obraId: obra.id }}
						className="block min-w-0 after:absolute after:inset-0 focus-visible:outline-none"
					>
						<h2 className="truncate font-serif text-sm font-medium leading-snug text-foreground transition-colors duration-150 group-hover:text-primary">
							{obra.title}
						</h2>
					</Link>
					{subtitle && (
						<p className="truncate text-xs text-muted-foreground">{subtitle}</p>
					)}
				</div>
			</article>
		</ObraContextMenu>
	);
}
function GridObraCard({
	obra,
	className,
	metaLine,
	readingUrl,
}: CardViewProps) {
	const subtitle = getCardSubtitle(obra, metaLine);

	return (
		<ObraContextMenu obra={obra}>
			<article
				className={cn("group relative flex h-full flex-col gap-2.5", className)}
			>
				<div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-muted shadow-sm transition-[transform,box-shadow] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
					{obra.coverUrl ? (
						<img
							src={coverSrc(obra.coverUrl)}
							alt={`Portada de ${obra.title}`}
							className="h-full w-full object-cover"
							loading="lazy"
						/>
					) : (
						<div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
							Sin portada
						</div>
					)}
					{readingUrl && (
						<a
							href={readingUrl}
							target="_blank"
							rel="noreferrer"
							className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs transition-[opacity,transform,background-color,color] duration-150 hover:bg-primary hover:text-primary-foreground focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:translate-y-0.5 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
						>
							Leer
							<ExternalLink className="size-3" />
						</a>
					)}
				</div>

				<div className="min-w-0 space-y-1">
					<div className="flex flex-wrap items-center gap-1.5">
						<TypeBadge
							type={obra.type}
							format={obra.format}
							variant="inline"
							showIcon={false}
						/>
						<span className="relative z-10">
							<ObraStatusPicker obra={obra}>
								<StatusBadge
									status={obra.status}
									className="cursor-pointer transition-opacity hover:opacity-80"
								/>
							</ObraStatusPicker>
						</span>
						{obra.recommendedBy && (
							<span className="relative z-10">
								<RecommendationBadge
									variant="icon"
									recommendedBy={obra.recommendedBy}
								/>
							</span>
						)}
					</div>
					<Link
						to="/obra/$obraId"
						params={{ obraId: obra.id }}
						className="block min-w-0 after:absolute after:inset-0 focus-visible:outline-none"
					>
						<h2 className="truncate font-serif text-sm font-medium leading-snug text-foreground transition-colors duration-150 group-hover:text-primary">
							{obra.title}
						</h2>
					</Link>
					{subtitle && (
						<p className="truncate text-xs text-muted-foreground">{subtitle}</p>
					)}
				</div>
			</article>
		</ObraContextMenu>
	);
}
function CompactObraCard({
	obra,
	secondaryText,
	className,
	metaLine,
}: CardViewProps) {
	const subtitle = secondaryText ?? getCardSubtitle(obra, metaLine);

	return (
		<ObraContextMenu obra={obra}>
			<Link
				to="/obra/$obraId"
				params={{ obraId: obra.id }}
				className={cn(
					"group -mx-2.5 flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 transition-colors duration-150 hover:bg-muted/60",
					className,
				)}
			>
				<div className="flex min-w-0 flex-1 items-center gap-3">
					<div className="h-11 w-8 shrink-0 overflow-hidden rounded-sm bg-muted">
						{obra.coverUrl ? (
							<img
								src={coverSrc(obra.coverUrl)}
								alt={`Portada de ${obra.title}`}
								className="h-full w-full object-cover"
								loading="lazy"
							/>
						) : (
							<div className="flex h-full items-center justify-center text-xs text-muted-foreground">
								—
							</div>
						)}
					</div>
					<div className="min-w-0 flex-1">
						<div className="flex items-center justify-between gap-2">
							<span className="min-w-0 flex-1 truncate text-sm font-medium text-card-foreground transition-colors duration-150 group-hover:text-primary">
								{obra.title}
							</span>
							<div className="flex shrink-0 items-center gap-1.5">
								{obra.recommendedBy && (
									<RecommendationBadge
										variant="icon"
										recommendedBy={obra.recommendedBy}
									/>
								)}
								<TypeBadge
									type={obra.type}
									format={obra.format}
									variant="inline"
									showIcon={false}
									className="shrink-0"
								/>
							</div>
						</div>
						{subtitle && (
							<span className="block truncate text-xs text-muted-foreground">
								{subtitle}
							</span>
						)}
					</div>
				</div>
				<ChevronRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
			</Link>
		</ObraContextMenu>
	);
}
function DefaultObraCardFooter({
	obra,
	showProgress,
	readingUrl,
}: Pick<CardViewProps, "obra" | "showProgress" | "readingUrl">) {
	const progress = showProgress ? obra.progress : undefined;
	if (!progress && !readingUrl && obra.tags.length === 0) return null;

	return (
		<div className="mt-auto space-y-1.5 pt-2.5">
			{progress && (
				<ProgressBar
					current={progress.current}
					total={progress.total}
					type={obra.type}
					format={obra.format}
					showLabel={false}
				/>
			)}
			{(progress || readingUrl) && (
				<div className="flex items-center justify-between gap-2">
					{progress ? (
						<span className="truncate text-xs tabular-nums text-muted-foreground">
							{formatProgressSummary(progress.current, progress.total, obra)}
						</span>
					) : (
						<span />
					)}
					{readingUrl && (
						<a
							href={readingUrl}
							target="_blank"
							rel="noreferrer"
							className="relative z-10 -mr-1.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-primary transition-colors duration-150 hover:bg-primary/10"
						>
							Ir a leer
							<ExternalLink className="size-3" />
						</a>
					)}
				</div>
			)}
			{obra.tags.length > 0 && (
				<p className="truncate text-xs text-muted-foreground">
					{obra.tags.slice(0, 3).join(" · ")}
					{obra.tags.length > 3 ? ` · +${obra.tags.length - 3}` : ""}
				</p>
			)}
		</div>
	);
}

function DefaultObraCard({
	obra,
	className,
	showProgress,
	metaLine,
	readingUrl,
}: CardViewProps) {
	const subtitle = getCardSubtitle(obra, metaLine);

	return (
		<ObraContextMenu obra={obra}>
			<article
				className={cn(
					"group relative flex h-full flex-col rounded-lg border border-border/70 bg-card p-3.5 transition-[border-color,box-shadow] duration-150 hover:border-primary/50 hover:shadow-xs focus-within:border-primary/50",
					className,
				)}
			>
				<div className="flex flex-1 gap-3.5">
					<div className="aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-md bg-muted">
						{obra.coverUrl ? (
							<img
								src={coverSrc(obra.coverUrl)}
								alt={`Portada de ${obra.title}`}
								className="h-full w-full object-cover"
								loading="lazy"
							/>
						) : (
							<div className="flex h-full items-center justify-center px-1 text-center text-xs text-muted-foreground">
								Sin portada
							</div>
						)}
					</div>
					<div className="flex min-w-0 flex-1 flex-col">
						<div className="flex flex-wrap items-center gap-1.5">
							<TypeBadge
								type={obra.type}
								format={obra.format}
								variant="inline"
							/>
							<span className="relative z-10">
								<ObraStatusPicker obra={obra}>
									<StatusBadge
										status={obra.status}
										className="cursor-pointer transition-opacity hover:opacity-80"
									/>
								</ObraStatusPicker>
							</span>
							{obra.recommendedBy && (
								<span className="relative z-10">
									<RecommendationBadge
										variant="icon"
										recommendedBy={obra.recommendedBy}
									/>
								</span>
							)}
						</div>
						<Link
							to="/obra/$obraId"
							params={{ obraId: obra.id }}
							className="mt-1 block min-w-0 after:absolute after:inset-0 focus-visible:outline-none"
						>
							<h2 className="truncate font-serif text-base font-medium leading-snug text-card-foreground transition-colors duration-150 group-hover:text-primary">
								{obra.title}
							</h2>
						</Link>
						{subtitle && (
							<p className="mt-0.5 truncate text-xs text-muted-foreground">
								{subtitle}
							</p>
						)}
						<DefaultObraCardFooter
							obra={obra}
							showProgress={showProgress}
							readingUrl={readingUrl}
						/>
					</div>
				</div>
			</article>
		</ObraContextMenu>
	);
}
