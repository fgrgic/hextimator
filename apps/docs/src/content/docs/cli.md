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
