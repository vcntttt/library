import { BookOpen, MonitorPlay } from "lucide-react";
import { TechnicalInfoSection } from "@/components/obra/technical-info-section";
import { buttonVariants } from "@/components/ui/button-variants";
import { coverSrc } from "@/lib/cover";
import { getKoreaderUrl } from "@/lib/koreader";
import type { DetailItem } from "@/lib/obra-detail-items";
import { getCoverProgress } from "@/lib/obra-detail-progress";
import { formatProgressValue } from "@/lib/progress";
import type { Obra } from "@/lib/types";

export function ObraCoverPanel({
	obra,
	progressUnitLabel,
	technicalItems,
}: {
	obra: Obra;
	progressUnitLabel: string;
	technicalItems?: DetailItem[];
}) {
	const {
		showProgress,
		progressTotal,
		progressCurrent,
		progressPercent,
		seasonProgressLabel,
	} = getCoverProgress(obra);
	const koreaderUrl = getKoreaderUrl(obra.readingFile);
	const hasIntegratedProgress =
		obra.readingDocumentId && obra.readingProgressPercent !== undefined;

	return (
		<aside className="space-y-5">
			<div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-muted shadow-sm">
				{obra.coverUrl ? (
					<img
						src={coverSrc(obra.coverUrl, 780)}
						alt={`Portada de ${obra.title}`}
						className="h-full w-full object-cover"
						loading="lazy"
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
						Sin portada
					</div>
				)}
			</div>
			{showProgress && (
				<div className="space-y-2">
					<div className="flex justify-between text-xs tabular-nums text-muted-foreground">
						<span className="font-medium text-foreground">Progreso</span>
						<span>
							{formatProgressValue(progressCurrent, obra)} /{" "}
							{progressTotal ? formatProgressValue(progressTotal, obra) : "—"}
						</span>
					</div>
					{seasonProgressLabel && (
						<p className="text-sm font-medium text-foreground">
							{seasonProgressLabel}
						</p>
					)}
					<div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
						<div
							className="h-full rounded-full bg-primary transition-[width] duration-200"
							style={{ width: `${progressPercent}%` }}
						/>
					</div>
					{progressUnitLabel && (
						<p className="text-xs text-muted-foreground">
							Avance en {progressUnitLabel}.
						</p>
					)}
				</div>
			)}
			{koreaderUrl && (
				<a
					href={koreaderUrl}
					className={buttonVariants({ className: "w-full" })}
				>
					<BookOpen />
					Leer
				</a>
			)}
			{obra.jellyfinUrl && (
				<a
					href={obra.jellyfinUrl}
					target="_blank"
					rel="noreferrer"
					className={buttonVariants({ className: "w-full" })}
				>
					<MonitorPlay />
					Ver en Jellyfin
				</a>
			)}
			{hasIntegratedProgress && (
				<div className="space-y-2 rounded-lg bg-primary/8 p-4">
					<div className="flex items-baseline justify-between gap-3">
						<p className="text-xs font-medium text-primary">
							Progreso KOReader
						</p>
						<strong className="font-serif text-xl font-medium tabular-nums">
							{formatReadingPercent(obra.readingProgressPercent)}
						</strong>
					</div>
					<p className="text-xs text-muted-foreground">
						Máximo alcanzado. Posición actual:{" "}
						{formatReadingPercent(obra.readingCurrentPercent)}.
					</p>
					{obra.readingRereadSuggestedAt && (
						<p className="border-l-2 border-amber-500 pl-3 text-xs text-amber-700 dark:text-amber-300">
							KOReader registra una caída importante del progreso. Revisa si
							quieres confirmar una relectura.
						</p>
					)}
				</div>
			)}
			{technicalItems && (
				<TechnicalInfoSection
					items={technicalItems}
					updatedAt={obra.updatedAt}
					layout="compact"
				/>
			)}
		</aside>
	);
}

function formatReadingPercent(value: number | undefined) {
	if (value === undefined) return "—";
	const percent = value <= 1 ? value * 100 : value;
	return `${Math.round(percent)}%`;
}
