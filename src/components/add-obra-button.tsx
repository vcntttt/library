import { Plus } from "@/components/icons";
import { useObraActions } from "@/components/obra-actions";
import { Button } from "@/components/ui/button";

// Abre el diálogo de agregar. `fab` es el botón flotante del teléfono.
export function AddObraButton({
	variant = "default",
}: {
	variant?: "default" | "fab";
}) {
	const { openAdd } = useObraActions();
	const isFab = variant === "fab";
	return (
		<Button
			size={isFab ? "icon-lg" : "lg"}
			className={
				isFab
					? "group size-14 rounded-full shadow-lg shadow-primary/30 transition-[box-shadow,scale,translate,background-color] hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/40"
					: "group h-10 gap-2 rounded-full px-4 font-semibold shadow-md shadow-primary/25 transition-[box-shadow,scale,translate,background-color] hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30"
			}
			aria-label="Agregar nueva obra"
			onClick={openAdd}
		>
			<Plus
				className={`${isFab ? "size-5" : "size-4"} transition-transform group-hover:rotate-90`}
			/>
			{!isFab && "Agregar obra"}
		</Button>
	);
}
