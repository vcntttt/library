"use client";
import { useMemo, useState } from "react";
import type { Obra } from "@/lib/types";
import {
	countBy,
	filterAndSortObras,
	toggleSort,
} from "./biblioteca-filtering";
import {
	BibliotecaDesktopList,
	BibliotecaGallery,
	BibliotecaMobileList,
} from "./biblioteca-lists";
import {
	useLibraryPreferences,
	useLibraryView,
	useVisibleColumns,
} from "./biblioteca-preferences";
import { LibraryToolbar } from "./biblioteca-toolbar";
import { LibraryViewSwitch } from "./biblioteca-view-switch";
export function BibliotecaView({
	obras,
	isLoading = false,
}: {
	obras: Obra[];
	isLoading?: boolean;
}) {
	const [search, setSearch] = useState("");
	const { filters, setFilters, sort, setSort } = useLibraryPreferences();
	const [view, setView] = useLibraryView();
	const [visibleColumns, setVisibleColumns] = useVisibleColumns();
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
				columns={view === "table" ? visibleColumns : undefined}
				onColumnsChange={setVisibleColumns}
			>
				<LibraryViewSwitch view={view} onViewChange={setView} />
			</LibraryToolbar>
			{view === "gallery" ? (
				<BibliotecaGallery
					filteredObras={filteredObras}
					isLoading={isLoading}
				/>
			) : (
				<>
					<BibliotecaMobileList
						filteredObras={filteredObras}
						isLoading={isLoading}
					/>
					<BibliotecaDesktopList
						filteredObras={filteredObras}
						isLoading={isLoading}
						visibleColumns={visibleColumns}
						sort={sort}
						onSort={(key) => setSort(toggleSort(sort, key))}
					/>
				</>
			)}
			<p className="text-xs tabular-nums text-muted-foreground">
				{isLoading
					? "Cargando obras..."
					: `Mostrando ${filteredObras.length} de ${obras.length} obras`}
			</p>
		</div>
	);
}
