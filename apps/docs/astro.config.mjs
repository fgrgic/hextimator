import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

export default defineConfig({
	site: 'https://docs.hextimator.com',
	integrations: [
		starlight({
			title: 'hextimator',
			head: [
				{
					tag: 'meta',
					attrs: {
						property: 'og:image',
						content: 'https://docs.hextimator.com/og-image.png',
					},
				},
				{
					tag: 'meta',
					attrs: {
						name: 'twitter:image',
						content: 'https://docs.hextimator.com/og-image.png',
					},
				},
				{
					tag: 'link',
					attrs: {
						rel: 'icon',
						href: '/favicon-96x96.png',
						type: 'image/png',
						sizes: '96x96',
					},
				},
			],
			customCss: [
				'./src/playground.css',
				'./src/snippets.css',
				'../reduced-motion.css',
			],
			components: {
				Head: './src/components/Head.astro',
				SiteTitle: './src/components/SiteTitle.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			sidebar: [
				{ label: 'What is hextimator?', link: '/' },
				{
					label: 'Guides',
					items: [
						'create-a-theme',
						'theme-guide',
						'examples',
						'color-vision-deficiency',
					],
				},
				{
					label: 'Integrations',
					items: ['quick-start', 'tailwind', 'react', 'cli'],
				},
				{
					label: 'Reference',
					items: [
						'themes',
						'presets',
						'react-reference',
						'contrast-and-stability',
					],
				},
				{ slug: 'migration' },
			],
		}),
		react(),
		mdx(),
	],
});
