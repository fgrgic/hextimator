import { useHextimatorTheme } from 'hextimator/react';
import type { CSSProperties } from 'react';
import { cn } from '../../utils/cn';
import { CompareSlider } from '../compare-slider';
import { Dashboard } from '../every-eye/dashboard';
import { stopColorCycler } from '../hero/color-cycler-signal';
import { handRolledTheme } from './theme';

const HARD_COLORS = {
	light: ['ffff00', 'ffffff', '00ffff', '00ff00'],
	dark: ['000000', '1a1a2e', '4b0082', '8b0000'],
};

export function HandRolled() {
	const { setColor, palette, mode } = useHextimatorTheme();
	const brand = (palette[mode] as Record<string, string>)[
		'brand-exact'
	].toLowerCase();
	const handRolled = handRolledTheme(brand, mode);
	const vars = Object.fromEntries(
		Object.entries(handRolled).map(([k, v]) => [`--${k}`, v]),
	) as CSSProperties;

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center gap-2 text-sm font-light">
				Try a hard one:
				{HARD_COLORS[mode].map((hex) => (
					<button
						type="button"
						key={hex}
						onClick={() => {
							stopColorCycler();
							setColor(hex);
						}}
						aria-label={`Try #${hex}`}
						aria-pressed={brand === `#${hex}`}
						className={cn(
							'size-7 cursor-pointer rounded-full border border-surface-weak transition-transform hover:-translate-y-0.5',
							brand === `#${hex}` &&
								'ring-2 ring-surface-foreground ring-offset-2 ring-offset-surface',
						)}
						style={{ backgroundColor: `#${hex}` }}
					/>
				))}
			</div>

			<div className="flex justify-between gap-4 text-sm">
				<span className="font-extrabold">Hand-rolled</span>
				<span className="text-right font-extrabold">With hextimator</span>
			</div>

			<CompareSlider
				label="Hand-rolled and hextimator comparison divider"
				before={
					<div style={vars}>
						<Dashboard />
					</div>
				}
				after={<Dashboard />}
			/>

			<p className="text-sm font-light">
				Hand-rolled uses the brand color as is, black or white text by contrast,
				and HSL lightness ±10% for hover.
			</p>
		</div>
	);
}
