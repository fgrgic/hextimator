import { describe, expect, test } from 'bun:test';
import {
	mkdtempSync,
	readFileSync,
	rmdirSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { renderOutput } from './cli';
import { baseTheme, hextimate, type ThemeDefinition } from './index';

/**
 * Mapping from every HextimateStyleOptions key to its CLI flag.
 * When you add a new style option, add it here — the test will
 * verify the flag exists in cli.ts and is documented in llms.txt.
 */
const GENERATION_OPTION_TO_CLI_FLAG: Record<string, string | null> = {
	surfaceColor: 'surface-color',
	surfaceHueShift: 'surface-hue-shift',
	hueShift: 'hue-shift',
	surfaceMaxChroma: 'surface-max-chroma',
	foregroundMaxChroma: 'fg-max-chroma',
	baseLightnessRange: 'base-lightness-range',
	light: 'light-lightness', // light.baseLightness exposed as --light-lightness
	dark: 'dark-lightness', // dark.baseLightness exposed as --dark-lightness
	minContrastRatio: 'min-contrast',
	invertDarkModeSurfaceAccent: 'invert-dark',
	semanticColors: 'positive', // exposed as --positive, --negative, --caution
	semanticColorRanges: null, // not exposed in CLI (advanced, rarely used)
};

/**
 * Mapping from every HextimateFormatOptions key to its CLI flag.
 */
const FORMAT_OPTION_TO_CLI_FLAG: Record<string, string | null> = {
	as: 'format',
	theme: 'theme',
	colors: 'colors',
	separator: 'separator',
	keyPrefix: 'key-prefix',
	darkMode: 'dark-mode',
	selector: 'selector',
	roleNames: null, // exposed only via presets in CLI
	variantNames: null, // exposed only via presets in CLI
	excludeRoles: null, // exposed only via presets in CLI
	excludeVariants: null, // exposed only via presets in CLI
};

/**
 * Builder methods that should be documented in llms.txt.
 */
const BUILDER_METHODS = [
	'addRole',
	'addVariant',
	'addToken',
	'preset',
	'simulate',
	'adaptFor',
	'fork',
	'format',
];

const cliSource = readFileSync(resolve(__dirname, 'cli.ts'), 'utf-8');
const llmsTxt = readFileSync(resolve(__dirname, '../llms.txt'), 'utf-8');

function extractParseArgsOptions(source: string): string[] {
	const optionsBlock = source.match(/options:\s*\{([\s\S]*?)\}\s*,?\s*\}\);/);
	if (!optionsBlock) return [];
	const matches = optionsBlock[1].matchAll(/(?:'([^']+)'|(\w+)):\s*\{[^}]*\}/g);
	return [...matches].map((m) => m[1] ?? m[2]);
}

const cliFlags = extractParseArgsOptions(cliSource);

/** Meta flags that don't map to API options and don't need llms.txt docs */
const META_FLAGS = new Set(['help', 'version']);

describe('CLI ↔ API sync', () => {
	for (const [option, flag] of Object.entries(GENERATION_OPTION_TO_CLI_FLAG)) {
		if (flag === null) continue;
		test(`style option "${option}" has CLI flag --${flag}`, () => {
			expect(cliFlags).toContain(flag);
		});
	}

	for (const [option, flag] of Object.entries(FORMAT_OPTION_TO_CLI_FLAG)) {
		if (flag === null) continue;
		test(`format option "${option}" has CLI flag --${flag}`, () => {
			expect(cliFlags).toContain(flag);
		});
	}
});

describe('llms.txt ↔ CLI sync', () => {
	for (const flag of cliFlags) {
		if (META_FLAGS.has(flag)) continue;
		test(`CLI flag --${flag} is documented in llms.txt`, () => {
			expect(llmsTxt).toContain(`--${flag}`);
		});
	}
});

describe('llms.txt ↔ builder sync', () => {
	for (const method of BUILDER_METHODS) {
		test(`builder method .${method}() is documented in llms.txt`, () => {
			expect(llmsTxt).toContain(`.${method}(`);
		});
	}
});

describe('CLI json output is not double-encoded', () => {
	test('--theme both yields nested objects, not escaped JSON strings', () => {
		const out = renderOutput(hextimate('#3366cc'), { as: 'json' }, 'both');
		const parsed = JSON.parse(out);
		expect(typeof parsed.light).toBe('object');
		expect(typeof parsed.dark).toBe('object');
		expect(typeof parsed.light.accent).toBe('string');
		// A second decode of a value must fail — proving it isn't a JSON string.
		expect(() => JSON.parse(parsed.light)).toThrow();
	});

	test('--theme light yields a flat object', () => {
		const parsed = JSON.parse(
			renderOutput(hextimate('#3366cc'), { as: 'json' }, 'light'),
		);
		expect(typeof parsed.accent).toBe('string');
		expect(parsed.light).toBeUndefined();
	});
});

describe('CLI stylesheet theme filtering', () => {
	test('--theme dark emits dark tokens at the root', () => {
		const builder = hextimate('#3366cc');
		const output = renderOutput(builder, { as: 'css', theme: 'dark' }, 'dark');
		const dark = builder.format({ as: 'object' }).dark;
		expect(output).toContain(`--surface: ${dark.surface};`);
		expect(output).not.toContain('@media');
	});
});

test('--theme-file applies the recipe, honors defaults and accepts overrides', () => {
	const dir = mkdtempSync(join(tmpdir(), 'hextimator-'));
	const path = join(dir, 'theme.json');
	const output = join(dir, 'theme.css');
	const color = '#6366f1';
	const theme = {
		...baseTheme,
		roles: { ...baseTheme.roles, cta: { color: '#ee2244' } },
		format: { as: 'json', colors: 'hsl', theme: 'dark', separator: '_' },
	} satisfies ThemeDefinition;
	const run = (...args: string[]) =>
		Bun.spawnSync([
			process.execPath,
			resolve(__dirname, 'cli.ts'),
			color,
			'--theme-file',
			path,
			...args,
		]);

	try {
		const missing = run();
		expect(missing.exitCode).toBe(1);
		expect(missing.stderr.toString()).toContain(
			`Cannot read theme file "${path}"`,
		);

		writeFileSync(path, '{');
		const invalid = run();
		expect(invalid.exitCode).toBe(1);
		expect(invalid.stderr.toString()).toContain(
			`Invalid JSON in theme file "${path}"`,
		);

		writeFileSync(path, JSON.stringify(theme));
		const defaults = run();
		expect(defaults.exitCode).toBe(0);
		const builder = hextimate(color, theme);
		expect(JSON.parse(defaults.stdout.toString())).toEqual(
			builder.format({ as: 'object' }).dark,
		);

		const overridden = run(
			'--format',
			'css',
			'--theme',
			'light',
			'--colors',
			'hex',
			'-o',
			output,
		);
		expect(overridden.exitCode).toBe(0);
		expect(readFileSync(output, 'utf8')).toBe(
			`${builder.format({ as: 'css', theme: 'light', colors: 'hex' })}\n`,
		);
	} finally {
		rmSync(path, { force: true });
		rmSync(output, { force: true });
		rmdirSync(dir);
	}
});
