import { describe, it, expect } from 'vitest';
import { run, SEEDS } from '../src/lib/columns';

describe('random columns through both formatter files', () => {
	it('the opening seeds give the counts the page opens on', () => {
		const nonneg = run('nonnegative', SEEDS.nonnegative);
		const loss = run('loss-led', SEEDS['loss-led']);
		expect([nonneg.columns, nonneg.changed, nonneg.labels]).toEqual([2000, 0, 13286]);
		expect([loss.columns, loss.changed, loss.labels]).toEqual([2000, 1137, 13004]);
	});
	it('any shuffled seed: no nonnegative column changes, and every example shown really differs', () => {
		for (const seed of [1, 42, 99991, 2147483646]) {
			expect(run('nonnegative', seed).changed).toBe(0);
			const loss = run('loss-led', seed);
			expect(loss.changed).toBeGreaterThan(0);
			expect(loss.examples.length).toBe(4);
			for (const e of loss.examples) expect(e.main).not.toBe(e.pr);
		}
	});
});
