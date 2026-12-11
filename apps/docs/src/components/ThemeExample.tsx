import { CodeEditor } from '@hextimator/playground';
import '@hextimator/playground/style.css';
import { useEffect, useState } from 'react';
import { defaultColor } from '../theme';

export default function ThemeExample() {
	const [color, setColor] = useState(
		() => document.documentElement.dataset.brandColor ?? defaultColor,
	);

	useEffect(() => {
		const root = document.documentElement;
		const update = () => setColor(root.dataset.brandColor ?? defaultColor);
		const observer = new MutationObserver(update);
		observer.observe(root, { attributeFilter: ['data-brand-color'] });
		update();
		return () => observer.disconnect();
	}, []);

	return <CodeEditor defaultCode="hextimate(color)" color={color} />;
}
