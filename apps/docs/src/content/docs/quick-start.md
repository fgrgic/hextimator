---
title: Quick start
description: Generate light and dark theme tokens from one brand color.
---

```bash
npm install hextimator
```

```ts
import { hextimate } from 'hextimator';

const css = hextimate('#C0FFEE').format({ as: 'css' });
```

The result contains light and dark CSS custom properties. Write it to a stylesheet or include it in a `<style>` element. Palette generation runs on the server or in the browser.

Use the [React integration](/react/) to render the stylesheet from a component, or follow the [Tailwind setup](/tailwind/) to use the tokens as classes.
