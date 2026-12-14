import { describe, expect, it } from 'bun:test';
import { convert } from '../convert';
import { hextimate } from '../index';
import { parse } from '../parse';
import type { ColorInput } from '../types';
import { generate } from './generate';
import { calculateContrast } from './utils';

/**
 * Helper: compute WCAG contrast ratio between two ColorInput values.
 */
function contrast(a: ColorInput, b: ColorInput) {
	return calculateContrast(parse(a), parse(b));
}

/**
 * A spread of input colors that cover very different hues / lightness extremes.
 * Tests run against every color to ensure the guarantees are hue-independent.
 */
const TEST_COLORS = [
	'#0000ff', // blue  – perceptually very dark
	'#ffff00', // yellow – perceptually very light
	'#ff0000', // red
	'#00ff00', // green
	'#ff6600', // orange
	'#800080', // purple – mid-range
	'#00cccc', // teal
	'#111111', // near-black
	'#eeeeee', // near-white
] as const;

const THEME_TYPES = ['light', 'dark'] as const;

const MIN_CONTRAST = 7; // WCAG AAA

// ──────────────────────────────────────────────
// 1. Contrast: every non-foreground variant ≥ 7 with the foreground
// ──────────────────────────────────────────────
describe('contrast: all variants meet AAA with foreground', () => {
	for (const color of TEST_COLORS) {
		for (const theme of THEME_TYPES) {
			it(`${color} – ${theme}`, () => {
				const result = hextimate(color).format({ as: 'object', colors: 'hex' });
				const palette = result[theme] as Record<string, string>;

				const roleScales = groupByRole(palette);

				for (const [role, scale] of Object.entries(roleScales)) {
					const fg = scale.foreground;
					if (!fg) continue;

					for (const [variant, value] of Object.entries(scale)) {
						if (variant.startsWith('foreground')) continue;
						const cr = contrast(value, fg);
						if (cr < MIN_CONTRAST) {
							throw new Error(
								`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} theme for ${color}`,
							);
						}
					}
				}
			});
		}
	}
});

// ──────────────────────────────────────────────
// 1b. foreground-weak: meets the target against DEFAULT, and is softer
//     (never more contrast) than foreground.
// ──────────────────────────────────────────────
describe('foreground-weak: still meets target vs DEFAULT and is softer than foreground', () => {
	for (const color of TEST_COLORS) {
		for (const theme of THEME_TYPES) {
			it(`${color} – ${theme}`, () => {
				const result = hextimate(color).format({ as: 'object', colors: 'hex' });
				const palette = result[theme] as Record<string, string>;
				const roleScales = groupByRole(palette);

				for (const [role, scale] of Object.entries(roleScales)) {
					const base = scale.DEFAULT;
					const fg = scale.foreground;
					const fgWeak = scale['foreground-weak'];
					if (!base || !fg || !fgWeak) continue;

					const weakVsBase = contrast(fgWeak, base);
					const fgVsBase = contrast(fg, base);

					if (weakVsBase < MIN_CONTRAST) {
						throw new Error(
							`${role}.foreground-weak (${fgWeak}) vs DEFAULT (${base}) = ${weakVsBase.toFixed(2)} < ${MIN_CONTRAST} in ${theme} for ${color}`,
						);
					}
					if (weakVsBase > fgVsBase + 1e-6) {
						throw new Error(
							`${role}.foreground-weak should not out-contrast foreground: weak ${weakVsBase.toFixed(2)} > fg ${fgVsBase.toFixed(2)} in ${theme} for ${color}`,
						);
					}
				}
			});
		}
	}
});

// ──────────────────────────────────────────────
// 2. Adding extra variants still meets AAA
// ──────────────────────────────────────────────
describe('contrast: added variants still meet AAA with foreground', () => {
	for (const color of TEST_COLORS) {
		for (const theme of THEME_TYPES) {
			it(`${color} – ${theme} (from strong + between)`, () => {
				const result = hextimate(color)
					.addVariant('stronger', { from: 'strong' })
					.addVariant('weaker', { from: 'weak' })
					.addVariant('mid', { between: ['DEFAULT', 'strong'] })
					.format({ as: 'object', colors: 'hex' });

				const palette = result[theme] as Record<string, string>;
				const roleScales = groupByRole(palette);

				for (const [role, scale] of Object.entries(roleScales)) {
					const fg = scale.foreground;
					if (!fg) continue;

					for (const [variant, value] of Object.entries(scale)) {
						if (variant.startsWith('foreground')) continue;
						const cr = contrast(value, fg);
						if (cr < MIN_CONTRAST) {
							throw new Error(
								`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} theme for ${color}`,
							);
						}
					}
				}
			});
		}
	}
});

// ──────────────────────────────────────────────
// 3. Strong is closer to foreground than weak (perceptual ordering)
//    Strong moves toward the foreground, weak moves away. We verify
//    this by comparing OKLCH lightness distances to the foreground.
// ──────────────────────────────────────────────
describe('lightness ordering: strong has more contrast with surface than weak', () => {
	for (const color of TEST_COLORS) {
		for (const theme of THEME_TYPES) {
			it(`${color} – ${theme}`, () => {
				const builder = hextimate(color);
				const result = builder.format({ as: 'object', colors: 'hex' });
				const palette = result[theme] as Record<string, string>;
				const roleScales = groupByRole(palette);

				const baseL = convert(parse(palette.surface), 'oklch').l;

				for (const [role, scale] of Object.entries(roleScales)) {
					if (role === 'surface') continue;
					if (
						!scale.strong ||
						!scale.weak ||
						!scale.DEFAULT ||
						!scale.foreground
					)
						continue;

					const strongL = convert(parse(scale.strong), 'oklch').l;
					const weakL = convert(parse(scale.weak), 'oklch').l;

					const strongDistToBase = Math.abs(strongL - baseL);
					const weakDistToBase = Math.abs(weakL - baseL);
					// Small slack for FP and edge cases where input-derived L makes strong/weak
					// nearly equidistant from surface.
					const slack = 0.005;
					if (strongDistToBase + slack < weakDistToBase) {
						throw new Error(
							`${role}: strong (dist=${strongDistToBase.toFixed(4)}) should have more contrast with surface than weak (dist=${weakDistToBase.toFixed(4)}) in ${theme} for ${color}`,
						);
					}
				}
			});
		}
	}
});

// ──────────────────────────────────────────────
// 4. addToken: value is independent of main input color
// ──────────────────────────────────────────────
describe('addToken: value does not change with input color', () => {
	it('explicit color token stays the same across different inputs', () => {
		const tokenColor = '#cc3366';

		const results = TEST_COLORS.map((color) =>
			hextimate(color)
				.addToken('brand', tokenColor)
				.format({ as: 'object', colors: 'hex' }),
		);

		const firstLight = (results[0].light as Record<string, string>).brand;
		const firstDark = (results[0].dark as Record<string, string>).brand;

		for (const result of results.slice(1)) {
			expect((result.light as Record<string, string>).brand).toBe(firstLight);
			expect((result.dark as Record<string, string>).brand).toBe(firstDark);
		}
	});

	it('derived token referencing a fixed role stays the same across inputs', () => {
		const roleColor = '#22aa44';

		const results = TEST_COLORS.map((color) =>
			hextimate(color)
				.addRole('fixed', roleColor)
				.addToken('fixedBright', { from: 'fixed.DEFAULT', lightness: 0.05 })
				.format({ as: 'object', colors: 'hex' }),
		);

		const firstLight = (results[0].light as Record<string, string>).fixedBright;
		const firstDark = (results[0].dark as Record<string, string>).fixedBright;

		for (const result of results.slice(1)) {
			expect((result.light as Record<string, string>).fixedBright).toBe(
				firstLight,
			);
			expect((result.dark as Record<string, string>).fixedBright).toBe(
				firstDark,
			);
		}
	});
});

// ──────────────────────────────────────────────
// 5. addRole: role values are independent of main input color
// ──────────────────────────────────────────────
describe('addRole: values do not change with input color', () => {
	it('custom role produces identical scales regardless of input color', () => {
		const roleColor = '#3366cc';

		const results = TEST_COLORS.map((color) =>
			hextimate(color)
				.addRole('custom', roleColor)
				.format({ as: 'object', colors: 'hex' }),
		);

		const firstLight = extractRole(
			results[0].light as Record<string, string>,
			'custom',
		);
		const firstDark = extractRole(
			results[0].dark as Record<string, string>,
			'custom',
		);

		for (const result of results.slice(1)) {
			expect(
				extractRole(result.light as Record<string, string>, 'custom'),
			).toEqual(firstLight);
			expect(
				extractRole(result.dark as Record<string, string>, 'custom'),
			).toEqual(firstDark);
		}
	});
});

// ──────────────────────────────────────────────
// 6. addVariant: adds to all roles, but NOT to tokens
// ──────────────────────────────────────────────
describe('addVariant: applies to roles, not tokens', () => {
	it('new variant appears on every role', () => {
		const result = hextimate('#ff6600')
			.addVariant('stronger', { from: 'strong' })
			.format({ as: 'object', colors: 'hex' });

		const lightScales = groupByRole(result.light as Record<string, string>);

		const defaultRoles = [
			'surface',
			'accent',
			'positive',
			'negative',
			'caution',
		];

		for (const role of defaultRoles) {
			expect(lightScales[role]?.stronger).toBeDefined();
		}
	});

	it('new variant does NOT appear on standalone tokens', () => {
		const result = hextimate('#ff6600')
			.addToken('canvas', '#fafafa')
			.addVariant('stronger', { from: 'strong' })
			.format({ as: 'object', colors: 'hex' });

		const tokens = result.light as Record<string, string>;

		// Token "canvas" should exist as a flat value
		expect(tokens.canvas).toBeDefined();
		// But "canvas-stronger" should not
		expect(tokens['canvas-stronger']).toBeUndefined();
	});
});

// ──────────────────────────────────────────────
// 7. minContrastRatio option
// ──────────────────────────────────────────────
describe('minContrastRatio', () => {
	it('"AA" enforces 4.5 contrast with foreground', () => {
		for (const color of TEST_COLORS) {
			for (const theme of THEME_TYPES) {
				const result = hextimate(color)
					.style({ minContrastRatio: 'AA' })
					.format({
						as: 'object',
						colors: 'hex',
					});
				const palette = result[theme] as Record<string, string>;
				const roleScales = groupByRole(palette);

				for (const [role, scale] of Object.entries(roleScales)) {
					const fg = scale.foreground;
					if (!fg) continue;

					for (const [variant, value] of Object.entries(scale)) {
						if (variant.startsWith('foreground')) continue;
						const cr = contrast(value, fg);
						if (cr < 4.5) {
							throw new Error(
								`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} for ${color}`,
							);
						}
					}
				}
			}
		}
	});

	it('numeric value is respected', () => {
		for (const color of TEST_COLORS) {
			for (const theme of THEME_TYPES) {
				const result = hextimate(color).style({ minContrastRatio: 3 }).format({
					as: 'object',
					colors: 'hex',
				});
				const palette = result[theme] as Record<string, string>;
				const roleScales = groupByRole(palette);

				for (const [role, scale] of Object.entries(roleScales)) {
					const fg = scale.foreground;
					if (!fg) continue;

					for (const [variant, value] of Object.entries(scale)) {
						if (variant.startsWith('foreground')) continue;
						const cr = contrast(value, fg);
						if (cr < 3) {
							throw new Error(
								`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} for ${color}`,
							);
						}
					}
				}
			}
		}
	});

	it('defaults to AAA (7) when omitted', () => {
		const result = hextimate('#ff1414').format({
			as: 'object',
			colors: 'hex',
		});
		const palette = result.light as Record<string, string>;
		const roleScales = groupByRole(palette);

		for (const [role, scale] of Object.entries(roleScales)) {
			const fg = scale.foreground;
			if (!fg) continue;

			for (const [variant, value] of Object.entries(scale)) {
				if (variant.startsWith('foreground')) continue;
				const cr = contrast(value, fg);
				if (cr < 7) {
					throw new Error(
						`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} — should default to AAA`,
					);
				}
			}
		}
	});
});

// ──────────────────────────────────────────────
// 8. hueShift
// ──────────────────────────────────────────────
describe('hueShift: all variants still meet AAA with foreground', () => {
	const HUE_SHIFTS = [1, 5, 15, 30, 60, 120];

	for (const color of TEST_COLORS) {
		for (const theme of THEME_TYPES) {
			for (const shift of HUE_SHIFTS) {
				it(`${color} – ${theme} – hueShift: ${shift}`, () => {
					const result = hextimate(color).style({ hueShift: shift }).format({
						as: 'object',
						colors: 'hex',
					});
					const palette = result[theme] as Record<string, string>;
					const roleScales = groupByRole(palette);

					for (const [role, scale] of Object.entries(roleScales)) {
						const fg = scale.foreground;
						if (!fg) continue;

						for (const [variant, value] of Object.entries(scale)) {
							if (variant.startsWith('foreground')) continue;
							const cr = contrast(value, fg);
							if (cr < MIN_CONTRAST) {
								throw new Error(
									`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} theme for ${color} with hueShift: ${shift}`,
								);
							}
						}
					}
				});
			}
		}
	}
});

describe('hueShift: negative values flip direction', () => {
	for (const color of TEST_COLORS) {
		for (const theme of THEME_TYPES) {
			it(`${color} – ${theme} – hueShift: -10`, () => {
				const result = hextimate(color).style({ hueShift: -10 }).format({
					as: 'object',
					colors: 'hex',
				});
				const palette = result[theme] as Record<string, string>;
				const roleScales = groupByRole(palette);

				for (const [role, scale] of Object.entries(roleScales)) {
					const fg = scale.foreground;
					if (!fg) continue;

					for (const [variant, value] of Object.entries(scale)) {
						if (variant.startsWith('foreground')) continue;
						const cr = contrast(value, fg);
						if (cr < MIN_CONTRAST) {
							throw new Error(
								`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} theme for ${color} with hueShift: -10`,
							);
						}
					}
				}
			});
		}
	}
});

describe('hueShift: added variants still meet AAA', () => {
	const HUE_SHIFTS = [5, 20, 60];

	for (const color of TEST_COLORS) {
		for (const theme of THEME_TYPES) {
			for (const shift of HUE_SHIFTS) {
				it(`${color} – ${theme} – hueShift: ${shift} (from + between)`, () => {
					const result = hextimate(color)
						.style({ hueShift: shift })
						.addVariant('stronger', { from: 'strong' })
						.addVariant('weaker', { from: 'weak' })
						.addVariant('mid', { between: ['DEFAULT', 'strong'] })
						.format({ as: 'object', colors: 'hex' });

					const palette = result[theme] as Record<string, string>;
					const roleScales = groupByRole(palette);

					for (const [role, scale] of Object.entries(roleScales)) {
						const fg = scale.foreground;
						if (!fg) continue;

						for (const [variant, value] of Object.entries(scale)) {
							if (variant.startsWith('foreground')) continue;
							const cr = contrast(value, fg);
							if (cr < MIN_CONTRAST) {
								throw new Error(
									`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} theme for ${color} with hueShift: ${shift}`,
								);
							}
						}
					}
				});
			}
		}
	}
});

describe('hueShift: hue actually shifts between variants', () => {
	it('strong and weak have different hues from DEFAULT when hueShift > 0', () => {
		const result = hextimate('#6366f1').style({ hueShift: 10 }).format({
			as: 'object',
			colors: 'oklch',
		});

		for (const theme of THEME_TYPES) {
			const palette = result[theme] as Record<string, string>;
			const roleScales = groupByRole(palette);

			for (const role of ['accent', 'positive', 'negative', 'caution']) {
				const scale = roleScales[role];
				if (!scale?.DEFAULT || !scale.strong || !scale.weak) continue;

				const defaultH = parseOklchHue(scale.DEFAULT);
				const strongH = parseOklchHue(scale.strong);
				const weakH = parseOklchHue(scale.weak);

				// Strong shifts positive, weak shifts negative
				expect(strongH).not.toBeCloseTo(defaultH, 0);
				expect(weakH).not.toBeCloseTo(defaultH, 0);
				// Strong and weak shift in opposite directions
				const strongDiff = hueDiff(strongH, defaultH);
				const weakDiff = hueDiff(weakH, defaultH);
				expect(Math.sign(strongDiff)).not.toBe(Math.sign(weakDiff));
			}
		}
	});

	it('hueShift: 0 keeps all variants at the same hue', () => {
		const result = hextimate('#6366f1').style({ hueShift: 0 }).format({
			as: 'object',
			colors: 'oklch',
		});

		for (const theme of THEME_TYPES) {
			const palette = result[theme] as Record<string, string>;
			const roleScales = groupByRole(palette);

			for (const role of ['accent']) {
				const scale = roleScales[role];
				if (!scale?.DEFAULT || !scale.strong || !scale.weak) continue;

				const defaultH = parseOklchHue(scale.DEFAULT);
				const strongH = parseOklchHue(scale.strong);
				const weakH = parseOklchHue(scale.weak);

				expect(strongH).toBeCloseTo(defaultH, 0);
				expect(weakH).toBeCloseTo(defaultH, 0);
			}
		}
	});
});

describe('hueShift: clamping to 360/(n+1)', () => {
	it('extreme hueShift is clamped so palette stays bounded', () => {
		// With 2 default variants (strong, weak), max = 360/3 = 120
		const result = hextimate('#6366f1').style({ hueShift: 999 }).format({
			as: 'object',
			colors: 'oklch',
		});

		for (const theme of THEME_TYPES) {
			const palette = result[theme] as Record<string, string>;
			const roleScales = groupByRole(palette);

			for (const role of ['accent']) {
				const scale = roleScales[role];
				if (!scale?.DEFAULT || !scale.strong) continue;

				const defaultH = parseOklchHue(scale.DEFAULT);
				const strongH = parseOklchHue(scale.strong);

				// Shift should be clamped to 120 max
				const diff = Math.abs(hueDiff(strongH, defaultH));
				expect(diff).toBeLessThanOrEqual(121); // 120 + tolerance
			}
		}
	});

	it('clamping adjusts when more variants are added', () => {
		// When weaker is added (4 total variants), weak side uses max = 360/5 = 72
		const result = hextimate('#6366f1')
			.style({ hueShift: 200 })
			.addVariant('stronger', { from: 'strong' })
			.addVariant('weaker', { from: 'weak' })
			.format({ as: 'object', colors: 'oklch' });

		for (const theme of THEME_TYPES) {
			const palette = result[theme] as Record<string, string>;
			const roleScales = groupByRole(palette);

			for (const role of ['accent']) {
				const scale = roleScales[role];
				if (!scale?.DEFAULT || !scale.weak || !scale.weaker) continue;

				const defaultH = parseOklchHue(scale.DEFAULT);
				const weakH = parseOklchHue(scale.weak);
				const weakerH = parseOklchHue(scale.weaker);

				// Weak side was last redistributed with 4 total → max = 72 per step
				const weakDiff = Math.abs(hueDiff(weakH, defaultH));
				const weakerDiff = Math.abs(hueDiff(weakerH, defaultH));
				expect(weakDiff).toBeLessThanOrEqual(73);
				expect(weakerDiff).toBeLessThanOrEqual(145);
				// weaker should shift more than weak
				expect(weakerDiff).toBeGreaterThan(weakDiff - 1);
			}
		}
	});
});

// ──────────────────────────────────────────────
// 9. addToken error paths
// ──────────────────────────────────────────────
describe('addToken: error paths', () => {
	it('throws when referencing an unknown role', () => {
		expect(() =>
			hextimate('#ff6600').addToken('bad', { from: 'nonexistent' }).format(),
		).toThrow('Unknown role "nonexistent"');
	});

	it('throws when referencing an unknown variant', () => {
		expect(() =>
			hextimate('#ff6600')
				.addToken('bad', { from: 'accent.nonexistent' })
				.format(),
		).toThrow('Unknown variant "nonexistent"');
	});

	it('throws for unknown role with theme-split token', () => {
		expect(() =>
			hextimate('#ff6600')
				.addToken('bad', {
					light: { from: 'ghost.DEFAULT' },
					dark: { from: 'accent' },
				})
				.format(),
		).toThrow('Unknown role "ghost"');
	});
});

// ──────────────────────────────────────────────
// 9. addVariant: invalid between references
// ──────────────────────────────────────────────
describe('addVariant: invalid between references', () => {
	it('throws when a between variant references a missing variant', () => {
		expect(() =>
			hextimate('#ff6600')
				.addVariant('mid', { between: ['DEFAULT', 'ghost'] })
				.format(),
		).toThrow();
	});
});

// ──────────────────────────────────────────────
// 10. End-to-end pipeline shape
// ──────────────────────────────────────────────
describe('end-to-end: output shape', () => {
	it('produces expected top-level roles by default', () => {
		const result = hextimate('#6366f1').format({ as: 'object', colors: 'hex' });

		for (const theme of ['light', 'dark'] as const) {
			const tokens = result[theme] as Record<string, string>;
			for (const role of [
				'accent',
				'surface',
				'positive',
				'negative',
				'caution',
			]) {
				expect(tokens[role]).toMatch(/^#[0-9a-f]{6}$/);
				expect(tokens[`${role}-strong`]).toMatch(/^#[0-9a-f]{6}$/);
				expect(tokens[`${role}-weak`]).toMatch(/^#[0-9a-f]{6}$/);
				expect(tokens[`${role}-foreground`]).toMatch(/^#[0-9a-f]{6}$/);
			}
		}
	});

	it('light and dark DEFAULT values differ for surface', () => {
		const result = hextimate('#6366f1').format({ as: 'object', colors: 'hex' });
		const light = result.light as Record<string, string>;
		const dark = result.dark as Record<string, string>;
		// Accent can match across themes when both use the same input L seed.
		expect(light.surface).not.toBe(dark.surface);
	});

	it('light accent-weak avoids pure white when the brand swatch is very light', () => {
		const light = hextimate('#c0ffee').format({ as: 'object', colors: 'hex' })
			.light as Record<string, string>;
		expect(light['accent-weak']).not.toBe('#ffffff');
	});

	it('accent matches brand-exact when the chip fits contrast and strong has enough OKLCH headroom', () => {
		const result = hextimate('#00bcd4').format({ as: 'object', colors: 'hex' });
		const light = result.light as Record<string, string>;
		expect(light.accent).toBe(light['brand-exact']);
	});

	it('accent nudges off brand-exact when the chip is too close to the contrast boundary for strong', () => {
		const light = hextimate('#056').format({ as: 'object', colors: 'hex' })
			.light as Record<string, string>;
		expect(light.accent).not.toBe(light['brand-exact']);
	});
});

// ──────────────────────────────────────────────
// 11. surfaceHueShift
// ──────────────────────────────────────────────
describe('surfaceHueShift: rotates surface hue relative to accent', () => {
	it('180 shifts surface hue ~180° from accent', () => {
		const accentHue = convert(parse('#ff6600'), 'oklch').h;
		const result = hextimate('#ff6600').style({ surfaceHueShift: 180 }).format({
			as: 'object',
			colors: 'oklch',
		});

		for (const theme of THEME_TYPES) {
			const palette = result[theme] as Record<string, string>;
			const baseH = parseOklchHue(palette.surface);
			const diff = Math.abs(hueDiff(baseH, accentHue));
			expect(diff).toBeGreaterThan(170);
			expect(diff).toBeLessThanOrEqual(180);
		}
	});

	it('30 shifts surface hue ~+30° from accent', () => {
		const accentHue = convert(parse('#ff6600'), 'oklch').h;
		const result = hextimate('#ff6600').style({ surfaceHueShift: 30 }).format({
			as: 'object',
			colors: 'oklch',
		});

		for (const theme of THEME_TYPES) {
			const palette = result[theme] as Record<string, string>;
			const baseH = parseOklchHue(palette.surface);
			const diff = hueDiff(baseH, accentHue);
			expect(Math.abs(diff - 30)).toBeLessThan(5);
		}
	});

	it('0 behaves the same as no surfaceHueShift', () => {
		const without = hextimate('#ff6600').format({
			as: 'object',
			colors: 'hex',
		});
		const withShift = hextimate('#ff6600')
			.style({ surfaceHueShift: 0 })
			.format({
				as: 'object',
				colors: 'hex',
			});

		expect(withShift.light).toEqual(without.light);
		expect(withShift.dark).toEqual(without.dark);
	});

	it('explicit surfaceColor takes precedence over surfaceHueShift', () => {
		const result = hextimate('#ff6600')
			.style({
				surfaceColor: '#0000ff',
				surfaceHueShift: 90,
			})
			.format({ as: 'object', colors: 'oklch' });

		const blueHue = convert(parse('#0000ff'), 'oklch').h;
		for (const theme of THEME_TYPES) {
			const palette = result[theme] as Record<string, string>;
			const baseH = parseOklchHue(palette.surface);
			const diff = Math.abs(hueDiff(baseH, blueHue));
			expect(diff).toBeLessThan(5);
		}
	});

	it('all shifts still meet AAA contrast', () => {
		const shifts = [30, 60, 90, 120, 150, 180, -30, -90, -180];

		for (const shift of shifts) {
			for (const color of TEST_COLORS) {
				for (const theme of THEME_TYPES) {
					const result = hextimate(color)
						.style({ surfaceHueShift: shift })
						.format({
							as: 'object',
							colors: 'hex',
						});
					const palette = result[theme] as Record<string, string>;
					const roleScales = groupByRole(palette);

					for (const [role, scale] of Object.entries(roleScales)) {
						const fg = scale.foreground;
						if (!fg) continue;

						for (const [variant, value] of Object.entries(scale)) {
							if (variant.startsWith('foreground')) continue;
							const cr = contrast(value, fg);
							if (cr < MIN_CONTRAST) {
								throw new Error(
									`${role}.${variant} (${value}) vs foreground (${fg}) = ${cr.toFixed(2)} in ${theme} for ${color} with surfaceHueShift: ${shift}`,
								);
							}
						}
					}
				}
			}
		}
	});
});

describe('baseLightnessRange and light anchor clamp', () => {
	it('light fills stop below the weakest surface', () => {
		const c = parse('#c0ffee');
		const p = generate(c, 'light');
		expect(convert(parse(p.accent.DEFAULT), 'oklch').l).toBeCloseTo(0.895, 5);
	});

	it('top-level baseLightnessRange widens light theme like light-only option', () => {
		const c = parse('#c0ffee');
		const top = generate(c, 'light', {
			baseLightnessRange: [0.4, 0.99],
		});
		const nested = generate(c, 'light', {
			light: { baseLightnessRange: [0.4, 0.99] },
		});
		expect(convert(parse(top.accent.DEFAULT), 'oklch').l).toBeCloseTo(
			convert(parse(nested.accent.DEFAULT), 'oklch').l,
			4,
		);
	});

	it('per-theme baseLightnessRange overrides global for that theme', () => {
		const c = parse('#c0ffee');
		const withOverride = generate(c, 'dark', {
			baseLightnessRange: [0.4, 0.99],
			dark: { baseLightnessRange: [0.2, 0.8] },
		});
		expect(convert(parse(withOverride.accent.DEFAULT), 'oklch').l).toBeCloseTo(
			0.8,
			2,
		);
	});
});

describe('ThemeAdjustments: surface, hue, and semantic overrides', () => {
	it('per-theme hueShift overrides top-level for that theme only', () => {
		const c = parse('#6366f1');
		const baseline = generate(c, 'light', { hueShift: 0 });
		const withLight = generate(c, 'light', {
			hueShift: 0,
			light: { hueShift: 22 },
		});
		const h0 = convert(parse(baseline.accent.strong), 'oklch').h;
		const h1 = convert(parse(withLight.accent.strong), 'oklch').h;
		expect(Math.abs(((h1 - h0 + 540) % 360) - 180)).toBeGreaterThan(8);

		const darkBaseline = generate(c, 'dark', { hueShift: 0 });
		const darkWithLightHueOnly = generate(c, 'dark', {
			hueShift: 0,
			light: { hueShift: 22 },
		});
		expect(convert(parse(darkBaseline.accent.strong), 'oklch').h).toBeCloseTo(
			convert(parse(darkWithLightHueOnly.accent.strong), 'oklch').h,
			3,
		);
	});

	it('per-theme semanticColors.positive overrides for that theme', () => {
		const c = parse('#6366f1');
		const custom = generate(c, 'light', {
			light: { semanticColors: { positive: '#15803d' } },
		});
		const plain = generate(c, 'light', {});
		expect(convert(parse(custom.positive.DEFAULT), 'oklch').h).not.toBeCloseTo(
			convert(parse(plain.positive.DEFAULT), 'oklch').h,
			0,
		);
	});

	it('semanticColors keep a gray value as given for a gray input', () => {
		const pal = generate(parse('#808080'), 'light', {
			semanticColors: { positive: '#808080' },
		});
		expect(convert(parse(pal.positive.DEFAULT), 'oklch').c).toBeLessThan(0.01);
	});

	it('per-theme surfaceColor overrides top-level for that theme', () => {
		const c = parse('#6366f1');
		const lightPal = generate(c, 'light', {
			surfaceColor: '#e5e5e5',
			dark: { surfaceColor: '#1a1a1a' },
		});
		const darkPal = generate(c, 'dark', {
			surfaceColor: '#e5e5e5',
			dark: { surfaceColor: '#1a1a1a' },
		});
		expect(convert(parse(lightPal.surface.DEFAULT), 'oklch').l).toBeGreaterThan(
			0.9,
		);
		expect(convert(parse(darkPal.surface.DEFAULT), 'oklch').l).toBeLessThan(
			0.25,
		);
	});
});

describe('semantic colors for gray inputs', () => {
	const RANGES = {
		positive: [140, 180],
		negative: [5, 30],
		caution: [45, 70],
	} as const;

	for (const color of ['#ffffff', '#000000', '#808080']) {
		for (const theme of THEME_TYPES) {
			it(`${color} – ${theme} gives distinct hues within their ranges`, () => {
				const pal = generate(parse(color), theme);
				expect(convert(parse(pal.accent.DEFAULT), 'oklch').c).toBeLessThan(
					0.01,
				);
				for (const [role, [lo, hi]] of Object.entries(RANGES)) {
					const scale = pal[role as keyof typeof RANGES];
					const { c, h } = convert(parse(scale.DEFAULT), 'oklch');
					expect(c).toBeGreaterThan(0.04);
					expect(h).toBeGreaterThanOrEqual(lo - 1);
					expect(h).toBeLessThanOrEqual(hi + 1);
					expect(
						contrast(scale.DEFAULT, scale.foreground),
					).toBeGreaterThanOrEqual(MIN_CONTRAST);
				}
			});
		}
	}

	it('keeps saturated input output unchanged', () => {
		const { light, dark } = hextimate('#ff0000').format({
			as: 'object',
			colors: 'hex',
		});
		for (const pal of [light, dark]) {
			expect(pal.positive).toBe('#00bda6');
			expect(pal.negative).toBe('#ff82a2');
			expect(pal.caution).toBe('#fb8a00');
		}
	});
});

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

/**
 * Group flat "role-variant" keys into { role: { variant: value } }.
 * DEFAULT variant has no suffix (just the role name).
 */
function groupByRole(
	flat: Record<string, string>,
): Record<string, Record<string, string>> {
	const out: Record<string, Record<string, string>> = {};

	// First pass: identify role names (keys with no "-" that also have
	// companion keys like "key-strong")
	const keys = Object.keys(flat);

	for (const key of keys) {
		const dashIdx = key.indexOf('-');
		if (dashIdx === -1) {
			// Could be a DEFAULT for a role, or a standalone token
			out[key] ??= {};
			out[key].DEFAULT = flat[key];
		} else {
			const role = key.slice(0, dashIdx);
			const variant = key.slice(dashIdx + 1);
			out[role] ??= {};
			out[role][variant] = flat[key];
		}
	}

	return out;
}

/**
 * Parse the hue value from an oklch() string like "oklch(0.5 0.1 270)".
 */
function parseOklchHue(oklchStr: string): number {
	const match = oklchStr.match(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s*\)/);
	return match ? Number.parseFloat(match[1]) : 0;
}

/**
 * Signed shortest-arc hue difference (b - a), range [-180, 180].
 */
function hueDiff(a: number, b: number): number {
	return ((a - b + 540) % 360) - 180;
}

/**
 * Extract all keys belonging to a role from a flat token map.
 */
function extractRole(
	flat: Record<string, string>,
	role: string,
): Record<string, string> {
	const out: Record<string, string> = {};
	for (const [key, value] of Object.entries(flat)) {
		if (key === role) {
			out.DEFAULT = value;
		} else if (key.startsWith(`${role}-`)) {
			out[key.slice(role.length + 1)] = value;
		}
	}
	return out;
}

describe('fill lightness and role styles', () => {
	it('separates all fills from every surface variant', () => {
		for (const brand of [
			'#000000',
			'#1a1a2e',
			'#ffffff',
			'#ffff00',
			'#00ffff',
		]) {
			for (const mode of THEME_TYPES) {
				const p = generate(parse(brand), mode);
				for (const role of ['accent', 'positive', 'negative', 'caution']) {
					for (const key of ['DEFAULT', 'strong', 'weak']) {
						const fill = convert(parse(p[role][key]), 'oklch').l;
						for (const surface of ['DEFAULT', 'strong', 'weak']) {
							const background = convert(parse(p.surface[surface]), 'oklch').l;
							expect(
								mode === 'dark' ? fill - background : background - fill,
							).toBeGreaterThanOrEqual(0.045 - 1e-8);
						}
					}
				}
			}
		}
	});

	it('keeps bright dark-mode accents up to L 0.9', () => {
		for (const [brand, expected] of [
			['#ffffff', '#dedede'],
			['#ffff00', '#e8e800'],
			['#00ffff', '#00fdfd'],
		]) {
			expect(
				hextimate(brand).format({ as: 'object', colors: 'hex' }).dark.accent,
			).toBe(expected);
		}
	});

	it('merges role settings over theme modes independently for repeated generators', () => {
		const result = hextimate('#888888', {
			style: {
				baseLightness: 0.8,
				dark: { baseLightness: 0.85, maxChroma: 0.09 },
			},
			roles: {
				status: { generate: 'positive' },
				vivid: {
					generate: 'positive',
					style: {
						baseLightness: 0.77,
						minChroma: 0.12,
						dark: { baseLightnessRange: [0.82, 0.9] },
					},
				},
				neutral: { generate: 'negative', style: { minChroma: 0 } },
			},
		}).format({ as: 'object', colors: 'oklch' });
		for (const mode of THEME_TYPES) {
			const p = result[mode] as Record<string, string>;
			const read = (key: string) => convert(parse(p[key]), 'oklch');
			expect(read('status').l).toBeCloseTo(mode === 'dark' ? 0.85 : 0.8, 3);
			expect(read('status').c).toBeCloseTo(0.06, 3);
			expect(read('vivid').l).toBeCloseTo(mode === 'dark' ? 0.82 : 0.77, 3);
			expect(read('vivid').c).toBeCloseTo(mode === 'dark' ? 0.09 : 0.12, 3);
			expect(read('neutral').c).toBeCloseTo(0, 3);
		}
	});

	it('keeps custom surface variants in range and preserves foreground contrast', () => {
		for (const baseLightness of [0, 0.3, 0.35]) {
			const { dark } = hextimate('#000000', {
				roles: {
					surface: { generate: 'surface', style: { dark: { baseLightness } } },
					accent: { generate: 'accent' },
				},
			}).format({ as: 'object', colors: 'oklch' });
			const p = dark as Record<string, string>;
			for (const role of ['accent', 'surface']) {
				for (const suffix of ['', '-strong', '-weak']) {
					const fill = p[role + suffix];
					expect(convert(parse(fill), 'oklch').l).toBeGreaterThanOrEqual(0);
					expect(
						contrast(fill, p[`${role}-foreground`]),
					).toBeGreaterThanOrEqual(7);
				}
			}
		}
	});

	it('uses the declared surface for generated, fixed and derived roles', () => {
		const { dark } = hextimate('#000000', {
			roles: {
				brand: { generate: 'accent' },
				canvas: {
					generate: 'surface',
					style: { dark: { baseLightness: 0.25 } },
				},
				fixed: {
					color: '#000000',
					style: { dark: { baseLightness: 0.2, minChroma: 0.07 } },
				},
				copy: { from: 'fixed', style: { baseLightness: 0.2, maxChroma: 0.04 } },
			},
		}).format({ as: 'object', colors: 'oklch' });
		const read = (key: string) =>
			convert(parse((dark as Record<string, string>)[key]), 'oklch');
		expect(read('canvas').l).toBeCloseTo(0.25, 3);
		for (const key of ['brand', 'fixed', 'copy'])
			expect(read(key).l).toBeCloseTo(0.395, 3);
		expect(read('fixed').c).toBeCloseTo(0.07, 3);
		expect(read('copy').c).toBeCloseTo(0.04, 3);
	});
});

describe('role style boundaries', () => {
	it('keeps fills clear of the closest surface variant after hue shifts', () => {
		const style = { baseLightness: 0.9 };
		const { light } = hextimate('#f00', {
			style: { hueShift: 120 },
			roles: {
				canvas: {
					generate: 'surface',
					style: { baseLightness: 0.46, maxChroma: 0.2 },
				},
				accent: { generate: 'accent', style },
				fixed: { color: '#f00', style },
				derived: { from: 'fixed', style },
			},
		}).format({ as: 'object', colors: 'oklch' });
		const l = (name: string) =>
			convert(parse((light as Record<string, string>)[name]), 'oklch').l;
		const edge = Math.min(l('canvas'), l('canvas-strong'), l('canvas-weak'));
		for (const role of ['accent', 'fixed', 'derived']) {
			for (const suffix of ['', '-strong', '-weak']) {
				expect(edge - l(role + suffix)).toBeGreaterThanOrEqual(0.045 - 1e-8);
			}
		}
	});

	it('leaves fills unconstrained when the theme declares no surface', () => {
		const style = {
			light: { baseLightness: 0.9 },
			dark: { baseLightness: 0.2 },
		};
		const result = hextimate('#fff', {
			roles: {
				accent: { generate: 'accent', style },
				fixed: { color: '#fff', style },
				derived: { from: 'fixed', style },
			},
		}).format({ as: 'object', colors: 'oklch' });
		for (const mode of THEME_TYPES) {
			const p = result[mode] as Record<string, string>;
			for (const role of ['accent', 'fixed', 'derived']) {
				expect(convert(parse(p[role]), 'oklch').l).toBeCloseTo(
					style[mode].baseLightness,
					4,
				);
			}
		}
	});

	it('preserves fixed and derived scales for no-op chroma settings', () => {
		const build = (style?: { minChroma?: number; maxChroma?: number }) =>
			hextimate('#888', {
				roles: {
					source: { color: '#000' },
					fixed: { color: '#000', style },
					derived: { from: 'source', style },
				},
			}).format({ as: 'object', colors: 'oklch' });
		const baseline = build();
		expect(build({ minChroma: 0 })).toEqual(baseline);
		expect(build({ maxChroma: 0.2 })).toEqual(baseline);
	});

	it('caps surface chroma after applying the role minimum', () => {
		const result = hextimate('#888', {
			style: { surfaceMaxChroma: 0.01 },
			roles: {
				surface: {
					generate: 'surface',
					style: { minChroma: 0.1, dark: { maxChroma: 0.05 } },
				},
			},
		}).format({ as: 'object', colors: 'oklch' });
		for (const mode of THEME_TYPES) {
			const p = result[mode] as Record<string, string>;
			for (const key of ['surface', 'surface-strong', 'surface-weak']) {
				expect(convert(parse(p[key]), 'oklch').c).toBeCloseTo(
					mode === 'light' ? 0.01 : 0.05,
					4,
				);
			}
		}
	});

	it('reserves the fill gap at both surface lightness limits', () => {
		for (const baseLightness of [0, 1]) {
			const result = hextimate('#888', {
				roles: {
					surface: { generate: 'surface', style: { baseLightness } },
					accent: { generate: 'accent' },
					positive: { generate: 'positive' },
				},
			}).format({ as: 'object', colors: 'oklch' });
			for (const mode of THEME_TYPES) {
				const p = result[mode] as Record<string, string>;
				const lightness = (key: string) => convert(parse(p[key]), 'oklch').l;
				const edge = lightness('surface-weak');
				for (const role of ['accent', 'positive']) {
					for (const suffix of ['', '-strong', '-weak']) {
						const fill = lightness(role + suffix);
						expect(fill).toBeGreaterThanOrEqual(0);
						expect(fill).toBeLessThanOrEqual(1);
						expect(
							mode === 'light' ? edge - fill : fill - edge,
						).toBeGreaterThanOrEqual(0.045 - 1e-8);
					}
				}
			}
		}
	});

	it('isolates single-mode styles on fixed and derived roles', () => {
		const build = (mode?: 'light' | 'dark') => {
			const style = mode ? { [mode]: { minChroma: 0.1 } } : undefined;
			return hextimate('#888', {
				roles: {
					source: { color: '#000' },
					fixed: { color: '#000', style },
					derived: { from: 'source', style },
				},
			}).format({ as: 'object', colors: 'oklch' });
		};
		const baseline = build();
		for (const mode of THEME_TYPES) {
			const other = mode === 'light' ? 'dark' : 'light';
			const styled = build(mode);
			expect(styled[other]).toEqual(baseline[other]);
			for (const role of ['fixed', 'derived'])
				expect(styled[mode][role]).not.toEqual(baseline[mode][role]);
		}
	});
});
