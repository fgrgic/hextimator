import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { hextimate } from './index';
import * as presets from './presets';
import type { HextimatePreset } from './presets/types';
import type { ThemeDefinition } from './theme';
import type {
	ColorFormat,
	HextimateFormatOptions,
	HextimateStyleOptions,
} from './types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_VERSION: string = JSON.parse(
	readFileSync(join(__dirname, '..', 'package.json'), 'utf8'),
).version;

const AVAILABLE_PRESETS: Record<string, HextimatePreset> = {
	shadcn: presets.shadcn,
	mui: presets.mui,
	muted: presets.muted,
	vibrant: presets.vibrant,
	tinted: presets.tinted,
	bold: presets.bold,
};

const HELP = `
hextimator <color> [options]

Generate a perceptually uniform color palette from a single color.

Arguments:
  color                       Input color (quote hex values: '#ff6600')

Presets:
      --theme-file <path>     Load a saved ThemeDefinition JSON recipe
  -p, --preset <name>         Apply a preset (repeatable, applied in order):
                              Framework: shadcn, mui
                              Style:     muted, vibrant, tinted, bold

Format options:
  -f, --format <type>         css | object | tailwind | tailwind-css | scss | json  (default: css)
  -c, --colors <type>         hex | rgb | hsl | oklch | p3 and -raw variants        (default: hex)
  -t, --theme <type>          light | dark | both                                  (default: both)
      --dark-mode <strategy>  media | class | data-attribute | off  (css/tailwind-css only, default: media)
      --selector <css>        Root selector for css output                           (default: :root)
      --separator <char>      Token separator                                       (default: -)
      --key-prefix <str>      Prepend to keys (object/json only); use -- for CSS vars (default: empty)
      --exclude-role <name>   Omit a role from output (repeatable)
      --exclude-variant <name> Omit a variant from output (repeatable)

Style options:
      --surface-color <color>    Override surface/neutral color
      --surface-hue-shift <deg>  Rotate surface hue relative to accent
      --hue-shift <deg>       Per-variant hue shift in degrees
      --surface-max-chroma <n>   Max chroma for surface colors        (default: 0.01)
      --fg-max-chroma <n>     Max chroma for foreground colors     (default: 0.01)
      --light-lightness <n>   Light theme lightness 0-1            (default: from input OKLCH L)
      --light-base-lightness-range <min,max>  Clamp input/base L for light theme (default: 0.4,0.9)
      --light-max-chroma <n>  Light theme max chroma
      --dark-lightness <n>    Dark theme lightness 0-1             (default: from input OKLCH L)
      --dark-base-lightness-range <min,max> Clamp input/base L for dark theme (default: 0.2,0.8)
      --dark-max-chroma <n>   Dark theme max chroma
      --base-lightness-range <min,max>     Default clamp for both themes (overridden by per-theme flags)
      --min-contrast <value>  AAA | AA | <number>                  (default: AAA)
      --invert-dark           Swap surface/accent hues in dark mode   (requires --surface-color)

Semantic colors:
      --positive <color>      Override positive/success color      (default: auto green)
      --negative <color>      Override negative/error color        (default: auto red)
      --caution <color>       Override caution color               (default: auto amber)

CVD (color vision deficiency):
      --simulate <type>       Simulate CVD: protanopia | deuteranopia | tritanopia | achromatopsia
      --adapt <type>          Adapt palette for CVD type
      --cvd-severity <n>      CVD severity 0-1                     (default: 1)

Roles & variants (repeatable):
      --role <name>=<color>   Add a custom role
      --variant <spec>        from:    "name:from:edge"
                              between: "name:between:a,b"

Output:
  -o, --output <path>         Write to file instead of stdout
  -h, --help                  Show this help
  -v, --version               Show version

Examples:
  hextimator '#ff6600'
  hextimator '#ff6600' --format tailwind-css --colors oklch
  hextimator '#3366cc' --format json --theme light
  hextimator '#6366F1' --preset shadcn
  hextimator '#6366F1' --preset muted --preset shadcn
  hextimator '#6366F1' --preset shadcn --colors hsl-raw
  hextimator '#22aa44' --role cta=#ee2244 --variant hover:from:strong -o theme.css
  hextimator '#6A5ACD' --surface-color '#FEBA5D' --invert-dark
  hextimator '#ff6600' --simulate deuteranopia
  hextimator '#ff6600' --adapt deuteranopia --cvd-severity 0.8
`.trim();

function parseBaseLightnessRange(
	raw: string,
): readonly [number, number] | undefined {
	const parts = raw.trim().split(/\s*,\s*/);
	if (parts.length !== 2) return undefined;
	const lo = Number(parts[0]);
	const hi = Number(parts[1]);
	if (!Number.isFinite(lo) || !Number.isFinite(hi)) return undefined;
	return [lo, hi];
}

function readThemeFile(path: string): ThemeDefinition {
	let source: string;
	try {
		source = readFileSync(path, 'utf8');
	} catch (error) {
		throw new Error(
			`Cannot read theme file "${path}": ${error instanceof Error ? error.message : String(error)}`,
		);
	}

	let theme: unknown;
	try {
		theme = JSON.parse(source);
	} catch {
		throw new Error(`Invalid JSON in theme file "${path}".`);
	}
	if (!theme || typeof theme !== 'object' || Array.isArray(theme)) {
		throw new Error(
			`Expected a ThemeDefinition object in theme file "${path}".`,
		);
	}
	return theme as ThemeDefinition;
}

function runCli(): void {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			preset: { type: 'string', short: 'p', multiple: true },
			'theme-file': { type: 'string' },
			format: { type: 'string', short: 'f' },
			colors: { type: 'string', short: 'c' },
			theme: { type: 'string', short: 't' },
			'dark-mode': { type: 'string' },
			selector: { type: 'string' },
			separator: { type: 'string' },
			'key-prefix': { type: 'string' },
			'exclude-role': { type: 'string', multiple: true },
			'exclude-variant': { type: 'string', multiple: true },
			'surface-color': { type: 'string' },
			'surface-hue-shift': { type: 'string' },
			'hue-shift': { type: 'string' },
			'surface-max-chroma': { type: 'string' },
			'fg-max-chroma': { type: 'string' },
			'light-lightness': { type: 'string' },
			'light-base-lightness-range': { type: 'string' },
			'light-max-chroma': { type: 'string' },
			'dark-lightness': { type: 'string' },
			'dark-base-lightness-range': { type: 'string' },
			'dark-max-chroma': { type: 'string' },
			'base-lightness-range': { type: 'string' },
			'min-contrast': { type: 'string' },
			'invert-dark': { type: 'boolean' },
			positive: { type: 'string' },
			negative: { type: 'string' },
			caution: { type: 'string' },
			simulate: { type: 'string' },
			adapt: { type: 'string' },
			'cvd-severity': { type: 'string' },
			role: { type: 'string', multiple: true },
			variant: { type: 'string', multiple: true },
			output: { type: 'string', short: 'o' },
			help: { type: 'boolean', short: 'h' },
			version: { type: 'boolean', short: 'v' },
		},
	});

	if (values.help) {
		console.log(HELP);
		process.exit(0);
	}

	if (values.version) {
		console.log(PKG_VERSION);
		process.exit(0);
	}

	const color = positionals[0];
	if (!color) {
		console.error('Error: missing color argument. Run with --help for usage.');
		process.exit(1);
	}

	const styleOptions: HextimateStyleOptions = {};

	if (values['surface-color'])
		styleOptions.surfaceColor = values['surface-color'];
	if (values['surface-hue-shift'])
		styleOptions.surfaceHueShift = Number(values['surface-hue-shift']);
	if (values['hue-shift']) styleOptions.hueShift = Number(values['hue-shift']);
	if (values['surface-max-chroma'])
		styleOptions.surfaceMaxChroma = Number(values['surface-max-chroma']);
	if (values['fg-max-chroma'])
		styleOptions.foregroundMaxChroma = Number(values['fg-max-chroma']);

	if (
		values['light-lightness'] ||
		values['light-max-chroma'] ||
		values['light-base-lightness-range']
	) {
		styleOptions.light = {};
		if (values['light-lightness'])
			styleOptions.light.baseLightness = Number(values['light-lightness']);
		if (values['light-max-chroma'])
			styleOptions.light.maxChroma = Number(values['light-max-chroma']);
		if (values['light-base-lightness-range']) {
			const pair = parseBaseLightnessRange(
				values['light-base-lightness-range'],
			);
			if (pair) styleOptions.light.baseLightnessRange = pair;
		}
	}

	if (
		values['dark-lightness'] ||
		values['dark-max-chroma'] ||
		values['dark-base-lightness-range']
	) {
		styleOptions.dark = {};
		if (values['dark-lightness'])
			styleOptions.dark.baseLightness = Number(values['dark-lightness']);
		if (values['dark-max-chroma'])
			styleOptions.dark.maxChroma = Number(values['dark-max-chroma']);
		if (values['dark-base-lightness-range']) {
			const pair = parseBaseLightnessRange(values['dark-base-lightness-range']);
			if (pair) styleOptions.dark.baseLightnessRange = pair;
		}
	}

	if (values['base-lightness-range']) {
		const pair = parseBaseLightnessRange(values['base-lightness-range']);
		if (pair) styleOptions.baseLightnessRange = pair;
	}

	if (values['min-contrast']) {
		const mc = values['min-contrast'];
		if (mc === 'AAA' || mc === 'AA') {
			styleOptions.minContrastRatio = mc;
		} else {
			styleOptions.minContrastRatio = Number(mc);
		}
	}

	if (values['invert-dark']) {
		styleOptions.invertDarkModeSurfaceAccent = true;
	}

	const semanticColors: HextimateStyleOptions['semanticColors'] = {};
	if (values.positive) semanticColors.positive = values.positive;
	if (values.negative) semanticColors.negative = values.negative;
	if (values.caution) semanticColors.caution = values.caution;
	if (Object.keys(semanticColors).length > 0) {
		styleOptions.semanticColors = semanticColors;
	}

	const themeFile = values['theme-file'];
	const theme = themeFile === undefined ? undefined : readThemeFile(themeFile);
	const builder = hextimate(color, theme);
	let defaultFormat = theme?.format?.as;
	let defaultTheme = theme?.format?.theme;
	if (Object.keys(styleOptions).length > 0) {
		builder.style(styleOptions);
	}

	if (values.preset) {
		for (const name of values.preset) {
			const preset = AVAILABLE_PRESETS[name];
			if (!preset) {
				console.error(
					`Error: unknown preset "${name}". Available: ${Object.keys(
						AVAILABLE_PRESETS,
					).join(', ')}`,
				);
				process.exit(1);
			}
			builder.preset(preset);
			defaultFormat = preset.format?.as ?? defaultFormat;
			defaultTheme = preset.format?.theme ?? defaultTheme;
		}
	}

	if (values.role) {
		for (const r of values.role) {
			const eq = r.indexOf('=');
			if (eq === -1) {
				console.error(
					`Error: invalid --role "${r}". Expected format: name=color`,
				);
				process.exit(1);
			}
			builder.addRole(r.slice(0, eq), r.slice(eq + 1));
		}
	}

	if (values.variant) {
		for (const v of values.variant) {
			const parts = v.split(':');
			if (parts.length < 3) {
				console.error(
					`Error: invalid --variant "${v}". Expected "name:from:edge" or "name:between:a,b"`,
				);
				process.exit(1);
			}
			const [name, type, ref] = parts;
			if (type === 'from') {
				builder.addVariant(name, { from: ref });
			} else if (type === 'between') {
				const refs = ref.split(',');
				if (refs.length !== 2) {
					console.error(
						`Error: invalid --variant between spec "${v}". Expected "name:between:a,b"`,
					);
					process.exit(1);
				}
				builder.addVariant(name, { between: [refs[0], refs[1]] });
			} else {
				console.error(
					`Error: invalid --variant type "${type}". Expected "from" or "between"`,
				);
				process.exit(1);
			}
		}
	}

	const cvdSeverity = values['cvd-severity']
		? Number(values['cvd-severity'])
		: 1;

	if (values.simulate) {
		builder.simulate(
			values.simulate as
				| 'protanopia'
				| 'deuteranopia'
				| 'tritanopia'
				| 'achromatopsia',
			cvdSeverity,
		);
	}

	if (values.adapt) {
		builder.adaptFor(
			values.adapt as
				| 'protanopia'
				| 'deuteranopia'
				| 'tritanopia'
				| 'achromatopsia',
			cvdSeverity,
		);
	}

	const hasPreset = values.preset && values.preset.length > 0;
	const formatOptions: HextimateFormatOptions = {};
	const outputTheme =
		(values.theme as HextimateFormatOptions['theme']) ?? defaultTheme ?? 'both';
	formatOptions.theme = outputTheme;
	const outputFormat =
		(values.format as HextimateFormatOptions['as']) ||
		(defaultFormat ?? (hasPreset ? undefined : 'css'));
	if (outputFormat) formatOptions.as = outputFormat;
	if (values.colors) {
		formatOptions.colors = values.colors as ColorFormat;
	}
	if (values.separator) {
		formatOptions.separator = values.separator;
	}
	if (values['key-prefix'] !== undefined) {
		formatOptions.keyPrefix = values['key-prefix'];
	}
	if (values['exclude-role']?.length) {
		formatOptions.excludeRoles = values['exclude-role'];
	}
	if (values['exclude-variant']?.length) {
		formatOptions.excludeVariants = values['exclude-variant'];
	}
	if (values['dark-mode']) {
		const dm = values['dark-mode'];
		if (dm === 'off' || dm === 'false') {
			formatOptions.darkMode = false;
		} else if (dm === 'media' || dm === 'class' || dm === 'data-attribute') {
			formatOptions.darkMode = dm;
		} else {
			console.error(
				`Error: invalid --dark-mode "${dm}". Expected: media | class | data-attribute | off`,
			);
			process.exit(1);
		}
	}
	if (values.selector) {
		formatOptions.selector = values.selector;
	}

	const output = renderOutput(builder, formatOptions, outputTheme);

	if (values.output) {
		writeFileSync(values.output, `${output}\n`);
	} else {
		console.log(output);
	}
}

export function run(): void {
	try {
		runCli();
	} catch (err) {
		console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
		process.exit(1);
	}
}

/**
 * Builds the final text the CLI prints for a formatted palette.
 */
export function renderOutput(
	builder: ReturnType<typeof hextimate>,
	formatOptions: HextimateFormatOptions,
	themeFilter: string,
): string {
	if (formatOptions.as === 'json') formatOptions.as = 'object';

	const result = builder.format(formatOptions);
	if (typeof result === 'string') return result;
	if (themeFilter === 'light') return serialize(result.light);
	if (themeFilter === 'dark') return serialize(result.dark);
	return serialize({ light: result.light, dark: result.dark });
}

function serialize(value: unknown): string {
	if (typeof value === 'string') return value;
	return JSON.stringify(value, null, 2);
}

// Only run when invoked as the CLI entry, not when imported (e.g. by tests).
if (realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
	run();
}
