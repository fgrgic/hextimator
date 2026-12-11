import type { ThemeDefinition } from 'hextimator';

export const paymentTheme = {
	roles: {
		background: { generate: 'surface' },
		primary: { generate: 'accent' },
		success: { generate: 'positive' },
		danger: { generate: 'negative' },
		warning: { generate: 'caution' },
	},
	tokens: [
		{
			name: 'text-secondary',
			value: { from: 'background.foreground', lightness: 0.25 },
		},
		{
			name: 'text-placeholder',
			value: { from: 'background.foreground', lightness: 0.4 },
		},
		{ name: 'icon', value: { from: 'background.foreground', lightness: 0.15 } },
	],
	variantNames: { foreground: 'text' },
} satisfies ThemeDefinition;
