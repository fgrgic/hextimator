---
title: CLI
description: Generate partner palettes from the command line.
---

Use the same neutral surface and AA contrast rules from the [partner theme](/create-a-theme/) as CLI flags.

```bash
npx hextimator '#7C3AED' --surface-color '#808080' --min-contrast AA --output plum.css
npx hextimator '#16845B' --surface-color '#808080' --min-contrast AA --output fern.css
```

Each stylesheet has the same token names in light and dark mode. See the [CSS guide](/quick-start/) for how to use them. Run `npx hextimator --help` for the available flags.

Load a saved `ThemeDefinition` JSON recipe with `--theme-file`.

```bash
npx hextimator '#6366f1' --theme-file theme.json --format css -o theme.css
```

The CLI applies the recipe to the input color. Explicit format flags override the recipe's defaults. Use `--theme light|dark|both` to select the output modes.
