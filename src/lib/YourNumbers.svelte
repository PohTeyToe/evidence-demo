<script lang="ts">
	import { tableRange, label, describe } from './evidence';
	import { parseColumn, statusLine } from './parse';

	const FORMATS = ['usd', 'cad', 'eur', 'gbp', 'num', 'pct'];
	// Made-up columns to start from. Paste your own over them.
	const SAMPLES = [
		{ name: 'Churned revenue by month', fmt: 'usd', text: '-1,840,000\n-2,215,000\n-1,960,500\n0\n-2,402,000' },
		{ name: 'Refunds by week', fmt: 'usd', text: '-18,240\n-22,610\n-19,875\n0\n-24,120' },
		{ name: 'Variance to budget', fmt: 'cad', text: '-1,250,000\n3\n-84,000\n420' },
		{ name: 'Margin change', fmt: 'pct', text: '-45%\n2%\n-12%\n0.5%' },
		{ name: 'Revenue, never negative', fmt: 'usd', text: '1,250,000\n3\n84,000\n420' }
	];

	let text = $state(SAMPLES[0].text);
	let fmt = $state(SAMPLES[0].fmt);

	const parsed = $derived(parseColumn(text));
	const range = $derived(tableRange(parsed.values, fmt));
	const rows = $derived(
		parsed.values.map((v) => ({ v, today: label(v, fmt, range, 'main'), fixed: label(v, fmt, range, 'pr') }))
	);
	const changed = $derived(rows.filter((r) => r.today !== r.fixed).length);
	// A value far below the column's largest prints as 0.0 with a unit once the column scales.
	const zeroed = $derived(rows.some((r) => r.v !== 0 && /(^|[^\d.])0\.0+\s*[kMBT]/.test(r.fixed)));
	const big = $derived(Math.max(1e-12, ...parsed.values.map(Math.abs)));
	const status = $derived(statusLine(parsed));
	const shapeOf = (s: string | undefined) => {
		if (!s) return '';
		const d = describe(s);
		const unit = { '': 'no unit', k: 'thousands', M: 'millions', B: 'billions', T: 'trillions' }[d.unit] ?? d.unit;
		return `${unit}, ${d.decimals} decimal${d.decimals === 1 ? '' : 's'}`;
	};
	const widest = $derived(rows.reduce((a, r) => (Math.abs(r.v) > Math.abs(a?.v ?? -1) ? r : a), rows[0]));
</script>

<section class="band" id="yours">
	<div class="wrap">
		<h2>Try a column of your own</h2>
		<p class="lede">Paste numbers from a spreadsheet, one per line. Pick a format. Both versions run in your browser through the same code as above.</p>
		<div class="chips">
			{#each SAMPLES as s (s.name)}
				<button onclick={() => { text = s.text; fmt = s.fmt; }} class:on={text === s.text}>{s.name}</button>
			{/each}
		</div>
		<div class="io">
			<div class="in card">
				<label for="nums" class="small">Your column</label>
				<textarea id="nums" bind:value={text} rows="8" spellcheck="false" class="mono"></textarea>
				<label class="fmt small">fmt=
					<select bind:value={fmt}>
						{#each FORMATS as f (f)}<option value={f}>{f}</option>{/each}
					</select>
				</label>
				{#if fmt === 'pct'}<span class="small hint">pct reads 0.45 as 45%. Typing 45% works too.</span>{/if}
				<span class="small" data-testid="status">{status}</span>
			</div>
			<div class="out card">
				{#if rows.length}
					<p class="verdict" class:same={changed === 0}>
						{#if changed === 0}
							Nothing changes for this column.
						{:else}
							{changed} of {rows.length} labels change with PR #3395.
						{/if}
					</p>
					<div class="legend small">
						<span><span class="pill today">Evidence main</span> {shapeOf(widest?.today)}</span>
						<span><span class="pill fixed">With PR #3395</span> {shapeOf(widest?.fixed)}</span>
					</div>
					<div class="rows">
						{#each rows.slice(0, 40) as r, i (i)}
							<div class="r" class:diff={r.today !== r.fixed}>
								<div class="bar"><i class:pos={r.v >= 0} style="width:{Math.max(1, (Math.abs(r.v) / big) * 100)}%"></i></div>
								<span class="mono t">{r.today}</span>
								<span class="mono f">{r.fixed}</span>
							</div>
						{/each}
					</div>
					{#if rows.length > 40}<p class="small">Showing 40 of {rows.length}.</p>{/if}
					{#if zeroed}<p class="small">Values far below the column's largest print as 0.0 with a unit under the PR. A column that never goes negative already does that on main.</p>{/if}
				{:else}
					<p class="small">No numbers yet. Try one of the columns above.</p>
				{/if}
			</div>
		</div>
	</div>
</section>

<style>
	.chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
	.chips button { border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 6px 12px; cursor: pointer; font-size: 13.5px; }
	.chips button.on { border-color: var(--blue); background: var(--blue-soft); }
	.io { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 16px; }
	.in, .out { padding: 16px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
	textarea { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; font-size: 14px; resize: vertical; background: #fdfcf9; }
	select { font: inherit; border: 1px solid var(--line); border-radius: 8px; padding: 4px 6px; background: #fff; }
	.hint { color: var(--ink-2); }
	.verdict { margin: 0; font-size: 18px; font-weight: 700; color: #a3302a; }
	.verdict.same { color: #0b6b4c; }
	.legend { display: flex; gap: 14px; flex-wrap: wrap; }
	/* One grid for every row, so both label columns are as wide as their longest label and every bar track shares one scale. */
	.rows { display: grid; grid-template-columns: minmax(40px, 1fr) auto auto; column-gap: 12px; row-gap: 6px; }
	.r { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: center; font-size: 13.5px; padding: 4px 6px; border-radius: 6px; }
	.r.diff { background: #fff6f4; }
	.r .t { color: #a3302a; text-align: right; }
	.r .f { color: #0b6b4c; text-align: right; min-width: 70px; }
	.r:not(.diff) .t, .r:not(.diff) .f { color: var(--ink-2); }
	.bar { height: 10px; background: #f3f1ec; border-radius: 3px; overflow: hidden; }
	.bar i { display: block; height: 100%; background: #e98b84; transition: width 0.25s; }
	.bar i.pos { background: var(--green); }
	@media (max-width: 760px) {
		.io { grid-template-columns: minmax(0, 1fr); }
		.rows { grid-template-columns: minmax(30px, 1fr) auto auto; column-gap: 8px; }
		.r { font-size: 12.5px; }
	}
</style>
