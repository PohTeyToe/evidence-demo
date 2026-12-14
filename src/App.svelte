<script lang="ts">
	import { onMount } from 'svelte';
	import Boardroom from './lib/Boardroom.svelte';
	import Ladder from './lib/Ladder.svelte';
	import WhereItShows from './lib/WhereItShows.svelte';
	import YourNumbers from './lib/YourNumbers.svelte';
	import TheFix from './lib/TheFix.svelte';
	import Waterfall from './lib/Waterfall.svelte';
	import { chartRange, label, src, SHORT_COMMIT, PR_URL, PR_AUTHOR_URL, type Mode } from './lib/evidence';
	import {
		DECEMBER_START,
		DECEMBER_STORY,
		PRESETS,
		netCash,
		plain,
		sliderToValue,
		valueToSlider
	} from './lib/data';

	let december = $state(DECEMBER_START);
	let mode = $state<Mode>('main');
	let playing = $state(false);
	let raf = 0;

	const values = $derived(netCash(december));
	const range = $derived(chartRange(values));
	const juneMain = $derived(label(values[5], 'usd', range, 'main'));
	const junePr = $derived(label(values[5], 'usd', range, 'pr'));
	// The headline's example is computed, not typed: June's label when December is the story value.
	const storyRange = chartRange(netCash(DECEMBER_STORY));
	const storyJune = label(netCash(DECEMBER_STORY)[5], 'usd', storyRange, 'main');

	function stop() {
		cancelAnimationFrame(raf);
		playing = false;
	}

	function play() {
		stop();
		const from = valueToSlider(DECEMBER_START);
		const to = valueToSlider(DECEMBER_STORY);
		const ms = 5200;
		let t0 = 0;
		playing = true;
		const tick = (now: number) => {
			t0 ||= now;
			const k = Math.min(1, (now - t0) / ms);
			const e = 1 - Math.pow(1 - k, 3);
			december = k < 1 ? sliderToValue(from + (to - from) * e) : DECEMBER_STORY;
			if (k < 1) raf = requestAnimationFrame(tick);
			else playing = false;
		};
		raf = requestAnimationFrame(tick);
	}

	function pick(v: number) {
		stop();
		december = v;
	}

	onMount(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) december = DECEMBER_STORY;
		else setTimeout(play, 600);
		return stop;
	});
</script>

<header class="wrap top">
	<div class="brand">
		<span class="logo" aria-hidden="true"><i></i><i></i><i></i></span>
		<b>Break-Even Day</b>
	</div>
	<span class="small">A demo built for Evidence by Abdallah Safi</span>
</header>

<main>
	<section class="wrap hero">
		<div class="copy">
			<h1>Your best month decides how Evidence prints your worst one.</h1>
			<p class="sub">
				On Evidence main, an ${DECEMBER_STORY} profit in December turns June's loss into
				<b class="mono loud">{storyJune}</b>.
			</p>

			<div class="control card" aria-label="Set December">
				<div class="row">
					<span class="q">How did December go?</span>
					<button class="play" onclick={() => (playing ? stop() : play())} aria-pressed={playing}>
						{playing ? 'Pause' : 'Replay'}
					</button>
				</div>
				<div class="presets">
					{#each PRESETS as p (p.value)}
						<button class:on={december === p.value} onclick={() => pick(p.value)}>
							<span>{p.label}</span><small class="mono">{plain(p.value)}</small>
						</button>
					{/each}
				</div>
				<label class="slider">
					<span class="sr">December net cash</span>
					<input
						type="range"
						min="-100"
						max="100"
						step="0.5"
						value={valueToSlider(december)}
						oninput={(e) => {
							stop();
							december = sliderToValue(Number((e.target as HTMLInputElement).value));
						}}
					/>
					<output class="mono">{plain(december)}</output>
				</label>
				<div class="compare">
					<button class:on={mode === 'main'} onclick={() => (mode = 'main')}>
						<span class="pill today">Evidence main</span>
						<b class="mono">{juneMain}</b>
					</button>
					<button class:on={mode === 'pr'} onclick={() => (mode = 'pr')}>
						<span class="pill fixed">With PR #3395</span>
						<b class="mono">{junePr}</b>
					</button>
				</div>
				<p class="small credit">
					Runs open <a href={PR_URL}>PR #3395</a> by <a href={PR_AUTHOR_URL}>David Celekli</a>, as written.
				</p>
			</div>
			<p class="small">
				Labels: Evidence's <a href={src('core/src/user-components/formatValue.ts', 362, 397)}>formatValue.ts</a> on main at {SHORT_COMMIT}.
				<a href={src('core/src/user-components/formatValue.ts', 367, 368)}>Lines 367-368</a> pick the format. Release 40.1.8 formats differently. The cash numbers are made up.
			</p>
		</div>
		<div class="art">
			<Boardroom {values} {mode} {playing} />
		</div>
	</section>

	<Ladder {values} onpick={pick} />
	<WhereItShows {values} />
	<YourNumbers />
	<TheFix />
	<Waterfall />
</main>

<footer class="wrap foot">
	<p>
		<b>What is real here.</b> The chart, table, tile and Waterfall labels come from Evidence's formatValue.ts, getMinMax.ts, table-viz.ts and waterfall-data.ts,
		copied unchanged from <a href="https://github.com/evidence-dev/evidence/tree/{SHORT_COMMIT}">evidence-dev/evidence main at {SHORT_COMMIT}</a> (MIT), plus Waterfall's range lines from WaterfallChart.svelte.
		The "With PR #3395" labels come from the same formatValue.ts with <a href={PR_URL}>PR #3395</a> by <a href={PR_AUTHOR_URL}>David Celekli</a> applied, byte for byte.
		The cash numbers are made up. The charts, tick positions, the boardroom, the explanations and the test counts come from this page, not from Evidence.
	</p>
	<p>
		Built by Abdallah Safi. <a href="https://github.com/PohTeyToe/evidence-demo">Source</a> Â·
		<a href="https://www.linkedin.com/in/abdallah-safi">LinkedIn</a>. Not affiliated with Evidence.
	</p>
</footer>

<style>
	.top { display: flex; justify-content: space-between; align-items: center; padding-top: 18px; padding-bottom: 6px; gap: 12px; flex-wrap: wrap; }
	.brand { display: flex; align-items: center; gap: 10px; font-size: 17px; }
	.logo { display: inline-flex; align-items: flex-end; gap: 2px; width: 26px; height: 26px; background: var(--blue); border-radius: 7px; padding: 6px 5px; }
	.logo i { display: block; width: 4px; background: #fff; border-radius: 1px; }
	.logo i:nth-child(1) { height: 5px; } .logo i:nth-child(2) { height: 9px; } .logo i:nth-child(3) { height: 13px; }

	/* On a desktop the hero fills the first screen, so the next section starts below the fold. */
	.hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 36px; align-items: center; padding-top: 22px; padding-bottom: 54px; min-height: calc(100svh - 40px); }
	h1 { font-size: clamp(30px, 4.3vw, 50px); line-height: 1.04; letter-spacing: -0.035em; margin: 0 0 14px; }
	.sub { font-size: 18px; color: var(--ink-2); margin: 0 0 20px; line-height: 1.45; }
	.loud { color: var(--red); background: var(--red-soft); padding: 1px 6px; border-radius: 6px; white-space: nowrap; }

	.control { padding: 16px; margin-bottom: 12px; box-shadow: 0 10px 30px -18px rgba(20, 24, 43, 0.35); }
	.row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
	.q { font-weight: 700; }
	.play { border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 4px 12px; font-size: 13px; cursor: pointer; }
	.presets { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
	.presets button { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; border: 1px solid var(--line); background: #fff; border-radius: 10px; padding: 7px 10px; cursor: pointer; text-align: left; transition: border-color 0.15s, background 0.15s; }
	.presets button span { font-weight: 600; font-size: 13.5px; }
	.presets button small { font-size: 11.5px; color: var(--ink-3); }
	.presets button.on { border-color: var(--blue); background: var(--blue-soft); }
	.slider { display: flex; align-items: center; gap: 12px; margin: 12px 0 10px; }
	.slider input { flex: 1; accent-color: var(--blue); min-width: 0; }
	.slider output { min-width: 96px; text-align: right; font-size: 14px; font-weight: 600; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
	.compare { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
	.compare button { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; border: 1px solid var(--line); background: #fff; border-radius: 10px; padding: 9px 10px; cursor: pointer; text-align: left; min-width: 0; }
	.compare button b { font-size: 16px; overflow-wrap: anywhere; }
	.compare button.on { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
	.credit { margin: 8px 0 0; }

	.art { min-width: 0; }
	.foot { border-top: 1px solid var(--line); padding-top: 26px; padding-bottom: 40px; color: var(--ink-2); font-size: 13.5px; line-height: 1.55; }

	@media (max-width: 880px) {
		.hero { grid-template-columns: minmax(0, 1fr); gap: 18px; padding-top: 10px; min-height: 0; }
		.art { order: -1; }
		.copy { display: contents; }
		h1 { order: -2; margin-bottom: 0; }
		.sub { order: -2; margin: 0; font-size: 16px; }
	}
	@media (max-width: 420px) {
		.presets { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	}
</style>
