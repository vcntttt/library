import { useEffect, useMemo, useState } from "react";
import { useReadingIntegrationAccess } from "@/components/reading/reading-access";
import { shuffleEntries } from "@/components/reading/reading-gallery-model";
import { useHighlights } from "@/components/reading/use-highlights";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const ROTATION_MS = 45_000;
// Los pasajes largos se leen en Lectura: aquí moverían la página al rotar.
const MAX_LENGTH = 320;

// Un subrayado al azar para repasar de paso. Rota solo y espera mientras se está leyendo.
export function HomeQuote() {
	const { hasAccess } = useReadingIntegrationAccess();
	const { highlights, books } = useHighlights(hasAccess);
	const [seed] = useState(() => Date.now());
	const [position, setPosition] = useState(0);
	const [isHeld, setIsHeld] = useState(false);
	const quotes = useMemo(
		() =>
			highlights &&
			shuffleEntries(
				highlights.filter(
					({ annotation }) => annotation.text.length <= MAX_LENGTH,
				),
				seed,
			),
		[highlights, seed],
	);
	const entry = quotes?.[position % quotes.length];
	const annotationId = entry?.annotation._id;

	// Depende de la cita visible: pedir otra a mano reinicia la espera.
	useEffect(() => {
		if (!annotationId || isHeld) return;
		const timer = setInterval(() => {
			if (!document.hidden) setPosition((current) => current + 1);
		}, ROTATION_MS);
		return () => clearInterval(timer);
	}, [annotationId, isHeld]);

	if (!hasAccess) return null;
	if (quotes === undefined) return <Skeleton className="h-36 w-full" />;
	if (!entry) return null;

	const book = books.get(entry.annotation.documentId);
	return (
		<section
			aria-label="Un subrayado al azar"
			className="max-w-3xl"
			onMouseEnter={() => setIsHeld(true)}
			onMouseLeave={() => setIsHeld(false)}
			onFocus={() => setIsHeld(true)}
			onBlur={() => setIsHeld(false)}
		>
			<figure
				key={entry.annotation._id}
				className="flex min-h-36 animate-in flex-col justify-center gap-2 fade-in duration-150"
			>
				<blockquote className="break-words font-serif text-lg leading-relaxed text-pretty sm:text-xl">
					{entry.annotation.text}
				</blockquote>
				<figcaption className="text-xs text-muted-foreground">
					<span className="font-semibold text-primary">{book?.title}</span>
					{book?.author ? ` · ${book.author}` : ""}
				</figcaption>
			</figure>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				className="-ml-2.5 text-xs text-muted-foreground"
				onClick={() => setPosition((current) => current + 1)}
			>
				Otra cita
			</Button>
		</section>
	);
}
