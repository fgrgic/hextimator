# hextimator

<p align="center">
    <img src="https://github.com/fgrgic/hextimator/blob/main/packages/hextimator/docs/assets/gh-cover.webp?raw=true" alt="hextimator" width="100%">
</p>

<p>
  <a href="https://www.npmjs.com/package/hextimator"><img src="https://img.shields.io/npm/v/hextimator" alt="npm version"></a>
  <a href="https://github.com/fgrgic/hextimator/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/fgrgic/hextimator/test.yml?branch=main" alt="CI status"></a>
</p>

Runtime theming for multi-tenant apps.

Your customers pick a brand color; your app always looks good. No per-customer design reviews, no manual tuning, no edge cases where that shade of yellow breaks your UI.

Try it in the playground: **[hextimator.com](https://hextimator.com)**

## Why `hextimator` exists

Each customer brings their own brand color, and your app needs to turn it into a theme. The options today are:

- **Let them pick any hex**. Now legal-pad yellow buttons become unreadable; cheeto tangerine toasts look identical to your warning state.
- **Curate a palette**. Now you are telling a paying customer their brand color is not allowed.

hextimator is option three. **Theming for colors you don't control.** Light and dark, semantic roles and surfaces, WCAG contrast by default (AAA unless you opt down). Even for yellow. Palettes are built in OKLCH (gamut-mapped to sRGB); pure computation, SSR-friendly, with optional React and CLI.

## Documentation

Read the [hextimator docs](https://docs.hextimator.com) for theme rules, integration guides, and examples.

## How it works

The generator builds light and dark scales in OKLCH, maps colors into the output gamut, and solves for contrast between generated fills and foregrounds. Tests check surface foregrounds across 11 seeds and five color formats at 4.5:1 and 7:1 in both modes.

Read [How it works](https://docs.hextimator.com/contrast-and-stability/) for an example and the limits of the contrast targets.

## Monorepo structure

| Workspace    | Path                   | Description                                                                                           |
| ------------ | ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `hextimator` | `packages/hextimator/` | The publishable npm package                                                                           |
| `website`    | `apps/website/`        | Landing page ([hextimator.com](https://hextimator.com))                                               |
| `docs`       | `apps/docs/`           | Documentation ([docs.hextimator.com](https://docs.hextimator.com))                                    |
| `playground` | `apps/playground/`     | React app for testing in the browser ([playground.hextimator.com](https://playground.hextimator.com)) |

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for dev setup and checks.

Built by [frangrgic.com](https://frangrgic.com/). Type: picomono by picotype.

## License

[MIT](./LICENSE.md).
