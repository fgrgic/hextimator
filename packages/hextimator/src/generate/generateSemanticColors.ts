import { convert } from '../convert';
import { parse } from '../parse';
import type { Color } from '../types';
import { resolveMergedThemeAdjustments } from './mergeThemeAdjustments';
import type { GenerateOptions, ThemeType } from './types';
import { expandColorToScale } from './utils';

const POSITIVE_RANGE: [number, number] = [140, 180]; // green range in hue values
const NEGATIVE_RANGE: [number, number] = [5, 30]; // red range in hue values
const CAUTION_RANGE: [number, number] = [45, 70]; // yellow/amber range in hue values

const ranges = {
	positive: POSITIVE_RANGE,
	negative: NEGATIVE_RANGE,
	caution: CAUTION_RANGE,
};

export function generateSemanticColor(
	kind: keyof typeof ranges,
	color: Color,
	themeType: ThemeType,
	options: GenerateOptions,
) {
	const adjustments = resolveMergedThemeAdjustments(themeType, options);
	const base =
		adjustments.semanticColors?.[kind] ??
		_determineBaseColorFromRange(
			color,
			adjustments.semanticColorRanges?.[kind] ?? ranges[kind],
			kind === 'positive',
			adjustments.minChroma ?? 0.06,
		);
	return expandColorToScale(parse(base), themeType, options);
}

function _determineBaseColorFromRange(
	color: Color,
	range: [number, number],
	includeInputAsCandidate: boolean,
	minChroma: number,
): Color {
	const complementaryColor = _getComplementaryColor(color);
	const splitComplementaryColors =
		_getSplitComplementaryColors(complementaryColor);

	const targetColors = [
		...(includeInputAsCandidate ? [color] : []),
		complementaryColor,
		...splitComplementaryColors,
	];

	const base = convert(color, 'oklch');
	const c = Math.max(base.c, minChroma);

	for (const targetColor of targetColors) {
		const h = convert(targetColor, 'oklch').h;

		// When range[0] > range[1] the arc crosses 0°/360° (e.g. [350, 10]).
		// The arc formula handles all cases uniformly, including both bounds > 180°.
		const arc = (range[1] - range[0] + 360) % 360;
		const dist = (h - range[0] + 360) % 360;
		const inRange = dist <= arc;

		if (inRange) {
			return { ...base, l: 0.5, c, h };
		}
	}

	const candidate1: Color = { ...base, l: 0.5, c, h: range[0] };
	const candidate2: Color = { ...base, l: 0.5, c, h: range[1] };

	const dist1 = Math.min(
		...targetColors.map((t) => _hueDistance(range[0], convert(t, 'oklch').h)),
	);
	const dist2 = Math.min(
		...targetColors.map((t) => _hueDistance(range[1], convert(t, 'oklch').h)),
	);

	return dist1 < dist2 ? candidate1 : candidate2;
}

function _hueDistance(a: number, b: number): number {
	const diff = Math.abs(a - b);
	return Math.min(diff, 360 - diff);
}

function _getComplementaryColor(color: Color): Color {
	const colorOKLCH = convert(color, 'oklch');

	return convert({ ...colorOKLCH, h: (colorOKLCH.h + 180) % 360 }, 'srgb');
}

function _getSplitComplementaryColors(color: Color): [Color, Color] {
	const colorOKLCH = convert(color, 'oklch');

	return [
		convert({ ...colorOKLCH, h: (colorOKLCH.h + 150) % 360 }, 'srgb'),
		convert({ ...colorOKLCH, h: (colorOKLCH.h + 210) % 360 }, 'srgb'),
	];
}
