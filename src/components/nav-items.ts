import { api as convexApi } from "@convex/_generated/api";
import { useRouterState } from "@tanstack/react-router";
import { useQuery } from "convex/react";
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
		to: "/bandeja",
		label: "Bandeja",
		isActive: (pathname: string) => pathname.startsWith("/bandeja"),
		requiresReadingAccess: true,
	},
	{
		to: "/lectura",
		label: "Lectura",
		isActive: (pathname: string) => pathname.startsWith("/lectura"),
		requiresReadingAccess: true,
	},
] as const;

// Las secciones que esta persona puede abrir, en el orden del menú. La Bandeja vacía no se muestra,
// salvo mientras se está en ella.
export function useNavItems() {
	const { hasAccess } = useReadingIntegrationAccess();
	const hasPending = useQuery(
		convexApi.videos.hasPending,
		hasAccess ? {} : "skip",
	);
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	return navItems.filter(
		(item) =>
			(!item.requiresReadingAccess || hasAccess) &&
			(item.to !== "/bandeja" || hasPending || item.isActive(pathname)),
	);
}
