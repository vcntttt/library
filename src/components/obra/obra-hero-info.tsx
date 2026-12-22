import { ObraStatusPicker } from "@/components/obra-status-picker";
import { RecommendationBadge } from "@/components/recommendation-badge";
import { StatusBadge } from "@/components/status-badge";
import { TypeBadge } from "@/components/type-badge";
import { Badge } from "@/components/ui/badge";
import type { Obra } from "@/lib/types";

export function ObraHeroInfo({
	obra,
	showOngoingBadge,
	showUpToDateBadge,
}: {
	obra: Obra;
	showOngoingBadge: boolean;
	showUpToDateBadge: boolean;
}) {
	return (
		<section className="space-y-4">
			<div className="flex flex-wrap gap-2">
				<TypeBadge type={obra.type} format={obra.format} />
				<ObraStatusPicker obra={obra}>
					<StatusBadge
						status={obra.status}
						className="cursor-pointer hover:opacity-80 transition-opacity"
					/>
				</ObraStatusPicker>
				{obra.recommendedBy && <RecommendationBadge />}
				{showOngoingBadge && (
					<Badge
						variant="outline"
						className="h-5 rounded-none border-[#4A4E69]/30 bg-[#4A4E69]/8 px-2 py-0.5 text-xs font-medium uppercase tracking-[0.14em] text-[#4A4E69] dark:text-[#8A8EA9]"
					>
						En emisión
					</Badge>
				)}
				{showUpToDateBadge && (
					<Badge
						variant="outline"
						className="h-5 rounded-none border-[#3A5A40]/30 bg-[#3A5A40]/8 px-2 py-0.5 text-xs font-medium uppercase tracking-[0.14em] text-[#3A5A40] dark:text-[#7AA080]"
					>
						Al día
					</Badge>
				)}
			</div>
			<div className="space-y-3">
				<h1 className="font-serif text-4xl leading-[1.05] tracking-tight break-words sm:text-5xl md:text-6xl">
					{obra.title}
				</h1>
				{obra.creator && (
					<p className="text-lg text-muted-foreground">{obra.creator}</p>
				)}
				<div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
					{obra.year && <span>{obra.year}</span>}
					{obra.recommendedBy && (
						<span>Recomendada por {obra.recommendedBy}</span>
					)}
				</div>
			</div>
		</section>
	);
}
