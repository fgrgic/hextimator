import { cn } from '../../utils/cn';

// Monthly revenue as [this year, last year], in percent of the chart height.
const PAYMENTS = [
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

const MOBILE_MONTHS = 6;

const REVENUE = [
	[48, 40],
	[55, 44],
	[52, 50],
	[63, 52],
	[60, 58],
	[72, 61],
	[70, 64],
	[78, 66],
	[84, 70],
	[80, 75],
	[90, 78],
	[96, 82],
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

export function Dashboard({
	chart = 'revenue',
}: {
	chart?: 'revenue' | 'payments';
}) {
	return (
		<div className="flex flex-col bg-surface text-surface-foreground select-none">
			<div className="flex items-center justify-between gap-4 bg-accent px-4 py-3 text-accent-foreground">
				<span className="font-extrabold">Your tenant</span>
				<span className="size-7 rounded-full bg-accent-strong" />
			</div>

			<div className="flex gap-5 border-b border-surface-weak px-4 text-sm">
				<span className="-mb-px border-b-2 border-surface-foreground-accent py-2 font-extrabold text-surface-foreground-accent">
					Overview
				</span>
				<span className="py-2 text-surface-foreground-weak">Invoices</span>
				<span className="py-2 text-surface-foreground-weak">Customers</span>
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

					{chart === 'revenue' ? <RevenueChart /> : <PaymentsChart />}
				</div>

				<div className="flex flex-col gap-2 rounded-lg bg-surface-strong p-3">
					<div className="flex items-center justify-between text-xs">
						<span className="font-extrabold">Recent invoices</span>
						<span className="text-surface-foreground-accent">View all</span>
					</div>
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

function Legend({ items }: { items: [string, string][] }) {
	return (
		<span className="flex gap-3 text-surface-foreground-weak">
			{items.map(([label, dot]) => (
				<span key={label} className="flex items-center gap-1">
					<span className={`size-2 rounded-full ${dot}`} /> {label}
				</span>
			))}
		</span>
	);
}

function RevenueChart() {
	return (
		<div className="flex flex-col gap-3 rounded-lg bg-surface-strong p-3">
			<div className="flex items-center justify-between text-xs">
				<span className="font-extrabold">Revenue</span>
				<Legend
					items={[
						['This year', 'bg-accent'],
						['Last year', 'bg-surface-weak'],
					]}
				/>
			</div>
			<div className="flex h-28 items-end gap-1.5 md:h-36 md:gap-2">
				{REVENUE.map(([current, previous], i) => (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: static chart data
						key={i}
						className={cn(
							'flex h-full flex-1 items-end gap-0.5',
							i < REVENUE.length - MOBILE_MONTHS && 'max-sm:hidden',
						)}
					>
						<span
							className="flex-1 rounded-t-sm bg-accent"
							style={{ height: `${current}%` }}
						/>
						<span
							className="flex-1 rounded-t-sm bg-surface-weak"
							style={{ height: `${previous}%` }}
						/>
					</div>
				))}
			</div>
		</div>
	);
}

function PaymentsChart() {
	return (
		<div className="flex flex-col gap-3 rounded-lg bg-surface-strong p-3">
			<div className="flex items-center justify-between text-xs">
				<span className="font-extrabold">Payments</span>
				<Legend
					items={[
						['Paid', 'bg-surface-foreground-positive'],
						['Due', 'bg-surface-foreground-caution'],
						['Failed', 'bg-surface-foreground-negative'],
					]}
				/>
			</div>
			<div className="flex h-28 items-end gap-1.5 md:h-36 md:gap-2">
				{PAYMENTS.map(([paid, due, failed], i) => (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: static chart data
						key={i}
						className="flex flex-1 flex-col overflow-hidden rounded-sm"
						style={{ height: `${55 + ((i * 37) % 45)}%` }}
					>
						<span
							className="bg-surface-foreground-negative"
							style={{ flex: failed }}
						/>
						<span
							className="bg-surface-foreground-caution"
							style={{ flex: due }}
						/>
						<span
							className="bg-surface-foreground-positive"
							style={{ flex: paid }}
						/>
					</div>
				))}
			</div>
		</div>
	);
}
