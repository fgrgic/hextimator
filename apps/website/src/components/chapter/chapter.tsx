import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '../../utils/cn';

type ChapterProps = Omit<ComponentPropsWithRef<'section'>, 'title'> & {
	title: ReactNode;
	description?: ReactNode;
};

export function Chapter({
	title,
	description,
	children,
	className,
	...rest
}: ChapterProps) {
	return (
		<section
			{...rest}
			className={cn(
				'mx-auto flex w-full min-w-0 max-w-7xl scroll-mt-20 flex-col gap-10 px-6 text-surface-foreground',
				className,
			)}
		>
			<header className="flex flex-col gap-5 border-t-2 border-surface-foreground pt-6">
				<h2 className="max-w-5xl text-4xl leading-[0.95] font-extrabold tracking-tight text-balance md:text-7xl">
					{title}
				</h2>
				{description && (
					<p className="max-w-3xl font-light text-pretty text-balance">
						{description}
					</p>
				)}
			</header>
			{children}
		</section>
	);
}
