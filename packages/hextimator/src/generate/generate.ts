import { convert } from '../convert';
import { baseTheme, generatedRoles } from '../theme';
import type { Color, HextimateStyleOptions } from '../types';
import { generateAccent } from './generateAccent';
import { generateSemanticColor } from './generateSemanticColors';
import { generateSurface } from './generateSurface';
import { resolveRoleAdjustments } from './mergeThemeAdjustments';
import type { GenerateOptions, HextimatePalette, ThemeType } from './types';
import { surfaceLightnessEdge } from './utils';

export class GeneratePaletteError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'GeneratePaletteError';
	}
}

export function generate(
	color: Color,
	themeType: ThemeType,
	options?: HextimateStyleOptions,
	roles = generatedRoles(baseTheme),
): HextimatePalette {
	if (roles.filter((r) => r.generate === 'surface').length > 1) {
		throw new GeneratePaletteError(
			'A theme can declare only one surface role.',
		);
	}

	const resolvedOptions: GenerateOptions = {
		...(options ?? {}),
		inputLightness: convert(color, 'oklch').l,
	};

	const surface = roles.find((r) => r.generate === 'surface');
	const scale =
		surface &&
		generateSurface(color, themeType, resolvedOptions, surface.style);
	if (scale)
		resolvedOptions.surfaceEdge = surfaceLightnessEdge(themeType, scale);
	const palette: HextimatePalette = {};
	for (const { name, generate: kind, style } of roles) {
		if (kind === 'surface' && scale) {
			palette[name] = scale;
		} else if (kind !== 'surface') {
			const opts = {
				...resolvedOptions,
				[themeType]: resolveRoleAdjustments(resolvedOptions, themeType, style),
			};
			palette[name] =
				kind === 'accent'
					? generateAccent(color, themeType, opts)
					: generateSemanticColor(kind, color, themeType, opts);
		}
	}
	return palette;
}
