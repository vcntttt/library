// Ref estable para mover el foco al contenido nuevo cuando un paso reemplaza a otro.
export function focusOnMount(element: HTMLElement | null) {
	element?.focus({ preventScroll: true });
}
