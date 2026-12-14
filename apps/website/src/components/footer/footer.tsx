import { useHextimatorTheme } from 'hextimator/react';
import { ArrowUpRight } from 'iconoir-react/regular';
import { generateRandomColor } from '../../utils';
import { Button } from '../button';
import { stopColorCycler } from '../hero/color-cycler-signal';
import { HextimatorLogo } from '../hextimator-logo';

const navigation = [
	{ label: 'Features', href: '#features' },
	{ label: 'Playground', href: '#playground' },
	{
		label: 'Docs',
		href: 'https://docs.hextimator.com',
		external: true,
	},
];

const resources = [
	{
		label: 'Playground',
		href: 'https://playground.hextimator.com',
		external: true,
	},
	{
		label: 'GitHub',
		href: 'https://github.com/fgrgic/hextimator',
		external: true,
	},
	{
		label: 'npm',
		href: 'https://www.npmjs.com/package/hextimator',
		external: true,
	},
	{
		label: 'MIT License',
		href: 'https://github.com/fgrgic/hextimator/blob/main/LICENSE.md',
		external: true,
	},
	{
		label: 'Built by @fgrgic',
		href: 'https://frangrgic.com/',
		external: true,
	},
	{
		label: 'Picomono typeface',
		href: 'https://github.com/picocherry/picotype#picomono-typeface',
		external: true,
	},
];

const support = [
	{
		label: 'Report an Issue',
		href: 'https://github.com/fgrgic/hextimator/issues',
		external: true,
	},
	{
		label: 'Contact',
		href: 'mailto:support@hextimator.com',
		external: true,
	},
];

function FooterColumn({
	title,
	links,
}: {
	title: string;
	links: {
		label: string;
		href: string;
		external?: boolean;
	}[];
}) {
	const externalIcon = () => (
		<ArrowUpRight strokeWidth={1} width="0.875rem" height="0.875rem" />
	);
	return (
		<div className="flex flex-col gap-3">
			<h4 className="text-sm px-2 font-semibold text-surface-foreground">
				{title}
			</h4>
			<ul className="flex flex-col gap-1">
				{links.map((link) => (
					<li key={link.label}>
						<Button
							variant="navigation"
							href={link.href}
							className="justify-start text-sm font-light transition-colors"
							icon={link.external ? externalIcon : undefined}
							target={link.external ? '_blank' : undefined}
							rel={link.external ? 'noopener noreferrer' : undefined}
						>
							{link.label}
						</Button>
					</li>
				))}
			</ul>
		</div>
	);
}

function RandomColorWordmark() {
	const { color, setColor } = useHextimatorTheme();

	return (
		<button
			type="button"
			onClick={() => {
				stopColorCycler();
				setColor(generateRandomColor(color));
			}}
			aria-label="Theme this page with a random color"
			className="block w-full cursor-pointer px-4 pb-4 text-surface-foreground-accent transition-transform active:scale-[0.99]"
		>
			<HextimatorLogo aria-hidden style={{ width: '100%', height: 'auto' }} />
		</button>
	);
}

export function Footer() {
	return (
		<footer className="border-t border-surface-weak text-surface-foreground">
			<div className="mx-auto max-w-7xl px-6 py-12">
				<div className="grid grid-cols-2 gap-8 md:grid-cols-4">
					<div className="col-span-2 md:col-span-1">
						<HextimatorLogo scale={0.6} />
						<p className="mt-3 text-sm font-light text-surface-foreground">
							Runtime theming for multi-tenant apps.
						</p>
					</div>

					<FooterColumn title="Navigation" links={navigation} />
					<FooterColumn title="Resources" links={resources} />
					<FooterColumn title="Support" links={support} />
				</div>

				<div className="mt-10 font-light border-t border-surface-weak pt-6 text-center text-xs text-surface-foreground">
					&copy; {new Date().getFullYear()} hextimator
				</div>
			</div>
			<RandomColorWordmark />
		</footer>
	);
}
