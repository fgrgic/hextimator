import { useHextimatorTheme } from 'hextimator/react';
import { useEffect } from 'react';

export function ThemeColorMeta({ role }: { role: 'accent' | 'surface' }) {
	const { palette, mode } = useHextimatorTheme();
	const tokens = palette[mode] as Record<string, string>;
	const themeColor = tokens[`--${role}`];

	useEffect(() => {
		if (!themeColor) return;
		const existing = document.querySelector('meta[name="theme-color"]');
		if (existing) existing.remove();
		const meta = document.createElement('meta');
		meta.name = 'theme-color';
		meta.content = themeColor;
		document.head.appendChild(meta);
	}, [themeColor]);

	return null;
}
