import { afterEach, expect, mock, spyOn, test } from 'bun:test';
import { generateRandomColor } from '../src/utils';

afterEach(() => mock.restore());

test.each(['000000', '808080', 'ffffff'])(
	'accepts a distinct color immediately when shuffling from %s',
	(previous) => {
		const random = spyOn(Math, 'random').mockReturnValue(0.25);

		expect(generateRandomColor(previous)).toBe('444444');
		expect(random).toHaveBeenCalledTimes(6);
	},
);

test('returns a distinct color when every candidate is rejected', () => {
	const random = spyOn(Math, 'random').mockReturnValue(1 - Number.EPSILON);

	expect(generateRandomColor('#FFFFFF')).toBe('000000');
	expect(random).toHaveBeenCalledTimes(16 * 6);
});
