const longDate = new Intl.DateTimeFormat("es-CL", {
	day: "numeric",
	month: "short",
	year: "numeric",
});

// El calendario trabaja con fechas locales; `YYYY-MM-DD` se convierte por partes para no cambiar de día según la zona.
export function toLocalDate(value: string) {
	if (!value) return undefined;
	const [year, month, day] = value.split("-").map(Number);
	return new Date(year, month - 1, day);
}

export function toDateValue(date: Date) {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
}

export function formatDateValue(value: string) {
	const date = toLocalDate(value);
	return date ? longDate.format(date) : "";
}
