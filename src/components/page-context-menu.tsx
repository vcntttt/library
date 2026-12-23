import { useConvexAuth } from "@convex-dev/auth/react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Moon, Plus, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useNavItems } from "@/components/nav-items";
import { useObraActions } from "@/components/obra-actions";
import { useToggleTheme } from "@/components/theme-provider";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
	DropdownMenuItem,
	DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useNativeContextMenu } from "@/components/use-native-context-menu";

// Menú general de cada pantalla; los elementos con menú propio lo reemplazan.
export function PageContextMenu({ children }: { children: ReactNode }) {
	useNativeContextMenu();
	return (
		<ContextMenu>
			<ContextMenuTrigger scope="page" className="min-h-screen">
				{children}
			</ContextMenuTrigger>
			<ContextMenuContent>
				<PageMenuItems />
			</ContextMenuContent>
		</ContextMenu>
	);
}

function PageMenuItems() {
	const { isAuthenticated } = useConvexAuth();
	const { openAdd } = useObraActions();
	const navItems = useNavItems();
	const toggleTheme = useToggleTheme();
	return (
		<>
			{isAuthenticated && (
				<>
					<DropdownMenuItem onClick={() => openAdd()}>
						<Plus />
						Agregar obra
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					{navItems.map(({ to, label }) => (
						<DropdownMenuItem key={to} render={<Link to={to} />}>
							<ArrowRight />
							{label}
						</DropdownMenuItem>
					))}
					<DropdownMenuSeparator />
				</>
			)}
			<DropdownMenuItem onClick={toggleTheme}>
				<Sun className="hidden dark:block" />
				<Moon className="dark:hidden" />
				Cambiar tema
			</DropdownMenuItem>
		</>
	);
}
