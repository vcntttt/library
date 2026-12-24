import type { Id } from "@convex/_generated/dataModel";
import { useState } from "react";
import { FinalStep } from "@/components/add-obra/final-step";
import { MetadataSearch } from "@/components/add-obra/metadata-search";
import { TypeSelector } from "@/components/add-obra/type-selector";
import { useObraMetadata } from "@/components/add-obra/use-obra-metadata";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { MetadataSearchResult } from "@/lib/metadata/types";
import type { ReadingDates } from "@/lib/reading/dates";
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

// Abre directo en la búsqueda para una sugerencia: quien la abre ya sabe el estado y agrega el resultado elegido.
export interface AddObraSeed {
	query: string;
	// Libro si no se dice otra cosa.
	type?: ObraType;
	onPick: (result: MetadataSearchResult) => void;
	// Solo para la creación manual, que pasa por el último paso.
	dates?: ReadingDates;
	onAdded: (obraId: Id<"obras">) => void;
}

interface AddObraDialogProps {
	seed?: AddObraSeed;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function AddObraDialog({
	seed,
	open,
	onOpenChange,
}: AddObraDialogProps) {
	const [step, setStep] = useState<1 | 2 | 3>(seed ? 2 : 1);
	const [activeType, setActiveType] = useState<ObraType | "">(
		seed ? (seed.type ?? "book") : "",
	);
	const metadata = useObraMetadata({
		open,
		activeType,
		initialQuery: seed?.query,
	});

	const metadataSourceLabel = activeType
		? metadataSourceLabels[metadataSourceByType[activeType]]
		: "";

	const handleOpenChange = (nextOpen: boolean) => {
		onOpenChange(nextOpen);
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
		if (seed) {
			handleOpenChange(false);
			seed.onPick(result);
			return;
		}
		metadata.selectResult(result);
		setStep(3);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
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
						dates={seed?.dates}
						onDone={() => handleOpenChange(false)}
						onAdded={seed?.onAdded}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}
