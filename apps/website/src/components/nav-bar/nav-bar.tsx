import { useHextimatorTheme } from 'hextimator/react';
import { HalfMoon, Menu, Pause, Shuffle, SunLight, Xmark } from 'iconoir-react';
import { Switch } from 'radix-ui';
import { type CSSProperties, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { cn } from '../../utils/cn';
import { Button } from '../button';
import { useHexControl } from '../hex-control';
import { HextimatorLogo } from '../hextimator-logo';
import { ThemeColorMeta } from '../theme-color-meta';

let restoreTransitionsFrame = 0;
let modeTransition: ViewTransition | undefined;

function DarkModeSwitch() {
	const { mode, setMode } = useHextimatorTheme();
	const isDark = mode === 'dark';

	return (
		<Switch.Root
			checked={isDark}
			onCheckedChange={(checked) => {
				const applyMode = () => {
					const root = document.documentElement;
					root.setAttribute('data-switching-mode', '');
					flushSync(() => setMode(checked ? 'dark' : 'light'));
					cancelAnimationFrame(restoreTransitionsFrame);
					restoreTransitionsFrame = requestAnimationFrame(() => {
						restoreTransitionsFrame = requestAnimationFrame(() => {
							root.removeAttribute('data-switching-mode');
						});
					});
				};

				modeTransition?.skipTransition();
				if (
					!document.startViewTransition ||
					window.matchMedia('(prefers-reduced-motion: reduce)').matches
				) {
					applyMode();
					return;
				}

				document.documentElement.dataset.modeTo = checked ? 'dark' : 'light';
				const transition = document.startViewTransition(applyMode);
				modeTransition = transition;
				void transition.finished.finally(() => {
					if (modeTransition === transition) modeTransition = undefined;
				});
			}}
			className="relative h-6 w-11 cursor-pointer rounded-full bg-surface-weak transition-colors duration-200 [view-transition-name:mode-switch] hover:bg-accent"
			aria-label="Toggle dark mode"
		>
			<Switch.Thumb
				data-mode-thumb=""
				className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-foreground"
				style={{
					translate: isDark ? '1.375rem' : '0.125rem',
					transition: 'translate 200ms ease-out',
				}}
			>
				{isDark ? (
					<HalfMoon width="0.75rem" className="text-surface" />
				) : (
					<SunLight width="0.75rem" className="text-surface" />
				)}
			</Switch.Thumb>
		</Switch.Root>
	);
}

// The hero is an accent field, so the transparent nav borrows accent colors until it floats.
const ON_ACCENT = {
	'--surface': 'var(--accent)',
	'--accent': 'var(--accent-weak)',
	'--surface-weak': 'var(--accent-strong)',
	'--surface-foreground': 'var(--accent-foreground)',
} as CSSProperties;

function NavLinks({
	homeLinks,
	onNavigate,
}: {
	homeLinks: boolean;
	onNavigate?: () => void;
}) {
	return (
		<>
			<Button
				href={homeLinks ? '/#features' : '#features'}
				variant="navigation"
				onClick={onNavigate}
			>
				Features
			</Button>
			<Button
				href={homeLinks ? '/#playground' : '#playground'}
				variant="navigation"
				onClick={onNavigate}
			>
				Playground
			</Button>
			<Button
				href="https://docs.hextimator.com"
				variant="navigation"
				onClick={onNavigate}
				target="_blank"
				rel="noopener noreferrer"
			>
				Docs
			</Button>
		</>
	);
}

function NavHex({ visible }: { visible: boolean }) {
	const { input, applyValue, isActive, stop, toggleShuffle } = useHexControl();

	return (
		<div
			className={cn(
				'flex h-6 items-center gap-1 rounded-full bg-surface-weak px-0.5 font-mono text-sm leading-none transition-[opacity,translate] duration-300',
				visible
					? 'translate-y-0 opacity-100'
					: 'pointer-events-none -translate-y-1 opacity-0',
			)}
			aria-hidden={!visible}
		>
			<span className="size-5 shrink-0 rounded-full bg-brand-exact" />
			<label className="flex items-center pl-1">
				#
				<input
					type="text"
					value={input.toUpperCase()}
					onChange={(e) => applyValue(e.target.value.toLowerCase())}
					onPointerDown={stop}
					onFocus={stop}
					aria-label="Brand hex color in navigation"
					tabIndex={visible ? 0 : -1}
					className="w-[6.2ch] bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2"
					maxLength={6}
					spellCheck={false}
					autoComplete="off"
					autoCorrect="off"
					autoCapitalize="off"
					data-form-type="other"
					readOnly={isActive}
				/>
			</label>
			<button
				type="button"
				onClick={toggleShuffle}
				tabIndex={visible ? 0 : -1}
				aria-label={isActive ? 'Stop shuffling colors' : 'Shuffle colors'}
				className="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-surface"
			>
				{isActive ? (
					<Pause width="0.7rem" height="0.7rem" />
				) : (
					<Shuffle width="0.7rem" height="0.7rem" />
				)}
			</button>
		</div>
	);
}

export function NavBar({ homeLinks = false }: { homeLinks?: boolean }) {
	const [open, setOpen] = useState(false);
	const [scrolled, setScrolled] = useState(false);
	const [pastHero, setPastHero] = useState(false);
	const { randomize } = useHexControl();

	useEffect(() => {
		const onScroll = () => {
			const y = window.scrollY;
			setScrolled((prev) => (prev ? y > 10 : y > 30));
			const heroHex = document.getElementById('hero-hex');
			setPastHero((heroHex?.getBoundingClientRect().bottom ?? Infinity) <= 64);
		};
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		onScroll();
		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	}, []);

	return (
		<header
			className={[
				'fixed top-0 left-0 right-0 z-50 transition-all duration-300 ease-[ease-in-out]',
				scrolled ? 'px-4 pt-2' : 'bg-accent px-0 pt-0',
			].join(' ')}
		>
			<ThemeColorMeta role={scrolled ? 'surface' : 'accent'} />
			<nav
				className={cn(
					'md:grid md:grid-cols-[1fr_auto_1fr] flex items-center justify-between px-6 text-surface-foreground transition-all duration-300 ease-[ease-in-out]',
					scrolled
						? 'py-2 pl-4 pr-3 -mx-2 md:mx-0 rounded-full bg-surface/70 backdrop-blur-lg shadow-lg'
						: 'py-4 rounded-none bg-transparent',
				)}
				style={scrolled ? undefined : ON_ACCENT}
			>
				<button
					type="button"
					className="origin-left transition-transform duration-300 cursor-pointer"
					style={{ transform: scrolled ? 'scale(0.9)' : 'scale(1)' }}
					onClick={randomize}
					aria-label="Theme this page with a random color"
				>
					<HextimatorLogo scale={0.6} />
				</button>
				<div className="hidden md:flex flex-row gap-4">
					<NavLinks homeLinks={homeLinks} />
				</div>
				<div className={'hidden items-center justify-end gap-4 md:flex'}>
					<NavHex visible={pastHero} />
					<DarkModeSwitch />
				</div>

				<div className={cn('flex items-center gap-3 md:hidden')}>
					<DarkModeSwitch />
					<button
						type="button"
						className="text-surface-foreground cursor-pointer"
						onClick={() => setOpen((v) => !v)}
						aria-label={open ? 'Close menu' : 'Open menu'}
					>
						{open ? <Xmark width="1.2rem" /> : <Menu width="1.2rem" />}
					</button>
				</div>
			</nav>
			{open && (
				<button
					type="button"
					className="fixed inset-0 z-40 md:hidden"
					onClick={() => setOpen(false)}
					aria-label="Close menu"
				/>
			)}
			<div
				className={cn(
					'absolute left-0 right-0 z-50 mx-4 mt-2 flex flex-col gap-2 px-4 py-3 rounded-2xl bg-surface/70 backdrop-blur-lg shadow-lg md:hidden transition-all duration-300',
					open
						? 'opacity-100 translate-y-0'
						: 'opacity-0 -translate-y-2 pointer-events-none',
				)}
			>
				<NavLinks homeLinks={homeLinks} onNavigate={() => setOpen(false)} />
			</div>
		</header>
	);
}
