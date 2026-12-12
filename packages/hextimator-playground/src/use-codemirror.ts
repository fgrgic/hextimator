import { autocompletion, closeBrackets } from '@codemirror/autocomplete';
import { toggleComment } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { EditorState } from '@codemirror/state';
import {
	color,
	oneDark,
	oneDarkHighlightStyle,
} from '@codemirror/theme-one-dark';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import { hextimatorCompletions } from './completions';

const syntaxColors = {
	[color.stone]: 'var(--hxp-muted-foreground)',
	[color.coral]: 'var(--surface-foreground-negative, var(--hxp-foreground))',
	[color.sage]: 'var(--surface-foreground-positive, var(--hxp-foreground))',
	[color.chalky]: 'var(--surface-foreground-caution, var(--hxp-foreground))',
	[color.violet]: 'var(--surface-foreground-accent, var(--hxp-foreground))',
	[color.malibu]: 'var(--surface-foreground-accent, var(--hxp-foreground))',
};

const syntaxStyles = Object.fromEntries(
	oneDarkHighlightStyle.specs.flatMap((spec) => {
		if (typeof spec.color !== 'string') return [];
		const className = oneDarkHighlightStyle.style(
			Array.isArray(spec.tag) ? [spec.tag[0]] : [spec.tag],
		);
		return className
			? [
					[
						`.cm-line .${className}`,
						{ color: syntaxColors[spec.color] ?? 'var(--hxp-foreground)' },
					],
				]
			: [];
	}),
);

type UseCodeMirrorOptions = {
	initialValue: string;
	onChange: (value: string) => void;
	fontSize?: number | string;
};

export function useCodeMirror({
	initialValue,
	onChange,
	fontSize = 14,
}: UseCodeMirrorOptions) {
	const containerRef = useRef<HTMLDivElement>(null);
	const viewRef = useRef<EditorView | null>(null);
	const onChangeRef = useRef(onChange);

	useEffect(() => {
		onChangeRef.current = onChange;
	});

	useEffect(() => {
		if (!containerRef.current) return;

		const state = EditorState.create({
			doc: initialValue,
			extensions: [
				lineNumbers(),
				javascript(),
				closeBrackets(),
				autocompletion({
					override: [hextimatorCompletions],
					activateOnTyping: true,
				}),
				oneDark,
				placeholder('Write your hextimator code here...'),
				EditorView.updateListener.of((update) => {
					if (update.docChanged) {
						onChangeRef.current(update.state.doc.toString());
					}
				}),
				EditorView.contentAttributes.of({
					'aria-label': 'Code editor',
				}),
				EditorView.theme(
					{
						'&.cm-editor': {
							fontSize:
								typeof fontSize === 'number' ? `${fontSize}px` : fontSize,
							height: '100%',
							backgroundColor: 'var(--hxp-background)',
							color: 'var(--hxp-foreground)',
						},
						'&.cm-editor .cm-content': {
							padding: '0.75em 0',
							caretColor: 'var(--hxp-foreground)',
						},
						'&.cm-editor .cm-gutters': {
							border: 'none',
							backgroundColor: 'var(--hxp-background)',
							color: 'var(--hxp-muted-foreground)',
							paddingRight: '0.5em',
						},
						'&.cm-editor .cm-cursor, &.cm-editor .cm-dropCursor': {
							borderLeftColor: 'var(--hxp-foreground)',
						},
						'.cm-placeholder': { color: 'var(--hxp-muted-foreground)' },
						'&.cm-editor .cm-tooltip': {
							backgroundColor: 'var(--hxp-background)',
							color: 'var(--hxp-foreground)',
							borderColor: 'var(--hxp-muted-foreground)',
						},
						'&.cm-editor .cm-tooltip-autocomplete > ul > li[aria-selected]': {
							backgroundColor: 'var(--hxp-hover-background)',
							color: 'var(--hxp-foreground)',
						},
						'&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
							{
								backgroundColor: 'var(--hxp-hover-background)',
							},
						...syntaxStyles,
						'.cm-lineNumbers .cm-gutterElement': {
							paddingLeft: '0.75em',
							paddingRight: '0.5em',
						},
					},
					{ dark: true },
				),
				keymap.of([
					{
						key: 'Mod-/',
						run: toggleComment,
					},
					{
						key: 'Tab',
						run: (view) => {
							view.dispatch(
								view.state.update(view.state.replaceSelection('  '), {
									scrollIntoView: true,
									userEvent: 'input',
								}),
							);
							return true;
						},
					},
				]),
			],
		});

		const view = new EditorView({
			state,
			parent: containerRef.current,
		});

		viewRef.current = view;

		return () => {
			view.destroy();
			viewRef.current = null;
		};
	}, [initialValue, fontSize]);

	return { containerRef, viewRef };
}
