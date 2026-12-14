// Waterfall labels three ways: Evidence main, with PR #3395, and with PR #3395 plus a one-line caller change.
import {
	buildWaterfallSteps,
	getWaterfallExtent,
	formatStepLabel
} from '../vendor/evidence/core/src/user-components/tags/waterfall_chart/waterfall-data';
import { label, type Range } from './evidence';

export type WfMode = 'main' | 'pr' | 'keep';
export type WfRow = { step: string; amount: number; kind?: 'total' };

/**
 * WaterfallChart.svelte L327-331 at 4c1b249, copied: one range for axis, labels and tooltip,
 * sized by the visible span. The component itself is not vendored (it needs ECharts and the
 * whole Svelte context); only these lines are.
 */
export function waterfallRange(steps: ReturnType<typeof buildWaterfallSteps>, fitToData: boolean) {
	const { min, max } = getWaterfallExtent(steps, { includeZero: !fitToData });
	const span = max - min;
	return { min, max: span > 0 ? span : Math.abs(max) };
}

/** The caller change that keeps Waterfall's span sizing under PR #3395: min 0, max unchanged. */
export const keepSpan = (r: Range): Range => ({ min: 0, max: r.max });

export function waterfall(rows: WfRow[], fitToData: boolean) {
	const steps = buildWaterfallSteps(rows, {
		xColumn: 'step',
		yColumn: 'amount',
		barTypeColumn: 'kind',
		appendTotal: true,
		totalLabel: 'Closing'
	});
	const extent = getWaterfallExtent(steps, { includeZero: !fitToData });
	const range = waterfallRange(steps, fitToData);
	const fmt = (mode: WfMode) => (v: number) =>
		mode === 'main'
			? label(v, 'usd', range, 'main')
			: mode === 'pr'
				? label(v, 'usd', range, 'pr')
				: label(v, 'usd', keepSpan(range), 'pr');
	const labels = (mode: WfMode) => steps.map((s) => formatStepLabel(s, fmt(mode)));
	const ends = (mode: WfMode) => [extent.min, extent.max].map(fmt(mode));
	return { steps, extent, range, labels, ends };
}
