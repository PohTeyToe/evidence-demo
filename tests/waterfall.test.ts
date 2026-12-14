import { describe, it, expect } from 'vitest';
import { formatValue } from '../src/vendor/evidence/core/src/user-components/formatValue';
import { formatValue as pr } from '../src/vendor/evidence/core/src/user-components/formatValue.pr3395';
import { waterfall } from '../src/lib/waterfall';
import { WATERFALLS } from '../src/lib/data';

describe('Waterfall with fit_to_data, through upstream waterfall-data.ts and the WaterfallChart.svelte range lines', () => {
	it('a -$1B opening and a +$1,000 gain: the two ends collapse to -$1.0B under PR #3395', () => {
		const w = waterfall([{ step: 'Opening', amount: -1_000_000_000, kind: 'total' }, { step: 'Gain', amount: 1000 }], true);
		expect(w.extent).toEqual({ min: -1_000_000_000, max: -999_999_000 });
		expect(w.range).toEqual({ min: -1_000_000_000, max: 1000 });
		expect(w.ends('main')).toEqual(['-$1,000,000,000', '-$999,999,000']);
		expect(w.ends('pr')).toEqual(['-$1.0B', '-$1.0B']);
		expect(w.ends('keep')).toEqual(['-$1,000,000,000', '-$999,999,000']);
		expect(w.labels('main')).toEqual(['-$1,000,000,000', '+$1,000', '-$999,999,000']);
		expect(w.labels('pr')).toEqual(['-$1.0B', '+$0.0B', '-$1.0B']);
	});
	it('a $1.2M balance that moves by thousands: every change prints $0.0M under PR #3395', () => {
		const w = waterfall(WATERFALLS[1].rows, true);
		expect(w.range).toEqual({ min: 1_204_300, max: 8_200 });
		expect(w.labels('main')).toEqual(['$1,204k', '+$8k', '-$3k', '$1,209k']);
		expect(w.labels('pr')).toEqual(['$1.2M', '+$0.0M', '-$0.0M', '$1.2M']);
		expect(w.labels('keep')).toEqual(w.labels('main'));
		expect(w.ends('pr')).toEqual(['$1.2M', '$1.2M']);
	});
	it('without fit_to_data the range includes zero, and PR #3395 changes nothing', () => {
		for (const s of WATERFALLS) {
			const w = waterfall(s.rows, false);
			expect(w.labels('pr')).toEqual(w.labels('main'));
		}
	});
	it('the small account is unaffected even with fit_to_data', () => {
		const w = waterfall(WATERFALLS[0].rows, true);
		expect(w.labels('pr')).toEqual(w.labels('main'));
	});
	it('min 0 with the PR prints exactly what main prints: 320,000 label comparisons across 20,000 Waterfall-shaped ranges', () => {
		let seed = 7;
		const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
		let n = 0;
		let diff = 0;
		for (let i = 0; i < 20000; i++) {
			const a = (r() - 0.5) * 10 ** (r() * 13);
			const span = r() < 0.05 ? 0 : 10 ** (r() * 12 - 2);
			const range = { min: a, max: span > 0 ? span : Math.abs(a) };
			for (const v of [a, a + span, 0, span]) {
				for (const f of ['usd', 'num', 'pct', 'eur']) {
					n++;
					if (formatValue(v, f, '', range) !== pr(v, f, '', { min: 0, max: range.max })) diff++;
				}
			}
		}
		expect(n).toBe(320000);
		expect(diff).toBe(0);
	});
});
