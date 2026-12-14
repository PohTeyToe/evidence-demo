// Reads a pasted spreadsheet column. Page code, not Evidence's.

export const MAX_VALUES = 500;

const CURRENCY = /CA\$|C\$|US\$|A\$|[$€£¥]|\b(?:CAD|USD|EUR|GBP)\b/gi;

// Above about 1e21 JavaScript prints numbers in exponent form and the formatter's labels break
// ("$1e+,288.0T"), so the paste box leaves out anything larger than this.
export const MAX_ABS = 1e18;

/** One cell to a number, or null. Accepts 1,234.5 / 1.234,5 / 1 234,5 / 4,5 / (12) / -$3 / 45%. */
export function parseNumber(raw: string): number | null {
	return parseCell(raw).value;
}

/**
 * The parser. `decimalComma` is true when the cell was a lone "4,5": ambiguous, read as 4.5,
 * and the page says so.
 */
export function parseCell(raw: string): { value: number | null; decimalComma: boolean } {
	const none = { value: null, decimalComma: false };
	let t = raw
		.replace(/[   ]/g, ' ')
		.replace(/[−‒–]/g, '-')
		.replace(CURRENCY, '')
		.trim();
	let neg = false;
	if (/^\(.*\)$/.test(t)) {
		neg = true;
		t = t.slice(1, -1).trim();
	}
	if (t.startsWith('-')) {
		neg = !neg;
		t = t.slice(1).trim();
	} else if (t.startsWith('+')) t = t.slice(1).trim();
	const pct = t.endsWith('%');
	if (pct) t = t.slice(0, -1).trim();

	let n: string | null = null;
	let decimalComma = false;
	if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) n = t.replace(/,/g, ''); // 1,234,567.89
	else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) n = t.replace(/\./g, '').replace(',', '.'); // 1.234.567,89
	else if (/^\d{1,3}(\.\d{3}){2,}$/.test(t)) n = t.replace(/\./g, ''); // 1.234.567
	else if (/^\d{1,3}( \d{3})+([.,]\d+)?$/.test(t)) n = t.replace(/ /g, '').replace(',', '.'); // 1 234 567,89
	else if (/^\d+,\d+$/.test(t)) {
		n = t.replace(',', '.'); // 4,5
		decimalComma = true;
	} else if (/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) n = t; // 1200, 0.45, 1e6
	if (n === null) return none;
	const v = Number(n);
	if (!Number.isFinite(v)) return none;
	if (v === 0) return { value: 0, decimalComma };
	return { value: (neg ? -v : v) / (pct ? 100 : 1), decimalComma };
}

/** Cells, one per line, tab, semicolon or pipe. A line that is not one number splits on spaces and ", ". */
export function cells(input: string): string[] {
	return input.split(/[\r\n\t;|]+/).flatMap((line) => {
		const l = line.trim();
		if (!l) return [];
		if (parseNumber(l) !== null) return [l];
		return l.split(/,\s+|\s+/).filter(Boolean);
	});
}

export function parseColumn(input: string, cap = MAX_VALUES) {
	const values: number[] = [];
	let skipped = 0;
	let extra = 0;
	let tooBig = 0;
	const decimalComma: string[] = [];
	for (const c of cells(input)) {
		const { value: v, decimalComma: dc } = parseCell(c);
		if (v === null) skipped++;
		else if (Math.abs(v) > MAX_ABS) tooBig++;
		else if (values.length < cap) {
			values.push(v);
			if (dc) decimalComma.push(c.trim());
		} else extra++;
	}
	return { values, skipped, extra, tooBig, decimalComma };
}

/** The line under the paste box: what was read, what was left out and why. */
export function statusLine(p: ReturnType<typeof parseColumn>, cap = MAX_VALUES): string {
	const n = p.values.length;
	const parts = [`${n.toLocaleString('en-US')} ${n === 1 ? 'number' : 'numbers'} read` + (p.extra ? ` (the first ${cap}; ${p.extra} more ignored)` : '')];
	if (p.skipped) parts.push(`${p.skipped} skipped`);
	if (p.tooBig) parts.push(`${p.tooBig} above 1e18 left out`);
	let line = parts.join(', ') + '.';
	if (p.decimalComma.length) {
		const first = p.decimalComma[0];
		const more = p.decimalComma.length - 1;
		line += ` "${first}" read as ${parseNumber(first)}${more ? ` (and ${more} more with a decimal comma)` : ''}.`;
	}
	return line + ' Nothing leaves this page.';
}
