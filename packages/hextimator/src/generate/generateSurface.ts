import { convert } from '../convert';
import { gamutMapOklch } from '../convert/gamut';
import { parse } from '../parse';
import type { Color, OKLCH, ThemeAdjustments } from '../types';
import { SURFACE_SCALE } from './consts';
import { resolveMergedThemeAdjustments } from './mergeThemeAdjustments';
import { solveContrast } from './surfaceForegrounds';
import type { ColorScale, GenerateOptions, ThemeType } from './types';
import {
	CONTRAST_MARGIN,
	calculateContrast,
	expandColorToScale,
	FOREGROUND_DARK_L_VALUE,
	FOREGROUND_LIGHT_L_VALUE,
	FOREGROUND_MAX_CHROMA,
	resolveContrastRatio,
	wrapHue,
} from './utils';

const BASELINE_MAX_CHROMA = 0.01;

export function generateSurface(
	color: Color,
	themeType: ThemeType,
	options?: GenerateOptions,
): ColorScale {
	const invertSurfaceAndAccent =
		themeType === 'dark' && options?.invertDarkModeSurfaceAccent;

	const themeAdjustments = resolveMergedThemeAdjustments(
		themeType,
		options ?? {},
	);
	const effectiveSurfaceColor = invertSurfaceAndAccent
		? undefined
		: themeAdjustments.surfaceColor;

	if (
		typeof effectiveSurfaceColor === 'object' &&
		'anchor' in effectiveSurfaceColor
	) {
		return anchoredSurface(
			convert(parse(effectiveSurfaceColor.color), 'oklch'),
			effectiveSurfaceColor.anchor,
			themeType,
			themeAdjustments,
		);
	}
	const preferredSurfaceColorInput = effectiveSurfaceColor ?? color;

	const surfaceMaxChroma =
		themeAdjustments.surfaceMaxChroma ?? BASELINE_MAX_CHROMA;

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

	const normalizedPreferredSurfaceColor = {
		...preferredSurfaceColor,
		h: surfaceHue,
		c: surfaceChroma,
		l: s.L,
	};

	return expandColorToScale(normalizedPreferredSurfaceColor, themeType, {
		...(options ?? {}),
		baselineLValueLight: SURFACE_SCALE.light.L,
		baselineLValueDark: SURFACE_SCALE.dark.L,
		strongDeltaLight: SURFACE_SCALE.light.strong,
		strongDeltaDark: SURFACE_SCALE.dark.strong,
		weakDeltaLight: SURFACE_SCALE.light.weak,
		weakDeltaDark: SURFACE_SCALE.dark.weak,
	});
}

function anchoredSurface(
	input: OKLCH,
	anchor: 'DEFAULT' | 'strong' | 'weak',
	theme: ThemeType,
	options: ThemeAdjustments,
): ColorScale {
	const { strong, weak } = SURFACE_SCALE[theme];
	const offset = { DEFAULT: 0, strong, weak }[anchor];
	const c = Math.min(input.c, options.surfaceMaxChroma ?? input.c);
	const target = resolveContrastRatio(options.minContrastRatio);
	const light = theme === 'light';
	const endpoint = { ...input, l: light ? 0 : 1, c: 0, alpha: 1 };
	const scaleAt = (l: number) => {
		const tier = (delta: number) =>
			gamutMapOklch({
				...input,
				c,
				l: Math.max(0, Math.min(1, l + (delta - offset))),
			});
		return { DEFAULT: tier(0), strong: tier(strong), weak: tier(weak) };
	};
	const feasible = (scale: ReturnType<typeof scaleAt>, margin = 0) =>
		Object.values(scale).every((surface) => {
			const rgb = convert(surface, 'srgb');
			const rounded = {
				...rgb,
				r: Math.round(rgb.r),
				g: Math.round(rgb.g),
				b: Math.round(rgb.b),
			};
			return (
				calculateContrast(surface, endpoint) >= target + margin &&
				calculateContrast(rounded, endpoint) >= target
			);
		});
	let scale = scaleAt(input.l);
	if (!feasible(scale)) {
		let fail = input.l;
		let pass = light ? 1 : 0;
		for (let i = 0; i < 24; i++) {
			const mid = (fail + pass) / 2;
			// Leave room for HSL and OKLCH rounding when moving the anchor.
			if (feasible(scaleAt(mid), 0.02)) pass = mid;
			else fail = mid;
		}
		scale = scaleAt(pass);
	}
	const preferred = {
		...endpoint,
		c: Math.min(c, options.foregroundMaxChroma ?? FOREGROUND_MAX_CHROMA),
		l: light ? FOREGROUND_LIGHT_L_VALUE : FOREGROUND_DARK_L_VALUE,
	};
	const surfaces = Object.values(scale);
	const foreground = surfaces.every(
		(surface) =>
			calculateContrast(surface, preferred) >= target + CONTRAST_MARGIN,
	)
		? preferred
		: solveContrast(preferred, surfaces, target, endpoint.l);
	return {
		...scale,
		foreground,
		'foreground-weak': solveContrast(
			preferred,
			[scale.DEFAULT, scale[anchor]],
			target,
			endpoint.l,
		),
	};
}
