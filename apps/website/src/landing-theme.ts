import {
	baseTheme,
	type HextimateStyleOptions,
	type ThemeDefinition,
} from 'hextimator';

export const DEFAULT_COLOR = 'DA4F1B';
export const NOT_FOUND_COLOR = '404';

export const landingStyle = {
	maxChroma: 0.18,
	surfaceMaxChroma: 0.03,
	surfaceHueShift: 180,
} satisfies HextimateStyleOptions;

export const landingDarkMode = { type: 'media-or-class' } as const;

export const landingTheme = {
	...baseTheme,
	roles: { ...baseTheme.roles, secondary: { from: 'accent', hue: 120 } },
} satisfies ThemeDefinition;
