import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "@/components/icons";

export function ObraBackButton() {
	const router = useRouter();
	const navigate = useNavigate();
	const canGoBack = useCanGoBack();

	const handleBack = () => {
		if (canGoBack) {
			router.history.back();
			return;
		}

		navigate({ to: "/biblioteca" });
	};

	return (
		<button
			type="button"
			className="inline-flex h-10 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
			onClick={handleBack}
		>
			<ArrowLeft className="h-4 w-4" />
			Volver
		</button>
	);
}
