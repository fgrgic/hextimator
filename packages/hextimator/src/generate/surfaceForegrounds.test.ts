import { describe, expect, it } from 'bun:test';
import { convert } from '../convert';
import { format } from '../format';
import { hextimate } from '../hextimate';
import { parse } from '../parse';
import type { ColorFormat, ColorInput } from '../types';
import { generate } from './generate';
import { calculateContrast } from './utils';

const FOREGROUND_ROLES = ['accent', 'positive', 'negative', 'caution'];

const seeds = [
	'#0000ff',
	'#ffff00',
	'#ff0000',
	'#00ff00',
	'#ff6600',
	'#800080',
	'#00cccc',
	'#111111',
	'#eeeeee',
	'oklch(0.7 0.4 30)',
	'#ff660033',
];
const formats: ColorFormat[] = ['hex', 'rgb', 'hsl', 'oklch', 'p3'];
const SURFACES = ['surface', 'surface-weak', 'surface-strong'];

const cssColor = (value: string) => {
	const color = parse(value);
	// HSL parsing normalizes percentages, while conversion expects 0-100.
	return color.space === 'hsl'
		? { ...color, s: color.s * 100, l: color.l * 100 }
		: color;
};
const minSurfaceContrast = (palette: Record<string, string>, token: string) =>
	Math.min(
		...SURFACES.map((surface) =>
			calculateContrast(cssColor(palette[token]), cssColor(palette[surface])),
		),
	);

describe('surface foregrounds for roles', () => {
	for (const seed of seeds) {
		for (const target of [4.5, 7]) {
			for (const colors of formats) {
				it(`${seed}, ${target}:1, ${colors}: meet the target on every surface`, () => {
					const result = hextimate(seed)
						.style({ minContrastRatio: target })
						.format({ as: 'object', colors });
					for (const palette of [result.light, result.dark])
						for (const role of FOREGROUND_ROLES)
							expect(
								minSurfaceContrast(palette, `surface-foreground-${role}`),
							).toBeGreaterThanOrEqual(target);
				});
			}
		}
	}

	it('keeps the role hue and chroma', () => {
		const result = hextimate('#ff6600').format({
			as: 'object',
			colors: 'oklch',
		});
		for (const palette of [result.light, result.dark]) {
			const fill = convert(parse(palette.negative), 'oklch');
			const text = convert(
				parse(palette['surface-foreground-negative']),
				'oklch',
			);
			expect(Math.abs(((text.h - fill.h + 540) % 360) - 180)).toBeLessThan(1);
			expect(text.c).toBeGreaterThan(0.03);
		}
	});

	it('leaves every existing token unchanged', () => {
		const result = hextimate('#ff6600').format({ as: 'object' });
		for (const theme of ['light', 'dark'] as const) {
			const existing = format(generate(parse('#ff6600'), theme), {
				as: 'object',
			}) as Record<string, string>;
			for (const [name, value] of Object.entries(existing))
				expect(result[theme][name]).toBe(value);
		}
	});

	it('recomputes against final surface overrides', () => {
		const builder = hextimate('#ff6600');
		const before = builder.format({ as: 'object' });
		const result = builder
			.addToken('surface.weak', { light: '#cccccc', dark: '#444444' })
			.format({ as: 'object' });
		for (const theme of ['light', 'dark'] as const) {
			expect(result[theme]['surface-foreground-negative']).not.toBe(
				before[theme]['surface-foreground-negative'],
			);
			expect(
				minSurfaceContrast(result[theme], 'surface-foreground-negative'),
			).toBeGreaterThanOrEqual(7);
		}
	});

	it('keeps direct overrides through fork and style changes', () => {
		const result = hextimate('#ff6600')
			.addToken('surface.foreground-negative', '#123456')
			.fork()
			.style({ minContrastRatio: 'AA' })
			.format({ as: 'object' });
		expect(result.light['surface-foreground-negative']).toBe('#123456');
		expect(result.dark['surface-foreground-negative']).toBe('#123456');
	});

	it('lets standalone tokens reference them', () => {
		const result = hextimate('#ff6600')
			.addToken('error-label', { from: 'surface.foreground-negative' })
			.format({ as: 'object' });
		expect(result.light['error-label']).toBe(
			result.light['surface-foreground-negative'],
		);
	});

	it('uses the strongest available contrast when the target is unreachable', () => {
		const result = hextimate('#ff6600')
			.style({ minContrastRatio: 21 })
			.format({ as: 'object' });
		for (const palette of [result.light, result.dark])
			expect(
				minSurfaceContrast(palette, 'surface-foreground-negative'),
			).toBeGreaterThan(10);
	});

	it('emits Tailwind colors under the surface-foreground name', () => {
		const css = hextimate('#ff6600').format({
			as: 'tailwind-css',
			roleNames: { surface: 'base' },
		});
		expect(css).toContain('--color-base-foreground-negative:');
	});
});

describe('surface anchors', () => {
	it('chooses role text against the final pinned surfaces in both themes', () => {
		const builder = hextimate('#6366F1').style({
			light: { surfaceColor: { color: '#fff', anchor: 'strong' } },
			dark: { surfaceColor: { color: '#000', anchor: 'strong' } },
		});
		for (const tier of ['DEFAULT', 'strong', 'weak']) {
			builder.addToken(`surface.${tier}`, { light: '#000', dark: '#fff' });
		}
		const result = builder.format({ as: 'object' });
		for (const palette of [result.light, result.dark]) {
			for (const role of FOREGROUND_ROLES) {
				expect(
					minSurfaceContrast(palette, `surface-foreground-${role}`),
				).toBeGreaterThanOrEqual(7);
			}
		}
	});

	it('keeps CSS HSL anchors equivalent to hex and numeric HSL inputs', () => {
		const strong = (color: ColorInput) =>
			hextimate('#6366F1')
				.style({ surfaceColor: { color, anchor: 'strong' } })
				.format({ as: 'object' }).light['surface-strong'];
		expect(strong('hsl(0 100% 95%)')).toBe(strong('#ffe5e5'));
		expect(strong('hsla(0, 100%, 90%, 1)')).toBe(strong('#ffcccc'));
		expect(strong({ space: 'hsl', h: 0, s: 100, l: 90, alpha: 1 })).toBe(
			strong('#ffcccc'),
		);
	});

	it('moves a borderline anchor only in formats that lose contrast', () => {
		const builder = hextimate('#6366F1')
			.style({
				surfaceColor: { color: '#e25ee8', anchor: 'weak' },
				minContrastRatio: 'AAA',
			})
			.addToken('page', { from: 'surface.weak' });
		const palette = builder.format({ as: 'object', colors: 'oklch' }).light;
		expect(palette.page).toBe(palette['surface-weak']);
		for (const token of [
			'surface-foreground',
			'surface-foreground-weak',
			...FOREGROUND_ROLES.map((role) => `surface-foreground-${role}`),
		]) {
			expect(
				calculateContrast(
					parse(palette[token]),
					parse(palette['surface-weak']),
				),
			).toBeGreaterThanOrEqual(7);
		}
		expect(
			builder.format({ as: 'object', colors: 'oklch-raw' }).light.page,
		).toBe(palette.page.slice(6, -1));
		expect(builder.format({ as: 'object' }).light.page).toBe('#e25ee8');
	});

	for (const anchor of ['DEFAULT', 'strong', 'weak'] as const) {
		for (const target of [20, 21]) {
			it(`${anchor} allows every tier to reach ${target}:1`, () => {
				const result = hextimate('#6366F1')
					.style({
						surfaceColor: {
							color: target === 20 ? '#888888' : '#ff0000',
							anchor,
						},
						minContrastRatio: target,
					})
					.format({ as: 'object', colors: target === 20 ? 'hex' : 'oklch' });
				for (const palette of [result.light, result.dark]) {
					for (const token of [
						'surface-foreground',
						...FOREGROUND_ROLES.map((role) => `surface-foreground-${role}`),
					]) {
						expect(minSurfaceContrast(palette, token)).toBeGreaterThanOrEqual(
							target,
						);
					}
				}
			});
		}
		for (const target of [4.5, 7]) {
			for (const colors of formats)
				it(`${anchor} meets ${target}:1 after ${colors} formatting`, () => {
					const result = hextimate('#6366F1')
						.style({
							surfaceColor: { color: '#ff0000', anchor },
							minContrastRatio: target,
						})
						.format({ as: 'object', colors });
					const key = anchor === 'DEFAULT' ? 'surface' : `surface-${anchor}`;
					for (const palette of [result.light, result.dark]) {
						if (target === 7 && colors === 'hex')
							expect(palette[key]).not.toBe('#ff0000');
						for (const token of [
							'surface-foreground',
							...FOREGROUND_ROLES.map((role) => `surface-foreground-${role}`),
						])
							expect(minSurfaceContrast(palette, token)).toBeGreaterThanOrEqual(
								target,
							);
						for (const tier of ['surface', key])
							expect(
								calculateContrast(
									cssColor(palette[tier]),
									cssColor(palette['surface-foreground-weak']),
								),
							).toBeGreaterThanOrEqual(target);
					}
				});
		}
	}
	it('keeps feasible per-theme extremes', () => {
		const result = hextimate('#6366F1')
			.style({
				light: { surfaceColor: { color: '#fff', anchor: 'strong' } },
				dark: { surfaceColor: { color: '#000', anchor: 'strong' } },
			})
			.format({ as: 'object' });
		expect(result.light['surface-strong']).toBe('#ffffff');
		expect(result.dark['surface-strong']).toBe('#000000');
	});
	it('moves the full tinted scale and respects explicit caps', () => {
		const tinted = (anchor: 'strong' | 'DEFAULT', surfaceMaxChroma?: number) =>
			hextimate('#6366F1')
				.style({ surfaceColor: { color: '#FFE5E5', anchor }, surfaceMaxChroma })
				.format({ as: 'object' }).light;
		const base = tinted('DEFAULT');
		const strong = tinted('strong');
		expect(base.surface).toBe('#ffe5e5');
		expect(strong['surface-strong']).toBe('#ffe5e5');
		for (const tier of SURFACES) expect(base[tier]).not.toBe(strong[tier]);
		expect(
			convert(parse(tinted('strong', 0)['surface-strong']), 'oklch').c,
		).toBeLessThan(0.001);
	});
	it('preserves plain inputs and inverted dark output', () => {
		const plain = hextimate('#6366F1')
			.style({ surfaceColor: '#FFE5E5' })
			.format({ as: 'object' });
		expect(plain.light.surface).toBe('#fcf3f3');
		expect(plain.dark.surface).toBe('#1a1414');
		const inverted = hextimate('#6366F1')
			.style({ surfaceColor: '#FFE5E5', invertDarkModeSurfaceAccent: true })
			.format({ as: 'object' });
		expect(
			hextimate('#6366F1')
				.style({
					surfaceColor: { color: '#FFE5E5', anchor: 'weak' },
					invertDarkModeSurfaceAccent: true,
				})
				.format({ as: 'object' }).dark,
		).toEqual(inverted.dark);
	});

	it('resolves each target independently and honors explicit pins', () => {
		const builder = hextimate('#6366F1').style({
			surfaceColor: { color: '#ff0000', anchor: 'weak' },
			light: { minContrastRatio: 'AA' },
			dark: { minContrastRatio: 'AAA' },
		});
		const result = builder.format({ as: 'object' });
		expect(result.light['surface-weak']).toBe('#ff0000');
		expect(
			minSurfaceContrast(result.dark, 'surface-foreground'),
		).toBeGreaterThanOrEqual(7);
		expect(
			builder.addToken('surface.weak', '#ff0000').format({ as: 'object' }).dark[
				'surface-weak'
			],
		).toBe('#ff0000');
	});
});
