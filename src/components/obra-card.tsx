import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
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
							src={obra.coverUrl}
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
	return (
		<ObraContextMenu obra={obra}>
			<article
				className={cn(
					"group relative flex h-full flex-col overflow-hidden border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary hover:shadow-sm focus-within:border-primary focus-within:shadow-sm",
					className,
				)}
			>
				<Link
					to="/obra/$obraId"
					params={{ obraId: obra.id }}
					className="flex h-full flex-col"
				>
					<div className="relative aspect-[4/5] w-full max-h-60 overflow-hidden bg-background sm:aspect-[2/3] sm:max-h-none">
						{obra.coverUrl ? (
							<img
								src={obra.coverUrl}
								alt={`Portada de ${obra.title}`}
								className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
								loading="lazy"
							/>
						) : (
							<div className="flex h-full items-center justify-center text-sm text-muted-foreground">
								Sin portada
							</div>
						)}
						<div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-100" />
					</div>
					<div className="space-y-2 p-4 pt-3.5">
						<div className="flex flex-wrap items-center gap-1.5">
							<TypeBadge type={obra.type} format={obra.format} />
							<ObraStatusPicker obra={obra}>
								<StatusBadge
									status={obra.status}
									className="cursor-pointer hover:opacity-80 transition-opacity"
								/>
							</ObraStatusPicker>
							{obra.recommendedBy && (
								<RecommendationBadge
									variant="icon"
									recommendedBy={obra.recommendedBy}
								/>
							)}
						</div>
						<h3 className="truncate font-serif text-base font-semibold text-card-foreground transition-colors group-hover:text-primary">
							{obra.title}
						</h3>
						{obra.creator && (
							<p className="truncate text-sm text-muted-foreground">
								{obra.creator}
							</p>
						)}
						{metaLine && (
							<p className="truncate text-sm text-muted-foreground">
								{metaLine}
							</p>
						)}
					</div>
				</Link>
				{readingUrl && (
					<a
						href={readingUrl}
						target="_blank"
						rel="noreferrer"
						className="absolute right-3 top-3 z-10 inline-flex h-8 items-center gap-1.5 border border-white/15 bg-black/55 px-2.5 text-xs uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm transition-[border-color,background-color,color,opacity,transform] duration-200 hover:border-white/30 hover:bg-black/72 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:focus-visible:translate-y-0 sm:focus-visible:opacity-100"
					>
						<ExternalLink className="size-3.5" />
						Ir a leer
					</a>
				)}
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
					"group -mx-2.5 flex items-center justify-between gap-3 rounded-md px-2.5 py-2 transition-colors duration-150 hover:bg-muted/60",
					className,
				)}
			>
				<div className="flex min-w-0 flex-1 items-center gap-3">
					<div className="h-11 w-8 shrink-0 overflow-hidden rounded-sm bg-muted">
						{obra.coverUrl ? (
							<img
								src={obra.coverUrl}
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
function DefaultObraCard({
	obra,
	className,
	showProgress,
	metaLine,
	readingUrl,
}: CardViewProps) {
	return (
		<ObraContextMenu obra={obra}>
			<article
				className={cn(
					"group flex flex-col border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary hover:shadow-sm",
					className,
				)}
			>
				<div className="flex flex-1 flex-col p-4">
					<div className="flex items-start justify-between gap-3">
						<div className="flex min-w-0 flex-1 items-start gap-3">
							<Link
								to="/obra/$obraId"
								params={{ obraId: obra.id }}
								className="h-16 w-12 shrink-0 overflow-hidden bg-background"
							>
								{obra.coverUrl ? (
									<img
										src={obra.coverUrl}
										alt={`Portada de ${obra.title}`}
										className="h-full w-full object-cover"
										loading="lazy"
									/>
								) : (
									<div className="flex h-full items-center justify-center text-xs text-muted-foreground">
										Sin portada
									</div>
								)}
							</Link>
							<div className="min-w-0 flex-1">
								<div className="mb-1 flex flex-wrap items-center gap-2">
									<TypeBadge type={obra.type} format={obra.format} />
									<ObraStatusPicker obra={obra}>
										<StatusBadge
											status={obra.status}
											className="cursor-pointer hover:opacity-80 transition-opacity"
										/>
									</ObraStatusPicker>
									{obra.recommendedBy && (
										<RecommendationBadge
											variant="icon"
											recommendedBy={obra.recommendedBy}
										/>
									)}
								</div>
								<Link
									to="/obra/$obraId"
									params={{ obraId: obra.id }}
									className="block min-w-0"
								>
									<h3 className="truncate font-semibold text-card-foreground font-serif transition-colors group-hover:text-primary">
										{obra.title}
									</h3>
									{obra.creator && (
										<p className="truncate text-sm text-muted-foreground">
											{obra.creator}
										</p>
									)}
									{metaLine && (
										<p className="truncate text-sm text-muted-foreground">
											{metaLine}
										</p>
									)}
								</Link>
							</div>
						</div>
					</div>

					<Link
						to="/obra/$obraId"
						params={{ obraId: obra.id }}
						className="block"
					>
						{showProgress && obra.progress && (
							<div className="mt-3">
								<ProgressBar
									current={obra.progress.current}
									total={obra.progress.total}
									type={obra.type}
									format={obra.format}
								/>
							</div>
						)}

						{obra.tags.length > 0 && (
							<div className="mt-3 flex flex-wrap gap-2">
								{obra.tags.slice(0, 3).map((tag) => (
									<span
										key={tag}
										className="border-b border-border pb-0.5 text-sm text-muted-foreground"
									>
										{tag}
									</span>
								))}
								{obra.tags.length > 3 && (
									<span className="text-sm text-muted-foreground">
										+{obra.tags.length - 3}
									</span>
								)}
							</div>
						)}
					</Link>
				</div>
				{readingUrl && (
					<div className="border-t border-border px-4 py-3">
						<a
							href={readingUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex h-9 items-center gap-1.5 border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
						>
							<ExternalLink className="size-3.5" />
							Ir a leer
						</a>
					</div>
				)}
			</article>
		</ObraContextMenu>
	);
}
