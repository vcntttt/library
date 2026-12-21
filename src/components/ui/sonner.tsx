import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/components/theme-provider";

// Avisos breves con los colores de la app. Se lanzan con `toast` de `sonner`.
export function Toaster() {
	const { theme } = useTheme();
	return (
		<Sonner
			theme={theme}
			position="bottom-right"
			containerAriaLabel="Avisos"
			style={
				{
					fontFamily: "var(--font-sans)",
					"--normal-bg": "var(--popover)",
					"--normal-text": "var(--popover-foreground)",
					"--normal-border": "var(--border)",
				} as React.CSSProperties
			}
			toastOptions={{
				classNames: {
					title: "text-base!",
					description: "text-sm! text-muted-foreground!",
					actionButton: "h-8! px-3! text-sm!",
				},
			}}
		/>
	);
}
