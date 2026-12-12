import { Slider as SliderPrimitive } from 'radix-ui';
import { useCallback, useRef, useState } from 'react';
import { cn } from '../../../utils/cn';

const PICKER_WIDTH = 350;
const PICKER_HEIGHT = 176;

type HSL = { h: number; s: number; l: number };

function hslToHex({ h, s, l }: HSL): string {
	const a = s * Math.min(l, 1 - l);
	const f = (n: number) => {
		const k = (n + h / 30) % 12;
		const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
		return Math.round(255 * Math.max(0, Math.min(1, color)))
			.toString(16)
			.padStart(2, '0');
	};
	return `${f(0)}${f(8)}${f(4)}`;
}

function hexToHSL(hex: string): HSL | null {
	if (/^[0-9a-f]{3}$/i.test(hex))
		hex = hex.replace(/./g, (digit) => digit + digit);
	if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
	const r = Number.parseInt(hex.slice(0, 2), 16) / 255;
	const g = Number.parseInt(hex.slice(2, 4), 16) / 255;
	const b = Number.parseInt(hex.slice(4, 6), 16) / 255;

	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const d = max - min;
	const l = (max + min) / 2;

	if (d === 0) return { h: 0, s: 0, l };

	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	let h: number;
	if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
	else if (max === g) h = ((b - r) / d + 2) / 6;
	else h = ((r - g) / d + 4) / 6;

	return { h: h * 360, s, l };
}

function drawGradient(ctx: CanvasRenderingContext2D) {
	const imageData = ctx.createImageData(PICKER_WIDTH, PICKER_HEIGHT);
	for (let x = 0; x < PICKER_WIDTH; x++) {
		const h = (x / PICKER_WIDTH) * 360;
		for (let y = 0; y < PICKER_HEIGHT; y++) {
			const hex = hslToHex({ h, s: 1 - y / PICKER_HEIGHT, l: 0.5 });
			const i = (y * PICKER_WIDTH + x) * 4;
			imageData.data[i] = Number.parseInt(hex.slice(0, 2), 16);
			imageData.data[i + 1] = Number.parseInt(hex.slice(2, 4), 16);
			imageData.data[i + 2] = Number.parseInt(hex.slice(4, 6), 16);
			imageData.data[i + 3] = 255;
		}
	}
	ctx.putImageData(imageData, 0, 0);
}

type ColorPickerProps = {
	className?: string;
	canvasClassName?: string;
	color: string;
	initialColor: string;
	onColorSelect: (hex: string) => void;
	onInteract: () => void;
};

export function ColorPicker({
	className,
	canvasClassName,
	color,
	initialColor,
	onColorSelect,
	onInteract,
}: ColorPickerProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [hsl, setHsl] = useState<HSL>(
		() =>
			hexToHSL(color) ??
			hexToHSL(initialColor.replace('#', '')) ?? { h: 0, s: 1, l: 0.5 },
	);

	const [syncedColor, setSyncedColor] = useState(color);
	if (color !== syncedColor) {
		setSyncedColor(color);
		const next = hexToHSL(color);
		if (next) setHsl(next);
	}

	const canvasCallbackRef = useCallback((canvas: HTMLCanvasElement | null) => {
		canvasRef.current = canvas;
		const ctx = canvas?.getContext('2d');
		if (ctx) drawGradient(ctx);
	}, []);

	const select = (next: HSL) => {
		const hex = hslToHex(next);
		setHsl(next);
		setSyncedColor(hex);
		onColorSelect(hex);
	};

	const pickColor = (clientX: number, clientY: number) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
		const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
		select({ h: x * 360, s: 1 - y, l: hsl.l });
	};

	const transition = isDragging ? 'none' : 'all 300ms ease-in-out';
	const pureHue = `#${hslToHex({ h: hsl.h, s: hsl.s, l: 0.5 })}`;

	return (
		<div className={cn('flex flex-col', className)}>
			<div className="relative select-none">
				<div className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:inset-x-0 focus-within:top-0 focus-within:z-10 focus-within:flex focus-within:flex-wrap focus-within:gap-4 focus-within:rounded-md focus-within:bg-surface focus-within:p-3 focus-within:text-sm focus-within:text-surface-foreground">
					<label className="flex items-center gap-2">
						Hue
						<input
							type="range"
							min={0}
							max={360}
							value={Math.round(hsl.h)}
							onFocus={onInteract}
							onChange={(event) =>
								select({ ...hsl, h: event.target.valueAsNumber })
							}
						/>
					</label>
					<label className="flex items-center gap-2">
						Saturation
						<input
							type="range"
							min={0}
							max={100}
							value={Math.round(hsl.s * 100)}
							onFocus={onInteract}
							onChange={(event) =>
								select({ ...hsl, s: event.target.valueAsNumber / 100 })
							}
						/>
					</label>
				</div>
				<canvas
					ref={canvasCallbackRef}
					width={PICKER_WIDTH}
					height={PICKER_HEIGHT}
					className={cn(
						'cursor-crosshair block w-full h-48 touch-none',
						canvasClassName,
					)}
					onPointerDown={(e) => {
						e.preventDefault();
						onInteract();
						setIsDragging(true);
						e.currentTarget.setPointerCapture(e.pointerId);
						pickColor(e.clientX, e.clientY);
					}}
					onPointerMove={(e) => {
						if (isDragging) pickColor(e.clientX, e.clientY);
					}}
					onPointerUp={() => setIsDragging(false)}
				/>
				{/* HSL lightness mixes the l = 0.5 gradient toward black or white. */}
				<div
					className="absolute inset-0 bg-black pointer-events-none"
					style={{ opacity: Math.max(0, 1 - 2 * hsl.l), transition }}
				/>
				<div
					className="absolute inset-0 bg-white pointer-events-none"
					style={{ opacity: Math.max(0, 2 * hsl.l - 1), transition }}
				/>
				<div
					className="absolute size-6 rounded-full border-3 border-white shadow-lg pointer-events-none -translate-x-1/2 -translate-y-1/2"
					style={{
						left: `${(hsl.h / 360) * 100}%`,
						top: `${(1 - hsl.s) * 100}%`,
						backgroundColor: `#${hslToHex(hsl)}`,
						transition,
					}}
				/>
			</div>
			<SliderPrimitive.Root
				aria-label="Lightness"
				min={0}
				max={1}
				step={0.01}
				value={[hsl.l]}
				onPointerDown={() => {
					onInteract();
					setIsDragging(true);
				}}
				onValueCommit={() => setIsDragging(false)}
				onValueChange={([l]) => select({ ...hsl, l })}
				className={cn(
					'relative flex w-full h-3 touch-none items-center select-none cursor-pointer',
					!isDragging &&
						'[&_span:has(>[role=slider])]:transition-[left] [&_span:has(>[role=slider])]:duration-300 [&_span:has(>[role=slider])]:ease-in-out',
				)}
			>
				<SliderPrimitive.Track
					className="relative h-full w-full grow"
					style={{
						background: `linear-gradient(to right, #000, ${pureHue}, #fff)`,
					}}
				/>
				<SliderPrimitive.Thumb
					// Radix focuses the thumb on press; at the hero's bottom edge that would scroll the page.
					ref={(el) => {
						if (!el) return;
						el.focus = (options) =>
							HTMLElement.prototype.focus.call(el, {
								...options,
								preventScroll: true,
							});
					}}
					aria-label="Lightness"
					className="block size-5 rounded-full border-3 border-white shadow-lg focus-visible:outline-hidden focus-visible:ring-3 ring-surface-foreground/30"
					style={{ backgroundColor: `#${hslToHex(hsl)}` }}
				/>
			</SliderPrimitive.Root>
		</div>
	);
}
