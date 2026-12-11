import { parseColor } from 'hextimator';
import { useHextimatorTheme } from 'hextimator/react';
import { Github, NavArrowRight } from 'iconoir-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../button';
import { InteractiveCard } from '../interactive/interactive-card';
import { ThemePreview } from '../theme-preview';
import { registerColorCyclerStop } from './color-cycler-signal';
import { ColorPicker } from './color-picker';
import { HexField } from './hex-field';
import { useColorCycler } from './use-color-cycler';

function tryApplyColor(value: string, setColor: (c: string) => void) {
	try {
		const color = parseColor(value);
		if (color) {
			setColor(value);
		}
	} catch {
		// partial input, do nothing
	}
}

export function Hero() {
	const { color: currentColor, setColor } = useHextimatorTheme();
	const [initialColor] = useState(currentColor);
	const [input, setInput] = useState('');

	const themeTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
	const applyValue = useCallback(
		(value: string, updateTheme = true) => {
			setInput(value);
			if (updateTheme) {
				clearTimeout(themeTimeout.current);
				themeTimeout.current = setTimeout(
					() => tryApplyColor(value, setColor),
					30,
				);
			}
		},
		[setColor],
	);

	const { isActive, stop, restart, stopAfterCurrent } = useColorCycler(
		applyValue,
		initialColor,
	);

	useEffect(() => {
		registerColorCyclerStop(stopAfterCurrent);
	}, [stopAfterCurrent]);

	return (
		<section className="w-full max-w-5xl mx-auto px-6 mt-12 md:mt-20 grid gap-12 md:grid-cols-2 md:items-center text-surface-foreground">
			<div className="flex flex-col gap-6">
				<h1 className="font-light text-4xl md:text-5xl">
					Theming for colors you{' '}
					<strong className="font-extrabold text-surface-foreground-accent">
						don't
					</strong>{' '}
					control.
				</h1>
				<p className="font-light max-w-sm">
					Any brand color in. Light and dark themes out, with WCAG contrast on
					every foreground.
				</p>
				<div className="flex flex-wrap gap-3">
					<Button icon={NavArrowRight} href="https://docs.hextimator.com">
						Get started
					</Button>
					<Button
						variant="ghost"
						href="https://github.com/fgrgic/hextimator"
						target="_blank"
						rel="noopener noreferrer"
						icon={Github}
					>
						GitHub
					</Button>
				</div>
			</div>
			<InteractiveCard className="mx-0 mt-0 overflow-hidden">
				<ColorPicker
					className="-mx-4 -mt-4"
					color={input}
					initialColor={initialColor}
					onColorSelect={applyValue}
					onInteract={stop}
				/>
				<div className="flex flex-col gap-1">
					<h2>Do your worst.</h2>
					<p className="text-sm font-light">
						This page re-themes and stays readable whatever color you pick.
					</p>
				</div>
				<HexField
					value={input}
					cycling={isActive}
					onEdit={stop}
					onInput={applyValue}
					onShuffle={() => restart(input)}
				/>
				<ThemePreview className="-mx-4 -mb-6 w-auto max-w-none rounded-none border-x-0 border-b-0 shadow-none" />
			</InteractiveCard>
		</section>
	);
}
