import { useHextimatorTheme } from 'hextimator/react';
import { type CSSProperties, useId, useState } from 'react';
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
];

const SURFACE_ROLES = ['accent', 'positive', 'negative', 'caution'];

function foregroundFor(token: string) {
	return `${token.split('-')[0]}-foreground`;
}

function Band({
	mode,
	tokens,
	active,
	onHover,
	onSelect,
}: {
	mode: 'light' | 'dark';
	tokens: Record<string, string>;
	active: string | null;
	onHover: (token: string) => void;
	onSelect: (token: string) => void;
}) {
	const descriptionId = useId();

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
						key={token}
						type="button"
						aria-label={`${mode} ${token.replaceAll('-', ' ')}`}
						aria-describedby={`${descriptionId}-${token}`}
						aria-expanded={isActive}
						onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(token)}
						onClick={() => onSelect(token)}
						className={cn(
							'@container relative min-w-0 cursor-pointer flex-col justify-between overflow-hidden p-2 text-left md:p-3',
							/-(strong|weak)$/.test(token) ? 'hidden md:flex' : 'flex',
						)}
						style={{
							flex: isActive ? 3 : 1,
							backgroundColor: fill,
							color: fg,
							transition:
								'flex 400ms cubic-bezier(0.2, 0.8, 0.2, 1), background-color var(--brand-fade) ease-in-out, color var(--brand-fade) ease-in-out',
						}}
					>
						<span
							className={cn(
								'self-end font-mono text-[0.6rem] leading-none whitespace-nowrap transition-opacity [writing-mode:vertical-rl] md:text-xs md:leading-none',
								isActive && roles.length > 0 && '@max-[13rem]:opacity-0',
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
												: 'translate-y-[calc(var(--i)*0.6rem)]',
										)}
										style={{ '--i': i, color } as CSSProperties}
									>
										<span
											className="absolute top-1/2 left-0 size-1.5 -translate-y-1/2 rounded-full"
											style={{ backgroundColor: color }}
										/>
										<span
											className="flex w-max items-baseline gap-1 whitespace-nowrap pl-3 transition-opacity duration-300 @min-[10rem]:gap-2 @min-[10rem]:pl-4"
											style={{
												opacity: isActive ? 1 : 0,
												transitionDelay: isActive ? '150ms' : '0ms',
												transitionDuration: isActive ? '300ms' : '100ms',
											}}
										>
											<span className="text-sm leading-none font-extrabold @min-[10rem]:text-xl">
												Aa
											</span>
											<span className="flex items-baseline gap-1 font-mono text-[0.6rem] @min-[10rem]:text-xs">
												<span className="sr-only @min-[10rem]:not-sr-only">
													{role}
												</span>
												<span>{contrastRatio(fill, color).toFixed(1)}:1</span>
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
						<span id={`${descriptionId}-${token}`} hidden>
							Contrast {ratio.toFixed(1)} to 1.
							{isActive &&
								roles.map(
									({ role, color }) =>
										` ${role}: ${contrastRatio(fill, color).toFixed(1)} to 1.`,
								)}
						</span>
					</button>
				);
			})}
		</div>
	);
}

export function TokenSpectrum() {
	const { palette } = useHextimatorTheme();
	const [hovered, setHovered] = useState<string | null>(null);
	const [selected, setSelected] = useState<string | null>(null);
	const active = hovered ?? selected;
	const select = (token: string) => {
		setSelected((previous) => (previous === token ? null : token));
	};

	return (
		<div
			className="flex flex-col gap-3"
			onPointerLeave={(e) => e.pointerType === 'mouse' && setHovered(null)}
		>
			<Band
				mode="light"
				tokens={palette.light as Record<string, string>}
				active={active}
				onHover={setHovered}
				onSelect={select}
			/>
			<Band
				mode="dark"
				tokens={palette.dark as Record<string, string>}
				active={active}
				onHover={setHovered}
				onSelect={select}
			/>
		</div>
	);
}
