import { describe, it, expect } from 'vitest';
import { parseNumber, parseCell, parseColumn, statusLine } from '../src/lib/parse';

describe('paste box parsing', () => {
	it.each([
		['1 200', 1200],
		['1 234 567,5', 1234567.5],
		['4,5', 4.5],
		['1,234', 1234],
		['1,234,567.89', 1234567.89],
		['1.234.567,89', 1234567.89],
		['(2,500,000)', -2500000],
		['-$1,800', -1800],
		['$-1,800', -1800],
		['−12', -12],
		['C$3', 3],
		['CA$ 420', 420],
		['45%', 0.45],
		['-0.5%', -0.005],
		['0.45', 0.45],
		['1e6', 1000000],
		['0', 0],
		['-0', 0]
	])('%s reads as %d', (text, want) => {
		expect(parseNumber(text)).toBe(want);
	});
	it.each(['0x10', 'hello', '1,2,3', '12abc', '', '--5', 'Infinity', '1.2.3,4,5'])('%s is skipped', (text) => {
		expect(parseNumber(text)).toBeNull();
	});
	it('one cell per line; a line of several numbers splits', () => {
		expect(parseColumn('1 200\n4,5\n0x10\n3 4 5\n1, 2').values).toEqual([1200, 4.5, 3, 4, 5, 1, 2]);
		expect(parseColumn('1 200\n4,5\n0x10').skipped).toBe(1);
		expect(parseColumn('Revenue\t1,200\t-3').values).toEqual([1200, -3]);
	});
	it('leaves out values above 1e18 and says so', () => {
		const p = parseColumn('1e300\n-2e19\n1e18\n5');
		expect(p.values).toEqual([1e18, 5]);
		expect(p.tooBig).toBe(2);
		expect(statusLine(p)).toBe('2 numbers read, 2 above 1e18 left out. Nothing leaves this page.');
	});
	it('says when "4,5" is read with a decimal comma, and only then', () => {
		expect(parseCell('4,5')).toEqual({ value: 4.5, decimalComma: true });
		expect(parseCell('-$4,5')).toEqual({ value: -4.5, decimalComma: true });
		expect(parseCell('1,234').decimalComma).toBe(false);
		expect(parseCell('1 234,5').decimalComma).toBe(false);
		const one = parseColumn('4,5\n1,234\nhello');
		expect(one.decimalComma).toEqual(['4,5']);
		expect(statusLine(one)).toBe('2 numbers read, 1 skipped. "4,5" read as 4.5. Nothing leaves this page.');
		expect(statusLine(parseColumn('4,5\n2,25\n7'))).toBe('3 numbers read. "4,5" read as 4.5 (and 1 more with a decimal comma). Nothing leaves this page.');
		expect(statusLine(parseColumn('1,234\n5'))).toBe('2 numbers read. Nothing leaves this page.');
	});
	it('status line: singular, and the 500 cap', () => {
		expect(statusLine(parseColumn('5'))).toBe('1 number read. Nothing leaves this page.');
		expect(statusLine(parseColumn(Array.from({ length: 503 }, (_, i) => String(i + 1)).join('\n')))).toBe(
			'500 numbers read (the first 500; 3 more ignored). Nothing leaves this page.'
		);
	});
	it('reads the first 500 and counts the rest', () => {
		const p = parseColumn(Array.from({ length: 620 }, (_, i) => String(i + 1)).join('\n'));
		expect(p.values.length).toBe(500);
		expect(p.extra).toBe(120);
	});
});
