// El esquema lo registra `scripts/koreader-link.sh install` en el escritorio que tiene los libros.
const SCHEME = "koreader-library";

/** Enlace que abre el archivo en KOReader; solo en escritorios Linux, donde vive el manejador. */
export function getKoreaderUrl(
	readingFile: string | undefined,
	userAgent: string = navigator.userAgent,
) {
	if (!readingFile || !/Linux(?!.*Android)/.test(userAgent)) return undefined;
	return `${SCHEME}://open?file=${encodeURIComponent(readingFile)}`;
}
