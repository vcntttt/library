import { Moon, Sun } from "lucide-react";
import { useToggleTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

export function ModeToggle() {
	const toggleTheme = useToggleTheme();

	return (
		<Button
			className="relative size-11 rounded-full"
			variant="outline"
			size="icon-lg"
			type="button"
			onClick={toggleTheme}
			aria-label="Cambiar tema"
		>
			<Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90" />
			<Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0" />
			<span className="sr-only">Cambiar tema</span>
		</Button>
	);
}
