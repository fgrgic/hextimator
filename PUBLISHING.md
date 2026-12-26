# Publishing to npm

Two packages get published: `packages/hextimator` (the main package) and `packages/hextimate` (a thin CLI shim that re-exports `hextimator/cli`). The repo root is a private workspace and will never be published.

Version bumps and `packages/hextimator/CHANGELOG.md` are driven by [Changesets](https://github.com/changesets/changesets). **`hextimator` and `hextimate` are fixed** (same version; `changeset version` updates both and the `hextimate` → `hextimator` dependency range). Publish **`hextimator` first**, then **`hextimate`**, since the shim depends on the main package.

## What gets published

### hextimator

The `"files"` field in `packages/hextimator/package.json` controls this. The package is ESM-only.

```
dist/
  index.js      <- main entry (ESM)
  react.js      <- hextimator/react entry (ESM)
  cli.js        <- CLI (npx hextimator / npx hextimate)
  chunk-*.js    <- shared code chunk
  *.d.ts        <- TypeScript declarations
tailwind.css    <- hextimator/tailwind.css entry
llms.txt        <- LLM-oriented API reference
LICENSE.md
README.md
```

Source files (`src/`), dev config, and tests are excluded automatically.

### hextimate

```
cli.js          <- re-exports hextimator/cli
```

No build step. Just a shim so `npx hextimate` works.

## Release flow (Changesets + CI)

### 1. Log in to npm (once)

```bash
npm login
```

### 2. Land changes with a changeset

For anything that should appear in the next npm release, add a changeset on the same branch as the work:

```bash
# repo root
bun run changeset
```

Commit the generated `.changeset/*.md` file and merge the PR to **`main`**.

More detail: `.changeset/README.md`.

### 3. Version PR from GitHub Actions

Workflow: **`.github/workflows/release.yml`** (`release (changesets)`).

On every push to **`main`**, it runs `changesets/action`. If there are **pending** `.changeset/*.md` files on `main`, it runs `bun run version-packages` (`changeset version`), pushes a branch, and opens or updates a PR to **`main`** with:

- title **`chore: version packages`**
- label **`release`** (create that label in the repo if it does not exist yet)

It does **not** create GitHub Releases. It does **not** publish to npm.

### 4. Merge the version PR

When you are ready to cut the release, merge that PR. That applies version bumps, changelog updates, and removes the consumed changeset files on **`main`**.

### 5. Publish from your machine

After merging the version PR, start from a clean working tree. Pull the latest `main` and confirm the commit you want to release is at `HEAD`.

```bash
git switch main
git pull --ff-only
bun test
bun run release --dry-run
```

The dry run builds `hextimator` and previews both npm packages. It skips publishing and tagging. Check the versions and file lists before running the live release.

```bash
bun run release
```

The release script builds `hextimator`, publishes it to npm, then publishes `hextimate`. After both publishes succeed, it tags the current commit locally with the shared version (for example, `v0.17.0`). It stops on the first failure and never pushes tags.

If only the CLI publish fails, retry from the repo root with `(cd packages/hextimate && npm publish)`, then run `git tag vX.Y.Z` with the released version.
