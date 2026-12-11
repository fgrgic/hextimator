---
title: React
description: Apply your theme to a React app with HextimatorProvider.
---

Wrap your app in `HextimatorProvider`. Pass the [theme definition](/create-a-theme/) you created and the current partner's starting color.

```tsx
import { HextimatorProvider } from 'hextimator/react';
import { partnerTheme } from './partner-theme';

export function PartnerApp({ color }: { color: string }) {
  return (
    <HextimatorProvider theme={partnerTheme} defaultColor={color}>
      <button className="invoice-button">View invoice</button>
    </HextimatorProvider>
  );
}
```

The provider applies the palette to the page. Style components with [CSS variables](/quick-start/) or [Tailwind classes](/tailwind/).

## Change the color after mount

If your app has a color picker, call `setColor` from a component inside the provider. The same theme rules apply to the new input.

```tsx
import { useHextimatorTheme } from 'hextimator/react';

export function ColorPicker() {
  const { setColor } = useHextimatorTheme();

  return (
    <label>
      Color
      <input type="color" onChange={(event) => setColor(event.currentTarget.value)} />
    </label>
  );
}
```

See the [React reference](/react-reference/) for server rendering, scoped palettes, and provider options.
