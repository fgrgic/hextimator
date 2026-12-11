---
title: Contrast and stability
description: See how hextimator measures contrast and how generated colors can change between versions.
---

## Contrast

hextimator uses WCAG 2.x contrast ratios for generated text and background pairs. The default target is AAA (7:1). Set `minContrastRatio` to `"AA"` for a 4.5:1 target. See [theme style options](/themes/#style).

Use the matching foreground and background tokens in your components. Check contrast where your app mixes tokens or adds effects such as opacity.

## Output across versions

The same package version, input color, theme definition, and format options produce the same output. Algorithm improvements in minor releases and bug fixes in patch releases can change exact color values.

Pin the package version if your app snapshots color values or needs reproducible output across builds. See the [changelog](https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/CHANGELOG.md) for release details and the [migration guide](/migration/) for breaking changes.
