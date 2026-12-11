---
title: Plain CSS
description: Apply a generated partner palette with CSS custom properties.
---

Generate a stylesheet from [your theme definition](/create-a-theme/) and the current partner's color.

```ts
import { hextimate } from 'hextimator';
import { partnerTheme } from './partner-theme';

const css = hextimate(partner.color, partnerTheme).format({ as: 'css' });
```

Include the CSS in the page's styles. The default output follows the user's light or dark system preference. Your components refer to the same variables for every partner.

```css
.invoice-button {
  background: var(--accent);
  color: var(--accent-foreground);
}

.order-link {
  color: var(--surface-foreground-accent);
}
```

Use the colored foreground token for text on a surface. The accent fill and its foreground are a pair for elements like the invoice button.
