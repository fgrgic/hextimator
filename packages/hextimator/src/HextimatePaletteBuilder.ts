import { adaptPalette, type CVDType, simulatePalette } from './a11y';
import { convert } from './convert';
import type { FlatTokenMap, FormatResult, NestedTokenMap } from './format';
import { format, formatStylesheet } from './format';
import {
	buildTokenEntries,
	withInvertedSuffix,
} from './format/buildTokenEntries';
import { toFlatKey } from './format/formatters';
import { serializeColor } from './format/serializeColor';
import type { TokenEntry } from './format/types';
import { generate } from './generate';
import {
	isRoleForeground,
	type SurfaceForegroundRoles,
	surfaceForegrounds,
} from './generate/surfaceForegrounds';
import type { ColorScale, HextimatePalette, ThemeType } from './generate/types';
import {
	CONTRAST_MARGIN,
	calculateContrast,
	clampHueShift,
	computeSoftestForeground,
	constrainPinnedVariantContrast,
	expandColorToScale,
	findContrastBoundaryLightness,
	resolveContrastRatio,
	wrapHue,
} from './generate/utils';
import { parse } from './parse';
import type { HextimatePreset } from './presets/types';
import {
	baseTheme,
	generatedRoles,
	isGeneratedRole,
	isGeneratedToken,
	type ThemeDefinition,
	type ThemeTokenValue,
} from './theme';
import type {
	Color,
	ColorInput,
	HextimateFormatOptions,
	HextimateStyleOptions,
	OKLCH,
} from './types';

/** The result of formatting a palette, containing both light and dark theme tokens. */
export interface HextimateResult<F = FormatResult> {
	light: F;
	dark: F;
}

/**
 * Where to place a new variant relative to existing ones.
 * - `{ from: "strong" }` — one step past strong, redistributed
 * - `{ from: "weak", chroma: -0.02 }` — one step past weak, with a chroma offset
 * - `{ from: "foreground" }` — softest foreground that still meets contrast
 * - `{ from: "foreground", emphasis: -0.1 }` — foreground, placed 0.1 weaker (theme-aware: positive = more contrast)
 * - `{ between: ["DEFAULT", "weak"] }` — midpoint between two variants
 */
export type VariantPlacement =
	| { from: string; emphasis?: number; chroma?: number; hue?: number }
	| { between: [string, string] };

/**
 * A token derived from an existing role+variant, with optional offsets.
 *
 * `emphasis` is theme-aware: positive = more contrast with background,
 * negative = softer/closer to background. It flips direction automatically
 * between light and dark themes, so you never need per-theme splits for
 * simple contrast adjustments.
 *
 * @example
 * { from: "surface.weak", lightness: -0.05 }
 * { from: "accent", hue: -20 }
 * { from: "surface", emphasis: 0.12 }
 * { from: "surface.foreground", emphasis: -0.2 }
 */
export interface DerivedToken {
	from: string;
	emphasis?: number;
	lightness?: number;
	chroma?: number;
	hue?: number;
}

/**
 * Value for a standalone token: a raw color, a derived reference, or per-theme values.
 *
 * @example
 * "#FF6600"
 * { from: "accent", lightness: +0.1 }
 * { light: { from: "surface.weak", lightness: -0.05 }, dark: { from: "surface.weak", lightness: +0.05 } }
 */
export type TokenValue =
	| ColorInput
	| DerivedToken
	| { light: DerivedToken | ColorInput; dark: DerivedToken | ColorInput };

/**
 * Palette builder.
 *
 * Supports adding roles, variants, and standalone tokens, as well as simulating and adapting for CVD.
 * All operations are recorded and replayed in order on fork, ensuring consistent results.
 * The internal palette is stored in a raw form with OKLCH color objects, allowing for precise adjustments and transformations.
 */
const NESTED_GEN_KEYS = new Set([
	'light',
	'dark',
	'semanticColors',
	'semanticColorRanges',
]);

/** Sequential merge for style options. Nested keys `light`, `dark`, `semanticColors`, `semanticColorRanges` shallow-merge per key; other keys overwrite. Later sources win. */
function mergeStyleOptions(
	...sources: (Partial<HextimateStyleOptions> | undefined)[]
): Partial<HextimateStyleOptions> {
	const result: Record<string, unknown> = {};
	for (const source of sources) {
		if (!source) continue;
		for (const [key, value] of Object.entries(source)) {
			if (value === undefined) continue;
			if (
				NESTED_GEN_KEYS.has(key) &&
				typeof value === 'object' &&
				value !== null
			) {
				result[key] = { ...(result[key] as Record<string, unknown>), ...value };
			} else {
				result[key] = value;
			}
		}
	}
	return result as Partial<HextimateStyleOptions>;
}

type ThemePins = Map<string, Set<string>>;

export class HextimatePaletteBuilder {
	private lightPalette!: HextimatePalette;
	private darkPalette!: HextimatePalette;
	private readonly inputColor: Color;
	private readonly theme: ThemeDefinition;
	private options: Partial<HextimateStyleOptions>;
	private readonly operations: Array<
		| { method: 'addRole'; args: [string, ColorInput | DerivedToken] }
		| { method: 'addVariant'; args: [string, VariantPlacement] }
		| { method: 'addToken'; args: [string, TokenValue] }
		| { method: 'simulate'; args: [CVDType, number] }
		| { method: 'adaptFor'; args: [CVDType, number] }
		| { method: 'preset'; args: [HextimatePreset] }
		| { method: 'style'; args: [Partial<HextimateStyleOptions>] }
	> = [];
	private readonly standaloneTokens: Array<{
		name: string;
		value: TokenValue;
	}> = [];
	private readonly foregroundOverrides = new Map<string, TokenValue>();
	private readonly pinnedCoordinates = new Set<string>();
	private readonly weakSideVariants: string[] = ['weak'];
	private readonly strongSideVariants: string[] = ['strong'];
	private readonly foregroundAnchoredVariants: Set<string> = new Set();
	private readonly betweenVariants: Array<{
		name: string;
		refs: [string, string];
	}> = [];
	private presetFormatDefaults?: HextimateFormatOptions;

	constructor(color: Color, theme: ThemeDefinition = baseTheme) {
		this.inputColor = color;
		this.theme = theme;
		this.options = {};
		this.seedOptionsForFork(mergeStyleOptions(theme.style));
	}

	/**
	 * Merges style options into the builder and regenerates the palettes,
	 * then replays recorded operations so roles and variants reflect the new style.
	 *
	 * @deprecated Set `style` on a `ThemeDefinition`: `hextimate(accent, { ...theme, style })`.
	 * See the {@link https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/docs/migration.md#014x--0150-themes | Migration guide}.
	 */
	style(partial: Partial<HextimateStyleOptions>): this {
		this.operations.push({ method: 'style', args: [partial] });
		this.options = mergeStyleOptions(this.options, partial);
		this.rebuildFromOperations();
		return this;
	}

	private seedOptionsForFork(
		seededOptions: Partial<HextimateStyleOptions>,
	): void {
		this.options = { ...seededOptions };
		const roles = generatedRoles(this.theme);
		this.lightPalette = generate(
			this.inputColor,
			'light',
			this.resolvedOptions(),
			roles,
		);
		this.darkPalette = generate(
			this.inputColor,
			'dark',
			this.resolvedOptions(),
			roles,
		);
		this.standaloneTokens.length = 0;
		this.foregroundOverrides.clear();
		this.pinnedCoordinates.clear();
		this.weakSideVariants.length = 0;
		this.weakSideVariants.push('weak');
		this.strongSideVariants.length = 0;
		this.strongSideVariants.push('strong');
		this.foregroundAnchoredVariants.clear();
		this.betweenVariants.length = 0;
		this.presetFormatDefaults = undefined;
		this.applyTheme();
	}

	/** Custom roles, variants, tokens, and format defaults from the theme. Generated roles already exist. */
	private applyTheme(): void {
		const theme = this.theme;
		for (const [name, role] of Object.entries(theme.roles ?? {})) {
			if (isGeneratedRole(role)) continue;
			this.applyRole(name, 'color' in role ? role.color : role);
		}
		const pins = this.applyThemeTokens();
		for (const { name, placement } of theme.variants ?? []) {
			this.applyVariant(name, placement, pins?.roles);
			if (!pins?.deferred.size) continue;
			for (const [coordinate, value] of pins.deferred) {
				const dot = coordinate.indexOf('.');
				const role = coordinate.slice(0, dot);
				const variant = coordinate.slice(dot + 1);
				if (
					this.lightPalette[role]?.[variant] === undefined ||
					this.referencesGeneratedVariant(value, pins.variantNames)
				)
					continue;
				const lightBase = this.lightPalette[role].DEFAULT;
				const darkBase = this.darkPalette[role].DEFAULT;
				const rolePins = this.setThemePin(
					coordinate,
					role,
					variant,
					value,
					pins.roles,
				);
				if (variant === 'DEFAULT' || variant === 'foreground') {
					for (const [scale, mode, base] of [
						[this.lightPalette[role], 'light', lightBase],
						[this.darkPalette[role], 'dark', darkBase],
					] as const) {
						this.pinnedBaseScale(scale, rolePins, mode, base);
						for (const { name } of theme.variants ?? []) {
							if (rolePins.has(name) || scale[name] === undefined) continue;
							scale[name] = this.constrainThemeVariant(
								pins.roles,
								role,
								scale,
								mode,
								convert(parse(scale[name]), 'oklch'),
								this.foregroundAnchoredVariants.has(name),
							);
						}
					}
				}
				pins.deferred.delete(coordinate);
			}
		}
		for (const [coordinate, value] of pins?.deferred ?? []) {
			this.applyToken(coordinate, value);
		}
		if (theme.format || theme.variantNames) {
			this.presetFormatDefaults = {
				...theme.format,
				variantNames: { ...theme.format?.variantNames, ...theme.variantNames },
			};
		}
	}

	private applyThemeTokens() {
		const theme = this.theme;
		let pins:
			| {
					roles: ThemePins;
					generatedBases: Map<string, { light: ColorInput; dark: ColorInput }>;
					deferred: Map<string, TokenValue>;
					variantNames: string[];
			  }
			| undefined;
		const derivedPins = new Map<string, TokenValue>();
		let surfaceRoles: SurfaceForegroundRoles | undefined;
		for (const token of theme.tokens ?? []) {
			const value = this.resolveThemeToken(token.value);
			const dot = token.name.indexOf('.');
			if (dot < 0) {
				this.standaloneTokens.push({ name: token.name, value });
				continue;
			}
			const role = token.name.slice(0, dot);
			const variant = token.name.slice(dot + 1);
			pins ??= {
				roles: new Map(),
				generatedBases: new Map(),
				deferred: new Map(),
				variantNames: theme.variants?.map(({ name }) => name) ?? [],
			};
			surfaceRoles ??= this.surfaceForegroundRoles();
			const isSurfaceForeground = isRoleForeground(surfaceRoles, role, variant);
			if (
				!role ||
				!variant ||
				!this.lightPalette[role] ||
				(this.lightPalette[role][variant] === undefined &&
					!pins.variantNames.includes(variant) &&
					!isSurfaceForeground)
			) {
				this.applyPalettePin(token.name, value);
				continue;
			}

			derivedPins.delete(token.name);
			pins.deferred.delete(token.name);
			if (this.referencesGeneratedVariant(value, pins.variantNames)) {
				pins.deferred.set(token.name, value);
				continue;
			}
			if (
				variant !== 'DEFAULT' &&
				variant !== 'foreground' &&
				this.isDerivedThemePin(value)
			) {
				derivedPins.set(token.name, value);
				continue;
			}

			if (variant === 'DEFAULT' && !pins.generatedBases.has(role)) {
				pins.generatedBases.set(role, {
					light: this.lightPalette[role].DEFAULT,
					dark: this.darkPalette[role].DEFAULT,
				});
			}
			this.setThemePin(
				token.name,
				role,
				variant,
				value,
				pins.roles,
				isSurfaceForeground,
			);
		}
		if (pins) {
			for (const [role, rolePins] of pins.roles) {
				this.pinnedBaseScale(
					this.lightPalette[role],
					rolePins,
					'light',
					pins.generatedBases.get(role)?.light,
				);
				this.pinnedBaseScale(
					this.darkPalette[role],
					rolePins,
					'dark',
					pins.generatedBases.get(role)?.dark,
				);
			}
			for (const [coordinate, value] of derivedPins) {
				const dot = coordinate.indexOf('.');
				const role = coordinate.slice(0, dot);
				const variant = coordinate.slice(dot + 1);
				this.setThemePin(
					coordinate,
					role,
					variant,
					value,
					pins.roles,
					surfaceRoles && isRoleForeground(surfaceRoles, role, variant),
				);
			}
		}
		return pins;
	}

	private setThemePin(
		coordinate: string,
		role: string,
		variant: string,
		value: TokenValue,
		pins: ThemePins,
		isSurfaceForeground = false,
	): Set<string> {
		const light = convert(
			this.resolveTokenValue(value, 'light', this.lightPalette),
			'oklch',
		);
		const dark = convert(
			this.resolveTokenValue(value, 'dark', this.darkPalette),
			'oklch',
		);
		if (isSurfaceForeground) {
			this.foregroundOverrides.set(coordinate, { light, dark });
		}
		const rolePins = pins.get(role) ?? new Set<string>();
		rolePins.add(variant);
		pins.set(role, rolePins);
		this.lightPalette[role][variant] = light;
		this.darkPalette[role][variant] = dark;
		this.pinnedCoordinates.add(coordinate);
		return rolePins;
	}

	private isDerivedThemePin(value: TokenValue): boolean {
		if (typeof value !== 'object' || value === null || Array.isArray(value)) {
			return false;
		}
		if ('light' in value && 'dark' in value) {
			return (
				this.isDerivedThemePin(value.light) ||
				this.isDerivedThemePin(value.dark)
			);
		}
		return 'from' in value;
	}

	private referencesGeneratedVariant(
		value: TokenValue,
		variantNames: readonly string[],
		aliases: readonly string[] = [],
	): boolean {
		if (typeof value !== 'object' || value === null || Array.isArray(value)) {
			return false;
		}
		if ('light' in value && 'dark' in value) {
			return (
				this.referencesGeneratedVariant(value.light, variantNames, aliases) ||
				this.referencesGeneratedVariant(value.dark, variantNames, aliases)
			);
		}
		if (!('from' in value)) return false;
		const [role, variant = 'DEFAULT'] = value.from.split('.');
		if (this.lightPalette[role]) {
			return (
				this.lightPalette[role][variant] === undefined &&
				variantNames.includes(variant)
			);
		}
		const alias = this.standaloneTokens.find(({ name }) => name === role);
		return (
			!!alias &&
			!aliases.includes(role) &&
			this.referencesGeneratedVariant(alias.value, variantNames, [
				...aliases,
				role,
			])
		);
	}

	private pinnedBaseScale(
		scale: ColorScale,
		pins: ReadonlySet<string>,
		mode: ThemeType,
		generatedBase?: ColorInput,
	): void {
		if (!pins.has('DEFAULT') && !pins.has('foreground')) return;
		const target = this.themeContrastTarget(mode);
		const base = convert(parse(scale.DEFAULT), 'oklch');
		const original =
			generatedBase === undefined
				? base
				: convert(parse(generatedBase), 'oklch');
		let foreground = convert(parse(scale.foreground), 'oklch');

		if (!pins.has('foreground')) {
			foreground = constrainPinnedVariantContrast(foreground, base, target);
			scale.foreground = foreground;
		} else if (!pins.has('DEFAULT')) {
			scale.DEFAULT = constrainPinnedVariantContrast(base, foreground, target);
		}

		const adjustedBase = convert(parse(scale.DEFAULT), 'oklch');
		for (const name of ['strong', 'weak'] as const) {
			if (pins.has(name)) continue;
			const existing = convert(parse(scale[name]), 'oklch');
			scale[name] = constrainPinnedVariantContrast(
				{
					...adjustedBase,
					c: Math.max(0, adjustedBase.c + existing.c - original.c),
					h: wrapHue(adjustedBase.h + existing.h - original.h),
					l: Math.max(0, Math.min(1, adjustedBase.l + existing.l - original.l)),
				},
				foreground,
				target,
			);
		}
		if (!pins.has('foreground-weak')) {
			scale['foreground-weak'] = constrainPinnedVariantContrast(
				pins.has('foreground')
					? computeSoftestForeground(
							foreground,
							adjustedBase,
							target + CONTRAST_MARGIN,
						)
					: convert(parse(scale['foreground-weak']), 'oklch'),
				adjustedBase,
				target,
			);
		}
	}

	private themeContrastTarget(mode: ThemeType): number {
		return resolveContrastRatio(
			this.options[mode]?.minContrastRatio ?? this.options.minContrastRatio,
		);
	}

	private resolveThemeToken(value: ThemeTokenValue): TokenValue {
		if (!isGeneratedToken(value)) return value;
		if (value.generate === 'brand-exact') return this.inputColor;

		const colorOKLCH = convert(this.inputColor, 'oklch');
		const lightFg = { ...colorOKLCH, l: 0.97, c: Math.min(colorOKLCH.c, 0.01) };
		const darkFg = { ...colorOKLCH, l: 0.1, c: Math.min(colorOKLCH.c, 0.01) };
		return calculateContrast(this.inputColor, lightFg) >=
			calculateContrast(this.inputColor, darkFg)
			? lightFg
			: darkFg;
	}

	/** Every role the theme declares gets colored text on its surface role. */
	private surfaceForegroundRoles(): SurfaceForegroundRoles {
		const surface = generatedRoles(this.theme).find(
			(r) => r.generate === 'surface',
		)?.name;
		return {
			surface,
			roles: Object.keys(this.theme.roles ?? {}).filter((r) => r !== surface),
		};
	}

	private rebuildFromOperations(): void {
		this.seedOptionsForFork(this.options);
		for (const op of this.operations) {
			this.replayOperationInPlace(op);
		}
	}

	private replayOperationInPlace(
		op:
			| { method: 'addRole'; args: [string, ColorInput | DerivedToken] }
			| { method: 'addVariant'; args: [string, VariantPlacement] }
			| { method: 'addToken'; args: [string, TokenValue] }
			| { method: 'simulate'; args: [CVDType, number] }
			| { method: 'adaptFor'; args: [CVDType, number] }
			| { method: 'preset'; args: [HextimatePreset] }
			| { method: 'style'; args: [Partial<HextimateStyleOptions>] },
	): void {
		switch (op.method) {
			case 'style':
				return;
			case 'addRole':
				this.applyRole(...op.args);
				return;
			case 'addVariant':
				this.applyVariant(...op.args);
				return;
			case 'addToken':
				this.applyToken(...op.args);
				return;
			case 'simulate':
				this.lightPalette = simulatePalette(
					this.lightPalette,
					op.args[0],
					op.args[1],
				);
				this.darkPalette = simulatePalette(
					this.darkPalette,
					op.args[0],
					op.args[1],
				);
				return;
			case 'adaptFor':
				this.lightPalette = adaptPalette(
					this.lightPalette,
					op.args[0],
					op.args[1],
				);
				this.darkPalette = adaptPalette(
					this.darkPalette,
					op.args[0],
					op.args[1],
				);
				return;
			case 'preset':
				this.applyPresetRolesTokensFormat(op.args[0]);
				return;
		}
	}

	/**
	 * Adds a custom role with given name and color.
	 * The color is expanded into a full scale and added to both light and dark palettes.
	 *
	 * The color can be a direct color value or a derived token referencing an existing role.
	 *
	 * e.g. `addRole('cta', '#ff0066')` adds a "cta" role with the specified color.
	 * `addRole('cta', { from: 'accent', hue: 180 })` adds a "cta" role with a complementary hue to accent.
	 *
	 * @param name Role name (e.g. "cta", "banner")
	 * @param color Base color or derived token for the role
	 * @deprecated Declare the role in a `ThemeDefinition`: `roles: { cta: { color: '#ff0066' } }`.
	 * See the {@link https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/docs/migration.md#014x--0150-themes | Migration guide}.
	 */
	addRole(name: string, color: ColorInput | DerivedToken): this {
		this.operations.push({ method: 'addRole', args: [name, color] });
		this.applyRole(name, color);
		return this;
	}

	/**
	 * Adds a variant to all roles, derived from an existing variant or placed between two variants.
	 *
	 * e.g. `addVariant('placeholder', { from: 'weak' })` adds a "placeholder" variant one step past "weak" across all roles and themes.
	 * `addVariant('highlight', { between: ['DEFAULT', 'strong'] })` adds a "highlight" variant that is exactly between "DEFAULT" and "strong" across all roles and themes.
	 *
	 * @param name Variant name (e.g. "placeholder", "highlight")
	 * @param placement Placement of the variant, either `{ from: 'weak' }` or `{ between: ['DEFAULT', 'strong'] }`
	 * @deprecated Declare the variant in a `ThemeDefinition`: `variants: [{ name, placement }]`.
	 * See the {@link https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/docs/migration.md#014x--0150-themes | Migration guide}.
	 */
	addVariant(name: string, placement: VariantPlacement): this {
		this.operations.push({ method: 'addVariant', args: [name, placement] });
		this.applyVariant(name, placement);
		return this;
	}

	/**
	 * Adds a standalone token, or overrides a generated palette color before derivation.
	 *
	 * Override with a dotted key: `surface.weak`, `surface.DEFAULT` (not `surface-weak`).
	 * A kebab key that matches a generated label throws at format time.
	 *
	 * @deprecated Declare the token in a `ThemeDefinition`: `tokens: [{ name, value }]`.
	 * See the {@link https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/docs/migration.md#014x--0150-themes | Migration guide}.
	 */
	addToken(name: string, value: TokenValue): this {
		this.operations.push({ method: 'addToken', args: [name, value] });
		this.applyToken(name, value);
		return this;
	}

	/**
	 * Applies a preset that configures roles, tokens, and format defaults
	 * for a specific framework or convention (e.g. shadcn/ui).
	 *
	 * Preset format defaults are used as defaults in `.format()` — any options
	 * you pass to `.format()` will override the preset's defaults.
	 *
	 * @example
	 * import { hextimate, presets } from 'hextimator';
	 *
	 * const theme = hextimate('#6366F1')
	 *   .preset(presets.shadcn)
	 *   .format();
	 *
	 * // Override preset's color format:
	 * const theme = hextimate('#6366F1')
	 *   .preset(presets.shadcn)
	 *   .format({ colors: 'hsl-raw' });
	 *
	 * @deprecated Pass a `ThemeDefinition`: `hextimate(accent, themes.shadcn)`.
	 * See the {@link https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/docs/migration.md#014x--0150-themes | Migration guide}.
	 */
	preset(preset: HextimatePreset): this {
		this.operations.push({ method: 'preset', args: [preset] });
		if (preset.style) {
			this.options = mergeStyleOptions(this.options, preset.style);
			this.rebuildFromOperations();
			return this;
		}
		this.applyPresetRolesTokensFormat(preset);
		return this;
	}

	/**
	 * Records a preset in the operation log and applies roles, variants, tokens, and format.
	 * Does not merge `preset.style` — used when replaying onto a builder whose `this.options` already reflect merged style.
	 */
	private recordPresetWithoutStyleMerge(preset: HextimatePreset): void {
		this.operations.push({ method: 'preset', args: [preset] });
		this.applyPresetRolesTokensFormat(preset);
	}

	/** Roles, variants, tokens, and format only — `this.options` and palettes are already correct. */
	private applyPresetRolesTokensFormat(preset: HextimatePreset): void {
		for (const role of preset.roles ?? []) {
			this.applyRole(role.name, role.color);
		}
		for (const variant of preset.variants ?? []) {
			this.applyVariant(variant.name, variant.placement);
		}
		for (const token of preset.tokens ?? []) {
			this.applyToken(token.name, token.value);
		}

		if (preset.format) {
			this.presetFormatDefaults = {
				...this.presetFormatDefaults,
				...preset.format,
				roleNames: {
					...this.presetFormatDefaults?.roleNames,
					...preset.format.roleNames,
				},
				variantNames: {
					...this.presetFormatDefaults?.variantNames,
					...preset.format.variantNames,
				},
			};
		}
	}

	/**
	 *
	 * Simulates how the palette would look for a given type and severity of CVD.
	 * This is a destructive operation that permanently alters the palette, but can be useful for testing and previewing.
	 *
	 * It should not be used to generate the final output for users with CVD. For that, use `adaptFor` instead.
	 *
	 * e.g. `simulate('deuteranopia', 0.5)` simulates moderate deuteranopia, allowing you to see how the colors would appear to users with that condition.
	 * @param type Type of CVD to simulate (e.g. "protanopia", "deuteranopia", "tritanopia")
	 * @param severity Severity of the CVD simulation, from 0 (no effect) to 1 (full simulation). Defaults to 1 for a complete simulation.
	 */
	simulate(type: CVDType, severity = 1): this {
		this.operations.push({ method: 'simulate', args: [type, severity] });
		this.lightPalette = simulatePalette(this.lightPalette, type, severity);
		this.darkPalette = simulatePalette(this.darkPalette, type, severity);
		return this;
	}

	/**
	 * Adapts the palette for a given type and severity of CVD,
	 * altering the colors to improve accessibility while maintaining as much of the original intent as possible.
	 *
	 * To preview how the original palette would appear to users with CVD, use `simulate`.
	 *
	 * A typical use case would be to generate a normal palette, then fork it and adapt the fork for CVD.
	 * Then you can also preview by chaining `adaptFor` and `simulate`
	 *
	 * e.g.
	 * ```ts
	 * const normalTheme = hextimate('#ff6600');
	 * const cvdTheme = normalTheme.fork().adaptFor('deuteranopia');
	 * const simulatedCVD = normalTheme.fork().simulate('deuteranopia');
	 * ````
	 *
	 * @param type Type of CVD to adapt for (e.g. "protanopia", "deuteranopia", "tritanopia")
	 * @param severity Severity of the CVD adaptation, from 0 (no change) to 1 (full adaptation). Defaults to 1 for a complete adaptation.
	 */
	adaptFor(type: CVDType, severity = 1): this {
		this.operations.push({ method: 'adaptFor', args: [type, severity] });
		this.lightPalette = adaptPalette(this.lightPalette, type, severity);
		this.darkPalette = adaptPalette(this.darkPalette, type, severity);
		return this;
	}

	/**
	 * Creates a new builder instance with the same operations history, optionally from a different accent color.
	 * To change style options on the fork, chain `.style()` after `.fork()`.
	 *
	 * @param color Optional new accent/brand color. If omitted, the fork uses the same color as this builder.
	 */
	fork(color?: ColorInput): HextimatePaletteBuilder {
		const newColor = color !== undefined ? parse(color) : this.inputColor;
		const builder = new HextimatePaletteBuilder(newColor, this.theme);
		builder.seedOptionsForFork({ ...this.options });

		for (const op of this.operations) {
			switch (op.method) {
				case 'style':
					break;
				case 'addRole':
					builder.addRole(...op.args);
					break;
				case 'addVariant':
					builder.addVariant(...op.args);
					break;
				case 'addToken':
					builder.addToken(...op.args);
					break;
				case 'simulate':
					builder.simulate(...op.args);
					break;
				case 'adaptFor':
					builder.adaptFor(...op.args);
					break;
				case 'preset':
					builder.recordPresetWithoutStyleMerge(op.args[0]);
					break;
			}
		}

		return builder;
	}

	/**
	 * Serializes the palette into the chosen output format.
	 *
	 * When a preset has been applied, its format options are used as defaults.
	 * Any options passed here override the preset's defaults.
	 *
	 * @param options Format options controlling output shape (`as`), color serialization (`colors`), role/variant renaming, separator, and optional flat-key `keyPrefix`.
	 */
	format(
		options: HextimateFormatOptions & { as: 'tailwind' },
	): HextimateResult<NestedTokenMap>;

	format(
		options: HextimateFormatOptions & { as: 'json' },
	): HextimateResult<string>;

	format(
		options: HextimateFormatOptions & { as: 'css' | 'tailwind-css' },
	): string;

	format(
		options: HextimateFormatOptions & { as: 'object' | 'scss' },
	): HextimateResult<FlatTokenMap>;

	format(options?: HextimateFormatOptions): HextimateResult | string;

	format(options?: HextimateFormatOptions): HextimateResult | string {
		const mergedOptions = this.presetFormatDefaults
			? {
					...this.presetFormatDefaults,
					...options,
					roleNames: {
						...this.presetFormatDefaults.roleNames,
						...options?.roleNames,
					},
					variantNames: {
						...this.presetFormatDefaults.variantNames,
						...options?.variantNames,
					},
				}
			: options;

		const lightPalette = this.outputPalette('light');
		const darkPalette = this.outputPalette('dark');
		const colorFormat = mergedOptions?.colors ?? 'hex';

		this.assertNoPaletteLabelCollisions(mergedOptions, lightPalette);

		const lightTokens = this.resolveStandaloneTokens(
			'light',
			lightPalette,
			colorFormat,
		);
		const darkTokens = this.resolveStandaloneTokens(
			'dark',
			darkPalette,
			colorFormat,
		);

		const inverted = mergedOptions?.invertedVariants
			? this.buildInvertedEntries(
					mergedOptions,
					lightTokens,
					darkTokens,
					lightPalette,
					darkPalette,
				)
			: { lightBlock: [], darkBlock: [] };

		if (mergedOptions?.as === 'css' || mergedOptions?.as === 'tailwind-css') {
			return formatStylesheet(
				lightPalette,
				darkPalette,
				mergedOptions,
				[...lightTokens, ...inverted.lightBlock],
				[...darkTokens, ...inverted.darkBlock],
			);
		}

		return {
			light: format(lightPalette, mergedOptions, [
				...lightTokens,
				...inverted.lightBlock,
			]),
			dark: format(darkPalette, mergedOptions, [
				...darkTokens,
				...inverted.darkBlock,
			]),
		};
	}

	private buildInvertedEntries(
		options: HextimateFormatOptions,
		lightStandalone: TokenEntry[],
		darkStandalone: TokenEntry[],
		lightPalette: HextimatePalette,
		darkPalette: HextimatePalette,
	): { lightBlock: TokenEntry[]; darkBlock: TokenEntry[] } {
		const sep = options.separator ?? '-';
		const lightBase = buildTokenEntries(lightPalette, options);
		const darkBase = buildTokenEntries(darkPalette, options);
		return {
			// Light block carries dark values under -inverted suffix.
			lightBlock: [
				...darkBase.map((e) => withInvertedSuffix(e, sep)),
				...darkStandalone.map((e) => withInvertedSuffix(e, sep)),
			],
			// Dark block carries light values under -inverted suffix.
			darkBlock: [
				...lightBase.map((e) => withInvertedSuffix(e, sep)),
				...lightStandalone.map((e) => withInvertedSuffix(e, sep)),
			],
		};
	}

	private outputPalette(theme: 'light' | 'dark'): HextimatePalette {
		const palette = surfaceForegrounds(
			theme === 'light' ? this.lightPalette : this.darkPalette,
			theme,
			this.resolvedOptions(),
			this.surfaceForegroundRoles(),
		);
		for (const [coordinate, value] of this.foregroundOverrides) {
			const [role, variant] = coordinate.split('.');
			palette[role][variant] = convert(
				this.resolveTokenValue(value, theme, palette),
				'oklch',
			);
		}
		return palette;
	}

	private applyRole(name: string, color: ColorInput | DerivedToken): void {
		const parsedColor = this.isDerivedToken(color)
			? this.resolveDerivedToken(color, this.lightPalette, 'light')
			: parse(color);
		const opts = this.resolvedOptions();

		this.lightPalette[name] = expandColorToScale(parsedColor, 'light', {
			light: opts.light,
			dark: opts.dark,
			minContrastRatio: opts.minContrastRatio,
			hueShift: opts.hueShift,
		});
		this.darkPalette[name] = expandColorToScale(parsedColor, 'dark', {
			light: opts.light,
			dark: opts.dark,
			minContrastRatio: opts.minContrastRatio,
			hueShift: opts.hueShift,
		});
	}

	private applyVariant(
		name: string,
		placement: VariantPlacement,
		pins?: ThemePins,
	): void {
		if ('from' in placement) {
			const edge = placement.from;
			const chromaOffset = placement.chroma ?? 0;
			const hueOffset = placement.hue ?? 0;
			const edgeIsForegroundAnchored =
				edge === 'foreground' || this.foregroundAnchoredVariants.has(edge);

			if (placement.emphasis !== undefined) {
				this.applyAnchoredVariant(
					name,
					edge,
					placement.emphasis,
					chromaOffset,
					hueOffset,
					edgeIsForegroundAnchored,
					pins,
				);
				if (edgeIsForegroundAnchored) {
					this.foregroundAnchoredVariants.add(name);
				}
				return;
			}

			if (edge === 'foreground') {
				const contrastTarget =
					resolveContrastRatio(this.options.minContrastRatio) + CONTRAST_MARGIN;
				for (const [palette, mode] of [
					[this.lightPalette, 'light'],
					[this.darkPalette, 'dark'],
				] as const) {
					for (const role of Object.keys(palette)) {
						if (pins?.get(role)?.has(name)) continue;
						const scale = palette[role];
						const soft = computeSoftestForeground(
							convert(parse(scale.foreground), 'oklch'),
							convert(parse(scale.DEFAULT), 'oklch'),
							contrastTarget,
						);
						scale[name] = this.constrainThemeVariant(
							pins,
							role,
							scale,
							mode,
							{
								...soft,
								c: Math.max(0, soft.c + chromaOffset),
								h: wrapHue(soft.h + hueOffset),
							},
							true,
						);
					}
				}
				this.foregroundAnchoredVariants.add(name);
				return;
			}

			if (this.foregroundAnchoredVariants.has(edge)) {
				this.applyAnchoredVariant(
					name,
					edge,
					0,
					chromaOffset,
					hueOffset,
					true,
					pins,
				);
				this.foregroundAnchoredVariants.add(name);
				return;
			}

			for (const palette of [this.lightPalette, this.darkPalette]) {
				for (const role of Object.keys(palette)) {
					if (pins?.get(role)?.has(name)) continue;
					const scale = palette[role];
					scale[name] = this.computeBeyondVariant(scale, edge);
				}
			}

			const sideVariants = this.getSideVariantsFor(edge, pins);
			if (sideVariants) {
				sideVariants.push(name);
				this.redistributeAllScales(sideVariants, pins);
				this.recomputeBetweenVariants(pins);
			}

			// Apply optional offsets (chroma, hue) after redistribution
			if (chromaOffset || hueOffset || pins) {
				for (const [palette, mode] of [
					[this.lightPalette, 'light'],
					[this.darkPalette, 'dark'],
				] as const) {
					for (const role of Object.keys(palette)) {
						if (pins?.get(role)?.has(name)) continue;
						const scale = palette[role];
						if (!chromaOffset && !hueOffset && !pins?.has(role)) continue;
						const oklch = convert(parse(scale[name]), 'oklch');
						scale[name] = this.constrainThemeVariant(pins, role, scale, mode, {
							...oklch,
							c: Math.max(0, oklch.c + chromaOffset),
							h: wrapHue(oklch.h + hueOffset),
						});
					}
				}
			}
		} else {
			this.betweenVariants.push({ name, refs: placement.between });

			for (const [palette, mode] of [
				[this.lightPalette, 'light'],
				[this.darkPalette, 'dark'],
			] as const) {
				for (const role of Object.keys(palette)) {
					if (pins?.get(role)?.has(name)) continue;
					const scale = palette[role];
					scale[name] = this.constrainThemeVariant(
						pins,
						role,
						scale,
						mode,
						this.computeBetweenVariant(scale, ...placement.between),
					);
				}
			}
		}
	}

	private applyAnchoredVariant(
		name: string,
		edge: string,
		emphasis: number,
		chromaOffset: number,
		hueOffset: number,
		anchorIsForeground: boolean,
		pins?: ThemePins,
	): void {
		for (const [palette, themeType] of [
			[this.lightPalette, 'light'],
			[this.darkPalette, 'dark'],
		] as const) {
			const themeDirection = themeType === 'light' ? -1 : 1;
			for (const role of Object.keys(palette)) {
				if (pins?.get(role)?.has(name)) continue;
				const scale = palette[role];
				const anchor = convert(parse(scale[edge]), 'oklch');
				// For a foreground anchor the base can be dark even in light mode,
				// so take the contrast direction from the foreground vs. its base.
				let contrastDirection = themeDirection;
				if (anchorIsForeground) {
					const baseL = convert(parse(scale.DEFAULT), 'oklch').l;
					contrastDirection = anchor.l >= baseL ? 1 : -1;
				}
				scale[name] = this.constrainThemeVariant(
					pins,
					role,
					scale,
					themeType,
					{
						...anchor,
						l: Math.max(
							0,
							Math.min(1, anchor.l + emphasis * contrastDirection),
						),
						c: Math.max(0, anchor.c + chromaOffset),
						h: wrapHue(anchor.h + hueOffset),
					},
					anchorIsForeground,
				);
			}
		}
	}

	private constrainThemeVariant(
		pins: ThemePins | undefined,
		role: string,
		scale: ColorScale,
		mode: ThemeType,
		color: OKLCH,
		isForeground = false,
	): OKLCH {
		if (!pins?.has(role)) return color;
		return constrainPinnedVariantContrast(
			color,
			convert(parse(isForeground ? scale.DEFAULT : scale.foreground), 'oklch'),
			this.themeContrastTarget(mode),
		);
	}

	private applyToken(name: string, value: TokenValue): void {
		const [role, variant] = name.split('.');
		if (
			name === `${role}.${variant}` &&
			isRoleForeground(this.surfaceForegroundRoles(), role, variant)
		) {
			this.foregroundOverrides.set(name, value);
			return;
		}
		if (name.includes('.')) {
			this.applyPalettePin(name, value);
			return;
		}
		this.standaloneTokens.push({ name, value });
	}

	private applyPalettePin(coordinate: string, value: TokenValue): void {
		const dot = coordinate.indexOf('.');
		const role = coordinate.slice(0, dot);
		const variant = coordinate.slice(dot + 1);
		if (!role || !variant) {
			throw new Error(
				`Invalid palette coordinate "${coordinate}". Expected "role.variant".`,
			);
		}

		for (const palette of [this.lightPalette, this.darkPalette]) {
			const scale = palette[role];
			if (!scale) {
				throw new Error(
					`Unknown role "${role}" in palette coordinate "${coordinate}"`,
				);
			}
			if (scale[variant] === undefined) {
				throw new Error(
					`Unknown variant "${variant}" in palette coordinate "${coordinate}"`,
				);
			}
		}

		this.lightPalette[role][variant] = convert(
			this.resolveTokenValue(value, 'light', this.lightPalette),
			'oklch',
		);
		this.darkPalette[role][variant] = convert(
			this.resolveTokenValue(value, 'dark', this.darkPalette),
			'oklch',
		);
		this.pinnedCoordinates.add(coordinate);

		if (variant !== 'DEFAULT' && variant !== 'foreground') return;
		const repickForeground =
			variant === 'DEFAULT' &&
			!this.pinnedCoordinates.has(`${role}.foreground`);
		const recomputeWeak = !this.pinnedCoordinates.has(
			`${role}.foreground-weak`,
		);
		const contrastTarget =
			resolveContrastRatio(this.options.minContrastRatio) + CONTRAST_MARGIN;
		for (const palette of [this.lightPalette, this.darkPalette]) {
			const scale = palette[role];
			if (scale.foreground === undefined) continue;
			const base = convert(parse(scale.DEFAULT), 'oklch');
			let foreground = convert(parse(scale.foreground), 'oklch');
			if (
				repickForeground &&
				calculateContrast(foreground, base) < contrastTarget
			) {
				const [dark, light] = [0.1, 0.97].map((l) => ({ ...foreground, l }));
				foreground =
					calculateContrast(dark, base) >= calculateContrast(light, base)
						? dark
						: light;
				scale.foreground = foreground;
			}
			if (recomputeWeak && scale['foreground-weak'] !== undefined) {
				scale['foreground-weak'] = computeSoftestForeground(
					foreground,
					base,
					contrastTarget,
				);
			}
		}
	}

	/**
	 * Standalone token names must not squash palette flat keys after
	 * roleNames / variantNames / separator / excludes are applied.
	 */
	private assertNoPaletteLabelCollisions(
		options: HextimateFormatOptions | undefined,
		palette: HextimatePalette,
	): void {
		if (this.standaloneTokens.length === 0) return;

		const sep = options?.separator ?? '-';
		const excludeRoles = new Set(options?.excludeRoles ?? []);
		const excludeVariants = new Set(options?.excludeVariants ?? []);
		const labelToCoord = new Map<
			string,
			{ role: string; variant: string; isDefault: boolean }
		>();

		for (const role of Object.keys(palette)) {
			if (excludeRoles.has(role)) continue;
			const scale = palette[role];
			for (const variant of Object.keys(scale)) {
				if (excludeVariants.has(variant)) continue;
				const raw = scale[variant];
				if (
					typeof raw !== 'object' ||
					raw === null ||
					!('space' in (raw as object))
				) {
					continue;
				}
				const isDefault = variant === 'DEFAULT';
				const entry: TokenEntry = {
					role: options?.roleNames?.[role] ?? role,
					variant: options?.variantNames?.[variant] ?? variant,
					isDefault,
					value: '',
				};
				labelToCoord.set(toFlatKey(entry, sep), {
					role,
					variant,
					isDefault,
				});
			}
		}

		for (const { name } of this.standaloneTokens) {
			const coord = labelToCoord.get(name);
			if (!coord) continue;
			const suggestion = coord.isDefault
				? `${coord.role}.DEFAULT`
				: `${coord.role}.${coord.variant}`;
			throw new Error(
				`addToken("${name}") collides with a generated token.\n` +
					`Did you mean addToken("${suggestion}") to change the palette?`,
			);
		}
	}

	private resolveStandaloneTokens(
		themeType: 'light' | 'dark',
		palette: HextimatePalette,
		colorFormat: HextimateFormatOptions['colors'],
	): TokenEntry[] {
		return this.standaloneTokens.map(({ name, value }) => {
			const color = this.resolveTokenValue(value, themeType, palette);
			return {
				role: name,
				variant: 'DEFAULT',
				isDefault: true,
				value: serializeColor(color, colorFormat ?? 'hex'),
			};
		});
	}

	private resolveTokenValue(
		value: TokenValue,
		themeType: 'light' | 'dark',
		palette: HextimatePalette,
	): Color {
		if (
			typeof value === 'object' &&
			value !== null &&
			!Array.isArray(value) &&
			'light' in value &&
			'dark' in value
		) {
			const themeValue = themeType === 'light' ? value.light : value.dark;
			return this.resolveTokenSingle(themeValue, palette, themeType);
		}

		return this.resolveTokenSingle(
			value as DerivedToken | ColorInput,
			palette,
			themeType,
		);
	}

	private resolveTokenSingle(
		value: DerivedToken | ColorInput,
		palette: HextimatePalette,
		themeType: 'light' | 'dark',
	): Color {
		if (this.isDerivedToken(value)) {
			return this.resolveDerivedToken(value, palette, themeType);
		}
		return parse(value);
	}

	private isDerivedToken(
		value: DerivedToken | ColorInput,
	): value is DerivedToken {
		return (
			typeof value === 'object' &&
			value !== null &&
			!Array.isArray(value) &&
			'from' in value
		);
	}

	private resolveDerivedToken(
		token: DerivedToken,
		palette: HextimatePalette,
		themeType: 'light' | 'dark',
		resolving?: Set<string>,
	): Color {
		const [role, variant = 'DEFAULT'] = token.from.split('.');
		const scale = palette[role];

		let sourceColor: ColorInput | undefined;

		if (scale) {
			sourceColor = scale[variant];
			if (!sourceColor) {
				throw new Error(
					`Unknown variant "${variant}" in token reference "${token.from}"`,
				);
			}
		} else {
			const standalone = this.standaloneTokens.find((t) => t.name === role);
			if (!standalone) {
				throw new Error(
					`Unknown role "${role}" in token reference "${token.from}"`,
				);
			}
			const seen = resolving ?? new Set<string>();
			if (seen.has(role)) {
				throw new Error(`Circular token reference detected: "${token.from}"`);
			}
			seen.add(role);
			sourceColor = this.resolveTokenValueWithChain(
				standalone.value,
				themeType,
				palette,
				seen,
			);
		}

		const oklch = convert(parse(sourceColor), 'oklch');

		let emphasisOffset = 0;
		if (token.emphasis) {
			// Determine contrast direction for this theme:
			// In light mode, more contrast = darker (negative L), so emphasis > 0 → L decreases.
			// In dark mode, more contrast = lighter (positive L), so emphasis > 0 → L increases.
			// This works for both surface (background-like) and accent roles because
			// we use the theme direction, not the role's foreground direction.
			const contrastDirection = themeType === 'light' ? -1 : 1;
			emphasisOffset = token.emphasis * contrastDirection;
		}

		return {
			...oklch,
			l: Math.max(
				0,
				Math.min(1, oklch.l + (token.lightness ?? 0) + emphasisOffset),
			),
			c: Math.max(0, oklch.c + (token.chroma ?? 0)),
			h: wrapHue(oklch.h + (token.hue ?? 0)),
		};
	}

	private resolveTokenValueWithChain(
		value: TokenValue,
		themeType: 'light' | 'dark',
		palette: HextimatePalette,
		resolving: Set<string>,
	): Color {
		if (
			typeof value === 'object' &&
			value !== null &&
			!Array.isArray(value) &&
			'light' in value &&
			'dark' in value
		) {
			const themeValue = themeType === 'light' ? value.light : value.dark;
			return this.resolveTokenSingleWithChain(
				themeValue,
				palette,
				themeType,
				resolving,
			);
		}
		return this.resolveTokenSingleWithChain(
			value as DerivedToken | ColorInput,
			palette,
			themeType,
			resolving,
		);
	}

	private resolveTokenSingleWithChain(
		value: DerivedToken | ColorInput,
		palette: HextimatePalette,
		themeType: 'light' | 'dark',
		resolving: Set<string>,
	): Color {
		if (this.isDerivedToken(value)) {
			return this.resolveDerivedToken(value, palette, themeType, resolving);
		}
		return parse(value);
	}

	private getSideVariantsFor(
		variantName: string,
		pins?: ThemePins,
	): string[] | null {
		if (this.weakSideVariants.includes(variantName)) {
			return this.weakSideVariants;
		}
		if (this.strongSideVariants.includes(variantName)) {
			return this.strongSideVariants;
		}

		const surface = this.surfaceForegroundRoles().surface;
		const sampleRole = Object.keys(this.lightPalette).find((r) => {
			const rolePins = pins?.get(r);
			return (
				r !== surface &&
				!rolePins?.has('DEFAULT') &&
				!rolePins?.has('foreground') &&
				!rolePins?.has(variantName)
			);
		});
		if (!sampleRole) return null;

		const scale = this.lightPalette[sampleRole];
		if (!scale[variantName]) return null;

		const defaultOKLCH = convert(parse(scale.DEFAULT), 'oklch');
		const edgeOKLCH = convert(parse(scale[variantName]), 'oklch');
		const foregroundOKLCH = convert(parse(scale.foreground), 'oklch');

		const isTowardForeground =
			Math.sign(edgeOKLCH.l - defaultOKLCH.l) ===
			Math.sign(foregroundOKLCH.l - defaultOKLCH.l);

		return isTowardForeground ? this.strongSideVariants : this.weakSideVariants;
	}

	private redistributeAllScales(
		sideVariants: readonly string[],
		pins?: ThemePins,
	): void {
		const isStrongSide = sideVariants === this.strongSideVariants;

		const totalVariants =
			this.weakSideVariants.length + this.strongSideVariants.length;
		const rawShift = this.options.hueShift ?? 0;
		const clampedShift = clampHueShift(rawShift, totalVariants);
		const hueShiftPerStep = isStrongSide ? clampedShift : -clampedShift;
		const contrastTarget =
			resolveContrastRatio(this.options.minContrastRatio) + CONTRAST_MARGIN;

		for (const role of Object.keys(this.lightPalette)) {
			const rolePins = pins?.get(role);
			if (
				rolePins &&
				(rolePins.has('DEFAULT') ||
					rolePins.has('foreground') ||
					sideVariants.some((variant) => rolePins.has(variant)))
			)
				continue;
			for (const [palette, themeType] of [
				[this.lightPalette, 'light'],
				[this.darkPalette, 'dark'],
			] as const) {
				const scale = palette[role];
				const defaultOKLCH = convert(parse(scale.DEFAULT), 'oklch');
				const foregroundOKLCH = convert(parse(scale.foreground), 'oklch');

				// Determine sideDirection per-role by observing where existing
				// variants on this side actually sit relative to DEFAULT.
				// This is necessary because surface colors move opposite to accent
				// colors (surface weak = darker in light mode, accent weak = lighter).
				const existingVariant = sideVariants.find((v) => scale[v]);
				let sideDirection: number;
				if (existingVariant) {
					const existingL = convert(parse(scale[existingVariant]), 'oklch').l;
					sideDirection =
						Math.sign(existingL - defaultOKLCH.l) ||
						(themeType === 'light' ? 1 : -1);
				} else {
					const contrastDirection = themeType === 'light' ? -1 : 1;
					sideDirection = isStrongSide ? contrastDirection : -contrastDirection;
				}

				const foregroundDirection = Math.sign(
					foregroundOKLCH.l - defaultOKLCH.l,
				);
				const isTowardForeground = sideDirection === foregroundDirection;

				// Find the outermost variant's current distance from DEFAULT.
				let outermostDelta = 0;
				for (const v of sideVariants) {
					if (!scale[v]) continue;
					const vL = convert(parse(scale[v]), 'oklch').l;
					const d = Math.abs(vL - defaultOKLCH.l);
					if (d > outermostDelta) outermostDelta = d;
				}

				let maxDelta: number;
				if (isTowardForeground) {
					const boundaryL = findContrastBoundaryLightness(
						parse(scale.DEFAULT),
						parse(scale.foreground),
						contrastTarget,
					);
					const boundaryDelta =
						boundaryL !== null ? Math.abs(defaultOKLCH.l - boundaryL) : 0;
					// Use the outermost variant's position, but clamp to the
					// contrast boundary so the edge always satisfies contrast.
					maxDelta = Math.min(outermostDelta, boundaryDelta);
				} else {
					const gamutBound = sideDirection > 0 ? 1 : 0;
					const boundaryDelta = Math.min(
						Math.abs(gamutBound - defaultOKLCH.l),
						0.2,
					);
					maxDelta = Math.min(outermostDelta, boundaryDelta);
				}

				this.redistributeVariants(
					scale,
					sideVariants,
					defaultOKLCH,
					maxDelta * sideDirection,
					hueShiftPerStep,
					foregroundOKLCH,
					contrastTarget,
					rolePins,
				);
			}
		}
	}

	/**
	 * Distributes variants evenly between DEFAULT and the lightness boundary.
	 * Uses (i+1)/(n+1) spacing so variants never sit exactly at the boundary,
	 * preserving AAA contrast margin.
	 */
	private redistributeVariants(
		scale: ColorScale,
		sideVariants: readonly string[],
		defaultOKLCH: OKLCH,
		totalDelta: number,
		hueShiftPerStep = 0,
		foregroundOKLCH?: OKLCH,
		contrastTarget?: number,
		rolePins?: ReadonlySet<string>,
	): void {
		if (sideVariants.length < 1) return;

		// Best approximation of pre-gamut-mapping chroma.
		const sourceChroma = Math.max(
			...Object.entries(scale)
				.filter(([k]) => k !== 'foreground' && !rolePins?.has(k))
				.map(([, v]) => convert(parse(v), 'oklch').c),
		);

		const n = sideVariants.length;

		const sorted = [...sideVariants].sort((a, b) => {
			const aL = Math.abs(convert(parse(scale[a]), 'oklch').l - defaultOKLCH.l);
			const bL = Math.abs(convert(parse(scale[b]), 'oklch').l - defaultOKLCH.l);
			return aL - bL;
		});

		for (let i = 0; i < n; i++) {
			const variantName = sorted[i];
			let newL = defaultOKLCH.l + ((i + 1) / (n + 1)) * totalDelta;
			const newH = wrapHue(defaultOKLCH.h + hueShiftPerStep * (i + 1));
			let variant: OKLCH = {
				...defaultOKLCH,
				l: Math.max(0, Math.min(1, newL)),
				c: sourceChroma,
				h: newH,
			};

			if (
				hueShiftPerStep !== 0 &&
				foregroundOKLCH &&
				contrastTarget &&
				calculateContrast(variant, foregroundOKLCH) < contrastTarget
			) {
				const direction = foregroundOKLCH.l < variant.l ? 1 : -1;
				let lo = direction === 1 ? variant.l : 0;
				let hi = direction === 1 ? 1 : variant.l;
				for (let j = 0; j < 20; j++) {
					const mid = (lo + hi) / 2;
					const test = { ...variant, l: mid };
					if (calculateContrast(test, foregroundOKLCH) >= contrastTarget) {
						if (direction === 1) hi = mid;
						else lo = mid;
					} else {
						if (direction === 1) lo = mid;
						else hi = mid;
					}
				}
				newL = (lo + hi) / 2;
				variant = { ...variant, l: Math.max(0, Math.min(1, newL)) };
			}

			scale[variantName] = variant;
		}
	}

	private recomputeBetweenVariants(pins?: ThemePins): void {
		for (const bv of this.betweenVariants) {
			for (const [palette, mode] of [
				[this.lightPalette, 'light'],
				[this.darkPalette, 'dark'],
			] as const) {
				for (const role of Object.keys(palette)) {
					if (pins?.get(role)?.has(bv.name)) continue;
					const scale = palette[role];
					scale[bv.name] = this.constrainThemeVariant(
						pins,
						role,
						scale,
						mode,
						this.computeBetweenVariant(scale, ...bv.refs),
					);
				}
			}
		}
	}

	private computeBeyondVariant(scale: ColorScale, edge: string): Color {
		const edgeColor = convert(parse(scale[edge]), 'oklch');
		const defaultColor = convert(parse(scale.DEFAULT), 'oklch');

		const delta = edgeColor.l - defaultColor.l;
		const newL = Math.max(0, Math.min(1, edgeColor.l + delta));

		return { ...edgeColor, l: newL };
	}

	private computeBetweenVariant(
		scale: ColorScale,
		variantA: string,
		variantB: string,
	): OKLCH {
		const colorA = convert(parse(scale[variantA]), 'oklch');
		const colorB = convert(parse(scale[variantB]), 'oklch');

		const midL = (colorA.l + colorB.l) / 2;
		const midC = (colorA.c + colorB.c) / 2;
		// Shortest-arc hue interpolation
		const hueDiff = ((colorB.h - colorA.h + 540) % 360) - 180;
		const midH = wrapHue(colorA.h + hueDiff / 2);

		return { ...colorA, l: midL, c: midC, h: midH };
	}

	private resolvedOptions(): HextimateStyleOptions {
		return { ...this.options } as HextimateStyleOptions;
	}
}
