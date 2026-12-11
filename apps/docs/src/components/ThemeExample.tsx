import { CodeEditor } from '@hextimator/playground';
import '@hextimator/playground/style.css';
import { partnerTheme } from '../examples/partner-theme';

const exampleColor = '#ff6677';

export default function ThemeExample() {
	return (
		<CodeEditor
			defaultCode={`hextimate('${exampleColor}', {
  ...baseTheme,
  style: {
    surfaceColor: '${partnerTheme.style.surfaceColor}',
    minContrastRatio: '${partnerTheme.style.minContrastRatio}',
  },
})`}
			color={exampleColor}
			outputClassName="docs-playground-output"
		/>
	);
}
