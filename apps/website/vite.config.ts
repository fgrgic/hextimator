import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { HextimatorStyle } from 'hextimator/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defineConfig, type Plugin } from 'vite';
import { vitePrerenderPlugin } from 'vite-prerender-plugin';
import { DEFAULT_COLOR, landingDarkMode, landingStyle } from './src/landing-theme';

function forceExitAfterPrerender(): Plugin {
	return {
		name: 'force-exit-after-prerender',
		apply: 'build',
		closeBundle() {
			setTimeout(() => process.exit(0), 500);
		},
	};
}

// https://vite.dev/config/
export default defineConfig({
	plugins: [
		{
			name: 'landing-first-paint-theme',
			transformIndexHtml: {
				order: 'post',
				handler(html) {
					const palette = renderToStaticMarkup(
						createElement(HextimatorStyle, {
							color: DEFAULT_COLOR,
							darkMode: landingDarkMode,
							style: landingStyle,
						}),
					);
					return html.replace('</head>', `${palette}\n  </head>`);
				},
			},
		},
		react(),
		tailwindcss(),
		vitePrerenderPlugin({
			renderTarget: '#root',
			prerenderScript: fileURLToPath(
				new URL('./src/prerender.tsx', import.meta.url),
			),
		}),
		forceExitAfterPrerender(),
	],
	build: {
		rollupOptions: {
			output: {
				manualChunks: {
					editor: [
						'codemirror',
						'@codemirror/view',
						'@codemirror/state',
						'@codemirror/lang-javascript',
						'@codemirror/theme-one-dark',
					],
				},
			},
		},
	},
	resolve: {
		dedupe: ['react', 'react-dom'],
	},
});
