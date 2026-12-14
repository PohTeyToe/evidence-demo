# Break-Even Day

A demo built for Evidence. It runs Evidence's own number formatter, from main at `4c1b249`, on a made-up cash report. On main, auto formats pick units and decimals from the range's highest value, so a column led by a big loss can print `-$4,213,500.00` instead of `-$4.2M`. A toggle shows the same labels with open [PR #3395](https://github.com/evidence-dev/evidence/pull/3395) applied.

Live: https://evidence-demo.vercel.app

## The finding is PR #3395's

[PR #3395](https://github.com/evidence-dev/evidence/pull/3395), opened 2026-12-11 by [David Celekli](https://github.com/davidcelekli), reports this case and makes the change, with tests. This page doesn't claim the find. It shows what a reader of a report sees on main and with that PR, and checks one thing on top of it: Waterfall with `fit_to_data`.

`getAutoFormat` in `core/src/user-components/formatValue.ts` on main ([L367-368](https://github.com/evidence-dev/evidence/blob/4c1b2496f3847f4c5ec0b3f424904b6c96cd4b4e/core/src/user-components/formatValue.ts#L367-L368)):

```ts
if (range?.max) {
	const max = Math.abs(range.max);
```

It measures `range.max` and never reads `range.min`, even when `min` is further from zero. When every value is a loss, `max` is the smallest loss, and that's what counts. When `max` is `0`, scaling is skipped. PR #3395 measures `Math.max(Math.abs(range?.min ?? 0), Math.abs(range?.max ?? 0))`. For a range where `min` is the column's lowest value and `min >= 0`, that equals `max`, so those columns keep their labels.

Scope: this is main at `4c1b249` (2026-12-13). The latest tagged release, `@evidence-dev/evidence@40.1.8`, uses a different, median-based formatter, and this page says nothing about it or about Evidence Studio.

## Waterfall, checked on top of the PR

`WaterfallChart.svelte` ([L326-332](https://github.com/evidence-dev/evidence/blob/4c1b2496f3847f4c5ec0b3f424904b6c96cd4b4e/core/src/user-components/tags/waterfall_chart/WaterfallChart.svelte#L326-L332)) passes `{ min: extent.min, max: span }`, so labels follow how far the bars move. With `fit_to_data`, `extent.min` is the lowest included bar edge, often far from zero. The PR reads it, so the span sizing goes away:

| Rows (fit_to_data on, closing total appended) | Range Waterfall passes | Main | With PR #3395 |
|-|-|-|-|
| Opening -1,000,000,000 (total), Gain +1,000 | `{min: -1000000000, max: 1000}` | axis ends `-$1,000,000,000`, `-$999,999,000` | both `-$1.0B` |
| Opening 1,204,300 (total), Sales +8,200, Refunds -3,100 | `{min: 1204300, max: 8200}` | `$1,204k`, `+$8k`, `-$3k`, `$1,209k` | `$1.2M`, `+$0.0M`, `-$0.0M`, `$1.2M` |

Without `fit_to_data` the extent includes zero, so the span is at least the magnitude of either endpoint and the PR changes nothing. One way to keep Waterfall as it is: pass `min: 0` there (`return { min: 0, max: span > 0 ? span : Math.abs(max) };`). With the PR, `max(|0|, |m|)` is `|m|`, which is what main reads. `tests/waterfall.test.ts` checks both rows above, then makes 320,000 label comparisons across 20,000 random Waterfall-shaped ranges: none differ from main.

What was run and what was read: the labels come from upstream `buildWaterfallSteps`, `getWaterfallExtent`, `formatStepLabel` (vendored unchanged) and the five range lines copied from `WaterfallChart.svelte`, through both formatters. The Svelte component and ECharts were read, not rendered; tick positions on the page are the extent ends, not ECharts' ticks. Each ECharts tick goes through the same `formatY` (L332, used at L486).

## What is real and what is mock

| Part | Real or mock |
|-|-|
| Chart, table, tile and Waterfall labels | Real. Evidence's `formatValue.ts`, `getMinMax.ts`, `table-viz.ts` (`calculateFormatRanges`) and `waterfall-data.ts`, copied unchanged from [evidence-dev/evidence at 4c1b249](https://github.com/evidence-dev/evidence/tree/4c1b2496f3847f4c5ec0b3f424904b6c96cd4b4e) into `src/vendor/evidence/` (MIT, license included). `waterfall-data.ts` imports one type from `../../types`; that file is not copied because the import is type-only. |
| "With PR #3395" labels | `formatValue.pr3395.ts`, written by `scripts/make-pr.mjs`: main's file with the PR's hunk applied. A test checks its git blob is `a8d894a`, the PR's file at head `d802f0c`. |
| Waterfall range | Five lines from `WaterfallChart.svelte` L327-331, copied into `src/lib/waterfall.ts`. The component itself is not vendored. |
| The charts, the table, the boardroom, tick positions | Drawn by this page in Svelte and SVG. They are not Evidence's ECharts components. They pass the same `{min, max}` that Evidence's Bar chart, Table and Horizontal bar chart pass to `formatValue` (call paths read: `YAxisModel.svelte.ts` L159-163, `SeriesModel.svelte.ts` L397-401, `table-viz.ts` L205-244, `HorizontalBarChart.svelte` L490 and L569, `BigValue.svelte` L196). |
| Larkspur Robotics and every cash number | Made up. |
| The "random columns" counts | Computed in the browser by both formatter files (`src/lib/columns.ts`), from fixed seeds until the visitor presses Shuffle. |
| The paste box parser | This page's (`src/lib/parse.ts`). It reads a lone `4,5` as 4.5 and says so, and leaves out values above 1e18 (past about 1e21 JavaScript prints exponents and the labels break). |

Evidence pins a patch to `ssf` (`patches/ssf.patch`, copied here for reference). It only touches date formatting, so it is not applied; this page formats numbers only.

## Run it

```bash
npm install
npm run build && npm run preview   # http://localhost:7063
npm test                           # vendored files, the PR copy, random columns, Waterfall, paste parsing
npm run e2e                        # headless Chromium at 1440 and 390 px (needs the preview running)
```

Built by Abdallah Safi. Not affiliated with Evidence.
