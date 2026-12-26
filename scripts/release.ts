import { $ } from "bun";
import { version } from "../packages/hextimator/package.json";

const args = Bun.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--dry-run")) {
	console.error("Usage: bun run release [--dry-run]");
	process.exit(1);
}

await $`bun run build:package`;
for (const name of ["hextimator", "hextimate"]) {
	await $`npm publish ${args}`.cwd(`packages/${name}`);
}

if (!args.length) {
	await $`git tag v${version}`;
}
