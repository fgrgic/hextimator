import { createRoot, hydrateRoot } from 'react-dom/client';
import { AppShell } from './app-shell';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

const app = <AppShell notFound={root.hasAttribute('data-not-found')} />;

if (root.hasChildNodes()) {
	hydrateRoot(root, app);
} else {
	createRoot(root).render(app);
}
