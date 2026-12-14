// Writes formatValue.pr3395.ts: Evidence's formatValue.ts (main at 4c1b249) with the change from
// open PR evidence-dev/evidence#3395 (head d802f0c) applied as written, comment lines included.
// Run with `node scripts/make-pr.mjs`. tests/fix.test.ts checks the result is byte-identical to
// the PR's file (git blob a8d894aa658a5cfb4cf5be698a32afc529012ac2).
import { readFileSync, writeFileSync } from 'node:fs';

const dir = 'src/vendor/evidence/core/src/user-components/';

export const PR_URL = 'https://github.com/evidence-dev/evidence/pull/3395';
export const PR_BLOB = 'a8d894aa658a5cfb4cf5be698a32afc529012ac2';
export const BEFORE = ['\tif (range?.max) {', '\t\tconst max = Math.abs(range.max);'];
export const AFTER = [
	'\t// Scale by the largest magnitude at either end, so a column whose values are',
	'\t// all zero or below picks the same unit and decimals as its positive mirror.',
	'\tconst max = Math.max(Math.abs(range?.min ?? 0), Math.abs(range?.max ?? 0));',
	'\tif (max) {'
];

export function applyPr(text) {
	const eol = text.includes('\r\n') ? '\r\n' : '\n';
	const from = BEFORE.join(eol);
	if (text.split(from).length !== 2) throw new Error('PR #3395 target not found exactly once');
	return text.replace(from, AFTER.join(eol));
}

if (process.argv[1] && process.argv[1].endsWith('make-pr.mjs')) {
	writeFileSync(dir + 'formatValue.pr3395.ts', applyPr(readFileSync(dir + 'formatValue.ts', 'utf8')));
	console.log('wrote', dir + 'formatValue.pr3395.ts');
}
