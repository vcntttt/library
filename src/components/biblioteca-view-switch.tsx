import { LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LibraryView } from "./biblioteca-preferences";

const views = [
	{ value: "table", label: "Ver como lista", icon: List },
	{ value: "gallery", label: "Ver como galería", icon: LayoutGrid },
] as const;

export function LibraryViewSwitch({
	view,
	onViewChange,
}: {
	view: LibraryView;
	onViewChange: (view: LibraryView) => void;
}) {
	return (
		<fieldset className="flex h-9 items-center gap-0.5 rounded-md bg-muted p-0.5">
			<legend className="sr-only">Vista</legend>
			{views.map(({ value, label, icon: Icon }) => (
				<Button
					key={value}
					type="button"
					variant="ghost"
					size="icon"
					aria-label={label}
					title={label}
					aria-pressed={view === value}
					onClick={() => onViewChange(value)}
					className={cn(
						"size-8 rounded-[5px] text-muted-foreground",
						view === value && "bg-card text-foreground hover:bg-card",
					)}
				>
					<Icon className="size-4" />
				</Button>
			))}
		</fieldset>
	);
}
