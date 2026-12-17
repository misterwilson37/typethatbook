// lost-minutes-test.mjs v1.0.0 — Round 171. THE BULK FINDER FOR DAYS AN UNREAD TAB OVERWROTE.
//
// PARTS
//   A — the 12-01 day itself: three Library runs, a 0/0/0 record → found, restored to 12m 56s
//   B — ⚠️ ORDINARY DAYS ARE NOT FLAGGED: record ≥ runs (the normal case — the counter holds
//       sub-5s sprints the runs never got), a gap under a minute, today, pre-cutover
//   C — ⚠️ DEDUPE: a twice-written rollup and a sprint inside two rollups count once, and the
//       result agrees with reports.html's splitSessionTotals() (⟳ Recalculate) on the same input
//   D — ⚠️ RAISE-ONLY: restorePatch never lowers any field and names only its own source
//   E — a day a teacher SET by hand (flat `seconds`, no split fields) is left alone; runs with
//       no day record at all are reported separately, never "restored"
//   F — GREP: teach.js counts before reading, re-reads a day before writing it, and never
//       scans today

import { readFileSync } from 'fs';
import { findLostDays, restorePatch, runTotalsBySource, MIN_GAP_SECONDS } from '../lost-minutes.js';

let pass = 0, fail = 0;
function eq(name, got, want) {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (ok) pass++; else fail++;
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok ? '' : `\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`);
}

const TODAY = '2026-12-11';
const U = 'kid';
const sprint = (at, seconds, chars, mistakes = 0, detail = '') => ({ at, seconds, chars, mistakes, detail });
const rollup = (id, date, source, sprints, extra = {}) => ({ id, data: {
    uid: U, date, source, bookId: source === 'library' ? 'alice1' : '', sprints,
    seconds: sprints.reduce((a, s) => a + s.seconds, 0), chars: sprints.reduce((a, s) => a + s.chars, 0),
    mistakes: sprints.reduce((a, s) => a + s.mistakes, 0), ...extra } });

// The three runs in Jake's screenshot: 0m 32s, 4m 8s, 8m 16s.
const DEC1 = [
    rollup('s1', '2026-12-01', 'library', [sprint('2026-12-01T13:32:00', 32, 101, 7, '6')]),
    rollup('s2', '2026-12-01', 'library', [sprint('2026-12-01T13:37:00', 248, 723, 30, '6')]),
    rollup('s3', '2026-12-01', 'library', [sprint('2026-12-01T13:45:00', 496, 1530, 115, '6')]),
];

console.log('\nA — the 12-01 day');
{
    const logs = new Map([[`${U}_2026-12-01`, { uid: U, date: '2026-12-01', secondsLibrary: 0, charsLibrary: 0, mistakesLibrary: 0 }]]);
    const { lost } = findLostDays({ logs, sessions: DEC1, today: TODAY });
    eq('A1 the zeroed day is found', lost.length, 1);
    eq('A2 its runs total 12m 56s', lost[0] && lost[0].runs.seconds, 776);
    eq('A3 the record said 0', lost[0] && lost[0].stored.seconds, 0);
    const p = restorePatch(lost[0], new Date(0));
    eq('A4 ⚠️ restored to the runs: 776s / 2354 chars / 152 mistakes',
       [p.secondsLibrary, p.charsLibrary, p.mistakesLibrary], [776, 2354, 152]);
    eq('A5 the day carries a note of what it was', /library 0s → 776s/.test(p.restoreNote), true);

    // Monday: 13s on record, more in its runs — the partial overwrite.
    const mon = [rollup('m1', '2026-11-30', 'library', [sprint('2026-11-30T13:30:00', 600, 1800)])];
    const m = findLostDays({ logs: new Map([[`${U}_2026-11-30`, { secondsLibrary: 13, charsLibrary: 33 }]]), sessions: mon, today: TODAY });
    eq('A6 a partial overwrite (13s against 10 minutes of runs) is found too', m.lost.length && m.lost[0].gap, 587);
}

console.log('\nB — ordinary days are left alone');
{
    const day = '2026-12-02';
    const s = [rollup('a', day, 'library', [sprint(`${day}T13:00:00`, 860, 2618)])];
    eq('B1 ⚠️ record ABOVE its runs (the normal case) is not flagged',
       findLostDays({ logs: new Map([[`${U}_${day}`, { secondsLibrary: 861 }]]), sessions: s, today: TODAY }).lost.length, 0);
    eq('B2 a gap under a minute is not flagged',
       findLostDays({ logs: new Map([[`${U}_${day}`, { secondsLibrary: 860 - MIN_GAP_SECONDS + 1 }]]), sessions: s, today: TODAY }).lost.length, 0);
    eq('B3 exactly a minute short is flagged',
       findLostDays({ logs: new Map([[`${U}_${day}`, { secondsLibrary: 860 - MIN_GAP_SECONDS }]]), sessions: s, today: TODAY }).lost.length, 1);
    eq('B4 ⚠️ TODAY is never flagged — open tabs are still writing it',
       findLostDays({ logs: new Map([[`${U}_${TODAY}`, { secondsLibrary: 0 }]]),
                      sessions: [rollup('t', TODAY, 'library', [sprint(`${TODAY}T09:00:00`, 900, 2000)])], today: TODAY }).lost.length, 0);
    eq('B5 a pre-cutover day is never flagged',
       findLostDays({ logs: new Map([[`${U}_2026-08-19`, { seconds: 0 }]]),
                      sessions: [rollup('p', '2026-08-19', 'library', [sprint('2026-08-19T09:00:00', 900, 2000)])], today: TODAY }).lost.length, 0);
    const mixed = [rollup('l', day, 'library', [sprint(`${day}T09:00:00`, 300, 900)]),
                   rollup('k', day, 'school',  [sprint(`${day}T10:00:00`, 600, 1500)])];
    const r = findLostDays({ logs: new Map([[`${U}_${day}`, { secondsLibrary: 300, secondsSchool: 0, secondsArcade: 120 }]]), sessions: mixed, today: TODAY });
    eq('B6 sources are judged apart: School lost, Library fine', r.lost.map(x => x.source), ['school']);
}

console.log('\nC — dedupe, and agreement with ⟳ Recalculate');
{
    const day = '2026-12-03';
    const a = sprint(`${day}T13:00:00`, 300, 900, 5), b = sprint(`${day}T13:06:00`, 200, 600, 3);
    const sessions = [
        rollup('r1', day, 'library', [a]),
        rollup('r1copy', day, 'library', [a]),           // the same rollup written twice
        rollup('r2', day, 'library', [a, b]),            // a later rollup containing the first sprint
        rollup('old', day, 'school', [], { seconds: 90, chars: 200, mistakes: 1 }),   // pre-v2.10.0, no sprints
    ];
    const t = runTotalsBySource(sessions);
    eq('C1 ⚠️ Library counts each sprint once: 500s', t.library.seconds, 500);
    eq('C2 a rollup without sprints counts whole', t.school.seconds, 90);

    // reports.html's own splitSessionTotals(), lifted, after its document-level dedupe.
    const html = readFileSync(new URL('../reports.html', import.meta.url), 'utf8');
    const lift = (name) => {
        const i = html.indexOf(`function ${name}(`);
        let depth = 0, j = html.indexOf('{', i);
        for (; j < html.length; j++) { if (html[j] === '{') depth++; else if (html[j] === '}' && --depth === 0) break; }
        return html.slice(i, j + 1);
    };
    const split = new Function(`${lift('sessionSignature')}\n${lift('splitSessionTotals')}\nreturn { sessionSignature, splitSessionTotals };`)();
    const seen = new Set(), kept = [];
    for (const s of sessions) { const k = split.sessionSignature(s.data, s.id); if (!seen.has(k)) { seen.add(k); kept.push(s.data); } }
    const rep = split.splitSessionTotals(kept);
    eq('C3 ⚠️ agrees with reports.html ⟳ Recalculate, both sources, all three fields',
       [t.library.seconds, t.library.chars, t.library.mistakes, t.school.seconds, t.school.chars, t.school.mistakes],
       [rep.librarySec, rep.libraryChars, rep.libraryMist, rep.schoolSec, rep.schoolChars, rep.schoolMist]);
}

console.log('\nD — raise-only');
{
    const p = restorePatch({ source: 'school', stored: { seconds: 100, chars: 5000, mistakes: 40 },
                             runs: { seconds: 700, chars: 1200, mistakes: 10 } }, new Date(0));
    eq('D1 seconds rise to the runs', p.secondsSchool, 700);
    eq('D2 ⚠️ chars and mistakes are never LOWERED to the runs', [p.charsSchool, p.mistakesSchool], [5000, 40]);
    eq('D3 ⚠️ names only its own source', Object.keys(p).filter(k => /Library|Arcade|^seconds$|^chars$|^mistakes$/.test(k)), []);
}

console.log('\nE — days that are not this tool\'s to change');
{
    const day = '2026-12-04';
    const s = [rollup('x', day, 'library', [sprint(`${day}T09:00:00`, 900, 2000)])];
    eq('E1 ⚠️ a teacher-set day (flat seconds) is left alone',
       findLostDays({ logs: new Map([[`${U}_${day}`, { seconds: 120 }]]), sessions: s, today: TODAY }).lost.length, 0);
    const n = findLostDays({ logs: new Map(), sessions: s, today: TODAY });
    eq('E2 runs with no day record are reported apart, never restored', [n.lost.length, n.noRecord.length], [0, 1]);
}

console.log('\nF — teach.js');
{
    const src = readFileSync(new URL('../teach.js', import.meta.url), 'utf8');
    const fn = (name) => { const i = src.indexOf(`async function ${name}(`); return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i)); };
    const find = fn('findLostMinutes');
    eq('F1 ⚠️ counts BEFORE it reads, and asks', find.indexOf('getCountFromServer') >= 0
        && find.indexOf('getCountFromServer') < find.indexOf('confirm(') && find.indexOf('confirm(') < find.indexOf('getDocs('), true);
    eq('F2 ⚠️ never scans today', /filter\(d => d < today\(\)/.test(find), true);
    // Round 173 — the write loop moved into applyRestores(), shared with the student page's Fix it.
    const rest = fn('applyRestores');
    eq('F3a Find lost minutes restores through applyRestores()', /await applyRestores\(picks\)/.test(fn('restoreLost')), true);
    eq('F3b the student page\'s "doesn\'t add up" Fix it uses the same path, from data already loaded',
       /findLostDays\(\{ logs: new Map\(\[\[stu\.uid \+ '_' \+ date, log\]\]\)/.test(src) && /await applyRestores\(off\)/.test(src), true);
    eq('F3 ⚠️ re-reads each day before writing it', rest.indexOf('getDoc(ref)') >= 0 && rest.indexOf('getDoc(ref)') < rest.indexOf('updateDoc(ref'), true);
    eq('F4 writes only through restorePatch()', /const patch = restorePatch\(cur\);\s*await updateDoc\(ref, patch\)/.test(rest)
       && (rest.match(/updateDoc\(ref,/g) || []).length === 1, true);
    eq('F5 ⚠️ 171c runs are read by STUDENT and day, never only by the class stamp',
       /where\('uid', '==', uid\), where\('date', '==', date\)/.test(find) && !/sessions\.push/.test(find), true);
    eq('F6 171c Arcade seconds are left out of the idle flag, both places',
       (src.match(/idleSuspect\((\w)\.seconds - \(\1\.arcade \|\| 0\)/g) || []).length, 2);
}

console.log(`\n${pass} passing, ${fail} failing.`);
process.exit(fail ? 1 : 0);
