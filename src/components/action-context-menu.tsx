import type { LucideIcon } from "lucide-react";
import type { ReactElement } from "react";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export interface ContextAction {
	label: string;
	icon: LucideIcon;
	onSelect: () => void;
	disabled?: boolean;
}

// Menú contextual de una lista simple de acciones. `children` es el elemento que lo abre.
export function ActionContextMenu({
	actions,
	children,
}: {
	actions: ContextAction[];
	children: ReactElement;
}) {
	return (
		<ContextMenu>
			<ContextMenuTrigger render={children} />
			<ContextMenuContent>
				{actions.map(({ label, icon: Icon, onSelect, disabled }) => (
					<DropdownMenuItem key={label} disabled={disabled} onClick={onSelect}>
						<Icon />
						{label}
					</DropdownMenuItem>
				))}
			</ContextMenuContent>
		</ContextMenu>
	);
}
