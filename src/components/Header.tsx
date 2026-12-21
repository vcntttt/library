import { Link, useRouterState } from "@tanstack/react-router";

import { cn } from "@/lib/utils";
import { useNavItems } from "./nav-items";
import { ModeToggle } from "./toggle-theme";
import { UserMenu } from "./user-menu";

export default function Header() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const navItems = useNavItems();

	return (
		<header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/90 backdrop-blur-sm">
			<div className="container mx-auto flex min-h-16 flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 lg:py-0">
				<Link
					to="/"
					className="mr-auto flex items-center gap-3"
					aria-label="Ir al inicio de Biblioteca"
				>
					<img
						src="/logo.png"
						alt=""
						className="h-9 w-9 rounded-xl object-cover shadow-sm"
					/>
					<h1 className="font-serif text-xl font-semibold tracking-tight">
						Biblioteca
					</h1>
				</Link>

				<nav className="order-last flex w-full flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-6 lg:order-none lg:w-auto">
					{navItems.map((item) => (
						<Link
							key={item.to}
							to={item.to}
							className={cn(
								"text-sm transition-colors sm:tracking-wide pb-1 border-b-2",
								item.isActive(pathname)
									? "border-primary text-foreground"
									: "border-transparent text-muted-foreground hover:text-foreground",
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
