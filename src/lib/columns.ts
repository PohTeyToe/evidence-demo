// Random columns run through both formatter files: main and the same file with PR #3395.
// Page code, not Evidence's. The labels come from Evidence's formatValue.ts via label().
import { label } from './evidence';

export type Kind = 'nonnegative' | 'loss-led';
export const COLUMNS = 2000;
export const FORMATS = ['usd', 'num', 'eur', 'pct'];
/** The seeds the page opens with, so the first counts are the same on every visit. */
export const SEEDS: Record<Kind, number> = { nonnegative: 20261214, 'loss-led': 4213500 };

export function rng(seed: number) {
	return () => {
		seed = (seed * 1664525 + 1013904223) % 4294967296;
		return seed / 4294967296;
	};
}

/** A column of 2 to 11 values of a random size. A loss-led column's first value is a loss bigger than every gain. */
export function column(r: () => number, kind: Kind): number[] {
	const n = 2 + Math.floor(r() * 10);
	const scale = Math.pow(10, -2 + r() * 11);
	const out = Array.from({ length: n }, () => Math.round(r() * scale * 100) / 100);
	if (kind === 'loss-led') {
		const biggest = Math.max(...out);
		out[0] = -Math.round((biggest + 1) * (2 + r() * 50) * 100) / 100;
	}
	return out;
}

export type Example = { fmt: string; size: number; value: number; main: string; pr: string };

/** Runs `count` columns and counts the ones where any label differs between main and the PR. */
export function run(kind: Kind, seed: number, count = COLUMNS, keep = 4) {
	const r = rng(seed);
	let changed = 0;
	let labels = 0;
	const examples: Example[] = [];
	for (let i = 0; i < count; i++) {
		const vals = column(r, kind);
		const fmt = FORMATS[i % FORMATS.length];
		const range = { min: Math.min(...vals), max: Math.max(...vals) };
		let first: Example | null = null;
		for (const v of vals) {
			labels++;
			const main = label(v, fmt, range, 'main');
			const pr = label(v, fmt, range, 'pr');
			if (main !== pr && !first) first = { fmt, size: vals.length, value: v, main, pr };
		}
		if (first) {
			changed++;
			if (examples.length < keep) examples.push(first);
		}
	}
	return { columns: count, changed, labels, examples };
}
