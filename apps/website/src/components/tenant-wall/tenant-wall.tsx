import { HextimatorScope, useHextimatorTheme } from 'hextimator/react';
import { Plus } from 'iconoir-react';
import { useRef, useState } from 'react';
import { landingDarkMode } from '../../landing-theme';
import { generateRandomColor } from '../../utils';
import { cn } from '../../utils/cn';
import { stopColorCycler } from '../hero/color-cycler-signal';
import { MiniApp } from './mini-app';
import { RuleControls } from './rule-controls';
import { NEW_PARTNER_NAMES, TENANTS } from './tenants';

const MOBILE_TENANTS = 4;

export function TenantWall() {
	const { color, setColor } = useHextimatorTheme();
	const [tenants, setTenants] = useState(TENANTS);
	const signups = useRef(0);

	const onboard = () => {
		const n = signups.current++;
		const hex = generateRandomColor(tenants[0]?.hex);
		const name = NEW_PARTNER_NAMES[n % NEW_PARTNER_NAMES.length];
		setTenants((prev) => [{ id: `new-${n}`, name, hex }, ...prev.slice(0, -1)]);
		stopColorCycler();
		setColor(hex);
	};

	return (
		<div className="grid items-start gap-6 md:grid-cols-[20rem_1fr] lg:gap-10">
			<div className="md:sticky md:top-24">
				<RuleControls />
			</div>
			<div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
				<button
					type="button"
					onClick={onboard}
					className="order-last col-span-2 m-1 flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-surface-weak p-4 text-left transition-colors hover:border-surface-foreground xl:order-none xl:col-span-1 xl:min-h-48 xl:flex-col xl:justify-center xl:gap-2 xl:text-center"
				>
					<Plus width="2rem" height="2rem" className="shrink-0" />
					<span className="flex flex-col xl:items-center">
						<span className="font-extrabold">Onboard a customer</span>
						<span className="text-xs font-light text-balance text-surface-foreground-weak">
							They bring a random brand color. Your app adapts.
						</span>
					</span>
				</button>
				{tenants.map(({ id, name, hex }, i) => {
					const isSelected = color.toLowerCase().replace('#', '') === hex;
					return (
						<button
							type="button"
							key={id}
							onClick={() => {
								stopColorCycler();
								setColor(hex);
							}}
							aria-label={`Theme this page with ${name} (#${hex})`}
							className={cn(
								'group flex min-w-0 cursor-pointer flex-col rounded-2xl p-1 transition-transform hover:-translate-y-1',
								i >= MOBILE_TENANTS && 'max-sm:hidden',
								id.startsWith('new-') && 'animate-[fade-in_0.4s_ease-out]',
								isSelected && 'ring-2 ring-surface-foreground',
							)}
						>
							<HextimatorScope
								defaultColor={hex}
								darkMode={landingDarkMode}
								className="flex flex-1 flex-col"
							>
								<MiniApp
									name={name}
									hex={hex}
									selected={isSelected}
									className="flex-1 group-hover:shadow-xl"
								/>
							</HextimatorScope>
						</button>
					);
				})}
			</div>
		</div>
	);
}
