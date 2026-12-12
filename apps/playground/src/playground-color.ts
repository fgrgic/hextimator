export const DEFAULT_PLAYGROUND_COLOR = '#3a86ff';

export function getColorFromPath(pathname: string): string {
	const path = pathname.replace(/^\//, '');
	if (isHexPath(pathname)) return `#${path}`;
	return DEFAULT_PLAYGROUND_COLOR;
}

export function isHexPath(pathname: string): boolean {
	return /^\/(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(pathname);
}
