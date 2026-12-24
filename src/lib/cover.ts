// La portada al tamaño en que se muestra: el original de TMDB, que es lo guardado, pesa más de 1 MB.
export function coverSrc(url: string, width: 500 | 780 = 500) {
	return url.replace("/t/p/original/", `/t/p/w${width}/`);
}
