import { cn } from '../../utils/cn';

export function MiniApp({
	name,
	hex,
	className,
}: {
	name: string;
	hex: string;
	className?: string;
}) {
	return (
		<div
			className={cn(
				'flex flex-col overflow-hidden rounded-xl border border-surface-weak bg-surface text-left text-surface-foreground',
				className,
			)}
		>
			<div className="flex items-center justify-between gap-2 bg-accent px-3 py-2.5 text-accent-foreground">
				<span className="truncate text-sm font-extrabold">{name}</span>
				<span className="font-mono text-[0.6rem] text-accent-foreground-weak uppercase">
					#{hex}
				</span>
			</div>
			<div className="flex flex-col gap-3 p-3">
				<div className="flex flex-col">
					<span className="text-[0.65rem] text-surface-foreground-weak">
						Balance
					</span>
					<span className="text-xl leading-tight font-extrabold">€12,480</span>
				</div>
				<div className="flex flex-wrap gap-1 font-mono text-[0.6rem]">
					<span className="rounded-sm bg-positive px-1.5 py-0.5 text-positive-foreground">
						+4.2%
					</span>
					<span className="rounded-sm bg-caution px-1.5 py-0.5 text-caution-foreground">
						2 due
					</span>
					<span className="rounded-sm bg-negative px-1.5 py-0.5 text-negative-foreground">
						1 failed
					</span>
				</div>
				<div className="flex items-center justify-between gap-2 rounded-lg bg-surface-strong p-2 text-[0.65rem]">
					<span className="text-surface-foreground-accent">View invoices</span>
					<span className="rounded-md bg-accent px-2 py-1 text-accent-foreground">
						Pay now
					</span>
				</div>
			</div>
		</div>
	);
}
