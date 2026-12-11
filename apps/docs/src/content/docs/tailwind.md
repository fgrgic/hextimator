---
title: Tailwind
description: Use hextimator tokens with Tailwind CSS v4.
---

```css
@import "tailwindcss";
@import "hextimator/tailwind.css";
```

Add the generated CSS for your partner from the [CSS guide](/quick-start/) to your page. The Tailwind utilities read those variables, so they follow the active palette at runtime.

```html
<button class="bg-accent text-accent-foreground">View invoice</button>
<a class="text-surface-foreground-accent" href="/orders">Order details</a>
```

Add a role to your theme first. hextimator generates the CSS variables for that role. Then use `@theme inline` to give Tailwind utilities access to them.

```ts
import { hextimate, type ThemeDefinition } from 'hextimator';
import { partnerTheme } from './partner-theme';

export const theme = {
  ...partnerTheme,
  roles: {
    ...partnerTheme.roles,
    cta: { from: 'accent', hue: 60 },
  },
} satisfies ThemeDefinition;

const css = hextimate(partner.color, theme).format({ as: 'css' });
```

Include that generated stylesheet and add these aliases to your Tailwind stylesheet.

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

Regenerate the aliases when token names change. Both approaches give you `bg-cta` and `text-cta-foreground`.
