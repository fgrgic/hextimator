import { HextimatorProvider } from 'hextimator/react';
import { StrictMode } from 'react';
import App from './App.tsx';
import { HexControlProvider } from './components/hex-control';
import { Hero } from './components/hero';
import { NavBar } from './components/nav-bar';
import {
	DEFAULT_COLOR,
	landingDarkMode,
	landingStyle,
	NOT_FOUND_COLOR,
} from './landing-theme';

export function AppShell({ notFound = false }: { notFound?: boolean }) {
	return (
		<StrictMode>
			<HextimatorProvider
				defaultColor={notFound ? NOT_FOUND_COLOR : DEFAULT_COLOR}
				darkMode={landingDarkMode}
				style={landingStyle}
			>
				{notFound ? (
					<HexControlProvider autoShuffle={false}>
						<NavBar homeLinks />
						<main>
							<Hero notFound />
						</main>
					</HexControlProvider>
				) : (
					<App />
				)}
			</HextimatorProvider>
		</StrictMode>
	);
}
