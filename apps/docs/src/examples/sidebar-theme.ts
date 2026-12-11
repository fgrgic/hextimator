import type { ThemeDefinition } from 'hextimator';

export const sidebarTheme = {
	roles: {
		'column-bg': { generate: 'surface' },
		'active-item': { generate: 'accent' },
		'active-presence': { generate: 'positive' },
		'mention-badge': { generate: 'negative' },
	},
	variantNames: {
		strong: 'menu-bg',
		weak: 'hover-item',
		foreground: 'text-color',
	},
} satisfies ThemeDefinition;
