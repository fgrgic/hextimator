import type { ComponentPropsWithRef } from 'react';
import { cn } from '../../utils/cn';

type SectionProps = ComponentPropsWithRef<'div'> & {
	title: string;
	description: string;
	reversed?: boolean;
	stacked?: boolean;
};

export function Section({
	title,
	description,
	children,
	reversed,
	stacked,
	...rest
}: SectionProps) {
	if (stacked) {
		return (
			<div
				{...rest}
				className={cn(
					'flex mx-auto min-w-0 w-full max-w-5xl flex-col mb-8 px-6 text-surface-foreground gap-6',
					rest.className,
				)}
			>
				<div className="flex flex-col gap-1">
					<h2>{title}</h2>
					<p className="font-light text-sm">{description}</p>
				</div>
				<div className="w-full">{children}</div>
			</div>
		);
	}

	return (
		<div
			{...rest}
			className={cn(
				'flex mx-auto min-w-0 w-full max-w-5xl flex-col items-stretch mb-8 px-6 text-surface-foreground md:flex-row md:gap-8',
				reversed && 'md:flex-row-reverse',
				rest.className,
			)}
		>
			<div className="flex flex-col flex-1 justify-center">
				<h2>{title}</h2>
				<p className="text-sm font-light">{description}</p>
			</div>
			<div className="flex min-w-0 flex-1">{children}</div>
		</div>
	);
}
