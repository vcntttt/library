import { ObraCoverPanel } from "@/components/obra/obra-cover-panel";
import { ObraHeroInfo } from "@/components/obra/obra-hero-info";
import { PersonalNotesSection } from "@/components/obra/personal-notes-section";
import { TechnicalInfoSection } from "@/components/obra/technical-info-section";
import { WatchAvailability } from "@/components/watch-availability";
import type { DetailItem } from "@/lib/obra-detail-items";
import type { Obra } from "@/lib/types";

export function ObraDetailView({
	obra,
	progressUnitLabel,
	showOngoingBadge,
	showUpToDateBadge,
	technicalItems,
}: {
	obra: Obra;
	progressUnitLabel: string;
	showOngoingBadge: boolean;
	showUpToDateBadge: boolean;
	technicalItems: DetailItem[];
}) {
	const shouldKeepTechnicalWithCover =
		Boolean(obra.review) ||
		obra.reviewStatus === "pending" ||
		Boolean(obra.readingDocumentId) ||
		obra.quotes.length > 0 ||
		obra.tags.length > 0;

	return (
		<div className="grid grid-cols-1 gap-10 lg:grid-cols-[320px_minmax(0,1fr)]">
			<ObraCoverPanel
				obra={obra}
				progressUnitLabel={progressUnitLabel}
				technicalItems={
					shouldKeepTechnicalWithCover ? technicalItems : undefined
				}
			/>
			<div className="min-w-0 space-y-10">
				<ObraHeroInfo
					obra={obra}
					showOngoingBadge={showOngoingBadge}
					showUpToDateBadge={showUpToDateBadge}
				/>
				<WatchAvailability obra={obra} />
				{!shouldKeepTechnicalWithCover && (
					<TechnicalInfoSection
						items={technicalItems}
						updatedAt={obra.updatedAt}
						layout="wide"
					/>
				)}
				<PersonalNotesSection obra={obra} />
			</div>
		</div>
	);
}
