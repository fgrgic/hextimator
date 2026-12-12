import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { HextimatorStyle } from 'hextimator/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { type Connect, defineConfig, type Plugin } from 'vite';
import { vitePrerenderPlugin } from 'vite-prerender-plugin';
import {
	DEFAULT_COLOR,
	landingDarkMode,
	landingStyle,
	NOT_FOUND_COLOR,
} from './src/landing-theme';

const notFoundPage = new URL('./404.html', import.meta.url);

function serveNotFound(
	loadPage: () => Promise<string>,
): Connect.NextHandleFunction {
	return async (request, response, next) => {
		const path = request.url?.split('?')[0];
		const accept = request.headers.accept;
		const destination = request.headers['sec-fetch-dest'];

		if (
			(request.method !== 'GET' && request.method !== 'HEAD') ||
			path === '/index.html' ||
			path === '/404.html' ||
			(accept && !accept.includes('text/html') && !accept.includes('*/*')) ||
			(destination && destination !== 'document' && destination !== 'iframe')
		) {
			return next();
		}

		try {
			const html = await loadPage();
			response.statusCode = 404;
			response.setHeader('Content-Type', 'text/html; charset=utf-8');
			response.end(request.method === 'HEAD' ? undefined : html);
		} catch (error) {
			next(error);
		}
	};
}

function localNotFound(): Plugin {
	return {
		name: 'landing-local-not-found',
		configureServer(server) {
			return () =>
				server.middlewares.use(
					serveNotFound(async () =>
						server.transformIndexHtml(
							'/404.html',
							await readFile(notFoundPage, 'utf8'),
						),
					),
				);
		},
		configurePreviewServer(server) {
			const page = resolve(
				server.config.root,
				server.config.build.outDir,
				'404.html',
			);
			return () =>
				server.middlewares.use(serveNotFound(() => readFile(page, 'utf8')));
		},
	};
}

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
	appType: 'mpa',
	plugins: [
		localNotFound(),
		{
			name: 'landing-first-paint-theme',
			transformIndexHtml: {
				order: 'post',
				handler(html, { path }) {
					if (path !== '/index.html' && path !== '/404.html') return html;
					const palette = renderToStaticMarkup(
						createElement(HextimatorStyle, {
							color: path === '/404.html' ? NOT_FOUND_COLOR : DEFAULT_COLOR,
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
		// Use Vite's page routing and the local 404 handler in preview.
		vitePrerenderPlugin({
			renderTarget: '#root',
			prerenderScript: fileURLToPath(
				new URL('./src/prerender.tsx', import.meta.url),
			),
		}).filter((plugin) => plugin.name !== 'serve-prerendered-html'),
		forceExitAfterPrerender(),
	],
	build: {
		rollupOptions: {
			input: {
				home: fileURLToPath(new URL('./index.html', import.meta.url)),
				notFound: fileURLToPath(new URL('./404.html', import.meta.url)),
			},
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
