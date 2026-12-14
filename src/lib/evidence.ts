// The only bridge between this page and Evidence's code. Every report label on the page comes from here.
import { formatValue } from '../vendor/evidence/core/src/user-components/formatValue';
import { formatValue as formatValuePr } from '../vendor/evidence/core/src/user-components/formatValue.pr3395';
import { getMinMax } from '../vendor/evidence/core/src/user-components/getMinMax';
import { calculateFormatRanges } from '../vendor/evidence/core/src/user-components/tags/table/table-viz';

export const EVIDENCE_COMMIT = '4c1b2496f3847f4c5ec0b3f424904b6c96cd4b4e';
export const SHORT_COMMIT = EVIDENCE_COMMIT.slice(0, 7);
export const PR_URL = 'https://github.com/evidence-dev/evidence/pull/3395';
export const PR_AUTHOR_URL = 'https://github.com/davidcelekli';
export const src = (path: string, from?: number, to?: number) =>
	`https://github.com/evidence-dev/evidence/blob/${EVIDENCE_COMMIT}/${path}` +
	(from ? `#L${from}` + (to ? `-L${to}` : '') : '');

/** 'main' is Evidence main at 4c1b249. 'pr' is the same file with open PR #3395 applied. */
export type Mode = 'main' | 'pr';
export type Range = { min: number | null; max: number | null };

/** The {min, max} a Bar or Line chart computes for its y axis and data labels (getMinMax). */
export function chartRange(values: number[]): Range {
	return getMinMax(
		values.map((v) => ({ v })),
		'v'
	);
}

/** The {min, max} a Table computes for a column with an auto format such as fmt=usd. */
export function tableRange(values: number[], fmt: string): Range | undefined {
	const rows = values.map((v) => ({ v }));
	return calculateFormatRanges({
		columnMeta: [{ key: 'v', fmt } as never],
		sortedRows: rows as never
	}).get('v');
}

export function label(value: number, fmt: string, range: Range | undefined, mode: Mode): string {
	const f = mode === 'main' ? formatValue : formatValuePr;
	return String(f(value, fmt, String(value), range));
}

/** What getAutoFormat picked, read back from the label itself: unit and decimals. */
export function describe(text: string): { unit: string; decimals: number } {
	const m = /([\d,]+)(?:\.(\d+))?\s*([kMBT]?)/.exec(text.replace(/[^\d.,kMBT-]/g, ''));
	if (!m) return { unit: '', decimals: 0 };
	return { unit: m[3] ?? '', decimals: m[2]?.length ?? 0 };
}
