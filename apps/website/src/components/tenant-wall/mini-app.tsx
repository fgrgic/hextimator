import { cn } from '../../utils/cn';

const PROJECTS = [
	{
		name: 'Website',
		status: 'On track',
		tone: 'bg-positive text-positive-foreground',
	},
	{
		name: 'Q3 report',
		status: 'At risk',
		tone: 'bg-caution text-caution-foreground',
	},
	{
		name: 'Import',
		status: 'Blocked',
		tone: 'bg-negative text-negative-foreground',
	},
];

const LIGHTS = [
	{
		on: 'bg-surface-foreground-negative',
		hover: 'group-hover:bg-surface-foreground-negative',
	},
	{
		on: 'bg-surface-foreground-caution',
		hover: 'group-hover:bg-surface-foreground-caution',
	},
	{
		on: 'bg-surface-foreground-positive',
		hover: 'group-hover:bg-surface-foreground-positive',
	},
];

export function MiniApp({
	name,
	hex,
	selected,
	className,
}: {
	name: string;
	hex: string;
	selected?: boolean;
	className?: string;
}) {
	const host = `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}.yourapp.com`;

	return (
		<div
			className={cn(
				'flex flex-col overflow-hidden rounded-xl border border-surface-weak bg-surface text-left text-surface-foreground',
				className,
			)}
		>
			<div className="flex items-center gap-1.5 bg-surface-strong px-2 py-1.5">
				<span className="hidden shrink-0 gap-1 sm:flex">
					{LIGHTS.map((light) => (
						<span
							key={light.on}
							className={cn(
								'size-1.5 rounded-full transition-colors',
								selected ? light.on : ['bg-surface-weak', light.hover],
							)}
						/>
					))}
				</span>
				<span className="min-w-0 flex-1 truncate rounded-sm bg-surface px-1.5 py-0.5 font-mono text-[0.55rem] text-surface-foreground-weak">
					{host}
				</span>
			</div>
			<div className="flex items-center justify-between gap-2 bg-accent px-2.5 py-2 text-accent-foreground sm:px-3">
				<span className="truncate text-xs font-extrabold sm:text-sm">
					{name}
				</span>
				<span
					className="size-4 shrink-0 rounded-full ring-1 ring-accent-foreground-weak sm:size-5"
					style={{ backgroundColor: `#${hex}` }}
				/>
			</div>
			<div className="flex flex-col gap-2 p-2.5 sm:gap-3 sm:p-3">
				<div className="flex flex-col gap-1">
					<span className="flex justify-between text-[0.65rem] text-surface-foreground-weak">
						Sprint
						<span className="text-surface-foreground-secondary">64%</span>
					</span>
					<span className="h-1 overflow-hidden rounded-full bg-surface-weak">
						<span className="block h-full w-[64%] rounded-full bg-surface-foreground-secondary" />
					</span>
				</div>
				<ul className="flex flex-col gap-1.5">
					{PROJECTS.map((p) => (
						<li
							key={p.name}
							className="flex items-center justify-between gap-1 text-[0.65rem]"
						>
							<span className="truncate">{p.name}</span>
							<span
								className={cn(
									'shrink-0 rounded-sm px-1 py-0.5 font-mono text-[0.55rem] sm:px-1.5',
									p.tone,
								)}
							>
								{p.status}
							</span>
						</li>
					))}
				</ul>
				<div className="px-2 py-1 sm:px-2 sm:py-2 -mx-1 sm:-mx-1.5 flex items-center justify-between gap-2 rounded-lg bg-accent text-[0.65rem] text-accent-foreground">
					New
				</div>
			</div>
		</div>
	);
}
