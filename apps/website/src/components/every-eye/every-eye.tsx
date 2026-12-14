import type { CVDType } from 'hextimator';
import { HextimatorScope, useHextimatorTheme } from 'hextimator/react';
import { useState } from 'react';
import { landingDarkMode } from '../../landing-theme';
import { cn } from '../../utils/cn';
import { CompareSlider } from '../compare-slider';
import { Dashboard } from './dashboard';

const VISIONS: { type: CVDType; label: string }[] = [
	{ type: 'protanopia', label: 'Protanopia' },
	{ type: 'deuteranopia', label: 'Deuteranopia' },
	{ type: 'tritanopia', label: 'Tritanopia' },
];

export function EveryEye() {
	const { color } = useHextimatorTheme();
	const [type, setType] = useState<CVDType>('deuteranopia');

	return (
		<div className="flex flex-col gap-4">
			<div className="grid grid-cols-3 gap-1 rounded-full border border-surface-weak p-1 sm:flex sm:self-start">
				{VISIONS.map((v) => (
					<button
						type="button"
						key={v.type}
						onClick={() => setType(v.type)}
						aria-pressed={type === v.type}
						className={cn(
							'cursor-pointer rounded-full px-1 py-1.5 text-[0.7rem] leading-none sm:px-4 sm:text-sm',
							type === v.type && 'bg-surface-foreground text-surface',
						)}
					>
						{v.label}
					</button>
				))}
			</div>

			<div className="flex justify-between text-sm font-extrabold">
				<span>As they see it</span>
				<span>With adaptFor()</span>
			</div>

			<div className="-mt-2">
				<CompareSlider
					label="Color vision comparison divider"
					before={
						<HextimatorScope
							key={`before-${type}`}
							defaultColor={color}
							darkMode={landingDarkMode}
							configure={(b) => b.simulate(type)}
						>
							<Dashboard chart="payments" />
						</HextimatorScope>
					}
					after={
						<HextimatorScope
							key={`after-${type}`}
							defaultColor={color}
							darkMode={landingDarkMode}
							configure={(b) => {
								b.adaptFor(type);
								b.simulate(type);
							}}
						>
							<Dashboard chart="payments" />
						</HextimatorScope>
					}
				/>
			</div>
		</div>
	);
}
