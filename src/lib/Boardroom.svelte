<script lang="ts">
	import { chartRange, label, describe, type Mode } from './evidence';
	import { MONTHS } from './data';

	let { values, mode, playing = false }: { values: number[]; mode: Mode; playing?: boolean } = $props();

	// On a phone the 640-unit drawing shrinks to about 350 px, so text inside it is scaled up by k.
	let width = $state(640);
	const k = $derived(width < 560 ? 1.4 : 1);
	// Smallest text size, in drawing units, that still renders at 9.5 px on this screen.
	const fs = (size: number) => Math.max(size, 9.5 / Math.max(0.1, width / W));

	const W = 640;
	const SCREEN = { x: 64, y: 30, w: 512, h: 286 };
	const CHAR = 7.4; // average width of a 13px tick label character, for the y-axis gutter

	function niceStep(span: number): number {
		const raw = span / 4;
		const mag = Math.pow(10, Math.floor(Math.log10(raw)));
		const n = raw / mag;
		return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
	}

	// Same range the y axis and the data labels of an Evidence Bar chart get (getMinMax over the series).
	const range = $derived(chartRange(values));
	const lo = $derived(Math.min(0, ...values));
	const hi = $derived(Math.max(0, ...values));
	const step = $derived(niceStep(hi - lo || 1));
	const ticks = $derived.by(() => {
		const out: number[] = [];
		// A sliver above zero (a few dollars) gets no extra gridline above $0.
		const top = hi < step * 0.05 ? 0 : Math.ceil(hi / step) * step;
		for (let t = Math.floor(lo / step) * step; t <= top + 1e-9; t += step) out.push(t);
		return out;
	});
	const tickLabels = $derived(ticks.map((t) => label(t, 'usd', range, mode)));
	const gutter = $derived(Math.max(...tickLabels.map((s) => s.length)) * CHAR * (fs(13 * k) / 13) + 18);

	const plot = $derived({
		x: SCREEN.x + 14 + gutter,
		y: SCREEN.y + 70,
		w: SCREEN.w - 28 - gutter,
		h: SCREEN.h - 70 - 34
	});
	const yMin = $derived(ticks[0]);
	const yMax = $derived(ticks[ticks.length - 1]);
	const y = (v: number) => plot.y + ((yMax - v) / (yMax - yMin || 1)) * plot.h;
	const band = $derived(plot.w / values.length);

	const juneLabel = $derived(label(values[5], 'usd', range, mode));
	const decLabel = $derived(label(values[11], 'usd', range, mode));
	const shape = $derived(describe(juneLabel));
	const juneMillions = $derived((Math.abs(values[5]) / 1e6).toFixed(1));

	const mood = $derived(
		shape.unit === 'M' ? 'clear' : shape.decimals > 0 ? 'cents' : shape.unit === 'k' ? 'thousands' : 'zeros'
	);
	const bubbleText = $derived(
		{
			clear: `June, -$${juneMillions}M. Got it.`,
			cents: `Why are there cents on a $${juneMillions}M loss?`,
			thousands: `${juneLabel}... is that millions?`,
			zeros: `Can someone count the zeros?`
		}[mood]
	);
	const bubbleW = $derived(Math.min(W - 60, bubbleText.length * 7.3 * k + 30));
</script>

<div class="fit" bind:clientWidth={width}>
<svg viewBox="0 0 {W} 480" role="img" aria-label="A boardroom screen showing {values.length} months of net cash. June's label reads {juneLabel}.">
	<defs>
		<linearGradient id="wall" x1="0" x2="0" y1="0" y2="1">
			<stop offset="0" stop-color="#f3ede2" />
			<stop offset="1" stop-color="#ebe3d4" />
		</linearGradient>
		<linearGradient id="table" x1="0" x2="0" y1="0" y2="1">
			<stop offset="0" stop-color="#b9875a" />
			<stop offset="1" stop-color="#8e6340" />
		</linearGradient>
	</defs>
	<rect width={W} height="480" rx="22" fill="url(#wall)" />
	<!-- plant -->
	<g transform="translate(596 250)">
		<rect x="-14" y="40" width="28" height="34" rx="4" fill="#d9c7ad" />
		<path d="M0 42 C -30 10, -22 -20, -6 -34 C -4 -10, -2 10, 0 42Z" fill="#5fa37a" />
		<path d="M0 42 C 26 6, 24 -26, 8 -40 C 6 -14, 3 12, 0 42Z" fill="#4b8f68" />
	</g>
	<!-- TV -->
	<rect x={SCREEN.x - 10} y={SCREEN.y - 10} width={SCREEN.w + 20} height={SCREEN.h + 20} rx="12" fill="#1d2133" />
	<rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} rx="4" fill="#ffffff" />
	<rect x={W / 2 - 6} y={SCREEN.y + SCREEN.h + 10} width="12" height="26" fill="#2a2f45" />

	<!-- report header, in an Evidence report's style -->
	<text x={SCREEN.x + 16} y={SCREEN.y + 16 + 10 * k} font-size={13 * k} font-weight="700" fill="#14182b">Net cash by month, 2026</text>
	<text x={SCREEN.x + 16} y={SCREEN.y + 26 + 20 * k} font-size={fs(10.5 * k)} fill="#7a8096"
		>{k > 1 ? 'bar_chart y_fmt=usd' : 'bar_chart y=net_cash y_fmt=usd · labels by Evidence formatValue'}</text
	>

	<!-- y axis -->
	{#each ticks as t, i (t)}
		<line x1={plot.x} x2={plot.x + plot.w} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#9aa0b4' : '#eceef3'} />
		<text
			class="tick"
			class:long={describe(tickLabels[i]).unit === '' && Math.abs(t) >= 1e6}
			x={plot.x - 8}
			y={y(t) + 4 * k}
			text-anchor="end"
			font-size={fs(13 * k)}>{tickLabels[i]}</text
		>
	{/each}

	<!-- bars -->
	{#each values as v, i (i)}
		{@const top = y(Math.max(0, v))}
		{@const h = Math.max(1.5, Math.abs(y(v) - y(0)))}
		<rect
			x={plot.x + i * band + band * 0.18}
			y={top}
			width={band * 0.64}
			height={h}
			rx="2"
			fill={v >= 0 ? '#12936a' : i === 5 ? '#d9473f' : '#e98b84'}
			class:dec={i === 11}
		/>
		<text x={plot.x + i * band + band / 2} y={plot.y + plot.h + 14 + 4 * k} text-anchor="middle" font-size={fs(10.5 * (k > 1 ? 1.25 : 1))} fill="#7a8096"
			>{k > 1 ? MONTHS[i][0] : MONTHS[i]}</text
		>
	{/each}

	<!-- data labels on June and December -->
	<g class="datalabel">
		<text x={plot.x + 5 * band + band / 2 + band * 0.42} y={y(values[5]) - 6} font-size={14 * k} font-weight="700" fill="#a3302a"
			>{juneLabel}</text
		>
		<text
			x={Math.min(plot.x + 11 * band + band / 2, SCREEN.x + SCREEN.w - 10)}
			y={y(Math.max(0, values[11])) - 8}
			text-anchor="end"
			font-size={14 * k}
			font-weight="700"
			fill={values[11] >= 0 ? '#0b6b4c' : '#a3302a'}>{decLabel}</text
		>
	</g>

	<!-- the table and the board -->
	<path d="M40 480 L130 372 L510 372 L600 480 Z" fill="url(#table)" />
	<path d="M130 372 L510 372 L516 380 L124 380 Z" fill="#a77a50" />
	{#each [{ x: 150, hair: '#2b2118', shirt: '#4062d8' }, { x: 320, hair: '#c98b4e', shirt: '#2f8f6a' }, { x: 490, hair: '#3b3b3b', shirt: '#e0864a' }] as p, i (i)}
		<g transform="translate({p.x} 418)">
			<path d="M-54 62 C -50 20, 50 20, 54 62 Z" fill={p.shirt} />
			<circle cx="0" cy="0" r="27" fill="#e7b48f" />
			<path d="M-27 2 C -30 -30, 30 -32, 27 2 C 22 -12, -22 -12, -27 2Z" fill={p.hair} />
		</g>
	{/each}
	<!-- what the board says -->
	<g class="bubble" class:clear={mood === 'clear'}>
		<rect x={W - 26 - bubbleW} y={349 - 17 * k} width={bubbleW} height={34 * k} rx={17 * k} fill={mood === 'clear' ? '#e3f5ee' : '#fff4e0'} stroke={mood === 'clear' ? '#12936a' : '#f2a93b'} />
		<path d="M{W - 120} {348 + 17 * k} L{W - 128} {366 + 17 * k} L{W - 106} {348 + 17 * k} Z" fill={mood === 'clear' ? '#e3f5ee' : '#fff4e0'} />
		<text x={W - 26 - bubbleW / 2} y={349 + 5 * k} text-anchor="middle" font-size={13 * k} font-weight="600" fill="#14182b">{bubbleText}</text>
	</g>
	{#if mood !== 'clear'}
		<text x="528" y="408" font-size="30" font-weight="800" fill="#f2a93b" class="q" class:moving={playing}>?</text>
	{/if}
</svg>
</div>

<style>
	svg { width: 100%; height: auto; display: block; }
	.tick { fill: #4a5068; font-variant-numeric: tabular-nums; }
	.tick.long { fill: #a3302a; font-weight: 600; }
	.datalabel text { font-variant-numeric: tabular-nums; paint-order: stroke; stroke: #fff; stroke-width: 3px; }
	rect.dec { stroke: #14182b; stroke-width: 1.5; }
	.q.moving { animation: bob 1.6s ease-in-out infinite; }
	@keyframes bob { 50% { transform: translateY(-5px); } }
</style>
