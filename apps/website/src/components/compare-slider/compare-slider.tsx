import { type ReactNode, useCallback, useRef } from 'react';

export function CompareSlider({
	before,
	after,
	label,
}: {
	before: ReactNode;
	after: ReactNode;
	label: string;
}) {
	const afterRef = useRef<HTMLDivElement>(null);
	const dividerRef = useRef<HTMLDivElement>(null);

	// Writes straight to the DOM so dragging doesn't re-render both sides.
	const setPosition = useCallback((percent: number) => {
		const p = Math.max(0, Math.min(100, percent));
		if (afterRef.current)
			afterRef.current.style.clipPath = `inset(0 0 0 ${p}%)`;
		if (dividerRef.current) dividerRef.current.style.left = `${p}%`;
	}, []);

	return (
		<div className="relative overflow-hidden rounded-2xl border border-surface-weak">
			{before}
			<div
				ref={afterRef}
				className="absolute inset-0"
				style={{ clipPath: 'inset(0 0 0 50%)' }}
			>
				{after}
			</div>
			<input
				type="range"
				min={0}
				max={100}
				defaultValue={50}
				aria-label={label}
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
	);
}
