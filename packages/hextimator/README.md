# hextimator

<p align="center">
    <img src="https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/docs/assets/gh-cover.webp?raw=true" alt="hextimator" width="100%">
</p>
<p>
  <a href="https://www.npmjs.com/package/hextimator"><img src="https://img.shields.io/npm/v/hextimator" alt="npm version"></a>
  <a href="https://github.com/fgrgic/hextimator/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/fgrgic/hextimator/test.yml?branch=main" alt="CI status"></a>
  <a href="https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/LICENSE.md"><img src="https://img.shields.io/npm/l/hextimator" alt="license"></a>
  <a href="https://bundlejs.com/?q=hextimator&treeshake=[{hextimate}]"><img src="https://img.shields.io/bundlejs/size/hextimator" alt="bundle size"></a>
</p>

Runtime theming for multi-tenant apps. Define your theme rules once and generate light and dark palettes from each customer's brand color.

```bash
npm install hextimator
```

```ts
import { hextimate } from 'hextimator';

const css = hextimate('#C0FFEE').format({ as: 'css' });
```

Include the generated CSS in your app and use tokens like `--accent` and `--accent-foreground` in your components.

[Read the docs](https://docs.hextimator.com) or [try it in the playground](https://playground.hextimator.com).

## Contributing

Open issues and PRs at [github.com/fgrgic/hextimator](https://github.com/fgrgic/hextimator/issues).
