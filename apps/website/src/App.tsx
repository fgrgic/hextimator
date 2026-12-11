import './App.css';

import { useHextimatorTheme } from 'hextimator/react';
import { ArrowUpRight } from 'iconoir-react/regular';
import { useMemo } from 'react';
import {
	Chapter,
	CodeEditor,
	EveryEye,
	Footer,
	Hero,
	NavBar,
	ShipOptions,
	SpecList,
	TeaserVideo,
	TenantWall,
	TokenSpectrum,
} from './components';
import { Context7Chat } from './components/context7-chat';
import { HexControlProvider } from './components/hex-control';
import { ThemeColorMeta } from './components/theme-color-meta';
import { themeColorToPlaygroundPathHex } from './utils/playground-url-hex';

const PLAYGROUND_ORIGIN = 'https://playground.hextimator.com';

function PlaygroundLink() {
	const { color } = useHextimatorTheme();
	const href = useMemo(
		() => `${PLAYGROUND_ORIGIN}/${themeColorToPlaygroundPathHex(color)}`,
		[color],
	);

	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className="flex items-center gap-1 self-end text-sm font-light hover:text-surface-foreground-accent"
		>
			Open the full playground
			<ArrowUpRight strokeWidth={1} width="0.875rem" height="0.875rem" />
		</a>
	);
}

function App() {
	return (
		<HexControlProvider>
			<ThemeColorMeta />
			<NavBar />
			<main className="flex w-full min-w-0 flex-col gap-28 pb-28 md:gap-40">
				<Hero />

				<Chapter
					title="Any color in. Whole theme out."
					description="Every fill gets a foreground that passes your contrast target. The numbers are the live WCAG contrast ratios."
				>
					<TokenSpectrum />
				</Chapter>

				<Chapter
					id="features"
					title="Set it once. Forget it."
					description="Define your theme rules one time. Every partner who signs up after that gets a theme that fits your product, whatever color they bring."
				>
					<TenantWall />
				</Chapter>

				<Chapter
					title="Readable for every eye."
					description="The same dashboard as people with color blindness see it. Drag across to compare it without and with one adaptFor() call."
				>
					<EveryEye />
				</Chapter>

				<Chapter
					id="get-started"
					title="From one hex to production."
					description="Install it, run it from the CLI, or call it at runtime for every request. Build themes for customer brands, white-label platforms, no-code builders, and content management systems."
				>
					<ShipOptions />
					<div id="playground" className="flex scroll-mt-24 flex-col gap-3">
						<div className="flex flex-col gap-1">
							<h3>Try it live</h3>
							<p className="text-sm font-light">
								Edit the code and this page follows.
							</p>
						</div>
						<CodeEditor />
						<PlaygroundLink />
					</div>
					<SpecList />
				</Chapter>

				<TeaserVideo />

				<Chapter
					title="Still have questions?"
					description="Answers grounded in the hextimator docs."
				>
					<Context7Chat />
				</Chapter>
			</main>
			<Footer />
		</HexControlProvider>
	);
}

export default App;
