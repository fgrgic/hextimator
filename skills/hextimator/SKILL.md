---
name: hextimator
description: Generate or wire up an app theme from a brand color with the hextimator CLI. Use for requests to create or update theme tokens, CSS variables, or a shadcn theme from a supplied color.
---

1. Inspect the project's styling entry points, token names, color format, and dark mode setup. Use the brand color from the request as the CLI input.
2. Select the first existing JSON recipe in this order:
   - The recipe named in the project's agent instructions. Resolve repo-relative paths from the repository root.
   - The recipe named in the user's personal agent instructions. Expand `~/` to the user's home directory.
   - A starter shipped with this skill. Use [shadcn](assets/shadcn.json) for shadcn projects or [plain CSS](assets/plain-css.json) otherwise. Resolve these paths from the directory containing this file.
3. Run a hextimator CLI version that supports `--theme-file`. Prefer the project's CLI when available, or use `npx hextimator`. Pass the selected recipe and match the app's output format. For example:

   ```bash
   hextimator '#ff6677' --theme-file "$recipe" --format css
   ```

   Use `--colors`, `--theme`, `--selector`, and `--dark-mode` as needed to match the existing setup. For shadcn projects using `.dark`, pass `--dark-mode class`. For older shadcn CSS that wraps channel values in `hsl(var(...))`, pass `--colors hsl-raw`.
4. Update the project's existing theme tokens or import the generated stylesheet from its styling entry point. Preserve unrelated declarations and framework mappings such as shadcn's `@theme` aliases. Check that the generated token names match their consumers and verify the result with the project's available checks.
