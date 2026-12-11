import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

export default defineConfig({
	site: 'https://docs.hextimator.com',
	integrations: [
		starlight({
			title: 'hextimator',
			customCss: ['./src/playground.css'],
			components: {
				Head: './src/components/Head.astro',
				SiteTitle: './src/components/SiteTitle.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			sidebar: [
				{
					label: 'Getting started',
					items: ['quick-start', 'tailwind', 'react', 'cli'],
				},
				{
					label: 'Guides',
					items: [
						'theme-guide',
						'presets',
						'color-vision-deficiency',
						'examples',
					],
				},
				{ label: 'Reference', items: ['themes'] },
				{ slug: 'migration' },
			],
		}),
		react(),
		mdx(),
	],
});
