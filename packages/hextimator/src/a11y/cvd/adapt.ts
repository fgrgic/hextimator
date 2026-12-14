import { convert } from '../../convert';
import { serializeColor } from '../../format/serializeColor';
import type { HextimatePalette } from '../../generate/types';
import {
	CONTRAST_MARGIN,
	calculateContrast,
	computeSoftestForeground,
	resolveContrastRatio,
} from '../../generate/utils';
import { parse } from '../../parse';
import type { Color, OKLab, OKLCH } from '../../types';
import { type CVDType, simulateCVD } from './matrices';
import { simulateColor } from './simulate';

const STATUS_ROLES = ['positive', 'caution', 'negative'];

/** Minimum OKLab distance between status fills as seen with the deficiency, at full severity. */
const STATUS_SEPARATION = 0.1;

// Redistribute simulation error into channels the person can still perceive
const ERROR_REDISTRIBUTION: Record<
	string,
	readonly (readonly [number, number, number])[]
> = {
	protanopia: [
		[0, 0, 0],
		[0.7, 1, 0],
		[0.7, 0, 1],
	],
	deuteranopia: [
		[1, 0, 0],
		[0.7, 0, 0],
		[0, 0.7, 1],
	],
	tritanopia: [
		[1, 0, 0.7],
		[0, 1, 0.7],
		[0, 0, 0],
	],
};

export function daltonize(
	rgb: readonly [number, number, number],
	type: CVDType,
	severity: number,
): [number, number, number] {
	const s = Math.max(0, Math.min(1, severity));
	if (s === 0) return [rgb[0], rgb[1], rgb[2]];

	if (type === 'achromatopsia') {
		// No color channels to redistribute into; boost luminance contrast instead
		const y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
		const target = y > 0.5 ? 1 : 0;
		return [
			rgb[0] + s * 0.3 * (target - rgb[0]),
			rgb[1] + s * 0.3 * (target - rgb[1]),
			rgb[2] + s * 0.3 * (target - rgb[2]),
		];
	}

	const simulated = simulateCVD(rgb, type, 1);

	const err: [number, number, number] = [
		rgb[0] - simulated[0],
		rgb[1] - simulated[1],
		rgb[2] - simulated[2],
	];

	const redist = ERROR_REDISTRIBUTION[type];
	const correction: [number, number, number] = [
		redist[0][0] * err[0] + redist[0][1] * err[1] + redist[0][2] * err[2],
		redist[1][0] * err[0] + redist[1][1] * err[1] + redist[1][2] * err[2],
		redist[2][0] * err[0] + redist[2][1] * err[1] + redist[2][2] * err[2],
	];

	return [
		Math.max(0, Math.min(1, rgb[0] + s * correction[0])),
		Math.max(0, Math.min(1, rgb[1] + s * correction[1])),
		Math.max(0, Math.min(1, rgb[2] + s * correction[2])),
	];
}

/**
 * Daltonize a color for a specific type of color vision deficiency (CVD).
 *
 * Daltonization attempts to preserve the appearance of the color by redistributing the error from the CVD simulation into the channels that the person can still perceive.
 *
 * Note that daltonization is not a perfect solution and may not work well for all colors or all types of CVD.
 * It is intended as a tool for improving accessibility,
 * but should be used with caution and tested with real users whenever possible.
 *
 *
 * @param color The color to daltonize.
 * @param type The type of color vision deficiency to daltonize for (e.g. "protanopia", "deuteranopia", "tritanopia", "achromatopsia").
 * @param severity The severity of the color vision deficiency to daltonize for, on a scale from 0 (no deficiency) to 1 (complete deficiency). Default is 1.
 * @returns The daltonized color in OKLCH color space.
 */
export function daltonizeColor(
	color: Color,
	type: CVDType,
	severity = 1,
): OKLCH {
	const linear = convert(color, 'linear-rgb');
	const corrected = daltonize([linear.r, linear.g, linear.b], type, severity);

	return convert(
		{
			space: 'linear-rgb' as const,
			r: corrected[0],
			g: corrected[1],
			b: corrected[2],
			alpha: linear.alpha,
		},
		'oklch',
	);
}

/**
 *
 * Daltonize a palette for a specific type of color vision deficiency (CVD).
 *
 * This applies the daltonization process to each fill color in the palette, attempting to preserve the appearance
 * of the colors for someone with the specified type and severity of CVD.
 * Foregrounds keep their original colors, and `foreground-weak` is derived again from the adapted fill.
 * Achromatopsia skips daltonization because no hue remains to carry the difference.
 *
 * It then shifts each role's fills by one lightness step, which keeps the steps between variants.
 * The shift keeps every fill at the contrast target against its foregrounds, or at its original contrast if that was lower,
 * and moves the positive, caution and negative fills apart when they would look alike with the CVD.
 *
 * Note that daltonization is not a perfect solution and may not work well for all colors or all types of CVD.
 * It is intended as a tool for improving accessibility, but should be used with caution and tested with real users whenever possible.
 *
 * @param palette The palette to daltonize, in the same format as the output of `hextimate()`.
 * @param type The type of color vision deficiency to daltonize for (e.g. "protanopia", "deuteranopia", "tritanopia", "achromatopsia").
 * @param severity The severity of the color vision deficiency to daltonize for, on a scale from 0 (no deficiency) to 1 (complete deficiency). Default is 1.
 * @returns The daltonized palette, in the same format as the input, but with each color daltonized for the specified type and severity of CVD.
 */
export function adaptPalette(
	palette: HextimatePalette,
	type: CVDType,
	severity = 1,
	contrastTarget = resolveContrastRatio(undefined) + CONTRAST_MARGIN,
	foregroundVariants: ReadonlySet<string> = new Set(),
): HextimatePalette {
	const s = Math.max(0, Math.min(1, severity));
	const daltonized: Record<string, Record<string, OKLCH>> = {};

	for (const role of Object.keys(palette)) {
		const scale = palette[role];
		const newScale: Record<string, OKLCH> = {};

		for (const variant of Object.keys(scale)) {
			const color = parse(scale[variant]);
			// Foregrounds keep their contrast targets; without hue, only lightness separation helps
			newScale[variant] =
				!isFill(variant, foregroundVariants) || type === 'achromatopsia'
					? convert(color, 'oklch')
					: daltonizeColor(color, type, s);
		}

		daltonized[role] = newScale;
	}

	if (s === 0) return daltonized as HextimatePalette;

	const windows: Record<string, [number, number]> = {};
	for (const role of Object.keys(daltonized)) {
		windows[role] = shiftWindow(
			palette[role],
			daltonized[role],
			contrastTarget,
			foregroundVariants,
		);
	}

	const shifts = separateStatusFills(daltonized, windows, type, s);

	const result: HextimatePalette = {};
	for (const role of Object.keys(daltonized)) {
		const [lo, hi] = windows[role];
		const shift = shifts[role] ?? Math.max(lo, Math.min(hi, 0));
		const scale = shiftFills(daltonized[role], shift, foregroundVariants);
		if (scale.DEFAULT && scale.foreground && scale['foreground-weak']) {
			scale['foreground-weak'] = computeSoftestForeground(
				scale.foreground,
				scale.DEFAULT,
				contrastTarget,
			);
		}
		result[role] = scale as HextimatePalette[string];
	}

	return result;
}

function isFill(
	variant: string,
	foregroundVariants: ReadonlySet<string>,
): boolean {
	return !variant.startsWith('foreground') && !foregroundVariants.has(variant);
}

function shiftFills(
	scale: Record<string, OKLCH>,
	shift: number,
	foregroundVariants: ReadonlySet<string>,
): Record<string, OKLCH> {
	const shifted: Record<string, OKLCH> = {};
	for (const [variant, color] of Object.entries(scale)) {
		shifted[variant] = isFill(variant, foregroundVariants)
			? { ...color, l: Math.max(0, Math.min(1, color.l + shift)) }
			: color;
	}
	return shifted;
}

/**
 * Range of lightness shifts for a role's fills that keeps them in range and
 * keeps every fill/foreground pair at the contrast target, or at its original contrast if lower.
 */
function shiftWindow(
	original: HextimatePalette[string],
	adapted: Record<string, OKLCH>,
	contrastTarget: number,
	foregroundVariants: ReadonlySet<string>,
): [number, number] {
	const fills = Object.keys(adapted).filter((v) =>
		isFill(v, foregroundVariants),
	);
	const fillLightness = fills.map((v) => adapted[v].l);
	let lo = -Math.min(...fillLightness);
	let hi = 1 - Math.max(...fillLightness);

	const pairs: [string, string, number][] = [];
	for (const fg of Object.keys(adapted).filter(
		(v) => !isFill(v, foregroundVariants),
	)) {
		// foreground-weak is derived from the final DEFAULT afterwards
		if (fg === 'foreground-weak') continue;
		const backgrounds =
			fg === 'foreground' ? fills : fills.filter((v) => v === 'DEFAULT');
		for (const bg of backgrounds) {
			const floor = Math.min(
				contrastTarget,
				calculateContrast(parse(original[bg]), parse(original[fg])),
			);
			pairs.push([bg, fg, floor]);
		}
	}

	const reference = adapted.DEFAULT ?? adapted[fills[0]];
	if (pairs.length === 0 || !reference || !adapted.foreground) return [lo, hi];

	const meetsContrast = (shift: number): boolean => {
		const scale = shiftFills(adapted, shift, foregroundVariants);
		return pairs.every(
			([bg, fg, floor]) => calculateContrast(scale[bg], scale[fg]) >= floor,
		);
	};

	// Moving fills away from the foreground raises contrast
	const away = reference.l >= adapted.foreground.l ? 1 : -1;
	const far = away === 1 ? hi : lo;
	const near = away === 1 ? lo : hi;

	// No shift reaches the floor, so take the highest contrast available
	if (!meetsContrast(far)) return [far, far];

	let bad = meetsContrast(0) ? near : 0;
	let good = meetsContrast(0) ? 0 : far;
	if (meetsContrast(bad)) good = bad;
	else {
		for (let i = 0; i < 20; i++) {
			const mid = (bad + good) / 2;
			if (meetsContrast(mid)) good = mid;
			else bad = mid;
		}
	}

	if (away === 1) lo = good;
	else hi = good;
	return [lo, hi];
}

/**
 * Picks lightness shifts for the status fills so each pair stays at least
 * `STATUS_SEPARATION` apart in OKLab as simulated for the deficiency.
 */
function separateStatusFills(
	palette: Record<string, Record<string, OKLCH>>,
	windows: Record<string, [number, number]>,
	type: CVDType,
	severity: number,
): Record<string, number> {
	const simulated = (role: string, shift: number): OKLab => {
		const base = palette[role].DEFAULT;
		const l = Math.max(0, Math.min(1, base.l + shift));
		return convert(simulateColor({ ...base, l }, type, severity), 'oklab');
	};

	const roles = STATUS_ROLES.filter((role) => palette[role]?.DEFAULT)
		.map((role) => {
			const [lo, hi] = windows[role];
			return { role, lab: simulated(role, Math.max(lo, Math.min(hi, 0))) };
		})
		.sort((a, b) => a.lab.l - b.lab.l);
	if (roles.length < 2) return {};

	let separation = STATUS_SEPARATION * severity;
	const gap = (i: number, j: number): number => {
		const a = roles[i].lab;
		const b = roles[j].lab;
		const chromaDistance = Math.hypot(a.a - b.a, a.b - b.b);
		return Math.sqrt(Math.max(0, separation ** 2 - chromaDistance ** 2));
	};
	const lo = roles.map(({ role }) => simulated(role, windows[role][0]).l);
	const hi = roles.map(({ role }) => simulated(role, windows[role][1]).l);
	const n = roles.length;

	const pushUp = (t: number[], floor: (i: number) => number): number[] => {
		const out = [...t];
		for (let i = 0; i < n; i++) {
			out[i] = Math.max(out[i], floor(i));
			for (let j = 0; j < i; j++) out[i] = Math.max(out[i], out[j] + gap(j, i));
		}
		return out;
	};
	const pushDown = (t: number[], ceiling: (i: number) => number): number[] => {
		const out = [...t];
		for (let i = n - 1; i >= 0; i--) {
			out[i] = Math.min(out[i], ceiling(i));
			for (let j = n - 1; j > i; j--)
				out[i] = Math.min(out[i], out[j] - gap(i, j));
		}
		return out;
	};

	// Shrink the separation until the fills fit their contrast windows
	const fits = (): boolean =>
		pushUp(lo, () => -Infinity).every((t, i) => t <= hi[i] + 1e-9);
	if (!fits()) {
		let tooWide = separation;
		let narrow = 0;
		for (let i = 0; i < 20; i++) {
			separation = (tooWide + narrow) / 2;
			if (fits()) narrow = separation;
			else tooWide = separation;
		}
		separation = narrow;
	}

	const current = roles.map(({ lab }) => lab.l);
	const up = pushUp(current, () => -Infinity);
	const down = pushDown(current, () => Infinity);
	const centered = current.map((_, i) => (up[i] + down[i]) / 2);
	const targets = pushDown(
		pushUp(centered, (i) => lo[i]),
		(i) => hi[i],
	);

	const shifts: Record<string, number> = {};
	roles.forEach(({ role }, i) => {
		let [a, b] = windows[role];
		for (let k = 0; k < 20; k++) {
			const mid = (a + b) / 2;
			if (simulated(role, mid).l < targets[i]) a = mid;
			else b = mid;
		}
		shifts[role] = (a + b) / 2;
	});
	// Back off a darkening shift only when hex rounding hides the strong variant.
	const hex = (color: OKLCH, shift: number) =>
		serializeColor({ ...color, l: color.l + shift });
	for (const { role } of roles) {
		const { DEFAULT, strong } = palette[role];
		const shift = shifts[role];
		if (
			!strong ||
			strong.l >= DEFAULT.l ||
			hex(DEFAULT, shift) !== hex(strong, shift)
		)
			continue;

		const limit = Math.min(0, windows[role][1]);
		for (let next = shift; next < limit; ) {
			next = Math.min(next + 0.001, limit);
			const fill = hex(DEFAULT, next);
			if (fill === hex(strong, next)) continue;
			if (
				roles.some(
					({ role: other }) =>
						other !== role &&
						hex(palette[other].DEFAULT, shifts[other]) === fill,
				)
			)
				continue;
			shifts[role] = next;
			break;
		}
	}
	return shifts;
}
