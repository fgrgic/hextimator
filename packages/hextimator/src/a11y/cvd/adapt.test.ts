import { describe, expect, it } from 'bun:test';
import { convert } from '../../convert';
import { calculateContrast } from '../../generate/utils';
import { hextimate } from '../../hextimate';
import { parse } from '../../parse';
import { daltonize, daltonizeColor } from './adapt';
import { type CVDType, simulateCVD } from './matrices';

describe('daltonize', () => {
	it('returns the original color at severity 0', () => {
		const rgb: [number, number, number] = [0.5, 0.3, 0.1];
		const result = daltonize(rgb, 'deuteranopia', 0);
		expect(result).toEqual([0.5, 0.3, 0.1]);
	});

	it('corrected colors are more distinguishable under simulation', () => {
		const red: [number, number, number] = [0.8, 0.1, 0.1];
		const green: [number, number, number] = [0.1, 0.8, 0.1];

		// Simulate how a deuteranope sees the originals
		const simRed = simulateCVD(red, 'deuteranopia', 1);
		const simGreen = simulateCVD(green, 'deuteranopia', 1);
		const origSimDist = Math.hypot(
			simRed[0] - simGreen[0],
			simRed[1] - simGreen[1],
			simRed[2] - simGreen[2],
		);

		// Daltonize, then simulate — should be more distinguishable
		const corrRed = daltonize(red, 'deuteranopia', 1);
		const corrGreen = daltonize(green, 'deuteranopia', 1);
		const simCorrRed = simulateCVD(corrRed, 'deuteranopia', 1);
		const simCorrGreen = simulateCVD(corrGreen, 'deuteranopia', 1);
		const corrSimDist = Math.hypot(
			simCorrRed[0] - simCorrGreen[0],
			simCorrRed[1] - simCorrGreen[1],
			simCorrRed[2] - simCorrGreen[2],
		);

		expect(corrSimDist).toBeGreaterThan(origSimDist);
	});

	it('partial severity produces weaker correction', () => {
		const rgb: [number, number, number] = [0.8, 0.2, 0.1];
		const full = daltonize(rgb, 'protanopia', 1);
		const half = daltonize(rgb, 'protanopia', 0.5);

		// Half correction should be between original and full
		const fullDist = Math.hypot(
			full[0] - rgb[0],
			full[1] - rgb[1],
			full[2] - rgb[2],
		);
		const halfDist = Math.hypot(
			half[0] - rgb[0],
			half[1] - rgb[1],
			half[2] - rgb[2],
		);
		expect(halfDist).toBeLessThan(fullDist);
	});

	it('clamps output to valid range', () => {
		const rgb: [number, number, number] = [1, 0, 0];
		const result = daltonize(rgb, 'deuteranopia', 1);
		for (const c of result) {
			expect(c).toBeGreaterThanOrEqual(0);
			expect(c).toBeLessThanOrEqual(1);
		}
	});
});

describe('daltonizeColor', () => {
	it('returns OKLCH', () => {
		const result = daltonizeColor(parse('#ff6600'), 'deuteranopia');
		expect(result.space).toBe('oklch');
	});

	it('preserves alpha', () => {
		const color = {
			space: 'srgb' as const,
			r: 255,
			g: 100,
			b: 0,
			alpha: 0.5,
		};
		const result = daltonizeColor(color, 'protanopia');
		expect(result.alpha).toBe(0.5);
	});
});

describe('adaptPalette', () => {
	const types: CVDType[] = [
		'protanopia',
		'deuteranopia',
		'tritanopia',
		'achromatopsia',
	];
	const brands = [
		'#3a86ff',
		'#ff6600',
		'#22c55e',
		'#a855f7',
		'#eab308',
		'#0f172a',
		'#808080',
		'oklch(0.9 0.15 20)',
	];
	const statusRoles = ['positive', 'caution', 'negative'];

	type Modes = Record<'light' | 'dark', Record<string, string>>;
	const output = (
		brand: string,
		steps: (b: ReturnType<typeof hextimate>) => unknown,
	): Modes => {
		const builder = hextimate(brand);
		steps(builder);
		return builder.format({ as: 'object', colors: 'oklch' }) as Modes;
	};

	const minStatusDistance = (tokens: Record<string, string>): number => {
		const labs = statusRoles.map((r) => convert(parse(tokens[r]), 'oklab'));
		let min = Infinity;
		for (let i = 0; i < labs.length; i++) {
			for (let j = i + 1; j < labs.length; j++) {
				const [a, b] = [labs[i], labs[j]];
				min = Math.min(min, Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b));
			}
		}
		return min;
	};

	it('keeps status fills apart as seen with the deficiency', () => {
		for (const type of types) {
			for (const brand of brands) {
				const after = output(brand, (b) => b.adaptFor(type).simulate(type));
				for (const mode of ['light', 'dark'] as const) {
					expect(minStatusDistance(after[mode])).toBeGreaterThan(0.05);
				}
			}
		}
	});

	it('keeps foreground contrast', () => {
		for (const type of types) {
			for (const brand of brands) {
				const before = output(brand, () => {});
				const after = output(brand, (b) => b.adaptFor(type));
				for (const mode of ['light', 'dark'] as const) {
					for (const role of ['accent', 'surface', ...statusRoles]) {
						for (const [bg, fg] of [
							['', '-foreground'],
							['-strong', '-foreground'],
							['-weak', '-foreground'],
							['', '-foreground-weak'],
						]) {
							const contrast = (tokens: Record<string, string>) =>
								calculateContrast(
									parse(tokens[`${role}${bg}`]),
									parse(tokens[`${role}${fg}`]),
								);
							expect(contrast(after[mode])).toBeGreaterThanOrEqual(
								Math.min(contrast(before[mode]) * 0.995, 7),
							);
						}
					}
				}
			}
		}
	});

	it('keeps variant lightness steps for achromatopsia', () => {
		for (const brand of brands) {
			const before = output(brand, () => {});
			const after = output(brand, (b) => b.adaptFor('achromatopsia'));
			for (const mode of ['light', 'dark'] as const) {
				for (const role of statusRoles) {
					for (const variant of ['strong', 'weak']) {
						const step = (tokens: Record<string, string>) =>
							convert(parse(tokens[`${role}-${variant}`]), 'oklch').l -
							convert(parse(tokens[role]), 'oklch').l;
						expect(step(after[mode])).toBeCloseTo(step(before[mode]), 3);
					}
				}
			}
		}
	});

	it('scales with severity and does nothing at zero', () => {
		const original = output('#3a86ff', () => {});
		expect(output('#3a86ff', (b) => b.adaptFor('achromatopsia', 0))).toEqual(
			original,
		);

		const movement = (severity: number) => {
			const adapted = output('#3a86ff', (b) =>
				b.adaptFor('achromatopsia', severity),
			);
			let total = 0;
			for (const role of statusRoles) {
				total += Math.abs(
					convert(parse(adapted.light[role]), 'oklch').l -
						convert(parse(original.light[role]), 'oklch').l,
				);
			}
			return total;
		};
		expect(movement(0.5)).toBeGreaterThan(0);
		expect(movement(0.5)).toBeLessThan(movement(1));
	});
});
