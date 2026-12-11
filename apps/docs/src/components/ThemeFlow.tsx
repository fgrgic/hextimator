import { baseTheme, hextimate } from 'hextimator';
import { type CSSProperties, useId, useMemo, useState } from 'react';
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
	const headingId = useId();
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
			<h3 id={`${headingId}-color`} className="theme-flow-heading">
				Company color
			</h3>
			<fieldset aria-labelledby={`${headingId}-color`}>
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
			<span className="theme-flow-next" aria-hidden="true" />
			<h3 id={`${headingId}-rules`} className="theme-flow-heading">
				Theme rules
			</h3>
			<fieldset
				className="theme-flow-rules"
				aria-labelledby={`${headingId}-rules`}
			>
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
			<span className="theme-flow-next" aria-hidden="true" />
			<h3 className="theme-flow-heading">Dashboard preview</h3>
			<div className="theme-flow-dashboard" style={previewStyle}>
				<div className="theme-flow-sidebar" aria-hidden="true">
					<span className="theme-flow-mark" />
					<span />
					<span />
					<span />
				</div>
				<div className="theme-flow-dashboard-main">
					<header className="theme-flow-dashboard-header">
						<strong>Overview</strong>
						<span className="theme-flow-dashboard-period">Last 7 days</span>
					</header>
					<div className="theme-flow-dashboard-panels">
						<div className="theme-flow-panel">
							<strong>Usage</strong>
							<div className="theme-flow-chart" aria-hidden="true">
								{[32, 54, 43, 69, 58, 76, 91].map((height) => (
									<span key={height} style={{ height: `${height}%` }} />
								))}
							</div>
						</div>
						<div className="theme-flow-panel">
							<strong>Activity</strong>
							<ul className="theme-flow-activity">
								<li>
									<span className="theme-flow-skeleton" aria-hidden="true" />
									<span className="theme-flow-status theme-flow-positive">
										Complete
									</span>
								</li>
								<li>
									<span className="theme-flow-skeleton" aria-hidden="true" />
									<span className="theme-flow-status theme-flow-caution">
										Pending
									</span>
								</li>
								<li>
									<span className="theme-flow-skeleton" aria-hidden="true" />
									<span className="theme-flow-status theme-flow-negative">
										Failed
									</span>
								</li>
							</ul>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
