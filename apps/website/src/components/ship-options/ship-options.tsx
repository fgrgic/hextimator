import { useHextimatorTheme } from 'hextimator/react';
import { CodeSnippet } from '../code-snippet';

export function ShipOptions() {
	const { color } = useHextimatorTheme();
	const hex = `#${color.replace('#', '')}`;

	return (
		<div className="grid items-start gap-10 md:grid-cols-2">
			<div className="flex min-w-0 flex-col gap-4">
				<div className="flex flex-col gap-1">
					<h3>In your app</h3>
					<p className="text-sm font-light">
						Install the package and generate a theme at build time or on every
						request.
					</p>
				</div>
				<CodeSnippet
					className="overflow-hidden rounded-md"
					tabs={[
						{ label: 'npm', prefix: '❯', code: 'npm install hextimator' },
						{ label: 'bun', prefix: '❯', code: 'bun add hextimator' },
						{ label: 'pnpm', prefix: '❯', code: 'pnpm add hextimator' },
					]}
				/>
				<CodeSnippet
					className="overflow-hidden rounded-md"
					code={`import { hextimate } from 'hextimator';

const css = hextimate('${hex}').format({ as: 'css' });`}
				/>
			</div>
			<div className="flex min-w-0 flex-col gap-4">
				<div className="flex flex-col gap-1">
					<h3>In your terminal</h3>
					<p className="text-sm font-light">
						Print a full theme without writing code. Coding agents can run it
						too, and llms.txt tells them how.
					</p>
				</div>
				<CodeSnippet
					className="overflow-hidden rounded-md"
					tabs={[
						{ label: 'npx', prefix: '❯', code: `npx hextimate "${hex}"` },
						{ label: 'bunx', prefix: '❯', code: `bunx hextimate "${hex}"` },
						{ label: 'pnpx', prefix: '❯', code: `pnpx hextimate "${hex}"` },
					]}
				/>
			</div>
		</div>
	);
}
