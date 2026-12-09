import { Pause, Shuffle } from 'iconoir-react';
import { HextimatorIcon } from '../icons';

type HexFieldProps = {
	value: string;
	cycling: boolean;
	onEdit: () => void;
	onInput: (value: string) => void;
	onShuffle: () => void;
};

export function HexField({
	value,
	cycling,
	onEdit,
	onInput,
	onShuffle,
}: HexFieldProps) {
	return (
		<div className="flex items-baseline gap-1 text-2xl font-extrabold border-b border-surface-weak pb-1">
			<HextimatorIcon className="shrink-0" width="0.75em" height="0.75em" />
			<input
				type="text"
				value={value.toUpperCase()}
				onChange={(e) => onInput(e.target.value.toLowerCase())}
				onPointerDown={onEdit}
				onFocus={onEdit}
				aria-label="Hex color code"
				className="min-w-0 flex-1 bg-transparent focus:outline-none"
				maxLength={6}
				spellCheck={false}
				autoComplete="off"
				autoCorrect="off"
				autoCapitalize="off"
				data-form-type="other"
				readOnly={cycling}
			/>
			<button
				type="button"
				onClick={cycling ? onEdit : onShuffle}
				className="flex items-center gap-1.5 self-center text-sm font-normal text-surface-foreground-weak hover:text-surface-foreground cursor-pointer transition-colors"
			>
				{cycling ? (
					<>
						<Pause width="1em" height="1em" />
						Stop
					</>
				) : (
					<>
						<Shuffle width="1em" height="1em" />
						Shuffle
					</>
				)}
			</button>
		</div>
	);
}
