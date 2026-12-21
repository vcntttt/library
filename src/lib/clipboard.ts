import { toast } from "sonner";

// Copia y avisa el resultado. `message` dice qué se copió: «Título copiado».
export async function copyText(text: string, message: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast.success(message);
	} catch {
		toast.error("No se pudo copiar.");
	}
}
