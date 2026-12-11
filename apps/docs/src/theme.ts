import { hextimate } from 'hextimator';
import { DEFAULT_COLOR, landingStyle } from '../../website/src/landing-theme';

export const themeStorageKey = 'hextimator-docs-color';
export const defaultColor = `#${DEFAULT_COLOR.toLowerCase()}`;
const docsStyle = { ...landingStyle, surfaceMaxChroma: 0.01 };

const starlightTokens = {
	bg: 'surface',
	'bg-nav': 'surface-weak',
	'bg-sidebar': 'surface-weak',
	text: 'surface-foreground',
	'text-weak': 'surface-foreground-weak',
	'text-invert': 'surface',
	'text-accent': 'surface-foreground-accent',
	'accent-low': 'surface-weak',
	accent: 'surface-foreground-accent',
	'accent-high': 'surface-foreground-accent',
} as const;

export const themeStyleKey = JSON.stringify([docsStyle, starlightTokens]);

export function docsThemeCss(color: string) {
	const palettes = hextimate(color)
		.style(docsStyle)
		.format({ as: 'object', colors: 'hex' });

	return (['light', 'dark'] as const)
		.map((mode) => {
			const declarations = Object.entries(starlightTokens)
				.map(([name, token]) => `--sl-color-${name}: ${palettes[mode][token]};`)
				.join('\n');

			return `:root[data-theme="${mode}"] {\n${declarations}\n}`;
		})
		.join('\n');
}
