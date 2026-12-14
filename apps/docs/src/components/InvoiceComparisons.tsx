import {
	baseTheme,
	type CVDType,
	type FlatTokenMap,
	hextimate,
	themes,
} from 'hextimator';
import { useState } from 'react';
import { HexColorField, useHexColor } from './HexColorField';
import './invoice-comparisons.css';

const format = { as: 'object', colors: 'hex' } as const;
const statuses = [
	{ role: 'positive', label: 'Paid', count: 60 },
	{ role: 'caution', label: 'Due', count: 25 },
	{ role: 'negative', label: 'Failed', count: 15 },
];

function Invoices({
	title,
	palette,
}: {
	title: string;
	palette: { light: FlatTokenMap; dark: FlatTokenMap };
}) {
	const color = (key: string) =>
		`light-dark(${palette.light[key]}, ${palette.dark[key]})`;
	return (
		<div
			className="invoice-sample"
			style={{
				background: color('surface'),
				color: color('surface-foreground'),
			}}
		>
			<strong>{title}</strong>
			<div className="invoice-bar" aria-hidden="true">
				{statuses.map(({ role, count }) => (
					<span key={role} style={{ flex: count, background: color(role) }} />
				))}
			</div>
			{statuses.map(({ role, label, count }) => (
				<div className="invoice-row" key={role}>
					<span
						style={{
							background: color(role),
							color: color(`${role}-foreground`),
						}}
					>
						{label}
					</span>
					{count}
				</div>
			))}
			<span
				className="invoice-action"
				style={{
					background: color('accent'),
					color: color('accent-foreground'),
				}}
			>
				View invoices
			</span>
		</div>
	);
}

export function PresetComparison() {
	const field = useHexColor('#6366F1');
	return (
		<div className="invoice-comparison not-content">
			<HexColorField {...field} />
			<div className="invoice-grid">
				{(['baseTheme', 'muted', 'vibrant', 'tinted', 'bold'] as const).map(
					(name) => (
						<Invoices
							key={name}
							title={name}
							palette={hextimate(
								field.color,
								name === 'baseTheme' ? baseTheme : themes[name],
							).format(format)}
						/>
					),
				)}
			</div>
		</div>
	);
}

export function VisionComparison() {
	const [type, setType] = useState<CVDType>('deuteranopia');
	const [severity, setSeverity] = useState(1);
	const original = hextimate('#3a86ff');
	const simulated = original.fork().simulate(type, severity);
	const adapted = original
		.fork()
		.adaptFor(type, severity)
		.simulate(type, severity);
	return (
		<div className="invoice-comparison not-content">
			<div className="vision-controls">
				<label>
					Simulation
					<select
						value={type}
						onChange={(event) => setType(event.currentTarget.value as CVDType)}
					>
						<option value="deuteranopia">Deuteranopia</option>
						<option value="protanopia">Protanopia</option>
						<option value="tritanopia">Tritanopia</option>
						<option value="achromatopsia">Achromatopsia</option>
					</select>
				</label>
				<label>
					Severity {severity.toFixed(2)}
					<input
						type="range"
						min="0"
						max="1"
						step="0.05"
						value={severity}
						onChange={(event) => setSeverity(event.currentTarget.valueAsNumber)}
					/>
				</label>
			</div>
			<div className="invoice-grid">
				<Invoices title="Original palette" palette={original.format(format)} />
				<Invoices
					title="Their view before adaptation"
					palette={simulated.format(format)}
				/>
				<Invoices
					title="Their view after adaptation"
					palette={adapted.format(format)}
				/>
			</div>
		</div>
	);
}
