---
title: How it works
description: See how hextimator turns a brand color into light and dark themes with OKLCH, gamut mapping, and WCAG contrast.
---

## From brand color to theme

Start with `#FFFF00`. It can work as a logo color, but white text on it is hard to read. A button needs a fill and a foreground that work together. A theme also needs surfaces, semantic colors, and variants with enough contrast for their own jobs.

```ts
import { baseTheme, hextimate } from 'hextimator';

const themes = hextimate('#FFFF00', {
  ...baseTheme,
  tokens: [
    ...baseTheme.tokens,
    { name: 'logo', value: { generate: 'brand-exact' } },
  ],
}).format({ as: 'object', colors: 'hex' });

for (const [mode, tokens] of Object.entries(themes)) {
  console.log(mode, {
    logo: tokens.logo,
    button: tokens.accent,
    buttonText: tokens['accent-foreground'],
    page: tokens.surface,
    pageText: tokens['surface-foreground'],
  });
}
```

The logo stays yellow in both modes. Use the generated accent and its matching foreground for the button. The accent can move away from the original yellow to fit the mode and meet the contrast target. The logo token serves places where you need the exact input.

## Why OKLCH?

OKLCH describes a color by perceived lightness, chroma, and hue. Equal steps in HSL lightness can look very different for blue and yellow. Working in OKLCH lets hextimator adjust lightness while keeping hue and chroma independent. That gives the light and dark scales a more consistent shape across brand colors. Surfaces use low chroma so the brand can tint the page without competing with its accent.

Some OKLCH colors fall outside sRGB. For sRGB output, the [gamut mapper](https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/src/convert/gamut.ts) searches for the highest in-gamut chroma at the same lightness and hue. A saturated color can lose intensity during this step. Keeping lightness and hue steady helps preserve the scale and the brand color's character.

## How the contrast solver works

hextimator measures generated foreground and background pairs using WCAG 2.x relative luminance. OKLCH lightness guides color generation. The WCAG ratio measures the resulting pair. The default target is 7:1 (AAA). Set `minContrastRatio` to `"AA"` for 4.5:1. See [theme style options](/themes/#style).

The [scale generator](https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/src/generate/utils.ts) tries light and dark foreground candidates. If a generated fill falls short, it can search for the smallest lightness change that gives the preferred foreground enough contrast. Weak and strong fills also need to work with the foreground. This can limit how far apart the variants can be. The generator leaves a small margin to account for rounding in the formatted output.

## Where the target can fail

- **Fixed colors.** A midtone can fail 7:1 even against pure black and white. If the fill must stay exact, the foreground solver can only use the contrast that the fill allows. A shared foreground across several surfaces can face the same limit.
- **Overrides and mixed pairs.** Pinning a token or using a foreground on a different fill changes the pair. Measure the final combination in both modes.
- **Opacity and transitions.** Contrast depends on what the browser renders. Transparent text, overlays, and intermediate animation frames can all change the ratio. Check these states in the UI.

## Output across versions

The same package version, input color, theme definition, and format options produce the same output. Algorithm improvements in minor releases and bug fixes in patch releases can change exact color values.

Pin the package version if your app snapshots color values or needs reproducible output across builds. See the [changelog](https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/CHANGELOG.md) for release details and the [migration guide](/migration/) for breaking changes.
