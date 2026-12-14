<script lang="ts">
	import { chartRange, label, src } from './evidence';
	import { plain } from './data';

	let { values, onpick }: { values: number[]; onpick: (v: number) => void } = $props();

	const june = $derived(values[5]);
	const range = $derived(chartRange(values));
	// What each version feeds getAutoFormat (formatValue.ts L367-368 on main; PR #3395's line after).
	const readToday = $derived(range.max ? Math.abs(range.max) : 0);
	const readFixed = $derived(Math.max(Math.abs(range.min ?? 0), Math.abs(range.max ?? 0)));
	// The signed value PR #3395 ends up measuring: whichever end of the range is further from zero.
	const fixedSigned = $derived(Math.abs(range.min ?? 0) > Math.abs(range.max ?? 0) ? (range.min ?? 0) : (range.max ?? 0));

	// Zones of getAutoFormat for currency, lowest first, each with a December that lands in it.
	// The thresholds are the ones in formatValue.ts L370-392; the sample label is computed live.
	const ZONES = [
		{ name: 'zero', from: 0, to: 1, december: 0, note: 'a top value of zero means no scaling' },
		{ name: 'under 10', from: 1, to: 10, december: 8, note: 'two decimals' },
		{ name: '10 to 99', from: 10, to: 100, december: 60, note: 'one decimal' },
		{ name: '100 to 3,999', from: 100, to: 4000, december: -3000, note: 'whole dollars, no unit' },
		{ name: '4,000 to 999,499', from: 4000, to: 999500, december: -60000, note: 'thousands, no decimals' },
		{ name: '999,500 and up', from: 999500, to: 1e7, december: 1200000, note: 'millions, one decimal' }
	];
	const LOG_MIN = 0;
	const LOG_MAX = 7;
	// Zero gets its own small slot on the left; the rest is a log scale from $1 to $10M.
	const pos = (v: number) => (v < 1 ? 0 : 7 + ((Math.min(LOG_MAX, Math.log10(v)) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 93);
	const zoneOf = (v: number) => ZONES.findIndex((z) => v >= z.from && v < z.to);
	const sample = (z: (typeof ZONES)[number]) => {
		const vals = [...values.slice(0, 11), z.december];
		return label(june, 'usd', chartRange(vals), 'main');
	};

	// Both markers wait at $0 until the ladder scrolls into view, then slide to what each version reads.
	let seen = $state(false);
	function reveal(node: HTMLElement) {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
			seen = true;
			return;
		}
		const io = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					seen = true;
					io.disconnect();
				}
			},
			{ threshold: 0.6 }
		);
		io.observe(node);
		return { destroy: () => io.disconnect() };
	}
	const at = (v: number) => (seen ? pos(v) : 0);
</script>

<section class="band">
	<div class="wrap">
		<h2>One number picks the format for the whole chart</h2>
		<p class="lede">
			Evidence main picks units and decimals from the column's highest value, here the best month. The lowest value is never read, even when it's the bigger number. Tap a zone to move December there.
		</p>

		<div class="ladder card" use:reveal>
			<div class="zones">
				{#each ZONES as z, i (z.name)}
					<button
						class="zone"
						class:hit={zoneOf(readToday) === i}
						style="left:{pos(z.from)}%; width:{pos(z.to) - pos(z.from)}%"
						onclick={() => onpick(z.december)}
						aria-label="Move December to {plain(z.december)}"
					>
						<span class="zl">{z.name}</span>
					</button>
				{/each}
				<div class="marker today" class:right={at(readToday) > 70} class:left={at(readToday) < 20} style="left:{at(readToday)}%">
					<span>Evidence main reads<br /><b class="mono">{plain(range.max ?? 0)}</b></span>
				</div>
				<div class="marker fixed" class:right={at(readFixed) > 70} class:left={at(readFixed) < 20} style="left:{at(readFixed)}%">
					<span>PR #3395 reads<br /><b class="mono">{plain(fixedSigned)}</b></span>
				</div>
			</div>
			<div class="axis small">
				{#each [[0, '$0'], [1, '$1'], [100, '$100'], [10000, '$10k'], [1000000, '$1M']] as [v, t] (t)}
					<span style="left:{pos(Number(v))}%">{t}</span>
				{/each}
			</div>
		</div>

		<div class="samples">
			{#each ZONES as z, i (z.name)}
				<button class="sample card" class:hit={zoneOf(readToday) === i} onclick={() => onpick(z.december)}>
					<span class="small">Best month in "{z.name}"</span>
					<b class="mono">{sample(z)}</b>
					<span class="small">{z.note}</span>
				</button>
			{/each}
		</div>
		<details>
			<summary>See the code</summary>
			<pre class="mono code"><span class="dim">// core/src/user-components/formatValue.ts, getAutoFormat</span>
<span class="dim">362</span> function getAutoFormat(baseFormat: string, range?: Range): string {"{"}
<span class="dim">...</span>
<span class="bad"><span class="dim">367</span> 	if (range?.max) {"{"}</span>
<span class="bad"><span class="dim">368</span> 		const max = Math.abs(range.max);</span>
<span class="dim">369</span> 		// Determine decimals ... then units: t, b, m, k</pre>
			<p class="small"><a href={src('core/src/user-components/formatValue.ts', 362, 397)}>Open getAutoFormat on GitHub</a></p>
		</details>
	</div>
</section>

<style>
	.ladder { padding: 104px 18px 14px; overflow: hidden; }
	.zones { position: relative; height: 54px; }
	.zone { position: absolute; top: 0; height: 54px; border: 0; border-right: 2px solid #fff; cursor: pointer; background: #eef0f6; padding: 0 4px; overflow: hidden; transition: background 0.2s; }
	.zone:nth-child(1) { background: #f4f1ea; }
	.zone.hit { background: #ffe2dc; }
	/* The label sits on its own background above the marker lines, so a line never runs through its text. */
	.zl { position: relative; z-index: 3; font-size: 11px; color: var(--ink-2); white-space: nowrap; background: rgba(255, 255, 255, 0.9); padding: 1px 5px; border-radius: 4px; }
	.marker { position: absolute; top: -62px; transform: translateX(-50%); transition: left 0.25s cubic-bezier(0.2, 0.8, 0.2, 1); text-align: center; font-size: 12px; line-height: 1.25; white-space: nowrap; pointer-events: none; }
	.marker.right { transform: translateX(-100%); text-align: right; }
	.marker.right::after { margin: 4px 0 0 auto; }
	.marker.left { transform: none; text-align: left; }
	.marker.left::after { margin: 4px auto 0 0; }
	.marker::after { content: ''; display: block; width: 2px; height: 78px; margin: 4px auto 0; }
	.marker span { display: inline-block; background: #fff; padding: 0 2px; position: relative; }
	/* The PR marker sits a row higher so the two labels never overlap, at any width. */
	.marker.today { color: #a3302a; z-index: 2; } .marker.today::after { background: var(--red); }
	.marker.fixed { color: #0b6b4c; top: -96px; z-index: 1; } .marker.fixed::after { background: var(--green); height: 112px; }
	.axis { position: relative; height: 18px; margin-top: 8px; }
	.axis span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
	.axis span:first-child { transform: none; }
	.samples { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 16px 0; }
	.sample { display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; text-align: left; cursor: pointer; transition: transform 0.2s, border-color 0.2s; }
	.sample b { font-size: 19px; color: var(--ink); overflow-wrap: anywhere; }
	.sample.hit { border-color: var(--red); transform: translateY(-2px); }
	.code { background: #14182b; color: #e8eaf2; padding: 14px; border-radius: 10px; overflow-x: auto; font-size: 13px; line-height: 1.6; }
	.code .dim { color: #7a8096; }
	.code .bad { background: rgba(217, 71, 63, 0.3); display: inline-block; width: 100%; }
	@media (max-width: 720px) {
		.samples { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.zl { display: none; }
		.axis span:nth-child(2) { display: none; }
		.sample b { font-size: 15.5px; }
	}
</style>
