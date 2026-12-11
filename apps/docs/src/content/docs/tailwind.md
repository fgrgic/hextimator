---
title: Tailwind
description: Use hextimator tokens with Tailwind CSS v4.
---

```css
@import "tailwindcss";
@import "hextimator/tailwind.css";
```

Add the generated CSS from the [quick start](/quick-start/) to your page. The Tailwind utilities read those variables, so they follow the active palette at runtime.

```html
<button class="bg-accent text-accent-foreground">Save</button>
<p class="text-surface-foreground-negative">Payment failed</p>
```

Register any additional tokens you need in `@theme inline`:

```css
@theme inline {
  --color-cta: var(--cta);
  --color-cta-foreground: var(--cta-foreground);
}
```

For a custom theme with its own roles, generate the aliases in a build script and import that stylesheet:

```ts
import { writeFileSync } from 'node:fs';
import { tailwindAliases } from 'hextimator';
import { theme } from './theme';

writeFileSync('src/hextimator-theme.css', tailwindAliases(theme));
```

Regenerate the aliases when token names change.
