import { describe, expect, it } from 'bun:test';
import { convert } from '../convert';
import {
	type HextimateStyleOptions,
	hextimate,
	type RoleStyle,
} from '../index';
import { parse } from '../parse';

const roles = [
	'accent',
	'positive',
	'negative',
	'caution',
	'fixed',
	'derived',
] as const;

function palette(
	style: HextimateStyleOptions,
	role?: RoleStyle,
	surface?: RoleStyle,
) {
	return hextimate('#888', {
		style,
		roles: {
			surface: { generate: 'surface', style: surface },
			accent: { generate: 'accent', style: role },
			positive: { generate: 'positive', style: role },
			negative: { generate: 'negative', style: role },
			caution: { generate: 'caution', style: role },
			fixed: { color: '#888', style: role },
			source: { color: '#888', style: { minChroma: 0 } },
			derived: { from: 'source', style: role },
		},
	}).format({ as: 'object', colors: 'oklch' });
}

describe('role style inheritance', () => {
	for (const mode of ['light', 'dark'] as const) {
		const read = (result: ReturnType<typeof palette>, name: string) =>
			convert(parse((result[mode] as Record<string, string>)[name]), 'oklch');
		it(`applies theme and mode chroma caps to every fill in ${mode} mode`, () => {
			const limits = { minChroma: 0.1, maxChroma: 0.03 };
			for (const style of [limits, { [mode]: limits }]) {
				const result = palette(style);
				for (const role of roles)
					expect(read(result, role).c).toBeCloseTo(0.03, 4);
			}
		});
		it(`inherits surface minimum and accepts zero in ${mode} mode`, () => {
			const limits = { minChroma: 0.01, surfaceMaxChroma: 0.02 };
			for (const style of [limits, { [mode]: limits }]) {
				expect(read(palette(style), 'surface').c).toBeCloseTo(0.01, 4);
				expect(
					read(palette(style, undefined, { minChroma: 0 }), 'surface').c,
				).toBeCloseTo(0, 4);
			}
		});
		for (const key of [
			'minChroma',
			'maxChroma',
			'baseLightness',
			'baseLightnessRange',
		] as const) {
			it(`resolves ${key} in theme, theme mode, role and role mode order for ${mode} fills`, () => {
				const chroma = key === 'minChroma' || key === 'maxChroma';
				const values = chroma
					? [0.02, 0.04, 0.06, 0]
					: [0.81, 0.83, 0.85, 0.87];
				const setting = (value: number): RoleStyle =>
					key === 'baseLightnessRange'
						? { baseLightnessRange: [value, value] }
						: { [key]: value };
				const theme = {
					...(key === 'maxChroma' ? { minChroma: 0.1 } : {}),
					...setting(values[0]),
				};
				const scoped = { ...theme, [mode]: setting(values[1]) };
				const role = setting(values[2]);
				const build = (style: HextimateStyleOptions, override?: RoleStyle) =>
					palette(
						{ ...style, surfaceMaxChroma: 0.1 },
						override,
						chroma ? override : undefined,
					);
				const results = [
					build(theme),
					build(scoped),
					build(scoped, role),
					build(scoped, { ...role, [mode]: setting(values[3]) }),
				];
				for (const [i, result] of results.entries()) {
					for (const name of chroma ? [...roles, 'surface'] : roles)
						expect(read(result, name)[chroma ? 'c' : 'l']).toBeCloseTo(
							values[i],
							3,
						);
				}
			});
		}
		it(`keeps surface anchors independent and respects ${mode} surface overrides`, () => {
			const theme = {
				baseLightness: 0.8,
				baseLightnessRange: [0.75, 0.85] as const,
				surfaceMaxChroma: 0.08,
				minChroma: 0.02,
			};
			const baseline = mode === 'light' ? 0.97 : 0.2;
			expect(read(palette(theme), 'surface').l).toBeCloseTo(baseline, 4);
			const anchor = mode === 'light' ? 0.94 : 0.23;
			const adjusted = palette(theme, undefined, {
				baseLightness: baseline,
				[mode]: { baseLightness: anchor },
			});
			expect(read(adjusted, 'surface').l).toBeCloseTo(anchor, 4);
			const l = mode === 'light' ? 0.91 : 0.26;
			const result = palette(theme, undefined, {
				baseLightness: baseline,
				minChroma: 0.05,
				[mode]: { baseLightnessRange: [l, l], maxChroma: 0.03 },
			});
			expect(read(result, 'surface').l).toBeCloseTo(l, 4);
			expect(read(result, 'surface').c).toBeCloseTo(0.03, 4);
		});
	}
});
