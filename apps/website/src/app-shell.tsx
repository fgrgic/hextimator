import { HextimatorProvider } from 'hextimator/react';
import { StrictMode } from 'react';
import App from './App.tsx';
import { DEFAULT_COLOR, landingDarkMode, landingStyle } from './landing-theme';

export function AppShell() {
	return (
		<StrictMode>
			<HextimatorProvider
				defaultColor={DEFAULT_COLOR}
				darkMode={landingDarkMode}
				style={landingStyle}
			>
				<App />
			</HextimatorProvider>
		</StrictMode>
	);
}
