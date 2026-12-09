import { HextimatorProvider } from 'hextimator/react';
import { StrictMode } from 'react';
import App from './App.tsx';

export function AppShell() {
	return (
		<StrictMode>
			<HextimatorProvider
				defaultColor="3b5bdb"
				darkMode={{ type: 'media-or-class' }}
				style={{ surfaceMaxChroma: 0.03, surfaceHueShift: 180 }}
			>
				<App />
			</HextimatorProvider>
		</StrictMode>
	);
}
