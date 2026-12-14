import { contrastRatio } from '../../utils';

function toHsl(hex: string) {
	const [r, g, b] = [1, 3, 5].map(
		(i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255,
	);
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	const d = max - min;
	if (d === 0) return [0, 0, l];
	const s = d / (1 - Math.abs(2 * l - 1));
	const h =
		max === r
			? ((g - b) / d) % 6
			: max === g
				? (b - r) / d + 2
				: (r - g) / d + 4;
	return [h * 60, s, l];
}

function toHex(h: number, s: number, l: number) {
	const k = (n: number) => (n + h / 30) % 12;
	const a = s * Math.min(l, 1 - l);
	const f = (n: number) =>
		Math.round((l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))) * 255)
			.toString(16)
			.padStart(2, '0');
	return `#${f(0)}${f(8)}${f(4)}`;
}

function shift(hex: string, amount: number) {
	const [h, s, l] = toHsl(hex);
	return toHex(h, s, Math.max(0, Math.min(1, l + amount)));
}

const SURFACES = {
	light: {
		surface: '#f5f5f5',
		'surface-strong': '#ffffff',
		'surface-weak': '#e5e5e5',
		'surface-foreground': '#171717',
		'surface-foreground-weak': '#525252',
		'surface-foreground-positive': '#15803d',
		'surface-foreground-negative': '#b91c1c',
		'surface-foreground-caution': '#854d0e',
	},
	dark: {
		surface: '#262626',
		'surface-strong': '#171717',
		'surface-weak': '#404040',
		'surface-foreground': '#fafafa',
		'surface-foreground-weak': '#a3a3a3',
		'surface-foreground-positive': '#4ade80',
		'surface-foreground-negative': '#f87171',
		'surface-foreground-caution': '#facc15',
	},
};

/** A careful hand-rolled theme: brand as is, black or white text, HSL hover, fixed grays and status colors. */
export function handRolledTheme(
	hex: string,
	mode: 'light' | 'dark',
): Record<string, string> {
	const onBrand =
		contrastRatio(hex, '#000000') > contrastRatio(hex, '#ffffff')
			? '#000000'
			: '#ffffff';
	return {
		...SURFACES[mode],
		accent: hex,
		'accent-strong': shift(hex, -0.1),
		'accent-weak': shift(hex, 0.1),
		'accent-foreground': onBrand,
		'accent-foreground-weak': onBrand,
		'surface-foreground-accent': hex,
		positive: '#15803d',
		'positive-foreground': '#ffffff',
		negative: '#b91c1c',
		'negative-foreground': '#ffffff',
		caution: '#fbbf24',
		'caution-foreground': '#171717',
	};
}
