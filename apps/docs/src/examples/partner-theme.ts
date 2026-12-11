import { baseTheme, type ThemeDefinition } from 'hextimator';

export const partnerTheme = {
	...baseTheme,
	style: {
		surfaceColor: '#808080',
		minContrastRatio: 'AA',
	},
} satisfies ThemeDefinition;
