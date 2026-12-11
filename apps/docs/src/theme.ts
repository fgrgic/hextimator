import { hextimate } from 'hextimator';

export const themeStorageKey = 'hextimator-docs-color';
export const defaultColor = '#da4f1b';

const starlightTokens = {
	bg: 'surface',
	'bg-nav': 'surface-weak',
	'bg-sidebar': 'surface-weak',
	text: 'surface-foreground',
	'text-invert': 'surface',
	'text-accent': 'surface-foreground-accent',
	'accent-low': 'surface-weak',
	accent: 'surface-foreground-accent',
	'accent-high': 'surface-foreground-accent',
} as const;

export function docsThemeCss(color: string) {
	const palettes = hextimate(color).format({ as: 'object', colors: 'hex' });

	return (['light', 'dark'] as const)
		.map((mode) => {
			const declarations = Object.entries(starlightTokens)
				.map(([name, token]) => `--sl-color-${name}: ${palettes[mode][token]};`)
				.join('\n');

			return `:root[data-theme="${mode}"] {\n${declarations}\n}`;
		})
		.join('\n');
}
