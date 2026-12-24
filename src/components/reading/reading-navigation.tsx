import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useReadingIntegrationAccess } from "./reading-access";

interface ReadingIntegrationGateProps {
	children: ReactNode;
	title: string;
	loginDescription: string;
	disabledDescription: string;
	loadingFallback?: ReactNode;
}

export function ReadingIntegrationGate({
	children,
	title,
	loginDescription,
	disabledDescription,
	loadingFallback,
}: ReadingIntegrationGateProps) {
	const { isAuthenticated, isLoading, hasAccess } =
		useReadingIntegrationAccess();

	if (isLoading) return loadingFallback ?? <ReadingGateSkeleton />;

	if (!isAuthenticated) {
		return (
			<div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
				<div className="max-w-lg space-y-3 rounded-lg border border-border/70 bg-card p-6">
					<h1 className="font-serif text-2xl font-medium">{title}</h1>
					<p className="text-sm text-muted-foreground">{loginDescription}</p>
					<Link
						to="/login"
						className="inline-block text-sm text-primary underline underline-offset-4"
					>
						Ir a login
					</Link>
				</div>
			</div>
		);
	}

	if (!hasAccess) {
		return (
			<div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
				<div className="max-w-lg space-y-3 rounded-lg border border-border/70 bg-card p-6">
					<h1 className="font-serif text-2xl font-medium">{title}</h1>
					<p className="text-sm text-muted-foreground">{disabledDescription}</p>
				</div>
			</div>
		);
	}

	return <>{children}</>;
}

export function ReadingAuthGate({ children }: { children: ReactNode }) {
	return (
		<ReadingIntegrationGate
			title="Lectura"
			loginDescription="Inicia sesión para sincronizar tus anotaciones."
			disabledDescription="La integración con KOReader no está habilitada para este usuario."
		>
			{children}
		</ReadingIntegrationGate>
	);
}

function ReadingGateSkeleton() {
	return (
		<div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
			<Skeleton className="h-8 w-44 rounded-md" />
			<Skeleton className="h-32 w-full rounded-lg" />
		</div>
	);
}
