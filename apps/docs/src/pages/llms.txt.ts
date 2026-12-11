import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ site }) => {
	const docs = await getCollection('docs');
	const links = docs
		.sort((a, b) =>
			a.id === 'index' ? -1 : b.id === 'index' ? 1 : a.id.localeCompare(b.id),
		)
		.map(
			({ id, data }) =>
				`- [${data.title}](${new URL(id === 'index' ? '/' : `/${id}/`, site)})`,
		);

	return new Response(
		`# hextimator\n\n> Define theme rules once and generate light and dark palettes for each partner color.\n\n## Documentation\n\n${links.join('\n')}\n`,
		{
			headers: { 'Content-Type': 'text/plain; charset=utf-8' },
		},
	);
};
