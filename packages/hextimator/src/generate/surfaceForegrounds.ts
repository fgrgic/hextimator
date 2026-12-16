import { convert } from '../convert';
import { parse } from '../parse';
import type { Color, HextimateStyleOptions, OKLCH } from '../types';
import { resolveMergedThemeAdjustments } from './mergeThemeAdjustments';
import type { HextimatePalette, ThemeType } from './types';
import {
	CONTRAST_MARGIN,
	calculateContrast,
	resolveContrastRatio,
} from './utils';

const SURFACE_VARIANTS = ['DEFAULT', 'weak', 'strong'];

/** Which role is the surface and which roles get colored text on it. */
export interface SurfaceForegroundRoles {
	surface?: string;
	roles: string[];
}

/** `foreground-negative` and the like, which `addToken('surface.foreground-negative', ...)` overrides. */
export function isRoleForeground(
	{ surface, roles }: SurfaceForegroundRoles,
	role: string,
	variant: string,
) {
	return role === surface && roles.some((r) => variant === `foreground-${r}`);
}

/**
 * Lowest-contrast lightness that meets the target on every surface, or the
 * strongest available contrast when the surfaces make the target unreachable.
 */
export function solveContrast(
	base: OKLCH,
	surfaces: Color[],
	target: number,
	endpoint?: number,
): OKLCH {
	const withL = (l: number): OKLCH => ({ ...base, l, alpha: 1 });
	const contrast = (color: OKLCH) =>
		Math.min(...surfaces.map((surface) => calculateContrast(color, surface)));

	if (endpoint !== undefined) {
		const preferred = contrast({ ...withL(endpoint), c: 0 });
		if (
			preferred < target &&
			contrast({ ...withL(1 - endpoint), c: 0 }) > preferred
		) {
			endpoint = 1 - endpoint;
		}
	}
	const endpointL =
		endpoint ?? (contrast(withL(0)) >= contrast(withL(1)) ? 0 : 1);
	// At the contrast limit, even one rounded RGB channel can miss the target.
	if (
		endpoint !== undefined &&
		contrast(withL(endpoint)) < target + CONTRAST_MARGIN
	)
		return { ...withL(endpoint), c: 0 };
	const bufferedTarget = Math.min(
		target + CONTRAST_MARGIN,
		contrast(withL(endpointL)),
	);
	let fail = 1 - endpointL;
	let pass = endpointL;
	for (let i = 0; i < 24; i++) {
		const mid = (fail + pass) / 2;
		if (contrast(withL(mid)) >= bufferedTarget) pass = mid;
		else fail = mid;
	}
	return convert(convert(withL(pass), 'srgb'), 'oklch');
}

/**
 * Adds `<surface>.foreground-<role>`: text in the role's hue that meets
 * `minContrastRatio` on surface DEFAULT, weak, and strong.
 */
export function surfaceForegrounds(
	palette: HextimatePalette,
	theme: ThemeType,
	options: HextimateStyleOptions,
	{ surface: surfaceRole, roles }: SurfaceForegroundRoles,
): HextimatePalette {
	if (!surfaceRole || !palette[surfaceRole]) return palette;
	const { minContrastRatio, surfaceColor } = resolveMergedThemeAdjustments(
		theme,
		options,
	);
	const target = resolveContrastRatio(minContrastRatio);
	const anchored =
		typeof surfaceColor === 'object' &&
		'anchor' in surfaceColor &&
		!(theme === 'dark' && options.invertDarkModeSurfaceAccent);
	const surfaces = SURFACE_VARIANTS.map((variant) =>
		parse(palette[surfaceRole][variant]),
	);
	const surface = { ...palette[surfaceRole] };
	for (const role of roles) {
		if (!palette[role]) continue;
		surface[`foreground-${role}`] = solveContrast(
			convert(parse(palette[role].DEFAULT), 'oklch'),
			surfaces,
			target,
			anchored ? (theme === 'light' ? 0 : 1) : undefined,
		);
	}
	return { ...palette, [surfaceRole]: surface };
}
