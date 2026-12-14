import {
	convertColor,
	hextimate,
	parseColor,
	type ThemeDefinition,
} from 'hextimator';
import { type CSSProperties, useMemo, useState } from 'react';
import { HexColorField, useHexColor } from './HexColorField';
import './token-strip.css';

function swatchTextColor(hex: string) {
	const { r, g, b } = convertColor(parseColor(hex), 'linear-rgb');
	return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
}

function ExampleSnippet({
	template,
	color,
}: {
	template: string;
	color: string;
}) {
	const [copyStatus, setCopyStatus] = useState('');
	const [before, after] = template.split('{{color}}');

	async function copy() {
		try {
			await navigator.clipboard.writeText(before + color + after);
			setCopyStatus(color);
		} catch {
			setCopyStatus('Copy failed');
		}
	}

	return (
		<div className="palette-example-snippet">
			<div className="palette-example-snippet-header">
				<span className="snippet-lights" aria-hidden="true">
					<span className="snippet-light-red" />
					<span className="snippet-light-amber" />
					<span className="snippet-light-green" />
				</span>
				JavaScript
			</div>
			<div className="palette-example-snippet-body">
				<pre>
					<code>
						{before}
						<mark
							className="hex-color"
							style={{ '--swatch': color } as CSSProperties}
						>
							{color}
						</mark>
						{after}
					</code>
				</pre>
				<button type="button" onClick={copy} aria-live="polite">
					{copyStatus === color
						? 'Copied'
						: copyStatus === 'Copy failed'
							? copyStatus
							: 'Copy'}
				</button>
			</div>
		</div>
	);
}

export default function TokenStrip({
	color,
	theme,
	tokens,
	snippet,
	legacySnippet,
}: {
	color: string;
	theme: ThemeDefinition;
	tokens: string[];
	snippet: string;
	legacySnippet?: string;
}) {
	const field = useHexColor(color);
	const { light, dark } = useMemo(
		() => hextimate(field.color, theme).format({ as: 'object', colors: 'hex' }),
		[field.color, theme],
	);

	return (
		<div className="palette-example not-content">
			<ExampleSnippet template={snippet} color={field.color} />
			<fieldset className="token-preview" aria-label="Preview color">
				<HexColorField {...field} />
				<ul className="token-strip" aria-label="Generated color tokens">
					{tokens.map((token) => (
						<li key={token}>
							<button
								type="button"
								aria-label={`${token}: light ${light[token]}, dark ${dark[token]}`}
								style={{
									backgroundColor: `light-dark(${light[token]}, ${dark[token]})`,
									color: `light-dark(${swatchTextColor(light[token])}, ${swatchTextColor(dark[token])})`,
								}}
							>
								<span className="token-label" aria-hidden="true">
									<strong>{token}</strong>
									<span className="token-light">{light[token]}</span>
									<span className="token-dark">{dark[token]}</span>
								</span>
							</button>
						</li>
					))}
				</ul>
			</fieldset>
			{legacySnippet && (
				<>
					<p>
						For older shadcn versions, use <code>hsl-raw</code> colors.
					</p>
					<ExampleSnippet template={legacySnippet} color={field.color} />
				</>
			)}
		</div>
	);
}
