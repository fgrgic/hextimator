import './App.css';

import { useHextimatorTheme } from 'hextimator/react';
import { ArrowUpRight } from 'iconoir-react/regular';
import { useMemo } from 'react';
import {
	Chapter,
	CodeEditor,
	EveryEye,
	Footer,
	HandRolled,
	Hero,
	NavBar,
	ShipOptions,
	SpecList,
	TenantWall,
	TokenSpectrum,
} from './components';
import { Context7Chat } from './components/context7-chat';
import { HexControlProvider } from './components/hex-control';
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
			data-goatcounter-click="playground-clicked"
			data-goatcounter-title="Open the full playground"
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
			<a
				href="#main-content"
				className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-surface focus:p-3 focus:text-surface-foreground"
			>
				Skip to content
			</a>
			<NavBar />
			<main
				id="main-content"
				tabIndex={-1}
				className="flex w-full min-w-0 flex-col gap-28 pb-28 md:gap-40"
			>
				<Hero />

				<Chapter
					title={
						<>
							You can't <span className="whitespace-nowrap">hand-tune</span>{' '}
							every customer.
						</>
					}
					description="Picking black or white text fixes the buttons. But your brand color is also your links, tabs, and active states, and a customer's yellow turns those invisible. Drag across to compare."
				>
					<HandRolled />
				</Chapter>

				<Chapter
					id="features"
					title="One app. A theme for every customer."
					description="Built for white-label apps, no-code builders, and content management systems. Each card is the same app in a different customer's brand color, plus a secondary color derived from it. Change your rules once and every customer updates."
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
					title="Every customer gets a full theme."
					description="Light and dark tokens, each paired with a foreground that meets your contrast rule. Tap a band to see its WCAG contrast ratio."
				>
					<TokenSpectrum />
				</Chapter>

				<Chapter
					id="get-started"
					title="Add it to your app."
					description="Install it, run it from the CLI, or call it at runtime for every request."
				>
					<ShipOptions />
					<div id="playground" className="flex scroll-mt-24 flex-col gap-3">
						<div className="flex flex-col gap-1">
							<h3>Try it live</h3>
							<p className="text-sm font-light">
								Edit the code to see the generated tokens update.
							</p>
						</div>
						<CodeEditor />
						<PlaygroundLink />
					</div>
					<SpecList />
				</Chapter>

				<Chapter title="Still have questions?">
					<Context7Chat />
				</Chapter>
			</main>
			<Footer />
		</HexControlProvider>
	);
}

export default App;
