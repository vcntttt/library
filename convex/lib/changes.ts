export function hasChanges<T extends object>(current: T, patch: Partial<T>) {
	return (Object.keys(patch) as (keyof T)[]).some(
		(key) => current[key] !== patch[key],
	);
}

// Un reemplazo también elimina los campos opcionales que dejaron de llegar.
export function replacementChanged<T extends object>(current: T, next: T) {
	return hasChanges(current, next) || hasChanges(next, current);
}
