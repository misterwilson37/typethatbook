// lost-day-test.mjs v1.0.0 — Round 171. AN UNREAD TAB MAY NOT WRITE A DAY TOTAL.
//
// ═══════════════════════════════════════════════════════════════════════════
// THE DEFECT, ON REAL DATA (Jake, 2026-12-11)
// ═══════════════════════════════════════════════════════════════════════════
//
// One student, Tue 12-01: three Library runs (0m 32s, 4m 8s, 8m 16s = 12m 56s)
// in typing_sessions, and the graded day in typing_logs reading 0m 0s, 0
// characters, 100%. Mon 11-30 read 0m 13s.
//
// Every page writes its source's triple as an ABSOLUTE number. game.js ran
// retroactiveSaveGuestSession() on EVERY signed-in load; when its readWeek()
// failed it merged against "server has nothing" and did a FINAL flush —
// Library = 0/0/0 over the day. loadUserStats() on a failed read left a fresh
// page's counters at zero, and the next flush wrote that tab's few minutes
// over the day. Same flush shape in learn.js and learn2.js.
//
// PARTS
//   A — reseedFromRead(): the 12-01 figures. Server + this tab's own counting,
//       never the tab alone; a failed read changes nothing and says so.
//   B — the same against the real readWeek() and a fake Firestore that fails
//       one read, then recovers.
//   C — GREP, all three pages: the day-total write is gated on `seeded`, every
//       server seed marks statsSeededDay, and a failed guest merge does not.
//   D — GREP, arcade.html: a flush for a day it did not read re-reads first.
//   E — GREP, firestore.rules v2.21.0: the student branch carries the floor.
//   F — ⭐ Round 171b, TWO COPIES OF SCHOOL (Jake's 12-10: 0m 19s on record — exactly its first
//       run — under 12m 19s of runs). The stale copy's exit save is refused by the floor; it
//       then re-reads and adds only what it counted since its own last save.

import { readFileSync } from 'fs';
import { reseedFromRead, pickDayKeys, readWeek, invalidateWeek, clearDayCache, SEEDED_DAY_KEYS }
    from '../daylog.js';

globalThis.localStorage = globalThis.localStorage || (() => {
    const m = new Map();
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)),
             removeItem: k => m.delete(k), clear: () => m.clear() };
})();

let pass = 0, fail = 0;
function eq(name, got, want) {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (ok) pass++; else fail++;
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok ? '' : `\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`);
}
const zeros = () => Object.fromEntries([...SEEDED_DAY_KEYS, 'secondsWeek', 'charsWeek', 'mistakesWeek']
    .map(k => [k, 0]).concat([['lastDate', ''], ['weekStart', '']]));

// The 12-01 day as the server held it before the overwrite (chars ≈ the runs).
const DAY = '2026-12-01';
const READ = {
    ok: true, weekStart: '2026-11-28',
    today: { seconds: 776, chars: 2400, mistakes: 160 },
    todaySources: { library: { seconds: 776, chars: 2400, mistakes: 160 },
                    school:  { seconds: 0, chars: 0, mistakes: 0 } },
    week: { seconds: 789, chars: 2433, mistakes: 165 },
};

console.log('\nA — reseedFromRead(), the 12-01 figures');
{
    const s = zeros();
    eq('A1 a fresh tab that typed nothing reseeds to the SERVER\'s day, not zero',
       [reseedFromRead(s, READ, DAY), s.secondsLibrary, s.charsLibrary], [true, 776, 2400]);
    eq('A2 and the day total with it', s.secondsToday, 776);

    const t = zeros(); t.secondsToday = 30; t.secondsLibrary = 30; t.charsLibrary = 90;
    t.secondsWeek = 30; t.charsToday = 90;
    reseedFromRead(t, READ, DAY);
    eq('A3 ⚠️ a tab that counted 30s while unread ADDS them: 776 + 30', t.secondsLibrary, 806);
    eq('A4 its chars likewise', t.charsLibrary, 2490);
    eq('A5 the week is the server\'s week plus this tab\'s day', t.secondsWeek, 819);

    // Midnight: the day keys were zeroed by the roll, the week keys were NOT.
    const r = zeros(); r.secondsWeek = 5000; r.secondsToday = 12; r.secondsLibrary = 12;
    reseedFromRead(r, READ, DAY);
    eq('A6 ⚠️ after a midnight roll the old week is REBUILT, not added to', r.secondsWeek, 789 + 12);
    eq('A7 the date and week are stamped', [r.lastDate, r.weekStart], [DAY, '2026-11-28']);

    const f = zeros(); f.secondsLibrary = 30;
    eq('A8 ⚠️ a failed read returns false…', reseedFromRead(f, { ok: false }, DAY), false);
    eq('A9 …and leaves the tab exactly as it was', [f.secondsLibrary, f.lastDate], [30, '']);
    eq('A10 a missing read is a failed read', reseedFromRead(zeros(), null, DAY), false);
}

console.log('\nB — the real readWeek(), one failed read then a good one');
{
    const UID = 'kid';
    let failing = true;
    const store = { [`${UID}_${DAY}`]: { uid: UID, date: DAY, secondsLibrary: 776, charsLibrary: 2400, mistakesLibrary: 160 } };
    const io = {
        db: {}, doc: (_db, _c, id) => ({ id }),
        getDoc: async (ref) => {
            if (failing && ref.id === `${UID}_${DAY}`) throw new Error('client is offline');
            const d = store[ref.id];
            return { exists: () => !!d, data: () => d };
        },
    };
    const s = zeros();
    invalidateWeek(UID); clearDayCache(UID);
    const bad = await readWeek({ ...io, uid: UID, dateStr: DAY });
    eq('B1 the offline read reports ok:false', bad.ok, false);
    eq('B2 ⚠️ and does not seed: nothing for the flush to write', reseedFromRead(s, bad, DAY), false);
    eq('B3 the tab still holds only its own (zero) count, unwritten', s.secondsLibrary, 0);
    failing = false;
    const good = await readWeek({ ...io, uid: UID, dateStr: DAY });
    eq('B4 the retry is not served the cached failure', good.ok, true);
    eq('B5 ⚠️ and the day comes back as 12m 56s, not 0m 0s',
       [reseedFromRead(s, good, DAY), s.secondsLibrary], [true, 776]);
}

console.log('\nC — the three page controllers');
function between(src, a, b) {
    const i = src.indexOf(a); if (i < 0) return null;
    const j = src.indexOf(b, i); return j < 0 ? null : src.slice(i, j);
}
for (const f of ['game.js', 'learn.js', 'learn2.js']) {
    const src = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    const flush = f === 'game.js'
        ? between(src, 'async function _flushAllInner(', '\nfunction walRecover(')
        : between(src, 'async function _flushStatsInner(', '\n}\n');
    eq(`C1 ${f}: the flush exists`, !!flush, true);
    const logWrite = flush ? flush.search(/setDoc\(doc\(db, ["']typing_logs["']/) : -1;
    const gate = flush ? flush.search(/if \(seeded\) try \{\s*await setDoc\(doc\(db, ["']typing_logs["']/) : -1;
    eq(`C2 ${f}: ⚠️ the day-total write is gated on \`seeded\``, gate >= 0 && gate < logWrite, true);
    eq(`C3 ${f}: seeded = read today, or a successful re-read`,
       /seeded = statsSeededDay === today \|\| await reseedToday\(today\);/.test(flush || ''), true);
    eq(`C4 ${f}: an unwritten day fails the flush (WAL kept, retried)`,
       /if \(!seeded\) ok = false;/.test(flush || ''), true);
    const applies = [...src.matchAll(/applyWeekToStats\(statsData, (\w+), dateStr\);\n\s*markSeeded\(dateStr\);/g)].length;
    const allApplies = [...src.matchAll(/applyWeekToStats\(statsData, \w+, dateStr\);/g)].length;
    eq(`C5 ${f}: every server seed marks the day (${allApplies})`, applies, allApplies);
    eq(`C6 ${f}: ⚠️ a guest merge marks it ONLY on a real read`,
       /\} : null, dateStr, weekStart\);\n(?:\s*\/\/.*\n)*\s*if \(read\.ok\) markSeeded\(dateStr\);/.test(src), true);
    const re = between(src, 'async function reseedToday(', '\n}\n') || '';
    eq(`C7 ${f}: reseedToday marks the day only after a successful fold`,
       re.indexOf('reseedFromRead(statsData') >= 0 && re.indexOf('reseedFromRead(statsData') < re.indexOf('markSeeded(dateStr)'), true);
    eq(`C8 ${f}: only markSeeded() gives statsSeededDay a day`,
       [...src.matchAll(/statsSeededDay = (?!dateStr;|null;)/g)].length + [...src.matchAll(/statsSeededDay = dateStr;/g)].length, 1);
    eq(`C9 ${f}: ⭐ 171b the re-read subtracts this tab's base for the same day`,
       /reseedFromRead\(statsData, read, dateStr, seedBaseDay === dateStr \? seedBase : null\)/.test(re), true);
    const okAt = flush ? flush.search(/\}, \{ merge: true \}\);\s*seedBase = wroteBase; seedBaseDay = today;/) : -1;
    eq(`C10 ${f}: ⭐ 171b a landed save becomes the base`, okAt >= 0 && okAt > logWrite, true);
    eq(`C11 ${f}: ⭐ 171b a refused save unseeds the tab`,
       /if \(e && e\.code === 'permission-denied'\) statsSeededDay = null;/.test(flush || ''), true);
}

console.log('\nD — arcade.html');
{
    const src = readFileSync(new URL('../arcade.html', import.meta.url), 'utf8');
    const fl = between(src, 'async function flushArcadeSeconds()', '\nfunction bankSecond()') || '';
    const reread = fl.indexOf('if (ARCADE_BASE_DAY !== dateStr)');
    const write = fl.indexOf("setDoc(doc(db, 'typing_logs'");
    eq('D1 ⚠️ a flush for a day it did not read re-reads BEFORE the write', reread >= 0 && reread < write, true);
    eq('D2 a failed re-read returns without writing', /if \(!wk \|\| !wk\.ok\) \{[^}]*return; \}/.test(fl), true);
    eq('D3 the load marks the day it read', /ARCADE_BASE_DAY = localDateStr\(\);/.test(src), true);
}

console.log('\nE — firestore.rules');
{
    const src = readFileSync(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
    const blk = between(src, 'match /typing_logs/{docId}', '\n    }\n') || '';
    const upd = between(blk, 'allow update:', '|| (isStaff()') || '';
    eq('E1 ⚠️ the student branch of update carries noDayFieldDrops()', /noDayFieldDrops\(\)/.test(upd), true);
    const staff = between(blk, '|| (isStaff()', ');') || '';
    eq('E2 the staff branch does not (corrections lower days)', /noDayFieldDrops/.test(staff), false);
    const fn = between(src, 'function noDayFieldDrops()', '}') || '';
    for (const k of ['seconds', 'chars', 'mistakes'])
        for (const s of ['', 'Library', 'School', 'Arcade'])
            eq(`E3 floor covers ${k}${s}`, fn.includes(`noDrop('${k}${s}')`), true);
}

console.log('\nF — two copies of School (12-10)');
{
    const D = '2026-12-10';
    const serverWith = (school) => ({ ok: true, weekStart: '2026-12-05',
        today: { seconds: school, chars: 0, mistakes: 0 },
        todaySources: { library: { seconds: 0, chars: 0, mistakes: 0 }, school: { seconds: school, chars: 0, mistakes: 0 } },
        week: { seconds: 700 + school, chars: 0, mistakes: 0 } });
    // Copy A reads the day (nothing yet), types run 3's first 19 s and saves them.
    const A = zeros(); reseedFromRead(A, serverWith(0), D);
    A.secondsSchool += 19; A.secondsToday += 19;
    let baseA = pickDayKeys(A);                       // A's save landed: 19 s
    // Copy B opens, reads 19 s, and carries the day to 12m 19s.
    const B = zeros(); reseedFromRead(B, serverWith(19), D);
    B.secondsSchool += 720;
    eq('F1 copy B saves 12m 19s', B.secondsSchool, 739);
    // A, still open, counts 5 more seconds; its save of 24 s would LOWER 739 — the floor refuses it.
    A.secondsSchool += 5; A.secondsToday += 5;
    eq('F2 ⚠️ A on its own would have written 24 s over 12m 19s', A.secondsSchool, 24);
    eq('F3 ⭐ A re-reads and adds ONLY its 5 new seconds: 744, not 763 and not 24',
       [reseedFromRead(A, serverWith(739), D, baseA), A.secondsSchool], [true, 744]);
    // Without a base (the Round 171 arithmetic) the 19 s already saved would count twice.
    const A2 = zeros(); A2.secondsSchool = 24;
    reseedFromRead(A2, serverWith(739), D, null);
    eq('F4 (why the base matters: without it the saved 19 s count twice)', A2.secondsSchool, 763);
}

console.log('\nH — ⚠️⚠️ Round 173: a refused save must re-read the SERVER, not the memo (12-11)');
// Jake, 12-11: School 1m 53s / 236 chars on record, 13m 14s of runs — runs 1 and 2 exactly
// (1m 5s + 48s). Copy B was open from before; copy A saved runs 1-2. Every later save from B
// was below 236 chars, so rules v2.21.0 refused it; B "re-read" its load-time memo, rebuilt
// the same numbers, and was refused for the rest of the period. Driven through the real
// readWeek() memo and a fake Firestore that enforces the floor.
{
    const UID = 'kid12', D = '2026-12-11', id = `${UID}_${D}`;
    const store = {};
    const io = { db: {}, doc: (_db, _c, i) => ({ id: i }),
                 getDoc: async (ref) => { const d = store[ref.id]; return { exists: () => !!d, data: () => d && { ...d } }; } };
    const FIELDS = ['secondsSchool', 'charsSchool', 'mistakesSchool'];
    const write = (patch) => {                       // firestore.rules noDayFieldDrops(), School's triple
        const cur = store[id] || {};
        for (const k of FIELDS) if (k in cur && !(patch[k] >= cur[k])) { const e = new Error('denied'); e.code = 'permission-denied'; throw e; }
        store[id] = { ...cur, uid: UID, date: D, ...patch };
    };
    // A page in miniature, flush shaped exactly like learn.js's (reseed gate, wroteBase, unseed on denial).
    // ⚠️ EACH TAB ITS OWN daylog.js — its own memo, as two browser tabs have. One shared module
    // let A's save clear B's memo and hid the defect on the first draft of this test.
    let tabN = 0;
    const tab = async (freshReread) => { const M = await import(`../daylog.js?tab${++tabN}`);
      const { readWeek, invalidateWeek, reseedFromRead, pickDayKeys } = M;
      return { s: zeros(), seededDay: null, base: null,
        async load() { invalidateWeek(UID); const r = await readWeek({ ...io, uid: UID, dateStr: D });
                       reseedFromRead(this.s, r, D); this.seededDay = D; this.base = pickDayKeys(this.s); },
        type(sec, ch, mi) { this.s.secondsSchool += sec; this.s.charsSchool += ch; this.s.mistakesSchool += mi;
                            this.s.secondsToday += sec; this.s.charsToday += ch; this.s.mistakesToday += mi; },
        async flush() {
            if (this.seededDay !== D) {
                if (freshReread) invalidateWeek(UID);
                const r = await readWeek({ ...io, uid: UID, dateStr: D });
                if (!reseedFromRead(this.s, r, D, this.base)) return 'unread';
                this.seededDay = D; this.base = pickDayKeys(this.s);
            }
            const wrote = pickDayKeys(this.s);
            try { write({ secondsSchool: this.s.secondsSchool, charsSchool: this.s.charsSchool, mistakesSchool: this.s.mistakesSchool });
                  invalidateWeek(UID); this.base = wrote; return 'saved'; }
            catch (e) { if (e.code === 'permission-denied') this.seededDay = null; return 'refused'; }
        } }; };
    const RUNS = [[114, 160, 24], [111, 157, 27], [113, 160, 21], [96, 160, 24], [95, 158, 14], [64, 107, 13], [69, 104, 19], [19, 35, 3]];
    for (const fresh of [false, true]) {
        for (const k of Object.keys(store)) delete store[k];
        const B = await tab(fresh); await B.load();         // open from before, day empty
        const A = await tab(fresh); await A.load();
        A.type(113, 236, 18); await A.flush();       // runs 1-2 saved by copy A
        const results = [];
        for (const [sec, ch, mi] of RUNS) { B.type(sec, ch, mi); results.push(await B.flush()); results.push(await B.flush()); }
        if (!fresh) eq('H1 ⚠️ the shipped reseed (memo): the day freezes at 1m 53s — reproduces 12-11',
                       store[id].secondsSchool, 113);
        else {
            eq('H2 ⭐ re-read from the server: the day reaches 13m 14s', store[id].secondsSchool, 794);
            eq('H3 …with every character from both copies', store[id].charsSchool, 236 + RUNS.reduce((a, r) => a + r[1], 0));
            eq('H4 one refusal, then it recovers', results.filter(r => r === 'refused').length, 1);
        }
    }
    const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    for (const f of ['game.js', 'learn.js', 'learn2.js']) {
        const fn = read(f).slice(read(f).indexOf('async function reseedToday('));
        eq(`H5 ${f}: reseedToday() drops the memo before it reads`,
           /invalidateWeek\(currentUser\.uid\);\s*const read = await readWeek\(/.test(fn.slice(0, 1600)), true);
    }
    eq('H6 arcade.html: its re-read drops the memo too',
       /invalidateWeek\(ARCADE_UID\);[^\n]*\n\s*const wk = await readWeek\(/.test(read('arcade.html')), true);
}

console.log('\nG — a restored PAST day reaches the student (171d)');
{
    const { watchAccount } = await import('../day-wipe.js');
    const uid = 'kid-g', TODAY = '2026-12-11';
    const run = async (data) => {
        localStorage.setItem('ttbDayCache:' + uid, '{"stale":true}');
        localStorage.removeItem('ttbLogsAck:' + uid);
        let reloaded = false;
        const w = watchAccount({ db: {}, doc: () => ({}), uid, today: () => TODAY,
            onReload: () => { reloaded = true; },
            onSnapshot: (_ref, cb) => { setTimeout(() => cb({ exists: () => true, data: () => data, metadata: {} }), 0); return () => {}; } });
        await w.ready;
        return { cache: localStorage.getItem('ttbDayCache:' + uid), reloaded };
    };
    const past = await run({ logsChangedAt: 5000, logsChangedDay: '2026-12-01' });
    eq('G1 ⭐ a teacher change to 12-01 drops the cached closed days before the week is read', past.cache, null);
    eq('G2 and nothing reloads (no unsaved work is touched)', past.reloaded, false);
    eq('G3 the stamp is acknowledged, so it acts once', Number(localStorage.getItem('ttbLogsAck:' + uid)), 5000);
    const none = await run({});
    eq('G4 no stamp, the cache stays', none.cache, '{"stale":true}');
}

console.log(`\n${pass} passing, ${fail} failing.`);
process.exit(fail ? 1 : 0);
