// lost-minutes.js v1.0.0 — Round 171. FIND AND RESTORE DAYS AN UNREAD TAB OVERWROTE.
//
// Jake, 2026-12-11: *"I can't go student by student to find all the bugs. How do I solve
// this for the last couple of weeks of errors? Without using up all of my reads?"*
//
// ⭐ THE FINGERPRINT. Until Round 171 a page that failed to read today could write its own
// small number — or 0/0/0 — over a source's day total (see daylog.js reseedFromRead()). The
// runs it overwrote are untouched in typing_sessions. So a lost day looks like this, and
// ordinary days do not:
//
//     the day's stored Library (or School) seconds  <  that source's own runs, by a minute+
//
// ⚠️ WHY THIS IS NOT THE RECONCILE JAKE TORCHED (reports.html v2.25.0). That tool rewrote
// days TO their sessions in both directions, and the session record is NOT a superset of the
// counter: sub-5-second sprints never arrive, an unclosed sprint is never pushed, an upload
// can fail. So the counter is normally AT OR ABOVE its runs, and moving it down to them
// destroys real minutes. This module only ever RAISES, only where the runs exceed the record
// by MIN_GAP_SECONDS, and only to what the runs themselves prove. Its worst case is crediting
// minutes the run list shows the child typed.
//
// ⚠️ DEDUPED EXACTLY AS ⟳ RECALCULATE DOES (reports.html splitSessionTotals() and
// sessionSignature()): whole duplicate rollups first, then duplicate sprints across rollups.
// Without it a day with a twice-written rollup would be "restored" to double.
// tests/lost-minutes-test.mjs lifts reports.html's function and asserts the two agree.
//
// ⚠️ PAST DAYS ONLY. Today is still being written by open tabs, and a staff stamp for today
// makes an open tab reload and drop its unsaved minutes. The caller passes `today` and days
// on or after it are never flagged.
//
// ⚠️ Arcade keeps no run records, so its minutes can neither be checked nor restored here.

import { SOURCE_SPLIT_CUTOVER, sessionSignature } from './daylog.js';

export const LOST_MINUTES_VERSION = '1.0.0';
export const MIN_GAP_SECONDS = 60;

const FIELDS = {
    library: { seconds: 'secondsLibrary', chars: 'charsLibrary', mistakes: 'mistakesLibrary' },
    school:  { seconds: 'secondsSchool',  chars: 'charsSchool',  mistakes: 'mistakesSchool' },
};

/** One day's session rollups → per-source totals, deduped like ⟳ Recalculate. Pure. */
export function runTotalsBySource(sessions) {
    const out = { library: { seconds: 0, chars: 0, mistakes: 0, runs: 0 },
                  school:  { seconds: 0, chars: 0, mistakes: 0, runs: 0 } };
    const sigs = new Set(), seen = new Set();
    for (const { id, data: s } of sessions) {
        if (!s) continue;
        const sig = sessionSignature(s, id);
        if (sigs.has(sig)) continue;                 // a whole rollup written twice
        sigs.add(sig);
        const t = out[s.source === 'school' ? 'school' : 'library'];
        const sprints = Array.isArray(s.sprints) ? s.sprints : [];
        const stamped = sprints.filter(sp => sp && sp.at);
        if (!stamped.length) {                       // pre-v2.10.0: trust the document total
            t.seconds += s.seconds || 0; t.chars += s.chars || 0; t.mistakes += s.mistakes || 0;
            t.runs += 1;
            continue;
        }
        for (const sp of stamped) {
            const k = `${s.source || ''}\u0000${s.bookId || ''}\u0000${sp.at}\u0000${sp.detail || ''}`;
            if (seen.has(k)) continue;               // one sprint inside two rollups
            seen.add(k);
            t.seconds += sp.seconds || 0; t.chars += sp.chars || 0; t.mistakes += sp.mistakes || 0;
            t.runs += 1;
        }
    }
    return out;
}

/**
 * Compare stored days against their runs.
 *   logs:     Map "uid_date" → typing_logs data (the days already loaded for the report)
 *   sessions: [{ id, data }] — every typing_sessions rollup for the same people and dates
 *   today:    'YYYY-MM-DD' — this day and later are never flagged
 * Returns { lost: [row], noRecord: [row] }, each row
 *   { key, uid, date, source, stored:{seconds,chars,mistakes}, runs:{…}, gap }
 * `noRecord` = runs on a day with no typing_logs document at all. Staff cannot CREATE a
 * student's day (rules), so those are reported, not restored.
 */
export function findLostDays({ logs, sessions, today, minGap = MIN_GAP_SECONDS }) {
    const byDay = new Map();
    for (const s of sessions) {
        const d = s && s.data;
        if (!d || !d.uid || !d.date) continue;
        const key = d.uid + '_' + d.date;
        if (!byDay.has(key)) byDay.set(key, []);
        byDay.get(key).push(s);
    }
    const lost = [], noRecord = [];
    for (const [key, list] of byDay) {
        const { uid, date } = list[0].data;
        if (!(date >= SOURCE_SPLIT_CUTOVER) || !(date < today)) continue;
        const runs = runTotalsBySource(list);
        const log = logs.get(key);
        for (const source of ['library', 'school']) {
            const r = runs[source];
            if (r.seconds < minGap) continue;
            const f = FIELDS[source];
            const stored = log ? { seconds: log[f.seconds] || 0, chars: log[f.chars] || 0,
                                   mistakes: log[f.mistakes] || 0 } : null;
            // ⚠️ A day a teacher SET by hand (setDayTime) holds a flat `seconds` and no split
            // fields. That number is a decision, not a loss — never second-guess it here.
            if (log && !(f.seconds in log) && typeof log.seconds === 'number' && log.seconds > 0) continue;
            const gap = r.seconds - (stored ? stored.seconds : 0);
            if (gap < minGap) continue;
            const row = { key, uid, date, source, stored: stored || { seconds: 0, chars: 0, mistakes: 0 },
                          runs: { seconds: r.seconds, chars: r.chars, mistakes: r.mistakes }, gap };
            (log ? lost : noRecord).push(row);
        }
    }
    const order = (a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid) || a.source.localeCompare(b.source);
    lost.sort(order); noRecord.sort(order);
    return { lost, noRecord };
}

/**
 * The update for one restored day. RAISE-ONLY on every field — never below what is stored —
 * and it names only that source's three fields, so Arcade and the other source are untouched.
 */
export function restorePatch(row, now = new Date()) {
    const f = FIELDS[row.source];
    return {
        [f.seconds]:  Math.max(row.stored.seconds,  row.runs.seconds),
        [f.chars]:    Math.max(row.stored.chars,    row.runs.chars),
        [f.mistakes]: Math.max(row.stored.mistakes, row.runs.mistakes),
        lastUpdated: now,
        // An audit trail on the document itself: what it was, what it became, and why.
        restoredAt: now,
        restoreNote: `${row.source} ${row.stored.seconds}s → ${Math.max(row.stored.seconds, row.runs.seconds)}s from its runs (Round 171 lost-minutes restore)`,
    };
}
