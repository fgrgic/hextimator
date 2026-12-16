import { convert } from '../convert';
import { gamutMapOklch } from '../convert/gamut';
import { serializeColor } from '../format/serializeColor';
import { parse } from '../parse';
import type {
	Color,
	ColorFormat,
	ColorInput,
	OKLCH,
	ThemeAdjustments,
} from '../types';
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

export function parseSurfaceAnchor(input: ColorInput): Color {
	// HSL conversion expects percentages in the 0-100 range.
	return parse(
		typeof input === 'string' && /^hsla?\(/i.test(input.trim())
			? input.replaceAll('%', '')
			: input,
	);
}

export function generateSurface(
	color: Color,
	themeType: ThemeType,
	options?: GenerateOptions,
	format: ColorFormat = 'hex',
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
			convert(parseSurfaceAnchor(effectiveSurfaceColor.color), 'oklch'),
			effectiveSurfaceColor.anchor,
			themeType,
			themeAdjustments,
			format,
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
	format: ColorFormat,
): ColorScale {
	const { strong, weak } = SURFACE_SCALE[theme];
	const offset = { DEFAULT: 0, strong, weak }[anchor];
	const c = Math.min(input.c, options.surfaceMaxChroma ?? input.c);
	const target = resolveContrastRatio(options.minContrastRatio);
	const light = theme === 'light';
	const endpoint = { ...input, l: light ? 0 : 1, c: 0, alpha: 1 };
	const scaleAt = (l: number) => {
		const tier = (delta: number) => {
			const lightness = Math.max(0, Math.min(1, l + (delta - offset)));
			return gamutMapOklch({
				...input,
				c: lightness === 0 || lightness === 1 ? 0 : c,
				l: lightness,
			});
		};
		return { DEFAULT: tier(0), strong: tier(strong), weak: tier(weak) };
	};
	const cssFormat = format.replace('-raw', '') as ColorFormat;
	const feasible = (scale: ReturnType<typeof scaleAt>) =>
		Object.values(scale).every((surface) => {
			if (calculateContrast(surface, endpoint) < target) return false;
			const rounded = parseSurfaceAnchor(serializeColor(surface, cssFormat));
			return calculateContrast(rounded, endpoint) >= target;
		});
	let scale = scaleAt(input.l);
	if (!feasible(scale)) {
		let fail = input.l;
		// The weak tier must be able to reach white or black before clamping.
		let pass = (light ? 1 : 0) - (weak - offset);
		for (let i = 0; i < 24; i++) {
			const mid = (fail + pass) / 2;
			if (feasible(scaleAt(mid))) pass = mid;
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
