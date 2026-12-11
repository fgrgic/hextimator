import type { CVDType } from 'hextimator';
import { HextimatorScope, useHextimatorTheme } from 'hextimator/react';
import { useCallback, useRef, useState } from 'react';
import { landingDarkMode } from '../../landing-theme';
import { cn } from '../../utils/cn';
import { Dashboard } from './dashboard';

const VISIONS: { type: CVDType; label: string }[] = [
	{ type: 'protanopia', label: 'Protanopia' },
	{ type: 'deuteranopia', label: 'Deuteranopia' },
	{ type: 'tritanopia', label: 'Tritanopia' },
];

export function EveryEye() {
	const { color } = useHextimatorTheme();
	const [type, setType] = useState<CVDType>('deuteranopia');
	const afterRef = useRef<HTMLDivElement>(null);
	const dividerRef = useRef<HTMLDivElement>(null);

	// Writes straight to the DOM so dragging doesn't re-render both dashboards.
	const setPosition = useCallback((percent: number) => {
		const p = Math.max(0, Math.min(100, percent));
		if (afterRef.current)
			afterRef.current.style.clipPath = `inset(0 0 0 ${p}%)`;
		if (dividerRef.current) dividerRef.current.style.left = `${p}%`;
	}, []);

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

			<div className="relative -mt-2 overflow-hidden rounded-2xl border border-surface-weak">
				<HextimatorScope
					key={`before-${type}`}
					defaultColor={color}
					darkMode={landingDarkMode}
					configure={(b) => b.simulate(type)}
				>
					<Dashboard />
				</HextimatorScope>
				<div
					ref={afterRef}
					className="absolute inset-0"
					style={{ clipPath: 'inset(0 0 0 50%)' }}
				>
					<HextimatorScope
						key={`after-${type}`}
						defaultColor={color}
						darkMode={landingDarkMode}
						configure={(b) => {
							b.adaptFor(type);
							b.simulate(type);
						}}
					>
						<Dashboard />
					</HextimatorScope>
				</div>
				<input
					type="range"
					min={0}
					max={100}
					defaultValue={50}
					aria-label="Color vision comparison divider"
					onChange={(e) => setPosition(e.currentTarget.valueAsNumber)}
					className="peer absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
				/>
				<div
					ref={dividerRef}
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-surface-foreground peer-focus-visible:[&>span]:ring-3 peer-focus-visible:[&>span]:ring-surface-foreground peer-focus-visible:[&>span]:ring-offset-2 peer-focus-visible:[&>span]:ring-offset-surface"
					style={{ left: '50%' }}
				>
					<span className="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-surface-foreground font-mono text-xs text-surface">
						&lt;&gt;
					</span>
				</div>
			</div>
		</div>
	);
}
