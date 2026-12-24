import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useReadingIntegrationAccess } from "@/components/reading/reading-access";
import { shuffleEntries } from "@/components/reading/reading-gallery-model";
import { useHighlights } from "@/components/reading/use-highlights";
import { Skeleton } from "@/components/ui/skeleton";
import { coverSrc } from "@/lib/cover";

const ROTATION_MS = 45_000;
// Los pasajes largos se leen en Lectura: aquí moverían la página al rotar.
const MAX_LENGTH = 320;

// Un subrayado al azar para repasar de paso, que lleva a la galería. Rota solo y espera
// mientras se está leyendo.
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

	// Cada cita visible tiene su espera completa, también al soltar el cursor.
	useEffect(() => {
		if (!annotationId || isHeld) return;
		const timer = setInterval(() => {
			if (!document.hidden) setPosition((current) => current + 1);
		}, ROTATION_MS);
		return () => clearInterval(timer);
	}, [annotationId, isHeld]);

	if (!hasAccess) return null;
	if (quotes === undefined) return <Skeleton className="h-28 w-full" />;
	if (!entry) return null;

	const book = books.get(entry.annotation.documentId);
	return (
		<Link
			to="/lectura"
			className="group block rounded-md"
			onMouseEnter={() => setIsHeld(true)}
			onMouseLeave={() => setIsHeld(false)}
			onFocus={() => setIsHeld(true)}
			onBlur={() => setIsHeld(false)}
		>
			<figure
				key={entry.annotation._id}
				className="flex min-h-28 animate-in items-center gap-4 fade-in duration-150"
			>
				<div className="h-24 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
					{book?.coverUrl ? (
						<img
							src={coverSrc(book.coverUrl)}
							alt=""
							className="h-full w-full object-cover"
						/>
					) : (
						<span className="flex h-full items-center justify-center text-xs text-muted-foreground">
							—
						</span>
					)}
				</div>
				<div className="min-w-0 max-w-3xl space-y-1.5">
					<blockquote className="break-words font-serif text-base leading-relaxed text-pretty transition-colors duration-150 group-hover:text-primary sm:text-lg">
						{entry.annotation.text}
					</blockquote>
					<figcaption className="text-xs text-muted-foreground">
						{[book?.title, book?.author].filter(Boolean).join(" · ")}
					</figcaption>
				</div>
			</figure>
		</Link>
	);
}
