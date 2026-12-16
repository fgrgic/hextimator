import { parseColor } from 'hextimator';
import { useHextimatorTheme } from 'hextimator/react';
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { generateRandomColor } from '../../utils';
import { registerColorCyclerStop } from '../hero/color-cycler-signal';
import { useColorCycler } from '../hero/use-color-cycler';

type HexControl = {
	input: string;
	applyValue: (value: string, updateTheme?: boolean) => void;
	isActive: boolean;
	introPending: boolean;
	stop: () => void;
	toggleShuffle: () => void;
	randomize: () => void;
};

const HexControlContext = createContext<HexControl | null>(null);

function tryApplyColor(value: string, setColor: (c: string) => void) {
	try {
		if (parseColor(value)) setColor(value);
	} catch {
		// partial input, do nothing
	}
}

/** Shares the hero's hex input and shuffle state with the nav bar. */
export function HexControlProvider({
	children,
	autoShuffle = true,
}: {
	children: ReactNode;
	autoShuffle?: boolean;
}) {
	const { color, setColor } = useHextimatorTheme();
	const [initialColor] = useState(color);
	const [input, setInput] = useState(
		initialColor.replace('#', '').toLowerCase(),
	);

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

	const {
		isActive,
		introPending,
		stop: stopCycle,
		restart,
	} = useColorCycler(applyValue, initialColor, autoShuffle);

	const stop = useCallback(() => {
		clearTimeout(themeTimeout.current);
		stopCycle();
	}, [stopCycle]);

	useEffect(() => {
		registerColorCyclerStop(stop);
	}, [stop]);

	// Colors picked elsewhere on the page (tenant cards, footer) show up in the input.
	useEffect(() => {
		if (isActive) return;
		const current = color.replace('#', '').toLowerCase();
		setInput((prev) => (prev.toLowerCase() === current ? prev : current));
	}, [color, isActive]);

	const value = useMemo<HexControl>(
		() => ({
			input,
			applyValue,
			isActive,
			introPending,
			stop,
			toggleShuffle: () => {
				if (isActive) {
					stop();
				} else if (
					window.matchMedia('(prefers-reduced-motion: reduce)').matches
				) {
					applyValue(generateRandomColor(input));
				} else {
					restart(input);
				}
			},
			randomize: () => {
				stop();
				applyValue(generateRandomColor(input));
			},
		}),
		[input, applyValue, isActive, introPending, stop, restart],
	);

	return (
		<HexControlContext.Provider value={value}>
			{children}
		</HexControlContext.Provider>
	);
}

export function useHexControl() {
	const ctx = useContext(HexControlContext);
	if (!ctx) throw new Error('useHexControl needs a HexControlProvider');
	return ctx;
}
