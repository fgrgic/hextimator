import type { HextimateStyleOptions } from 'hextimator';
import { useHextimatorTheme } from 'hextimator/react';
import { RefreshDouble, Shuffle } from 'iconoir-react';
import { useState } from 'react';
import { landingStyle } from '../../landing-theme';
import { stopColorCycler } from '../hero/color-cycler-signal';
import { RangeSlider } from '../slider';

const round = (v: number, step: number) => Math.round(v / step) * step;
const fix = (v: number) => Math.round(v * 1000) / 1000;

export function RuleControls() {
	const { style, setStyle } = useHextimatorTheme();

	// Sliders preview their value here and rebuild the tenant themes only on release.
	const [draft, setDraft] = useState<HextimateStyleOptions>({});
	const current = { ...style, ...draft };

	const update = (patch: HextimateStyleOptions) => {
		stopColorCycler();
		setDraft({});
		setStyle({ ...style, ...patch });
	};

	const slide = <K extends keyof HextimateStyleOptions>(
		key: K,
		map: (v: number) => HextimateStyleOptions[K] = (v) =>
			fix(v) as HextimateStyleOptions[K],
	) => ({
		onChange: (v: number) => setDraft((d) => ({ ...d, [key]: map(v) })),
		onCommit: (v: number) => update({ [key]: map(v) }),
	});

	const contrast = Number(current.minContrastRatio ?? 7);

	return (
		<div className="flex flex-col gap-5 rounded-2xl bg-surface-strong p-5">
			<div className="flex flex-col gap-1">
				<h3>Your design rules</h3>
				<p className="text-sm font-light">
					One set, applied to every customer.
				</p>
			</div>

			<RangeSlider
				label="Min contrast"
				value={contrast}
				min={3}
				max={14}
				step={0.5}
				unit=":1"
				valueClassName={
					contrast >= 7
						? 'bg-positive text-positive-foreground'
						: contrast >= 4.5
							? 'bg-caution text-caution-foreground'
							: 'bg-negative text-negative-foreground'
				}
				{...slide('minContrastRatio')}
			/>

			<RangeSlider
				label="Brand chroma"
				value={current.maxChroma ?? landingStyle.maxChroma}
				min={0}
				max={0.37}
				step={0.01}
				{...slide('maxChroma')}
			/>

			<RangeSlider
				label="Background hue"
				value={current.surfaceHueShift ?? landingStyle.surfaceHueShift}
				min={0}
				max={360}
				step={10}
				unit="°"
				{...slide('surfaceHueShift')}
			/>

			<RangeSlider
				label="Background tint"
				value={current.surfaceMaxChroma ?? landingStyle.surfaceMaxChroma}
				min={0}
				max={0.1}
				step={0.005}
				{...slide('surfaceMaxChroma')}
			/>

			<div className="flex gap-2">
				<button
					type="button"
					onClick={() =>
						update({
							minContrastRatio: round(4.5 + Math.random() * 7, 0.5),
							maxChroma: fix(round(0.05 + Math.random() * 0.3, 0.01)),
							surfaceHueShift: round(Math.random() * 360, 10),
							surfaceMaxChroma: fix(round(Math.random() * 0.1, 0.005)),
						})
					}
					className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm leading-none text-accent-foreground hover:bg-accent-weak"
				>
					<Shuffle width="1rem" height="1rem" />
					Randomize
				</button>
				<button
					type="button"
					onClick={() => {
						stopColorCycler();
						setDraft({});
						setStyle(landingStyle);
					}}
					aria-label="Reset rules"
					className="flex cursor-pointer items-center justify-center rounded-full border border-surface-weak px-3 hover:bg-surface-weak"
				>
					<RefreshDouble width="1rem" height="1rem" />
				</button>
			</div>
		</div>
	);
}
