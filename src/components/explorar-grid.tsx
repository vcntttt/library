"use client";
import { useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Obra } from "@/lib/types";
import { countBy, filterAndSortObras } from "./biblioteca-filtering";
import { useLibraryPreferences } from "./biblioteca-preferences";
import { LibraryToolbar } from "./biblioteca-toolbar";
import { ObraCard } from "./obra-card";

const GRID_SKELETON_KEYS = [
	"g1",
	"g2",
	"g3",
	"g4",
	"g5",
	"g6",
	"g7",
	"g8",
	"g9",
	"g10",
];
export function ExplorarGrid({
	obras,
	isLoading = false,
}: {
	obras: Obra[];
	isLoading?: boolean;
}) {
	const [search, setSearch] = useState("");
	const { filters, setFilters, sort, setSort } =
		useLibraryPreferences("explorar");
	const filteredObras = useMemo(
		() => filterAndSortObras(obras, { ...filters, search, sort }),
		[obras, filters, search, sort],
	);
	const typeCounts = useMemo(
		() => countBy(obras, (obra) => obra.type),
		[obras],
	);
	const statusCounts = useMemo(
		() => countBy(obras, (obra) => obra.status),
		[obras],
	);
	return (
		<div className="space-y-6">
			<LibraryToolbar
				search={search}
				onSearchChange={setSearch}
				filters={filters}
				onFiltersChange={setFilters}
				sort={sort}
				onSortChange={setSort}
				typeCounts={typeCounts}
				statusCounts={statusCounts}
			/>

			<div className="space-y-4">
				{isLoading ? (
					<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
						{GRID_SKELETON_KEYS.map((key) => (
							<div key={key} className="space-y-2.5">
								<Skeleton className="aspect-[2/3] w-full rounded-lg" />
								<div className="space-y-1.5">
									<Skeleton className="h-3.5 w-16 rounded-md" />
									<Skeleton className="h-4 w-3/4 rounded-md" />
									<Skeleton className="h-3 w-1/2 rounded-md" />
								</div>
							</div>
						))}
					</div>
				) : filteredObras.length === 0 ? (
					<div className="rounded-lg bg-muted/40 py-10 text-center">
						<p className="text-sm font-medium text-card-foreground">
							No se encontraron obras
						</p>
						<p className="mt-1 text-xs text-muted-foreground">
							Prueba con otros filtros o términos de búsqueda.
						</p>
					</div>
				) : (
					<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
						{filteredObras.map((obra) => (
							<ObraCard key={obra.id} obra={obra} variant="grid" />
						))}
					</div>
				)}
			</div>

			<p className="text-xs tabular-nums text-muted-foreground">
				{isLoading
					? "Cargando obras..."
					: `Mostrando ${filteredObras.length} de ${obras.length} obras`}
			</p>
		</div>
	);
}
