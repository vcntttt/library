import { createFileRoute } from "@tanstack/react-router";
import { Inbox } from "@/components/inbox";
import { ReadingIntegrationGate } from "@/components/reading/reading-navigation";

export const Route = createFileRoute("/bandeja")({
	ssr: false,
	component: InboxPage,
});

function InboxPage() {
	return (
		<ReadingIntegrationGate
			title="Bandeja"
			loginDescription="Inicia sesión para ver lo que falta agregar."
			disabledDescription="Las integraciones con KOReader, Jellyfin y Stremio no están habilitadas para este usuario."
		>
			<main className="min-h-[calc(100vh-3.5rem)]">
				<div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
					<header className="space-y-1">
						<h1 className="font-serif text-2xl font-medium tracking-tight sm:text-3xl">
							Bandeja
						</h1>
						<p className="max-w-2xl text-xs text-muted-foreground">
							Lo que KOReader, Jellyfin y Stremio encontraron y falta en tu
							biblioteca.
						</p>
					</header>
					<Inbox />
				</div>
			</main>
		</ReadingIntegrationGate>
	);
}
