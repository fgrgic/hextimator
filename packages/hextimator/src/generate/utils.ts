import { convert } from '../convert';
import type { Color, HextimateStyleOptions, OKLCH } from '../types';
import {
	DEFAULT_DARK_THEME_LIGHTNESS,
	DEFAULT_LIGHT_THEME_LIGHTNESS,
	SURFACE_SCALE,
} from './consts';
import {
	extractGlobalThemeAdjustments,
	resolveMergedThemeAdjustments,
} from './mergeThemeAdjustments';
import type { ColorScale, ThemeType } from './types';

const FOREGROUND_DARK_L_VALUE = 0.97;
const FOREGROUND_LIGHT_L_VALUE = 0.1;
const FOREGROUND_MAX_CHROMA = 0.01;

const FALLBACK_STRONG_DELTA_DARK = 0.05;
const FALLBACK_STRONG_DELTA_LIGHT = -0.05;
const FALLBACK_WEAK_DELTA_DARK = -0.05;
const FALLBACK_WEAK_DELTA_LIGHT = 0.05;

const VARIANT_DELTA = 0.1;

// Skip exact chip when strong would be capped to a tiny OKLCH step (distToBoundary).
const EXACT_CHIP_MIN_STRONG_DELTA_OKLCH = VARIANT_DELTA / 2;

/** Clamp for theme anchor lightness; aligns with AAA-style contrast reasoning in docs. */
const LIGHT_THEME_LIGHTNESS_RANGE = [0.4, 0.9] as const;
const DARK_THEME_LIGHTNESS_RANGE = [0.2, 0.9] as const;

const ACCENT_VS_SURFACE_L_GAP = 0.045;

/** OKLCH L range spanned by the built-in surface scale (DEFAULT / strong / weak), from `SURFACE_SCALE`. Used only to clamp accent and semantic fills so they do not sit in the same lightness band as surface. */
function surfaceLightnessBand(themeType: ThemeType): {
	min: number;
	max: number;
} {
	const x = themeType === 'light' ? SURFACE_SCALE.light : SURFACE_SCALE.dark;
	const a = x.L;
	const b = x.L + x.strong;
	const c = x.L + x.weak;
	return { min: Math.min(a, b, c), max: Math.max(a, b, c) };
}

/**
 * Small buffer above the target to absorb gamut-mapping drift.
 * gamut mapping can shift perceived lightness by up to ~0.1, so 0.15 provides safety
 */
export const CONTRAST_MARGIN = 0.15;

export function resolveContrastRatio(
	value: 'AAA' | 'AA' | number | undefined,
): number {
	if (value === undefined || value === 'AAA') return 7;
	if (value === 'AA') return 4.5;
	return value;
}

export function clampHueShift(hueShift: number, totalVariants: number): number {
	if (totalVariants <= 0) return hueShift;
	const max = 360 / (totalVariants + 1);
	const sign = Math.sign(hueShift);
	return sign * Math.min(Math.abs(hueShift), max);
}

export function wrapHue(h: number): number {
	return ((h % 360) + 360) % 360;
}

function oklchBodyClose(a: OKLCH, b: OKLCH): boolean {
	const eps = 1e-5;
	let dh = Math.abs(a.h - b.h) % 360;
	if (dh > 180) dh = 360 - dh;
	return Math.abs(a.l - b.l) < eps && Math.abs(a.c - b.c) < eps && dh < 0.05;
}

function pickAccentForegroundPair(
	base: OKLCH,
	themeType: ThemeType,
	foregroundLValueLight: number,
	foregroundLValueDark: number,
	foregroundMaxChroma: number,
): { preferred: OKLCH; fallback: OKLCH } {
	const candidates = [foregroundLValueLight, foregroundLValueDark].map((l) => ({
		...base,
		l,
		c: Math.min(base.c, foregroundMaxChroma),
	}));

	const [candidateA, candidateB] =
		themeType === 'light' ? candidates : [...candidates].reverse();

	const contrastA = calculateContrast(base, candidateA);
	const contrastB = calculateContrast(base, candidateB);

	const [preferred, fallback] =
		contrastA >= contrastB
			? [candidateA, candidateB]
			: [candidateB, candidateA];

	return { preferred, fallback };
}

function computeStrongWeakWithoutBoundaryShift(
	base: OKLCH,
	foreground: OKLCH,
	themeType: ThemeType,
	contrastTarget: number,
): { strong: OKLCH; weak: OKLCH } {
	const contrastDirection = themeType === 'light' ? -1 : 1;

	const boundaryL = findContrastBoundaryLightness(
		base,
		foreground,
		contrastTarget,
	);
	const distToBoundary = boundaryL !== null ? Math.abs(base.l - boundaryL) : 0;

	const strongDelta = Math.min(VARIANT_DELTA, distToBoundary);

	const weakCandidateColor = {
		...base,
		l: base.l - VARIANT_DELTA * contrastDirection,
	};
	let weakDelta = VARIANT_DELTA;
	if (calculateContrast(weakCandidateColor, foreground) < contrastTarget) {
		let lo = 0;
		let hi = VARIANT_DELTA;
		for (let i = 0; i < 20; i++) {
			const mid = (lo + hi) / 2;
			const testL = base.l - mid * contrastDirection;
			const testColor = { ...base, l: testL };
			if (calculateContrast(testColor, foreground) > contrastTarget) {
				lo = mid;
			} else {
				hi = mid;
			}
		}
		weakDelta = lo;
	}

	const strong: OKLCH = {
		...base,
		l: Math.max(0, Math.min(1, base.l + strongDelta * contrastDirection)),
	};
	const weak: OKLCH = {
		...base,
		l: Math.max(0, Math.min(1, base.l - weakDelta * contrastDirection)),
	};
	return { strong, weak };
}

function fillLightnessLimit(themeType: ThemeType, surfaceEdge: number): number {
	return themeType === 'light'
		? surfaceEdge - ACCENT_VS_SURFACE_L_GAP
		: surfaceEdge + ACCENT_VS_SURFACE_L_GAP;
}

function clampFillLightness(
	themeType: ThemeType,
	l: number,
	surfaceEdge: number,
): number {
	const limit = fillLightnessLimit(themeType, surfaceEdge);
	return themeType === 'light' ? Math.min(l, limit) : Math.max(l, limit);
}

function constrainAccentVariantVsSurface(
	themeType: ThemeType,
	variant: OKLCH,
	foreground: OKLCH,
	contrastTarget: number,
	surfaceEdge: number | undefined,
): OKLCH {
	if (surfaceEdge === undefined) return variant;
	const adjusted = ensureContrast(
		{ ...variant, l: clampFillLightness(themeType, variant.l, surfaceEdge) },
		foreground,
		contrastTarget,
	);
	return {
		...adjusted,
		l: clampFillLightness(themeType, adjusted.l, surfaceEdge),
	};
}

interface ExpandColorToScaleOptions
	extends Pick<
		HextimateStyleOptions,
		| 'minContrastRatio'
		| 'hueShift'
		| 'light'
		| 'dark'
		| 'baseLightnessRange'
		| 'baseLightness'
		| 'lightness'
	> {
	/** Set by `generate()`; omitted only in narrow internal call sites that use surface baselines. */
	inputLightness?: number;
	hasSurface?: boolean;
	baselineLValueDark?: number;
	baselineLValueLight?: number;
	foregroundLValueDark?: number;
	foregroundLValueLight?: number;
	foregroundMaxChroma?: number;
	strongDeltaDark?: number;
	strongDeltaLight?: number;
	weakDeltaDark?: number;
	weakDeltaLight?: number;
}

function hasExplicitBaseLightnessAnchor(
	themeType: ThemeType,
	options?: ExpandColorToScaleOptions,
): boolean {
	if (!options) return false;
	const global = extractGlobalThemeAdjustments(
		options as HextimateStyleOptions & { inputLightness?: number },
	);
	if (global.baseLightness !== undefined || global.lightness !== undefined) {
		return true;
	}
	const branch = themeType === 'light' ? options.light : options.dark;
	return branch?.baseLightness !== undefined || branch?.lightness !== undefined;
}

export function expandColorToScale(
	color: Color,
	themeType: ThemeType,
	options?: ExpandColorToScaleOptions,
): ColorScale {
	const {
		baselineLValueDark,
		baselineLValueLight,
		foregroundLValueDark = FOREGROUND_DARK_L_VALUE,
		foregroundLValueLight = FOREGROUND_LIGHT_L_VALUE,
		strongDeltaDark,
		strongDeltaLight,
		weakDeltaDark,
		weakDeltaLight,
	} = options ?? {};

	const themeAdjustments = resolveMergedThemeAdjustments(
		themeType,
		(options ?? {}) as HextimateStyleOptions & { inputLightness?: number },
	);

	const foregroundMaxChroma =
		themeAdjustments.foregroundMaxChroma ?? FOREGROUND_MAX_CHROMA;

	const minContrast = resolveContrastRatio(themeAdjustments.minContrastRatio);
	const contrastTarget = minContrast + CONTRAST_MARGIN;

	const hasExplicitDeltas =
		strongDeltaDark !== undefined ||
		strongDeltaLight !== undefined ||
		weakDeltaDark !== undefined ||
		weakDeltaLight !== undefined;

	const themeLightness = resolveThemeLightness(themeType, options);

	const colorOKLCH = convert(color, 'oklch');

	const maxChroma = themeAdjustments.maxChroma;

	const chipOKLCH: OKLCH = {
		...colorOKLCH,
		c:
			maxChroma !== undefined
				? Math.min(colorOKLCH.c, maxChroma)
				: colorOKLCH.c,
	};

	const isSurfaceScale =
		baselineLValueLight !== undefined || baselineLValueDark !== undefined;

	const band = surfaceLightnessBand(themeType);
	const surfaceEdge =
		isSurfaceScale || !options?.hasSurface
			? undefined
			: themeType === 'light'
				? band.min
				: band.max;
	const rawHueShift = themeAdjustments.hueShift ?? 0;

	let useExactChip = false;
	if (
		!isSurfaceScale &&
		!hasExplicitDeltas &&
		rawHueShift === 0 &&
		!hasExplicitBaseLightnessAnchor(themeType, options)
	) {
		const range = resolveBaseLightnessClampRange(themeType, options);
		if (chipOKLCH.l >= range[0] && chipOKLCH.l <= range[1]) {
			const chipFg = pickAccentForegroundPair(
				chipOKLCH,
				themeType,
				foregroundLValueLight,
				foregroundLValueDark,
				foregroundMaxChroma,
			).preferred;
			if (calculateContrast(chipOKLCH, chipFg) >= contrastTarget) {
				const chipBoundaryL = findContrastBoundaryLightness(
					chipOKLCH,
					chipFg,
					contrastTarget,
				);
				const chipDistToBoundary =
					chipBoundaryL !== null ? Math.abs(chipOKLCH.l - chipBoundaryL) : 0;
				const chipStrongDelta = Math.min(VARIANT_DELTA, chipDistToBoundary);

				if (chipStrongDelta >= EXACT_CHIP_MIN_STRONG_DELTA_OKLCH) {
					const { strong: strongSim, weak: weakSim } =
						computeStrongWeakWithoutBoundaryShift(
							chipOKLCH,
							chipFg,
							themeType,
							contrastTarget,
						);
					const defF = constrainAccentVariantVsSurface(
						themeType,
						chipOKLCH,
						chipFg,
						contrastTarget,
						surfaceEdge,
					);
					const sF = constrainAccentVariantVsSurface(
						themeType,
						strongSim,
						chipFg,
						contrastTarget,
						surfaceEdge,
					);
					const wF = constrainAccentVariantVsSurface(
						themeType,
						weakSim,
						chipFg,
						contrastTarget,
						surfaceEdge,
					);

					useExactChip =
						oklchBodyClose(defF, chipOKLCH) &&
						calculateContrast(defF, chipFg) >= contrastTarget &&
						calculateContrast(sF, chipFg) >= contrastTarget &&
						calculateContrast(wF, chipFg) >= contrastTarget;
				}
			}
		}
	}

	let normalizedColorOKLCH: OKLCH = useExactChip
		? { ...chipOKLCH }
		: {
				...colorOKLCH,
				l:
					themeType === 'light'
						? (baselineLValueLight ?? themeLightness)
						: (baselineLValueDark ?? themeLightness),
				c: chipOKLCH.c,
			};

	if (surfaceEdge !== undefined) {
		normalizedColorOKLCH = {
			...normalizedColorOKLCH,
			l: clampFillLightness(themeType, normalizedColorOKLCH.l, surfaceEdge),
		};
	}
	const { preferred, fallback } = pickAccentForegroundPair(
		normalizedColorOKLCH,
		themeType,
		foregroundLValueLight,
		foregroundLValueDark,
		foregroundMaxChroma,
	);
	let foregroundColorOKLCH = preferred;
	const contrastDirection = themeType === 'light' ? -1 : 1;
	if (surfaceEdge !== undefined && !useExactChip) {
		const strongEnd = themeType === 'light' ? 0 : 1;
		const towardsStrong =
			(preferred.l - normalizedColorOKLCH.l) * contrastDirection > 0;
		// Reserve two rounded steps at the surface and room for strong at black or white.
		const nearSurface = {
			...normalizedColorOKLCH,
			l: fillLightnessLimit(themeType, surfaceEdge) + contrastDirection * 0.01,
		};
		const nearEnd = {
			...normalizedColorOKLCH,
			l: strongEnd - contrastDirection * 2 * VARIANT_DELTA,
		};
		if (
			towardsStrong &&
			calculateContrast(nearSurface, preferred) < contrastTarget
		) {
			const extreme = { ...preferred, l: strongEnd, c: 0 };
			foregroundColorOKLCH =
				calculateContrast(nearSurface, extreme) >= contrastTarget
					? extreme
					: fallback;
		}
		if (
			(foregroundColorOKLCH.l - normalizedColorOKLCH.l) * contrastDirection <
				0 &&
			calculateContrast(nearEnd, foregroundColorOKLCH) < contrastTarget
		) {
			foregroundColorOKLCH = {
				...foregroundColorOKLCH,
				l: 1 - strongEnd,
				c: 0,
			};
		}
	}
	normalizedColorOKLCH = ensureContrast(
		normalizedColorOKLCH,
		foregroundColorOKLCH,
		contrastTarget,
	);

	let strongColorOKLCH: typeof normalizedColorOKLCH;
	let weakColorOKLCH: typeof normalizedColorOKLCH;

	if (hasExplicitDeltas) {
		const sd =
			themeType === 'light'
				? (strongDeltaLight ?? FALLBACK_STRONG_DELTA_LIGHT)
				: (strongDeltaDark ?? FALLBACK_STRONG_DELTA_DARK);
		const wd =
			themeType === 'light'
				? (weakDeltaLight ?? FALLBACK_WEAK_DELTA_LIGHT)
				: (weakDeltaDark ?? FALLBACK_WEAK_DELTA_DARK);

		strongColorOKLCH = {
			...normalizedColorOKLCH,
			l: normalizedColorOKLCH.l + sd,
		};
		weakColorOKLCH = {
			...normalizedColorOKLCH,
			l: normalizedColorOKLCH.l + wd,
		};
	} else {
		// If DEFAULT is too close to the contrast boundary with the
		// foreground, shift it toward the surface so strong has room.
		let boundaryL = findContrastBoundaryLightness(
			normalizedColorOKLCH,
			foregroundColorOKLCH,
			contrastTarget,
		);
		let distToBoundary =
			boundaryL !== null ? Math.abs(normalizedColorOKLCH.l - boundaryL) : 0;

		if (!useExactChip && distToBoundary < VARIANT_DELTA) {
			// Shift DEFAULT away from the foreground to open space for strong.
			const awayFromForeground =
				foregroundColorOKLCH.l < normalizedColorOKLCH.l ? 1 : -1;
			const remaining =
				awayFromForeground === 1
					? 1 - normalizedColorOKLCH.l
					: normalizedColorOKLCH.l;
			const shift = Math.min(
				VARIANT_DELTA - distToBoundary,
				VARIANT_DELTA / 2,
				remaining / 2,
			);
			normalizedColorOKLCH = {
				...normalizedColorOKLCH,
				l: Math.max(
					0,
					Math.min(1, normalizedColorOKLCH.l + shift * awayFromForeground),
				),
			};

			// Recompute boundary after shifting DEFAULT.
			boundaryL = findContrastBoundaryLightness(
				normalizedColorOKLCH,
				foregroundColorOKLCH,
				contrastTarget,
			);
			distToBoundary =
				boundaryL !== null ? Math.abs(normalizedColorOKLCH.l - boundaryL) : 0;
		}

		const strongDelta = Math.min(VARIANT_DELTA, distToBoundary);

		// Weak moves away from foreground — clamp so it still meets
		// the minimum contrast with the foreground.
		const weakCandidate =
			normalizedColorOKLCH.l - VARIANT_DELTA * contrastDirection;
		const weakCandidateColor = { ...normalizedColorOKLCH, l: weakCandidate };
		const weakContrast = calculateContrast(
			weakCandidateColor,
			foregroundColorOKLCH,
		);
		let weakDelta = VARIANT_DELTA;
		if (weakContrast < contrastTarget) {
			// Binary search for the max safe delta in the weak direction.
			let lo = 0;
			let hi = VARIANT_DELTA;
			for (let i = 0; i < 20; i++) {
				const mid = (lo + hi) / 2;
				const testL = normalizedColorOKLCH.l - mid * contrastDirection;
				const testColor = { ...normalizedColorOKLCH, l: testL };
				if (
					calculateContrast(testColor, foregroundColorOKLCH) > contrastTarget
				) {
					lo = mid;
				} else {
					hi = mid;
				}
			}
			weakDelta = lo;
		}

		strongColorOKLCH = {
			...normalizedColorOKLCH,
			l: Math.max(
				0,
				Math.min(1, normalizedColorOKLCH.l + strongDelta * contrastDirection),
			),
		};
		weakColorOKLCH = {
			...normalizedColorOKLCH,
			l: Math.max(
				0,
				Math.min(1, normalizedColorOKLCH.l - weakDelta * contrastDirection),
			),
		};
	}

	if (rawHueShift !== 0) {
		const clamped = clampHueShift(rawHueShift, 2);
		strongColorOKLCH = {
			...strongColorOKLCH,
			h: wrapHue(strongColorOKLCH.h + clamped),
		};
		weakColorOKLCH = {
			...weakColorOKLCH,
			h: wrapHue(weakColorOKLCH.h - clamped),
		};

		// Gamut mapping at the new hue can shift luminance enough to break contrast.
		strongColorOKLCH = ensureContrast(
			strongColorOKLCH,
			foregroundColorOKLCH,
			contrastTarget,
		);
		weakColorOKLCH = ensureContrast(
			weakColorOKLCH,
			foregroundColorOKLCH,
			contrastTarget,
		);
	}

	normalizedColorOKLCH = constrainAccentVariantVsSurface(
		themeType,
		normalizedColorOKLCH,
		foregroundColorOKLCH,
		contrastTarget,
		surfaceEdge,
	);
	strongColorOKLCH = constrainAccentVariantVsSurface(
		themeType,
		strongColorOKLCH,
		foregroundColorOKLCH,
		contrastTarget,
		surfaceEdge,
	);
	weakColorOKLCH = constrainAccentVariantVsSurface(
		themeType,
		weakColorOKLCH,
		foregroundColorOKLCH,
		contrastTarget,
		surfaceEdge,
	);

	if (
		surfaceEdge !== undefined &&
		weakColorOKLCH.l === fillLightnessLimit(themeType, surfaceEdge)
	) {
		// Distinct OKLCH lightness values can round to the same 8-bit color.
		const base = convert(normalizedColorOKLCH, 'srgb');
		const weak = convert(weakColorOKLCH, 'srgb');
		if (
			normalizedColorOKLCH.l === weakColorOKLCH.l ||
			(base.r === weak.r && base.g === weak.g && base.b === weak.b)
		) {
			normalizedColorOKLCH = ensureContrast(
				{
					...normalizedColorOKLCH,
					l: (weakColorOKLCH.l + strongColorOKLCH.l) / 2,
				},
				foregroundColorOKLCH,
				contrastTarget,
			);
		}
	}

	const foregroundWeakColorOKLCH = computeSoftestForeground(
		foregroundColorOKLCH,
		normalizedColorOKLCH,
		contrastTarget,
	);

	return {
		DEFAULT: { ...normalizedColorOKLCH },
		strong: { ...strongColorOKLCH },
		weak: { ...weakColorOKLCH },
		foreground: { ...foregroundColorOKLCH },
		'foreground-weak': { ...foregroundWeakColorOKLCH },
	};
}

/**
 * Softest foreground still meeting contrast: mixes `foreground` toward `base`
 * in OKLab, so it picks up the base's tint, up to the point where contrast
 * against `base` first reaches `contrastTarget`.
 * Falls back to `foreground` when it already sits at or below the target.
 */
export function computeSoftestForeground(
	foreground: OKLCH,
	base: OKLCH,
	contrastTarget: number,
): OKLCH {
	if (calculateContrast(foreground, base) <= contrastTarget) return foreground;

	const from = convert(foreground, 'oklab');
	const to = convert(base, 'oklab');
	const mix = (t: number): OKLCH =>
		convert(
			convert(
				{
					space: 'oklab',
					l: from.l + t * (to.l - from.l),
					a: from.a + t * (to.a - from.a),
					b: from.b + t * (to.b - from.b),
					alpha: foreground.alpha,
				},
				'srgb',
			),
			'oklch',
		);

	let lo = 0;
	let hi = 1;
	for (let i = 0; i < 20; i++) {
		const mid = (lo + hi) / 2;
		if (calculateContrast(mix(mid), base) > contrastTarget) lo = mid;
		else hi = mid;
	}
	return mix(lo);
}

let warnedLegacyLightness = false;

function normalizeBaseLightnessRange(
	custom: readonly [number, number],
): readonly [number, number] | undefined {
	let lo = Number(custom[0]);
	let hi = Number(custom[1]);
	if (!Number.isFinite(lo) || !Number.isFinite(hi)) return undefined;
	if (lo > hi) [lo, hi] = [hi, lo];
	lo = Math.max(0, Math.min(1, lo));
	hi = Math.max(0, Math.min(1, hi));
	if (lo > hi) return undefined;
	return [lo, hi] as const;
}

export function resolveBaseLightnessClampRange(
	themeType: ThemeType,
	options?: Pick<
		HextimateStyleOptions,
		'light' | 'dark' | 'baseLightnessRange'
	>,
): readonly [number, number] {
	const themeAdjustments =
		themeType === 'light' ? options?.light : options?.dark;
	const fallback =
		themeType === 'light'
			? LIGHT_THEME_LIGHTNESS_RANGE
			: DARK_THEME_LIGHTNESS_RANGE;

	const fromTheme = themeAdjustments?.baseLightnessRange;
	if (fromTheme && fromTheme.length === 2) {
		const t = normalizeBaseLightnessRange(fromTheme);
		if (t) return t;
	}

	const global = options?.baseLightnessRange;
	if (global && global.length === 2) {
		const g = normalizeBaseLightnessRange(global);
		if (g) return g;
	}

	return fallback;
}

export function resolveThemeLightness(
	themeType: ThemeType,
	options?: Pick<
		HextimateStyleOptions,
		'light' | 'dark' | 'baseLightnessRange'
	> & {
		inputLightness?: number;
	},
): number {
	const branch = themeType === 'light' ? options?.light : options?.dark;
	const themeAdjustments = resolveMergedThemeAdjustments(
		themeType,
		(options ?? {}) as HextimateStyleOptions & { inputLightness?: number },
	);
	const range = resolveBaseLightnessClampRange(themeType, options);

	const value = themeAdjustments.baseLightness ?? themeAdjustments.lightness;

	if (
		branch?.baseLightness === undefined &&
		branch?.lightness !== undefined &&
		!warnedLegacyLightness &&
		typeof console !== 'undefined'
	) {
		warnedLegacyLightness = true;
		console.warn(
			'[hextimator] `style({ light/dark: { lightness } })` is deprecated. ' +
				'Rename to `baseLightness` to disambiguate from the relative ' +
				'`lightness` offset used by `addToken({ from, lightness })`. ' +
				'Will be removed in a future release.',
		);
	}

	if (value !== undefined) {
		return Math.min(Math.max(value, range[0]), range[1]);
	}

	if (options?.inputLightness !== undefined) {
		return Math.min(Math.max(options.inputLightness, range[0]), range[1]);
	}

	return themeType === 'light'
		? DEFAULT_LIGHT_THEME_LIGHTNESS
		: DEFAULT_DARK_THEME_LIGHTNESS;
}

export function findContrastBoundaryLightness(
	defaultColor: Color,
	foregroundColor: Color,
	targetContrast = 7,
): number | null {
	const defaultOKLCH = convert(defaultColor, 'oklch');
	const foregroundOKLCH = convert(foregroundColor, 'oklch');

	const defaultContrast = calculateContrast(defaultColor, foregroundColor);
	if (defaultContrast <= targetContrast) {
		return null;
	}

	const { r: fr, g: fg, b: fb } = convert(foregroundColor, 'linear-rgb');
	const foregroundLuminance = 0.2126 * fr + 0.7152 * fg + 0.0722 * fb;

	let tLo = 0;
	let tHi = 1;

	for (let i = 0; i < 20; i++) {
		const tMid = (tLo + tHi) / 2;
		const l = defaultOKLCH.l + tMid * (foregroundOKLCH.l - defaultOKLCH.l);
		const testColor = { ...defaultOKLCH, l };

		const { r, g, b } = convert(testColor, 'linear-rgb');
		const testLuminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

		const lighter = Math.max(testLuminance, foregroundLuminance);
		const darker = Math.min(testLuminance, foregroundLuminance);
		const contrast = (lighter + 0.05) / (darker + 0.05);

		if (contrast > targetContrast) {
			tLo = tMid;
		} else {
			tHi = tMid;
		}
	}

	return (
		defaultOKLCH.l + ((tLo + tHi) / 2) * (foregroundOKLCH.l - defaultOKLCH.l)
	);
}

function ensureContrast(
	variant: OKLCH,
	foreground: OKLCH,
	target: number,
): OKLCH {
	if (calculateContrast(variant, foreground) >= target) return variant;

	const direction = foreground.l < variant.l ? 1 : -1;

	let lo = direction === 1 ? variant.l : 0;
	let hi = direction === 1 ? 1 : variant.l;

	for (let i = 0; i < 20; i++) {
		const mid = (lo + hi) / 2;
		const test = { ...variant, l: mid };
		if (calculateContrast(test, foreground) >= target) {
			if (direction === 1) hi = mid;
			else lo = mid;
		} else {
			if (direction === 1) lo = mid;
			else hi = mid;
		}
	}

	return { ...variant, l: (lo + hi) / 2 };
}

export function calculateContrast(colorA: Color, colorB: Color): number {
	const luminance = (color: Color): number => {
		const { r, g, b } = convert(color, 'linear-rgb');
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};

	const L1 = luminance(colorA);
	const L2 = luminance(colorB);
	const lighter = Math.max(L1, L2);
	const darker = Math.min(L1, L2);
	return (lighter + 0.05) / (darker + 0.05);
}
