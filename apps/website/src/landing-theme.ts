import type { HextimateStyleOptions } from 'hextimator';

export const DEFAULT_COLOR = 'DA4F1B';
export const NOT_FOUND_COLOR = '404';

export const landingStyle = {
	maxChroma: 0.18,
	surfaceMaxChroma: 0.03,
	surfaceHueShift: 180,
} satisfies HextimateStyleOptions;

export const landingDarkMode = { type: 'media-or-class' } as const;
