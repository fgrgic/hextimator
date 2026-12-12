import './hero.css';

import { useHextimatorTheme } from 'hextimator/react';
import { Github, NavArrowRight, Pause, Shuffle } from 'iconoir-react';
import { useState } from 'react';
import { cn } from '../../utils/cn';
import { useHexControl } from '../hex-control';
import { ColorPicker } from './color-picker';

export function Hero({ notFound = false }: { notFound?: boolean }) {
	const { color } = useHextimatorTheme();
	const [initialColor] = useState(color);
	const { input, applyValue, isActive, introPending, stop, toggleShuffle } =
		useHexControl();

	return (
		<section
			className={cn(
				'flex min-h-svh flex-col bg-accent text-accent-foreground',
				notFound && 'pb-2',
			)}
		>
			<div className="hero-content mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end sm:justify-center mb-8 sm:mb-0 px-4 md:px-6">
				<label className="hero-hex flex items-baseline border-b-2 border-accent-foreground pb-3 font-mono font-bold md:pb-0">
					<span className="text-accent-foreground-weak">#</span>
					<input
						type="text"
						value={input.toUpperCase()}
						onChange={(e) => applyValue(e.target.value.toLowerCase())}
						onPointerDown={stop}
						onFocus={stop}
						id="hero-hex"
						data-intro-pending={introPending || undefined}
						aria-label="Brand hex color"
						className="min-w-0 flex-1 bg-transparent caret-current read-only:caret-transparent focus-visible:outline-hidden md:-mb-[0.06em] md:w-[6.3ch] md:flex-initial"
						maxLength={6}
						spellCheck={false}
						autoComplete="off"
						autoCorrect="off"
						autoCapitalize="off"
						data-form-type="other"
						readOnly={isActive}
					/>
				</label>

				<div className="hero-copy flex flex-col pt-2">
					<h1 className="hero-heading max-w-3xl text-3xl leading-none font-light tracking-tight text-balance">
						{notFound ? (
							'Page not found.'
						) : (
							<>
								Theming for colors you{' '}
								<strong className="font-extrabold italic">don't</strong>{' '}
								control.
							</>
						)}
					</h1>
					<div className="hero-actions flex flex-col gap-3 lg:gap-5">
						<p className="max-w-sm text-xs font-light md:text-sm lg:text-base">
							{notFound
								? 'Try another color here, or head back to hextimator.'
								: 'Any brand color in. Light and dark themes out, with WCAG contrast on every foreground.'}
						</p>
						<div className="flex flex-wrap items-center gap-3">
							<a
								href={notFound ? '/' : 'https://docs.hextimator.com'}
								target={notFound ? undefined : '_blank'}
								rel={notFound ? undefined : 'noopener noreferrer'}
								className="flex items-center gap-2 rounded-full bg-accent-foreground px-4 py-3 text-sm max-[380px]:px-3 md:px-5 leading-none text-accent transition-transform hover:-translate-y-0.5"
							>
								{notFound ? 'Back to home' : 'Get started'}
								<NavArrowRight
									width="1rem"
									height="1rem"
									className="transition-none"
								/>
							</a>
							{!notFound && (
								<a
									href="https://github.com/fgrgic/hextimator"
									target="_blank"
									rel="noopener noreferrer"
									className="flex items-center gap-2 rounded-full border border-accent-foreground px-4 py-3 text-sm max-[380px]:px-3 md:px-5 leading-none text-accent-foreground hover:bg-accent-strong"
								>
									<Github
										width="1rem"
										height="1rem"
										className="transition-none"
									/>
									GitHub
								</a>
							)}
						</div>
					</div>
				</div>
			</div>

			<div
				className={cn(
					'mx-auto flex w-full max-w-7xl items-end gap-4 px-4 pb-3 text-sm md:px-6',
					notFound ? 'justify-end' : 'justify-between',
				)}
			>
				{!notFound && (
					<div className="flex flex-col sm:flex-row sm:gap-x-1">
						<span className="font-light">Pick any color.</span>
						<span className="font-extrabold">Do your worst.</span>
					</div>
				)}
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
				canvasClassName="hero-picker"
				color={input}
				initialColor={initialColor}
				onColorSelect={applyValue}
				onInteract={stop}
			/>
		</section>
	);
}
