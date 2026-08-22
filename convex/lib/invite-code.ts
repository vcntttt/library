export function isValidInviteCode(received: unknown, expected: string | undefined) {
	if (!expected || typeof received !== "string") return false;
	if (received.length !== expected.length) return false;
	let diff = 0;
	for (let i = 0; i < expected.length; i++) {
		diff |= received.charCodeAt(i) ^ expected.charCodeAt(i);
	}
	return diff === 0;
}
