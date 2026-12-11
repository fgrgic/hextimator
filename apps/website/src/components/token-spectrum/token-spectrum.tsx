import { useHextimatorTheme } from 'hextimator/react';
import {
	type CSSProperties,
	type Dispatch,
	type SetStateAction,
	useState,
} from 'react';
import { contrastRatio } from '../../utils';
import { cn } from '../../utils/cn';

const FILLS = [
	'surface-strong',
	'surface',
	'surface-weak',
	'accent-strong',
	'accent',
	'accent-weak',
	'positive',
	'negative',
	'caution',
	'brand-exact',
];

const SURFACE_ROLES = ['accent', 'positive', 'negative', 'caution'];

function foregroundFor(token: string) {
	return `${token.startsWith('brand-exact') ? 'brand-exact' : token.split('-')[0]}-foreground`;
}

function Band({
	mode,
	tokens,
	active,
	setActive,
}: {
	mode: 'light' | 'dark';
	tokens: Record<string, string>;
	active: string | null;
	setActive: Dispatch<SetStateAction<string | null>>;
}) {
	return (
		<div className="flex h-56 min-w-0 overflow-hidden rounded-2xl border border-surface-weak md:h-80">
			<span className="sr-only">{mode} theme</span>
			{FILLS.map((token) => {
				const fill = tokens[token];
				const fg = tokens[foregroundFor(token)];
				if (!fill || !fg) return null;
				const ratio = contrastRatio(fill, fg);
				const isActive = active === token;
				const roles = token.startsWith('surface')
					? SURFACE_ROLES.map((role) => ({
							role,
							color: tokens[`surface-foreground-${role}`],
						})).filter(({ color }) => color)
					: [];

				return (
					<button
						type="button"
						key={token}
						aria-expanded={isActive}
						onPointerEnter={(e) =>
							e.pointerType === 'mouse' && setActive(token)
						}
						onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
						onClick={(e) => {
							if ((e.nativeEvent as PointerEvent).pointerType === 'mouse')
								return;
							setActive((a) => (a === token ? null : token));
						}}
						className={cn(
							'relative min-w-0 cursor-pointer flex-col justify-between overflow-hidden p-2 text-left md:cursor-default md:p-3',
							/-(strong|weak)$/.test(token) ? 'hidden md:flex' : 'flex',
						)}
						style={{
							flex: isActive ? 3 : 1,
							backgroundColor: fill,
							color: fg,
							transition:
								'flex 400ms cubic-bezier(0.2, 0.8, 0.2, 1), background-color 0.3s, color 0.3s',
						}}
					>
						<span
							className={cn(
								'font-mono text-[0.6rem] whitespace-nowrap transition-opacity [writing-mode:vertical-rl] md:text-xs',
								isActive && roles.length > 0 && 'max-lg:opacity-0',
							)}
						>
							{token}
						</span>
						{roles.length > 0 && (
							<ul
								className={cn(
									'absolute left-2 transition-[top] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:left-3',
									isActive ? 'top-3' : 'top-[0.2rem] md:top-[0.375rem]',
								)}
							>
								{roles.map(({ role, color }, i) => (
									<li
										key={role}
										className={cn(
											'absolute top-0 left-0 transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
											isActive
												? 'translate-y-[calc(var(--i)*1.4rem)] md:translate-y-[calc(var(--i)*1.9rem)]'
												: 'translate-y-[calc(var(--i)*0.6rem)] md:translate-x-[calc(var(--i)*0.75rem)] md:translate-y-0',
										)}
										style={{ '--i': i, color } as CSSProperties}
									>
										<span
											className="absolute top-1/2 left-0 size-1.5 -translate-y-1/2 rounded-full md:size-2"
											style={{ backgroundColor: color }}
										/>
										<span
											className="flex items-baseline gap-2 whitespace-nowrap pl-3 transition-opacity duration-300 md:pl-4"
											style={{
												opacity: isActive ? 1 : 0,
												transitionDelay: isActive ? '150ms' : '0ms',
												transitionDuration: isActive ? '300ms' : '100ms',
											}}
										>
											<span className="text-sm leading-none font-extrabold md:text-xl">
												Aa
											</span>
											<span className="font-mono text-[0.6rem] md:text-xs">
												<span className="hidden md:inline">{role} </span>
												{contrastRatio(fill, color).toFixed(1)}
												<span className="hidden md:inline">:1</span>
											</span>
										</span>
									</li>
								))}
							</ul>
						)}
						<span className="flex flex-col-reverse md:flex-col">
							<span className="text-lg leading-none font-extrabold md:text-4xl mt-2 md:mt-0">
								Aa
							</span>
							<span
								className={cn(
									'font-mono text-[0.6rem] whitespace-nowrap transition-opacity md:text-xs',
									!isActive && 'max-md:opacity-0',
								)}
							>
								{ratio.toFixed(1)}
								<span style={{ color: tokens[`${foregroundFor(token)}-weak`] }}>
									:1
								</span>
							</span>
							<span
								className={cn(
									'font-mono text-[0.6rem] whitespace-nowrap uppercase transition-opacity md:text-xs',
									!isActive && 'opacity-0 lg:opacity-100',
								)}
							>
								{fill}
							</span>
						</span>
					</button>
				);
			})}
		</div>
	);
}

export function TokenSpectrum() {
	const { palette } = useHextimatorTheme();
	const [active, setActive] = useState<string | null>(null);

	return (
		<div className="flex flex-col gap-3">
			<Band
				mode="light"
				tokens={palette.light as Record<string, string>}
				active={active}
				setActive={setActive}
			/>
			<Band
				mode="dark"
				tokens={palette.dark as Record<string, string>}
				active={active}
				setActive={setActive}
			/>
		</div>
	);
}
