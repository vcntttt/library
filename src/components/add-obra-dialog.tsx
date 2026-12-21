import { useState } from "react";
import { FinalStep } from "@/components/add-obra/final-step";
import { MetadataSearch } from "@/components/add-obra/metadata-search";
import { TypeSelector } from "@/components/add-obra/type-selector";
import { useObraMetadata } from "@/components/add-obra/use-obra-metadata";
import { Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import type { MetadataSearchResult } from "@/lib/metadata/types";
import type { ObraType } from "@/lib/types";
import { cn } from "@/lib/utils";

const metadataSourceLabels = {
	"google-books": "Google Books",
	"open-library": "Open Library",
	"apple-books": "Apple Books",
	amazon: "Amazon",
	tmdb: "TMDB",
	anilist: "AniList",
	manhwaweb: "ManhwaWeb",
};

const metadataSourceByType: Record<
	ObraType,
	keyof typeof metadataSourceLabels
> = {
	book: "google-books",
	movie: "tmdb",
	series: "tmdb",
	anime: "anilist",
	manga: "anilist",
	manhwa: "manhwaweb",
};

interface AddObraDialogProps {
	triggerMode?: "default" | "fab";
	className?: string;
}

export function AddObraDialog({
	triggerMode = "default",
	className,
}: AddObraDialogProps = {}) {
	const [open, setOpen] = useState(false);
	const [step, setStep] = useState<1 | 2 | 3>(1);
	const [activeType, setActiveType] = useState<ObraType | "">("");
	const metadata = useObraMetadata({ open, activeType });

	const metadataSourceLabel = activeType
		? metadataSourceLabels[metadataSourceByType[activeType]]
		: "";

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);
		if (nextOpen) return;
		metadata.reset();
		setStep(1);
		setActiveType("");
	};

	const handleSelectType = (type: ObraType) => {
		setActiveType(type);
		metadata.clearResults();
		setStep(2);
	};

	const handleSkipMetadataSearch = () => {
		metadata.clearSelection();
		setStep(3);
	};

	const handleSelectResult = (result: MetadataSearchResult) => {
		metadata.selectResult(result);
		setStep(3);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogTrigger
				render={
					triggerMode === "fab" ? (
						<Button
							size="icon-lg"
							className={`group size-14 rounded-full shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/40 ${className ?? ""}`}
							aria-label="Agregar nueva obra"
						/>
					) : (
						<Button
							size="lg"
							className={`group h-10 gap-2 rounded-full px-4 font-semibold shadow-md shadow-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30 ${className ?? ""}`}
							aria-label="Agregar nueva obra"
						/>
					)
				}
			>
				<Plus
					className={
						triggerMode === "fab"
							? "h-5 w-5 transition-transform group-hover:rotate-90"
							: "h-4 w-4 transition-transform group-hover:rotate-90"
					}
				/>
				{triggerMode === "default" ? (
					"Agregar obra"
				) : (
					<span className="sr-only">Agregar obra</span>
				)}
			</DialogTrigger>
			<DialogContent
				className={cn(
					"max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl transition-none",
					step === 3
						? "p-5 pt-1.5 sm:max-w-[500px] sm:p-6 sm:pt-1.5"
						: "sm:max-w-2xl",
				)}
			>
				{step !== 3 && (
					<DialogHeader>
						<DialogTitle className="text-lg font-semibold font-serif">
							{step === 1 ? "Nueva obra" : "Buscar obra"}
						</DialogTitle>
					</DialogHeader>
				)}

				{step === 1 && <TypeSelector onSelect={handleSelectType} />}

				{step === 2 && activeType && (
					<MetadataSearch
						type={activeType}
						query={metadata.query}
						onQueryChange={metadata.setQuery}
						results={metadata.results}
						isSearching={metadata.isSearching}
						error={metadata.error}
						directUrlFallback={metadata.directUrlFallback}
						onSelectResult={handleSelectResult}
						onSkip={handleSkipMetadataSearch}
						onBack={() => {
							setStep(1);
							setActiveType("");
							metadata.clearResults();
						}}
						sourceLabel={metadataSourceLabel}
					/>
				)}

				{step === 3 && activeType && (
					<FinalStep
						type={activeType}
						metadata={metadata}
						onBack={() => {
							metadata.clearSelection();
							setStep(2);
						}}
						onDone={() => handleOpenChange(false)}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}
