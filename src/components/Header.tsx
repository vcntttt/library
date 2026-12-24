import { Link, useRouterState } from "@tanstack/react-router";

import { cn } from "@/lib/utils";
import { useNavItems } from "./nav-items";
import { ModeToggle } from "./toggle-theme";
import { UserMenu } from "./user-menu";

export default function Header() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const navItems = useNavItems();

	return (
		<header className="sticky top-0 z-50 w-full border-b border-border/70 bg-background/90 backdrop-blur-sm">
			<div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-2.5 sm:px-6 lg:py-0">
				<Link
					to="/"
					className="mr-auto flex items-center gap-2.5"
					aria-label="Ir al inicio de Biblioteca"
				>
					<img
						src="/logo.png"
						alt=""
						className="h-8 w-8 rounded-lg object-cover shadow-xs"
					/>
					<span className="font-serif text-lg font-semibold tracking-tight">
						Biblioteca
					</span>
				</Link>

				<nav className="order-last flex w-full items-center justify-between overflow-x-auto sm:justify-start sm:gap-1 lg:order-none lg:w-auto">
					{navItems.map((item) => (
						<Link
							key={item.to}
							to={item.to}
							className={cn(
								"rounded-md px-1 py-1.5 text-xs font-medium transition-colors duration-150 sm:px-2.5",
								item.isActive(pathname)
									? "bg-secondary text-foreground"
									: "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
							)}
						>
							{item.label}
						</Link>
					))}
				</nav>
				<div className="flex items-center gap-2">
					<UserMenu />
					<ModeToggle />
				</div>
			</div>
		</header>
	);
}
