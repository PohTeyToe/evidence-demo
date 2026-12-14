<script lang="ts">
	import { untrack } from 'svelte';
	import { src, PR_URL, PR_AUTHOR_URL } from './evidence';
	import { waterfall, type WfMode } from './waterfall';
	import { WATERFALLS, plain } from './data';

	let pick = $state(1);
	let fit = $state(true);
	let mode = $state<WfMode>('pr');
	let width = $state(560);

	const MODES: { id: WfMode; name: string; pill: string }[] = [
		{ id: 'main', name: 'Evidence main', pill: 'today' },
		{ id: 'pr', name: 'With PR #3395', pill: 'fixed' },
		{ id: 'keep', name: 'PR + one Waterfall line', pill: 'keep' }
	];

	const w = $derived(waterfall(WATERFALLS[pick].rows, fit));
	const labels = $derived(w.labels(mode));
	const ends = $derived(w.ends(mode));
	const mainLabels = $derived(w.labels('main'));
	const diffFrom = (m: WfMode) => w.labels(m).filter((l, i) => l !== mainLabels[i]).length;
	// Main mode reports what the PR would change; the other two report their own difference from main.
	const differs = $derived(diffFrom(mode === 'main' ? 'pr' : mode));
	const collapsed = $derived(ends[0] === ends[1] && w.extent.min !== w.extent.max);

	// Drawing units are screen pixels (the viewBox follows the card's width), so text sizes are real sizes.
	const W = $derived(Math.max(260, Math.round(width)));
	const H = $derived(Math.round(Math.min(280, Math.max(230, W * 0.45))));
	const small = $derived(W < 420);
	const F = $derived({ bar: small ? 12 : 13, end: small ? 11 : 11.5, step: small ? 11 : 11.5 });
	// Axis-end labels get their own gutter on the right, sized to the longest one. On a narrow card
	// they move to a line under the chart, so the bars keep the full width.
	const PAD = $derived({ top: 40, bottom: 34, left: 6, right: small ? 6 : Math.max(...ends.map((e) => e.length)) * F.end * 0.6 + 12 });
	// Keeps a bar label inside the drawing: its centre moves in by half the label's estimated width.
	const labelX = (cx: number, text: string) => {
		const half = (text.length * F.bar * 0.64) / 2 + 2;
		return Math.min(W - PAD.right - half, Math.max(half, cx));
	};
	// With fit_to_data the floor sits 10% of the span below the lowest edge, as WaterfallChart.svelte L386-388 does.
	const span = $derived(w.extent.max - w.extent.min || Math.abs(w.extent.max) || 1);
	const lo = $derived(fit ? w.extent.min - span * 0.1 : Math.min(0, w.extent.min) - span * 0.04);
	const hi = $derived(fit ? w.extent.max + span * 0.1 : Math.max(0, w.extent.max) + span * 0.04);
	const y = (v: number) => {
		const c = Math.min(hi, Math.max(lo, v));
		return PAD.top + ((hi - c) / (hi - lo)) * (H - PAD.top - PAD.bottom);
	};
	const band = $derived((W - PAD.left - PAD.right) / w.steps.length);
	const COLORS = { total: '#214be6', increase: '#12936a', decrease: '#d9473f' } as const;

	const bars = $derived(
		w.steps.map((s) => {
			const a = s.kind === 'total' ? (fit ? (s.end < 0 ? hi : lo) : 0) : s.start;
			return { top: Math.min(y(a), y(s.end)), bottom: Math.max(y(a), y(s.end)) };
		})
	);

	// Bars glide to their new size over 250 ms when the bridge or fit_to_data changes. Still under reduced motion.
	let shown = $state<{ top: number; bottom: number }[]>([]);
	$effect(() => {
		const target = bars;
		const from = untrack(() => shown);
		const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (still || from.length !== target.length) {
			shown = target;
			return;
		}
		let raf = 0;
		const t0 = performance.now();
		const step = (now: number) => {
			const k = Math.min(1, (now - t0) / 250);
			const e = 1 - Math.pow(1 - k, 3);
			shown = target.map((t, i) => ({
				top: from[i].top + (t.top - from[i].top) * e,
				bottom: from[i].bottom + (t.bottom - from[i].bottom) * e
			}));
			if (k < 1) raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});
	const geo = $derived(shown.length === bars.length ? shown : bars);
</script>

<section class="band" id="waterfall">
	<div class="wrap">
		<h2>Checked on top of the PR: Waterfall zoomed to fit</h2>
		<p class="lede">
			With fit_to_data on, Waterfall sizes its labels by how far the bars move and passes the lowest included bar edge as range.min. PR #3395 reads range.min too, so a big balance that moves a little prints its changes in the balance's unit.
		</p>

		<div class="controls">
			<div class="chips" role="group" aria-label="Cash bridge">
				{#each WATERFALLS as s, i (s.name)}
					<button class:on={pick === i} onclick={() => (pick = i)}>{s.name} <small class="mono">{plain(s.rows[0].amount)}</small></button>
				{/each}
			</div>
			<label class="switch"><input type="checkbox" bind:checked={fit} /> <span class="mono">fit_to_data</span></label>
		</div>
		<div class="tabs" role="group" aria-label="Which code">
			{#each MODES as m (m.id)}
				<button class:on={mode === m.id} onclick={() => (mode = m.id)}><span class="pill {m.pill}">{m.name}</span></button>
			{/each}
		</div>

		<div class="stage">
			<div class="card chart">
				<div class="head">
					<b>Cash bridge, {WATERFALLS[pick].name.toLowerCase()}</b>
					<span class="verdict" class:ok={differs === 0}>
						{#if mode === 'keep'}{differs === 0 ? 'Same labels as main' : `${differs} of ${labels.length} labels differ from main`}{:else if differs === 0}PR #3395 changes no label here{:else}PR #3395 changes {differs} of {labels.length} labels{/if}
					</span>
				</div>
				<div class="draw" bind:clientWidth={width}>
					<svg viewBox="0 0 {W} {H}" width={W} height={H} role="img" aria-label="Waterfall chart. Labels: {labels.join(', ')}. Axis ends: {ends.join(' and ')}.">
						{#each [w.extent.min, w.extent.max] as v, i (i)}
							<line x1={PAD.left} x2={W - PAD.right + 4} y1={y(v)} y2={y(v)} stroke="#c9cdd9" stroke-dasharray="4 4" />
							{#if !small}
								<text class="end" class:same={collapsed} x={W - 2} y={y(v) + (i === 0 ? F.end + 1 : -3)} text-anchor="end" font-size={F.end}>{ends[i]}</text>
							{/if}
						{/each}
						{#each w.steps as s, i (s.name)}
							{@const g = geo[i]}
							{@const down = s.kind === 'total' ? s.end < 0 : s.end < s.start}
							<rect x={PAD.left + i * band + band * 0.2} y={g.top} width={band * 0.6} height={Math.max(2, g.bottom - g.top)} rx="3" fill={COLORS[s.kind]} />
							<text class="lab" x={labelX(PAD.left + i * band + band / 2, labels[i])} y={down ? g.bottom + F.bar + 3 : g.top - 6} text-anchor="middle" font-size={F.bar} font-weight="700">{labels[i]}</text>
							<text class="step" x={PAD.left + i * band + band / 2} y={H - 8} text-anchor="middle" font-size={F.step} fill="#7a8096">{s.name}</text>
						{/each}
					</svg>
				</div>
				{#if small}
					<p class="axis-ends">Axis ends (the dashed lines): <span class="end mono" class:same={collapsed}>{ends[0]}</span> and <span class="end mono" class:same={collapsed}>{ends[1]}</span></p>
				{/if}
				{#if collapsed}
					<p class="small warn">Both ends of the axis read {ends[0]}. Every tick between them goes through the same formatter and range.</p>
				{/if}
			</div>

			<div class="keepline">
				<b>The one line that keeps Waterfall as it is</b>
				<pre class="mono code"><span class="dim">// core/src/user-components/tags/waterfall_chart/WaterfallChart.svelte L330</span>
<span class="del">-		return {"{"} min, max: span > 0 ? span : Math.abs(max) {"}"};</span>
<span class="add">+		return {"{"} min: 0, max: span > 0 ? span : Math.abs(max) {"}"};</span></pre>
				<p class="small">
					With min at 0, the PR's measure is the span again, so Waterfall prints what it prints on main. Across 320,000 label comparisons over 20,000 random Waterfall-shaped ranges, it matches main every time (tests/waterfall.test.ts). It's one way to do it. The PR's author and the maintainers will know the better place.
				</p>
			</div>
		</div>
		<p class="small">
			Computed in your browser by Evidence's buildWaterfallSteps, getWaterfallExtent and formatStepLabel (<a href={src('core/src/user-components/tags/waterfall_chart/waterfall-data.ts')}>waterfall-data.ts</a>, unchanged) and the range lines of
			<a href={src('core/src/user-components/tags/waterfall_chart/WaterfallChart.svelte', 326, 332)}>WaterfallChart.svelte L326-332</a>, copied. The Svelte chart itself was read, not rendered here; this drawing is the page's.
			Formatter with <a href={PR_URL}>PR #3395</a> by <a href={PR_AUTHOR_URL}>David Celekli</a> applied as written.
		</p>
	</div>
</section>

<style>
	.controls { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
	.chips { display: flex; gap: 8px; flex-wrap: wrap; }
	.chips button { border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 6px 12px; cursor: pointer; font-size: 13.5px; }
	.chips button small { color: var(--ink-3); font-size: 11.5px; }
	.chips button.on { border-color: var(--blue); background: var(--blue-soft); }
	.switch { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; cursor: pointer; }
	.switch input { accent-color: var(--blue); width: 16px; height: 16px; }
	.tabs { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
	.tabs button { border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 4px; cursor: pointer; }
	.tabs button.on { border-color: var(--ink); }
	:global(.pill.keep) { background: var(--blue-soft); color: #1a3bb8; }
	.stage { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 20px; align-items: start; margin-bottom: 14px; }
	.chart { padding: 16px; min-width: 0; }
	.draw { min-width: 0; }
	.head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; }
	.verdict { font-size: 13px; font-weight: 600; color: #a3302a; background: var(--red-soft); padding: 3px 10px; border-radius: 999px; }
	.verdict.ok { color: #0b6b4c; background: var(--green-soft); }
	svg { width: 100%; height: auto; display: block; }
	.lab { fill: var(--ink); font-variant-numeric: tabular-nums; paint-order: stroke; stroke: #fff; stroke-width: 3px; }
	.end { fill: var(--ink-2); color: var(--ink-2); font-variant-numeric: tabular-nums; }
	.end.same { fill: #a3302a; color: #a3302a; font-weight: 700; }
	.axis-ends { margin: 4px 0 0; font-size: 12px; color: var(--ink-3); line-height: 1.6; }
	.axis-ends .end { white-space: nowrap; }
	.warn { color: #a3302a; margin: 6px 0 0; }
	.keepline { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
	.keepline .small { margin: 0; }
	.code { margin: 0; background: #14182b; color: #e8eaf2; padding: 14px; border-radius: 10px; font-size: 12.5px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; }
	.code .dim { color: #8b90a6; }
	.code .del { color: #ffb4ad; }
	.code .add { color: #a9f0cf; }
	@media (max-width: 900px) { .stage { grid-template-columns: minmax(0, 1fr); } }
</style>
