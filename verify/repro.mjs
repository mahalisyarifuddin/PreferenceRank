#!/usr/bin/env node
/**
 * PreferenceRank — no-browser reproduction & verification harness.
 *
 * Reproduces the score-collapse defect in PreferenceRank.recalculateScores()
 * (weak items clamped to score 0, collapsing the bottom of the ranking into
 * input order) and verifies the invariants any fix must keep:
 *
 *   1. Injective — distinct displayed scores == distinct MLE strengths.
 *   2. Monotone  — ordering by `scores` matches ordering by `_rawScores`.
 *   3. True ties stay tied (equal strengths ⇒ equal scores).
 *   4. Mean score stays 1000.
 *   5. The scale is never widened, and the displayed scale never leaves the
 *      0..2000 window: `scores` is exactly the MLE fit (`_rawScores`) with
 *      every deviation from 1000 compressed by one common factor.
 *   6. `_rawScores` keeps the untouched Elo fit (the shrink is display-only
 *      for the window, Stats is evaluated on the compressed scale).
 *   7. Letter grades follow the field's median-split curve (the median is the
 *      B/C boundary, E outnumbers F) and fall back to the absolute 250-point
 *      ladder below eight items.
 *   8. Deterministic, no new runtime dependencies.
 *
 * Runs the real PreferenceRank.html under jsdom. Every session is driven by a
 * seeded PRNG, so the numbers are reproducible run to run.
 *
 *   cd verify
 *   npm ci
 *   npm run verify
 *
 * Exit code 0 when every check passes, 1 when the defect (or a regression of
 * any invariant) is present.
 */
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const HTML = readFileSync(new URL('../PreferenceRank.html', import.meta.url), 'utf8');
const ITEM = i => `Item ${String(i + 1).padStart(2, '0')}`;
const itemList = n => Array.from({ length: n }, (_, i) => ITEM(i));

/* ------------------------------------------------------------------ *
 *  Seeded PRNG (mulberry32) — drives shuffles, swaps, Stats and picks *
 * ------------------------------------------------------------------ */
function mulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/* ------------------------------------------------------------------ *
 *  Boot the real app inside jsdom                                     *
 * ------------------------------------------------------------------ */
function boot(seed, savedSession = null, configure = () => {}) {
	const rng = mulberry32(seed);
	const clipboard = { text: null };
	const dom = new JSDOM(HTML, {
		url: 'https://preferencerank.test/',
		runScripts: 'dangerously',
		pretendToBeVisual: true,
		beforeParse(window) {
			const schedule = window.setTimeout.bind(window);
			window.setTimeout = (fn, ms, ...args) => ms === 150 ? (window.finishVote = fn, 0) : schedule(fn, ms, ...args);
			window.Math.random = rng;
			window.matchMedia ??= query => ({
				matches: false,
				media: query,
				onchange: null,
				addListener() {},
				removeListener() {},
				addEventListener() {},
				removeEventListener() {},
				dispatchEvent: () => false
			});
			Object.defineProperty(window.navigator, 'clipboard', {
				configurable: true,
				value: { writeText: t => (clipboard.text = t, Promise.resolve()) }
			});
			configure(window);
			if (savedSession !== null)
				window.localStorage.setItem('preferenceRankData', savedSession);
		}
	});
	windows.set(dom.window.app, dom.window);
	return { window: dom.window, rng, clipboard };
}

/* ------------------------------------------------------------------ *
 * Drive the real controls; release the vote debounce without sleeping.
 * ------------------------------------------------------------------ */
const windows = new WeakMap();
function driveSteps(app, decide, maxSteps) {
	const window = windows.get(app);
	let steps = 0;
	while (app.pair && steps < maxSteps) {
		const result = decide(...app.pair);
		const button = result === .5 ? 'tie' : Boolean(result) !== app.swapped ? 'left' : 'right';
		window.document.getElementById(button).click();
		window.finishVote?.();
		steps++;
	}
	return steps;
}

function runSession(booted, { items, quick, ties, decide, pauseAfter = Infinity }) {
	const { window } = booted;
	const { document } = window;
	const app = window.app;
	document.getElementById('items').value = items.join('\n');
	document.getElementById('quickRank').checked = quick;
	document.getElementById('allowTies').checked = ties;
	app.start();
	driveSteps(app, decide, pauseAfter);
	if (app.pair) return app; // paused mid-session
	const finished = driveSteps(app, decide, 1e6);
	if (app.pair) throw new Error('session did not terminate');
	return app;
}

/* ------------------------------------------------------------------ *
 *  Metrics & invariant checks                                        *
 * ------------------------------------------------------------------ */
function metrics(app) {
	const n = app.items.length;
	const scores = app.scores;
	const raw = app._rawScores;
	const byScore = [...scores.keys()].sort((a, b) => scores[b] - scores[a]);
	const byRaw = [...raw.keys()].sort((a, b) => raw[b] - raw[a]);
	let mono = true;
	for (let k = 1; k < n; k++) {
		if (raw[byScore[k]] > raw[byScore[k - 1]]) mono = false;
		if (scores[byRaw[k]] > scores[byRaw[k - 1]]) mono = false;
	}
	let injective = new Set(scores).size === new Set(raw).size;
	if (injective)
		outer: for (let i = 0; i < n; i++)
			for (let j = i + 1; j < n; j++)
				if ((scores[i] === scores[j]) !== (raw[i] === raw[j])) {
					injective = false;
					break outer;
				}
	let mean = 0, min = Infinity, max = -Infinity, rawMin = Infinity, rawMax = -Infinity, zeros = 0;
	for (let i = 0; i < n; i++) {
		mean += scores[i];
		if (scores[i] < min) min = scores[i];
		if (scores[i] > max) max = scores[i];
		if (raw[i] < rawMin) rawMin = raw[i];
		if (raw[i] > rawMax) rawMax = raw[i];
		if (scores[i] === 0) zeros++;
	}
	mean /= n;
	return {
		n,
		byScore,
		distinct: new Set(scores).size,
		distinctRaw: new Set(raw).size,
		distinctShown: new Set(scores.map(Math.round)).size,
		zeros,
		mean,
		mono,
		injective,
		min, max, rawMin, rawMax,
		nan: scores.some(Number.isNaN) || raw.some(Number.isNaN)
	};
}

let failures = 0;
function check(ok, label, detail = '') {
	console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
	if (!ok) failures++;
}

/** Invariants that must hold for ANY n >= 2 and ANY set of comparisons. */
function checkInvariants(app, { maxZeros = 1 } = {}) {
	const m = metrics(app);
	check(!m.nan, 'no NaN in scores/_rawScores');
	check(m.mono, 'monotone: order by scores == order by _rawScores');
	check(m.injective, `injective: ${m.distinct} distinct scores == ${m.distinctRaw} distinct strengths`);
	check(Math.abs(m.mean - 1e3) < 1e-6, `mean stays 1000 (got ${m.mean.toFixed(9)})`);
	check(m.min >= m.rawMin - 1e-9 && m.max <= m.rawMax + 1e-9,
		`scale never widened (score ${m.min.toFixed(3)}..${m.max.toFixed(3)} within raw ${m.rawMin.toFixed(3)}..${m.rawMax.toFixed(3)})`);
	check(m.zeros <= maxZeros, `at most ${maxZeros} item(s) at score 0 (got ${m.zeros})`);
	return m;
}

/* ================================================================== */
async function main() {
	console.log('PreferenceRank score-calculation verification (jsdom, seeded)\n');
	let s1;

	/* ---- UX regression: restore the blue feedback fade on each vote --- */
	console.log('=== UX: blue vote feedback fade ===');
	{
		const {window} = boot(321);
		const {document} = window;
		const app = window.app;
		document.getElementById('items').value = itemList(4).join('\n');
		document.getElementById('quickRank').checked = false;
		app.start();
		check(!document.getElementById('saveStatus'), 'no storage-status message is rendered after a successful save');
		const left = document.getElementById('left');
		const votedLabel = left.textContent;
		left.click();
		check(left.classList.contains('selected'), 'the chosen button turns blue while the next comparison waits');
		check(left.textContent === votedLabel && app.busy, 'the voted pair stays visible during the fade');
		const saved = JSON.parse(window.localStorage.getItem('preferenceRankData')).battle;
		check(saved.step === 1 && saved.matches.length === 1 && JSON.stringify(saved.pair) === JSON.stringify(app.pair),
			'the vote and next pair are saved before the visual transition ends');
		window.finishVote?.();
		check(!['left', 'right', 'tie'].some(id => document.getElementById(id).classList.contains('selected')) && !app.busy,
			'the blue selection clears when the next comparison appears');
	}

	/* ---- Scenario 1: 52 items, quick rank — the reported defect ------ */
	console.log('=== S1: 52 items, quick rank, no ties (seed 52) ===');
	{
		const booted = boot(52);
		const { rng } = booted;
		const strength = itemList(52).map((_, i) => Math.pow(1.34, i)); // ~2600-Elo-wide field
		const decide = (a, b) => rng() < strength[a] / (strength[a] + strength[b]) ? 1 : 0;
		const app = runSession(booted, { items: itemList(52), quick: true, ties: false, decide });
		const m = metrics(app);
		console.log('  +-------------------------+----------------+');
		console.log(`  | distinct scores         : ${String(`${m.distinct} / ${m.n}`).padEnd(15)}|`);
		console.log(`  | distinct shown (rounded): ${String(`${m.distinctShown} / ${m.n}`).padEnd(15)}|`);
		console.log(`  | items showing 0         : ${String(m.zeros).padEnd(15)}|`);
		console.log(`  | mean score              : ${m.mean.toFixed(3).padEnd(15)}|`);
		console.log(`  | monotone in raw         : ${String(m.mono).padEnd(15)}|`);
		console.log('  +-------------------------+----------------+');
		const raw = app._rawScores;
		console.log('  bottom 10 by displayed rank (rank / score / raw Elo / item):');
		for (let k = Math.max(0, m.n - 10); k < m.n; k++) {
			const x = m.byScore[k];
			console.log(`    ${String(k + 1).padStart(3)}   ${String(Math.round(app.scores[x])).padStart(6)}   ${raw[x].toFixed(1).padStart(8)}   ${app.items[x]}`);
		}
		check(m.distinct === m.n && m.distinctShown === m.n, `ACCEPT: all ${m.n} scores distinct (float and shown)`);
		checkInvariants(app);
		s1 = { booted, app, m };
	}

	/* ---- Scenario 2: minimal sizes (n = 2, n = 3) --------------------- */
	console.log('\n=== S2: minimal sessions (n=2 quick, n=3 full) ===');
	{
		const b2 = boot(2);
		const r2 = b2.rng;
		const app2 = runSession(b2, { items: itemList(2), quick: true, ties: false, decide: () => r2() < 0.5 ? 1 : 0 });
		checkInvariants(app2);
		const b3 = boot(3);
		const r3 = b3.rng;
		const str3 = [3, 1, 2];
		const app3 = runSession(b3, { items: itemList(3), quick: false, ties: false, decide: (a, b) => r3() < str3[a] / (str3[a] + str3[b]) ? 1 : 0 });
		checkInvariants(app3);
	}

	/* ---- Scenario 3: ties enabled ------------------------------------- */
	console.log('\n=== S3: 40 items, quick rank, #allowTies on (seed 7) ===');
	{
		const booted = boot(7);
		const { rng } = booted;
		const strength = itemList(40).map((_, i) => Math.pow(1.28, i));
		const decide = (a, b) => rng() < 0.2 ? 0.5 : (rng() < strength[a] / (strength[a] + strength[b]) ? 1 : 0);
		const app = runSession(booted, { items: itemList(40), quick: true, ties: true, decide });
		const ties = app.matches.filter(mt => mt.result === 0.5).length;
		check(ties > 0, `ties actually occurred (${ties} tied comparisons)`);
		const m = checkInvariants(app);
		// twin scores are legitimate ONLY when the MLE strengths themselves are twins
		let twinMismatch = 0;
		for (let i = 0; i < m.n; i++)
			for (let j = i + 1; j < m.n; j++)
				if (app.scores[i] === app.scores[j] && app._rawScores[i] !== app._rawScores[j]) twinMismatch++;
		check(twinMismatch === 0, `equal scores only where _rawScores equal (${twinMismatch} mismatches)`);
	}

	/* ---- Scenario 4: all-ties session --------------------------------- */
	console.log('\n=== S4: 10 items, quick rank, every comparison tied (seed 11) ===');
	{
		const booted = boot(11);
		const app = runSession(booted, { items: itemList(10), quick: true, ties: true, decide: () => 0.5 });
		check(app.matches.length > 0 && app.matches.every(mt => mt.result === 0.5),
			`session is all ties (${app.matches.length} comparisons)`);
		const allThousand = app.scores.every(v => Math.abs(v - 1e3) < 1e-4);
		check(allThousand, 'every score is 1000 (equal strengths)');
		check(app.scores.every(v => v !== 0), 'nobody shows score 0');
		checkInvariants(app);
	}

	/* ---- Scenario 5: full rank with circular/inconsistent choices ----- */
	console.log('\n=== S5: 12 items, FULL rank (#quickRank off), circular picks (seed 99) ===');
	{
		const booted = boot(99);
		const { rng } = booted;
		const n = 12;
		// a beats its next n/2 successors on the circle, plus 15% random upsets:
		// deliberately builds 3-cycles (e.g. 0 > 5 > 7 > 0), so the MLE has to
		// resolve a genuinely inconsistent comparison graph.
		const decide = (a, b) => {
			const d = (b - a + n) % n;
			let aWins = d >= 1 && d <= n >> 1;
			if (rng() < 0.15) aWins = !aWins;
			return aWins ? 1 : 0;
		};
		const app = runSession(booted, { items: itemList(n), quick: false, ties: false, decide });
		check(app.matches.length === n * (n - 1) / 2, `full rank ran all ${n * (n - 1) / 2} pairs`);
		checkInvariants(app);
	}

	/* ---- Scenario 6: UI surfaces — grades, clipboard, session restore - */
	console.log('\n=== S6: #showGrade column, copy-to-clipboard, localStorage restore ===');
	{
		const { booted, app, m } = s1;
		const { window, clipboard } = booted;
		const { document } = window;

		// grade column
		const gradeBox = document.getElementById('showGrade');
		gradeBox.checked = true;
		gradeBox.dispatchEvent(new window.Event('change'));
		check(app.showGrade === true, '#showGrade toggled on');
		const rows = [...document.querySelectorAll('.lb-row')];
		check(rows.length === m.n, `${rows.length} leaderboard rows rendered`);
		let gradeOK = rows.length > 0;
		for (const row of rows) {
			const cell = row.querySelector('.lb-col-grade');
			const score = Number(row.querySelector('.lb-col-score').firstChild.textContent);
			if (!cell || cell.textContent !== app.getGrade(score)) gradeOK = false;
		}
		check(gradeOK, 'grade column present and matches getGrade(rounded score)');

		// copy-to-clipboard
		app.copyResults();
		await new Promise(r => setTimeout(r, 0));
		check(typeof clipboard.text === 'string' && clipboard.text.includes('\n'), 'clipboard received results');
		const lines = clipboard.text.trim().split('\n');
		const headers = lines[0].split('\t');
		check(lines.length === m.n + 1, `${lines.length - 1} data rows copied`);
		const colScore = headers.findIndex(h => h === app.string('score'));
		const colRank = headers.findIndex(h => h === app.string('rank'));
		let copyOK = true, prev = Infinity;
		const seenRanks = new Set();
		for (const line of lines.slice(1)) {
			const cols = line.split('\t');
			const sc = Number(cols[colScore]);
			if (!(sc <= prev)) copyOK = false;
			prev = sc;
			seenRanks.add(Number(cols[colRank]));
		}
		check(copyOK, 'clipboard scores non-increasing down the table');
		check(seenRanks.size === m.n, `clipboard ranks are all distinct (1..${m.n})`);

		// finished-session restore from localStorage['preferenceRankData']
		const saved = window.localStorage.getItem('preferenceRankData');
		check(!!saved, 'session persisted to localStorage');
		const restored = boot(1234, saved);
		const app2 = restored.window.app;
		check(!app2.pair && app2.matches.length === app.matches.length, 'finished session restores straight into results');
		const sameScores = app2.scores.length === app.scores.length && app2.scores.every((v, i) => v === app.scores[i]);
		const sameRaw = app2._rawScores.length === app._rawScores.length && app2._rawScores.every((v, i) => v === app._rawScores[i]);
		check(sameScores, 'restored scores identical');
		check(sameRaw, 'restored _rawScores identical');
		checkInvariants(app2);
	}

	/* ---- Scenario 7: mid-session resume from localStorage -------------- */
	console.log('\n=== S7: resume an interrupted session from localStorage ===');
	{
		const booted = boot(4242);
		const { rng, window } = booted;
		const strength = itemList(52).map((_, i) => Math.pow(1.34, i));
		const decide = (a, b) => rng() < strength[a] / (strength[a] + strength[b]) ? 1 : 0;
		const app = runSession(booted, { items: itemList(52), quick: true, ties: false, decide, pauseAfter: 120 });
		check(!!app.pair, 'interrupted mid-session as planned');
		app.save();
		const saved = window.localStorage.getItem('preferenceRankData');
		const resumed = boot(5555, saved); // fresh window; constructor.load() finds the battle
		const app2 = resumed.window.app;
		check(!!app2.pending, 'resume prompt armed from saved session');
		app2.restoreSession();
		check(!!app2.pair && app2.matches.length === app.matches.length, 'battle state restored mid-session');
		const r2 = resumed.rng;
		const decide2 = (a, b) => r2() < strength[a] / (strength[a] + strength[b]) ? 1 : 0;
		const done = driveSteps(app2, decide2, 1e6);
		check(!app2.pair, `resumed session ran to completion (+${done} comparisons)`);
		checkInvariants(app2);
	}

	// Each pair is asked once, and the asymmetric cycle does not flatten all scores.
	for (const n of [4,5]) {
		const app = runSession(boot(18), {items:itemList(n), quick:false, ties:false,
			decide:(a,b) => +(a !== 0 || b !== 3)});
		check(new Set(app.matches.map(m => `${m.a}:${m.b}`)).size === n*(n-1)/2 && app.matches.length === n*(n-1)/2, `round robin covers all pairs (n=${n})`);
		check(app.scores[0] > app.scores[3], 'direct wins decide an asymmetric cycle');
	}
	for (const quick of [true,false]) {
		const {window} = boot(22), doc = window.document, el = id => doc.getElementById(id);
		const app = runSession({window}, {items:itemList(8), quick, ties:true, decide:()=>1, pauseAfter:4});
		app.cancel(); app.cancel();
		check(!el('resume').classList.contains('hidden'), 'matching session can resume');
		el('quickRank').click();
		check(el('resume').classList.contains('hidden'), 'different mode hides resume');
		el('quickRank').click(); el('items').value += '\nNew'; el('items').dispatchEvent(new window.Event('input'));
		check(el('resume').classList.contains('hidden'), 'different items hide resume');
		el('items').value = app.items.join('\n'); el('items').dispatchEvent(new window.Event('input')); el('resume').click();
		el('settingsDialog').setAttribute('open','');
		doc.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
		check(app.step === 4, 'settings suppresses battle shortcut'); el('settingsDialog').removeAttribute('open');
		const before = JSON.stringify(app.pair); el('tie').click(); el('left').click(); app.save();
		const after = JSON.stringify(app.pair);
		const resumed = boot(23,window.localStorage.getItem('preferenceRankData')).window;
		resumed.document.getElementById('sessionContinue').click(); const other = resumed.app;
		check(other.step === 5 && other.matches[4].result === .5 && !other.busy && JSON.stringify(other.pair) === after, 'reload during debounce keeps exactly one vote');
		resumed.document.getElementById('undo').click();
		check(JSON.stringify(other.pair) === before && other.step === 4, 'undo after reload restores prior pair');
		resumed.document.getElementById('tie').click();
		check(JSON.stringify(other.pair) === after, 'replaying undone tie gives same next pair');
	}
	{
		const booted = boot(44), {window} = booted;
		let warned = false;
		window.confirm = () => { warned = true; return false; };
		const input = window.document.getElementById('items');
		input.value = itemList(1000).join('\n');
		window.app.start();
		check(warned && !window.app.provider, 'declining large list starts no session');
		const app = runSession(booted, {items:itemList(65), quick:true, ties:false, decide:()=>1});
		check(!app.stats && app.scores.length === 65, 'large result available without uncertainty calculation');
		const button = [...window.document.querySelectorAll('#results button')].find(b => b.textContent === app.string('calcStats'));
		button.click();
		check(app.stats?.cis.length === 65, 'explicit request computes uncertainty estimates');
	}

	for (const denied of [true,false]) {
		const {window} = boot(12,null,w => {
			if (denied) Object.defineProperty(w,'localStorage',{get(){throw new Error('denied');}});
			else w.Storage.prototype.setItem = () => {throw new Error('quota');};
		});
		const app = runSession({window},{items:itemList(3), quick:false,ties:false,decide:()=>1});
		check(!app.pair && app.scores.length === 3 && !window.document.getElementById('saveStatus'), 'storage failure stays silent; ranking finishes in memory');
	}
	{
		const {window, clipboard} = s1.booted;
		for (const value of [undefined,{writeText:async()=>{throw new Error('denied');}}]) {
			Object.defineProperty(window.navigator,'clipboard',{configurable:true,value});
			await window.app.copyResults();
			check(window.document.querySelector('#manualCopy textarea')?.value === clipboard.text, 'manual copy contains identical TSV');
		}
	}

	/* ---- Scenario 8: 0..2000 window and the normal grade curve -------- */
	console.log('\n=== S8: score window 0..2000 and normal-curve letter grades ===');
	{
		/* median on the B/C boundary; lower tail widened so E > F */
		const TARGET = [2.3, 13.6, 34.1, 22, 15, 10, 3]; // S A B C D E F
		const share = app => {
			const counts = Array(7).fill(0);
			for (const value of app.scores)
				counts['FEDCBAS'.indexOf(app.getGrade(Math.round(value)))]++;
			/* share() reports S..F, target order, not index order */
			return counts.map(count => 100 * count / app.scores.length).reverse();
		};
		for (const [n, quick, seed, power] of [[52, true, 808, 1.34], [40, false, 909, 1.06], [30, true, 707, 1.5]]) {
			const booted = boot(seed);
			const { rng } = booted;
			const strength = itemList(n).map((_, i) => Math.pow(power, i));
			const decide = (a, b) => rng() < strength[a] / (strength[a] + strength[b]) ? 1 : 0;
			const app = runSession(booted, { items: itemList(n), quick, ties: false, decide });
			const m = metrics(app);
			const k = Math.min(1, 1e3 / Math.max(...app._rawScores.map(v => Math.abs(v - 1e3))));
			check(m.min >= 0 && m.max <= 2000, `N=${n} ${quick ? 'quick' : 'full'}: scores inside 0..2000 (${m.min.toFixed(1)}..${m.max.toFixed(1)})`);
			check(k === 1 || m.min <= 1e-6 || m.max >= 2000 - 1e-6, `N=${n}: the wider tail lands on the window edge (k=${k.toFixed(4)})`);
			let err = 0;
			for (let i = 0; i < n; i++)
				err = Math.max(err, Math.abs(app.scores[i] - (1e3 + (app._rawScores[i] - 1e3) * k)));
			check(err < 1e-9, `N=${n}: scores = 1000 + (raw - 1000) * ${k.toFixed(4)}`);
			const grades = share(app);
			/* equal scores must share a grade, so a tie-heavy field can
			   only be tested against the curve up to its tie lumps */
			const deviation = grades.reduce((sum, v, g) => sum + Math.abs(v - TARGET[g]), 0) / 200;
			check(deviation <= 0.2, `N=${n}: grade mixes follow the normal curve (${grades.map(v => v.toFixed(1)).join('/')}, TV=${(deviation * 100).toFixed(1)}%)`);
			const seen = new Set(app.scores.map(value => app.getGrade(Math.round(value))));
			check(seen.size >= 4, `N=${n}: the curve actually spreads across grades (${[...seen].sort().join('')})`);
			/* the median must be the B/C boundary */
			const rounded = new Map();
			for (const value of app.scores) {
				const r = Math.round(value);
				rounded.set(r, (rounded.get(r) || 0) + 1);
			}
			const maxTie = Math.max(...rounded.values());
			const better = app.scores.filter(value => 'SAB'.includes(app.getGrade(Math.round(value)))).length;
			check(Math.abs(better - n / 2) <= Math.max(1, maxTie), `N=${n}: the median is the B/C boundary (${better} of ${n} are B or better)`);
			/* a tied bottom group can inflate F, so equality is only
			   tolerated on the tie-prone full ranking */
			check(quick ? grades[5] > grades[6] : grades[5] >= grades[6],
				`N=${n}: E outnumbers F (${grades[5].toFixed(1)}% vs ${grades[6].toFixed(1)}%)`);
		}
		/* below eight items the absolute ladder is in charge: no curve */
		{
			const booted = boot(616);
			const { rng } = booted;
			const app = runSession(booted, { items: itemList(5), quick: false, ties: false, decide: () => rng() < .5 ? 1 : 0 });
			check(app.gradeCuts === null, 'N=5: no curve fits a five-item field');
			const letters = app.scores.map(value => app.getGrade(Math.round(value)));
			check(!letters.includes('S') && !letters.includes('F'), `N=5: absolute ladder used (${letters.join('')})`);
		}
		/* the shrink must not fire for a field that already fits the window */
		{
			const booted = boot(515);
			const { rng } = booted;
			const decide = (a, b) => rng() < .5 ? 1 : 0;
			const app = runSession(booted, { items: itemList(14), quick: false, ties: true, decide });
			const inWindow = app._rawScores.every(v => v >= 0 && v <= 2000);
			check(!inWindow || app.scores.every((v, i) => v === app._rawScores[i]), 'a field that fits 0..2000 is not touched');
		}
	}

	console.log(failures ? `\nRESULT: ${failures} check(s) FAILED` : '\nRESULT: all checks passed');
	process.exit(failures ? 1 : 0);
}

main().catch(err => {
	console.error(err);
	process.exit(2);
});
