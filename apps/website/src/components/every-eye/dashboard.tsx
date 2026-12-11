const BARS = [
	[60, 25, 15],
	[70, 20, 10],
	[55, 30, 15],
	[75, 15, 10],
	[65, 20, 15],
	[80, 15, 5],
	[50, 30, 20],
	[70, 20, 10],
	[85, 10, 5],
	[60, 25, 15],
	[75, 20, 5],
	[90, 5, 5],
];

const INVOICES = [
	{ id: 'INV-1042', amount: '€2,400', status: 'Paid', tone: 'positive' },
	{ id: 'INV-1043', amount: '€860', status: 'Due', tone: 'caution' },
	{ id: 'INV-1044', amount: '€1,120', status: 'Failed', tone: 'negative' },
] as const;

const PILL = {
	positive: 'bg-positive text-positive-foreground',
	caution: 'bg-caution text-caution-foreground',
	negative: 'bg-negative text-negative-foreground',
};

export function Dashboard() {
	return (
		<div className="flex flex-col bg-surface text-surface-foreground select-none">
			<div className="flex items-center justify-between gap-4 bg-accent px-4 py-3 text-accent-foreground">
				<span className="font-extrabold">Your tenant</span>
				<div className="hidden gap-4 text-sm sm:flex">
					<span>Overview</span>
					<span className="text-accent-foreground-weak">Invoices</span>
					<span className="text-accent-foreground-weak">Settings</span>
				</div>
				<span className="size-7 rounded-full bg-accent-strong" />
			</div>

			<div className="grid gap-3 p-3 md:grid-cols-[1fr_18rem] md:p-4">
				<div className="flex flex-col gap-3">
					<div className="grid grid-cols-3 gap-2 md:gap-3">
						{[
							{
								label: 'Collected',
								value: '€48.2k',
								delta: '+12%',
								tone: 'text-surface-foreground-positive',
							},
							{
								label: 'Pending',
								value: '€6.1k',
								delta: '3 overdue',
								tone: 'text-surface-foreground-caution',
							},
							{
								label: 'Failed',
								value: '€1.3k',
								delta: '-4%',
								tone: 'text-surface-foreground-negative',
							},
						].map((s) => (
							<div
								key={s.label}
								className="flex flex-col rounded-lg bg-surface-strong p-2 md:p-3"
							>
								<span className="text-xs text-surface-foreground-weak">
									{s.label}
								</span>
								<span className="text-lg leading-tight font-extrabold md:text-2xl">
									{s.value}
								</span>
								<span className={`text-xs ${s.tone}`}>{s.delta}</span>
							</div>
						))}
					</div>

					<div className="flex flex-col gap-3 rounded-lg bg-surface-strong p-3">
						<div className="flex items-center justify-between text-xs">
							<span className="font-extrabold">Payments</span>
							<span className="flex gap-3 text-surface-foreground-weak">
								<span className="flex items-center gap-1">
									<span className="size-2 rounded-full bg-positive" /> Paid
								</span>
								<span className="flex items-center gap-1">
									<span className="size-2 rounded-full bg-caution" /> Due
								</span>
								<span className="flex items-center gap-1">
									<span className="size-2 rounded-full bg-negative" /> Failed
								</span>
							</span>
						</div>
						<div className="flex h-28 items-end gap-1.5 md:h-36 md:gap-2">
							{BARS.map(([paid, due, failed], i) => (
								<div
									// biome-ignore lint/suspicious/noArrayIndexKey: static chart data
									key={i}
									className="flex flex-1 flex-col overflow-hidden rounded-sm"
									style={{ height: `${55 + ((i * 37) % 45)}%` }}
								>
									<span className="bg-negative" style={{ flex: failed }} />
									<span className="bg-caution" style={{ flex: due }} />
									<span className="bg-positive" style={{ flex: paid }} />
								</div>
							))}
						</div>
					</div>
				</div>

				<div className="flex flex-col gap-2 rounded-lg bg-surface-strong p-3">
					<span className="text-xs font-extrabold">Recent invoices</span>
					{INVOICES.map((inv) => (
						<div
							key={inv.id}
							className="flex items-center justify-between gap-2 rounded-md bg-surface px-2 py-2 text-sm"
						>
							<span className="font-mono text-xs">{inv.id}</span>
							<span className="ml-auto">{inv.amount}</span>
							<span
								className={`rounded-sm px-1.5 py-0.5 text-xs ${PILL[inv.tone]}`}
							>
								{inv.status}
							</span>
						</div>
					))}
					<span className="mt-auto rounded-md bg-accent px-3 py-2 text-center text-sm text-accent-foreground">
						Send reminders
					</span>
				</div>
			</div>
		</div>
	);
}
