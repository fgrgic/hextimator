export default {
	themes: ['github-dark'],
	styleOverrides: { borderRadius: '0.5rem' },
	plugins: [
		{
			name: 'Docs snippet headers',
			hooks: {
				postprocessAnalyzedCode: ({ codeBlock }) => {
					const titles = {
						bash: 'Shell',
						css: 'CSS',
						html: 'HTML',
						js: 'JavaScript',
						json: 'JSON',
						ts: 'TypeScript',
						tsx: 'TSX',
						typescript: 'TypeScript',
					};
					codeBlock.props.title ||= titles[codeBlock.language] ?? 'Code';
				},
				postprocessRenderedBlock: ({ renderData }) => {
					const header = renderData.blockAst.children.find(
						(node) => node.type === 'element' && node.tagName === 'figcaption',
					);
					if (!header) return;

					header.children.unshift({
						type: 'element',
						tagName: 'span',
						properties: { className: ['snippet-lights'], ariaHidden: 'true' },
						children: ['red', 'amber', 'green'].map((color) => ({
							type: 'element',
							tagName: 'span',
							properties: { className: [`snippet-light-${color}`] },
							children: [],
						})),
					});
				},
			},
		},
	],
};
