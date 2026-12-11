---
title: "Migration guide"
---

Breaking changes by release. See the [CHANGELOG](https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/CHANGELOG.md) for release notes and PR links.

## 0.15.x → 0.16.0

- The default positive range is now [140, 180]. Orange, yellow, violet and purple inputs get a greener `positive`. To keep the previous hues, set the old range:

```ts
hextimate("...").style({
  semanticColorRanges: {
    positive: [120, 180],
  },
});
```

- Gray and near-gray inputs now get muted green, red and amber semantic colors instead of gray.

## 0.14.x → 0.15.0: themes

`hextimate(accent, theme)` replaces presets, `fromConfig()`, and builder configuration. The old APIs still work but are deprecated:

- `fromConfig()` and `HextimateConfig`
- `.preset()` and `HextimatePreset`
- `.style()`, `.addRole()`, `.addVariant()`, `.addToken()`
- `format.roleNames`

Start from `baseTheme` to keep the default roles and tokens. A preset added to the default palette. A theme without `baseTheme` contains only what it declares.

### Built-in presets

```ts
// before
hextimate(color).preset(presets.shadcn).format();
hextimate(color).preset(presets.muted).preset(presets.shadcn).format();

// after
hextimate(color, themes.shadcn).format();
hextimate(color, { ...themes.shadcn, style: themes.muted.style }).format();
```

### Builder calls

```ts
// before
hextimate(color)
  .style({ minContrastRatio: "AA" })
  .addRole("cta", "#ee2244")
  .addRole("secondary", { from: "accent", hue: 180 })
  .addVariant("hover", { from: "strong" })
  .addToken("ring", { from: "accent" })
  .format({ roleNames: { accent: "brand" } });

// after
const { accent, ...roles } = baseTheme.roles;

const theme = {
  ...baseTheme,
  style: { minContrastRatio: "AA" },
  roles: {
    brand: accent,
    ...roles,
    cta: { color: "#ee2244" },
    secondary: { from: "brand", hue: 180 },
  },
  variants: [{ name: "hover", placement: { from: "strong" } }],
  tokens: [...baseTheme.tokens, { name: "ring", value: { from: "brand" } }],
} satisfies ThemeDefinition;

hextimate(color, theme).format();
```

| Before                           | After                                      |
| -------------------------------- | ------------------------------------------ |
| `.style(options)`                | `style: options`                           |
| `.addRole(name, color)`          | `roles: { [name]: { color } }`             |
| `.addRole(name, { from, ... })`  | `roles: { [name]: { from, ... } }`         |
| `.addVariant(name, placement)`   | `variants: [{ name, placement }]`          |
| `.addToken(name, value)`         | `tokens: [{ name, value }]`                |
| `format: { roleNames }`          | Rename the keys in `roles`                 |
| `.fork().style(options)`         | Spread the theme and change `style`        |

Renamed roles change references too. With `brand: accent`, use `{ from: "brand" }`, not `{ from: "accent" }`.

### Custom presets

Roles move from an array to an object. Everything else keeps its shape.

```ts
// before
const myPreset: HextimatePreset = {
  style: { surfaceHueShift: 180 },
  roles: [{ name: "cta", color: "#ee2244" }],
  tokens: [{ name: "border", value: { from: "surface", emphasis: 0.1 } }],
  format: { as: "css", roleNames: { surface: "background" } },
};

// after
const { surface, ...roles } = baseTheme.roles;

const myTheme = {
  ...baseTheme,
  style: { surfaceHueShift: 180 },
  roles: { background: surface, ...roles, cta: { color: "#ee2244" } },
  tokens: [
    ...baseTheme.tokens,
    { name: "border", value: { from: "background", emphasis: 0.1 } },
  ],
  format: { as: "css" },
} satisfies ThemeDefinition;
```

### `fromConfig()`

Store a theme next to the accent instead of a preset list:

```ts
// before
fromConfig({ color: tenant.color, presets: [presets.shadcn] }).format();

// after
hextimate(tenant.color, tenant.theme ?? themes.shadcn).format();
```

Themes are plain data, so stored configs round-trip through JSON the same way.

### Output differences

- Custom roles in a theme get colored text on the surface. `cta` adds `surface-foreground-cta`. Roles from `.addRole()` did not.
- Colored text names follow the role keys. Renaming `accent` to `brand` turns `surface-foreground-accent` into `surface-foreground-brand`.
- A theme applies roles, then variants, then tokens. A chain that added a token before a role, or a role that referenced a custom variant, needs a token instead.

### Tailwind

Custom role names need their own aliases. Generate them with `tailwindAliases(theme)`. See the [README](/tailwind/).

### React

The React components still take `style`, `presets`, and `configure`. No change is needed yet.

## 0.12.x → 0.13.0

If you overrode a generated token with a kebab key, use a dotted key instead so the write lands before derivation:

```ts
// before
.addToken("surface-strong", "#fafafa")

// after
.addToken("surface.strong", "#fafafa")
```

DEFAULT → `addToken("surface.DEFAULT", …)`. Search for `collides with a generated token` if you hit the error.

## 0.10.x → 0.11.0

- The `0.11.0` widens the default positive range to [120, 180]. If you see your themes look weird, limit the positive range to the previous [120, 160]. However, the wider range should improve the look of the generated themes.

```ts
hextimate("...").style({
  semanticColorRanges: {
    positive: [120, 160],
  },
});
```

## 0.9.x → 0.10.0

When `baseLightness` is not provided on `light` / `dark`, the library no longer uses fixed `0.7` (light) and `0.6` (dark). It anchors both themes to **the brand color's OKLCH lightness** (clamped separately for each theme). Explicit `light.baseLightness` / `dark.baseLightness` behave the same as before.

```ts
hextimate("...").style({
  light: { baseLightness: 0.7 },
  dark: { baseLightness: 0.6 },
});
```

**Semantic role:** `warning` → `caution`. Either search your repo for `warning` and replace where it referred to this role (`.style()` keys, CLI flag, CSS vars, Tailwind utilities, etc.), or keep serialized keys unchanged with `.format({ roleNames: { caution: "warning" } })`.

## 0.8.x → 0.9.0

0.9.0 widens the default OKLCH hue arcs used to pick auto-generated semantic colors (`semanticColorRanges`: `positive` [120,160], `negative` [5,30], `warning` [45,70]). Themes that relied on the older built-in ranges may get different `positive` / `negative` / `warning` bases.

To keep previous semantic hues, set `semanticColorRanges` to match the values from a build before upgrading, or copy them from your lockfile / generated theme snapshot.

## 0.6.x → 0.7.0

0.7.0 renames `ThemeAdjustments.lightness` to **`baseLightness`** to disambiguate it from the _relative_ `lightness` offset used by `addToken({ from, lightness })` and other derived-token APIs. Same word was doing two different jobs:

- `style({ light: { lightness: 0.7 } })` — **absolute** OKLCH lightness for the theme's accent.
- `addToken('x', { from: 'accent', lightness: -0.2 })` — **relative** offset from the source.

After this release:

- `style({ light: { baseLightness: 0.7 } })` — absolute, theme-level anchor.
- `addToken('x', { from: 'accent', lightness: -0.2 })` — unchanged. `lightness` always means "relative offset" now.

### Style options

| Before (0.6)                           | After (0.7)                                |
| -------------------------------------- | ------------------------------------------ |
| `style({ light: { lightness: 0.7 } })` | `style({ light: { baseLightness: 0.7 } })` |
| `style({ dark: { lightness: 0.6 } })`  | `style({ dark: { baseLightness: 0.6 } })`  |

```ts
hextimate("#ff8d80").style({
  surfaceHueShift: 200,
  light: { baseLightness: 0.7, surfaceMaxChroma: 0.02 },
  dark: { baseLightness: 0.7, surfaceMaxChroma: 0.02 },
});
```

The old `lightness` field still works in 0.7 — it forwards to `baseLightness` and emits a one-time `console.warn`. It will be removed in a future release.

### Search and replace checklist

Whole-word search inside any `style({ ... })`, `light: { ... }`, `dark: { ... }`, or preset `style: { ... }` blocks:

- `lightness:` (inside `light` / `dark` only) → `baseLightness:`

Do **not** rename `lightness:` inside `addToken`, `addRole`, `addVariant`, or any `{ from: ... }` derived-token object — those stay as relative offsets.

### CLI

CLI flags are unchanged. `--light-lightness` and `--dark-lightness` continue to work and now set `baseLightness` internally.

### React

If you read `style.light.lightness` / `style.dark.lightness` directly (e.g. inside a custom theme-preferences UI), rename to `baseLightness`. The deprecated alias is still readable on `style` objects you set yourself, but new code should emit `baseLightness`.

## 0.5.x → 0.6.0

0.6.0 renames the neutral/background role from **`base`** to **`surface`**. This avoids a class-name collision with Tailwind's built-in `text-base` font-size utility and makes the token name match its semantic purpose (the surface behind your content).

### Role and token names

| Before (0.5)                                                                                | After (0.6)                                                                       |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `--base`, `--base-strong`, `--base-weak`, `--base-foreground`                               | `--surface`, `--surface-strong`, `--surface-weak`, `--surface-foreground`         |
| `bg-base`, `text-base`, `text-base-foreground`, `border-base-weak`, …                       | `bg-surface`, `text-surface`, `text-surface-foreground`, `border-surface-weak`, … |
| `"base"`, `"base.weak"`, `"base.foreground"` (in `addToken` / `addVariant` / preset tokens) | `"surface"`, `"surface.weak"`, `"surface.foreground"`                             |

### Style options

| Before (0.5)                                            | After (0.6)                   |
| ------------------------------------------------------- | ----------------------------- |
| `baseColor`                                             | `surfaceColor`                |
| `baseHueShift`                                          | `surfaceHueShift`             |
| `baseMaxChroma` (top-level and inside `light` / `dark`) | `surfaceMaxChroma`            |
| `invertDarkModeBaseAccent`                              | `invertDarkModeSurfaceAccent` |

```ts
// Before
hextimate("#6A5ACD").style({
  baseColor: "#f7f7f8",
  baseHueShift: 180,
  baseMaxChroma: 0.02,
  invertDarkModeBaseAccent: true,
});

// After
hextimate("#6A5ACD").style({
  surfaceColor: "#f7f7f8",
  surfaceHueShift: 180,
  surfaceMaxChroma: 0.02,
  invertDarkModeSurfaceAccent: true,
});
```

### CLI flags

| Before (0.5)                     | After (0.6)                         |
| -------------------------------- | ----------------------------------- |
| `--base-color`                   | `--surface-color`                   |
| `--base-hue-shift`               | `--surface-hue-shift`               |
| `--base-max-chroma`              | `--surface-max-chroma`              |
| `--invert-dark-mode-base-accent` | `--invert-dark-mode-surface-accent` |

### `roleNames` remapping

If you were remapping `base` to another name in `format({ roleNames })`, update the source key:

```ts
// Before
.format({ roleNames: { base: "background" } });

// After
.format({ roleNames: { surface: "background" } });
```

### Search and replace checklist

Grep your codebase for (whole-word matches):

- `--base-`, `--base "`, `--base;`, `--base)` → rename to `--surface*`
- `bg-base`, `text-base-`, `border-base`, `ring-base`, `fill-base`, `stroke-base` (Tailwind utilities only) → rename to `*-surface*`
- `baseColor`, `baseHueShift`, `baseMaxChroma`, `invertDarkModeBaseAccent`
- `"base"`, `"base.`, `'base'`, `'base.` (builder strings and `roleNames` keys)

> **Careful**: `text-base` is _also_ a Tailwind font-size utility (`font-size: 1rem`). If your codebase uses it for text sizing (not for hextimator's base color), leave it alone. That collision is the reason for this rename.

### React

No API shape changes — only the role name. Inside `configure` callbacks and `addToken` calls, rename any `"base"` / `"base.weak"` / `"base.foreground"` references to `"surface.*"`.

## 0.4.x → 0.5.0

0.5.0 changes what `.format({ as: "css" })` and `.format({ as: "tailwind-css" })` return. Everything else — palette math, builder methods, presets, React API — is untouched.

### `as: "css"` and `as: "tailwind-css"` return a string

Stylesheet outputs are no longer a `{ light, dark }` map of CSS variable objects. They now return a ready-to-paste string that combines both themes with a dark-mode wrapper.

| Before (0.4)                                                            | After (0.5)                                                                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `{ light: { "--accent": "#..." }, dark: { "--accent": "#..." } }`       | `":root { --accent: #...; }\n@media (prefers-color-scheme: dark) { :root { --accent: #...; } }"`              |
| `{ light: { "--color-accent": "#..." }, dark: { ... } }` (tailwind-css) | `"@theme { --color-accent: #...; }\n@media (prefers-color-scheme: dark) { :root { --color-accent: #...; } }"` |

If you were hand-building a stylesheet from the returned map, delete that code and use the string directly:

```ts
// Before
const { light, dark } = hextimate(color).format({ as: "css" });
const css = `:root {\n${Object.entries(light)
  .map(([k, v]) => `  ${k}: ${v};`)
  .join(
    "\n",
  )}\n}\n@media (prefers-color-scheme: dark) {\n  :root {\n${Object.entries(
  dark,
)
  .map(([k, v]) => `    ${k}: ${v};`)
  .join("\n")}\n  }\n}`;

// After
const css = hextimate(color).format({ as: "css" });
```

If you were reading the map directly (e.g. to inject CSS variables imperatively), switch to `as: "object"` and prepend `--` yourself:

```ts
// Before
const { light } = hextimate(color).format({ as: "css" });
for (const [key, value] of Object.entries(light))
  element.style.setProperty(key, value);

// After
const { light } = hextimate(color).format({ as: "object" });
for (const [key, value] of Object.entries(light))
  element.style.setProperty(`--${key}`, value);
```

### New `darkMode` and `selector` options

Stylesheet outputs take two new options:

| Option     | Values                                            | Default   |
| ---------- | ------------------------------------------------- | --------- |
| `darkMode` | `"media"`, `"class"`, `"data-attribute"`, `false` | `"media"` |
| `selector` | any CSS selector (only for `as: "css"`)           | `":root"` |

```ts
// Class-toggle dark mode under a custom root
hextimate(color).format({
  as: "css",
  darkMode: "class",
  selector: "[data-theme]",
});
```

`as: "tailwind-css"` always wraps light tokens in `@theme`, but `darkMode` still controls how the dark override is emitted.

### CLI

Two new flags mirror the API:

| Flag          | Description                                                           | Default |
| ------------- | --------------------------------------------------------------------- | ------- |
| `--dark-mode` | `media`, `class`, `data-attribute`, `false` (stylesheet outputs only) | `media` |
| `--selector`  | Root selector for `--format css`                                      | `:root` |

`--theme` applies to every output. For `css` and `tailwind-css`, `dark` emits dark tokens directly in the root block, while `light` emits only light tokens.

## 0.2.x → 0.3.0

0.3.0 moved palette tuning to `.style()` on the builder.

### Core builder

| Before (0.2)                                            | After (0.3)                                                                                          |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `hextimate(color, options)`                             | `hextimate(color).style(options)` (or split into several `.style()` calls)                           |
| `base.fork(otherColor, options)`                        | `base.fork(otherColor).style(options)`                                                               |
| `base.fork(options)` (same color)                       | `base.fork().style(options)`                                                                         |
| Preset field `generation`                               | Preset field `style`                                                                                 |
| Type `HextimateGenerationOptions`                       | `HextimateStyleOptions`                                                                              |
| `themeLightness` (and similar) on a flat options object | Use `light` / `dark` on `ThemeAdjustments` inside `.style()` (see [Themes](/themes/#style)) |

Search your codebase for `hextimate(`, `.fork(`, `generation:`, and `HextimateGenerationOptions`.

### React

| Before (0.2)                                                                 | After (0.3)                                                       |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `generation` / `setGeneration` on provider, hook, or `useHextimator` options | `style` / `setStyle`                                              |
| `HextimatorScope` prop `style` for inline styles on the wrapper              | `wrapperStyle` (the name `style` is reserved for palette options) |

`useHextimator(color, { darkMode, format, … })` is unchanged in shape: only the **`generation`** key became **`style`**.

## Further reading

- [Themes](/themes/): fields and rules
- [Built-in themes](/presets/): shadcn, MUI, and style themes
- [React reference](/react-reference/): provider, hook, scope props
