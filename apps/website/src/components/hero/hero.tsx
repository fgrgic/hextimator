import { useHextimatorTheme } from 'hextimator/react';
import { Github, NavArrowRight, Pause, Shuffle } from 'iconoir-react';
import { useState } from 'react';
import { useHexControl } from '../hex-control';
import { ColorPicker } from './color-picker';

export function Hero() {
	const { color } = useHextimatorTheme();
	const [initialColor] = useState(color);
	const { input, applyValue, isActive, stop, toggleShuffle } = useHexControl();

	return (
		<section className="flex min-h-svh flex-col bg-accent text-accent-foreground">
			<div className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center gap-5 px-6 pt-24 pb-8 md:gap-8 md:pt-28 md:pb-10">
				<label className="flex items-baseline border-b-2 border-accent-foreground pb-3 font-mono leading-[0.8] font-bold md:pb-0 text-[clamp(3.5rem,20vw,17rem)]">
					<span className="text-accent-foreground-weak">#</span>
					<input
						type="text"
						value={input.toUpperCase()}
						onChange={(e) => applyValue(e.target.value.toLowerCase())}
						onPointerDown={stop}
						onFocus={stop}
						aria-label="Hex color code"
						className="w-[6.3ch] min-w-0 bg-transparent caret-current focus:outline-none md:-mb-[0.06em]"
						maxLength={6}
						spellCheck={false}
						autoComplete="off"
						autoCorrect="off"
						autoCapitalize="off"
						data-form-type="other"
						readOnly={isActive}
					/>
				</label>

				<div className="grid gap-6 pt-2 md:grid-cols-[1fr_auto] md:items-end md:gap-12">
					<h1 className="max-w-3xl text-3xl leading-none font-light tracking-tight md:text-6xl">
						Theming for colors you{' '}
						<strong className="font-extrabold italic">don't</strong> control.
					</h1>
					<div className="flex flex-col gap-4 md:gap-5">
						<p className="max-w-sm text-sm font-light md:text-base">
							Any brand color in. Light and dark themes out, with WCAG contrast
							on every foreground.
						</p>
						<div className="flex flex-wrap items-center gap-3">
							<a
								href="https://docs.hextimator.com"
								className="flex items-center gap-2 rounded-full bg-accent-foreground px-4 py-3 text-sm md:px-5 leading-none text-accent transition-transform hover:-translate-y-0.5"
							>
								Get started
								<NavArrowRight
									width="1rem"
									height="1rem"
									className="transition-none"
								/>
							</a>
							<a
								href="https://github.com/fgrgic/hextimator"
								target="_blank"
								rel="noopener noreferrer"
								className="flex items-center gap-2 rounded-full border border-accent-foreground px-4 py-3 text-sm md:px-5 leading-none text-accent-foreground hover:bg-accent-strong"
							>
								<Github
									width="1rem"
									height="1rem"
									className="transition-none"
								/>
								GitHub
							</a>
						</div>
					</div>
				</div>
			</div>

			<div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-6 pb-3 text-sm">
				<p>
					<span className="font-extrabold">Do your worst.</span>{' '}
					<span className="hidden font-light sm:inline">
						Pick any color below.
					</span>
				</p>
				<button
					type="button"
					onClick={toggleShuffle}
					className="flex shrink-0 cursor-pointer items-center gap-1.5 hover:opacity-70"
				>
					{isActive ? (
						<Pause width="1em" height="1em" />
					) : (
						<Shuffle width="1em" height="1em" />
					)}
					{isActive ? 'Stop' : 'Shuffle'}
				</button>
			</div>
			<ColorPicker
				canvasClassName="h-[max(6rem,24svh)] md:h-32"
				color={input}
				initialColor={initialColor}
				onColorSelect={applyValue}
				onInteract={stop}
			/>
		</section>
	);
}
