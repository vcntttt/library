import { useEffect } from "react";

function isOverSelection(target: Node) {
	const selection = window.getSelection();
	return Boolean(
		selection && !selection.isCollapsed && selection.containsNode(target, true),
	);
}

// Dónde sirve más el menú del navegador: al escribir, sobre texto seleccionado
// y, en el menú de la página, sobre enlaces y al tacto (que selecciona texto).
function prefersNativeMenu(event: MouseEvent) {
	const { target } = event;
	if (!(target instanceof Element)) return false;
	if (target.closest("input, textarea, select, [contenteditable=true]")) {
		return true;
	}
	if (isOverSelection(target)) return true;
	const trigger = target.closest<HTMLElement>(
		"[data-slot=context-menu-trigger]",
	);
	if (trigger?.dataset.scope !== "page") return false;
	const isTouch =
		event instanceof PointerEvent && event.pointerType === "touch";
	return isTouch || target.closest("a[href]") !== null;
}

// Corta el evento antes de que llegue a Base UI, que si no bloquea el menú del navegador en todo el trigger.
export function useNativeContextMenu() {
	useEffect(() => {
		const listener = (event: MouseEvent) => {
			if (prefersNativeMenu(event)) event.stopPropagation();
		};
		window.addEventListener("contextmenu", listener, true);
		return () => window.removeEventListener("contextmenu", listener, true);
	}, []);
}
