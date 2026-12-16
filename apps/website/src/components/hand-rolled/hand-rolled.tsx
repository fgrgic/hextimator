import { useHextimatorTheme } from 'hextimator/react';
import type { CSSProperties } from 'react';
import { contrastRatio } from '../../utils';
import { cn } from '../../utils/cn';
import { CompareSlider } from '../compare-slider';
import { Dashboard } from '../every-eye/dashboard';
import { stopColorCycler } from '../hero/color-cycler-signal';
import { handRolledTheme } from './theme';

const HARD_COLORS = {
	light: ['ffff00', 'ffffff', '00ffff', '00ff00'],
	dark: ['000000', '3b2314', '1e3a1e', '4a0e1e'],
};

function AccentTextContrast({ theme }: { theme: Record<string, string> }) {
	const ratio = contrastRatio(
		theme['surface-foreground-accent'],
		theme.surface,
	);
	const passes = ratio >= 4.5;
	return (
		<div className="mt-1 text-xs">
			Accent text{' '}
			<span
				className={cn(
					'font-semibold tabular-nums',
					passes
						? 'text-surface-foreground-positive'
						: 'text-surface-foreground-negative',
				)}
				title="Normal text needs at least 4.5:1 contrast for WCAG AA"
			>
				{(Math.floor(ratio * 10) / 10).toFixed(1)}:1 {passes ? 'Pass' : 'Fail'}
			</span>
		</div>
	);
}

export function HandRolled() {
	const { setColor, palette, mode } = useHextimatorTheme();
	const theme = palette[mode] as Record<string, string>;
	const brand = theme['brand-exact'].toLowerCase();
	const handRolled = handRolledTheme(brand, mode);
	const vars = Object.fromEntries(
		Object.entries(handRolled).map(([k, v]) => [`--${k}`, v]),
	) as CSSProperties;

	return (
		<div className="flex flex-col gap-4">
			<div className="flex justify-between gap-4 text-sm">
				<div>
					<strong className="font-extrabold">Hand-rolled</strong>
					<AccentTextContrast theme={handRolled} />
				</div>
				<div className="text-right">
					<strong className="font-extrabold">With hextimator</strong>
					<AccentTextContrast theme={theme} />
				</div>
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
			<div className="flex flex-wrap items-center justify-end gap-2 text-sm font-light mr-3">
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
		</div>
	);
}
