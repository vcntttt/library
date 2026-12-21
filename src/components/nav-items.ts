import { useReadingIntegrationAccess } from "@/components/reading/reading-access";

const navItems = [
	{
		to: "/",
		label: "Panel",
		isActive: (pathname: string) => pathname === "/",
		requiresReadingAccess: false,
	},
	{
		to: "/biblioteca",
		label: "Biblioteca",
		isActive: (pathname: string) =>
			pathname.startsWith("/biblioteca") || pathname.startsWith("/obra/"),
		requiresReadingAccess: false,
	},
	{
		to: "/explorar",
		label: "Explorar",
		isActive: (pathname: string) => pathname.startsWith("/explorar"),
		requiresReadingAccess: false,
	},
	{
		to: "/lectura",
		label: "Lectura",
		isActive: (pathname: string) => pathname.startsWith("/lectura"),
		requiresReadingAccess: true,
	},
	{
		to: "/ideas",
		label: "Ideas",
		isActive: (pathname: string) => pathname.startsWith("/ideas"),
		requiresReadingAccess: true,
	},
] as const;

// Las secciones que esta persona puede abrir, en el orden del menú.
export function useNavItems() {
	const { hasAccess } = useReadingIntegrationAccess();
	return navItems.filter((item) => !item.requiresReadingAccess || hasAccess);
}
