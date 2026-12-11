import { baseTheme, hextimate } from 'hextimator';
import { type CSSProperties, useMemo, useState } from 'react';
import { HexColorField, useHexColor } from './HexColorField';
import './theme-flow.css';

const companies = [
	{ name: 'Acme', color: '#7C3AED' },
	{ name: 'Globex', color: '#16845B' },
	{ name: 'Initech', color: '#C2410C' },
];

const defaultRules = {
	surfaceHueShift: 0,
	surfaceMaxChroma: 0.035,
	baseLightness: 0.55,
	minContrastRatio: 'AAA' as 'AA' | 'AAA',
};

function randomStep(steps: number) {
	return Math.floor(Math.random() * (steps + 1));
}

const previewTokens = [
	'surface',
	'surface-weak',
	'surface-foreground',
	'surface-foreground-accent',
	'accent',
	'accent-foreground',
	'positive',
	'positive-foreground',
	'caution',
	'caution-foreground',
	'negative',
	'negative-foreground',
];

export default function ThemeFlow() {
	const colorField = useHexColor(companies[0].color);
	const { color, updateColor } = colorField;
	const [rules, setRules] = useState(defaultRules);
	const { surfaceHueShift, surfaceMaxChroma, baseLightness, minContrastRatio } =
		rules;

	const previewStyle = useMemo(() => {
		const { light, dark } = hextimate(color, {
			...baseTheme,
			style: rules,
		}).format({ as: 'object', colors: 'hex' });
		return Object.fromEntries(
			previewTokens.map((token) => [
				`--preview-${token}`,
				`light-dark(${light[token]}, ${dark[token]})`,
			]),
		) as CSSProperties;
	}, [color, rules]);

	function randomizeRules() {
		setRules({
			surfaceHueShift: randomStep(360) - 180,
			surfaceMaxChroma: (randomStep(24) * 5) / 1000,
			baseLightness: (40 + randomStep(35)) / 100,
			minContrastRatio: randomStep(1) === 0 ? 'AA' : 'AAA',
		});
	}

	return (
		<div className="theme-flow not-content">
			<div className="theme-flow-controls">
				<fieldset>
					<legend>Company color</legend>
					<HexColorField {...colorField} />
					<div className="theme-flow-companies">
						{companies.map((company) => (
							<button
								key={company.name}
								type="button"
								aria-pressed={color === company.color}
								onClick={() => updateColor(company.color)}
							>
								<span
									aria-hidden="true"
									style={{ backgroundColor: company.color }}
								/>
								{company.name}
							</button>
						))}
					</div>
				</fieldset>
				<span className="theme-flow-next" aria-hidden="true">
					↓
				</span>
				<fieldset className="theme-flow-rules">
					<legend>Theme rules</legend>
					<label>
						<span>
							Surface hue shift <output>{surfaceHueShift}°</output>
						</span>
						<input
							type="range"
							min={-180}
							max={180}
							value={surfaceHueShift}
							onChange={(event) =>
								setRules({
									...rules,
									surfaceHueShift: event.currentTarget.valueAsNumber,
								})
							}
						/>
					</label>
					<label>
						<span>
							Surface chroma <output>{surfaceMaxChroma.toFixed(3)}</output>
						</span>
						<input
							type="range"
							min={0}
							max={0.12}
							step={0.005}
							value={surfaceMaxChroma}
							onChange={(event) =>
								setRules({
									...rules,
									surfaceMaxChroma: event.currentTarget.valueAsNumber,
								})
							}
						/>
					</label>
					<label>
						<span>
							Accent lightness <output>{baseLightness.toFixed(2)}</output>
						</span>
						<input
							type="range"
							min={0.4}
							max={0.75}
							step={0.01}
							value={baseLightness}
							onChange={(event) =>
								setRules({
									...rules,
									baseLightness: event.currentTarget.valueAsNumber,
								})
							}
						/>
					</label>
					<label className="theme-flow-contrast">
						Text contrast
						<select
							value={minContrastRatio}
							onChange={(event) =>
								setRules({
									...rules,
									minContrastRatio:
										event.currentTarget.value === 'AA' ? 'AA' : 'AAA',
								})
							}
						>
							<option value="AA">AA</option>
							<option value="AAA">AAA</option>
						</select>
					</label>
					<div className="theme-flow-rule-actions">
						<button type="button" onClick={randomizeRules}>
							Randomize
						</button>
						<button type="button" onClick={() => setRules(defaultRules)}>
							Reset to defaults
						</button>
					</div>
				</fieldset>
			</div>

			<span className="theme-flow-next" aria-hidden="true">
				↓
			</span>
			<h3 className="theme-flow-result">Generated palette</h3>
			<div className="theme-flow-previews" style={previewStyle}>
				<section aria-label="Billing preview">
					<span className="theme-flow-preview-label">Billing</span>
					<strong>Invoice #1042</strong>
					<div className="theme-flow-detail">
						<strong>$240.00</strong>
						<span className="theme-flow-badge theme-flow-positive">Paid</span>
					</div>
					<div className="theme-flow-detail">
						<span>Next invoice</span>
						<span>Jun 1</span>
					</div>
					<span className="theme-flow-action">View invoice</span>
				</section>
				<section aria-label="Dashboard preview">
					<span className="theme-flow-preview-label">Dashboard</span>
					<strong>Active seats</strong>
					<span className="theme-flow-metric">
						72 <small>/ 100</small>
					</span>
					<meter aria-label="Used seats" min={0} max={100} value={72}>
						72%
					</meter>
					<span className="theme-flow-badge theme-flow-caution">
						Near seat limit
					</span>
				</section>
				<section aria-label="Settings preview">
					<span className="theme-flow-preview-label">Settings</span>
					<strong>Weekly summary</strong>
					<span className="theme-flow-setting">
						Email delivery <span className="theme-flow-switch">On</span>
					</span>
					<span className="theme-flow-badge theme-flow-negative">
						Webhook disconnected
					</span>
					<span className="theme-flow-link">Manage notifications</span>
				</section>
			</div>
		</div>
	);
}
