// Headless browser pass: every control at 1440 and 390 px, the own-input path with messy input, the Waterfall piece,
// no sideways scroll, no console errors, reduced motion.
// Needs `npm run build && npm run preview` (port 7063). Set PW_CHROME to use an installed Chromium.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = process.env.DEMO_URL ?? 'http://localhost:7063/';
const OUT = 'review';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.PW_CHROME || undefined });
let failures = 0;
const check = (ok, what) => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`);
	if (!ok) failures++;
};

for (const [width, height, tag] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
	const page = await browser.newPage({ viewport: { width, height } });
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await page.goto(URL);
	const sub = page.locator('.sub .loud');
	check((await sub.textContent()) === '-$4,213,500.00', `${tag}: headline example is -$4,213,500.00`);
	check((await page.locator('.sub').textContent()).trim().startsWith('On Evidence main, an $8 profit'), `${tag}: hero line says main first`);
	if (tag === 'desktop') {
		const next = await page.locator('main > section.band').first().evaluate((el) => el.getBoundingClientRect().top);
		check(next >= height, `${tag}: next section starts below the fold (${Math.round(next)}px)`);
	}
	// The ladder markers wait at $0 until the ladder is on screen, then slide to their readings.
	const fixedLeft = () => page.locator('.marker.fixed').evaluate((el) => el.style.left);
	if (tag === 'desktop') check((await fixedLeft()) === '0%', `${tag}: ladder marker waits off screen (${await fixedLeft()})`);

	// Load animation runs and ends on +$8, then the hero compare shows both labels.
	await page.waitForFunction(() => document.querySelector('.slider output')?.textContent === '+$8', null, { timeout: 9000 });
	const juneToday = () => page.locator('.compare button').nth(0).locator('b').textContent();
	const juneFixed = () => page.locator('.compare button').nth(1).locator('b').textContent();
	check((await juneToday()) === '-$4,213,500.00' && (await juneFixed()) === '-$4.2M', `${tag}: animation lands on +$8 with main/PR labels`);
	check(await page.locator('.credit a[href$="/pull/3395"]').isVisible(), `${tag}: PR #3395 credit link sits beside the toggle`);
	await page.screenshot({ path: `${OUT}/e2e-${tag}-1-loaded.png` });

	// Replay starts motion; Pause stops it.
	await page.getByRole('button', { name: 'Replay' }).click();
	await page.waitForTimeout(400);
	check((await page.locator('.slider output').textContent()) !== '+$8', `${tag}: Replay moves December`);
	check(await page.locator('.q.moving').count() <= 1, `${tag}: "?" may bob while playing`);
	await page.getByRole('button', { name: 'Pause' }).click();
	const paused = await page.locator('.slider output').textContent();
	await page.waitForTimeout(600);
	check((await page.locator('.slider output').textContent()) === paused, `${tag}: Pause holds December at ${paused}`);
	check((await page.locator('.q.moving').count()) === 0, `${tag}: the "?" stops bobbing on Pause`);

	// Every preset button.
	const expected = {
		'Still burning': '-$4,214k',
		'Almost there': '-$4,213,500',
		'Broke even': '-$4,213,500',
		'First profit': '-$4,213,500.00',
		'Good month': '-$4,214k',
		'Huge month': '-$4.2M'
	};
	for (const [name, want] of Object.entries(expected)) {
		await page.locator('.presets button', { hasText: name }).click();
		const got = await juneToday();
		check(got === want && (await juneFixed()) === '-$4.2M', `${tag}: preset "${name}" June today ${got} (want ${want}), fixed -$4.2M`);
		const svgJune = await page.locator('.datalabel text').first().textContent();
		check(svgJune === got, `${tag}: chart June label matches (${svgJune})`);
	}
	// Slider.
	await page.locator('.slider input').fill('60');
	check((await page.locator('.slider output').textContent()) !== '+$1,200,000', `${tag}: slider sets December to ${await page.locator('.slider output').textContent()}`);
	// Mode toggle redraws the chart.
	await page.locator('.presets button', { hasText: 'First profit' }).click();
	await page.locator('.compare button').nth(1).click();
	check((await page.locator('.datalabel text').first().textContent()) === '-$4.2M', `${tag}: "With PR #3395" redraws chart June as -$4.2M`);
	check((await page.locator('.bubble text').textContent()).includes('Got it'), `${tag}: board bubble turns clear`);
	await page.screenshot({ path: `${OUT}/e2e-${tag}-2-fixed.png` });
	await page.locator('.compare button').nth(0).click();

	// Ladder: scrolled into view, the PR marker slides out to $4.2M.
	await page.locator('.ladder').scrollIntoViewIfNeeded();
	await page.waitForTimeout(500);
	check(parseFloat(await fixedLeft()) > 80, `${tag}: ladder PR marker slides to ${await fixedLeft()}`);
	// Ladder: tap each sample card.
	const samples = page.locator('.sample');
	const n = await samples.count();
	for (let i = 0; i < n; i++) {
		await samples.nth(i).click();
		check(await samples.nth(i).evaluate((el) => el.classList.contains('hit')), `${tag}: ladder card ${i + 1} becomes the hit zone`);
	}
	await page.locator('details summary').first().click();
	check(await page.locator('.code').first().isVisible(), `${tag}: "See the code" opens`);
	// The two ladder markers never overlap, on every preset.
	for (const name of Object.keys(expected)) {
		await page.locator('.presets button', { hasText: name }).click();
		await page.waitForTimeout(400);
		const [a, b] = await Promise.all([page.locator('.marker.today span').boundingBox(), page.locator('.marker.fixed span').boundingBox()]);
		const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
		check(!overlap, `${tag}: ladder labels apart for "${name}"`);
	}

	// Same report: toggle and expand rows.
	await page.locator('.presets button', { hasText: 'Still burning' }).click();
	const tabs = page.locator('.tabs button');
	check((await page.locator('.verdict').first().textContent()).includes('disagree'), `${tag}: tile and table disagree today`);
	await tabs.nth(1).click();
	check((await page.locator('.verdict').first().textContent()).includes('agree') && !(await page.locator('.verdict').first().textContent()).includes('dis'), `${tag}: they agree with the fix`);
	await tabs.nth(0).click();
	const tblMonths = await page.locator('.tbl tr td:first-child').allTextContents();
	const barMonths = await page.locator('.hrow .m').allTextContents();
	check(tblMonths.join() === 'Jun,Oct,Nov,Dec' && barMonths.join() === tblMonths.join(), `${tag}: table and bars show the same months (${tblMonths} / ${barMonths})`);
	for (const m of ['main', 'pr']) {
		await tabs.nth(m === 'main' ? 0 : 1).click();
		const tracks = await page.locator('.hrow .track').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
		check(new Set(tracks).size === 1, `${tag}: horizontal bar tracks share one scale on ${m} (${tracks})`);
	}
	await tabs.nth(0).click();
	await page.getByRole('button', { name: 'Show all 12 rows' }).click();
	check((await page.locator('.tbl tr').count()) === 12, `${tag}: table expands to 12 rows`);
	await page.getByRole('button', { name: 'Show fewer rows' }).click();

	// Own input: samples, then the visitor's own typed column.
	const yours = page.locator('#yours');
	const status = () => yours.locator('[data-testid=status]').textContent();
	const first = await yours.locator('.out .r').first().textContent();
	check(first.includes('-$1,840,000') && first.includes('-$1.8M'), `${tag}: default sample reads clearly: ${first.replace(/\s+/g, ' ')}`);
	for (const name of ['Churned revenue by month', 'Refunds by week', 'Variance to budget', 'Margin change', 'Revenue, never negative']) {
		await yours.locator('.chips button', { hasText: name }).click();
		check((await yours.locator('.out .r').count()) > 0, `${tag}: sample "${name}" renders rows`);
		if (name === 'Margin change') check(await yours.getByText('pct reads 0.45 as 45%').isVisible(), `${tag}: pct hint shows`);
		if (name === 'Variance to budget') check(await yours.getByText('Values far below').isVisible(), `${tag}: the 0.0M caveat shows`);
	}
	check((await yours.locator('.out .verdict').textContent()).includes('Nothing changes'), `${tag}: never-negative sample changes nothing`);
	await yours.locator('.fmt select').selectOption('usd');
	await page.locator('#nums').fill('(2,500,000)\n$12\n-1,800\nhello\n0\n1 200\n4,5\n0x10\n\u221212');
	const rows = await yours.locator('.out .r').allTextContents();
	check(rows.length === 7 && (await status()).startsWith('7 numbers read, 2 skipped'), `${tag}: messy input reads 7, skips 2 (${await status()})`);
	check(/-\$2,500,000(?!\.)/.test(rows[0]) && rows[0].includes('-$2.5M'), `${tag}: own input row 1 main vs PR: ${rows[0].replace(/\s+/g, ' ')}`);
	check(rows[5].includes('$1,200') || rows[5].includes('$0.0M'), `${tag}: "1 200" is one number: ${rows[5].replace(/\s+/g, ' ')}`);
	check((await status()).includes('"4,5" read as 4.5'), `${tag}: the decimal comma is stated (${await status()})`);
	const pasteTracks = await yours.locator('.out .r .bar').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
	check(new Set(pasteTracks).size === 1, `${tag}: paste-box bar tracks share one scale (${pasteTracks})`);
	await page.locator('#nums').fill('1e300\n-2e19\n12\n-4,213,500');
	const huge = await yours.locator('.out .r').allTextContents();
	check((await status()).startsWith('2 numbers read, 2 above 1e18 left out.') && !huge.join().includes('e+'), `${tag}: huge values left out (${await status()})`);
	await page.locator('#nums').fill('5');
	check((await status()).startsWith('1 number read.'), `${tag}: singular "1 number read" (${await status()})`);
	await page.locator('#nums').fill(Array.from({ length: 520 }, (_, i) => i + 1).join('\n'));
	check((await status()).includes('the first 500; 20 more ignored'), `${tag}: the 500 cap is stated (${await status()})`);
	await page.locator('#nums').fill('(2,500,000)\n$12\n-1,800\nhello\n0');
	await yours.screenshot({ path: `${OUT}/e2e-${tag}-3-own-input.png` });
	await page.locator('#nums').fill('');
	check(await page.getByText('No numbers yet').isVisible(), `${tag}: empty input shows the empty state`);

	const counts = await page.locator('.check .n').allTextContents();
	check(counts[0] === '2,000 of 2,000' && counts[1] === '1,137 of 2,000', `${tag}: seeded counts ${counts.join(' / ')}`);
	check((await page.locator('.check').nth(1).textContent()).includes('whose biggest number is a loss'), `${tag}: loss-led tile wording`);
	await page.locator('.trial').screenshot({ path: `${OUT}/e2e-${tag}-4-pr.png` });
	const examplesBefore = (await page.locator('.ex:not(.head)').allTextContents()).join('|');
	await page.getByRole('button', { name: 'Shuffle 2,000 columns' }).click();
	await page.waitForTimeout(300);
	const after = await page.locator('.check .n').allTextContents();
	const exRows = await page.locator('.ex:not(.head)').evaluateAll((els) => els.map((e) => [e.querySelector('.t').textContent, e.querySelector('.f').textContent]));
	check(after[0] === '2,000 of 2,000' && /^[\d,]+ of 2,000$/.test(after[1]), `${tag}: shuffle reruns: ${after.join(' / ')}`);
	check(exRows.length === 4 && exRows.every(([a, b]) => a !== b) && exRows.map(String).join('|') !== examplesBefore, `${tag}: shuffle shows 4 new changed columns`);
	check((await page.locator('[data-testid=seed]').textContent()).includes('New random columns'), `${tag}: shuffle states its new seeds`);
	await page.locator('.trial').screenshot({ path: `${OUT}/e2e-${tag}-4b-shuffled.png` });
	const diff = await page.locator('pre.diff').evaluate((el) => [el.scrollWidth, el.clientWidth]);
	check(diff[0] <= diff[1], `${tag}: PR diff box does not clip (${diff})`);
	if (tag === 'desktop') {
		const lines = await page.locator('.diff .add').first().evaluate((el) => el.getClientRects().length);
		check(lines === 1, `${tag}: diff comment line does not wrap (${lines} line boxes)`);
	}

	// Waterfall piece: every scenario, the fit_to_data switch, all three code versions, the code drawer.
	const wf = page.locator('#waterfall');
	const wfLabels = () => wf.locator('svg .lab').allTextContents();
	const wfEnds = () => wf.locator('.end').allTextContents();
	const mode = (m) => wf.locator('.tabs button', { hasText: m }).click();
	await wf.locator('.chips button', { hasText: 'Deep in debt' }).click();
	await mode('Evidence main');
	check(JSON.stringify(await wfEnds()) === JSON.stringify(['-$1,000,000,000', '-$999,999,000']), `${tag}: waterfall main ends ${await wfEnds()}`);
	await mode('With PR #3395');
	check(JSON.stringify(await wfEnds()) === JSON.stringify(['-$1.0B', '-$1.0B']), `${tag}: waterfall PR ends collapse ${await wfEnds()}`);
	check(await wf.locator('.warn').isVisible(), `${tag}: collapse note shows`);
	await mode('PR + one Waterfall line');
	check(JSON.stringify(await wfEnds()) === JSON.stringify(['-$1,000,000,000', '-$999,999,000']), `${tag}: waterfall keep-span ends ${await wfEnds()}`);
	await wf.locator('.chips button', { hasText: 'Operating account' }).click();
	await mode('With PR #3395');
	check(JSON.stringify(await wfLabels()) === JSON.stringify(['$1.2M', '+$0.0M', '-$0.0M', '$1.2M']), `${tag}: operating account under PR ${await wfLabels()}`);
	check((await wf.locator('.verdict').textContent()).includes('4 of 4'), `${tag}: verdict says 4 of 4`);
	await wf.locator('.chart').screenshot({ path: `${OUT}/e2e-${tag}-5-waterfall.png` });
	await mode('Evidence main');
	check(JSON.stringify(await wfLabels()) === JSON.stringify(['$1,204k', '+$8k', '-$3k', '$1,209k']), `${tag}: operating account on main ${await wfLabels()}`);
	await wf.locator('.switch input').uncheck();
	await mode('With PR #3395');
	check((await wf.locator('.verdict').textContent()).includes('changes no label'), `${tag}: without fit_to_data the PR changes nothing`);
	await page.waitForTimeout(400);
	// Bars glide to their new size (about 250 ms) when fit_to_data zooms in.
	const heights = () => wf.locator('svg rect').evaluateAll((els) => els.map((e) => Number(e.getAttribute('height')).toFixed(1)).join());
	const h0 = await heights();
	await wf.locator('.switch input').check();
	await page.waitForTimeout(90);
	const hMid = await heights();
	await page.waitForTimeout(400);
	const hEnd = await heights();
	check(hMid !== h0 && hMid !== hEnd, `${tag}: waterfall bars move over time (${h0} -> ${hMid} -> ${hEnd})`);
	await wf.locator('.chips button', { hasText: 'Small account' }).click();
	check((await wf.locator('.verdict').textContent()).includes('changes no label'), `${tag}: small account unaffected`);
	check(await wf.locator('.keepline .code').isVisible(), `${tag}: waterfall code shows open`);
	const wcode = await wf.locator('.keepline .code').evaluate((el) => [el.scrollWidth, el.clientWidth]);
	check(wcode[0] <= wcode[1], `${tag}: waterfall code does not clip (${wcode})`);
	if (tag === 'desktop') {
		const [c, k] = await Promise.all([wf.locator('.chart').boundingBox(), wf.locator('.keepline').boundingBox()]);
		check(k.x >= c.x + c.width && k.y < c.y + c.height, `${tag}: the one-line diff sits beside the Waterfall chart`);
	}

	// Rendered text sizes inside the drawings: font-size times the SVG's screen scale.
	const sizes = (sel) => page.locator(sel).evaluateAll((els) => els.map((e) => parseFloat(e.getAttribute('font-size')) * e.ownerSVGElement.getScreenCTM().a));
	const hero = await sizes('.art svg text[font-size]');
	check(Math.min(...hero) >= 9, `${tag}: hero chart text at least 9 px (smallest ${Math.min(...hero).toFixed(1)})`);
	const wfText = [
		...(await sizes('#waterfall svg text')),
		...(await page.locator('#waterfall .axis-ends .end').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize))))
	];
	check(Math.min(...wfText) >= 11 && (await wf.locator('.end').count()) === 2, `${tag}: Waterfall axis, bar and step text at least 11 px (smallest ${Math.min(...wfText).toFixed(1)})`);
	// Every bar label stays inside the drawing, on every bridge and version.
	let inside = true;
	for (const chip of ['Small account', 'Operating account', 'Deep in debt']) {
		await wf.locator('.chips button', { hasText: chip }).click();
		for (const m of ['Evidence main', 'With PR #3395', 'PR + one Waterfall line']) {
			await mode(m);
			const ok = await wf.locator('svg').evaluate((svg) => {
				const box = svg.getBoundingClientRect();
				return [...svg.querySelectorAll('text.lab')].every((t) => {
					const r = t.getBoundingClientRect();
					return r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
				});
			});
			if (!ok) inside = false;
		}
	}
	check(inside, `${tag}: Waterfall bar labels stay inside the chart on every bridge and version`);

	const sw = await page.evaluate(() => document.documentElement.scrollWidth);
	check(sw <= width, `${tag}: no sideways scroll (${sw}px)`);
	check(errors.length === 0, `${tag}: no console errors ${JSON.stringify(errors)}`);
	await page.screenshot({ path: `${OUT}/e2e-${tag}-4-full.png`, fullPage: true });
	await page.close();
}

// Reduced motion: no animation, lands on the story value at once.
const rm = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
await rm.goto(URL);
await rm.waitForTimeout(300);
check((await rm.locator('.slider output').textContent()) === '+$8', 'reduced motion: December starts at +$8 with no animation');
await rm.waitForTimeout(1500);
check((await rm.locator('.slider output').textContent()) === '+$8' && (await rm.locator('.q.moving').count()) === 0, 'reduced motion: nothing moves after load');
check((await rm.locator('.marker.fixed').evaluate((el) => el.style.left)) !== '0%', 'reduced motion: ladder markers start in place');
const rwf = rm.locator('#waterfall');
await rwf.locator('.switch input').uncheck();
await rm.waitForTimeout(40);
const rh = await rwf.locator('svg rect').evaluateAll((els) => els.map((e) => e.getAttribute('height')).join());
await rm.waitForTimeout(400);
check((await rwf.locator('svg rect').evaluateAll((els) => els.map((e) => e.getAttribute('height')).join())) === rh, 'reduced motion: Waterfall bars jump, no tween');
await rm.close();
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
