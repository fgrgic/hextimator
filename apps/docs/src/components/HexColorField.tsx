import { useId, useState } from 'react';
import './hex-color-field.css';

const hexPattern = /^#?[a-f\d]{6}$/i;

export function useHexColor(initialColor: string) {
	const [input, setInput] = useState(initialColor);
	const [color, setColor] = useState(initialColor);
	const valid = hexPattern.test(input.trim());

	function updateColor(value: string) {
		setInput(value);
		if (hexPattern.test(value.trim())) {
			setColor(`#${value.trim().replace(/^#/, '').toUpperCase()}`);
		}
	}

	return { input, color, valid, updateColor };
}

export function HexColorField({
	input,
	color,
	valid,
	updateColor,
}: ReturnType<typeof useHexColor>) {
	const helpId = useId();

	return (
		<div>
			<div className="docs-hex-field">
				<label className="docs-hex-swatch" style={{ backgroundColor: color }}>
					<span className="sr-only">Pick a color</span>
					<input
						type="color"
						value={color}
						onChange={(event) =>
							updateColor(event.currentTarget.value.toUpperCase())
						}
					/>
				</label>
				<input
					type="text"
					value={input}
					onChange={(event) => updateColor(event.currentTarget.value)}
					spellCheck={false}
					autoComplete="off"
					aria-label="Hex color code"
					aria-invalid={!valid}
					aria-describedby={valid ? undefined : helpId}
				/>
			</div>
			{!valid && <p id={helpId}>Enter a six-digit hex color.</p>}
		</div>
	);
}
