import { convert } from '../convert';
import { parse } from '../parse';
import type { RoleStyle } from '../theme';
import type { Color } from '../types';
import { ACCENT_VS_SURFACE_L_GAP, SURFACE_SCALE } from './consts';
import { resolveMergedThemeAdjustments } from './mergeThemeAdjustments';
import type { ColorScale, GenerateOptions, ThemeType } from './types';
import { expandColorToScale, wrapHue } from './utils';

const BASELINE_MAX_CHROMA = 0.01;

export function generateSurface(
	color: Color,
	themeType: ThemeType,
	options?: GenerateOptions,
	style?: RoleStyle,
): ColorScale {
	const invertSurfaceAndAccent =
		themeType === 'dark' && options?.invertDarkModeSurfaceAccent;

	const themeAdjustments = resolveMergedThemeAdjustments(
		themeType,
		options ?? {},
	);
	const effectiveSurfaceColor = themeAdjustments.surfaceColor;

	const preferredSurfaceColorInput = invertSurfaceAndAccent
		? (color ?? effectiveSurfaceColor)
		: (effectiveSurfaceColor ?? color);

	const role = { ...style, ...style?.[themeType] };
	const surfaceMaxChroma =
		role.maxChroma ?? themeAdjustments.surfaceMaxChroma ?? BASELINE_MAX_CHROMA;

	const preferredSurfaceColor = convert(
		parse(preferredSurfaceColorInput),
		'oklch',
	);

	let surfaceHue = preferredSurfaceColor.h;
	const surfaceChroma = Math.min(preferredSurfaceColor.c, surfaceMaxChroma);

	const surfaceHueShift = themeAdjustments.surfaceHueShift ?? 0;
	if (
		surfaceHueShift !== 0 &&
		!effectiveSurfaceColor &&
		!invertSurfaceAndAccent
	) {
		surfaceHue = wrapHue(convert(color, 'oklch').h + surfaceHueShift);
	}

	const s = themeType === 'light' ? SURFACE_SCALE.light : SURFACE_SCALE.dark;

	const [lo, hi] = role.baseLightnessRange ?? [0, 1];
	const requested = Math.max(lo, Math.min(hi, role.baseLightness ?? s.L));
	const baseline =
		themeType === 'light'
			? Math.max(ACCENT_VS_SURFACE_L_GAP - s.weak, Math.min(1, requested))
			: Math.min(1 - ACCENT_VS_SURFACE_L_GAP - s.weak, Math.max(0, requested));
	const normalizedPreferredSurfaceColor = {
		...preferredSurfaceColor,
		h: surfaceHue,
		c: surfaceChroma,
		l: baseline,
	};

	return expandColorToScale(normalizedPreferredSurfaceColor, themeType, {
		...options,
		[themeType]: {
			...themeAdjustments,
			minChroma: role.minChroma,
			maxChroma: role.maxChroma ?? themeAdjustments.maxChroma,
		},
		baselineLValueLight: baseline,
		baselineLValueDark: baseline,
		strongDeltaLight: SURFACE_SCALE.light.strong,
		strongDeltaDark: SURFACE_SCALE.dark.strong,
		weakDeltaLight: SURFACE_SCALE.light.weak,
		weakDeltaDark: SURFACE_SCALE.dark.weak,
	});
}
