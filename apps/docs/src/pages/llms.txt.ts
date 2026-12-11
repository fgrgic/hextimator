import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ site }) => {
	const docs = await getCollection('docs');
	const links = docs
		.filter(({ id }) => id !== 'index')
		.sort((a, b) => a.id.localeCompare(b.id))
		.map(({ id, data }) => `- [${data.title}](${new URL(`/${id}/`, site)})`);

	return new Response(
		`# hextimator\n\n> Generate light and dark palettes from one brand color.\n\n## Documentation\n\n${links.join('\n')}\n`,
		{
			headers: { 'Content-Type': 'text/plain; charset=utf-8' },
		},
	);
};
