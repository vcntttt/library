// Devuelve undefined si no hay enlace; a un dominio sin esquema le antepone https://.
// Los inputs de formulario que esperan "" deben usar `normalizeReadingUrl(v) ?? ""`.
export function normalizeReadingUrl(
	value: string | undefined,
): string | undefined {
	const trimmed = value?.trim();
	if (!trimmed) return undefined;
	return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}
