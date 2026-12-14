<script lang="ts">
	import { chartRange, tableRange, label, src, type Mode } from './evidence';
	import { MONTHS } from './data';

	let { values }: { values: number[] } = $props();
	let mode = $state<Mode>('main');
	let showAll = $state(false);

	const june = $derived(values[5]);
	// BigValue / Value: one value, so formatValue uses the value itself as the range (formatValue.ts L428-433).
	const tile = $derived(label(june, 'usd', undefined, mode));
	// Table column with fmt=usd: min and max over the column (table-viz.ts L205-244).
	const tRange = $derived(tableRange(values, 'usd'));
	const rows = $derived(
		values.map((v, i) => ({ month: MONTHS[i], v, text: label(v, 'usd', tRange, mode) }))
	);
	// The table and the bars show the same months: June and the last quarter.
	const SHOWN = (i: number) => i === 5 || i >= 9;
	const shownRows = $derived(showAll ? rows : rows.filter((_, i) => SHOWN(i)));
	// Horizontal bar data labels: getMinMax over the x column (HorizontalBarChart.svelte L490, L569).
	const hRange = $derived(chartRange(values));
	const hMax = $derived(Math.max(...values.map(Math.abs)));
	const tableJune = $derived(rows[5].text);
	const agree = $derived(tile === tableJune);
</script>

<section class="band">
	<div class="wrap">
		<h2>Same report, same number, two spellings</h2>
		<p class="lede">
			A single-number tile sizes itself by its own value. Tables and charts size by the column's highest value. Put both on one page and they disagree about June.
		</p>
		<div class="tabs" role="group" aria-label="Which formatValue">
			<button class:on={mode === 'main'} onclick={() => (mode = 'main')}><span class="pill today">Evidence main</span></button>
			<button class:on={mode === 'pr'} onclick={() => (mode = 'pr')}><span class="pill fixed">With PR #3395</span></button>
		</div>

		<div class="report card" class:mismatch={!agree}>
			<div class="rhead">
				<b>Larkspur monthly cash</b>
				<span class="verdict" class:ok={agree}>{agree ? 'Tile and table agree' : 'Tile and table disagree'}</span>
			</div>
			<div class="grid">
				<div class="tile">
					<span class="small">BigValue · June net cash</span>
					<b class="mono big">{tile}</b>
					<a class="small" href={src('core/src/user-components/tags/bigvalue/BigValue.svelte', 196)}>no range passed, so its own value</a>
				</div>

				<div class="tbl">
					<span class="small">Table · net_cash fmt=usd</span>
					<table>
						<tbody>
							{#each shownRows as r (r.month)}
								<tr class:june={r.month === 'Jun'}><td>{r.month}</td><td class="mono num">{r.text}</td></tr>
							{/each}
						</tbody>
					</table>
					<button class="more small" onclick={() => (showAll = !showAll)}>{showAll ? 'Show fewer rows' : 'Show all 12 rows'}</button>
					<a class="small" href={src('core/src/user-components/tags/table/table-viz.ts', 205, 244)}>column min and max</a>
				</div>

				<div class="hbar">
					<span class="small">Horizontal bar · data labels</span>
					<div class="hrows">
						{#each values as v, i (i)}
							{#if SHOWN(i)}
								<div class="hrow">
									<span class="m">{MONTHS[i]}</span>
									<div class="track">
										<i class:pos={v >= 0} style="width:{Math.max(1, (Math.abs(v) / hMax) * 100)}%"></i>
									</div>
									<span class="mono lab">{label(v, 'usd', hRange, mode)}</span>
								</div>
							{/if}
						{/each}
					</div>
					<a class="small" href={src('core/src/user-components/tags/series_charts/horizontal_bar_chart/HorizontalBarChart.svelte', 490)}>getMinMax over the column</a>
				</div>
			</div>
		</div>
		<p class="small">
			A plain one-series Bar or Line chart passes the series min and max to its y axis (<a href={src('core/src/user-components/tags/series_charts/combo_chart/YAxisModel.svelte.ts', 159, 163)}>YAxisModel</a>) and its data labels (<a href={src('core/src/user-components/tags/series_charts/combo_chart/series/SeriesModel.svelte.ts', 397, 401)}>SeriesModel</a>). Stacks and axis overrides change the range. These call paths were read, not rendered; the panels above are drawn by this page.
		</p>
	</div>
</section>

<style>
	.tabs { display: flex; gap: 8px; margin-bottom: 14px; }
	.tabs button { border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 4px; cursor: pointer; }
	.tabs button.on { border-color: var(--ink); }
	.report { padding: 18px; transition: box-shadow 0.3s; }
	.report.mismatch { box-shadow: 0 0 0 3px var(--red-soft); }
	.rhead { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
	.verdict { font-size: 13px; font-weight: 600; color: #a3302a; background: var(--red-soft); padding: 3px 10px; border-radius: 999px; }
	.verdict.ok { color: #0b6b4c; background: var(--green-soft); }
	.grid { display: grid; grid-template-columns: 0.8fr 1fr 1.3fr; gap: 16px; }
	.grid > div { display: flex; flex-direction: column; gap: 8px; min-width: 0; border: 1px solid var(--line); border-radius: 10px; padding: 12px; }
	.big { font-size: clamp(26px, 3vw, 36px); letter-spacing: -0.02em; color: var(--red); }
	table { width: 100%; border-collapse: collapse; font-size: 14px; }
	td { padding: 5px 4px; border-bottom: 1px solid #f0ede6; }
	td.num { text-align: right; }
	tr.june td { background: #fff2ef; font-weight: 700; }
	.more { border: 0; background: none; text-align: left; padding: 0; cursor: pointer; text-decoration: underline; }
	/* One grid for all rows: the label column is as wide as the longest label, so every track has the same length and one scale. */
	.hrows { display: grid; grid-template-columns: 30px minmax(0, 1fr) auto; column-gap: 8px; row-gap: 8px; }
	.hrow { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: center; font-size: 13px; }
	.lab { text-align: right; }
	.track { height: 12px; background: #f3f1ec; border-radius: 3px; overflow: hidden; }
	.track i { display: block; height: 100%; background: #e98b84; transition: width 0.25s; }
	.track i.pos { background: var(--green); }
	.lab { font-size: 12.5px; white-space: nowrap; }
	@media (max-width: 860px) { .grid { grid-template-columns: 1fr; } }
</style>
