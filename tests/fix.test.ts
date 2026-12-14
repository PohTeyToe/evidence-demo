import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
// @ts-expect-error plain .mjs helper
import { applyPr, BEFORE, AFTER, PR_BLOB } from '../scripts/make-pr.mjs';
import { formatValue } from '../src/vendor/evidence/core/src/user-components/formatValue';
import { formatValue as pr } from '../src/vendor/evidence/core/src/user-components/formatValue.pr3395';
import { getMinMax } from '../src/vendor/evidence/core/src/user-components/getMinMax';
import { netCash, DECEMBER_STORY } from '../src/lib/data';

const dir = 'src/vendor/evidence/core/src/user-components/';
const gitBlob = (text: string) => {
	const body = Buffer.from(text, 'utf8');
	return createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${body.length}\0`), body])).digest('hex');
};

describe('vendored code', () => {
	it('formatValue.ts is main at 4c1b249 (the blob PR #3395 starts from)', () => {
		expect(gitBlob(readFileSync(dir + 'formatValue.ts', 'utf8'))).toBe('b4c6bdca5f73ca11de8916ab6aae99eb7cc00aed');
	});
	it('formatValue.pr3395.ts is byte-identical to the file in PR #3395 (head d802f0c)', () => {
		const original = readFileSync(dir + 'formatValue.ts', 'utf8');
		const prText = readFileSync(dir + 'formatValue.pr3395.ts', 'utf8');
		expect(prText).toBe(applyPr(original));
		expect(gitBlob(prText)).toBe(PR_BLOB);
		const a = original.split(/\r?\n/);
		expect(a.slice(366, 368)).toEqual(BEFORE);
		expect(prText.split(/\r?\n/).slice(366, 370)).toEqual(AFTER);
	});
});

describe('Evidence main, unchanged', () => {
	const range = (vals: number[]) => getMinMax(vals.map((v) => ({ v })), 'v');
	it('an $8 December turns June into -$4,213,500.00', () => {
		const vals = netCash(DECEMBER_STORY);
		expect(formatValue(vals[5], 'usd', '', range(vals))).toBe('-$4,213,500.00');
		expect(pr(vals[5], 'usd', '', range(vals))).toBe('-$4.2M');
	});
	it('the same value alone, or its positive mirror, scales to millions', () => {
		expect(formatValue(-4213500, 'usd')).toBe('-$4.2M');
		expect(formatValue(4213500, 'usd', '', { min: 8, max: 4213500 })).toBe('$4.2M');
		expect(formatValue(-4213500, 'usd', '', { min: 8, max: 4213500 })).toBe('-$4.2M');
	});
	it('a top value of zero means no scaling', () => {
		expect(formatValue(-4213500, 'usd', '', { min: -4213500, max: 0 })).toBe('-$4,213,500');
	});
	it('when every value is a loss, the smallest loss (range.max) still counts', () => {
		expect(formatValue(-4213500, 'usd', '', { min: -4213500, max: -60000 })).toBe('-$4,214k');
	});
	it('percent columns too', () => {
		expect(formatValue(-0.45, 'pct', '', { min: -0.45, max: 0.02 })).toBe('-45.00%');
		expect(pr(-0.45, 'pct', '', { min: -0.45, max: 0.02 })).toBe('-45.0%');
	});
	it('PR #3395 leaves nonnegative ranges (min <= max) alone', () => {
		for (const max of [0.05, 3, 42, 999, 4000, 999499, 999500, 2e9, 2e12]) {
			for (const fmt of ['usd', 'num', 'pct', 'eur']) {
				for (const min of [0, max / 7, max]) {
					const r = { min, max };
					expect(pr(max / 3, fmt, '', r)).toBe(formatValue(max / 3, fmt, '', r));
				}
			}
		}
	});
});
