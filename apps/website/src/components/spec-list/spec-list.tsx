const SPECS = [
	{
		title: 'Perceptually uniform',
		body: 'Built on OKLCH. Blue, yellow and everything between land with the same balanced contrast.',
	},
	{
		title: 'Runtime first',
		body: 'Your client sends a hex code, your app returns a full theme. On the server, at build time, or in the browser.',
	},
	{
		title: 'Semantic scales',
		body: 'Positive, negative and caution scales come with every palette, tuned to sit next to the brand.',
	},
	{
		title: 'Light and dark',
		body: 'Both modes from one color. Adjust them together or tune each mode on its own.',
	},
	{
		title: 'Any output',
		body: 'CSS variables, Tailwind, SCSS, JSON or plain objects. Hex, RGB, HSL or OKLCH. Rename any token.',
	},
	{
		title: 'Themes and forks',
		body: 'Ship a shadcn theme, build your own, or fork a palette into a muted or high-contrast version.',
	},
	{
		title: 'React ready',
		body: 'A provider, scoped themes and dark mode strategies. Every tenant card on this page is one scope.',
	},
	{
		title: 'AI ready',
		body: 'A CLI that turns one color into a full theme, plus llms.txt so agents use it without docs.',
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
