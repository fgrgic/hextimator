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

## Use with coding agents

Install the skill for Codex, Claude Code, or Copilot.

```bash
npx skills add fgrgic/hextimator --skill hextimator
```

Then ask your agent:

> Generate a theme for `#ff6677` and wire it into the project.

The skill uses the brand color you supply and runs the CLI with `--theme-file`. It matches the project's styling format and looks for a project recipe first, then a personal recipe, then a bundled starter. Start with [plain CSS](https://github.com/fgrgic/hextimator/blob/main/skills/hextimator/assets/plain-css.json) or [shadcn](https://github.com/fgrgic/hextimator/blob/main/skills/hextimator/assets/shadcn.json).

To make this the default workflow, add this instruction to your project's agent instructions, such as `AGENTS.md`, `CLAUDE.md`, or `.github/copilot-instructions.md`. Change the path to your saved JSON recipe.

```text
Use the hextimator skill for requests to generate or wire up a theme from a brand color. The project hextimator recipe is ./themes/brand.json, relative to the repository root.
```

To share a recipe across projects, add this instruction to your agent's personal instructions.

```text
Use the hextimator skill for requests to generate or wire up a theme from a brand color. My personal hextimator recipe is ~/.config/hextimator/brand.json. Use it when the project has no available recipe.
```
