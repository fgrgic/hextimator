import { CodeEditor } from '@hextimator/playground';
import '@hextimator/playground/style.css';
import { useHextimatorTheme } from 'hextimator/react';
import { useState } from 'react';
import { HextimatorLogo } from './hextimator-logo';
import { isHexPath } from './playground-color';
import {
	activeGenerationPresetId,
	buildPlaygroundCode,
	PresetShowcase,
} from './preset-showcase';
import './App.css';

export default function App() {
	const { color, setColor, presets: activePresets } = useHextimatorTheme();
	const presetId = activeGenerationPresetId(activePresets);
	const [hexDraft, setHexDraft] = useState<string | null>(null);
	const hex = color.slice(1);
	const pickerValue =
		hex.length < 6
			? hex.slice(0, 3).replace(/./g, (digit) => digit + digit)
			: hex.slice(0, 6);
	const typedHex = hexDraft?.trim().replace(/^#/, '') ?? '';

	return (
		<main className="app">
			<div className="top-bar">
				<HextimatorLogo scale={0.6} />
				<a href="https://hextimator.com" className="site-link">
					hextimator.com
				</a>
			</div>
			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<h1 className="text-xl font-bold md:text-2xl">Playground</h1>
				<div className="flex items-center gap-2">
					<label htmlFor="brand-color" className="text-sm">
						Brand color
					</label>
					<input
						id="brand-color"
						type="color"
						value={`#${pickerValue}`}
						className="h-8 w-9 cursor-pointer rounded border border-surface-weak"
						onChange={(event) => {
							setHexDraft(null);
							setColor(event.currentTarget.value);
						}}
					/>
					<input
						type="text"
						aria-label="Brand hex color"
						aria-invalid={hexDraft !== null && !isHexPath(`/${typedHex}`)}
						value={hexDraft ?? color.toUpperCase()}
						onChange={(event) => setHexDraft(event.currentTarget.value)}
						onBlur={() => {
							if (isHexPath(`/${typedHex}`))
								setColor(`#${typedHex.toLowerCase()}`);
							setHexDraft(null);
						}}
						onKeyDown={(event) => {
							if (event.key === 'Enter') event.currentTarget.blur();
						}}
						spellCheck={false}
						autoComplete="off"
						className="w-[11ch] rounded border border-surface-weak px-2 py-1 font-mono text-sm aria-invalid:border-surface-foreground-negative"
					/>
				</div>
			</div>
			<div className="flex min-h-0 flex-1 flex-col gap-5 md:flex-row">
				<CodeEditor
					key={presetId}
					className="min-h-0 min-w-0 flex-1"
					defaultCode={buildPlaygroundCode(presetId)}
					includeColorInCopiedCode
					color={color}
				/>
				<PresetShowcase className="w-full shrink-0 md:h-full md:w-60 md:overflow-y-auto" />
			</div>
		</main>
	);
}
