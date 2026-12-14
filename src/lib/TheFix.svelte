<script lang="ts">
	import { src, PR_URL, PR_AUTHOR_URL } from './evidence';
	import { run, SEEDS, COLUMNS } from './columns';

	// Opens on fixed seeds, so the first counts are the same on every visit. Shuffle draws new ones.
	let seeds = $state({ ...SEEDS });
	let shuffles = $state(0);
	const nonneg = $derived(run('nonnegative', seeds.nonnegative));
	const lossLed = $derived(run('loss-led', seeds['loss-led']));
	const fmtN = (n: number) => n.toLocaleString('en-US');

	function shuffle() {
		const draw = () => 1 + Math.floor(Math.random() * 2147483646);
		seeds = { nonnegative: draw(), 'loss-led': draw() };
		shuffles++;
	}
</script>

<section class="band">
	<div class="wrap">
		<h2>What PR #3395 changes</h2>
		<p class="lede">It measures the range by whichever end is further from zero, so a big loss counts as much as a big gain. Columns that never go negative keep their labels.</p>
		<pre class="mono diff card"><span class="dim">core/src/user-components/formatValue.ts</span>
<span class="del">-	if (range?.max) {"{"}</span>
<span class="del">-		const max = Math.abs(range.max);</span>
<span class="add">+	// Scale by the largest magnitude at either end, so a column whose values are</span>
<span class="add">+	// all zero or below picks the same unit and decimals as its positive mirror.</span>
<span class="add">+	const max = Math.max(Math.abs(range?.min ?? 0), Math.abs(range?.max ?? 0));</span>
<span class="add">+	if (max) {"{"}</span></pre>
		<p class="small prcredit"><a href={PR_URL}>PR #3395</a> by <a href={PR_AUTHOR_URL}>David Celekli</a>, opened Dec 11, with tests for negative and mixed ranges. Open, not yet reviewed.</p>

		<div class="trial card">
			<div class="checks">
				<div class="check">
					<b class="mono n">{fmtN(nonneg.columns - nonneg.changed)} of {fmtN(nonneg.columns)}</b>
					<span>random columns that never go negative print exactly as before</span>
					<span class="small">{fmtN(nonneg.labels)} labels compared, usd, num, eur and pct</span>
				</div>
				<div class="check">
					<b class="mono n red">{fmtN(lossLed.changed)} of {fmtN(lossLed.columns)}</b>
					<span>random columns whose biggest number is a loss get new labels</span>
					<span class="small">{fmtN(lossLed.labels)} labels compared</span>
				</div>
			</div>
			<div class="examples">
				<span class="small">A few of the columns that changed</span>
				{#key shuffles}
					<div class="ex-rows">
						<div class="ex head"><span></span><span class="pill today">Evidence main</span><span class="pill fixed">With PR #3395</span></div>
						{#each lossLed.examples as e, i (i)}
							<div class="ex">
								<span class="small">{e.fmt}, {e.size} values</span>
								<span class="mono t">{e.main}</span>
								<span class="mono f">{e.pr}</span>
							</div>
						{/each}
					</div>
				{/key}
			</div>
			<div class="go">
				<button class="shuffle" onclick={shuffle}>Shuffle {fmtN(COLUMNS)} columns</button>
				<span class="small" data-testid="seed">
					{shuffles ? `New random columns, seeds ${seeds.nonnegative} and ${seeds['loss-led']}.` : 'Same seeds on every visit until you shuffle.'}
					Computed in your browser by both formatter files.
				</span>
			</div>
		</div>
		<p class="small">
			Small values in a column scaled to millions read as $0.0M with the PR, the same as they already do in a column that never goes negative.
			Both versions run here: <a href={src('core/src/user-components/formatValue.ts')}>formatValue.ts</a> from main, and the same file with the PR applied.
			The counts hold when range.min is the column's lowest value. <a href="#waterfall">Waterfall passes something else.</a>
		</p>
	</div>
</section>

<style>
	.diff { margin: 0; padding: 18px; font-size: 13.5px; line-height: 1.8; background: #14182b; color: #e8eaf2; border: 0; white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; }
	.diff .dim { color: #8b90a6; }
	.diff .del { color: #ffb4ad; background: rgba(217, 71, 63, 0.22); display: inline-block; min-width: 100%; }
	.diff .add { color: #a9f0cf; background: rgba(18, 147, 106, 0.25); display: inline-block; min-width: 100%; }
	.prcredit { margin: 8px 2px 18px; }
	.trial { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); grid-template-areas: 'checks examples' 'go go'; gap: 18px 24px; padding: 18px; margin-bottom: 14px; }
	.checks { grid-area: checks; display: grid; gap: 14px; align-content: start; }
	.check { display: flex; flex-direction: column; gap: 4px; }
	.n { font-size: 26px; color: var(--green); letter-spacing: -0.02em; }
	.n.red { color: var(--red); }
	.examples { grid-area: examples; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
	.ex-rows { display: grid; grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr); column-gap: 14px; row-gap: 4px; animation: swap 0.25s ease-out; }
	.ex { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: baseline; padding: 6px 8px; border-radius: 6px; background: #fff6f4; }
	.ex .t { color: #a3302a; text-align: right; overflow-wrap: anywhere; }
	.ex .f { color: #0b6b4c; text-align: right; overflow-wrap: anywhere; }
	.ex.head { background: none; justify-items: end; padding-top: 0; padding-bottom: 0; }
	.go { grid-area: go; display: flex; align-items: center; gap: 14px; flex-wrap: wrap; border-top: 1px solid var(--line); padding-top: 14px; }
	.shuffle { border: 1px solid var(--blue); background: var(--blue-soft); color: #1a3bb8; font-weight: 600; border-radius: 999px; padding: 8px 16px; cursor: pointer; }
	@keyframes swap { from { opacity: 0.2; transform: translateY(4px); } }
	@media (max-width: 820px) {
		.trial { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'checks' 'examples' 'go'; }
		.diff { font-size: 12px; padding: 14px; line-height: 1.6; }
	}
	@media (max-width: 560px) {
		.ex-rows { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
		.ex > :first-child { grid-column: 1 / -1; }
		.ex.head > :first-child { display: none; }
		.ex { font-size: 13px; }
	}
</style>
