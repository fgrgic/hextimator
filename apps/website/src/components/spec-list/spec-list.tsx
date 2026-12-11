const SPECS = [
	{
		title: 'Runtime first',
		body: 'Generate a theme on demand from any tenant’s brand color.',
	},
	{
		title: 'Output formats',
		body: 'Export CSS variables, Tailwind, SCSS, JSON, or plain objects.',
	},
	{
		title: 'React integration',
		body: 'Scope each tenant’s theme and handle light and dark mode.',
	},
	{
		title: 'CLI and coding agents',
		body: 'Generate themes from the terminal, with llms.txt for agent setup.',
	},
];

export function SpecList() {
	return (
		<ul className="grid gap-x-10 sm:grid-cols-2">
			{SPECS.map(({ title, body }) => (
				<li
					key={title}
					className="flex flex-col gap-1 border-t border-surface-weak py-5"
				>
					<h3 className="text-xl font-extrabold">{title}</h3>
					<p className="text-sm font-light text-surface-foreground-weak">
						{body}
					</p>
				</li>
			))}
		</ul>
	);
}
