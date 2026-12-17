# CHANGELOG — TypeThatBook

## Round 175 — Export CSV from the Changed list

Jake: *"only if there's also an 'export csv for the week' button there. Otherwise, I have to close the window that tells me who to pay attention to in order to get the export."* **Export CSV for these dates** sits beside Copy list. It only appears after a restore the teacher approved. The restored values are written into the class view's loaded copies (`classDocs`, the day re-read just before the write plus the patch) and `buildClassRows()` (factored out of loadClass) rebuilds the table, so the on-screen totals and the CSV carry the new minutes without pressing Load or reading anything. teach.js v0.10.0; teach-page-test downloads it and finds Ann's restored minutes.

## Round 174 — who changed

Jake: *"When I run the lost minutes report, could you create a list of the names and/or IDs that changed? Most of the time, it's too many to matter, but when it's only a few, it will make a big difference."* After Find lost minutes restores (from its dialog or the list's button), a **Changed** table follows: one row per student — name (a link to their page), email, ID (first 8, full on hover), class, the days restored, the time added — and **Copy list**, tab-separated so it pastes into a spreadsheet as columns. Built from what the class view already loaded: no reads. `applyRestores()` now returns `changed`. teach.js v0.9.0; teach-page-test checks the list.

## Round 173 — the frozen day, and "that doesn't add up"

**The defect** (Jake, 12-17, a 12-11 School day: 1m 53s / 236 chars on record, 13m 14s of runs). The record is runs 1 and 2 exactly (1m 5s + 48s), saved by one copy of School. A second copy, open from earlier, then typed runs 3–10; its first save carried fewer characters than the 236 already stored, so rules v2.21.0's floor refused it (correctly — before the floor, that save would have *erased* runs 1–2). The page then unseeded and "re-read" — but `reseedToday()` called `readWeek()`, which is memoised per load, so it got back its own load-time copy (an empty day), rebuilt the same too-low numbers, and was refused on every save for the rest of the period. **Fix:** `reseedToday()` (game.js v3.68.0, learn.js v2.60.0, learn2.js v0.20.0) and arcade.html v3.26.0's re-read call `invalidateWeek()` first. lost-day-test Part H drives two tabs, each with its own daylog.js (its own memo), against a fake Firestore that enforces the floor: H1 freezes at exactly 113 s with the shipped code; H2–H4 reach 794 s after one refusal with the fix. ⚠️ The first draft of H shared one daylog.js between the two tabs, so tab A's save cleared tab B's memo and the test passed against the broken code — a browser tab never shares that memo.

**Teach: "Whoops — that doesn't add up"** (teach.js v0.8.0). Opening a day on the student page already reads its runs; the page now compares them with the day it already loaded (lost-minutes.js `findLostDays`, Find lost minutes' own rule: a minute or more, never today) and, when short, says so with **Fix it** — raise-only, re-read first, the student stamped, through `applyRestores()`, now shared with Find lost minutes. No extra reads. And **Fill in from runs** beside "Set this day's time" puts the runs' total (plus the day's Arcade time, which keeps no runs) in the boxes; nothing is saved until Save. teach-page-test covers both.

## Round 172 — the idle wait, and a red page when time is not counting

**Idle wait (%)** (Jake, 2026-12-11: *"a student with extreme special needs who can't go fast enough to hit the keys before it changes to the idle pop-up … I need to be able to control the idle time from the teacher side"*). A third box beside Speed and Accuracy, on Teach's class settings and student page: `reqIdlePct`, a whole number 100..1000, student's replaces class's (req-scale.js v1.1.0 `resolveReq` → `idlePct`, `scaleIdleMs()`). It stretches every idle window the student meets: Library's 2 s credit window and 5 s break screen (game.js `idleMs()`/`afkMs()`), and School's 3 s (learn.js/learn2.js `learnIdleMs()`). ⚠️ School's graded clock and day clock are one clock (Jake's ruling), so a longer wait also counts those pauses in the run's WPM — pair a long wait with a lower Speed requirement. Arcade games keep their own 3 s. Reports' "Adjusted" wording gains "idle wait N%". staff-actions.js v1.2.0: `saveStudentReq({ idle })` / `classReqPatch(…, idleRaw)`; omitted (Reports' dialog), the field is untouched. **Rules v2.22.0** (published by Jake) let staff set it on users/{uid} and stop a student setting their own.

**Not counting turns the page red** (Jake: *"some students don't realize that their minutes aren't getting counted … something I can see across the room … Maybe red?"*). While Library's lesson gate is locked (the student chose to keep going uncounted), `gateApplyTimerLook()` puts `ttb-not-counting` on the body: a pale red page and a 14 px red frame (a div — adventure.css owns `body::after`), clicks pass through. It clears the moment the gate unlocks.

Tests: req-scale-test Part F (13), library-gate-test Part J, rules tests for the idle wait (108 passing); open-unit, retype-farm and library-gate patterns accept `idleMs()`/`afkMs()`/`learnIdleMs()`. Headers archived: game.js v3.59.0, learn.js v2.52.0.

## Round 171 — lost days: a page may not save a day it has not read

**What happened.** Jake found a student's Tue 12-01 reading **0m 0s, 0 characters** while her three
Library runs (12m 56s) sat right beside it in the drill-down. Every page saves its part of the day
as a total ("Library = what this tab thinks today is"), so it must first READ today's figure. When
that read failed (a Chromebook waking before its Wi-Fi, one day of the week timing out), two paths
saved anyway: Library's sign-in merge treated the failure as "the server has nothing" and saved
**0/0/0** over the day straight away; and any page whose load-time read failed counted from zero and
saved its own few minutes over the whole day. School had the second path too.

**Layer 1 — the pages** (`daylog.js` v1.12.0 `reseedFromRead()`; `game.js` v3.66.0, `learn.js`
v2.58.0, `learn2.js` v0.18.0-staging, `arcade.html` v3.25.0). Each page remembers the day it last
read. A save for any other day (never read, or past midnight) reads again first; if that fails it
saves **no** day total, keeps its work locally and tries again next save. When the read works the
day becomes the server's total **plus** what this tab counted. Arcade, which already refused to
save on a failed read, now also re-reads after midnight instead of writing yesterday's base onto
today.

**Layer 2 — the rules** (`firestore.rules` v2.21.0). A student's own write may not lower any time
field already on a day (seconds, characters, mistakes; flat and per source). Staff corrections — Wipe
today, delete a run, set a day's time, restore — go through the staff branch and are unaffected.
**⚠️ Publish the rules for this layer to take effect.**

**Two copies of one page (171b).** A second case Jake found: a School day read **0m 19s** —
exactly its first run — under 12m 19s of runs. One copy of the page saved 19s, a second copy
carried the day to 12m 19s, and the first copy's exit save put 19s back. The rules floor now
refuses that save; the refused copy then re-reads and adds only what it counted since its own last
save (`daylog.js` `pickDayKeys()` and the `base` argument of `reseedFromRead()`), so neither copy's
minutes are lost. Arcade does the same on a refused save.

**Find lost minutes missed some days (171c).** It looked for a class's runs by the class they
were filed under, and that stamp comes from a value cached on the student's device — so a run can be
filed under no class or an old one. Those days were never listed. It now looks up each loaded day by
student. Also: a day of only Arcade no longer shows ⏸ idle (Arcade banks seconds but no characters).

**A restored day now reaches the student's own screen (171d).** Each browser keeps a copy of a
student's older days to save reads, and a teacher change to a PAST day only cleared it at
midnight — so after a restore the student still saw the old minutes. The account listener (which
runs before the week is read) now drops that copy when a past day changes (`day-wipe.js` v1.3.0).


**Find lost minutes ends with a summary (171e, teach.js v0.6.0).** When the search finishes, the page scrolls to the Lost minutes list and a dialog says "Found Xm Ys for N students total, across D days". *Look them over first* (the default, also Esc) closes it and changes nothing; *Restore all checked* restores straight from it, as the dialog is the confirmation. The list's own Restore button still asks. When nothing is found, the dialog says so and offers only Close. teach-page-test covers both paths.
**Cleaning up the past weeks — Teach → Classes → Find lost minutes** (`teach.js` v0.5.0,
`lost-minutes.js` v1.0.0). Uses the days the class view already loaded, counts the class's run
records first and says how many reads it will cost, then lists every past day whose Library or
School time is at least a minute below that day's own runs. Tick, Restore: each day is raised to
what its runs show — **never lowered**, never today, deduped exactly as ⟳ Recalculate dedupes (a
harness lifts Reports' function and compares), re-read just before writing, and marked on the day
with what it was. A teacher-set day and Arcade minutes are left alone. Needs a building-wide staff
account to write (as every day correction does).

New harnesses `lost-day-test.mjs` (56) and `lost-minutes-test.mjs` (24); `teach-page-test` drives
Find → Restore in Chromium; 8 new rules tests (104 pass).

## Round 170 — mastered is mastered

**A mastered run never counts time again.** Jake watched a student finish the same run of unit 1,
lesson 3 over and over: its end screen said *"Mastered · this run no longer counts time"* — and it
counted. The cause was the **reach-back** rule: after 7 active days without mastering anything new,
a stalled student's mastered runs in lessons at or near her furthest were graded again "for
review" — including the lesson she was farming. Jake's ruling: *"I can't think of a time when
reachback should count a mastered lesson. If it's mastered, it's mastered. It shouldn't count… If we
allow it, kids could just type a mastered lesson forever as long as they don't pass the next one."*
Reach-back is retired (`lesson-gate.js` v1.4.0 `runModeFor()`): mastered runs stay playable, earn
nothing, and the end-of-run message is now always true. Unmastered runs always count, as before.
`lesson-gate-test` updated to the new rule (77 pass).

## Round 169 — "robinguessed" (and what the reads went to)

**Teach's "reads" counter is clickable** (teach.js v0.4.0): what this page's reads went to (day
records, run records, rosters, lesson progress…), this browser's total for the day across every page,
and that as a share of Firestore's free 50,000 a day. Jake: *"I'm at 1004 reads. I don't have a ton
of context for how many that really is."*

**The game at the end of a BETA lesson no longer merges words.** Jake saw a student asked to type
*"robinguessed"*; the lesson says *"robin guessed the garden…"*. A long step is cut into runs at a
space, and that space belongs to neither run. The Victory Lap rebuilt the passage by gluing the runs
end to end, so the last word of each run merged with the first word of the next — **71 merged words
across 26 lessons** (kingthing, belowwhole, thesenight, oldhinges…). It now puts the space back
(`game-shell.js` v1.17.0 `poolRunSequences()`); learn2.js v0.17.0-staging. School's typed runs and the
Arcade were never affected. New harness `victory-lap-pool-test.mjs` drives the real lesson corpus.

## Round 168 — Teach, stage 1: editing a student (+ stage 2: everything reachable)

**Stage 2 — every staff task is now reachable from Teach.** New **Manage** section: Students & CSV
import, Classes (create / rename / delete / teachers), Staff, Books, Lessons — Admin's own panels,
shown inside Teach in a new embed mode (`admin.html?embed=<tab>`), unchanged. New **School tools**:
Reports' school-wide tools (school week, privacy & Delete student, retention, Library popularity,
leaderboard dating, scan for flags) the same way (`reports.html?embed=1`). The class page links to
Manage for creating classes and adding students; the student page (super-admin) links to Delete
student. These framed tools move into Teach natively one at a time.


**Deleting a run now takes back what the run earned, not just its time.** Jake: *"Deleting single
runs of a lesson also should be reflected on the kid's experience."* It wasn't — Reports' own dialog
said "This does NOT clear mastery". In **Teach → student → a day → Delete** on a run:
- its time comes off that day (its own source only — School or Library; Arcade untouched),
- and in the lesson (`lesson-undo.js`): one attempt off, its mastery points and fireball off, its
  grade replaced by the best other known attempt, furthest-run falls back so they resume there, and
  **if that run passed the lesson, the lesson is no longer passed** (unless another passing attempt
  of the final run remains). The teacher is told exactly what changed.
- A run saved in fragments is deleted whole; Library and practice laps delete their time only.
- **The student's open page is told** (`progressChangedAt`, day-wipe.js v1.2.0): it drops its copy
  of lesson progress and reloads — unsaved minutes are kept. Without this its next save would have
  written the credit straight back.

**Also on Teach's student page:** set a day's time (Reports' manual save), and **Clear mastery** per
lesson (with each lesson's run grades and mastered-run count). Sign-in claims a pre-authorised staff
role (a new teacher can land on Teach first), and a banner points to Reports for the one-time
school-consent confirmation.

**Reports fixes:** its manual day-time save left Arcade fields in place, so a corrected day still
added the Arcade minutes on top — cleared now. Its Clear mastery now tells the student's open page.

**⚠️ Rules v2.20.0** (paste): the staff change-stamp may carry `progressChangedAt` (server clock),
alone or with the minutes stamp. 5 new emulator tests; 96 pass.

- lesson-undo.js v1.0.0 (new), staff-actions.js v1.1.0 (deleteRunAttempt, setDayTime,
  clearLessonMastery, claimPendingRole), day-wipe.js v1.2.0, run-grade.js v1.3.0 (attempts carry
  their `members`), teach.js v0.2.0, reports.html v1.26.0, firestore.rules v2.20.0. New harness
  `lesson-undo-test.mjs`; `teach-page-test` now deletes a run and checks the session, the day, the
  lesson record and the stamp.

## Round 167 — Teach: one staff page, and Arcade minutes count

**⚠️⚠️ Reports now counts Arcade minutes.** Its own copy of the day-total rule added Library and
School time and silently left out Arcade — while the student's top bar counted it. So every Arcade
player's report and CSV were short. Jake: *"Arcade minutes should count for grades. I mean, they're
minutes typing, right?"* Fixed; `week-agreement-test` now drives Arcade days through both readers
(it had none, which is why the drift went unseen).

**⭐ teach.html — the new staff page** (beside Reports and Admin, which keep working until it does
everything they do). Jake's brief: Today → Class → Student, cross-linked.

- **Today:** everyone who has typed today, newest first — time, School/Library/Arcade split, WPM,
  accuracy, last active, and flags read off the same records (⏸ idle, "mashing", "errors") — one read
  per active student, nothing else. **Who hasn't typed?** reads the roster on demand.
- **Classes:** opens on nothing (no reads). One class, **all my classes**, or a whole school (building
  staff). Totals for any range (Today / This week / Last week from the class's own week), Adjusted
  column, click any name. One class shows its **settings** (goals, week start, requirement %).
  **Export CSV** = Reports' CSV column for column; several classes → **one file** with a **Class
  column appended**. Each student-day is read once (Reports reads it twice).
- **Student:** their days (click a day for its runs, with lesson names), lesson progress, **Move to
  class**, **Requirements**, **Wipe today**, and their class one click away.
- Not yet here: deleting a single run / recalculating a day (links to Old Reports), Admin's
  Students/Staff/Content tabs, privacy and retention tools.

**Students can see how their week is defined.** Jake: *"Does it show the kid anywhere how I define a
week?"* School, BETA and Library Settings show **Your week** ("Saturday to Friday", or the class's
own), and hovering the **Weekly** figure shows the dates ("This week: Sat Nov 7 – Fri Nov 13"). The
landing page now reads the week with the class's own anchor (it used none — a Monday class saw a
Saturday week there).

- New: teach.html v0.1.0, teach.js v0.1.0, teach-data.js v1.0.0, staff-actions.js v1.0.0 (Wipe today
  and the student-requirement write, moved out of Reports and shared). hud.js v2.3.0
  (weekRuleText/weekSpanText). reports.html v1.25.0, learn.js v2.57.0, learn2.js v0.16.0-staging,
  game.js v3.65.0, index.html v3.26.0, admin.html v1.24.1, versions.js v1.22.0. New harnesses
  `teach-data-test.mjs` and `teach-page-test.mjs` (the page run in real Chromium against an
  in-memory Firestore; skips without Playwright). No rules change.

## Round 166 — requirements as a percentage

**Speed and accuracy requirements can be set as a percentage, per class and per student.** Jake:
*"if the requirement is 10%, I can go in and say 70%, which would make it 7%... I could make their
requirements 110%, so they have to be better (but not over 100%, obviously). This would also
maintain the climb in requirements."*

- **Where it applies:** every School lesson run (pass bar and grade, both School and BETA),
  Library's 15 WPM / 80% gate, and Deadline's pace in BETA lessons. 70% turns 20 WPM / 90% into
  14 / 63; 110% into 22 / 99. **Accuracy never goes above 100%.** Runs with no speed gate keep none.
- **Where you set it:** the class in **admin → Class Manager** (two new boxes; blank = standard), a
  student in **Reports → choose the student → Requirements…**. **A student's own setting replaces the
  class's, field by field** (set only their speed and their accuracy still follows the class).
- **Students see only their numbers** — "Target 14+" — never a percentage or the word "adjusted".
  A change for one student reaches their open page live (it rides on the account listener from
  Round 164); a class change applies from the student's next page load.
- **Reports grades each student against their own bar**, and shows the setting in a new **Adjusted**
  column added **last** (and appended to the CSV), so nothing you already read moves.
- **Rules v2.19.0** (must be pasted): staff may set a student's percentages (whole numbers 25–200,
  own school or class); a student cannot set their own. 5 new emulator tests; 91 pass.
- **Reads:** one more per page load for a student in a class (the class's percentages are read
  fresh, not from the day-long cache, so your change shows the same day).
- New `req-scale.js` v1.0.0 (one home for the arithmetic). learn.js v2.56.0, learn2.js
  v0.15.0-staging, game.js v3.64.0, reports.html v1.24.0, admin.html v1.24.0, lessons-admin.js
  v1.24.0, run-grade.js v1.2.0 (optional scaling in gradeMergedRun), day-wipe.js v1.1.0 (onData),
  versions.js v1.21.0, firestore.rules v2.19.0. New harness `req-scale-test.mjs`.

## Round 165 — School picks up where they left off

**School (learn.html) now does what School BETA did:** a lesson opens on the run after the
furthest one the student has finished — not back at run 1 because earlier runs were passed with
B's and C's rather than mastered — and the lesson intro offers **"Start from which run?"** with a
button for every run they've reached (later ones stay locked until the one before is finished).
Same shared code as BETA (`run-picker.js`), with the Deadline button left out. Runs still always
start at the first character. learn.js v2.55.0, learn.html v1.3.0.

**School and School BETA now differ only by the games.** Checked function by function and in the
page markup; the new `learn-parity-test.mjs` fails if anything else drifts between them (it names
each game-related difference and why it's allowed). (learn.js v2.47.0's header entry archived.)

## Round 164 — Wipe today

**Reports → pick a student → Wipe today…** removes everything that student did **today**: today's
runs, today's minutes (Library, School and Arcade), and every lesson they worked on today goes back
to how it stood that morning — **passes included** (Jake: *"If they felt they needed to cheat on it,
they didn't learn it."*). Nothing from any other day is read for writing or touched.

**And the student's open page hears it in a second or two.** Every student page now listens to the
student's own account record (`day-wipe.js`). When the wipe's stamp arrives the page locks all its
saves, throws away the time and lesson progress it had not saved yet, and reloads — so the
"7 minutes in, 3 saved" case loses all 7. The student can keep typing and earn time honestly. A page
that was closed gets the same clean-up at its next sign-in, before anything local is replayed.

- **ROADMAP 145a closed:** the same listener carries an ordinary correction. Delete a run from
  *today* and an open tab reloads instead of writing its old total back five minutes later. A
  correction to another day leaves a student typing today alone.
- **How "this morning" is known:** each lesson record's first change of the day now carries a
  snapshot of how it stood before (`dayStartDate`, `dayStartAt`, `dayStartJson`), inside the write the
  page was already making — no extra writes. A lesson first touched today is restored to a
  "never started" tombstone, which the student's page deletes.
- **Reads:** one per open page when it opens, plus one when the account record changes (rare).
  A wipe itself costs Reports roughly today's runs + 1 + the lessons changed today, twice.
- **⚠️ Rules v2.18.0 must be pasted** (staff may set `logsChangedDay`, `wipeAt` on the server clock,
  `wipeDay`). Until then the wipe still clears what's saved but cannot signal an open page, and
  says so. New emulator tests for the clause; all 86 rules tests pass.
- Not included: leaderboard scores, and a Library book position.
- day-wipe.js v1.0.0 (new); game.js v3.63.0, learn.js v2.54.0, learn2.js v0.14.0-staging,
  arcade.html v3.24.0, reports.html v1.23.0, stats-wal.js v1.3.0, session-log.js v1.8.0,
  versions.js v1.19.0, firestore.rules v2.18.0. New harness `day-wipe-test.mjs` (56 checks; the
  save lock and the snapshot each fail it when removed).

## Round 163 — mashing doesn't count either

**In every game, a run of wrong keys stops the day's minutes until the next correct key.** Jake:
*"just stop counting spamming. Otherwise match the numbers of the learn."* The number is School's
own hard-stop number, from the same function (`lesson-gate.js` `hardStopThresholdFor()`): the count
of different keys in the game's words, never below 2 or above 5 — so a two-key early lesson stops
after 2 wrong keys in a row, and anything with five or more keys after 5. Like School, the minutes
stop the instant the run reaches it. **No overlay, no message** — the game plays on; a typo short
of the number still counts as typing. Space-scatter (Shatter), the radar ping (Shards) and
Backspace no longer count as typing on their own. Accuracy and grades are unchanged — every
mashed key is still a mistake. game-deadline.js v1.24.0, game-shatter.js v1.21.0, game-escape.js
v2.12.0 (its `debug()` also reports the next wanted key, for the harness).
`game-idle-time-test.mjs` v1.1.0 gains a mashing case; it fails against the Round 162 files
(30 s of mashing banked 32 s).

## Round 162 — games don't count time nobody typed

**A game left running no longer adds to the day's minutes.** Jake: *"Kids are letting the
games play and letting the time count up."* **Deadline** banked every second it ran — in the
Arcade and as a lesson's final run — so a student could start it and watch. It now does what
Shatter, Shards and Escape Key already did: **after 3 seconds with no keystroke, seconds stop
counting** until the next key (learn.js's same 3 s). **And in all four games a key held down no
longer counts as typing** — auto-repeat used to keep the clock alive. A free space between words
in Deadline doesn't count either. ⚠️ **Grades are unchanged:** WPM still uses the full game clock
(on purpose — see GameClock); only the minutes banked to the day/week move.
game-deadline.js v1.23.0, game-shatter.js v1.20.0, game-escape.js v2.11.0. New harness
`game-idle-time-test.mjs` runs each game on a fake clock and fails against the old files.

## Round 161 — a target only when someone set one

**A student who isn't in a class no longer sees a target.** Jake had a student who wasn't in
his class and nothing showed it: the HUD read `Daily 9:22 / 10:00` like everyone else's, because
the 10:00 came from the site-wide minutes in Reports. *"The target time would not exist unless it
actually existed."* Goals now come from **the class** if there is one (the class always wins, even
one that sets no goals) → else **the student's own goals** → else **none**, and the HUD just counts
time daily and weekly with no `/ target` and no ✓. One shared rule in the new **goal-ladder.js**
v1.0.0, used by Library, School, School BETA and the landing page (they had drifted: the landing
page never used the site default while the other three did).

- **⚙ Settings, School:** "Your goals" is an editable pair of boxes (min/day, min/week) plus Save
  for a student with no class; read-only, "set by your teacher", for a student in one. The Class
  row already says "No class assigned". **⚙ Settings, Library:** gains Class and Goals in the same
  shape. Saved on the account (`users/{uid}.ownDailySeconds` / `ownWeeklySeconds`), so it follows
  the student between Chromebooks. **No Firestore rules change** — the owner could already write
  their own users doc. Nothing graded reads these fields.
- **On the HUD the missing `/ target` is the only sign** — on Jake's ruling: *"Should people want to
  use this on their own, we don't need to rub their faces in the lack of class."*
- **reports.html:** the Daily/Weekly goal boxes are gone; the panel is now "School Week" with
  Week Starts On only, and Save rewrites `settings/goals` with that field (the old minutes are
  cleared). Classes still inherit the week anchor from it.
- **Goals cache key `ttb_goalsCache_v2` → `v3`** on all pages, so no browser keeps the old
  site-wide minutes for up to a day. index.html had been reading `v1`, which nothing wrote, so its
  cache never hit; it now shares v3.
- Class picker / class delete wording: "default goals" → "no goals unless they set their own".
- Versions: game.js v3.62.0, learn.js v2.53.0, learn2.js v0.13.0-staging, index.html v3.25.0,
  reports.html v1.22.0, admin.html v1.23.2, lessons-admin.js v1.23.1, settings-panel.js v1.4.0,
  versions.js v1.18.0 (registers goal-ladder.js). New harness `goal-ladder-test.mjs`;
  `class-week-anchor-test` and `mirror-heal-test` updated to the new shape (same invariants). The
  oldest header entries of game.js, learn.js, lessons-admin.js and versions.js archived (8-entry budget).

## Round 160 — big letters on the skeleton

**The letter on the skeleton hands is now big enough to cover the whole palm of bones**
(about 2.2x the size) with a roughly 2x thicker dark outline, instead of fitting inside one
bone. SPACE, SHIFT and the like are as wide as the palm. The human hand's letter is unchanged.
Checked across f, a, j, W, ;, A, g and SPACE; the descenders (g, j, ;) hang slightly below the
wrist bones, which is acceptable. style.css v3.12.1 only.

## Round 159 — the skeleton's source is on record

**The Adventure skeleton hand's origin and licence are now recorded.** It is "Hand Skeleton",
published by OpenClipart on FreeSVG.org (https://freesvg.org/hand-skeleton, SVG ID 170541,
2019-04-12), **public domain (CC0)** — free to ship in a school app, no credit required. This
closes the "author and licence were not recorded" warning from Round 157. The page names no
individual artist. hand-skeleton.js v1.0.1 (comments and the version stamp only — the drawing
and data are untouched).

## Round 158 — Adventure gets its own hands drop-down

**In Library's Adventure view, ⚙ → Show hands now offers Off / Human hand / Skeleton hand** —
not Classic's four choices — because Adventure has no text column, so "beside the words" and
"both" have nowhere to go. **The skeleton is reserved for Adventure:** Classic view and School
never show it. The two choices are **independent** (Adventure's is saved separately, as
`handGuideAdv` on the student's account plus its own browser key), so picking a hand in
Adventure never turns hands on in Classic or School, and the other way round. **Never chosen in
Adventure → it follows Classic:** off stays off, anything else shows the skeleton (that is what
Adventure already did, so nothing changes for a student who already has hands on). The menu
list swaps when the View drop-down changes under it. **No extra reads** — the Adventure choice
rides in the profile document Library already loads. keyboard.js v1.6.0 (the vocabulary and
shared cache code), game.js v3.61.0. (game.js v3.53.0's header entry archived, 8-entry budget.)
Also: two duplicated fragments in keyboard.js's header comment (from Rounds 155 and 158) cleaned up.

## Round 157 — skeleton hands for Adventure

**In Library's Adventure view the keyboard-side hands are a skeleton.** Classic view (and
School) keep the normal hand. Same Settings choice, same colours, same SHIFT and SPACE
behaviour; a finger lights by painting its bones in the finger colour (shadow bones stay
shadows), and the palm — the long hand bones and the wrist bones — carries the letter.
**New file `hand-skeleton.js`** (v1.0.0, data only, ~50KB): the supplied SVG was optimised
from 327KB with no visible change, and its 145 bones sorted into thumb / index / middle /
ring / pinky / palm by position (checked by painting each group a different colour). It is
**loaded on demand** — a dynamic import the first time Adventure shows hands, like
adventure-renderer.js — so Classic and School never download it; if it fails to load, the
Classic hand is used. Switching between Classic and Adventure redraws the hands.
keyboard.js v1.5.0 (an optional third argument `art` on createSideHands; nothing else
changes), game.js v3.60.0, style.css v3.12.0, versions.js v1.18.0 (SOURCES entry).
(game.js v3.52.0's header entry archived, 8-entry budget.)
**⚠️ The skeleton art's author and licence were not recorded** — see the credit note in
hand-skeleton.js; fill it in, or swap the file if it is not free to ship.

## Round 156 — Adventure's map line goes behind the hands

**In Library's Adventure view the hands now sit in front of the map's route/progress line,
not behind it.** The line is drawn on the Adventure canvas (z-index 5), which reaches down
into the keyboard area, and the hands were at z-index 3, so the line was painted across them.
They are now at 6 — one above the canvas, the same step adventure.css already takes for the
caps-lock bar. **Library Adventure only:** School and Library's Classic view have no canvas
and are unchanged. style.css v3.11.1 only. Checked with a see-through stand-in canvas line
drawn through a hand (before: over it; after: behind it); the real Adventure renderer can't
run outside the live page, so look at one real book.

## Round 156 — Adventure: the map's lines go behind the hands

**In Adventure view the progress/route lines no longer paint across the hands.** They are drawn
on the Adventure canvas (z-index 5), and the hands were one layer below it (3), so the canvas drew
over them. The keyboard-side hands now sit one layer above the canvas (6) in Adventure only.
Classic view has no canvas and is unchanged. style.css v3.11.1 only.

## Round 155 — a tighter thumb, a centred letter

**The thumb no longer lights beyond itself, and the big letter is centred.** When a finger was
the target, the thumb's fleshy base lit up with the palm, which looked like part of the thumb
was lit and pulled the coloured area lopsided. The thumb's region now runs down the whole
thumb side of the hand along a straight line continuing the index finger's edge, so the palm
is a clean shape and the thumb stays plain unless the thumb is the target. The letter's
position was re-measured from the lit palm's real shape (not eyeballed) and now sits in its
middle. keyboard.js v1.4.1 only.

## Round 154 — a real hand

**The side hands now use a natural back-of-hand drawing** instead of the cartoon one — fanned
fingers, nails, knuckle lines, a thumb. Source: "Back of hand" **by oksmith** — Openclipart #334867
(https://openclipart.org/artist/oksmith), also on publicdomainq.net — **public domain**, so no
credit is required, but it is given; recorded in keyboard.js's header.
It is one outline, so each finger lights by drawing the silhouette again over that finger,
clipped to its region. **Nothing else changes:** same Settings choice, same colours, same
SHIFT/SPACE behaviour, same placement; only keyboard.js (v1.4.0) is touched. The hand is a
neutral grey rather than the icon's peach, so the lit colours stand out and no one skin tone
is implied. Known roughness: the lit palm and thumb are one colour, so on the space bar the
thumb is not singled out from the palm (the SPACE label says it).

## Round 153 — hands in the Library too

**⭐ "Show hands" is now in Library as well as School.** ⚙ → Hand Guide → **Show hands**:
Off / Beside the words / Beside the keyboard / Both — the same hands, the same row
colours, the same SHIFT and SPACE behaviour as School. **One setting, two pages:** both
store it the same way (same browser key, same account field), so a student set up in
School already has it in Library, and the other way round. Library's older **Show fingers**
(the sliding fingertip dot) is separate and unchanged. **Beside the words** narrows
Library's text column to 700px while it is on, because the classic column leaves no
margin for a hand; Adventure has no text column, so there only *Beside the keyboard*
shows. Hidden below 1000px wide. **No extra reads in Library** — it already holds the
student's profile document. The Arcade is deliberately left out.
**Also:** the finished-choice storage moved into keyboard.js (Rule 9 — School and Library
would otherwise each have a copy), and **learn2.js (staging) now has the hands too.**
keyboard.js v1.3.0, settings-panel.js v1.3.1, game.js v3.59.0, learn.js v2.52.1,
learn2.js v0.12.0-staging, style.css v3.11.0. (learn.js v2.46.0's and game.js v3.51.0's
header entries archived, 8-entry budget.)

## Round 152 — hands beside the words

**⭐ An optional pair of hands beside the words and/or beside the keyboard.** The finger
to use lights up in its row colour (right index green, left pinky pink…) and the letter
appears on the back of that hand. A capital lights the opposite pinky and says SHIFT; the
space bar lights both thumbs and says SPACE. Built for students who need far more than
the sliding fingertip dot. **⚙ Settings → Show hands:** Off / Beside the words / Beside
the keyboard / Both. The choice is saved on the student's account, so it follows them to
any Chromebook — and a teacher can set it up for them the first time. Hidden below 1000px
wide, where there is no room. **Cost:** one extra read per student per machine per week
(`users/{uid}/profile/info.handGuide`); nothing while the 7-day cache is fresh.
keyboard.js v1.2.0, settings-panel.js v1.3.0, learn.js v2.52.0, style.css v3.10.0.
(learn.js v2.45.0's header entry archived, 8-entry budget.) learn2.js (staging) NOT
changed.

## Round 151 (Olympia) — the import that worked in silence

**⭐ The student CSV import now shows you what it's doing.** Test File opens with a
summary — how many students are in the file, who'll be placed now, who'll be placed at
first sign-in, who'd move from another class, and what can't be used — then the
question (if there is one), then the table. Every student appears in the table; the
blank comma rows a spreadsheet adds are counted and ignored, with a button to remove
them from the text. **Commit now ends in a receipt at the top of the panel**: placed,
queued, left alone, failed — and it reads the queue back from Firestore to confirm.
**Check queued students** lists everyone still waiting to sign in and when each
expires. Also: a new student in a class that doesn't exist yet is now offered Create.
lessons-admin.js v1.23.0 (v1.15.0's header entry archived, 8-entry budget),
admin.html v1.23.1, run-all-tests.mjs v1.33.0.
New harness: csv-import-test.mjs. **ALL 119 HARNESSES PASS.**

## Round 150 (Nesmith) — re-typed ground earns nothing

**⭐ The `h`-Backspace trick is closed.** A student on the word "he" typed `h`, pressed
Backspace, typed `h` again — forever. Every `h` was a real, correct keystroke, so it
earned time *and* a character, kept accuracy at 100%, climbed the 🔥 streak (which is a
leaderboard), and made the Library lesson gate see a fast, accurate typist. In School it
also counted toward the **graded** WPM. Now, once a student backspaces, letters typed
below where the backspacing began are corrections: they type normally but earn nothing.
An ordinary typo fix is paid exactly as before; a long correction is never auto-paused.
**Also:** only a real keyboard types (bookmarklets can't fire fake keys at any typing page
or arcade game); `ttbGate` is admins-only; a signed-out tab keeps the last student's
Library gate; and a held key types once in School.
game.js v3.58.0, learn.js v2.51.0, learn2.js v0.11.0-staging, game-deadline.js v1.22.0,
game-escape.js v2.10.0, game-shatter.js v1.19.0. (game.js v3.50.0's and learn.js
v2.44.0's header entries archived, 8-entry budget.)
New harness: retype-farm-test.mjs. **ALL 118 HARNESSES PASS.**

## Round 149 — the lesson after the game

**⭐ Passing the Deadline game now actually unlocks the next lesson.** If a student
pressed Next (or hit the space bar, which the game leaves them doing) before the save
reached Firestore, the pass was filed in memory under the *next* lesson's id, and the
8-hour progress cache kept that mistake through refreshes. `saveProgress()` now captures
the lesson id once and updates memory before the write; the cache key moves to v2 so
affected students re-read Firestore once. Same race fixed in `learn.js`.
**The next lesson's passage shows again after a game** — `beginGameStep()` hid the text
area and nothing un-hid it. learn.js v2.50.1 (v2.43.0's header entry archived, 8-entry
budget), learn2.js v0.10.1.
Harnesses: progress-cache-test.mjs Part F, lesson-game-layout-test.mjs Part F.

## Round 148 — names on accounts

**⭐ Each student's name and email are saved on their account**, once, the next time
they type — so the student picker shows names without running a report first, and
Retention lists them too. The rules only accept the signed-in account's own name and
email. The picker also remembers the day's list in your browser. ⚠️ A deliberate second
copy of the name: Rule 9 explicitly overruled by Jake. Privacy policy unchanged (checked).
Rules v2.17.0, game.js v3.57.0, learn.js v2.50.0, learn2.js v0.10.0, lesson-gate.js v1.3.0,
reports.html v1.21.0.

**ALL 117 HARNESSES PASS.**

## Round 147 — the hand guide reports on itself

**The dash key's missing circle, in standard mode.** The live console showed the dash
key lit and its finger never activated; the same code, run here, handles the dash
fine, so the live cause is still unknown. `updateHandGuide()` now falls back to the
lit key (either face) when it can't place a finger, records every decision —
`ttbGuide.last()` in the console — and prints one warning per kind of problem with
the exact character's code point. game.js v3.56.0.

**ALL 116 HARNESSES PASS.**

## Round 146 — initials that outlive the student

**⭐ When a student ages out, their leaderboard place stays** — initials, score, the
date it was set and school only, under a fresh id with no link to their account —
until it's pushed off every board. Hidden students aren't kept, and **a deletion
request keeps nothing.** Chapters now records a set-date; dates are never written
blank; admins see each score's date on the board. How-to gains a one-time **Date the
current leaderboard**. Policy and SECURITY.md updated. game.js v3.55.0, reports.html
v1.20.0, privacy.html v2.4.0.

**ALL 115 HARNESSES PASS.**

## Round 145 — the log that undid corrections, and sign-in account cleanup

**⚠️⚠️⚠️ A student's browser could undo a teacher's deletion.** `stats-wal.js` took
the larger of its log and the server for a whole week — and on the same day, the
flush wrote today's inflated counter back into the record. Reports now stamps
`users/{uid}.logsChangedAt` on every SAVE and recalculation (rules v2.16.0), and the
recovery reads that stamp only when it would raise a number. Identical in Library,
School and the Lessons beta. The leaderboard's weekly floor yields too, and bests
now carry the date they were set. Reproduced on the real module with the real
student's numbers. ⚠️ Open: a tab left open during a same-day deletion (145a).

**⭐ Sign-in account cleanup**, adapted from SpotOn: `scripts/auth-cleanup.py` for
Google Cloud Shell, a **📋 How-to** on reports with copy buttons, and a "next due"
date in the Retention panel. Records gone AND unused 24 months; staff never
touched; fails closed. Not yet run live.

**Contact complete:** mailing address added to the policy and SECURITY.md.
Student picker: named students first. Headers of game.js, learn.js and daylog.js
archived to budget.

**ALL 114 HARNESSES PASS.**

## Round 144 (Caslon VI) — the operator is named

`privacy.html` v2.2.0 names Jake Wilson as operator. Only a mailing address remains
open under COPPA 312.4(d)(1).

**ALL 112 HARNESSES PASS.**

## Round 143 (Caslon V) — contact details

`privacy.html` v2.1.0 and SECURITY.md now list **privacy@misterwilson.org** and
**(615) 379-7226**; the harness checks both documents agree. Operator name and
mailing address remain open, as notes.

**ALL 112 HARNESSES PASS.**

## Round 142 (Caslon IV) — the school-consent checkbox

**⭐ Every staff member now confirms, once, that their school has approved
TypeThatBook and consents on parents' behalf.** Saved write-once in
`coppaAttestations` (rules v2.15.0): own record only, exact wording, server date,
never editable. "Not yet" writes nothing. The policy and SECURITY.md describe it.
⚠️ For Jake's own classes the principal's yes still comes first — he is the
operator, and can't be the independent consent for his own collection.

**ALL 112 HARNESSES PASS.**

## Round 141 (Baskerville III) — nam5

Database location verified by Jake in the Google Cloud console: **nam5 (United
States)**. Restored to `privacy.html` and SECURITY.md with provenance; harness C13
checks the two agree. HANDOFF §41 records the operator-versus-school line Jake drew.

**ALL 111 HARNESSES PASS.**

## Round 140 (Baskerville II) — the Privacy & Data Policy

**⭐ `privacy.html` v2.0.0, final**, at Jake's instruction: no draft markers, no
personal contact, requests through the school. A findable **Children's privacy
(COPPA)** section, and "No advertising. No data mining. No selling." **Linked from
every footer and — new — from the shared main menu**, which is the arcade's only
route to it.

**⚠️ It describes practices and never claims compliance** — harness E2 fails on
"COPPA compliant". **⚠️ "Stored in the United States" withdrawn** from both
documents: never verified, and not knowable from the repo. Retention check is
**quarterly** everywhere, including the panel's own wording.

**ALL 111 HARNESSES PASS.**

## Round 139 (Plantin III) — the policy is a draft

**⚠️⚠️⚠️ Round 138's privacy policy claimed district approval that does not exist.**
I read "approval to utilize Google" as approval of TypeThatBook; Jake has not yet
spoken to his administration. `privacy.html` is now marked **Draft**, the consent
section is a `[PENDING DISTRICT REVIEW]` placeholder, and the contact placeholders
no longer assume the school. `privacy-policy-test.mjs` part E stops it claiming
approval while it's a draft. Round 138 was not deployed.

**ALL 111 HARNESSES PASS.**

## Round 138 (Plantin II) — the privacy policy

**⭐ `privacy.html`** — the COPPA online notice, in plain language for parents,
linked from the home page and every sign-in page. **`privacy-policy-test.mjs`**
pins each promise to the code that keeps it (retention months, leaderboard fields,
opt-out filter, guest mode, the outside services), so the policy cannot quietly
go false. Three placeholders remain for Jake: school name, address, phone.

**135c reconsidered and not built** — names on logs sit only in staff-readable
collections and are removed by the delete and retention tools; moving them would
collide with Rule 9 and touch the grade-display path. Jake's call.

**ALL 111 HARNESSES PASS.**

## Round 137 (Caslon III) — retention

**⭐ ROADMAP 135b built.** Super-admin "Retention…" finds student accounts with no
activity of any kind for 24 months and removes them with the same purge as
"Delete student…". ⚠️⚠️ Activity is decided by the typing logs, not `activeDayLast`,
because the arcade never stamps that field — trusting it would delete a child who
played last week. Staff and the viewer are excluded; accounts with no evidence at
all are listed for review, never bulk-deleted. Type "delete N" to confirm.
SECURITY.md §6 now describes it. **Shipped cumulative from the original upload.**

**ALL 110 HARNESSES PASS.**

## Round 136 (Caslon II) — delete this student

**⭐ ROADMAP 135a built.** Super-admin "Delete student…" in reports: count every
record first, type the student's email exactly to arm the button, delete with the
account record last so an interrupted run is safe to repeat, then the two
console-only steps with links. **firestore.rules v2.14.0** adds one delete-only
line for `progress`/`profile` — the only real gap; Round 135 overstated it
(`stats` and `pendingClassAssignments` were already deletable).

`student-purge-test.mjs` runs the real purge against two students and fails if the
wrong one loses a record; it also fails on any rules collection nobody classified.
`SECURITY.md` §7 updated and the contact filled in.

**ALL 109 HARNESSES PASS.**

## Round 135 (Tory) — privacy, part one

**`SECURITY.md`** — the written information security program the amended COPPA
Rule requires, in plain language for a district reviewer, with every claim
checked against the rules or the code.

**Google Fonts removed from all seven pages** — self-hosted in `fonts/` (SIL OFL,
licences included), so no page tells Google who is visiting. ⚠️ The first attempt
silently pointed every page at a missing stylesheet; `self-hosted-fonts-test.mjs`
now catches that.

**Retention set at 24 months of inactivity**, because rotations can put ~17
months between a student's uses. ROADMAP's privacy track lays out 135a–d.

**ALL 108 HARNESSES PASS.**

## Round 134 (Bodoni II) — the Library lesson gate

**⭐ ROADMAP 131a, as Jake ruled it.** Under 15 WPM or 80% in Library offers
lessons or another chance; a second bad minute locks, and while locked nothing is
recorded and the timer visibly stops. One good minute unlocks. Resets daily;
reloads don't reset it. game.js v3.53.0.

**⚠️⚠️ "Nothing recorded" was the only consistent option** — freezing only the
day's seconds lets ⟳ Recalculate rebuild it from runs; freezing seconds but
counting characters records a 100 WPM run and trips 🚩.

**⚠️ Two real bugs caught on the first run:** a run reset missing its log
watermark (caught by `open-unit-test.mjs`, written for something else), and a
proving minute crediting itself 100 ms.

**Not built:** the per-student exemption (134a). Every student is judged.

**ALL 107 HARNESSES PASS.**

## Round 133 (Plantin) — the downloads were deleting each other

**⚠️⚠️⚠️ Every round's packaging deleted the previous round's zip**, so the file
Jake needed was always the one just removed — and the anti-farming fix sat
undeployed for two rounds because of it. This round is cumulative since Round 128.

Harness part F reworded: there is no ground truth for any individual run, only
for the certain holds. ROADMAP 131a spec completed — unlock is performance, reset
daily.

**ALL 106 HARNESSES PASS.**

## Round 132 (Janson) — the flag, tested on real children

Jake sent two students he caught farming time. **⭐ Rule 10 satisfied at last** —
⏸ was written before the numbers existed, so this is out-of-sample.

Every sustained hold is caught (0–2 characters a minute), both students are found
from the roster row, and the genuine runs start near 17 — the 15 line sits in the
gap. One honest miss (17.4 a minute) is pinned so nobody lowers the bar onto slow
children to close it.

**⚠️⚠️ It also surfaced ROADMAP 132a:** a run's `chars` is net progress and a
day's is gross correct keystrokes. Lost World 09-23: day 322, runs 14. Not
changed — it touches daylog.js.

**⚠️ 131a rewritten.** Round 131 framed sub-15 WPM as a possible reading
difficulty; Jake corrected it — this is typing practice, and 15 WPM / 80% is the
course requirement. The spec is ruled except the unlock condition.

**ALL 106 HARNESSES PASS.**

## Round 131 (Garamond) — a held key earned ten minutes

Students discovered that holding Backspace earned Library time. **⚠️⚠️⚠️
`handleTyping()` stamped activity on its first line, for every key, before
looking at which one**, and a held key auto-repeats ~30 Hz. Once the hold rewound
to the start of the run every Backspace was a no-op — and still stamped.

⭐ School was always immune (`learn.js` stamps only on a real character press).
`countsAsActivity()` copies that rule into Library and also refuses `e.repeat`,
closing every hold-a-key variant. A held Backspace now auto-pauses after 5 s.

⚠️ **Rule 10:** reproduced, not recorded — no farmed session was available. The
harness replays the exploit through the real thresholds lifted from game.js
(600 s credited before, 0 after).

**⏸ history flag** (Jake's option 5) — under 15 characters per minute of credited
time, at student, day, session and run level. Distinct from 🚩, which means the
opposite. **Flags; never deducts** — Rule 11. Tuned against real slow children
from the 2026-09-22 traces so it cannot be lowered onto them.

**ALL 106 HARNESSES PASS.**

## Round 130 (Baskerville) — the name was never in the collection we asked

Jake: *"Students aren't loading."* ⚠️⚠️⚠️ **THEY LOADED PERFECTLY.** Thirty came
back, all labelled `Unknown`.

`readRosterUids()` reads the **`users`** collection and takes `u.displayName`,
which for students is empty — the authoritative name is written onto each
**typing_logs** document by `game.js` at save time. ⭐ Every other name on the
page is right because every other path reads a LOG; ⟳ is the only path that never
touches one, which is exactly what made it cheap. **The cheapness and the
blindness are the same property.**

⚠️⚠️ Resolving names by reading logs would have been the 1,593-read bill arriving
through a different door one round after it closed. Names are REMEMBERED instead,
from any report that already resolved them.

**⭐ And the fallback ladder is the real lesson.** `info.name || 'Unknown'` is a
reasonable line to write and it produced an unusable control — thirty identical
options, none selectable with intent. A placeholder is fine in a cell and fatal
in a list. Now name → email → `(no name) <uid8>`, matching the uid chip the
roster table already shows.

**ALL 105 HARNESSES PASS.**

## Round 129 (Caslon) — one student, three reads

Jake confirmed the Round 128 delete fix, then asked how to pull up a single kid.
He could not — ROADMAP 128a, the largest open item and a cost item.

**⚠️⚠️⚠️ THE POSITION OF THE FILTER IS THE ENTIRE FIX.** The sweep is one
`getDoc` per student-day; his meter showed **1,593 reads, 1,435 of them misses**,
to display three days. Filtering the rendered output would read all 1,593 and
discard 1,590 — the convenience without the saving. The narrowing runs before
`pairs` is built, so those reads are never issued. One student over three days is
now three reads.

**⭐ The picker does not pay for itself.** The list fills from the roster a report
already assembled; the ⟳ button loads it without running a report and does the
roster query only. Changing school or class clears it, and a student outside the
chosen scope is refused with a message rather than silently returning an empty
report that reads exactly like a child who did no typing.

Part E of `reports-identity-test.mjs` pins the ORDER, mutation-verified by moving
the filter below the `pairs` build.

**ALL 105 HARNESSES PASS.**

## Round 128 (Bembo) — one character broke a button, a message and a number

**⚠️⚠️⚠️ PER-RUN DELETE HAD NEVER WORKED ONCE.** `sprintIdentity()` joined on
U+0000; the identity travels through a `data-run-id` attribute; **the HTML parser
is required by spec to replace U+0000 with U+FFFD.** The lookup returned -1 on
every click since the button shipped.

⭐ Every symptom fell out of that one character — the "session may have changed"
notice (the -1 branch blaming a race that never happened), the day totals never
moving (the write sits below the return), and nothing in the console (a handled
branch). ⚠️ **A HANDLED BRANCH THAT GUESSES AT A CAUSE IS WORSE THAN AN UNHANDLED
ONE**: it named a stale session and spent two rounds of investigation.

**⚠️⚠️ The new harness caught a second bug on the way past.** `escapeHtml()`
escaped `&`, `<` and `>` but not quotes — correct in text position, catastrophic
in the attributes it is used in, including `data-name` carrying student names,
where a quote closes the attribute and the rest is reparsed.

**⚠️ Deleting a session now takes its runs with it.** `.session-entry` and
`.sprint-list` are siblings, so the old removal orphaned every run on screen.

**125a option C, on Jake's ruling:** hit relief is `max(flat, ramp × 0.40)`
instead of a flat 0.10 that returned 8% at pressure 1.2 and 3.5% at 2.8. The
`max` means early hits are unchanged. **125a is still open** — C makes the
collapse survivable, not gradual.

**ALL 105 HARNESSES PASS.**

## Round 127 (Didot) — ten children, and the gate that explains both complaints

Jake's students tested and left notes. **The traces say something neither Jake
nor I could have seen from his own play.**

**⚠️⚠️⚠️ TWO OF NINE ADAPTIVE RUNS NEVER GAINED CONFIDENCE ONCE.** One child
cleared 22 words across **435 seconds** with `pacedWPM` pinned at the 8 WPM floor
— a single distinct value in the entire trace, and `intervalMs` at 5,000 for
every sample of seven minutes. `MIN_SAMPLES` is 4, so at least nineteen finished
words were discarded, and nothing recorded that it had happened.

**⭐⭐ AND IT UNIFIES THE TWO COMPLAINTS.** `calibrator.confident` is one binary
that switches three things at once: the estimate, the 5,000 ms interval cap, and
`SEED_MAX_ON_SCREEN` — **the only crowd ceiling in the file.** So there are two
modes and no path between them. Jake flips in seconds, loses the ceiling, and
dies in ten (125a). The slow typist never flips, keeps the ceiling, and grinds.
"Easy easy easy HARD" and "kind of slow throughout" are the same gate seen from
either side.

**⚠️ THE SUSPECT IS `BURST_GAP_CAP_MS = 1500`** — a pause over 1.5 s inside a
word discards the whole sample. For a sixth-grader at 15-25 WPM that is an
ordinary hunt between letters. The rule's own comment says it protects "exactly
the child we must not under-serve."

**⚠️⚠️ IT WAS NOT CHANGED.** Keystroke timing is in no trace we hold, so that is
inference, not measurement, and Rule 10 says the constant does not move until a
harness fails on real data first. **Round 127 ships the instrument instead:**
`samples`, `rejGap`, `rejShort`, `rejNoKeys` in every trace, counted by reason at
the point of rejection, with `snapshot()` carrying them to telemetry.
Mutation-verified.

Two students also reported the lock jumping to a nearer word sharing a first
letter — `aimFor()` working as designed, and the experience still wrong. ROADMAP
127b, three options, Jake's ruling.

**ALL 104 HARNESSES PASS.**

## Round 126 (Fournier) — the room came before the copy

Jake asked for the taglines and whatever documentation would fit on the side
panels.

**⚠️⚠️⚠️ THE FIRST FINDING WAS THAT ROUND 125 HAD ALREADY OVERFLOWED THEM.**
`.gc-sub` is `max-width:34ch; text-align:center` inside a `.gc-panel` that is
`position:absolute; inset:0` with no overflow rule, and Round 125 wrote ~1,150
characters into it — thirty-five centred lines, with the Start button below them
in the same flex column. ⭐ **More words in a box that cannot hold them is not
more documentation.** `.gc-help` is now 52ch, left aligned, and scroll-capped at
38vh so no hint can bury Start.

**⭐ Keys moved out of the prose into a grid.** New optional `controls` array,
rendered as a two-column key/meaning table. A key buried mid-paragraph is a key a
sixth-grader skims past — which is how Shatter's scatter went unused long enough
to be reported broken before we found that it really was.

**All four taglines rewritten.** They are the only words on the arcade floor, and
the old four set a mood rather than answering "which one do I want". Shards now
names its radar, the one thing that distinguishes it from Shatter.

**⚠️⚠️ The help audit broke three ways and every failure was a false alarm** —
a slice that stopped at the prose, a ternary split that interleaved `hint` with
`controls` (reporting a ping on the wrong board, confidently, in both
directions), comments being scanned as copy, and a case-sensitive `/Backspace/`
against uppercase key labels. Fixed and extended; mutation-verified two ways.

**⚠️ ROADMAP 125a is still open.** No pacing code changed in 125 or 126.

**ALL 104 HARNESSES PASS.**

## Round 125 (Bodoni) — a hint that promised the wrong board, and the measurement behind "easy easy easy HARD"

**Round 124 landed and worked.** Jake, 2026-09-15: *"Shatter's scatter actually
worked!"*, *"Shard's ping worked!"* Both controls ran for the first time since
they shipped.

**⚠️⚠️⚠️ AND THE HINT WAS STILL LYING ABOUT ONE OF THEM.** Shatter's radial hint
told a child *"Press Enter to ping."* `game-shatter.js`'s Enter handler reads
`if (!drift) { tryScatter(true); return; }` — it returns BEFORE the ping. **Ping
is drift-only; on Shatter proper, Enter scatters.** ⭐ The comment directly above
that hint certifies that every key it names is a key the view handles — TRUE, and
insufficient. `abandon-lock-test.mjs` D1/D2 check the KEY SET; naming the right
key is not describing the right effect. **D4 now pins the effect,**
mutation-verified against the old sentence.

All three hints also expanded on a student's account (*"more description of all
of them would have been helpful"*) to say what ENDS a run, not only what the keys
do — Deadline's never mentioned the six domes or that a detonation clears the
entire sky.

### ⚠️⚠️⚠️ AND THE MEASUREMENT THAT MATTERS: THE SPAWNER HAS NO CEILING

Jake: *"All three games were easy easy easy HARD."* Three traces agree:

| game | run | first shield | riskless | all shields gone in |
|---|---|---|---|---|
| Deadline | 98 s | 63 s | 64% | 35.1 s |
| Shatter | 191 s | 180 s | **94%** | **10.7 s** |
| Shards | 264 s | 249 s | **94%** | 14.5 s |

⭐⭐ `spawnDue()` spawns SOONER when the board is empty and at the SAME RATE when
the board is drowning. The only crowd ceiling, `SEED_MAX_ON_SCREEN`, is gated on
`!calibrator.confident` — **so the one brake switches off permanently the moment
the calibrator succeeds.** No restoring force, so a deficit accumulates
invisibly and discharges all at once. ⚠️ And `HIT_PRESSURE_RELIEF` is 0.10
against a death pressure of **2.799**: a lost shield returns 3.5%.

**Not fixed — see ROADMAP 125a.** Option 1 reverses a Round 122 decision, option
2 invents a curve nobody has seen. Rule 3.

**ALL 104 HARNESSES PASS.**

## Round 124 (Sholes) — three controls that had never once worked, and the two audits that could not see them

Jake played the arcade and reported three things. All three were defects, and
**two of them were controls that had never functioned since the day they
shipped** — not mistuned, not too strict, simply dead.

**⚠️⚠️⚠️ Shatter's scatter had no function behind it.** Round 122 shipped two
calls to `tryScatter()` and never wrote the body, so Space and Enter both threw a
`ReferenceError`. Jake: *"neither the space nor the enter key pushed the words
back. Ever. Didn't matter if I was between words or in the middle of them."* ⭐
That last clause is the diagnostic — `canWarp()`'s half-typed and reflex guards
would have produced a control that worked *sometimes*, so a control that works
*never*, across every condition those guards distinguish, is upstream of them.
⚠️ Round 122 had spent its effort loosening those guards for a function nobody
could call.

**⚠️⚠️⚠️ The Shards ping had never drawn a word.** `platedText(ctx, o)` takes an
options object; the ping label called it with five positional arguments, so `o`
was a string, `o.text` and `o.x` were `undefined`, the plate's corner computed to
`NaN` and `roundRect()` painted nothing. ⭐ It shipped in Round 121, was tuned in
122, had its reach rewritten earlier in *this* round, and the one thing it exists
to do had never happened once.

**And the ping stopped at the ring.** One literal, `1.05`, was spent twice — as a
sweep DISTANCE in field units and as a draw RADIUS through `toPixelRadius()`,
which maps magnitude 1 to `ringR` on the drift board. The picture and the
mechanic agreed with each other and both were wrong. Shards wraps on a square at
`WRAP_EDGE = 1.35`, so a pane can sit as far out as the CORNER (≈1.91) — every
pane between 1.05 and 1.91 is exactly the off-canvas one the control exists for,
and the wave swept past none of them. `PING_REACH = WRAP_EDGE * √2`, imported
rather than copied.

**⚠️ A label the student is typing no longer expires.** The old note claimed a
label that dies mid-word *"costs the student nothing they had"*. It costs them
the word: they are locked into a pane they cannot see and the only key that frees
them is Backspace, which reads as giving up.

### Deadline: the ramp started at the ceiling, and both fixes had to be RATIOS

Telemetry: `pacedWPM` ran **8 → 32.8 in ten seconds**, interval **4,500 ms →
1,061**. Two defects. The calibrator measures a *sustained* rate and
`spawnIntervalMs()` spent it as a target, then multiplied by pressure — so the
moment the estimate was believed the game demanded 100% of what the child had
just proved they could hold. `COMFORT_FRACTION = 0.85` gives the ramp somewhere
to go. `RAMP_DOUBLE_CHARS = 90` is the speed limit: the estimate is the
destination, and paced WPM may double every 90 cleared characters.

**⭐⭐ BOTH ARE RATIOS, AND THAT IS A RULE ABOUT THIS PROJECT, NOT A DETAIL.**
Jake: *"I'm going to be the tester, and I type at 90wpm… if the exponential
growth gets me, the same relative growth will theoretically hit a slower typist
just as hard."* ⚠️ A 90 WPM adult is a sound proxy for a sixth grader ONLY for
the parts of the curve that are ratios. The first draft of both constants was
additive and failed that test — 5% headroom for a 12 WPM student against 14% for
a 90 WPM one, and a ramp that was over in thirteen cleared words against
fifty-seven. Verified scale-invariant: at 45 characters cleared every skill level
sits at exactly 1.41× the floor; at 90, exactly 2.00×.

**⚠️⚠️ AND A CLAIM MADE MID-ROUND WAS WITHDRAWN BY A HARNESS.** The speed ramp
first read `_extraChars`, shared with the pressure ramp on a Rule 9 argument —
one number for "how much work has this student done". They are not one question.
`_extraChars` is handed back on every hit, so every hit made the game SLOWER,
which bought the student more time to be hit in. `adaptive-arcade-test.mjs` H5a
measured it: paced WPM 11.1 → 8.0, interval 7,872 ms → 10,500, four of six
shields gone after 200 idle seconds and the run still running. ⭐ A run that
cannot end is a stuck session, in an app that counts minutes. `_rampChars` is
monotone; the relief reaches pressure only, exactly as every round before this.

### ⚠️⚠️⚠️ TWO AUDITS, BOTH CLEAN, BOTH BLIND

**`undefined-calls-test.mjs` contained no arcade module at all.** Not
`game-shatter.js`, not `game-shell.js`, not `game-deadline.js` — 27 root modules
had never been audited, against the list's own Round 114 rule sitting four lines
above the omission: *"ANY NEW .js OR ANY NEW PAGE, SAME COMMIT."* The arcade was
built after that rule and never joined. Widened to the whole root (59 files), it
caught `tryScatter` immediately — and also `spawnSpot()` in `escape-board.js`,
reading `MIN_SPAWN_DISTANCE`, a constant that file had removed on purpose.
Nothing called it, which is why it survived, and why it was DELETED rather than
repaired: a method that looks like the answer to "where do creatures spawn",
sitting in the file that owns that question, is a landmine, and the edge rule it
contradicts is the one that closed the camping hole.

**⭐⭐ AND IT STILL COULD NOT SEE THE PING BUG.** Every identifier in
`platedText(ctx, rock.text, x, y, {...})` resolves. The defect is the SHAPE of
the argument list, which is a different question from whether the names exist.
**`call-shape-test.mjs`** is the mirror harness: 173 cross-module call sites
checked against their declarations. Too many arguments is a failure — JavaScript
discards them in silence, which is precisely how the label drew nothing for three
rounds. ⚠️ Too few is a NOTE, because this codebase spells optional trailing
parameters with an `== null` test rather than a default, and the first draft went
red on four innocent call sites — a red test defending nothing is the shape §22C
already warned about.

**One test budget was raised and it is written down.** `adaptive-arcade-test.mjs`
H5a, 4000 → 6000 frames. That line defends TERMINATION, never a duration, and the
gentler ramp moved an idle run from under 200 s to **202.6 s**, measured — it
failed by 2.6 seconds. ⚠️ It is flagged because the same line caught a real bug
earlier in the same round, and widening a budget to make a change pass is how a
harness stops defending anything.

**ALL 104 HARNESSES PASS.**

## Round 123 (Maskelyne) — the volley after a lost shield, and an instrument that was off

Three Deadline runs ended at **1:01, 1:01 and 1:06**. ⭐ A run that ends at the
same second three times is a mechanism, not a difficulty curve.

**⚠️⚠️ Round 122's breath paid for the wall.** The refill floor spawns at once when
the sky holds fewer than the target count, and `game-deadline.js` loops on it up
to four times a frame — harmless until the shield detonation started emptying the
sky in one go. Every lost shield was then answered by the whole target count
arriving together, on identical lifetimes, to land together. `MIN_SPAWN_GAP_MS`
(capped by the interval, so nothing gets quieter as it gets harder) is the fix.

**⚠️⚠️ Telemetry is sticky for the tab.** The flag lived on the URL alone, so a
reload switched recording off in silence — Jake played three runs and lost all
three traces. `sessionStorage`, never `localStorage`; `?telemetry=0` switches it
back off. The button now reads `● REC (312 rows)` while recording, because the one
thing a silent recorder looks exactly like is a working one.

**No two words in Deadline's sky start with the same letter.** The game's
instruction is *type the one closest to the ground*, and two words sharing a first
letter make that unfollowable. When every letter is taken the duplicate is the
lowest word's — it is the next to leave.

**The School menu is positioned `fixed`,** so no host page's header can clip it or
stack above it.

**ALL 103 HARNESSES PASS.**

## Round 122 (Maskelyne) — a lifetime is a deadline on one board and a speed on the other

**⚠️⚠️ The seed cap no longer touches lifetimes.** Round 121 capped both the seed
interval and the seed lifetime; on the drift board a pane's speed *is*
`CROSSING * SPEED_GAIN / lifetime`, so Shards opened eight times too fast. Jake:
*"Shard started at speed… that would obliterate a kid."* The opening is now fixed
by frequency (`SEED_MAX_INTERVAL_MS`) and a new crowd ceiling
(`SEED_MAX_ON_SCREEN`) — neither of which makes anything move faster.

**⚠️⚠️ The hit box, wrong in both directions in two rounds.** The view maps field 0
to the prism's hull, not the centre, while a pane is drawn at `paneRadius * ringR`
with no offset — the two numbers in the collision test were never in the same
units. `setViewScale()` supplies the missing factor (it depends on the canvas, so
only the view can know it) and `PANE_HIT_FRACTION` goes 0.78 → 1, because that
discount had quietly become the only thing hiding the error.

**Enter scatters on the radial board and pings on the drift one**, and a refused
scatter now says so. It fired exactly when the rules allowed; the rules were
invisible, which is what *"works intermittently"* means from the outside.

**All three games count down in the readout** — Escape Key's `onCountdown` closes
ROADMAP 116b, open since Round 116.

### The mode pill collapses (`site-nav.js` v1.1.0)

`{ compact: true }` shows the current tab's initial in a circle and opens the full
pill on hover, focus or tap. The lesson pages mount it that way, and **`game.html`
gets the pill for the first time** — Jake: *"they should match in terms of
available information and navigation."* ⭐ Matched by addition rather than by
deleting it from the lesson pages, because a page that does not know Arcade exists
is a page a child cannot leave.

⚠️ The first draft quoted a CSS selector in backticks inside the stylesheet's
template literal, which ends the string and kills the page on load. `node --check`
passes that; `module-parse-test.mjs` does not.

**ALL 103 HARNESSES PASS.**

## Round 121 (Maskelyne) — the ping, the scatter, and 110 seconds that were not the game

A second played round of all three cabinets, against the Round 120 build.
⭐ **Round 120 landed:** Deadline reached pressure 1.23 in 40 seconds where it had
reached 2.16 in 47, and the calibrator read Jake at 56–64 WPM where it had read 28.

### ⚠️⚠️ The Shards trace opens with 110 seconds of nothing, and it is not pacing

`onScreen` is 0 until t=110.9 with every director column frozen at its startup
value. The recorder starts at MOUNT; the countdown had not run. ⭐ Roughly a
hundred of those seconds are a human on the pre-game setup screen — which is the
measurement behind moving the words/lessons picker to the arcade landing page.

### What changed

* **`shatter-board.js` v1.8.0** — the approach band is a fixed **900ms**
  (`APPROACH_MS`) instead of 14% of the lifetime, which was 23 seconds early in a
  run. ⚠️ The two phases still sum to `lifetimeMs`. And the warp becomes
  **scatter**: every pane out to `ENTRY_R`, the ring the view draws.
  ⚠️ No damage ping — `clearedChars` is a count of typing.
* **`game-shell.js` v1.12.0** — `SEED_MAX_INTERVAL_MS`, binding **only while the
  calibrator is not confident**. An adaptive run opened at a 40.8-second interval
  and a 163-second lifetime because 8 WPM × `costFactor: 3` says so.
* **`shatter-shards.js` v1.5.0** — `PRISM_R` 0.10 → **0**. The view maps field 0
  to the prism's drawn radius, so the ship's pixels were already free and the
  constant counted them twice. Jake: *"Waaaay too big."*
* **`game-deadline.js` v1.17.0** — a lost shield detonates and clears the sky.
  Credits nothing.
* **`game-shatter.js` v1.13.0** — **Enter pings**: a wave writes each pane's word
  at the ring point nearest it for 2.6 seconds, and gives nothing to a pane
  already inside the ring. Panel labels name both keys. The run clock starts at
  the end of the countdown, here and in Deadline and Escape Key.
* **`game-draw.js` v1.18.0** — the panel's two text lines are controls now.

### The picker moves to the floor (`arcade.html` v3.23.0)

WORDS and LEVEL are now session choices on the arcade landing page, above the
cabinets. ⭐ **The selects are MOVED, not rebuilt** — same ids, same options, so
`chosenScope()`, `chosenLevelIdx()` and `freePlayConfig()` never learn anything
happened, and there is still exactly one record of the choice.

With nothing left to ask, **a free-play cabinet mounts the game directly**;
`game-chrome.js`'s Ready panel is still the confirmation it always was. Deadline
on a lesson still opens the picker, because which run it is measured against is a
question only that game asks.

The free-play **SPEED menu is deleted**. Round 118 already ruled that asking a
child their WPM asks the wrong question — *"When I choose 100 (what I type),
deadline is impossible, even for me"* — and this control survived in a different
panel for three rounds. `?lab=1`'s gate override is untouched.

**ALL 103 HARNESSES PASS.**

## Round 120 (Maskelyne) — three games, three deaths, one pressure

Jake played one round of each arcade game and sent the telemetry. The last row of
all three files says the same thing:

| game | ended at pressure | after |
|---|---|---|
| deadline | 2.16 | **47 s** |
| shatter | 2.24 | **221 s** |
| shards | 2.24 | **259 s** |

⭐⭐ **THE GAMES ARE NOT DIFFERENTLY HARD — THEY ARRIVE AT THE SAME DIFFICULTY AT
FIVE TIMES THE RATE.** `RAMP_PER_TARGET` priced difficulty per box, and Deadline's
boxes hold three characters where Shatter's hold ten. Jake's complaint was
*"Deadline was playable, but it amped up fairly quickly"*; the cause was not in
`game-deadline.js`.

### The ramp is priced per character

**`game-shell.js` v1.11.0** — `RAMP_PER_CHAR = 0.0022`, which is Jake's
three-minute ruling as a single constant: a player holding 36 game WPM crosses
pressure 2.2 at 182 seconds. ⭐ It **deletes** the `opts.ramp` special case's
reason to exist rather than adding another: a ten-character word that breaks into
ten and ten again is thirty characters of typing, which is what `costFactor: 3`
already said it would cost.

### A hit buys a breath

Jake's Deadline run lost **six shields in 2.86 seconds** — once the spawn interval
falls under the time to clear one target, everything on screen expires as a block.
`HIT_GRACE_MS = 1200`: further hits are absorbed, nothing spawns, and the ramp
hands back `HIT_PRESSURE_RELIEF`. ⚠️⚠️ **Arcade only** — a graded mission still
charges every leak. `hit()` now returns whether a shield was spent, and
**`game-deadline.js` v1.16.0** asks *before* it damages the city, because there
the shield count is the skyline.

### The speed sensor was measuring the queue

**`typing-calibrator.js` v1.2.0.** Acquisition ran from a pane's spawn, so a pane
that appeared while the student was mid-word charged them for every letter of the
word they were actually typing. Jake's Shards trace reads **47 WPM at one pane on
screen and 24 at six**, same minute, same player. ⚠️⚠️ The sign is the serious
part: a busier board made him look slower, so the director spawned *slower*.
Also: the median runs over the last twelve samples instead of the whole run, the
believability clamp goes 90 → 120, and `provisionalWPM()` abandons the 8 WPM seed
from the **first** clean sample — his Shards run held that seed for fifty seconds,
which at `costFactor: 3` is a 40.8-second first spawn interval.

### Shatter's glass

**`game-shatter.js` v1.12.0**, and both fixes are in the view. Panes were born at
field magnitude 1, which mapped to `ringR` — a circle this file also draws.
`entryRadius()` runs the outer band of the field to the canvas edge instead, so
panes cross in from off-screen; the danger ring is unchanged, at Jake's request.
`SPLIT_FLY_MS` walks each piece out of the point its parent broke at, because the
board placed them correctly and *instantly*, and nothing that arrives instantly
reads as something that came apart. ⚠️ Both are skipped on Shards, which means
something different by a magnitude and already kicks its pieces.
⚠️⚠️ **`shatter-board.js` is untouched** — pacing, arrival times, the lock rule and
the hit test are byte for byte what they were.

### Harnesses

`tests/game-shell-test.mjs` **v1.1.0** (Parts R120-A and R120-B) and
`tests/typing-calibrator-test.mjs` **v1.1.0** (Part T), both written red against
the shipped code first and mutation-verified after. ⚠️ **Nothing in the suite had
ever asked how long a ramp takes in seconds** — every existing assertion asked
whether pressure climbs, which was true in all three games.

**ALL 103 HARNESSES PASS.**

## Round 119 (Hammond) — the engine is wired, and the one line was a trap

Round 118's handoff: *"`adaptive: true` must go into `arcadeConfig()` and nowhere
near a lesson path. It's one line."*

### ⚠️⚠️⚠️ IT IS ONE LINE, AND ON ITS OWN IT WOULD HAVE BROKEN TWO GAMES

⭐⭐ **`arcadeConfig()` IS NOT SHATTER'S CONFIG.** `isFreePlay()` in `arcade.html`
routes **three** games through it — Shatter/Shards, Escape Key, **and Deadline at
full scope**. Only Shatter was being wired, so for the other two `confident` can
never become true and `calibratedWPM` falls to the pre-comfort seed
`min(targetWPM, floorWPM)`. Measured against a real `arcadeConfig()` on a 20 WPM
arcade gate rather than reasoned about:

| | spawn interval | lifetime of `reading` |
|---|---|---|
| today | 2400 ms | 16.8 s |
| `adaptive: true`, unfed | 6000 ms | 42.0 s |

**8 WPM for the whole session, for ever**, on two of the three arcade games.
⚠️⚠️ **AND IT WOULD HAVE SHIPPED GREEN** — nothing in this repo mounts Deadline or
Escape Key against an adaptive config.

⭐ **THE SEED IS THE FLOOR *BECAUSE A MEASUREMENT IS COMING*.** Where none is
coming it is not gentleness, it is a dead game.

**`game-shell.js` v1.10.0** — the director no longer manufactures a calibrator;
`adaptive` requires the host's request **and** an object the view supplied.
⚠️⚠️ **"NO SAMPLES YET" CANNOT BE THE SIGNAL** — that is exactly what a child who
froze looks like, and Jake ruled that child gets the floor. The only honest
distinction is structural: whoever owns the object is the one feeding it.

### ✅ ROADMAP 118a — `game-shatter.js` v1.8.0 FEEDS IT

`spawned()` at the director's spawn site, `keyed()` on every correct key,
`finished()` on a clear, `dropped()` in `takeHit()`.

* ⚠️⚠️ **`now`, NEVER `bNow`.** The board clock runs at 22% during the shatter
  slowdown, and the `spawned()` call sits one line below a `board.spawn(..., bNow)`
  that correctly takes it. Feeding the board clock would report a child up to
  **4.5× faster than they are**.
* ⚠️ **`board.locked` AFTER `tryKey()`.** The re-lock moves the lock — `unusually`
  breaks into `un | usual | ly` and a student who meant `usual` has their
  keystrokes transferred — so reading the pre-key lock credits the burst to a
  pane they abandoned.
* ⚠️ **A fresh calibrator with every fresh director.** Baked into `baseCfg` it
  would be shared across `restart()`, and the second game would open already
  `confident` on the previous run's median — or the previous child's.
* ⭐ **PIECES ARE NOT SAMPLES**, and it is a ruling. A piece is born where the
  student is already looking, so folding them in drags acquisition down → raises
  `onScreenTarget` → puts **more** panes in front of the hunting child. Enforced
  at one site: a piece is never `spawned()`, so the rest are no-ops.

### `tests/adaptive-arcade-test.mjs` v1.1.0 — 45 assertions, nine mutations

Mounts the **real** view and drives the **real** key handler (Rule 10). ⚠️ Its own
rAF fake had to become a **queue**: `game-chrome.js`'s countdown runs a second
loop, and a one-slot fake let the two clobber each other so no countdown ever
finished and no pane ever spawned — red against correct code.

Mutation-verified nine ways: restoring Round 118's flag (5 red), dropping
`spawned()` (4), dropping `keyed()` (5), registering pieces (3), feeding `bNow`
(3), putting `adaptive: true` on `missionConfigFromRun()` (4), restoring
Deadline's old `restart()` (2, including `6 → 3`), unwiring Deadline's `keyed()`
(2), and "finishing" Escape Key by wiring it (1).

### ✅ TWO STALE RECORDS CLEARED

* **`dead-handler-test.mjs` was still at the repo root.** Round 118 recorded both
  root duplicates as deleted, on Jake's word; only `run-all-tests.mjs` went.
  Deleted. ⚠️ `docs-vs-repo-test.mjs` walks `.md` files only, so a document lying
  about a `.mjs` is outside its reach.
* ⚠️ **`run-all-tests.mjs` carried v1.29.0 twice** (Rounds 116 and 117). Recorded
  in its own header rather than silently renumbered.

### ✅ ALL THREE ADAPTIVE CABINETS — `game-deadline.js` v1.13.0

Jake: *"So shatter, shard, and deadline all gauge speed and adapt accordingly?"*
⭐ **THE ANSWER WAS NO.** Shatter and Shards are one view, so wiring
`game-shatter.js` covered two cabinets and read like three; Deadline has its own
and was still pacing every arcade run from the lesson gate.

Same four calls. ⚠️ Targets now carry an `id` — they never needed one, and the
calibrator's question is *how long did THIS word take to find*, which an
anonymous object cannot answer. ⚠️ **The measurements are taken on a graded run
too and deliberately ignored**: game-shell.js decides whether anything reads
them, and a view that branched on `adaptive` would be a second reader of the flag.

### ⚠️⚠️ AND A LIVE DEFECT FELL OUT OF IT: PLAY AGAIN HALVED THE CITY

The mount built its director with `shields: shieldCount * 2` — a dome absorbs a
hit and the landmark under it takes the next, so a 3-shield difficulty is staged
on screen as six. ⚠️ `restart()` built `new GameDirector(cfg)` and did not repeat
it. ⭐⭐ **Every replay ended at three hits with three landmarks still standing**
— the *"the dome doesn't do anything"* complaint the doubling was written to
answer, resurrected on the second game of every session and on no other.
Measured: `shieldsMax` 6, then 3.

⚠️ It is the failure `restart()`'s own header warns about with the sign reversed:
not a stale value carried forward but an override dropped, both from a second
place that has to know how the first was built. Fixed with `newDirector()` — the
same factory the calibrator needed, **which is why a wiring round found a balance
bug**.

### ✅ ESCAPE KEY — JAKE'S RULING

*"Seems like Escape Key is what it is."* **`game-escape.js` v2.4.0 — no code
changed; the ruling is the change**, written into that file's header and not only
into a document, because a view whose non-wiring looks like unfinished work
invites the next round to finish it. ⭐ Safe by guard, not by luck: `arcadeConfig()`
asks and the v1.10.0 guard declines, where before it would have pinned the game
at 8 WPM.

### ⚠️ THE HARNESS FAILED HARD ONCE, AND THAT WAS ITS OWN DEFECT

Mutation 7 made Part H **throw** rather than go red — a replay with no calibrator
dereferenced null. ⚠️⚠️ A stack trace is not a finding: a harness that dies on the
defect it is hunting reports nothing about the other assertions in the part.
Null-safe now; M7 prints `6 → 3`.

### ⚠️⚠️⚠️ ESCAPE DID TWO JOBS AT ONCE — BACKSPACE NOW LETS GO OF THE WORD

A student reported it; Jake hit it the same day. ⭐⭐ **MY FIRST DIAGNOSIS WAS
WRONG AND THE MUTATION TEST CORRECTED IT.** I recorded that `game-chrome.js`
v1.8.0 had made Escape *unreachable* via `stopPropagation()`. ⚠️⚠️
**`stopPropagation()` stops other TARGETS, not other LISTENERS on the same one** —
that is `stopImmediatePropagation()` — and both handlers sit on `window`. **So
Escape released the lock AND paused the game in one keystroke.**

⭐ Alive and unusable is worse than dead. ⚠️⚠️ And in Deadline it was a trap: every
key goes to `locked`, the auto-lock skips any target with `typed > 0`, so a
student who locked the wrong word was **stuck in it until it landed**.

✅ **Backspace / Delete in all three views** (`game-shatter.js` v1.9.0,
`game-deadline.js` v1.14.0, `game-escape.js` v2.5.0, `shatter-board.js` v1.7.0's
`release()`). One key, one job. ⚠️ It wipes `typed` as well as the lock — Jake
typed the `ate` in `affectionate` ten times against invisible progress. ✅ Four
on-screen hints fixed; Part D asserts no hint names a key its view does not
handle. `tests/abandon-lock-test.mjs` v1.0.0, 23 assertions.

⚠️ `game-chrome.js` still claims an arbitration it does not perform — harmless
while no view binds Escape, and ROADMAP 119f says so.

### ✅ PACING TELEMETRY — `arcade-telemetry.js` v1.0.0, behind `?telemetry=1`

Nobody can count panes while playing, and video could not see the director's
model at all. ⭐ The game already knows exactly. Polls the views' existing
`debug()` at 4 Hz — never in the frame loop, because a recorder that cost frame
time would make the game stutter and a stuttering game spawns differently.
⚠️ Adds no counters (Rule 9), records no words and no identity, downloads a CSV
with no endpoint, and dies with the tab.

⭐ **The Rule 11 guard caught it and was narrowed rather than deleted**: "nobody
may read `debug()`" was never the rule — "the number never reaches a screen" is.
G1 names one permitted caller; G2 now asserts nothing assigns `calibration` or
`pacedWPM` into the DOM.

### ⚠️ MEASURED: SHARDS HAS NO EXPIRY CHANNEL

Board only, no director, no simulated typist — 12 panes, 20s lifetime, nobody
typing. Shatter: all gone at 20s. Shards: 9 left at 20s, 5 at 60s, 1 still
circling at 120s. `queueDepthFor()` prices arrivals against departures and
assumes the lifetime is honoured; in Shards it is not. ROADMAP 119g — **needs
Jake's ruling on what wrapping is for before any fix.**

### ⭐⭐ REAL TELEMETRY, AND IT PAID FOR ITSELF IN ONE RUN

Two Shards traces at 4 Hz.

1. ⚠️⚠️⚠️ **`pacedWPM` SAYS 90. JAKE TYPES ABOUT 36.** The estimate rails against
   `MAX_BELIEVABLE_WPM` the instant comfort strikes and stays there. Burst WPM is
   not sustained WPM, and the director spends it as if it were. ROADMAP 119h —
   **do this before anything else in the pacing.**
2. ⚠️ **"nothing nothing a million" is a 16.4x step**, at t=68.8s after 4 words:
   interval 41-57s -> 2.5s, lifetime 161-228s -> 10s. Jake's "20 seconds from tip
   to readable" is confirmed and understated.
3. ⚠️ **The board does not drain and the gap widens**: +21/min, +21, +43, +56 while
   the clear rate held at 12-22/min. Ended 82 on screen (25 parents, 56 pieces).
4. ✅ **FIXED — pausing cost two of three lives.** `bNow` advanced outside the
   `!paused` guard while `board.advance()` ran inside it, so a 254s pause handed
   the first resumed frame a 254,000ms dt. `game-shatter.js` v1.11.0.

⚠️ The instrument had a gap too: `costFactor` was missing from the traces.
`arcade-telemetry.js` v1.1.0 records it.

### ✅✅ THE PACING WAS A BURST RATE. NOW IT IS A SUSTAINED ONE.

⚠️⚠️⚠️ **CORRECTED AFTER JAKE READ IT:** I called the 90 a broken measurement.
**He is a 90 WPM typist and it was correct.** ⭐⭐ The defect was the director
asking the wrong question — "how fast are these fingers" is not "how fast can
words be thrown at this person", and only the second prices a spawn interval.
The game's own netWPM already said 36 for that run.
⭐ The cost of a word is find it **and** type it. `typing-calibrator.js` v1.1.0,
one line, nothing new recorded. A 90-burst / 1.4s-hunt typist now reads 38.2 WPM.

Deadline @90 was a **364ms** spawn interval and a **1.3s** word lifetime — 47 words
on screen by t=30s, dead in 31 seconds. At 38 WPM: 1263ms and 5.1s.

⚠️ Two Round-118 assertions were rewritten; one of them is why the defect survived.

### ⚠️ NOT DONE, ON PURPOSE

**No constant was touched.** `MIN_SAMPLES = 4` and the 600/1200ms thresholds are
exactly where Round 118 left them — reasoned, not measured, and the instruction
was to wire first. The three-button play-again card is ROADMAP 119a; Escape Key's
wirability is ROADMAP 119b and needs a ruling, not a round.

**104 harnesses pass** after `npm install`.

**Upload set:** `game-shell.js`, `game-shatter.js`, `game-deadline.js`,
`game-escape.js`, `shatter-board.js`, `arcade-telemetry.js`, `arcade.html`,
`tests/adaptive-arcade-test.mjs`,
`tests/abandon-lock-test.mjs`, `tests/run-all-tests.mjs`, `HANDOFF.md`,
`ROADMAP.md`, `CHANGELOG.md`.
**Delete:** `dead-handler-test.mjs` (repo root only — keep `tests/`). ✅ Jake
confirmed done.

## Round 118 (Underwood) — measure the child, and stop the glass flying at them

Jake: *"What engine could we build that would gauge where students are and then
adjust the game appropriately?"* — and *"the shards need to break **away** from
the player."*

### ✅ A LIVE DEFECT: SHARDS BROKE INTO THE STUDENT

`_placePiece()` fanned pieces around `atan2(rock.vy, rock.vx)`. ⭐⭐ **THE PARENT
WAS HEADING AT YOU — THAT IS WHY YOU TYPED IT** — so every piece was aimed at the
prism and `PIECE_SPEED_GAIN` made it 1.5× faster. Clearing a word threw fast
glass in your face. ⚠️ It also contradicted `SPLIT_MIN_R`, which already pushed
pieces outward in POSITION. Now built on the outward radial, keeping
`PIECE_DRIFT_SHARE = 0.35` of the parent's velocity so a break still reads as a
break. Slow-typist survival **108s → 123s**. Pinned as `dot(v, r̂) > 0`;
mutation-verified.

### ✅ ROADMAP 118a — `typing-calibrator.js` v1.0.0, `game-shell.js` v1.9.0

⭐⭐ **GAME WPM AND PROSE WPM ARE DIFFERENT QUANTITIES WEARING THE SAME NAME.**
`peekNext()` already held the proof: 100 WPM measures **44** in-game, 30 measures
**22**. The picker demanded the typed-in number — **2.3× what is available** —
which is why Deadline at 100 was impossible even for Jake. Same defect class as
116g.

Measures **burst speed** (how fast) and **acquisition** (how many) separately,
because more panes make a fast reader faster and a hunting child slower — the
per-student answer to the `MIN_ON_SCREEN = 3` experiment that collapsed the
corpus sweep to 53.2% as a global.

* ⚠️ **Nothing stored** — derived fresh each run. Rule 10 by construction.
* ⚠️⚠️ **Never displayed. Rule 11.** It is not `netWPM()`; two numbers called WPM
  that disagree is a bill this project has paid twice.
* Median, 4s sample cap, gapped bursts discarded, comfort starts the ramp and is
  never un-struck, `FLOOR_WPM = 8` for a child who froze.
* Easy/medium/hard scales **time** (1.2/1.0/0.8), not demand — demand would
  compound to ±44% behind ±20% labels.
* ⚠️⚠️ **INERT: `adaptive` is never set true by any view.** Wiring is next round.

⚠️⚠️ **THE HARNESS CAUGHT ITS OWN AUTHOR:** n characters counted across n−1
inter-key gaps, overstating every child by 14% on eight-letter words and **25% on
five-letter ones — worst for the youngest students.**

**ALL 101 HARNESSES PASS.**


## Round 117 (Bennett) — a red suite the documents called green, and a control that lied

Instance name: **Bennett** — the Bennett, 1910, one of the smallest portables
ever built. ⚠️ Checked against CHANGELOG, HANDOFF, ROADMAP, README and
`tests/README.md`, **and then against the whole repo, which is what saved it**:
the obvious pick was *Corona* and **it is already taken**. `Sholes` is Round 14,
in `docs/DESIGN-TELEMETRY.md` — a file the five-document check does not read.
⭐ **GREP THE REPO, NOT JUST THE DOCS.** Round 113 recorded this exact trap with
*Yost* and the check is still not wide enough by default.

Jake: *"But the fixes going first. 116h will require some conversation."*

---

### ⚠️⚠️⚠️ THE SUITE I WAS HANDED WAS NOT GREEN, AND HANDOFF SAID IT WAS

HANDOFF's START HERE claimed **99 harnesses pass**. After `npm install`, three
failed. ⭐ **TWO WERE REAL, AND ONE HAD BEEN RED FOR A WHOLE ROUND ON THE MOST
IMPORTANT ARITHMETIC IN SHATTER.**

* **`tests/shatter-board-test.mjs` 1.1.0 → 1.2.0 — PART B, SEVEN ASSERTIONS RED.**
  Round 116 correctly moved `SHATTER_COST_FACTOR` **2 → 3** (a word breaks
  twice now) and raised `MAX_SPLIT_DEPTH` to 2. This file went on asserting
  `SHATTER_COST_FACTOR === 2`, `lifetimeMs * 2`, `intervalMs * 2`,
  `quotaChars === raw * 2`, a 30 WPM figure that is now 45, and that a first-rung
  piece is terminal — which it no longer is, by design.
  * ⚠️⚠️ **AND `CHANGELOG.md` ASSERTED THE OPPOSITE.** Round 116's own entry says
    these checks *"read `SHATTER_COST_FACTOR` now, so the next person to change
    it is told what"*. **They did not.** The line hardcoded the literal `2`. The
    one harness whose job is to guard the number that prices every Shatter gate
    was broken, and the document said it was the thing protecting us.
  * ⭐ **THE REPAIR FOUND A THIRD DEFECT, AND IT IS THE INTERESTING ONE.** The old
    check demanded the total cost to fully clear a target **equal** 3N. It is a
    **CEILING**, not an equality — only a piece of 4+ characters breaks again, so
    the third rung is paid on some words and not others: `unusually` costs
    9 + 9 + 5 = **23 against a 27 ceiling**. `shatter-board.js`'s own header says
    *"so 3N is the ceiling"*; the harness demanded something stronger and false,
    and would have gone red on any correct future change to the split ladder.
    ⚠️ **THE DIRECTION OF THE ERROR IS THE POINT, NOT THE PEDANTRY:** the only
    safe property is that the shell is never told LESS work than the student must
    do. Over-pricing buys a child time; under-pricing hands them a quota that was
    never reachable, which is the defect Part B exists to prevent.
* **`tests/arcade-mount-test.mjs` 1.0.0 → 1.1.0 — A4 WAS RED AGAINST CORRECT
  CODE.** `game-chrome.js`'s `hidePanel()` adds `.gc-hidden` (`display:none`) and
  does **not** empty the panel, and `game-shatter.js` has supplied `onCountdown`
  since Round 99 — so `beginCountdown()` takes the `hidePanel()` branch and the
  Start button's NODE survives, hidden. The assertion was written against the
  OTHER path, where `panelHTML([num])` clears `panel.textContent` and takes the
  node with it.
  * ⭐ **FIXED IN THE READER, NOT IN THE ONE ASSERTION.** Every `btn()` call in
    the file had the same blind spot — including `btn('Start') != null`, which
    would have passed on a get-ready panel that never became visible, i.e. the
    exact failure it exists to catch. `btn()` now walks ancestors for
    `.gc-hidden`.
  * ⚠️ **IT READS THE CLASS, NOT `getComputedStyle`.** jsdom does not apply the
    stylesheet this module injects, so a computed-style check would report every
    button visible and quietly restore the blind spot.
  * ⚠️ **MUTATION-VERIFIED (rule 6):** stub `hidePanel()` out and A4 goes red.
* **`docs-vs-repo-test.mjs`** — A3 red on `tools/HOW-TO-RUN-THE-LABS.md`, a file
  Round 116 added without its §9 document-map row; C2 red once the count moved.
  Both fixed in the same edit, per HANDOFF's standing warning about that phrase.

⭐⭐ **THE LESSON, AND IT IS NOT "RUN THE SUITE".** Rule 1 already says never
carry a failure count forward without reading an error. ⚠️⚠️ **THIS ROUND ADDS
THE MIRROR: NEVER CARRY A *PASS* COUNT FORWARD WITHOUT RUNNING IT.** A count
written into a document is a claim about a command nobody ran, and it is exactly
as load-bearing as a failure count and considerably more comforting.

---

### ✅ ROADMAP 116g — THE LESSON MENU NO LONGER LIES

Jake, playing Deadline: *"if a student picks 'What I know so far' in deadline, it
still gives him access to literally every lesson. The lesson menu should be
locked to exactly what the kid has gotten to. Full pool is available for those
kids who haven't done anything."*

* **`game-shell.js` 1.7.0 → 1.8.0 — `arcadeLessonMenu()`.** The WORDS control
  filtered the word POOL and not the PICKER beside it, so a child who chose the
  honest option was handed Unit 5 anyway. ⭐ **THE SETTING WAS LYING, WHICH IS
  WORSE THAN NOT OFFERING IT** — a control that names a promise and does not keep
  it teaches a student to stop reading the controls.
  * ⚠️ **IT LIVES BESIDE `arcadeWindow()`, NOT ON THE PAGE.** Two reasons. That
    function's header already forbids a second window over the same list — the
    arcade would draw its letters from one lesson and its menu from another. And
    **a page cannot be imported**, so a rule written in `arcade.html` could only
    ever be checked by grepping its source, while this one is about a student's
    progress data rather than about a string.
* **`arcade.html` 3.20.0 → 3.21.0.** `fillLessons()` builds from the capped menu
  and takes an optional lesson to re-select; `applyGameMode()` rebuilds it
  whenever WORDS changes.
  * ⚠️⚠️ **WITHOUT THE REBUILD THE CAP WOULD APPLY ONLY ON FIRST LOAD**, and a
    student who flipped WORDS back to *from my lessons so far* would keep the
    whole course in the picker: the same lie, reachable in one click.
  * ⚠️ **ONLY WHEN THE ROW IS LIVE**, and the current choice is carried through
    and kept if it survives the cap — rebuilding a hidden picker resets a
    student's choice for a control they cannot see.

⚠️⚠️ **THREE THINGS THAT ARE EASY TO GET WRONG, NOW PINNED:**

1. **The exception is not the empty case, and the naive fix fails it QUIETLY.**
   `arcadeWindow()` with no progress returns **0** — a legal, non-empty and
   entirely wrong menu of ONE. A child's first ever visit to the arcade would
   offer them *"F and J — Your Home Base"* and nothing else. ⭐ The no-history
   case is therefore answered BEFORE the window is consulted at all.
2. **The cap is a `LESSONS` index; the `<option>` value is a `PLAYABLE` one.**
   `PLAYABLE` drops any lesson with no playable run, so position 6 in the picker
   is not lesson 6, and `currentRun()`, `currentLesson()` and `fillRuns()` all
   subscript `PLAYABLE` with that value. Comparing the cap against the picker's
   own position would offer work past the window to exactly those students whose
   course has a gap in it.
3. **The picker is never empty**, whatever the data says — a student whose
   reached lessons all dropped out of `PLAYABLE` gets the whole list back rather
   than an empty menu beside an enabled Play button.

* **`tests/arcade-scope-menu-test.mjs` 1.0.0 — NEW.** Drives the real 47-lesson
  corpus (Rule 10), including a `PLAYABLE` built with deliberate holes, because
  an index bug is invisible against a gapless three-lesson fixture.
  * ⚠️ **WRITTEN FIRST AND WATCHED TO FAIL**, then mutation-verified by restoring
    the shipped behaviour — which turns four assertions red.
  * ⭐ **AND IT FOUND A DEFECT IN ITS OWN AUTHOR'S FIRST DRAFT**, which is the
    only reason to believe the rest of it.

⚠️ **ONE JUDGEMENT AT THE EDGE OF JAKE'S RULING, AND IT IS FLAGGED FOR OVERRULE.**
A student with a `lessonProgress` record who has PASSED nothing has still
*started* lesson 1 — a document only exists because they attempted it. They are
therefore treated as having history and offered **lesson 1 only**, not the whole
course. *"Locked to exactly what the kid has gotten to"* is the rule, they have
gotten to one lesson, and handing them all 47 under a label reading *from my
lessons so far* is the same lie, narrower. They are not trapped either: `full` is
one control away and it is the honest name for what it gives them. ⚠️ **If an
attempt should count as "haven't done anything", it is one line in
`arcadeLessonMenu()`** and the Part C assertion inverts with it.

---

### ⚠️ 116h IS UNTOUCHED ON PURPOSE, AND THE FIRST PROPOSAL WAS WRONG

Jake: *"Before you start curving stuff toward the prism, I'd like you to look at
how asteroids works. Asteroids is a stressful game, and there's no curve."*

⭐ **HE IS RIGHT, AND THE MEASUREMENT BACKS HIM.** Nothing in `shatter-shards.js`
or `shatter-board.js` was changed this round. Two findings are recorded in
ROADMAP 116h as an amendment:

* ⚠️⚠️ **`shatter-shards-test.mjs` PART H IS MEASURING A BOARD NO STUDENT PLAYS.**
  It spawns on a hardcoded 2500ms timer to a hardcoded ceiling of 8 and never
  touches `GameDirector`; the real interval at these gates is **9.6–17.3
  seconds**. That is why it reports 9.3 idle hits and passes while the live game
  gives ≈1.6 over a longer window. **Re-point it at the director BEFORE writing
  the idle floor**, or the new assertion goes into the same fiction.
* ⚠️⚠️ **THE CAUSE IS GEOMETRY, NOT DENSITY.** Driving the real pipeline over 8
  seeds and 5 minutes at a 20 WPM gate: median first threat **138–217s**, one
  seed never hit at all, half the seeds alive at five minutes, and a typist above
  60 kpm takes **zero** hits. But average occupancy for the idle student is
  **7.5 panes** — the board is full. `HIT_R` is 0.10 in a field 2.7 wide, **the
  pane's own size is not in the hit test at all**, and `drawPanes()` sizes a
  nine-letter window at ≈**0.25** field units. ⭐ **GLASS VISIBLY PASSES OVER THE
  PRISM AND NOTHING HAPPENS.** Asteroids tests `rockRadius + shipRadius`; Shards
  tests a point. It also has big objects, a small screen and **a player who
  moves** — and a curve is a force bolted on to replace all three.
* ⭐ **THIS REFRAMES 116h PART 4: the warp translation is THRUST**, the mobility
  Asteroids has and Shards lacks, returned as a discrete earned move — not a
  relief mechanic.

---

### HOUSEKEEPING

* **`shatter-shards.js` header corrected to v1.2.0.** It read `v1.1.0` over a
  `SHATTER_SHARDS_VERSION = '1.2.0'`. No code change; the constant is what the
  build panel reports, so the header was the half that was wrong. ⚠️ **The third
  time this exact drift has been recorded in this repo** — `arcade.html` carries
  two of its own.
* **`run-all-tests.mjs` 1.28.0 → 1.29.0, IN BOTH COPIES.** ⚠️⚠️ **AND THAT IS THE
  PROBLEM.** The registry exists twice — repo root and `tests/` — near-identical,
  and **the root copy cannot run from the root**: it resolves `../game.js` and
  dies with ENOENT. That is the Rule 9 shape exactly: one quantity, two records.
  Editing both to keep them in step is the thing Rule 9 exists to stop being
  normal. ⭐ **DELETING ONE IS A SMALL ROUND AND SHOULD BE SOON.**
* **HANDOFF and README harness count 99 → 100**, in the same edit, per the
  standing warning that `docs-vs-repo-test.mjs` C2 reads the first hit.

**ALL 100 HARNESSES PASS.**


## Round 116 (Sun) — Shatter is stained glass, and the ship is a prism

Instance name: **Sun** — the Sun Typewriter Company, New York, c.1901. Checked
against CHANGELOG, HANDOFF, ROADMAP, README and `tests/README.md`: no hits.

Jake: *"Stained glass. 'Shatter' suggests glass more than rock… The ship could
be a prism: white light goes in, and your coloured shots come out. That would be
super cool. Wanna try to implement it?"* — then, after the design: *"I love your
prism idea. Build it all please."*

* **`game-sprites.js` 1.1.0 → 1.5.0**, in three passes, and the two rejected
  ones are the interesting part.
  * **1.2.0/1.3.0 — REJECTED BY JAKE.** A rectangle divided into N equal
    vertical stripes, one per letter. *"I was imagining that it would be like an
    asteroid with random edges that kind of fill in with random panes. Yours is
    a word. Split into letters. It's...not impressive."* ⭐ **He is right and the
    diagnosis is specific**: that is a progress bar with a glass texture on it.
    Every real property of stained glass is regularity's opposite. It came from
    one bad inference — "one panel per letter" sounded like it tied the art to
    the teaching, so the geometry was made to serve the letter count. ⚠️ **THE
    TEACHING NEVER NEEDED THE GEOMETRY**; it needs the COLOUR to be the finger's
    colour, and a cell can be any shape and still be the right colour.
  * **1.4.0 — the pane becomes a window.** Irregular polygon silhouette (the
    asteroid shape v1.2.0 had, which was the one right thing it threw away),
    straight cut edges, leaded into irregular cells from an **off-centre hub**
    with random sector widths and two rings. ⭐ The cells and the outline are the
    same arithmetic — the outer edge of the outer ring IS the polygon. Cells
    light in a **frozen shuffle**, and lighting is a **proportion** of the word
    rather than one cell per key, so any cell count blazes completely on the
    last key. The word is drawn **flat on top in screen space**
    (`drawPaneWord()` — v1.2.0's `drawTargetWord()` restored; deleting it was
    wrong). Plus the **Superman II tumble** — Jake: *"the glass panes that
    capture the evil Kryptonians kind of tumble through space."* A flat plate
    turning in 3D is `scale(cos θ, 1)` under a rotation; ⚠️ it never quite
    reaches edge-on, because a pane that vanishes for a third of a second is one
    the student is charged for not typing.
  * **1.5.0 — every cell is coloured from spawn.** Jake: *"can you give each
    pane of glass multiple colors? … So a four letter word would have four
    colors (even if three are the same)?"* ⚠️ 1.4.0 coloured a cell only once it
    lit, so an untyped window was uniformly dark and a half-typed one showed two
    colours out of four. ⭐ **REAL STAINED GLASS IS COLOURED WHETHER OR NOT
    LIGHT IS BEHIND IT** — typing is the light coming on, not the colour
    arriving. A frozen `tint` permutation gives each cell a letter's colour,
    shuffled so the tints do not run around the wheel in order, and
    `cellTarget()` guarantees at least one cell per letter so no colour can go
    missing. Verified: 2, 4, 7, 11 and 16-letter panes all show every one of
    their letter colours.
  * ⚠️ `rockOutline`, `drawRock` and `drawShip` are **deleted**, not deprecated.
    ⚠️ The Escape Key pixel art is untouched throughout.
* **`game-shatter.js` 1.2.0 → 1.3.0.** The view: panes, per-key refracted shots
  in the key's finger colour, crazing inside the danger ring, glass shards in
  the pane's own panel colours, a dark nave with a light well instead of a
  starfield, tracery rings, a spectrum charge meter, and copy that says *pane*
  and *prism* because the screen now does. ⚠️ **The pane does not tumble** —
  each letter has to stay over its own panel; it gets a frozen tilt and a slow
  sway, both answering to reduced motion. ⭐ **The aim behaviour is untouched**:
  the prism is the same triangle pointing the same way, which is rule 3 obeyed
  deliberately rather than by accident.
* **`game-draw.js` 1.13.0 → 1.14.0.** `glassBurst()` and shard rendering as
  **optional fields on the shared particle**, so Deadline and Escape Key are
  untouched — ⚠️ the spin increment is guarded, because an unconditional
  `p.spin += undefined * dt` NaNs every square particle in the app.
  `fingerPalette()` exports `keyboard.js`'s eight colours in order so the prism
  needs no palette literal. The left panel's tracery is a rose window; ⚠️ its
  rule is unchanged — still deliberately unreadable.

### ⚠️⚠️ A page-fatal regression, shipped and fixed in the same round

**Both lesson pages loaded nothing and clicked nowhere**, and it was mine from
one edit earlier in this round.

The mode pill replaced `learn.html`'s `← Home` anchor, on the reasoning that a
Library tab and a Home link were two records of one route. ⭐ **That anchor was
not a route.** `learn.js` repurposes it: during a lesson it becomes the STOP
control (`href='#'`, `onclick = stopLesson`) and reverts to `index.html` on the
map. It was the in-lesson stop wearing a home link's clothes.

⚠️ **And the cost was not the lost feature.** `backBtn.href = ...` threw on a
null, and a top-level binding plus a property write takes the whole module down
— so both pages rendered nothing at all. **99 harnesses were green over it.**

* The link is restored, with the pill beside it rather than instead of it.
* **`tests/dead-handler-test.mjs`** gains Part D, the mirror of Part B. B asks
  *"is every button in the page wired?"* — a dead control. D asks *"is every
  element the code GRABS still in the page?"* — a dead **page**.
  ⚠️ **Top-level bindings only**, and that precision is the check: a first draft
  matched every `getElementById()` and reported 28 false positives per page, all
  of them controls these modules inject at runtime. The fatal shape is narrow —
  a binding taken at module load, before anything could have been injected, then
  written to. Guarded lookups (`if (el)`, `el?.`, `el &&`) are exempt, because
  that says the author knows it may be absent. Verified by re-deleting the anchor:
  one assertion goes red.


### The mode pill becomes one module on four pages

Jake: *"If you think you've got the rope to update the pills on index, learn AND
learn2, go for it. If there's a way to make it so that when you click on school,
it offers either learn or learn2…"*

* **`site-nav.js` 1.0.0**, new. ⭐ **One record of the site map.** ⚠️ My earlier
  estimate of *"four lines per page"* was wrong: `learn.html` and `learn2.html`
  had no pill at all. Four hand-copied pills would be four records, and the day
  Arcade gets renamed is the day they disagree — this app has no build step or
  partials, so a module that paints itself is the only mechanism available. It
  reads its colours from CSS custom properties with per-page fallbacks, so it
  never knows which page it is on.
* ⭐ **The School tab is a menu**, offering *Lessons* and *Lessons (beta)* with a
  one-line note under each, so a student is told what they are choosing rather
  than asked to know what "learn2" means. Absolutely positioned, so it overlaps
  rather than reserving a band of nothing on every page. Closes on outside click
  and on Escape.
  ⚠️⚠️ **THAT MENU IS A SYMPTOM AND MUST NOT OUTLIVE ITS CAUSE.** `learn2` is an
  unreconciled fork — HANDOFF open item 1 since Round 102. Deleting
  `SCHOOL_PAGES[1]` collapses it back to a plain tab on every page at once.
* **`index.html`, `learn.html`, `learn2.html`, `arcade.html`** each gain a
  container and a two-line module import. ⚠️ learn's **"← Home" link is
  replaced** — a Library tab and a Home link are two records of one route, and
  the tab also says where the student is.
* ⚠️ **`done-button-test.mjs` went red, and it was right to be checked.** It pins
  that *"I'm done"* is never the only way off a typing page — a child who
  believes leaving loses their minutes will not leave. ⭐ But it pinned the
  MECHANISM (`id="back-btn"`) and so went red on an improvement, the third time
  this round a harness has done that. It now asserts the promise, plus a new B4b:
  if the exit is the pill, the pill must actually be **mounted** and not just an
  empty container.


### After Jake played it — the arcade stops looking like a different site

* ⚠️⚠️ **`arcade.html` HAD NEVER LOADED COURIER PRIME.** Every rule in the file
  has named the face since Round 82 and **nothing ever fetched it**, so every
  student read the arcade in their device's fallback monospace while
  `index.html`, `learn.html`, `reports.html` and `admin.html` all rendered in
  the real one. ⭐ That is most of what *"feels like an entirely different
  site"* actually was. It survived thirty-odd rounds because a missing font is
  not an error: nothing throws, nothing logs, and it looks fine unless another
  tab is open beside it. **`arcade.html` 3.16.0 → 3.20.0** across four passes:
  * The marquee card becomes a **full-bleed sticky site header** on
    `index.html`'s skeleton, with a three-way School / Library / Arcade pill.
    ⚠️ The pill is the actual fix and is **incomplete until `index.html` and
    `learn.html` carry it too** — ROADMAP 116f.
  * **A three-column grid (`1fr auto 1fr`), not `space-between`.** With flex the
    centre is only centred when the two sides happen to match, so the wordmark
    would slide sideways the moment a student's name got longer or a clock went
    from `—` to `1:21`.
  * ⚠️⚠️ **THE WORDMARK WAS INVISIBLE ON SAFARI FOR ONE BUILD.** It was set with
    `<g fill="var(--accent)">` — a presentation *attribute*, where Safari does
    not resolve custom properties — so it painted black on a near-black bar, on
    every iPad in the building, while looking correct in Chrome. Fill moved to
    CSS. ⭐ **And the word now exists as TEXT that the SVG replaces only on
    success**: it had shipped as an empty `<svg>` filled in by a module, so any
    failure left the header not naming the page. A decorative upgrade must never
    be able to subtract the name of the page.
  * The **result card is an overlay in front of the arcade floor**, max-width and
    centred, with a primary **Play again** above **Pick another cabinet**. It was
    `.panel` — full width, so a two-line verdict stretched across 1000px, which
    is what *"tiny and strangely shaped"* meant: sized by the page, not by its
    contents. Stacked above the floor it also pushed the cabinets down and made a
    student scroll to reach what they wanted next.
  * **Cabinet art redrawn.** Shatter's thumbnail was still advertising *rocks* —
    a different game from the one behind the button — and Shards had no art at
    all. They share an art language and a glow on purpose: one world, two
    physics.
* **`game-draw.js` 1.16.0 → 1.17.0.** `sevenSegGlyphs()` and five letters in
  `SEG_ON`, so ARCADE is set on the **same seven-segment device the game clocks
  use** rather than a copy of the geometry. Unlit segments ghosted at the clocks'
  own alpha — that is what makes it read as a display rather than a typeface, and
  what stops the authentic lowercase `r` looking like a broken `R`.

### Three things Jake found by playing

* **`game-shatter.js` 1.4.0 → 1.6.0.**
  * ⭐ **The countdown is the seven-segment one.** *"the countdown at the
    beginning of shatter is not the digital countdown of deadline."*
    `game-chrome.js` has offered `onCountdown` since Round 99 and Deadline was
    the only view that ever took it up — the "option offered at one end,
    consumed at neither" shape again. ⚠️ **Escape Key still has not.**
  * ⭐ **The prism holds its bearing through a miss.** *"the prism ship points up
    on mistakes, which is jarring when your target is below you."* A wrong key
    drops the lock, which is right; the view read "no lock" as "nowhere to aim"
    and flicked to its rest pose — a 180° snap at the moment the student is
    already off balance. ⚠️ **Aim and lock are not the same question.**
  * ⭐ **The prism shatters in slow motion**, in the whole finger spectrum rather
    than the pane's palette — it has been refracting all eight fingers all game
    and this is the only moment they appear at once.
    ⚠️⚠️ **That needed a second clock, and the split is the careful part:** the
    BOARD runs on `bNow`, which slows; the DIRECTOR keeps wall clock, so banked
    seconds are untouched. Every board call reads `bNow` so the board stays
    internally consistent — a warp cooldown measured on one clock and spent on
    another is the Rule 11 shape. ⚠️ `bNow` can only ever run *slower*; one that
    could run faster would bank time nobody typed in.
* **`game-sprites.js` 1.5.1 → 1.6.0.** The prism **sputters** on a wrong key —
  six fixed white sparks at the apex. ⚠️ White, never a finger colour: every
  coloured thing on that field means "this is the finger for this key", and
  sputtering in the colour of the key they got wrong would teach the wrong
  association at the moment of peak attention.

### Shards got the wrong words, and a word now breaks twice

* ⚠️⚠️ **`arcade-pool.js` 2.1.0 → 2.2.0 — SHARDS WAS DEALT THE PLAIN WORD
  BANKS.** `arcadePool()` read `if (game === 'shatter')` and Shards fell through
  to `poolForLevel()`. Jake: *"Shards just got the whole word pool, which made it
  play a little weird."* ⭐ **That function's own header, written two rounds
  earlier, says *"two pages each branching on game id is two places to add the
  fourth game to"*** — and then the fourth game was added and this branch was
  not. ⚠️ A list of ids is still a second record of which games shatter; a fifth
  belongs in `game-names.js` as a flag.
* **`shatter-board.js` 1.3.0 → 1.4.0 — a word breaks TWICE.** Jake: *"it should
  split into 2 or 3 and then split again — if there's no boundary except the fact
  it has letters, it may as well split twice."* ⭐ The ladder always could;
  `_break()` just stamped every piece `terminal: true`, which was never reasoned
  about — it was the simplest thing that worked in Round 103. **`MAX_SPLIT_DEPTH`
  is depth, which is a fact about the piece**, where `terminal: true` was a fact
  about who made it. `MIN_RESPLIT_LEN` stops the second split producing rubble:
  `us`+`ual` is a drill, `u`+`s` is a keystroke with a box round it.
* ⚠️⚠️ **AND THAT FORCED `SHATTER_COST_FACTOR` FROM 2 TO 3.** It is not a
  difficulty knob — it is the director's statement of how many keystrokes an
  N-character target demands, and the ladder now demands N + N + N. Leaving it at
  2 would have priced every word at two-thirds of the work it takes and then
  failed students against a quota that was never reachable.
  ⚠️ **Four assertions went red, and every one was RESTATING the constant rather
  than deriving from it** (`=== 2`, `* 2`, "about 30 WPM", "exactly 2N"). They
  read `SHATTER_COST_FACTOR` now, so the next person to change it is told what
  else must move instead of getting a wall of red. The cost check **walks the
  real ladder**, because the factor is a ceiling — `asdfjk` costs less, and a
  test demanding exactly 3N would go red on good words.
* **`shatter-shards.js` 1.1.0 → 1.2.0** takes the same depth rule. Two levels on
  one board and one on the other would be two different games wearing the same
  split ladder.


### Shards — the second cabinet

Jake: *"build shard, please. I want kids to have that option."* And:
*"Go ahead and make the sputter - not huge, but present."*

* **`shatter-shards.js` 1.1.0**, new. Panes drift with free 2D velocity and
  **wrap** at the field edges; nothing arrives. ⭐ **It overrides five methods,
  all motion, and inherits everything else** — the split ladder, the lock rule,
  the re-lock rescue, the warp economy. A fix to how a word splits reaches both
  cabinets or neither, which is the entire defence against Rule 5 for two live
  boards. ⭐ **The director's `lifetimeMs` becomes SPEED** rather than being
  discarded, so the one number that knows how fast this child types still sets
  the pace; it just no longer sets a deadline.
* ⚠️⚠️ **v1.0.0 punished slow typists for playing, and the harness caught it.**
  Over 12 seeds, a 12 WPM typist took **15.2 hits against 10.5 for a student who
  did nothing at all.** Clearing a word replaces one pane with two or three, and
  a board with no exit meant a slow typist raised the density and then had to
  live in it. ⭐ Fixed with a **wandering budget**: a pane drifts for a few
  crossings and sails out. Not a hit, not scored, nobody charged — the
  pressure-relief valve that "ignore it and it comes back" needs to be a choice
  rather than a sentence. Pieces inherit the *remaining* budget, never a fresh
  one.
* **`shatter-board.js` 1.2.0 → 1.3.0.** `_rank()` and `_placePiece()` hooks, and
  `nextTargetId()` so both boards share one id space. Pure refactor; that file's
  harness is unmodified and still passes.
* **`game-shatter.js` 1.4.0 → 1.5.0** (also: seven-segment countdown, prism
  holds its bearing through a miss) **→ takes a `drift` flag.** One view, two
  boards. **`game-names.js` 1.2.0 → 1.3.0** registers `shards`;
  **`arcade.html`** routes both ids to the same mount.
* **`game-sprites.js` 1.5.1 → 1.6.0.** The prism **sputters** on a wrong key —
  six fixed white sparks at the apex, small on purpose. ⚠️ White, never a finger
  colour: every coloured thing on that field means "this is the finger for this
  key", and sputtering in the colour of the key they got wrong would teach the
  wrong association at the moment of peak attention.
* **`tests/shatter-shards-test.mjs`** new, 60 assertions. **98 → 99 harnesses.**
  ⚠️ Part H deliberately does **not** assert that typing protects you in
  proportion to skill, because it does not — see ROADMAP 116e.


### The view seam — step 1 of two Shatters

Jake: *"What about a shatter 2 and have kids try both?"*

* **`shatter-board.js` 1.1.0 → 1.2.0.** ⭐ `place(rock)` → `{x, y, dx, dy,
  threat}`. Rules and numbers **unchanged**; this adds one pure read.
* **`game-shatter.js` 1.3.0 → 1.4.0.** ⚠️⚠️ **The view no longer knows what a
  polar coordinate is.** It read `rock.r`/`rock.angle` in nine places, so a
  second motion model would have forced a second *view* — and every change to
  the glass would then have to be made twice, which is exactly what
  `tools/game-lab.html` was deleted for. `toPixels()` is the only geometry left.
* **`game-draw.js` 1.14.0 → 1.15.0.** `drawShatterPanel()` takes field
  coordinates instead of `{r, angle}`.
* **`tests/shatter-board-test.mjs`** Part H, a **refactor harness**: 400
  positions across the whole radius range, asserting the new path lands every
  pane on the same pixel, trips the danger threshold in the same place, draws in
  the same order, and mutates nothing. ⚠️ It went red on its first run and
  found a real defect — at `r <= 0` the field origin is a singularity, so an
  arriving pane lost the side it came from and was drawn straight up, 52px out.
  Hence `dx, dy` on the seam. ⭐ That frame is the one the student is about to
  be hit in. Four mutations run, all caught.
  ⚠️ **It copies the old `px()` verbatim on purpose** — a frozen record of
  previous behaviour, not a second live implementation. If a future round
  deliberately changes the mapping this part should go red and then be
  *deleted*, not updated to agree.
* **`shatter-drift-lab.html`** — playable drift/wrap prototype. Standalone, not
  linked, writes nothing, grades nothing; imports the real `game-sprites.js`,
  `game-draw.js` and `splitTarget()` so only motion differs. ⚠️ Every number in
  it is a guess. See `HOW-TO-RUN-THE-LABS.md`.

⭐ **The pacing objection was overstated and is withdrawn.** The clearability
sweep matters because a *graded* run must be passable; Shatter is not graded.
A slow student who dies quickly still banks every second they typed.

### ⚠️⚠️ The words were arriving in alphabetical order

Jake, mid-round: *"the words are coming through alphabetically...which is kind
of lame."*

* **`arcade-pool.js` 2.0.0 → 2.1.0.** ⭐ Nobody chose alphabetical. The lists are
  stored A–Z (right), `wordsForKeys()`/`gradedOrder()` preserve input order
  (right), and `nextTarget()` walks the array with a cursor (right — learn.js
  feeds it a passage's sentences in the author's order). ⚠️ **The fix is in the
  pool, not the director**: shuffling in `nextTarget()` would shuffle learn.js's
  passages and destroy Shatter's easy-band-first ramp. `gradedOrder()` shuffles
  **within** each difficulty band; the word banks get a plain shuffle (every
  word in a bank is the same length, so there is no band to keep). Escape Key
  never had it — `wordAvoiding()` samples at random.
* **`tests/arcade-pool-test.mjs` 1.0.0 → 1.1.0**, Part F (12 assertions).
  ⚠️ Written **red against the shipped code first**, per Rule 10; it printed
  `abandoned abruptly absently absolutely` back as the failure. Pins that the
  band ramp survives, that no word is lost or duplicated, and that one seed
  gives one order.

### ⚠️⚠️ Every teardown in the arcade was throwing

* **`game-chrome.js` 1.9.0 → 1.10.0.** `pauseKey` was declared inside
  `showReady()` while `destroy()` removed its listener at mount scope. **Every
  `destroy()` threw a ReferenceError and skipped every statement after it** —
  the panel, the control bar, and in the caller the canvas removal and
  `board.destroy()`; `arcade.html` destroys and re-mounts on every launch, so
  switching cabinets stacked a dead canvas each time. And `showReady()` runs
  again on every restart, so Escape called `setPaused()` twice per press:
  ⭐ **Escape-to-pause has been dead after the first "play again"** — which is
  the precondition Jake asked for so the hover card would have something to hang
  off. Both listeners are now registered once, at mount scope.

### The first harness that actually runs a game

* **`tests/arcade-mount-test.mjs` 1.0.0**, new, 15 assertions. ⚠️⚠️ Nothing in
  this repo had ever called `mount()` — `module-parse-test` covers parsing and
  `arcade-panels-test` covers panel drawing, but no harness had executed a frame
  loop, an input path, a spawn or a teardown. **It found the chrome bug in its
  first minute.** It types blind (sprays the alphabet, learns no game rule) and
  imports `COUNTDOWN_MS` rather than guessing it — its first draft waited 60ms
  for a 3000ms countdown and went red against good code.
  ⭐ **It drives Shatter only; Deadline and Escape Key have still never been
  mounted.**
* **`tests/arcade-panels-test.mjs` 1.5.0 → 1.7.0**, Part K, rewritten twice.
  ⚠️⚠️ **THE LESSON IS THE FIRST REWRITE.** v1.6.0's assertions were all *true*
  of the pane Jake rejected — they pinned "one panel per letter, evenly stepped,
  marching left to right", which is precisely the regularity that was wrong.
  ⭐ **A HARNESS CAN ONLY HOLD A DESIGN STILL; IT CANNOT TELL YOU THE DESIGN IS
  BAD.** What it pins now is irregularity, which is a weaker claim and the
  honest one. **294 assertions.** Eleven mutations run; three escaped a draft
  and were closed (one-cell-per-letter passing by coincidence of rounding,
  lighting by position rather than the shuffle — which counting fills can never
  see, hence `paneCells()` being exported — and tints running in sector order).
  ⚠️ One mutation is recorded as a **negative result** rather than closed:
  keying the colour to `order` instead of `tint` leaves everything green and is
  genuinely fine, so an assertion forbidding it would go red on good code.
* **`tests/run-all-tests.mjs` 1.27.0 → 1.28.0.** **97 → 98 harnesses**, bumped in
  HANDOFF and README in the same edit. `README.md` recounted the jsdom harnesses
  as instructed: **fifteen**, not thirteen — it had already drifted by one.
* ⚠️ `arcade.html` is unchanged; its build panel reads the runtime constants.
* ⚠️ **Not browser-verified.** The render path is proven to run end to end under
  jsdom; whether a pane is legible on a classroom projector is not.

## Round 115 (Tower) — continued — a defended city moves you forward

Students on `learn2` reported saving the city, playing survival, and then being
offered a replay instead of the next lesson. Jake, 2026-09-10: *"If you pass, you
move forward (after some celebration, of course). To go back, you have to go back
to the map, the lesson, and then the run. Not just hit replay - or even worse, not
have the option of moving forward."*

* ⚠️⚠️ **TWO DEFINITIONS OF "PASS" ON ONE SCREEN.** `game-deadline.js` declares
  CITY DEFENDED on the quota alone; `learn2.js`'s `showLessonResultModal()`
  re-graded the frozen snapshot with `calculateGrade()`, which returns D/F when
  accuracy is under the gate — so the game said "you won" and the modal said "Not
  Yet · Try Again". **Resolved in the game's favour** (Jake's v0.4.0 framing: the
  game run is the victory lap, "once they pass 1/4, they win").
* **`learn2.js` 0.7.0 → 0.8.0-staging.** `finishGameStep()` passes
  `{ gamePassed: true }`; the modal then advances, floors the stored grade at C,
  titles itself "City Defended!", fires fireworks + confetti, and shows **one
  button: Next Lesson** (Enter). No Map, no retry — going back is Map → lesson →
  run from the header. Typed runs are untouched.
* **`game-deadline.js` 1.11.0 → 1.12.0.** ⚠️ The second way to lose a pass:
  Quit/Escape during survival reported a plain quit, and `learn2` treated it as an
  abandoned run — map, no grade. Quitting after the pass now ends the session
  through `onEnd` with the pass, exactly like dying in survival.
* **`tests/game-slot-test.mjs` 1.0.0 → 1.1.0**, Part T (6 assertions). T4 (no
  way back on the passed modal) and T6 (quit-after-pass) mutation-verified.
* ⚠️ Not browser-verified end to end — the learn2 flow needs real lessons.

## Round 115 (Tower) — the front door opens on the arcade

Instance name: **Tower** — Sears's typewriter brand (built by Smith-Corona), and an
arcade cabinet. Checked against CHANGELOG, HANDOFF and ROADMAP: no hits.

Jake, 2026-09-10: *"I very much want to make arcade available to students
tomorrow, which means that I need to add two cards to the index choice page. I'm
picturing a 2x2 grid - school and library at the top, and school BETA
(learn2.html) and arcade (alpha) in the second grid. arcade needs to lose the
gratuitous description at the bottom, and the header needs to actually show today
and week minutes, as well as the user currently logged in."*

* **`index.html` 3.23.0 → 3.24.0.** The landing page is a two-column grid:
  School and Library on top, **School (Beta)** → `learn2.html` and **Arcade
  (Alpha)** → `arcade.html` below. ⚠️ `.landing-cards` was `flex-wrap`, which put
  four cards 4-across or 3+1 depending on width — never the order asked for. The
  two new cards are plain `<a>` links (work even if the module dies) and are the
  same size as the others; a `.lc-badge` is the only thing marking them as trials.
  ⚠️ **This supersedes the "arcade stays unlinked" ruling**, by Jake, same day.
* **`arcade.html` 3.15.0 → 3.16.0.**
  * ⚠️⚠️ **THE MARQUEE CLOCKS WERE DASHES UNTIL A GAME STARTED.** `load()` called
    `renderMarquee()` and *then* fired `loadMinutes()` un-awaited; the next paint
    was `bankSecond()`'s, after play began. Round 114's harness checked that the
    marquee refreshes as seconds bank and was green through it. Now
    `loadMinutes(user).finally(renderMarquee)`.
  * **PLAYER slot** in the marquee, `displayName` then email (the order index.html
    uses), painted by `renderPlayer()` from auth before any read.
  * **The `#game-title` / BETA / `#game-note` block under the frame is deleted**,
    with its `h1` and `.beta` CSS. `applyPageChrome()` now only sets the tab title
    (and drops "(beta)" from it; the static `<title>` too).
* **`tests/arcade-panels-test.mjs` 1.4.0 → 1.5.0.** Pins the paint-after-load
  (mutation-verified: removing `.finally(renderMarquee)` goes red), the PLAYER
  slot, and the deletion — including that nothing still *writes* to the deleted
  ids, since a null write would kill `applyGameMode()`.
* ⭐ **ROADMAP 114a CLOSED — IT WAS A TIME BOMB.** `guest-merge-test.mjs` Part D
  and, mid-session, `adopt-date-test.mjs` both use fixtures dated 2026-08-20;
  `session-log.js` drops queue records older than `STALE_DAYS` (21) measured from
  `Date.now()`. 2026-08-20 + 21 days = the day of this round. Confirmed by running
  both with the clock pinned: all green, **no production change** — the 21-day
  rule is right. Both harnesses now pin `Date.now()` to 2026-08-25
  (`guest-merge-test.mjs` 1.3.0, `adopt-date-test.mjs` 1.1.0). Same shape as Round
  111's `queue-owner-test.mjs`.
* **Suite: 96 of 97 after `npm install`.** The one red is `docs-vs-repo-test.mjs`
  A3, and it is not a code defect: the eight documents Round 114 folded into
  HANDOFF §§10–14 are **still in the repo**, because GitHub web uploads never
  delete. Jake must delete them by hand — see HANDOFF START HERE.
* Verified rendered with Playwright: landing at 1400/900/420px; arcade with
  Firebase stubbed to a signed-in student (name and both clocks filled on the
  floor; picking a cabinet still opens the panel; no page errors).

## Round 114 (Carriage) — continued — the arcade floor

### ⭐ THREE CABINETS, A MARQUEE, AND THE OPTIONS PANEL DEMOTED TO STEP TWO

Jake, 2026-09-10: *"why don't you make the Arcade landing page prettier so that I
can launch it for the class tomorrow. It doesn't need to be as wide as the whole
thing, and they should be able to click on the three games like they're looking at
an arcade... with daily and weekly minutes at the top, along with the other
standards of the website, but with an arcade-y feel. Do your best to transition
from the other site to the game."*

⚠️ **THE OLD FIRST ROW WAS A `<select>` WHOSE OWN COMMENT SAID IT "CHANGES WHAT
THE REST OF THE PANEL MEANS"** — which is a great deal to ask a sixth-grader to
infer from a combo box. Now: press a cabinet, then choose your words. Same two
decisions, in the order a child already expects from an arcade.

* **`.floor` gets its own 900px cap.** ⚠️⚠️ **`.wrap` STAYS AT 1320px AND
  `.stage-grid` STAYS 200/724/240** — `game-deadline.js` derives its lane
  positions and dome radii from the play canvas's own `W`, so narrowing the
  playfield would retune every gate in the building by accident. Part J asserts
  both.
* **The marquee carries the same two clocks as the lesson HUD, with the same
  words**, so a student crossing over from School recognises where their minutes
  went. ⚠️ It reads `liveMinutes()` — the same getter the console gauges use — and
  does **no clock arithmetic of its own**; a second formatter is a second answer
  to "how long have I typed today". ⭐ It shows an em dash before minutes load,
  never a confident `0:00`, and it **refreshes as seconds bank**, so nobody
  returns from a run to a marquee frozen at page load.
* **The artwork is inline SVG**, because Jake deploys through the GitHub web UI
  with no CLI and a binary asset is a second thing to upload and get wrong. Each
  cabinet reuses its own game's palette.
* **"Play again" returns to the FLOOR, not the options panel.** ⭐ After a run is
  exactly when a child most wants a different cabinet, and dropping them back on a
  form with a level dropdown is where the old page lost them. Nothing is reset on
  the way out.

### ⚠️⚠️ THE REAL RISK WAS A SECOND RECORD OF WHICH GAME IS CHOSEN

`currentGame()`, `applyGameMode()`, `playFree()` and `playDeadline()` all read
`$('game').value`. ⭐ **SO A CABINET SETS THE SELECT AND CALLS THE SAME
`applyGameMode()` THE DROPDOWN'S OWN LISTENER CALLS** — the cabinets are an
**input** to the select, never a rival to it. A cabinet storing its choice in its
own variable would be Rule 9, and the symptom would be pressing DEADLINE and
playing Escape Key. Mutation-verified.

⚠️ **AND THE SELECT IS HIDDEN, NOT REMOVED.** Deleting it makes all four readers
return `undefined`, and each is absent-safe enough to fail quietly.

⚠️ **THE FLOOR IS BUILT FROM `GAME_ORDER` AND THE SAME `unbuilt` FLAG THE DROPDOWN
READS.** Two lists of which games exist is precisely what hid Shatter for eleven
rounds; a fourth game gets a cabinet the day it is registered, artwork or not.

⭐ **SHATTER SHIPS PLAYABLE WITH A VISIBLE "ROUGH EDGES" BADGE.** Jake: *"Shatter
needs more work than you and I have rope for."* ⚠️ Hiding it would repeat the
eleven-round mistake in the other direction; shipping it silently would let a
class find the rough edges before the teacher does.

Cabinets are real focusable `<button>` elements, for a class on iPads and
Chromebooks, and the blink is on the hovered cabinet only — three at once is a
fairground, not an arcade. `prefers-reduced-motion` turns the lift and the blink
off.

`arcade.html` **v3.15.0**. `arcade-panels-test.mjs` Part J, 229 assertions total,
mutation-verified four ways.

## Round 114 (Carriage) — continued — a word never changes unless it is typed or destroyed

### ⚠️⚠️ refreshNeighbours() REWROTE STANDING WORDS AFTER EVERY MOVE

Jake, 2026-09-10: *"Looking at escape key, sometimes the words change as you
approach them. They should stay what they are unless typed or destroyed."*
(*"Everything else seems to be working right now!"*)

⭐ **THAT WAS ONE FUNCTION, AND IT RAN ON EVERY SUCCESSFUL MOVE.**
`refreshNeighbours()` walked the player's four neighbours and, whenever two shared
a first character, **overwrote one of them with a fresh draw** — so a word a
student had already read and started aiming at could become a different word on
the step before they reached it. Which is the one thing a typing target must never
do.

⚠️⚠️ **AND IT WAS PROTECTING AGAINST SOMETHING `type()` ALREADY HANDLES.** Its
header claimed *"identical adjacent words make the direction unchoosable"* —
**true of identical WHOLE WORDS, false of a shared first character.** `type()`
accumulates `this.typed` and only moves on an EXACT full-word match: with `cat`
beside `cap`, `"ca"` is `progress` against both and the third keystroke decides.
⭐ **THE DISAMBIGUATION WAS ONE FUNCTION AWAY AND THE BOARD WAS BEING REWRITTEN
TO PROTECT IT.**

⭐ **SO DISTINCTNESS MOVED TO DRAW TIME**, via `coNeighbourWords()` — the cells at
**L1 distance TWO**, which are exactly the ones that can ever be the player's
neighbours at the same moment, because any two of a cell's four neighbours are
themselves distance 2 apart.

⚠️⚠️ **AND THE OLD FILL WAS AVOIDING THE WRONG TWO CELLS.** It avoided the cell to
the left and the cell above — **both at distance 1, which can never both be the
player's neighbours**, since the player would have to occupy two squares at once.
⭐ **THAT is why a post-move sweep looked necessary at all**: the generator was
preventing collisions that could not happen and permitting the ones that could.
Distance 1 is now deliberately *not* avoided, which matters enormously on a Unit 1
key set — see `wordAvoiding()`'s warning about four distinct first characters.

A cell now gets a new word only when it is legitimately empty: the initial fill,
the square the player just vacated, or a square coming back from ash. ⭐ **WHICH
IS JAKE'S RULE STATED POSITIVELY: a word changes when it is TYPED or DESTROYED,
and at no other time.**

### The harness, and why it had to be a property test

`escape-board-test.mjs` Part G — 30 seeds, 1,200 typed moves, comparing every cell
before and after each move and allowing exactly three reasons a word may differ
(vacated, entered, or returning from empty). ⚠️ **IT REPORTS 237 REWRITES AGAINST
THE CODE THAT SHIPPED**, with named examples.

⚠️ **IT HAD TO SWEEP, BECAUSE THE BUG WAS INTERMITTENT.** Jake said *"SOMETIMES
the words change"* — it needed two co-neighbours to collide, so any single
scripted run is overwhelmingly likely to miss it. ⭐ It also asserts that cells
*did* legitimately refill during the sweep, because a run where nothing ever
changed would prove nothing.

### ⚠️⚠️ AND PART D'S KAIJU/HUNTER CASE TURNED OUT TO BE SEED-FITTED

Removing `refreshNeighbours()` stopped it consuming random draws on every move, so
the RNG stream shifted by a few calls — and Part D **went red on a change that
cannot affect the rule it tests.** It hand-picked `mulberry(13)`, placed both
creatures on one square and stepped once.

⭐ **MEASURED, ONLY 2 OF 60 SEEDS REACH THAT CODE AT ALL.** So it was never
testing the rule; it was testing that seed 13 happened to be one of the 3% that
gets there. ⚠️ **THIRD TIME IN THIS FILE'S HISTORY** — the camper, the hunter
*"unreachable in an assessed run for two rounds behind a passing test that
hand-set the pressure"*, and `game-shell-test.mjs` Part I running one seed. It now
sweeps 200 seeds and asserts the rule over **every** case that reaches it, plus
that some case does.

### ⚠️ AND THE RUNNER READ MY PROSE AS DATA — FOURTH TIME THIS ROUND

`run-all-tests.mjs` judges a harness by exit code **and** by text-matching every
printed line against `/FAIL|UNSAFE|ERROR/`. My Part G assertion message read
*"IT FAILS AGAINST refreshNeighbours()"*, so **the file passed standalone with 52
ok and 0 failed while the runner reported it as FAILING**, purely on the word
"FAILS" in a success message. ⭐ Reworded to "GOES RED AGAINST", with a warning
above it.

⚠️ **FOUR TIMES IN ONE ROUND A CHECK OF MINE MEASURED PROSE INSTEAD OF CODE**:
`stripJs` leaving HTML comments, CSS comments satisfying a declaration check, a
mis-escaped anchor making an insert a silent no-op, and now this. ⭐ **THE PATTERN
IS ALWAYS THE SAME — THE TEXT AND THE THING THE TEXT DESCRIBES LIVE IN THE SAME
FILE.**

## Round 114 (Carriage) — continued — the flanks fit, and the void is painted

### ⚠️⚠️ THE SIDE PANELS RAN OFF THE BOTTOM, BECAUSE `78vh` CANNOT SEE THE HUD

Jake, 2026-09-10, on the new lesson-game layout: *"It's certainly better, but the
side panels are loading too tall and the background should probably be black
instead of white."*

⭐ **`78vh` WAS COPIED FROM `arcade.html`, AND `arcade.html` HAS NOTHING ABOVE ITS
STAGE.** This page has **~285px** of it — the lesson HUD, two progress bars and
the FINAL RUN label. So 285 + 78vh of a 1484px window is **1443px** before the
flank cards contribute their own min-content on top, and the cards ran past the
fold.

⚠️⚠️ **A vh FRACTION CANNOT KNOW THE CHROME EXISTS.** It is measured against the
viewport; the box actually available is the viewport minus whatever the lesson
happens to be showing, **which changes when a lesson title wraps**. ⭐ SO THE
HEIGHT NOW COMES FROM FLEX: `#drill-view` is already `flex: 1; display: flex;
flex-direction: column` in `style.css`, so claiming the remaining main-axis space
is exact, self-adjusting and needs no magic number. `min-height: 0` is
load-bearing — without it a flex item refuses to shrink below its content's
min-content, **which is the overflow itself** — and `grid-template-rows: minmax(0,
1fr)` stops the row growing to its tallest item. ⭐ *"The stage owns the row; the
flanks fit inside it"* is `arcade.html`'s stated principle, made explicit here
rather than emergent.

⚠️ **AND THE FLANK CANVAS FLOORS ARE LOWER HERE ON PURPOSE** (gauge 260→150,
radar 200→120). `game-chrome.js`'s own header records Round 101 hitting exactly
this in the arcade: *"Four 40px buttons plus the canvas floor was contributing
more min-content height than #stage gives the row, which pushed the flanks past
the play frame."* The card here is shorter, so the floors must be too, or **DONE
gets clipped — and DONE is the only way off this page for a student on an iPad
with no keyboard.** ⭐ THIS DOES NOT AFFECT DIFFICULTY: Deadline's lanes, dome
radii and spawn spread all come from the PLAY canvas's own `W`, which the harness
still pins to the arcade exactly.

### ⭐ THE BACKGROUND IS THE ARCADE'S VOID, SET EXPLICITLY

`style.css` is a **light theme**, so every pixel of the game area not covered by a
card or the play canvas came out white — the gutters between columns, the padding,
the band under the frame. `arcade.html` never had this because its own `body`
sets `--bg: #06090f`. ⚠️ **SCOPED TO `#game-wrap`, NOT `body`**: this is the only
part of a lesson that is a dark console, and painting the whole page would take
the typed runs and the result modal with it.

### ⚠️⚠️ AND THREE OF MY OWN ASSERTIONS WERE BROKEN, ONE OF THEM TWICE

The mutation pass on this change caught five deliberate breakages and **missed
two**, both because the check was wrong rather than the code:

1. ⚠️ **A CHECK MEASURED ITS OWN COMMENT.** `min-height: 0` appears in the CSS
   prose explaining why `min-height: 0` is load-bearing, so deleting the real
   declaration left the assertion green. ⭐ **SECOND TIME THIS ROUND** — see
   `arcade-panels-test.mjs`'s `stripHtml()`. There is now a `noCss()` alongside it.
2. ⚠️⚠️ **THE BACKGROUND HAD NO ASSERTION AT ALL.** I wrote the CSS and forgot the
   check. Then I wrote the check with a **mis-escaped anchor**, so the insert
   silently did nothing — `str.replace()` does not complain when it matches
   nothing — and **two consecutive mutation passes reported green on code with
   the declaration deleted.** ⭐ ASSERT THE ANCHOR BEFORE EDITING, AND RE-RUN THE
   MUTATION AFTER; a fix with no assertion behind it is a fix that comes back.
3. ⚠️ **AND THE PARITY CHECK ASSERTED THE WRONG THING TO BEGIN WITH.** Part B
   demanded both pages use `78vh` — which is what made copying it look correct.
   ⭐ THE HEIGHTS SHOULD DIFFER, FOR A REASON; what must match is the play
   COLUMN. Part B now pins the MECHANISM (both definite, neither viewport-relative
   under chrome) instead of the number.

`tests/lesson-game-layout-test.mjs` is at 54 assertions, mutation-verified nine
ways.

## Round 114 (Carriage) — continued — the lesson game's playfield, and Rule 11 on screen

### ⭐⭐ THE LESSON GAME WAS NOT TOO HARD. IT WAS THE WRONG SHAPE.

Jake, 2026-09-10, watching a student on `learn2.html`: *"the game is a mess due to
the layout that's there. I don't know if we can find a happy inbetween or if we
need to transition full over to arcade view, but this is very definitely nigh
impossible for students."*

⚠️⚠️ **AN ASPECT RATIO, NOT A DIFFICULTY CURVE.** `learn2.html` gave Deadline
`width: 100%` of an **uncapped body** — measured **~2380x521** on his screen, a
**4.6:1** strip. `arcade.html`'s stage is **~816x581**, or **1.4:1**, because
`.wrap` caps at 1320px and two side columns take 440px of it. ⭐ **SO WORDS WERE
SPREAD ACROSS 2.9x THE HORIZONTAL DISTANCE A STUDENT SCANS IN THE ARCADE**, in a
strip less than half as tall.

⚠️ **AND EVERY NUMBER IN THE GAME IS DERIVED FROM THE PLAY CANVAS'S OWN `W`** —
lane positions, dome radii, spawn spread. `arcade.html`'s own comment records that
Round 91 shrank the dome radius *for looks*, silently ended the three-deep overlap
that gives the city six lives instead of three, and **it looked completely fine**.
The game was tuned against 816px and handed 2380.

⚠️⚠️ **AND THE OLD COMMENT SAID IT WAS FINE.** It claimed the mount was *"close to
arcade.html's #stage (78vh, 420px floor)"* — **true about the height, and the
height was never the part that mattered.** ⭐ **MATCHING ONE DIMENSION OF A
TWO-DIMENSIONAL PLAYFIELD IS NOT MATCHING IT.**

Jake was offered four options and chose **Option C**: constrained stage **plus**
the panels, keeping a slim lesson HUD. `learn2.html` now carries `arcade.html`'s
`.stage-grid` — same 1320px cap, same `200px / minmax(724px, 1fr) / 240px`, same
78vh, same two fold breakpoints, **values copied rather than reinvented**.

### ⚠️⚠️ RULE 11, VISIBLE IN A SCREENSHOT: 94% AND 95% AT THE SAME INSTANT

His top bar read **Acc: 94%**. The game's own footer read **95% accurate**. Same
moment, same screen, and **accuracy is the number a lesson is gated on**.

⭐ **THE FORMULAS WERE NEVER THE PROBLEM.** `game-shell.js`'s `netWPM()` and
`accuracyPct()` are character-for-character `learn.js`'s, deliberately, and its
header says so. ⚠️⚠️ **THE DENOMINATORS WERE.** This page's `netWPM()` divides by
`stepSeconds`, the LESSON's step clock, which starts when the run begins; the game
divides by its OWN elapsed clock, which starts when the countdown ends. **Two
clocks, therefore two speeds, and no formula change could ever have reconciled
them.**

⭐ Jake's ruling when offered three options: *"Keep them, but read them from the
game's numbers."* So `updateHUD()` now displays `rep.wpm` and `rep.acc`
**verbatim** — no second rounding, no fallback arithmetic — while a game is
mounted. ⚠️ **SET IN EXACTLY ONE PLACE AND CLEARED IN EXACTLY ONE PLACE**
(`destroyGameHandle()`, which every exit in the file already calls): a stale
override would show a finished game's frozen numbers over the next TYPED run,
**the same lie pointing the other way**.

### ⚠️ AND THE BUTTONS WERE SITTING ON THE GAUGES — THE ARCADE'S BUG, MIRRORED

`learn2.js` mounted Deadline with **no panels, no `barHost`, no gauge canvas**, so
`game-chrome.js` fell back to its floating bar and dropped PAUSE / SOUND OFF /
KEYS ON / DONE straight onto the in-canvas BANKED readout, and **there was no
radar at all** — which in the arcade is how a student sees what is coming.

⭐⭐ **THIS IS THE SAME DEFECT AS `arcade.html`'s `playFree()` EARLIER THE SAME DAY,
FROM THE OTHER SIDE** — which is precisely why the wiring is now **one shared
`panelOptionsFor()`** and not a list of options per page. `learn2.js` calls the
same function `arcade.html` does, with the same element ids. ⚠️ **DO NOT INLINE
THOSE OPTIONS.** An object literal in a 360KB page controller is unreachable by
any harness, and that is how the arcade's version survived eleven rounds behind a
green suite.

### The new harness, and what it is really guarding

`tests/lesson-game-layout-test.mjs` — 43 assertions, mutation-verified **six**
ways including reinstating the exact layout from Jake's screenshot.

⚠️⚠️ **WHAT IT GUARDS IS NOT PRETTINESS.** If the two pages lay Deadline out
differently then a lesson run and an arcade run are **not the same difficulty**,
and the premise printed on `arcade.html` — *"type the same run in School and see
whether the numbers line up"* — is void. ⭐ **AND THAT FAILURE IS INVISIBLE**: both
pages render, both games play, and only the numbers quietly stop meaning the same
thing. It is a text comparison of two stylesheets and it knows it; what it can do
is refuse to let the two grids differ, which is the only way the pixel difference
ever arises.

⚠️ **`learn2.js` JOINED `undefined-calls-test.mjs` THIS ROUND**, having never been
in it — **the single largest source file in the repo**, and Round 114 edited it in
four places. ⭐ The list's own instruction says *"if you extract a module, add it
here in the same commit"*, and **nobody ever wrote the same rule for a whole new
page controller**, which is how both `learn2.js` and `arcade.html` slipped through.
The rule is now: any new `.js` or any new page, same commit.

### ⚠️ AND THE SAME UNESCAPED-APOSTROPHE MISTAKE, TWICE IN ONE ROUND

Registering a harness with a description containing `that's` inside a
single-quoted JS string broke `run-all-tests.mjs` — for the **second** time this
round. ⭐ The first time it also **truncated the file to zero bytes**, because the
script opened it with mode `'w'` before the encode threw; the second time the
temp-file-then-`os.replace()` habit adopted after the first left the file intact
and the error was a clean `node --check` failure. ⚠️ **WRITE VIA A TEMP FILE, AND
ASSERT NO STRAIGHT APOSTROPHE BEFORE INSERTING PROSE INTO A QUOTED STRING.**

## Round 114 (Carriage) — continued — the run picker, and Deadline everywhere it makes sense

### ⚠️⚠️ THE RUN PICKER WAS BUILT, WIRED, AND COULD NOT FIRE FOR ONE SINGLE STUDENT

Jake, 2026-09-10: *"One kid left learn.html on the 4th run of a lesson, and it
kicked him back to the first run. There was no way to navigate to later runs he
had unlocked. That was supposed to be there... I do not understand why that's not
possible to implement."*

⭐ **IT WAS ENTIRELY POSSIBLE, AND HANDING IT BACK AS A DECISION WAS MY ERROR.**
Two causes, and neither piece was wrong on its own:

1. `maxReachableRunIdx()` refuses the shortcut when the stored `runCount` differs
   from the live run count — **correct**, because `lesson-gate.js` keys per-run
   mastery BY INDEX and a re-chunked lesson makes every stored index point at
   different text. But `attachGameSlot()` **appends** a Deadline run, so
   `learn2.html` counts one more run than `learn.html`, and ⭐ **EVERY PROGRESS
   RECORD THE PRODUCTION PAGE HAD EVER WRITTEN LOOKED LIKE A STALE ONE.**
   ⚠️ **A CORRECT GUARD, FIRING ON A DIFFERENCE THAT MEANT NOTHING** — for every
   student, on every lesson. Fixed by comparing the **typed** run count, the
   number that did not change, so a record means the same thing on both pages and
   a genuine lesson edit still trips the guard.
2. The opening run came from `firstOpenRunIdx()` alone, which advances only for a
   **mastered** run — `MASTERY_POINTS = 4`, banked at A🔥 = 2 and A = 1, with
   **B, C, D and F worth ZERO**. A child passing runs 1-4 with B's and C's — the
   ordinary case, the case the gates are tuned for — banks nothing and reopens at
   run 1 every visit. Now the **later** of furthest-mastered and furthest-reached.

⭐⭐ **SO THE TWO FEATURES JAKE ASKED FOR DISABLED EACH OTHER**, and all 94
harnesses were green throughout. ⚠️ **THIS DOES NOT REOPEN THE 2026-08-17 RULING**
(*"they should restart it — not start at the last word"*): a run still starts at
character zero, and every earlier run stays one click away.

⭐ The arithmetic now lives in **`run-picker.js`** — pure, no DOM — with
`tests/run-picker-test.mjs` (26 assertions) built from the record shape
`recordRunOutcome()` really writes. ⚠️ **PART C STOPS THE LAZY FIX**: deleting the
staleness guard makes Part A pass and is worse than the bug. Mutation-verified
three ways. ⚠️ The module is shared on purpose — §11 says one of `learn.js` /
`learn2.js` gets deleted, and this answer must survive either outcome.

### ⭐⭐ DEADLINE NOW REPLACES THE FINAL RUN IN 46 OF 47 LESSONS — JAKE'S RULING

Jake, 2026-09-10: *"I don't really care what the last guy said... I want deadline
to replace the final run at the end of lessons anywhere that it makes sense. Give
me some well defined options."* Four were offered; he chose **Option 1 — pace
from the lesson, grade on accuracy only** — and **kept the 4-key floor**.

⚠️⚠️ **THE PACE AND THE GRADE ARE TWO DIFFERENT NUMBERS, AND ONE LINE HAD
CONFLATED THEM.** Deadline needs a WPM figure to decide **how fast words fall**; a
lesson's `minWPM` is a figure a student must **beat to pass**. The guard read
`if (!g || g.minWPM == null) return runs;` — and `run-grade.js` returns a null
`minWPM` for every `DRILL_TYPE` deliberately, because speed on random letter
groups measures nothing. ⭐ **SO EVERY LESSON ENDING IN A DRILL GOT NO GAME AT
ALL: 15 of 47, being all of Units 1, 2 and 5** — exactly the "more than 4 keys
but not passages" case, and where most of a middle school sits.

⚠️ **`missionConfigFromRun()` ALREADY DID THE RIGHT THING AND NEEDED NO EDIT** —
it falls back to `lessonGates.minWPM` when the run's own gate is null. The pace
source existed all along; one guard upstream meant it was never reached.

⚠️⚠️ **THE REPLACED RUN KEEPS ITS ORIGINAL `type`, AND THAT IS LOAD-BEARING FOR
THE GRADE.** `gatesForRun()` reads the type, drill types stay in `DRILL_TYPES`, so
a replaced drill is still graded on **accuracy alone** — exactly as the typed
drill it replaces. **Stamping a prose type on a drill run, or inventing a new one,
would turn every Unit 1 and 2 lesson into a speed test it is not today and would
start failing children who pass now.** That is Option 2, offered and declined.

⚠️ **AND A DRILL GAME STILL CANNOT BE PASSED BY DOING NOTHING.** A student who
types nothing leaks every target, and `accuracyPct(0)` is **100 by definition** —
which on an accuracy-only run would be an A🔥 for an empty screen.
`finishGameStep()` gates on `rep.quotaMet`, so a lost game is an **unfinished**
run. ⚠️ **DO NOT REMOVE THAT GATE.**

⭐ The judgement is now **`game-slot.js`** — pure, returning a plan and mutating
nothing — with `tests/game-slot-test.mjs` (83 assertions) driving the real
`planGameSlot()` and the real `gatesForRun()` over all 47 authored lessons.
⚠️ **PART B ASSERTS UNIT BY UNIT, NOT AS A TOTAL**: "46 of 47" reads the same
whether the misses are scattered or three whole units, and those need opposite
responses. Mutation-verified four ways, including the shipped guard (which
reproduces 15 refusals exactly) and a silent slide into Option 2.

⚠️ **AND THE DEDUPE THAT CAME WITH IT.** Wiring this in briefly left
`GAME_MIN_KEYS` and `PROSE_TYPES` in **two** files, plus a duplicated key-floor
check — a Rule 9 break created by the fix. Collapsed in the same edit.

### ⚠️ AND I DESTROYED `run-all-tests.mjs` MID-SESSION, WHICH IS WORTH RECORDING

A script opened it with `open(p, 'w')` — which **truncates before anything is
written** — then threw a `UnicodeEncodeError` on a lone surrogate (`\ud83d\udd25`
written as two escapes rather than `\U0001F525`). The file was left **empty**, and
the retry read the empty file and wrote it back.
⚠️⚠️ **THE SYMPTOM WAS THE SUITE REPORTING NOTHING AT ALL AND EXITING 0** — an
empty module is valid, so `node --check` passed and every "no failures" reading
was a file with no tests in it. Restored from Jake's upload and re-applied.
⭐ **WRITE VIA A TEMP FILE AND `os.replace()`**, which is what saved `CHANGELOG.md`
from the identical crash twenty minutes later.

## Round 114 (Carriage) — 2026-09-10 — the arcade page, and a harness defending a bug

### ⚠️⚠️ THE HARNESS WRITTEN TO PIN THIS ROUND'S MAIN DEFECT PASSED WHILE THE DEFECT WAS STILL THERE

Jake, on a free-play Deadline run: *"you can see that there are no active
consoles on deadline."* The panels were never missing — `drawRadar()`,
`drawThreatBoard()` and `drawGauges()` have carried 141 assertions since Round
99. **`playFree()` never called them.** It listed a spread of console options for
`shatter`, a spread for `escape`, and nothing for `deadline`.

⚠️ **NOTHING REPORTED A FAULT, BECAUSE AN ABSENT OPTION IS A LEGAL OPTION** —
every panel is absent-safe for `learn.js`'s benefit. ⭐ **THE FAILURE MODE OF AN
ABSENT-SAFE CONTRACT IS A BLANK PANEL AND A GREEN SUITE.**

Part I's first draft asserted that `playFree()`'s source held `barHost:` and
`gaugeCanvas:` once apiece. Reinstating the exact shipped bug — the options moved
back inside the `shatter` spread — left both counts at one and **all 185
assertions passed.** ⚠️⚠️ **THE PROPERTY IS "WHICH GAMES RECEIVE A CONSOLE",
WHICH IS CONTROL FLOW, AND A REGEX OVER SOURCE TEXT CANNOT SEE CONTROL FLOW.**

⭐ **FIFTH BADLY-AIMED ASSERTION IN THAT FILE'S HISTORY AND THE ONLY DANGEROUS
ONE.** The other four went RED on correct code, which is loud. This went GREEN on
broken code, and would have shipped a false claim of coverage.

⭐ **THE FIX WAS TO MAKE THE WIRING A VALUE.** It was an object literal inside a
page that imports `firebase-config.js`, so nothing could import it. `panelOptionsFor()`
in `game-names.js` is now a pure function over the registry and Part I calls it
for every id in `GAME_ORDER`. ⚠️ Same move `escape-board.js` made before the
camper bug was testable: **when something cannot be tested, that is a fact about
the shape of the code.** Mutation-verified seven ways.

### ⚠️⚠️ AND A SECOND GREEN ASSERTION KEPT A FINISHED GAME UNREACHABLE FOR ELEVEN ROUNDS

Jake: *"Shatter is theoretically made, but not available in the game drop down."*
`game-names.js` carried `unbuilt: true` with a comment reading "NOT BUILT YET".
Round 103 built the view; 106 and 109 took it to v1.2.0 with both panels wired.
`fillGames()` skips the flag, so the option was simply absent.

⚠️ **`game-assumptions-test.mjs` ASSERTED `unbuilt === true` AND WAS GREEN THE
WHOLE TIME.** ⭐ **THE FAULT IS THE SHAPE, NOT THE VALUE: it pinned a fact about
the WORLD as though it were a fact about the DESIGN.** Facts about the world go
stale on their own and the harness then holds the stale one in place. Now derived
from whether each view exists on disk; needs no edit when a fourth game arrives.

⚠️ **PORTABLE RULE: AN ASSERTION WHOSE SUBJECT IS A FACT ABOUT THE WORLD MUST
DERIVE THAT FACT, NEVER RESTATE IT.**

### Done this round

* **Deadline gets its console on the free-play path.** Both launch paths now
  delegate to `panelOptionsFor()`; ⚠️ Part I asserts **neither path names a canvas
  option itself**, which is the strongest available form — an absence.
* **Shatter reaches the picker.** `unbuilt` cleared.
* **The dead space below the monster queue is gone.** Jake: *"There's also dead
  space below the incoming monsters row."* It was `#threat-canvas`, a fixed 104px
  box only Deadline is handed, empty on the other two games. Collapsed with
  `display:none` — ⚠️ **NOT a zero height**: `fitCanvas()` measures
  `getBoundingClientRect()`, and a 0px canvas is a live element whose draws
  resolve to nothing, which is a blank panel that costs frames.
* ⭐ **THE RECLAIMED HEIGHT PAYS FOR A FIFTH CREATURE**, so the extra row is
  funded by the fix rather than taken from the extra-life tip.
* ⚠️⚠️ **AND THE ROW COUNT WAS IN TWO FILES.** `drawWavePreview()` sliced to a
  literal 4 while `game-escape.js` called `upcoming(4)`, agreeing by luck.
  Raising the view alone would have changed **nothing on screen** and read as a
  deploy that did not take — Round 113's finding in a new costume. ⭐ **THE VIEW
  SAYS HOW MANY IT CAN OFFER; THE PANEL SAYS HOW MANY FIT.** That also fixed a
  real overflow: at 200px the literal drew to 207px inside a 200px canvas.
  `drawWavePreview()` had **no assertions at all** before this round.
* **The picker label drops "— just for fun".** Jake: *"On this panel, they're all
  for fun."* It came from `assessed`, a **capability** flag, and nothing here
  carries a grade. ⚠️ **DO NOT DERIVE A LABEL FROM `assessed` AGAIN** — when the
  wiring lands, what changes is whether a RUN is graded, which `isFreePlay()`
  already computes.
* **`arcade.html`'s header read v3.7.0 while its constant read 3.13.0** — twelve
  rounds. ⚠️ Round 98 found the same drift, fixed that instance by hand, and wrote
  the gap into a comment: *"the one file its own harness does not check both
  halves of."* ⭐ **A GAP DESCRIBED IN A COMMENT IS AN OPEN GAP.**
  `arcade-versions-test.mjs` now pins it.
* **`arcade.html` joins `undefined-calls-test.mjs`** — ~1,300 lines of inline
  script, the largest after `index.html`, never in that list. Its instruction
  covered extracted MODULES and nobody wrote the same rule for a new PAGE.
* **`game-names.js` joins the arcade build panel.** It stopped being a list of
  strings; a wrong answer in `panelOptionsFor()` is a blank panel with no error.

### ⚠️ Two changes Jake did not ask for — flagged for veto

* **The `<h1>` always read DEADLINE.** True while Deadline was the only game, a
  lie from Round 103: a student playing Escape Key read one name in the dropdown
  and another under the frame. Now `titleOf(g.id)`.
* ⚠️⚠️ **THE STANDING NOTE SAID SOMETHING FALSE ABOUT BANKED TIME.** It read
  *"your time, score and grade don't count toward your lessons"* — but
  `flushArcadeSeconds()` writes to `typing_logs` and the ledger, so the time has
  counted since Round 102, **and the gates panel above it already said so.** Two
  records of one claim on one screen, disagreeing — Rule 9 in the copy rather
  than the code. ⚠️ **DELETED, NOT CORRECTED**; `savedNote()` is the one writer
  and both gate panels call it. The lesson path never carried such a line at all,
  and a student on a graded run is the likeliest to assume it counts.

### ⚠️ Environment: nine of ten suite failures were a missing `npm install`

The pristine upload reports **10 failing of 93**; after installing the declared
`devDependencies` (`acorn`, `acorn-walk`, `jsdom`, `@xmldom/xmldom`, `jszip`),
**1 of 93.** ⚠️⚠️ **RUN `npm install` BEFORE BELIEVING A FAILURE COUNT** — a fresh
container has no `node_modules`, and nine `ERR_MODULE_NOT_FOUND` harnesses look
exactly like nine broken ones.

⚠️ **`package.json` SHIPS BYTE-IDENTICAL TO THE UPLOAD, DELIBERATELY.** `npm
install` rewrote it twice over — bumped every dependency range, and un-escaped the
unicode in the `//` comment arrays (`\u26a0\u26a0` → literal `⚠⚠`). Neither is
this round's change. **Check `package.json` against the upload on any round that
runs npm.**

### ⚠️ Left alone on purpose

`guest-merge-test.mjs` — 7 assertions, Part D only, all cascading from one that
finds zero stored records while Parts A–C pass **including** *"a guest's records
are kept, and handed over."* That points at stale harness setup rather than a live
merge bug, **but it was not confirmed.** ⚠️ It touches student time, which is Rule
11 territory, so it gets its own round rather than a guess at the end of this one.

### ⚠️⚠️ THE KAIJU LEAN — THE SAME SENTENCE FROM JAKE, TWICE, AND TWO BUGS THAT CANCELLED

Jake, 2026-09-10: *"Notice that the Kaiju leans back to peek in if he enters from
the right. He should lean forward (like he does on the left)."* ⚠️ **HE HAD
REPORTED THIS BEFORE ROUND 112, WHICH SHIPPED A FIX FOR IT.**

Round 112 was right about what it changed. `drawPixelSprite()` applies
`scale(-1, 1)` before rotating, which mirrors the ANGLE as well as the sprite, so
one call leaned the left kaiju in and the right one out; it made the angle
screen-space by negating it inside the draw call.

⭐⭐ **BUT THE MIRROR HAD BEEN CANCELLING A SECOND ERROR.** The call site passed a
FIXED `lean = 0.5`, and a lean that points along the direction of travel is `+0.5`
from the left edge and `-0.5` from the right. While the mirror was flipping the
angle, the flip and the lean were correlated — both derive from `dir` — so the
wrong constant came out looking right on both edges. **Removing the mirror left
the constant naked.**

⚠️ **SO ROUND 112'S REPORT OF SUCCESS WAS TRUE OF THE CODE AND FALSE OF THE
SCREEN.** ⭐ **AND THE TELL WAS THREE LINES ABOVE THE BUG**: the blast tilt already
read `mine.dir < 0 ? -0.45 : 0.45`, signed by direction, because that one had been
got right. Two angles in one block, one signed and one not, and only the unsigned
one was wrong.

⭐ Fixed by extracting `peekStaging(kind, dir)` into `game-draw.js` — pure, with
`tests/escape-peek-test.mjs` (21 assertions) behind it. ⚠️ **THE HARNESS
ACCUMULATES THE REAL 2x3 CANVAS TRANSFORM** and asks where the top of the sprite
lands, because an angle whose correctness depends on a `scale()` two files away
cannot be settled by reading either file. Mutation-verified against both the
fixed constant and the removal of Round 112's negation.

⚠️⚠️ **AND TWO DRAFTS OF THAT HARNESS WERE WRONG BEFORE IT WORKED, BOTH BY
MEASURING THE ARTWORK INSTEAD OF THE TRANSFORM.** The kaiju is not left-right
symmetric, so mirroring moves the average x of any horizontal band on its own;
and baseline-subtracting fixed the sign but not the magnitude, because the bands
are chosen from post-rotation screen y and the two readings were not measuring the
same pixels. ⭐ It now draws a **symmetric probe bar**, whose expected skew is
computable by hand — 11.5px at 0.5 rad — and measures 10.1px. ⚠️ **DO NOT
"IMPROVE" IT BY USING THE REAL SPRITE. That is the mistake, twice.**

### ⭐ THE DOCUMENTATION IS ONE README AND ONE HANDOFF

Jake, 2026-09-10: *"you made specific handoffs and readmes for your work — that
ends up being dozens of documents. I'd much rather you clean up the documentation
that's there... Otherwise it gets superconfusing for me — no idea what it does for
future yous."*

⚠️⚠️ **AND §9's FIRST ROW HAD BEEN LYING ABOUT IT SINCE ROUND 23**: it read *"this
file — the only handoff"* while the same table listed three siblings four rows
below, plus `INTEGRATION.md` and `NEXT-STEPS.md` doing a handoff's job under other
names. `HANDOFF-games.md`, `HANDOFF-learn2.md`, `INTEGRATION.md` and
`NEXT-STEPS.md` are now **§§10–13 of `HANDOFF.md`**, appended **verbatim** —
every warning in them was paid for by a defect and a merge is not a licence to
edit history. `README-games.md` is Appendix A of `README.md`.
⚠️ **DO NOT CREATE `HANDOFF-<anything>.md` OR `README-<anything>.md` AGAIN.** A
round's handoff is a new numbered section; a new area gets an appendix.
⭐ `docs-vs-repo-test.mjs` reported the three Round 114 docs as unlisted before
they were folded in, which is the harness making Jake's point mechanically.

### ⚠️⚠️ learn2.html — BOTH REQUESTED FEATURES ARE BUILT AND NEITHER CAN FIRE. NOT FIXED; NEEDS A RULING

Jake, 2026-09-10: *"I had some students do learn2.html today, and it didn't do
either of the two things I asked for."* ⭐ **BOTH ARE PRESENT IN `learn2.js` AND
FULLY WIRED.** Investigated against the real 47-lesson corpus
(`tests/fixtures/lessons-export.json`) rather than by reading, and each has a
specific reason it cannot reach a student. **Neither is fixed in this round** —
both decide whether children pass lessons. See ROADMAP 114c and 114d.

1. **The Deadline lesson gate never fires for Units 1, 2 or 5** — 14 of 47
   lessons, and where most of the school lives. `attachGameSlot()` returns early
   unless `gatesForRun()` yields a non-null `minWPM`, and every one of those
   lessons ends on `key_random`, which is in `DRILL_TYPES` and is therefore
   accuracy-only by design. ⚠️ **THAT IS EXACTLY JAKE'S "REPLACING WHEN THERE ARE
   MORE THAN 4 KEYS BUT NOT PASSAGES" CASE.** Corpus result: 28 append, 4 replace,
   14 blocked by the gate, 1 blocked by the key floor.
2. **The run picker is dead for every student who has prior progress.**
   `maxReachableRunIdx()` refuses the shortcut when the stored `runCount` differs
   from `currentRuns.length` — correct on its own terms — but `attachGameSlot()`
   **changes `currentRuns.length`**, so every record written on `learn.html`
   is stale on `learn2.html` and the picker offers run 1 only. ⭐ **THE TWO
   FEATURES DISABLE EACH OTHER**, and the previous round's own note called this
   "correct, not a bug" for Unit 7 without noticing it generalises to every
   lesson and every student. ⚠️ Jake's kid was on `learn.html`, which has no
   picker at all — both facts are true at once.

## Round 113 (Bar-Let) — 2026-09-10 — the handoff, and the rules note

### ⚠️⚠️ THE BUG REPORT WAS AGAINST A BUILD TWO VERSIONS OLD

Jake: *"arcade.html still shows the finger lessons when all the words is chosen.
I've asked for that to be fixed three times now."* ⭐ **HIS BUILD PANEL READ
v3.11.0.** The fix shipped in **v3.12.0** (Round 112), which also renames the row
to SPEED and offers up to 100 WPM.

⚠️⚠️ **THAT IS NOT A DEFENCE, IT IS A PROCESS FAILURE ON MY SIDE.** I shipped
three zips in a row without ever saying which version number to expect on the
panel, so there was no cheap way to tell "not applied" from "not fixed" — and the
difference is invisible from the outside. ⭐ **EVERY DELIVERY FROM HERE STATES THE
EXPECTED `arcade vX.Y.Z`, AND EVERY BUG REPORT STARTS BY READING IT.** Written
into HANDOFF's START HERE.

### Done this round

* `firestore.rules` note removed from the build panel, at Jake's request.
  ⚠️ **THE REASONING IS KEPT AS A COMMENT** — the rules are deployed by hand, so
  the repo copy and the live one are different objects and a version row here
  would imply otherwise. ⚠️ **DO NOT ADD A RULES ROW.** ⭐ And the note was
  addressed to nobody this panel serves: it exists for a student or teacher
  reading numbers off a classroom screen, and the one person who deploys rules
  already knows how.
* **HANDOFF's START HERE rewritten** — four rounds stale. It now leads with the
  five rules this whole conversation paid for rather than a round-by-round diary.
* A stale comment in `applyGameMode()` claiming the LEVEL row still sets the pace
  at `full`. It did when written; Round 112's SPEED row took that job.

### ⚠️⚠️ AND A GAP FOUND WHILE FIXING THE HANDOFF

`docs-vs-repo-test.mjs` verifies HANDOFF's stamps list against `versions.js`'s
registry — and **none of the twelve arcade modules are in that registry**, so all
twelve report "no readable version stamp; skipped" and the check passes
**vacuously**. ⭐ **IT IS THE SAME SHAPE AS EVERY OTHER DEAD SEAM THIS PROJECT HAS
FOUND**: a check at one end with nothing to compare against at the other.

⚠️ The numbers are not unchecked — `arcade-versions-test.mjs` verifies each
arcade file's header against its constant. But the *document* is not. ⚠️ **THE FIX
IS TO ADD THE ARCADE MODULES TO `versions.js`, NOT TO WRITE A THIRD LIST.** Left
open deliberately rather than done hastily at the end of a long session.

**ALL 93 HARNESSES PASS.** ⚠️⚠️ **NOT BROWSER-VERIFIED.**

## Round 112 (Bar-Let) — 2026-09-10 — ⚠️⚠️ THE LAB IS TORCHED, and the top bar with it

### ⚠️⚠️⚠️ `tools/game-lab.html` IS DELETED. THE LAB IS `arcade.html?lab=1`.

Jake: *"finding a bug in one is not helpful if the other is running a different
instance of the game. And if that's not possible, then just torch game lab,
because I don't have time to test both, and I'd rather test what kids see."*

⭐ **THE EVIDENCE IS THE LAST FOUR ROUNDS.** The control bar landing on the
keyboard, the gauges drawing nothing, the panel column too short for its rows,
the tip with no space — **every one was a LAYOUT fault, every one was invisible
on the bench because the bench had its own layout, and every one had to be found
by Jake on the live page.** ⚠️ A SEPARATE BENCH DOES NOT HALVE THE TESTING; IT
DOUBLES IT AND TRUSTS THE WRONG HALF.

The lab's controls now live on the arcade page behind `?lab=1`: same page, same
mount, same CSS, same instance. ⚠️⚠️ **THE FLAG MAY ONLY EVER ADD CONTROLS.** The
moment it changes a layout, a default or a code path, the two instances have
diverged again and the rule is undone. The gate override is applied at the same
seam the student's own speed choice uses, so a bug reproduced under `?lab=1` is a
bug in the code the student runs.

---

### ⚠️ THE KAIJU LEANED OUT OF THE BOARD FROM THE RIGHT

`scale(-1, 1)` mirrors the rotation too, so the identical call leaned the
left-hand kaiju correctly in and the right-hand one backwards out. ⭐ **NEGATED
INSIDE `drawPixelSprite()`, NOT AT THE CALL SITES** — every caller now means the
same thing by a positive angle, so the next one cannot inherit it.

### ⚠️⚠️ THE EXTRA-LIFE TIP WAS CORRECTLY DECIDING IT HAD NO ROOM

...in a panel that was two-thirds empty. `rowH` came from the whole remaining
height, so four queue rows expanded to fill the panel and the guard on the tip
was always false. ⭐ **SAME SHAPE AS THE KEYBOARD STRIP: A FIXED BLOCK MUST LEAVE
THE BUDGET BEFORE A FLEXIBLE ONE IS SIZED**, or the flexible one takes all of it.

### ⭐ NO MORE TOP BAR — THE BOARD TOOK THE 54px

Every number it carried is already on the console to the right or the panel to
the left. ⚠️⚠️ **EVERY NUMBER WAS ON SCREEN TWICE, IN TWO VISUAL LANGUAGES**, and
the student had to work out whether they agreed. The Pac-Man lives were a third
language besides, next to a console that counts LIVES in words. ⚠️ **DO NOT
RE-ADD A HUD** — if a number is missing it belongs in `drawGauges()`, which all
three games share. ⚠️ The score is not lost: the result panel reports it at the
end, which is when it means anything.

### ⭐ DEADLINE CAN PICK THE WORD POOL

⚠️ `assessed` decides whether a game **can** be graded, not whether **this run
is**. Gating the WORDS row on it meant Deadline could only ever be played against
a lesson run — right for the graded path, wrong for the arcade, and the arcade is
most of what this page does. ⚠️ A lesson-scoped Deadline run is still the graded
one and still gets the comparison table; only `full` opts out, and it opts out of
the grade too, because there is no gate to compare a whole-library pool against.

### ⭐ AT `full`, LEVEL BECOMES SPEED — UP TO 100 WPM

⚠️ It was incoherent: at `full` the level no longer decided the letters, so the
only thing it still did was set the pace, while calling itself LEVEL and listing
lesson names. ⚠️ **100, NOT 35** — the lesson gates top out far below where a
third of the school already lives, and capping them at a lesson's pace makes the
pool choice pointless for exactly the students it exists for.

**ALL 93 HARNESSES PASS.** ⚠️⚠️ **NOT BROWSER-VERIFIED.**

## Round 111 (Bar-Let) — 2026-09-10 — standing still stops working, and the mouse is optional

### ⚠️⚠️ THE KAIJU TRAIN AND THE SAFE IDLE WERE ONE BUG

Jake: *"Creatures are pretty much always spawning on the same rows/columns, so
you'll just have a train of Kaiju. I was able to sit still for multiple turns
without having to do anything."*

⭐ **A UNIFORMLY RANDOM LANE IS RANDOM ABOUT THE BOARD AND SAYS NOTHING ABOUT THE
PLAYER.** It happily stacks three kaiju into one row — the train — while leaving
the student's own row untouched for a minute. ⚠️ **AND A TYPING GAME WHERE
STANDING STILL IS SAFE HAS AN IDLE STRATEGY**, which is the one thing an arcade
graded on time cannot afford.

⭐ **THE LANE IS NOW CHOSEN, NOT ROLLED**: if nothing currently threatens the
student, the new creature takes their row (kaiju) or column (spider). If something
already does, it takes a lane **not already covered**, so pressure spreads instead
of piling up. ⚠️ It never spawns on top of them — entry is at the edge and the
peek still costs a step, so there is always a turn to move.

⚠️ **THREAT IS AXIS-SHAPED, BECAUSE THE CREATURES ARE.** A kaiju two rows away
threatens nobody. ⚠️ A peeking or webbed creature does not count either — it
cannot act this turn, so counting it would let the student idle behind it.

Measured: longest safe idle **5 steps**, and **zero** boards with three kaiju in a
row.

### ⭐ "SHIELDS" IS "LIVES"

⚠️ Right for Deadline too — a frog on a grid has no shields, and "lives" is a word
every twelve-year-old already owns. ⚠️ **THE FIELD KEEPS `shieldsLeft`**, because
`game-shell.js`'s counter is called that, and renaming a number in one file to
match a label in another is how two names for one thing get started.

### ⭐ THE PANEL EXPLAINS THE EXTRA LIFE

⚠️ It is the **only rule in the game that rewards approaching something**, and
every instinct the other two creatures teach says run. A student who never learns
it never gets a life back. ⚠️ Drawn only when there is room, and wrapped **by
measurement** — the panel is 210px on the page and 230 on the bench, and a
hardcoded wrap is exactly how "when the board clears" got clipped last round.

### ⭐ THE WHOLE RUN IS REACHABLE FROM THE HOME ROW

Enter starts, Enter plays again, Escape pauses, Enter or Escape resumes.

⚠️⚠️ **THE START HANDLER USED TO REMOVE ITSELF AT COUNTDOWN**, so Enter worked
exactly once per mount and every restart needed the mouse. ⭐ **THE MOUSE IS A
POSTURE PROBLEM, NOT A CONVENIENCE ONE**: every reach for it takes a hand off the
home row, which is the one habit this whole app exists to build. ⚠️ **SPACE
RESUMES NOTHING** — it is a live typing key in all three games, and unpausing with
it would fire a keystroke into the run you just came back to.

---

### ⚠️⚠️⚠️ `queue-owner-test.mjs` WAS A TIME BOMB, AND I ALMOST FILED IT AS SOMEONE ELSE'S

It pinned `const TODAY = '2026-08-20'`, and `session-log.js` drops records older
than `STALE_DAYS` (21) on load. ⭐ **THE HARNESS PASSED FOR EXACTLY TWENTY-ONE
DAYS AND THEN FAILED FOREVER**, with nothing in the app changed: every record it
queued was stale on arrival, and `sessionLogPending()` correctly answered 0.

⚠️⚠️ **A TIME BOMB IS THE WORST KIND OF RED TEST** — it fails long after the
commit that armed it, it fails on an untouched repo, and so it reads exactly like
a pre-existing defect for somebody else. **That is precisely how Rounds 102–104
carried nine `jsdom` failures forward without reading one error**, and last round
I wrote it up as "not from this round" myself. ⭐ Reading the assertion took two
minutes.

⚠️ **ANY FIXTURE DATE IN THIS SUITE MUST BE DERIVED FROM `Date.now()`.** The
staleness rule is real and the harness has to live inside it.

**ALL 93 HARNESSES PASS** — genuinely, for the first time in several rounds.
⚠️⚠️ **NOT BROWSER-VERIFIED.**

## Round 110 (Bar-Let) — 2026-09-10 — repeats, dead seams, and a board that could trap you

### ⚠️⚠️ THE SAME EIGHT WORDS, THIRTY TIMES

Jake: *"the words are all repeated multiple times on the same frame. There
shouldn't really be any repeats with a pool of 200 words."*

⭐ **`wordAvoiding()` ONLY EVER COMPARED FIRST CHARACTERS.** Two cells holding
`into` never violated the adjacency rule, so nothing stopped six of them — and
with 199 words available the board still looked like it had eight.

⚠️ **THE TWO RULES ARE DIFFERENT AND BOTH ARE NEEDED**: first characters must
differ among NEIGHBOURS so a direction is choosable; whole words must differ
across the WHOLE BOARD so it reads as thirty things. Measured after: **0
duplicates**, 20 seeds × 30 steps.

⚠️ Uniqueness is best-effort and falls back, because `MIN_POOL` is 24 and the
board has 30 cells. ⭐ **PASS 2 DROPS UNIQUENESS BEFORE IT DROPS THE FIRST-CHARACTER
RULE** — a duplicate is untidy; two neighbours sharing a first letter makes the
board unchoosable.

### ⚠️⚠️ AND THAT CHANGE EXPOSED A GAME-STOPPING BUG

Shifting the random stream revealed that **all four of a student's exits could be
ashed at once**. ⭐ **ALIVE, UNTHREATENED, AND UNABLE TO TYPE ANYTHING FOR FIVE
STEPS.** A game that simply stops is worse than one that kills you. `ash()` now
refuses the player's LAST exit — ⚠️ only the last: ashing three of four is exactly
the pressure the kaiju exists to apply.

### ⚠️⚠️ THREE DEAD SEAMS, ALL THE SAME SHAPE

1. **`barHost` was accepted by both views and passed to nobody**, so the control
   bar fell back to its floating overlay and landed on the keyboard.
2. **`minutes` was handed `{dailySeconds, weeklySeconds}`; `drawGauges()` reads
   `todayClock`/`weekClock`.** Both undefined, so it correctly drew nothing —
   ⭐ NO ERROR, NO WARNING, JUST AN ABSENT PANEL SECTION.
3. **The peek existed in the rules since Round 107 and nowhere on screen.** The
   view drew creatures at full position throughout, so the telegraph was a wasted
   turn — exactly what Jake saw.

⚠️⚠️ **ALL THREE ARE THE SHAPE THIS PROJECT KEEPS FINDING**: an option that exists
at one end with nothing consuming it at the other, like Escape Key's dead
per-second tick and the pool provider the board ignored. ⭐ **WHEN A VIEW ACCEPTS
AN OPTION, GREP FOR WHERE IT IS USED BEFORE BELIEVING IT WORKS.**

### The panel, restaged

Timing line **above** the creature at full panel width (it was truncated because
it shared a 210px row with a sprite and a name), **four** rows, and the freed
space on the right now carries a **movement glyph** — up/down for the spider,
left/right for the kaiju, a target for the hunter. ⚠️ It says HOW, never WHERE: an
axis is a rule about the creature; an edge is a fact about this arrival, and
giving that away removes the read-the-board skill.

### The peek, staged

Kaiju leans 62% out with a head tilt; spider pokes 28% in — head and eyes, no
legs; the hunter gets an announcement, since it arrives at a corner and has no
axis to lean along. All faded, so a leaning creature never reads as an arrived one.

### ⭐ THE BENCH MIRRORS THE PAGE NOW

Three columns, `#controls-col` as the bar host, all three games with both flanks,
and clocks that climb. ⚠️⚠️ **A BENCH THAT DIFFERS FROM THE PAGE CANNOT REPRODUCE
THE PAGE'S BUGS** — the bar on the keyboard, the empty gauges, the short panel
column were all LAYOUT faults, and a bench with a different layout was
structurally unable to show any of them. ⚠️ Its fake clocks now MOVE: a fake that
sits still is indistinguishable from a dead seam.

### ⚠️ `queue-owner-test.mjs` IS RED AND IT IS NOT FROM THIS ROUND

It fails **identically on an untouched copy of the repo**, and `session-log.js` is
byte-identical. ⚠️⚠️ **BUT NOTE WHAT THAT CONTROL DOES AND DOES NOT RULE OUT** —
Round 103 called nine failures "verified identical on an untouched copy" when the
copy shared the missing packages. This one rules out **my source changes**. It does
NOT rule out the environment or the clock, and the test builds ISO timestamps from
dates, so a UTC day boundary is the first thing to check. **Read the assertions
before assuming.**

**92 of 93 pass.**  ⚠️⚠️ **NOT BROWSER-VERIFIED.**

## Round 109 (Bar-Let) — 2026-09-09 — the beam was a lie, and Shatter gets its panels

### ⚠️⚠️⚠️ THE KAIJU BEAM WAS AN ANIMATION OF A RULE THE BOARD DOES NOT HAVE

Jake reported three symptoms and they were all one defect: *"the kaiju zapped all
the way to me (two squares straight down), but it x'd out the next square"*,
*"zapped above and below, but with no beam"*, and *"the beam only appeared when I
was within a column, and it seemed to have no effect beyond the visual."*

⭐ **THE VIEW DREW A BEAM FROM ANY KAIJU THAT SHARED THE PLAYER'S ROW OR COLUMN,
AIMED AT THE PLAYER, WITH NO CONNECTION TO THE ZAP THE BOARD ACTUALLY FIRED.** Two
systems describing one event, neither reading the other. Every symptom follows:
the beam pointed at a cell nobody ashed, the real one-square zap had no beam
because the kaiju was not in line, and the visual did nothing because it was never
attached to anything.

⚠️⚠️ **IT SURVIVED THE ROUND 107 RULES REWRITE BECAUSE I REPLACED THE BOARD AND
LEFT THE VIEW'S GUESS IN PLACE.** The old `firing` block predated the spec and
nothing made it fail — no harness draws.

⭐ **THE BEAM IS NOW A `blast` EVENT AND NOTHING ELSE.** One square, in the
direction the board fired, ending on the cell the board ashed. The beam and the X
are two renderings of one event and cannot point at different squares.

---

### ⭐ THE TEAR-FREE WORD IS ON THE PLAYER, ON THE WEB, ON A WHITE PLATE

Jake: *"It should appear on my square, on a white box, on a web, on me. That way
typing it literally frees me."*

It sat above the board. ⚠️ **THAT IS NOT A PLACEMENT PROBLEM, IT IS A MEANING
PROBLEM.** A word floating over the board is an instruction from the game; a word
stamped on the web holding you is the thing you are typing your way out of — and
the second needs no explaining, which is the entire point. White plate, not the
dark one every other label uses: it is the one moment the board has a single
correct answer.

---

### ⚠️⚠️ TWO CLOCKS, AND CONFLATING THEM IS WHY THE TIMER NEVER STOPPED

Jake: *"I've let the game run the whole time I've been typing this, and it keeps
counting time. Like library, it should only count when I'm typing."*

⭐ **HE IS RIGHT ABOUT THE BANKED CLOCK AND `game-shell.js` IS RIGHT ABOUT THE
GRADED ONE, AND THEY ARE NOT THE SAME NUMBER.** GameClock's header forbids an idle
timer for a reason that still holds: an idle-aware WPM divides characters by only
the seconds spent typing them and reports 45 for a student producing 15.

So the idle gate is on the **banking path only**. `d.report()` is untouched.
⚠️ **DO NOT "SIMPLIFY" THIS BY WIRING `d.pause()` TO THE IDLE TIMER** — that is
the exact thing the shell forbids, and it would inflate every WPM the game
reports. Three seconds, and it is `learn.js`'s `LEARN_IDLE_THRESHOLD`, not a new
number. Both Escape Key and Shatter.

---

### Shatter joins the page

**Right panel** reuses `drawGauges()` rather than growing a third console — ⭐ the
ship's **lives** are Deadline's shields under a different word.

**Left panel** is a radar over a warp meter, and ⚠️⚠️ **THE TWO HALVES ARE
DELIBERATELY UNEQUAL.** Jake: *"It's just window dressing - nothing of importance.
Only the 'Can I warp yet?' bar is important."* The radar sees rocks still outside
the ring and labels none of them. ⚠️ A future round that makes it readable has
turned window dressing into a second place to look during play.

⭐ **WARPS STACK TO THREE**, and the hoarding is the mechanic rather than a side
effect: a single-charge meter makes warping strictly correct the instant it fills,
so there is nothing to weigh. Spending one now costs the third one later. ⚠️ Capped
— uncapped charge would let a patient student bank twenty and be untouchable.
⚠️ Spending one leaves the rest; zeroing the stack would throw away what they
saved.

---

### ⭐ ESCAPE PAUSES ANY GAME, AND IT LIVES IN THE CHROME

Jake: *"this gives the hover mechanic to work."* ⚠️ **NOT IN THE THREE VIEWS** —
pause is already `game-chrome.js`'s job, and three copies of a pause key is three
places for it to stop working. Capture phase, stopping propagation, because every
view already binds Escape to its own "clear what I typed" and pausing outranks it.

### ⭐ THE LESSON PICKER DISAPPEARS AT FULL POOL, ON ANY GAME

⚠️ At `full` the level decides nothing about the words, so a lesson picker sitting
there is a control that looks like it does something and does not. ⚠️ The level
still sets the PACE at `full`, so this hides a control that is partly live — the
one cost of the rule, and worth it.

Deadline now sees the WORDS row in arcade mode too. ⚠️ **ARCADE ONLY** — a
Deadline run played against a lesson must use that run's own characters or it
stops being comparable to the typed version, which is this page's whole purpose.

**ALL 93 HARNESSES PASS** (59 in shatter-board). ⚠️⚠️ **NOT BROWSER-VERIFIED.**

## Round 108 (Bar-Let) — 2026-09-09 — the side panels, the keyboard, and escape-board 2.0.0

✅ **`escape-board.js` IS 2.0.0 ON JAKE'S EXPLICIT SIGN-OFF**: *"If it was 1.x,
then it's definitely 2."* Rule 3 satisfied — flagged, not decided unilaterally.

⚠️⚠️ **AND THE REASON IT IS A 2.0.0 RATHER THAN A FEATURE BELONGS IN THE RECORD.**
Jake: *"this is exactly the logic I already had working with Gemini (mostly) when
I sent it to one of your predecessors. So your version 0.x was closer to right
than any of your 1.x."* ⭐ **HE IS RIGHT, AND IT IS THE SAME FAILURE AS THE
SPRITES:** the port kept the arithmetic and threw away the design. Round 107's
rules are not new work — they are **recovered** work. The rounds that lost them
cost more than the round that restored them, and that is now written at the top
of the file so the next rewrite has to read it.

### Shipped

| file | version | state |
|---|---|---|
| `escape-board.js` | **2.0.0** | the rules rewrite, signed off |
| `game-escape.js` | **2.0.0** | side panels, keyboard strip, error memory |
| `game-draw.js` | **1.9.0** | `drawWavePreview()`; Shift as two real keys |
| `game-layout.js` | — | `KB_SHIFT_WIDTH` |
| `arcade.html` | **3.11.0** | Escape Key gets the flanks |
| `tools/game-lab.html` | **1.7.0** | the bench shows the panels |

---

### ⭐ THE LEFT PANEL ANSWERS "WHAT AND HOW SOON" AND REFUSES TO ANSWER "WHERE"

Jake: *"Left panel is like the radar in Deadline in that it previews what's
coming, **but not where**."*

⚠️⚠️ **THAT CLAUSE IS THE WHOLE SPECIFICATION AND IT IS A DESIGN RULE, NOT A
SIMPLIFICATION.** Deadline's radar shows position because **Deadline's threat IS a
position** — a word falling in a lane. Escape Key's threat is a **kind**: what a
spider does to you and what a kaiju does to you are different problems, and
knowing a spider is next is what lets a student plan. Showing the spawn edge would
delete the read-the-board skill the game is built on. ⚠️ A future round that adds
an edge indicator here has changed the game.

⭐ **THE PREVIEW DRAWS THE REAL CREATURES**, not coloured dots — a legend is
something a twelve-year-old has to learn instead of a picture they already know.
The next wave is full strength and the two behind it fade: three equal rows read
as a list, a fading queue reads as an order of arrival.

⚠️ **ONLY THE NEXT WAVE GETS A COUNTDOWN**, and only when it is gated on a
distance rather than on a clear board. The two behind it depend on when this one
lands, so a number on them would be a guess presented as a fact — **a preview that
is sometimes wrong is worse than one that says less.**

⭐ **THE SCHEDULE IS DECIDED IN ADVANCE AND STORED**, so the panel cannot show one
creature and deliver another, and reading it cannot consume the board's random
sequence and change the game's future.

---

### ⭐ SHIFT IS TWO REAL KEYS, AND ONLY THE OPPOSITE HAND'S LIGHTS UP

It was a line of text over the space bar reading `⇧ SHIFT + A`. ⚠️ **THAT TELLS A
STUDENT THAT SHIFT EXISTS BUT NOT WHERE IT IS OR WHICH HAND TAKES IT**, and those
are the only two things a beginner needs.

⚠️⚠️ **A CAPITAL IS TYPED WITH THE HAND THAT IS NOT HOLDING SHIFT**, so lighting
both keys would teach the one-handed claw this strip exists to prevent. The hand
comes from `keyboard.js`'s finger map — ⚠️ **never from a list of letters here**,
which would be a fourth copy of that map.

⚠️ **THE TEXT IS GONE, NOT KEPT ALONGSIDE.** Two signals for one fact would put
the announcement over the space bar and the lit key two rows down, telling a
student to look in two places at once.

---

### The right panel, and one thing that finally crossed over

`drawGauges()` already carried lives, run clock, WPM, accuracy and the banked
TODAY/WEEK rows — Deadline's console, unchanged. ⚠️ **THE MINUTES ARE A GETTER,
NOT A VALUE**: they live in `daylog.js` day documents, which is a Firestore read,
and **a view must not fetch** — this file is mounted by `tools/game-lab.html`,
which has no auth at all.

⭐ **AND ROUND 90's ERROR MEMORY REACHES ESCAPE KEY AT LAST.** It was built for
Deadline and never crossed over. ⚠️ **THE KEY THE STUDENT *NEEDED* IS MARKED, NOT
THE ONE THEY HIT** — marking the wrong key tells them where they went, which they
already know.

⚠️ **THE KEYBOARD'S HEIGHT COMES OUT OF THE BOARD'S BUDGET BEFORE THE CELL SIZE IS
COMPUTED.** Subtracting it afterwards sizes the cells to a canvas that no longer
exists and pushes the bottom row under the strip.

---

### ⭐ THE BENCH SHOWS THE PANELS NOW

`tools/game-lab.html` gained both canvases and a fabricated minutes getter. ⚠️ It
passes a **getter**, exactly as the real page does, so the seam is exercised even
though the data is not real — the panels were previously the one part of the
arcade the lab could never show, which meant every panel defect had to be found on
the live page by a student.

**ALL 93 HARNESSES PASS.** ⚠️⚠️ **NOTHING THIS ROUND IS BROWSER-VERIFIED.**

## Round 106 (Bar-Let) — 2026-09-09 — ⚠️⚠️ arcade.html WAS DEAD, and the art comes back

### ⚠️⚠️⚠️ `arcade.html` DID NOT LOAD AT ALL, FOR A ONE-LINE REASON

```
SyntaxError: Cannot declare an imported binding name twice: 'arcadeKeySet'
```

Round 105 added a second `import { ... arcadeKeySet ... }` to a module block that
already imported it forty lines above. **The entire page was a blank screen.**

⚠️ **NO HARNESS LOADS THIS PAGE, SO THE SUITE WAS GREEN THROUGHOUT.** 93 of 93,
twice, over a build that could not render. ⭐ **A GREEN SUITE IS A STATEMENT ABOUT
WHAT IS TESTED, AND NOTHING IN IT TESTS THAT A PAGE PARSES.** `module-parse-test`
covers `.js` files; the two `<script type="module">` blocks in this page are
covered by nothing. ⚠️ **CHECK A NEW IMPORT LINE AGAINST THE EXISTING ONES IN THE
SAME BLOCK** — and open the page.

---

### ⚠️⚠️ THE ART: JAKE WAS RIGHT AND THE DIAGNOSIS IS NOT A MATTER OF TASTE

Jake, 2026-09-09: *"ALL THE ANIMATION I STARTED WITH IS GONE... it looks 1000%
times better than what's in lab. I can't share what you made with kids. It's
garbage."* And on Shatter: *"that's just...bad. Just plain bad."*

⭐ **ROUNDS 82–105 REBUILT THESE GAMES' RULES CORRECTLY AND QUIETLY REPLACED THEIR
CHARACTERS WITH PRIMITIVES.** A frog in reading glasses, whose mouth opens while
you type and whose pupils turn toward the neighbour you are aiming at, became a
yellow arc. A 24×24 kaiju firing an atomic beam became a green triangle with two
red squares. Shatter's rocks were rounded rectangles behind text.

⚠️⚠️ **THE ART WAS NEVER THE PART THAT NEEDED REWRITING.** Every defect those
rounds found — the unreachable gate, the safe camper, the dead per-second tick,
the two-letter pool, the factor-of-two split cost — was in the **arithmetic**. The
sprites were fine. Replacing them cost quality and bought nothing, and it happened
for a reason worth naming: **a rewrite treats everything it touches as a draft.**

⭐ `game-sprites.js` v1.0.0 carries Jake's pixel data **transcribed, not
reinterpreted**. ⚠️ **DO NOT "IMPROVE" THOSE GRIDS.** A future round that finds
them crude and smooths them out is repeating exactly the mistake this file undoes.

**Escape Key** (`game-escape.js` v1.3.0): the frog, the kaiju, the spider and the
hunter are their sprites again. The mouth opens on `typed.length > 0` — ⚠️ driven
by typing, never by a timer, because an idle chomp says the same thing whether the
student is working or staring at the screen. The eyes follow the **aim**, not the
last move: looking where you already went tells nobody anything. The kaiju's beam
is two strokes with a white core inside a cyan glow, and its head tilts toward the
shot. Purple arcade grid, vaporised cells drawn as an X, proper web rosettes.

⚠️ `drawPixelSprite()` **rounds the pixel size and floors it at 1**. The prototype
hardcoded 4, which is right on its fixed canvas and wrong everywhere else — a
fractional pixel size lands each cell on a different sub-pixel boundary and turns
crisp pixel art into a smear. ⭐ That rounding is why this looks like pixel art at
any board size.

**Shatter** (`game-shatter.js` v1.1.0): rocks are irregular 10-point polygons with
a **silhouette frozen at spawn** — ⚠️ re-rolling the offsets each frame makes the
outline boil, which reads as a rendering fault rather than as stone — plus a slow
per-rock tumble. A piece is filled where a parent is hollow: ⚠️ a difference of
**kind**, not of degree, because a slightly-smaller hollow rock is exactly the
"slightly off" that reads as a mistake. ⭐ And the ship aims at the locked rock,
which is drawn confirmation the lock went where the student meant — worth most
here, because two split pieces can share a first letter.

### Shipped

| file | version |
|---|---|
| `game-sprites.js` | **1.0.0** 🆕 |
| `game-escape.js` | **1.3.0** |
| `game-shatter.js` | **1.1.0** |
| `arcade.html` | **3.10.1** — the crash fix |

**ALL 93 HARNESSES PASS**, which this round is a standing reminder means less than
it sounds like.

## Round 105 (Bar-Let) — 2026-09-09 — ⚠️⚠️ THE NINE FAILURES WERE NEVER FAILURES, and the student picks the pool

**Same instance as Rounds 103–104.**

### ⚠️⚠️⚠️ THE NINE "PRE-EXISTING FAILURES" WERE A MISSING `npm install`

Three consecutive handoffs — Rounds 102, 103 and 104 — recorded *"Nine
pre-existing failures, NOT from this round. Do not assume they are yours. Do not
assume they are fine. Nobody has looked."*

**Somebody finally looked. All nine were the same error:**

```
Cannot find package 'jsdom'   ← eight of them
Cannot find package 'acorn'   ← undefined-calls-test.mjs
```

⚠️ **`package.json` DECLARES BOTH, CORRECTLY, AND HAS SINCE ROUND 8.** Nothing was
wrong with the repo. The dev container had no `node_modules`. One `npm install`
and:

```
ALL 93 HARNESSES PASS.
```

⚠️⚠️ **AND THE PHRASE THAT KEPT IT ALIVE FOR THREE ROUNDS WAS "VERIFIED IDENTICAL
ON AN UNTOUCHED COPY."** I wrote it myself in Round 103. It sounds like diligence
and it proves nothing: the untouched copy sat in the *same container* with the
*same missing packages*, so of course it failed identically. ⭐ **A CONTROL THAT
SHARES THE SUSPECTED CAUSE IS NOT A CONTROL.** The check that would have worked —
reading the actual error text — takes four seconds and no round did it, because
each one inherited the previous round's conclusion as a premise.

⚠️ **Jake called this**: *"Last time a Claudling told me that there were 9
failures several times in a row, the last time they realized that they had a bug
they'd been ignoring."*

⭐ **THE STANDING RULE FROM HERE: `npm install` BEFORE THE FIRST SUITE RUN, AND
NEVER COPY A FAILURE COUNT FORWARD WITHOUT READING ONE OF THE ERRORS.**

---

### ⚠️⚠️ `arcade-pool.js` v2.0.0 — THE STUDENT CHOOSES THE SCOPE

Jake, 2026-09-09: *"students should have the option of opening it up to
everything because roughly 30% of my students know how to type and have not done
a single lesson. They should be able to open up available lessons OR go straight
to the word pools. That's why we made the word pools (and put some real work into
them, for the record)."*

⚠️⚠️ **v1.0.0 GOT THIS BACKWARDS AND IT WAS THE WHOLE POINT OF THE FILE.** It
widened the pool automatically as lessons unlocked letters and offered **no way
out** — so a twelve-year-old who already types 60 WPM with zero lessons finished
was locked to `asdfjk` letter groups by a rule they could not see or override.
⭐ **THAT IS ABOUT A THIRD OF THE SCHOOL, and they are exactly the students the
word banks were built for.**

⚠️ **THE AUTOMATIC WIDENING WAS NEVER THE PROBLEM AND IS KEPT.** Words open when
they open; that depends on the level of the kid. What was missing was the choice.

* **`scope: 'level'`** — only letters this level has taught. Unchanged behaviour.
* **`scope: 'full'`** — the whole pool, every letter, gated on nothing. Jake:
  *"They either can do it or they can't. Again — it's a game."*

⚠️ **NEITHER SCOPE IS THE "REAL" ONE.** A UI presenting `full` as unlocking
something, or `level` as training wheels, has re-created the hole. The picker says
"from my lessons so far" and "everything — the whole word pool", and the panel
describes what each produces without ranking them.

⚠️ **SCOPE DECIDES WHAT YOU TYPE; THE LEVEL STILL DECIDES HOW FAST IT ARRIVES.**
Conflating them would hand a beginner who just wanted to see real words a speed
they never asked for.

---

### ⚠️⚠️ SHATTER'S POOL IS `shatter-words.js`, AND WITHOUT IT SHATTER WAS NOT SHIPPED

Round 104 left Shatter on `makeArcadeTargets()` letter groups, and I wrote it up
as a next step rather than a defect. **That was wrong.** Every split landed on the
**halves** rung — `asdfjk` → `asd|fjk` — and the **morpheme** rung, the one
carrying the entire pedagogy, was reachable by nothing a student could play.

⭐ **THE POINT IS `un|usual|ly`** — syllable chunking as a survival reflex, which
is the actual skill that stops letter-by-letter typing. ⚠️ **A BUILD IN WHICH NO
STUDENT CAN REACH THE MORPHEME RUNG HAS SHIPPED SHATTER WITHOUT SHIPPING
SHATTER**, however well the view draws.

`shatterPool()` now serves the 300 verified-morpheme words — **299 of them; one,
`detestable`, is dropped because it contains a blocked group and `drill-filter.js`
catches it.** ⭐ **EASY BAND FIRST, UNSHUFFLED**: the director consumes targets in
order and wraps, so the order *is* the difficulty curve — a free ramp needing no
new machinery. ⚠️ Shuffling would open a run with `accomplishment`.

⚠️ A level-scoped Shatter still falls to letter groups for early units, and that
remains the correct answer there: a beginner shattering `asd|fjk` is practising
the drill they are actually on, under pressure.

---

### Shipped

| file | version | state |
|---|---|---|
| `arcade-pool.js` | **2.0.0** | `scope`, `shatterPool()`, `arcadePool()` |
| `tests/arcade-pool-test.mjs` | **1.1.0** | **34 assertions** — Part E is the new one |
| `arcade.html` | **3.10.0** | a **WORDS** row: my lessons so far / everything |
| `tools/game-lab.html` | **1.6.0** | both scopes, and Shatter's morpheme pool on the bench |

**ALL 93 HARNESSES PASS.** ⚠️⚠️ **NOTHING THIS ROUND IS BROWSER-VERIFIED.**

## Round 104 (Bar-Let) — 2026-09-09 — the level chooses the letters, and Escape Key gets real words

**Same instance as Round 103** — one name per conversation, not per round, however
many rounds it covers.

### What shipped

| file | version | state |
|---|---|---|
| `arcade-pool.js` | **1.0.0** | 🆕 which words an arcade run is played with. Pure |
| `tests/arcade-pool-test.mjs` | **1.0.0** | 🆕 20 assertions, green |
| `game-shell.js` | **1.7.0** | `arcadeWindow()` + `levelIdx` on the three arcade functions |
| `escape-board.js` | **1.1.0** | an optional `poolFor(round)` |
| `game-escape.js` | **1.2.0** | length-scaled cell font; accepts `poolFor` |
| `arcade.html` | **3.9.0** | a LEVEL picker for free play |
| `tools/game-lab.html` | **1.5.0** | a word-bank source on the bench |
| `tests/run-all-tests.mjs` | **1.27.0** | registers the above — **93 harnesses** |

⭐ **JAKE, 2026-09-09**: *"choosing a specific level in the lessons should help
decide what characters are available and what the starting speed should be.
Beyond that, you're right. They're all going to be 'How far can you get?' games,
gradually getting to impossible."*

---

### ⭐ THE LEVEL PICKER COLLAPSED A DUPLICATE `game-shell.js` HAD ALREADY WARNED ABOUT

`arcadeKeySet()` and `arcadeTargetWPM()` each spelled out the same window
arithmetic — furthest lesson passed, plus the one they are on — under a comment
saying **two windows over the same list would draw the arcade's letters from one
lesson and its speed from another.** The duplicate was latent while nothing could
reach it. ⚠️ **A CHOSEN LEVEL MAKES BOTH REACHABLE FROM A PICKER**, so it stops
being latent. ⭐ `arcadeWindow()` is now the one answerer and both call it.

⚠️ **OMITTING `levelIdx` IS THE OLD BEHAVIOUR EXACTLY** — all 120 `game-shell-test`
assertions and all 103 `arcade-lesson-test` assertions stayed green.

---

### ⚠️⚠️ TWO GOOD RULES THAT CANNOT BOTH HOLD AT UNIT 1

Jake's ruling says the level decides the letters. `HANDOFF.md` §7 item 2 says wire
`word-banks.js` in, because letter groups are why the arcade reads as nonsense.

⚠️⚠️ **THE HOME ROW SPELLS FOUR BANK WORDS IN TOTAL.** Measured, not estimated —
`arcade-pool-test.mjs` Part A. So "real words, restricted to the letters this
level has taught" is an **empty pool** for a Unit 1 student, and an empty pool in
Escape Key is a board of blank cells with nowhere to move: the worst outcome
available, and one that throws nothing and logs nothing.

⭐ **THE RULE IS ONE SENTENCE: real words when the level's keys can supply enough
of them, letter groups when they cannot.** The game upgrades itself as a student
advances, with no switch for anyone to forget to flip, and the letters come from
the level either way. ⚠️ **THE FALLBACK IS NOT A FAILURE PATH** — for the early
units it is the correct answer and will be for months. It never warns, never
degrades quietly and is never styled as a problem.

Measured across the real unlock order, at round 1:

| unlock | keys | pool |
|---|---|---|
| 0 (home row) | 8 | letter groups |
| 1 (+ e i) | 10 | letter groups |
| 2 (+ r u) | 12 | **words**, 26 of them |
| 3 (+ g h t y n m) | 18 | **words**, 98 |
| 8 (all) | 31 | **words**, 199 |

⚠️ **UNLOCK 2 IS THE THIN SPOT AND IT IS THIN HONESTLY**: 26 three-letter words,
and only 15 four-letter ones, so that level walks down and stays at three letters
however long the run goes. Their keys genuinely cannot spell more. ⚠️ Do not
"fix" it by relaxing `MIN_POOL` — the next thing below 24 words on a 30-cell board
is the same eight words repeated.

⭐ **AND THE POOL WALKS DOWN IN LENGTH BEFORE GIVING UP ON WORDS.** A student whose
keys spell plenty of 4-letter words should not be thrown back to letter groups in
round 7 merely because their keys spell no 6-letter ones. ⚠️ The round remains a
**ceiling**, never a floor.

---

### ⚠️⚠️ THE BANKS WOULD HAVE BEEN DECORATIVE WITHOUT A PER-ROUND POOL

`word-banks.js` has eight banks so that **words lengthen while the student plays**.
A pool chosen once at mount pins every run to round 1's length and **seven of the
eight banks are never read by anything** — which would have been a round that
"wired in the word banks" and left them as unread as they were before.

`escape-board.js` v1.1.0 takes an optional `poolFor(round)` and calls it with its
own round. ⚠️ **A HOST THAT PASSES NOTHING GETS THE OLD BEHAVIOUR BYTE FOR BYTE**,
which is the path all 39 existing assertions run. ⚠️ Part D of the new harness
pins the seam at **both** ends — a provider the board ignores is the exact shape of
Escape Key's twenty-round dead tick, wired at one end with nothing consuming it at
the other.

---

### ⚠️ THE CELL FONT HAD TO BE FIXED BEFORE THE BANKS COULD BE USED AT ALL

`word-banks.js`'s own header warned about this: at the fixed `cell * 0.20` a board
fits about 8.3 characters, and BANK_9 and BANK_10 exist. The banks this round
connected would have run off their plates in later rounds.

⚠️ **THE OBVIOUS FIX — SIZE EACH CELL TO ITS OWN WORD — IS THE ONE JAKE HAS ASKED
ME NOT TO MAKE.** Thirty labels at thirty slightly different sizes on one board is
his standing pet peeve, where slightly-different reads worse than plainly
different. ⭐ **ONE SIZE FOR THE WHOLE BOARD, SET BY THE LONGEST WORD ON IT**, is
both fixes at once: nothing overflows and every cell matches every other exactly.
It changes only when the round's word length does, so the board does not breathe
while a student reads it.

---

### The picker shows the letters rather than counting them

"12 keys" is a number a student has to trust. `a d e f i j k l r s u ;` is a thing
they can check against their own hands, and it is the entire content of the choice
they just made. The panel also names the starting speed and, for Escape Key,
whether this level plays real words or letter groups — ⚠️ **with neither phrased as
better than the other.**

---

### State

* **Green**: arcade-pool 20, shatter-board 55, game-shell 120, escape-board 39,
  escape-seconds 19, game-assumptions 59, arcade-lesson 103, arcade-versions 32.
* ⚠️ **The same nine pre-existing failures**, verified identical on an untouched
  copy. Four rounds of "nobody has looked."
* ⚠️⚠️ **NOTHING THIS ROUND IS BROWSER-VERIFIED.**

## Round 103 (Bar-Let) — 2026-09-09 — Shatter is real, and the split cost twice what it looked like

**Instance name: Bar-Let**, the Swiss portable. Not present in `CHANGELOG.md`,
`HANDOFF.md`, `HANDOFF-games.md`, `ROADMAP.md` or `HANDOFF-learn2.md` — ⚠️ **all
five checked**. ⚠️ **THE CHECK EARNED ITS KEEP AGAIN**: my first choice was
*Yost*, which I had already written into four file headers before grepping. It
is **Round 8**. Grep first, write second.

*On the name:* Bar-Let is `bar` + `let`, a word that is itself two morphemes
stuck together — which is the entire mechanic this round built.

---

### What shipped

| file | version | state |
|---|---|---|
| `shatter-board.js` | **1.0.0** | 🆕 the split ladder, rock travel, the lock, the warp. Pure |
| `game-shatter.js` | **1.0.0** | 🆕 the view |
| `tests/shatter-board-test.mjs` | **1.0.0** | 🆕 55 assertions, green |
| `game-shell.js` | **1.6.0** | `costFactor`, and a ramp opt-out on `cleared()` |
| `tests/run-all-tests.mjs` | **1.26.0** | registers the above |
| `arcade.html` | **3.8.0** | a GAME picker; free play for Shatter and Escape Key |
| `tools/game-lab.html` | **1.4.0** | Shatter on the bench, with a banked-seconds counter |
| `HANDOFF.md` | — | §9 document map repaired; harness count 92 |

⭐ **JAKE'S RULING SET THE SHAPE OF ALL OF IT** (2026-09-09): *"Shatter and Escape
Key are just games. They're not quizzes. Kids can choose to play them or not...
They're graded on time, and time spent typing is time spent well."* So
`game-shatter.js` has **no quota path, no frozen-pass snapshot and no grade**, and
`arcade.html` shows **no comparison table** for either free-play game. ⚠️ **DO NOT
COPY THOSE THREE ACROSS FROM `game-deadline.js`** because the files otherwise look
alike — Deadline has them because Deadline replaces a graded run.

---

### ⚠️⚠️ 1. ONE SHATTER TARGET COSTS TWICE ITS OWN CHARACTERS

A student types `unusually` — nine characters — to break the rock. It becomes
`un` + `usual` + `ly`, which is nine more, **because the pieces spell the word**.
⭐ **ONE SPAWNED TARGET IS 2N KEYSTROKES, ALWAYS**, for a two-part word and a
three-part word alike.

⚠️⚠️ **PRICED AT N, THAT ROCK DEMANDS 30 WPM OF A CHILD ON A 15 WPM GATE.** It is
the same shape as Round 82's `MISSION_PRESSURE = 0.75` — the draft that made every
gate in the building mathematically unreachable — and it reads just as correct.

⭐ Fixed in `game-shell.js`, not in the view: `costFactor` multiplies the
character count feeding `intervalMs`, `lifetimeFor()` and the **defaulted** quota.
⚠️ **THE DEFAULT IS 1 AND THAT IS THE OLD BEHAVIOUR EXACTLY** — Deadline, Escape
Key, the lab and every mission are byte-for-byte unchanged, and all 120
`game-shell-test.mjs` assertions stayed green through the change.

---

### ⚠️⚠️ 2. SPLITTING IS A NEW WAY TO MAKE A BLOCKED WORD OUT OF A SAFE ONE

`reassuringly` is a perfectly good library word. Its morphemes are
`re | assuring | ly`, and **`assuring` trips `drill-filter.js`'s `LEADING` list**
— so the split would have put that piece on a classroom screen, in a font sized
for a projector.

⚠️ **EVERY FILTER THIS APP OWNS HAD ONLY EVER LOOKED AT THE WHOLE WORD.** Nothing
was wrong with the word bank, nothing was wrong with the filter, and no existing
harness could have caught it, because the short string did not exist until this
round created it. Every rung of the split ladder is now screened, and a refused
rung **falls to the next one rather than being repaired** — repairing would mean
`shatter-board.js` deciding what a morpheme is, the one thing `shatter-words.js`
exists because no algorithm can do.

---

### ⚠️⚠️ 3. THE ARCADE RAMP FIRED THREE TIMES PER SPAWN

Every piece is a real `cleared()` — it is real typing and must reach
`clearedChars`, the quota and the survival score. But `RAMP_PER_TARGET` is priced
per **target**, and a Shatter target becomes three or four rocks.

⚠️ **A CHILD TYPING AT EXACTLY THE GATE WITH 100% ACCURACY LOST ALL THREE SHIELDS
AT 79 SECONDS**, because pressure had climbed to 1.72 on their own success. ⭐
Found by simulation and by nothing else; it is invisible in review. `cleared()`
now takes `{ ramp: false }`, which Shatter passes for pieces only. ⚠️ A caller
that says nothing ramps, so the other two games are untouched.

---

### ⚠️ 4. TWO OF THE THREE PIECES OF `unusually` START WITH `u`

They are born from one rock in one instant, so they sit at the same distance and
**nearest-to-impact cannot break the tie**. The lock goes to `un`, and a student
who meant `usual` types `u` `s` and is charged a mistake for the game's ambiguity.

⚠️ **ESCAPE KEY PREVENTS THIS AND SHATTER CANNOT.** `escape-board.js` enforces
distinct first characters across the four cells it offers; here the pieces come
from English morphology and there is nothing to enforce. ⭐ So the tie is **undone
after the fact**: if the keys already spent on the lock, plus this one, are the
opening of some other rock, the student meant that rock and always did. It cannot
inflate anything — the transferred keystrokes were counted once and are the same
characters the new rock needed.

---

### ⚠️ 5. AND ONE ASSERTION I GOT WRONG, IN A DOCUMENTED WAY

Part G's first draft demanded a gate-speed child survive **three minutes of
endless arcade**. They do not, and they should not: an endless run has no quota,
so the ramp climbs forever and **is supposed to win**. "Survives N seconds"
measures the ramp, not the game.

⚠️ **THIS IS EXACTLY THE MISTAKE `escape-board-test.mjs`'s MOVER TEST MADE TWICE**,
and it is written down in `HANDOFF-games.md` §1b. I made it anyway. ⭐ The claim
is now comparative and falsifiable: **the split never shortens a gate-speed
child's run** against the same board with splitting turned off — 20 of 20 seeds,
mean 2.23×. A second assertion stops `costFactor` satisfying that by making both
arms trivially short: every gate-speed run lasts at least 90 seconds.

---

### The warp, and why its key needed three guards

`HANDOFF-games.md` §6: free unlimited spacebar warp means the prototype is beaten
without typing at all. So the meter — filled by clearing rocks.

⚠️⚠️ **AND THEN THE KEY ITSELF IS A TRAP THAT ROUND 101 ALREADY WALKED INTO FROM
THE OTHER SIDE.** Jake, on Deadline: *"I don't want spaces at the end of words to
count against me, as it's the logical key to hit."* Deadline had to stop
**charging** for that reflex space. Shatter would be **spending a full warp meter**
on it — the student punished for typing correctly, invisibly. A warp needs all
three: meter full, nothing half-typed (Round 101's test verbatim), and
`WARP_GRACE_MS` since the last rock broke. ⚠️ **THE THIRD LOOKS OPTIONAL AND IS
NOT** — the habit space arrives *after* the lock has cleared and sails straight
past the second.

---

### arcade.html — a hole that only opened when a second kind of game arrived

The page returned early when no lesson had a speed target. ⚠️ **THAT HID SHATTER
AND ESCAPE KEY FROM EXACTLY THE STUDENTS WITH NO PROGRESS**, who need neither —
`arcadeConfig()` falls back to a 15 WPM home-row set. The picker now opens for any
signed-in student, and **removes the assessed game from the list** rather than
leaving a button that returns silently. ⚠️ A signed-out user still stops, because
`bankSecond()` has nowhere to put the time.

---

### ⚠️ `docs-vs-repo-test.mjs` WAS ALREADY RED BEFORE THIS ROUND

Round 102's START HERE block reports it green at 21 assertions. It was failing on
an untouched copy of the repo: `HANDOFF-learn2.md` and
`tools/wordbank/shatter-gemini-prompt.md` were **missing from §9's document map
from the moment they were created**, by the same round that declared the harness
green. Both rows added; the count moved to 92. ⚠️ **A GREEN CLAIM IN A HANDOFF IS
NOT A HARNESS RUN**, and this is the second time in two rounds that a START HERE
block described a state that was not the state.

**Nine pre-existing failures remain and are NOT from this round** — verified
identical on an untouched copy: `undefined-calls`, `credits`, `credit`,
`card-markup`, `about`, `about-render`, `metadata-map`, `drill-filter`,
`continue-reading`. Nobody has looked at them yet.

⚠️ **NOTHING THIS ROUND IS BROWSER-VERIFIED.**

## Round 101 (Wellington) — 2026-09-09 — the console fills its card, and an error becomes visible

**Instance name: Wellington**, an 1890s typewriter. Not present in `CHANGELOG.md`,
`HANDOFF.md`, `HANDOFF-games.md` or `ROADMAP.md` — ⚠️ **all four checked**, which
is the check Round 100 skipped and paid for.

⚠️ **`arcade.html` WAS UNCHANGED THROUGH THE COSMETIC WORK** — all three of the
first asks landed in modules — and moved only for survival mode, which needs a
host decision (which words to play on with) that no module can make.

⭐ **THE BANKED TIMERS CARRY SECONDS AND SIZE THEMSELVES TO THE ROOM.** Jake,
2026-09-09: *"I'd like the today and week timers to be bigger and include seconds
to better fill all the dead space on the right."* ⚠️⚠️ **A SINGLE `SEG_TOTAL_H`
COULD NOT ANSWER THAT, FOR THE SAME REASON ROUND 100's FIXED FLANK HEIGHTS COULD
NOT** — the console canvas flexes between `GAUGE_MIN_H` and `GAUGE_MAX_H`, so the
leftover under the dials is under 20px on a short window and ~190px on a laptop.
`drawGauges()` now sizes the rows to what it has (between `SEG_TOTAL_MIN_H` and
`SEG_TOTAL_MAX_H`) and **spreads them down the region** instead of stacking them
under the divider. ⚠️ **THE CEILING IS A WIDTH RULE AS MUCH AS A HEIGHT ONE**:
`0:08:05` is seven glyphs where `0:08` was four, so on a 240px column the width
is what actually caps the digits at ~34px. Raising `SEG_TOTAL_MAX_H` alone does
nothing.

⭐ **AND IT DEGRADES IN A FIXED ORDER RATHER THAN OVERFLOWING**, which v1.4.0 did
not: at `GAUGE_MIN_H` the old fixed rows drew the WEEK figure **off the bottom of
the canvas**, and nothing said so. Cheapest sacrifice first — the BANKED heading
(redundant, every row already says TODAY or WEEK), then digit size, then the WEEK
row, then the block. ⚠️ **TODAY IS LAST OUT** because it is the figure a child can
still act on in the minutes they have left.

⚠️⚠️ **THE SECONDS DID NOT CREATE A SECOND FORMATTER.** `minuteLines()` still emits
both shapes over the same seconds — `fmt` rounds to the minute for the narrow
keyboard flanks, `clock` prints `h:mm:ss` for the console — so they cannot
disagree, because neither is derived from the other. ⚠️ **ALWAYS `h:mm:ss`, NEVER
`m:ss` ON SHORT TOTALS**: a row that changed shape once a student passed an hour
would put TODAY and WEEK at different widths on one panel, and `8:05` beside
`3:12:40` invites reading the first as eight hours.

⭐ **A SPACE AT A WORD BOUNDARY NO LONGER COUNTS AGAINST THE STUDENT.** Jake:
*"I don't want spaces at the end of words to count against me, as it's the logical
key to hit. In the middle of a word should hurt, but at the end should not."*
⭐ **This is the Escape ruling one level down**: abandoning a lock is free because
it is a tactical decision; the space after a finished word is not a decision at
all — it is the habit every lesson in School has spent months building, fired at
a game whose words end in nothing. Charging for it teaches a child to *unlearn*
correct typing in order to score, which inverts what this page exists to measure.
⚠️⚠️ **IT IS IGNORED, NOT SCORED AS A HIT.** `d.keyResult(true)` there would let a
student inflate accuracy by tapping space — the exact hole `reject()` was written
to close, reopened from the other side. ⚠️ **The test is "is a word half-typed",
not "is this key a space"**: a space a target genuinely wants never reaches the
guard, and a space where a letter was wanted is how a child types "th e cat".

⭐ **AN ERROR IS NOW VISIBLE ON THE BOARD, IN TWO CHANNELS.** Jake: *"Wrong keys
should also go red when missed. Maybe even pulsate larger with the missed key hit
(so that the user can SEE that they're forgetting the period)."* The `keyStates`
memory from Round 90 already turned the needed key red and it was **not enough** —
a static tint on a board below the action does not catch an eye that is on a
falling word. So the key the student **needed** swells and settles over
`KEY_MISS_PULSE_MS`, and the key they actually **hit** blinks over
`KEY_HIT_FLASH_MS`. ⚠️⚠️ **TWO SIGNALS, TWO SHAPES, AND IF THEY EVER CONVERGE THE
FEATURE IS DEAD** — the child would see two red keys and no way to tell which one
to press. One grows, one blinks.

* ⚠️ `KEY_ALPHA_MISSED` 0.42 → **0.55**. At 0.42 a "red" key did not read as red,
  which is most of why the Round 90 memory went unnoticed.
* ⚠️ **THE SPACE BAR CARRIES THE ERROR STATES NOW** and never did before. It is
  the one key a student can be told to press *mid-word* and miss, and a key that
  can be wanted but can never look wrong teaches nothing at the moment it is.
* ⚠️ **THE SWELL IS DRAWN LAST**, over its neighbours. Inside the row loop it
  would be painted over by every key after it and clipped on one side, which
  reads as a rendering fault rather than as emphasis.
* ⚠️⚠️ **REDUCED MOTION DROPS THE SCALE AND KEEPS THE COLOUR.** One key, once, per
  error, at ~1% of the canvas — nowhere near the full-screen fill
  `drawHitFeedback()` had to stop doing — but a student who cannot have the
  movement must still be told which key they missed.

⭐ **THE CARD BUTTONS ARE BOLTED-IN HARDWARE.** Jake: *"I wish the buttons were a
little more thought out - made to look like they were a part of the physical
interface there above."* Bevelled plates with a lit top edge and a dark bottom
one (the same two-tone housing the flank cards use), square-cut corners, a **9×4
lamp** that lights on hover — ⚠️ **9×4 because the threat board's shield pips are
9×4**; two lamp sizes six inches apart is precisely the "slightly off" this
console exists to avoid. A press **sinks** rather than lighting, which is what a
physical control does and is also the only pressed state available on a touch
screen with no hover to lose. Amber on `Done`: colour is not the only channel (it
is last in the stack and says DONE), but it is the one control with a consequence
and should not look identical to Pause.

⚠️⚠️ **EVERY COSMETIC RULE IS SCOPED TO `.gc-bar-card`, AND THAT SCOPE IS
LOAD-BEARING.** `learn.js` and Escape Key mount the **floating** bar over a
full-bleed canvas, where a raised plate would read as a panel dropped on the sky.
They see the bare `.gc-btn` rules and nothing else. ⚠️ **DO NOT TIDY THE TWO
BLOCKS TOGETHER.**

### The harness

`tests/arcade-panels-test.mjs` **v1.3.0**, 141 assertions, Part H added.

* ⚠️ **EVERY ASSERTION IS A RELATIONSHIP, NOT A PIXEL** — a taller canvas yields
  bigger digits; the rows sit further apart at the ceiling than at 344px; nothing
  leaves the panel at 260/300/344/420. A literal would go red the first time
  `game-layout.js` is edited, which is what that file is for.
* ⚠️⚠️ **ONE CHECK COULD NOT SEE ITS OWN SUBJECT AND SAYS SO.** The size of the
  swell is not observable on this recorder: `roundRect()` draws with `arcTo()`,
  whose control points it does not log, so a width comparison came back `NaN` on
  both sides and would have passed as "equal" under a laxer assertion. The motion
  half is pinned at source instead. ⭐ **A check that cannot observe its subject
  must say so rather than assert something adjacent and look green** — this is
  the Round 100b crash-mutation lesson in a second costume.

### ⚠️⚠️ AND THEN THE ONE THAT MATTERED: THE PER-SECOND TICK NEVER FIRED

Jake, after loading the round: *"I can confirm it's not adding time to the day or
week."* — screenshot at **0:35 on the run clock with TODAY and WEEK both frozen**.
⭐ **This is not the "the arcade writes nothing yet" caveat.** `bankSecond()` in
`arcade.html` increments `MINUTES` locally precisely so a tester can watch the
clock move, and `flushArcadeSeconds()` writes. **Nothing ever called it.**

⚠️⚠️ **TWO DEFECTS IN ONE BLOCK, AND THE SECOND HID THE FIRST.**

1. The banking loop lived **only inside `finish()`** — so even working, the rows
   could not move during play, which is the one time a student looks at them.
2. It sat behind `if (onSecond && started && !ended)` **three lines after
   `ended = true`**. Permanently false. Dead where it stood.

⭐ **EITHER FIX ALONE LOOKS LIKE A FIX AND BANKS NOTHING** — moving the call out
of `finish()` without correcting the guard, or correcting the guard while leaving
the call at game over. That is what made this survive ten rounds.

`bankWholeSeconds()` is now called from the **frame loop**, and once more at the
**top of `finish()`** — ⚠️ **before `ended` is set and before `d.end()` stops the
graded clock**, because a catch-up after either reads a frozen figure. ⚠️ It is a
`while` loop against `d.clock.seconds()`, never an accumulator over `dt`: a
hidden tab hands back many whole seconds at once and each is a separate second
the host stamps with its own date, and a private accumulator would drift from the
figure the result modal reports.

⚠️ **`restart()` RESETS `secondsBanked`**, which only became reachable once the
tick fired at all: `restart()` builds a fresh `GameDirector`, so a high-water mark
left at 35 would swallow the first 35 seconds of every replay — the exact "stale
counter survives a restart" failure that function's own header warns about.

⚠️⚠️ **THE HARNESS LESSON, AND IT IS THE BIGGEST ONE IN THIS ROUND.**
`arcade-lesson-test.mjs` has asserted `onSecond: () => bankSecond()` since Round
68 and stayed green the whole time — it pinned the **listener** and never asked
whether anything **emitted**. ⭐ **A SEAM NEEDS BOTH ENDS ASSERTED; a check on one
side is half a check, and the green is worse than no check because it is
believed.** v1.2.0 adds eight assertions on the emitter, including the ordering
inside `finish()` and the absence of the impossible guard.

Verified behaviourally against the real `GameClock`: 35s of frames bank 34-35
ticks, a 10s hidden-tab jump banks 10, a 5s pause banks none, finish banks the
remainder, and a replay banks from zero again.

### ⭐ SURVIVAL MODE, AND THE FROZEN GRADE THAT MAKES IT SAFE

Jake, 2026-09-09: *"they have to do 1, and then it is a survival mode for the
rest... That's one thing that kids want - the ability to play past winning."* And
the ruling that shapes it: *"if they pass the game and enter survival mode, then
they get the passing score (unlocking the next lesson) and survival mode is there
to get on the leaderboard/prove your mettle. Stats become whatever they did
during the checking run, and then bragging rights."*

⭐ **MOST OF IT WAS ALREADY BUILT AND NOBODY HAD NOTICED.** `cleared()` already
incremented `_extraCleared` past the quota and `pressure` already ramped off it;
`nextTarget()` already wrapped with `_cursor % targets.length`, so a pool cannot
run dry. The only thing stopping play was one line in the view.

⚠️⚠️ **THE GRADE FREEZES AT THE PASS, AND SUBTRACTING AFTERWARDS CANNOT WORK.**
`d.report()` is a pure read of the counters and the clock, so one copy taken at
the instant the quota is met **is** the graded run. The tempting alternative —
grade the session and subtract the survival part — is impossible: **WPM and
accuracy are ratios over the whole session and do not decompose.** A late
60%-accuracy sprint drags the graded figure down no matter what is subtracted.

⚠️ **A PASS CANNOT BE UNDONE BY DYING AFTERWARDS.** Losing the city in survival
ends the session and still reports CITY DEFENDED, or playing on would be a gamble
with the lesson the student had already earned — and no child takes that bet
twice. ⚠️⚠️ **The result modal leads with the pass**, because the session ends the
way every loss ends and a modal that led with the loss would tell a child who had
unlocked the next lesson that they had failed it. That is the entire UX risk here.

⚠️⚠️ **THE SURVIVAL SCORE IS NOT A SUBTRACTION, AND THE OBVIOUS VERSION IS WRONG
IN A WAY THAT READS AS RIGHT.** `end.score - passScore` is arithmetic nobody would
question — and it goes **negative**, because `score` pays for INTACT SHIELDS and
survival is exactly when a student spends them. ⭐ **Found by running it, not by
reading it: a clean 700 fell to 300 over four minutes of survival.**
`game-shell.js` gains `survivalScore`, which prices the characters cleared past
the quota and carries no shield component. ⚠️ **It lives in the shell because
score math lives in the shell** — a view that computes a score is the defect that
file exists to prevent, so this round's *"nothing in game-shell.js changes"* was
wrong and is corrected here.

⭐ **THE SURVIVAL WORDS ARE DECIDED BY WHAT THE LESSON CONTAINS, NOT BY A
SETTING.** A passage continues into **the rest of itself** — which is also the
answer to *"the Graduation passages should be all four runs"*: the later chunks
stop being runs a student picks cold at "of them." and become what comes at them,
faster, once earned. A lesson that is only keys falls back to `arcadeConfig()`'s
generator, whose groups are what those units drill anyway, drawn from
`arcadeKeySet()` so no letter appears that School has not taught.

⚠️ **THE POOL IS APPENDED AFTER `missionConfigFromRun()` SETS `quotaChars`**, and
the order is the whole trick: the mission stays exactly the size of the School
run, and everything past it is spillover the pool happens to contain.

⚠️ **The console's RUN QUOTA row becomes a SURVIVAL score row on the pass** — a
bar pinned at 100% for four minutes is a readout that has stopped reporting.

⚠️ **NOTHING IS WRITTEN YET.** The score reaches no leaderboard; the frozen `pass`
is handed to the host and goes nowhere. ⚠️⚠️ **WHEN THE GATE SEAM IS BUILT, `pass`
IS THE FIELD IT READS** — a wiring that filed `rep` would grade a leaderboard
stunt as a lesson result.

⚠️⚠️ **AND SURVIVAL MUST NOT PLATEAU, WHICH IS WHAT IT DID.** Jake, on seeing the
first build: *"survival mode has to get HARDER. So the incoming enemies spawn
gradually faster and faster. The student will lose because it gets too hard, not
because s/he gets tired."* ⭐ **THE RAMP ALREADY EXISTED AND STILL FAILED THAT
TEST**, because `PRESSURE_CEILING` is reached **75 targets past the quota** and
then holds — measured on a 10 WPM lesson that plateau is a fixed **25 WPM of
demand**, which a strong eighth grader holds until the bell. The run then ends
from fatigue, boredom or the period ending, and the leaderboard ranks patience.

⭐ The ceiling is a **per-run number** now (`cfg.pressureCeiling`), and survival
passes `SURVIVAL_PRESSURE_CEILING` (6.0). On that same 10 WPM lesson: 15 WPM of
demand at 25 extra words, 25 at 75, 40 at 150, 60 at 250 — and the fall time drops
from 50s to 6s along the way. ⚠️ **6.0 IS A SAFETY RAIL, NOT A TARGET**: it is 250
targets past the quota, far beyond where any student is still clearing, so in
practice the ramp simply never stops. ⚠️⚠️ **MISSIONS AND ESCAPE KEY ARE UNCHANGED**
— a director given no ceiling still stops at 2.5, and a graded run must never get
harder than the gate it is judged against. Mutation-verified both ways: ignoring
the per-run ceiling turns the survival assertions red, applying it everywhere
turns the arcade-cap assertion red.

⚠️ **THE RAMP CURVE ITSELF WAS NOT RE-TUNED.** `RAMP_PER_TARGET` still steps 0.02
per cleared target — this round raised a cap, and a steeper curve would also
change the MISSION, whose ramp begins the moment a fast student passes the quota.
⭐ **The per-target step is self-balancing in wall-clock terms**: a faster student
clears more targets, so the game speeds up faster for them.

### ⚠️ THREE CORRECTIONS AFTER JAKE PLAYED v3.6.0

⚠️⚠️ **THE WALL IS AN ABSOLUTE 100 WPM, NOT A MULTIPLE OF THE GATE.** Jake:
*"Arcade mode should really only cap out at 100 wpm. It should work up and up and
up until it gets there. Arcade games are made to eat quarters, so it can't go on
forever."* My `SURVIVAL_PRESSURE_CEILING = 6.0` was a MULTIPLIER, so it meant 60
WPM of demand on a 10 WPM lesson and 150 on a 25 WPM one — two students hitting
walls twice as far apart as each other for no reason a child could see. ⭐ **The
wall is a property of human hands, not of which lesson you are on.**
`survivalCeilingFor(gate)` returns `SURVIVAL_MAX_WPM / gate`, floored at
`PRESSURE_CEILING` so a fast-gated lesson cannot derive a ceiling *below* the
mission ramp. ⭐ **AND THE ENDLESS ARCADE GETS IT TOO** — it had the identical
plateau, flat at 2.5 forever, so a strong typist simply never lost.

⚠️⚠️ **SURVIVAL FELL OUT OF PROSE AND INTO LETTER GROUPS.** Jake: *"It also
fleshed out with random characters rather than words. Once students have
passages, they should stay in passages."* v3.5.0 only looked at chunks after the
played run **in the same step**, so playing the LAST chunk — which the picker
defaulted to — found nothing and dropped straight to the generator. ⭐ **A student
who has read prose all year got `zxcv qwer` for their victory lap.** Prose is now
exhausted first: the rest of this lesson, then every other prose lesson in course
order, wrapping back to unit 1. ⚠️ **Nothing past the lesson they are on** — same
window `arcadeKeySet()` uses, so no unlearned key turns up in a victory lap. The
generator survives only for a student with no prose behind them at all.

⚠️ **THE RUN PICKER DEFAULTS TO RUN 1, REVERSING v3.0.0's RULING.** That default
existed because *"doing the final lesson and then playing deadline"* was the case
and the final run should not take three clicks. ⭐ **Survival superseded the
reason entirely**: run 1 now flows into the whole rest of the lesson, so the last
run is the SHORTEST one and it starts mid-sentence — which is exactly the *"there
is no way the first word is `of`"* confusion, arriving a second time.

| file | version |
|---|---|
| `game-chrome.js` | **1.7.0** |
| `game-draw.js` | **1.8.0** |
| `game-deadline.js` | **1.11.0** |
| `game-shell.js` | **1.5.0** |
| `game-layout.js` | **1.5.0** |
| `arcade.html` | **3.7.0** |
| `tests/arcade-panels-test.mjs` | **1.3.0** (141 assertions) |
| `tests/arcade-lesson-test.mjs` | **1.4.0** (103 assertions) |
| `tests/game-shell-test.mjs` | Part K added (120 assertions) |

⚠️ **THE COSMETIC WORK IS NOT BROWSER-VERIFIED; THE TICK FIX IS NOT EITHER.**
⚠️⚠️ **AND THE TICK FIX IS THE FIRST THING IN THIS ROUND THAT REACHES A WRITE.**
It does not change what is written or where — `flushArcadeSeconds()` and its
`arcade` source field are untouched — but it is the difference between that path
running and never running. ⭐ **What to watch on the first real run: whether the
`arcade` source field appears in `typing_logs` and whether that is the ruling
Jake wants**, since `daylog.js`'s `SOURCE_FIELDS` had two sources and this makes a
third one live in a classroom rather than in a comment.

## Round 100b (Franklin) — 2026-09-09 — Jake's actual screen

⚠️ **ONE NAME PER CONVERSATION.** Jake: *"Each conversation gets one name, not one
every back and forth."* Round 100 was signed "Lambert" and should not have been —
⚠️⚠️ **and `Round 32 (Lambert)` already exists**, so it was a duplicate as well as
a second name. The no-reuse check I claimed to run omitted `ROADMAP.md`. Rounds
99, 100 and 100b are all **Franklin**.

⚠️⚠️ **TWO OF THE FOUR REPORTS WERE ONE DEFECT.** `game-chrome.js`'s `destroy()`
removed the overlay `wrap` and **left the button bar on the page** — with a
`barHost` the bar has a different parent, and `arcade.html`'s `play()` destroys
and re-mounts on every launch, so a second run appended a second set of controls.
That is *"the buttons are currently duplicated when I'm paused"*. ⭐ **And it is
also why the page was too tall**: the extra stack contributed its own min-content
height to the grid row, so the flank cards outgrew `#stage` and the radar
stretched with them. `v1.6.0` removes the bar in `destroy()` and sweeps stale
bars on mount. ⚠️ **The lesson: a teardown must undo every attachment, not the
obvious one.** The moment `mountChrome()` gained a second parent in Round 94 it
needed a second removal, and nothing failed loudly because the leak looks like a
layout opinion.

⭐ **THE FLANKS FIT INSIDE THE STAGE NOW RATHER THAN COMPETING WITH IT.** A grid
row is as tall as its tallest item's min-content, so every floor inside a flank
card was bidding against `#stage` for the height. `.side-card` is
`min-height: 0; overflow: hidden`, the control stack likewise, and the canvas
floors dropped to 200/260px — ⚠️ **floors exist only so `fitCanvas()` never
measures a zero-height box on the first frame; they are not target sizes.** At
Jake's own viewport (~745 CSS px, so a 581px stage) the left flank needs 358px and
the right 480px, both comfortably inside it — so the radar is now whatever height
the screen leaves it, which is what he asked for.

⭐ **THE COUNTDOWN IS ALSO DRAWN BIG IN THE MIDDLE OF THE FIELD**, same digits,
same drawn font, from the same `countdown` variable. ⚠️ This reverses
`drawGauges()`'s own *"one readout, one number"* note, and the distinction is
worth keeping straight: that rule forbids a second thing **counting**, and Round
95 had to delete a genuinely duplicated readout where the strip flanks and the
console each computed a WPM. One source displayed twice is emphasis. ⚠️⚠️ **AND IT
IS STATIC** — the DOM countdown it replaces animated its scale every frame, and a
large centred numeral that pulses is the periodic large-area luminance change
`drawHitFeedback()` stopped doing a full-screen fill to avoid.

⭐ **BANKED IS A SEVEN-SEGMENT READOUT**, per Jake: *"That should look very
similar to the run clock at the top."* ⚠️ The standing rule that a child must not
read "28 WPM" and "14m today" as facts of the same kind is preserved by **ink and
row label**, not by typeface: the run clock is red, these are the blue total ink.
⚠️⚠️ **`drawSevenSeg()` cannot be handed "1h 20m"**, and the tempting fix is a
`Math.floor(sec/60)` inside the panel — the second formatter `game-deadline.js`
has warned about since Round 95. `minuteLines()` emits **both shapes from one
function over the same seconds**, and the harness pins that the banked block does
no arithmetic of its own.

⚠️⚠️ **A FOURTH DUPLICATE, FOUND IN THE SCREENSHOT AND NOT REPORTED.** *"0 WPM
100% TARGET 25/90%"* sits on a plate over the sky in Jake's image while the
console prints the same four numbers to the right. `drawHudTop()` is the
no-keyboard fallback, and with the keys toggled **off** `kbH` is 0 — so the
branch ran even with a console present. The strip flanks stood down for exactly
this reason in Round 95; this branch never did. Gated on `!gaugeCtx` now.

### ⚠️⚠️ Two harness holes, and the second is the interesting one

`arcade-panels-test.mjs` **v1.2.0**, 122 assertions, Part G added for all four
reports. Mutation-verified five ways — the bar leak restored, the HUD plate
ungated, the flank floors put back, a dimming wash behind the countdown, and a
time-driven pulse on it.

* ⚠️ **A mutation passed by CRASHING.** Pulsing the overlay via `ctx.translate()`
  threw on a recorder that lacked the method, which reads as a caught mutation
  and is not — the harness died instead of disagreeing. A recorder missing a
  method it should have is a hole in every assertion downstream of it.
* ⚠️⚠️ **"IT DOES NOT PULSE" CANNOT BE PROVEN BY SAMPLING.** Scaling by
  `Math.sin(Date.now())` passed all 120 assertions, because two back-to-back
  draws land in the **same millisecond**. A property about *all t* cannot be
  established by evaluating at one t. ⭐ The check is structural now: no clock and
  no randomness reaches the overlay, so there is nothing to pulse with — which
  guards the photosensitivity rule rather than merely describing it.

⚠️ **NOT VERIFIED IN A BROWSER.** ⚠️ **Nothing here touches a count, a grade or a
write.**

## Round 100 (Franklin) — 2026-09-09 — the flanks stop having bare space, for real

⚠️⚠️ **ROUND 99 ANSWERED *"big chunks of empty space don't fit the vibe"* WITH
TALLER FIXED HEIGHTS, AND A FIXED HEIGHT CANNOT ANSWER THAT QUESTION.** Measured
after the fact against `#stage`'s own `height:78vh`:

| viewport | stage | bare left column | bare right column |
|---|---|---|---|
| 800px | 624 | 158px | 40px |
| 900px | 702 | **236px** | 118px |
| 1200px | 936 | **470px** | 352px |
| 700px | 546 | 80px | **−38px (overflowed)** |

The same constant was simultaneously too small and too large, which is the
signature of a number that should not have been a constant. `align-items` on the
stage grid is `stretch` now, so a flank card is as tall as the stage; the
canvases flex, and `game-layout.js` holds **floors and ceilings, not heights**.

⚠️ **THE FLOOR IS MANDATORY, NOT TIDINESS.** `fitCanvas()` sizes the drawing
buffer from `getBoundingClientRect()`, so a canvas whose height comes only from
its own content resolves to **zero** on the first frame and the panel renders
blank until something triggers a resize. Round 99's own comment warned about this
— flexing is exactly when it becomes reachable.

⭐ **AND THE SPARE HEIGHT IS SPENT, NOT LEFT.** The left column gives it to the
radar, with a fixed-height **threat board** beneath: which landmark is SHIELDED,
EXPOSED or LOST, with one lamp per standing shield. The right column gives it to
the buttons, capped at 68px — they are the only way off this page for a student
on an iPad with no keyboard attached, so bigger is strictly better up to a cap.

⚠️⚠️ **THE THREAT BOARD EARNS ITS PLACE VIA THE ESCAPE KEY, WHICH IS THE TEST
ANYTHING ON A FLANK HAS TO PASS.** A bare panel and a panel of decorative lamps
both fail Jake's brief, and the second is worse: a child who learns the lights
mean nothing stops reading the panel that also carries the gate. The game's
central tactical choice is abandoning a word to save a different landmark, and
that requires knowing which one is exposed — previously readable only off the
skyline, while words were falling. It also makes the six-lives mechanic visible
for the first time, because spent shield lamps are drawn as well as standing ones.

⚠️ **COUNTS CROSS THE SEAM, NEVER GEOMETRY**, and the count uses the *same*
predicate `covered()` does. Two different tests for "is this lane protected"
would be a second copy of the rule that decides whether a landmark falls; the
panel must agree with the game by construction rather than by coincidence.

### ⚠️⚠️ THE HARNESS I WROTE TO CATCH THE WORST BUG ON THIS PANEL COULD NOT SEE IT

`arcade-panels-test.mjs` **v1.1.0** gained Parts E and F. Part E's first draft
asserted that SHIELDED, EXPOSED and LOST each appeared **somewhere** on the
board. ⭐ **Mutation testing walked straight through it**: swapping SHIELDED and
EXPOSED in `drawThreatBoard()` left all 94 assertions green. That is the worst
available bug on this panel — it sends a child to defend the lane that is already
safe — and the check written for it was blind to it.

**A presence check is not a correctness check.** The row is the unit now: a state
word must share its row's baseline with the landmark name it describes, and lamps
are counted per row rather than panel-wide. Re-mutated: both the inverted state
and lamps counted from the wrong lane now go red.

⚠️ Part F pins the layout fix itself, including **the exact non-fix Round 99
shipped** — restoring `align-items:start` and an inline `height:420px` turns it
red. That assertion would have caught the previous round.

⚠️ **NOT VERIFIED IN A BROWSER**; the geometry and the arithmetic are proven and
the appearance is not. ⚠️ **Nothing here touches a count, a grade or a write.**

## Round 99 (Franklin) — 2026-09-09 — the window and the console

Jake, on the two arcade side panels: *"The left panel radar grid is pixellated,
which is weird."* / *"On the right, I want something more intentional and that
better fits the space."* / *"We're looking out a window on the field of battle,
and the space on either side is the console itself. we wouldn't leave parts of it
bare — we'd have information, or buttons, or lights, or something helping us make
battle decisions. This is a battle station, not a computer game."*

⚠️⚠️ **ROUND 97 GOT THE SCOPE OF A STYLE INSTRUCTION WRONG, AND JAKE CORRECTED
THE ASK HIMSELF.** *"When I wanted it chunkier, I was referring to the overall
look, and especially the right card. I did not actually specify that, though, so
you delivered a version of what I said."* ⭐ **The scope was inferable from the
thing being styled**: the left panel is the WINDOW, the right card is the
CONSOLE. `game-draw.js` **v1.4.0** draws the radar as stroked pale-green arcs;
the lattice stays on the gauges, where the harness still requires it.
`RADAR_CELL` is deleted rather than left for someone to re-use. ⚠️ The old
behaviour was PINNED by `arcade-lesson-test.mjs`, so the reversal is an edited
assertion with the superseded one quoted above it — not a regression.

⚠️⚠️ **THE THREE RINGS NOW MEAN SOMETHING.** Round 95 used `[0.25, 0.5, 0.75]` —
arcs at arbitrary fractions of a panel. Per Jake's ruling they are `DOME`,
`MIDWAY` and `SCREEN`, expressed in the same normalised `ny` depth a contact
carries, with the not-yet-spawned word in a reserved band **above** the screen
ring. So there is a word inbound during the countdown, which is what he asked
for.

⚠️⚠️ **THE CONTACT FADE WAS A PLAYABILITY BUG, NOT A LOOK.** *"Each word fades
out the whole grid, too, making it impossible to actually start typing the next
possible word."* Round 95 ramped every contact's alpha over its first 15% of
descent — dimmest exactly when a fast student wants to read ahead, which is the
panel's whole purpose. Deleted, not shortened. The inbound word is the only
changing alpha left, and the harness caps that at one.

⭐ **THE CONSOLE.** Two composite gauges (a segmented ring for the value, a
lamp bar with tick marks and stoplight zones for the gate), a seven-segment
clock, the shield count, the run quota and the banked totals — plus the control
bar restyled as console hardware to fill the column. ⚠️ **The stoplight never
colours a number the gate does not judge**: a drill carries `minWPM: null`, and
a red bar there would invent a failure `learn.js` deliberately refuses to
report. It prints `NO GATE` instead.

⚠️⚠️ **THE DIGITS ARE DRAWN, NOT DOWNLOADED.** A seven-segment webfont is a
network dependency on a page a child opens behind a district filter, and canvas
does not wait for fonts — `fillText` with an unloaded family draws the fallback
silently, so the clock would be the one element whose appearance depended on the
wifi holding. `drawSevenSeg()` has no dependency and cannot fall back. Unlit
segments are drawn too, which is most of what makes it read as an LED panel.

⭐ **THE COUNTDOWN MOVED INTO THAT CLOCK, AND ROUND 94's RULING IS INTACT.** It
said the countdown must not cover the radar and must not migrate to a side card;
the READY/PAUSED/RESULT panels did not move, and the harness still pins that.
Three digits did. ⭐ It serves the original reason **better**: the point of not
covering the scope is that the inbound word is on it, and those three seconds are
when a student is meant to read it. ⚠️ **Opt-in via `onCountdown`** — Escape Key
and `learn.js` have no console, so an unconditional move would have silently
deleted their countdown.

⭐ **`tests/arcade-panels-test.mjs` v1.0.0 — 67 assertions — RUNS THE PANELS
INSTEAD OF READING THEM.** Two arcade defects have reached a classroom past a
fully green suite (a backtick in a CSS template literal; a splice that left a
function unterminated, both side canvases blank). `module-parse-test.mjs` closed
the parse half; **parsing is not drawing.** This calls the three draw functions
against a recording 2D context and asserts geometry, because no regex can tell
you the DOME ring ended up above the SCREEN ring. ⚠️ Part B is Rule 10 in the
strict sense — it **fails against the shipped fade** and passes against the fix.
**Mutation-verified four ways**: fade restored, rings swapped, preview clamped
onto the screen ring, gate invented for an ungated drill. ⚠️ Every assertion is a
relationship, never a pixel literal, because `game-layout.js` exists to be
edited.

### ⚠️ Three defects found on the way through, none of them the assignment

* **`--gc-bottom` was being set to `NaNpx` on every `layout()`.** Round 94
  retired two constants and commented them out; `game-deadline.js` kept reading
  them, inside a `try {} catch (_) {}` that swallowed the evidence. ⭐ Deleting a
  constant means deleting its readers in the same edit — the Rule 9 shape.
* **`arcade.html` had two `ARCADE_PAGE_VERSION` constants, already drifted**
  (3.1.0 vs 3.2.0), the second read by nothing and colliding with nothing only
  because module blocks have separate scopes. **Rule 9 at its smallest.**
  Deleted.
* **`arcade.html`'s header said v3.0.0 while its constant said 3.1.0** — set by
  Round 98, the round that existed to stop this. It is the one arcade file whose
  two halves nothing checks.

### ⚠️⚠️ The fifth read-a-comment-as-code, exactly as predicted

Round 98 wrote: *"Strip comments before any 'does the code do X' check. Assume a
fifth."* **The fifth arrived in this round's own new assertions** — two checks
requiring `RADAR_CELL` and `RADAR_FADE_IN` to be *deleted* went red against
correct code, because the block that deletes them explains itself and a
substring search cannot tell an obituary from a declaration. ⚠️ The temptation
was to reword the comment; that makes the prose worse to keep a broken check
green. `arcade-lesson-test.mjs` **v1.1.0** has a `stripComments()` helper.
**Assume a sixth.**

⚠️ **NOT VERIFIED IN A BROWSER.** The geometry is proven and the appearance is
not; see HANDOFF's Round 99 block for the four things to confirm on screen.
⚠️ **Nothing here touches a count, a grade or a write.** No Rule 9, 10 or 11
surface moved — the panel reads `d.report()` and draws.

## Round 98 (Sholes II) — 2026-09-09 — the arcade starts telling the truth about itself

Jake, 2026-09-09: *"you're not really following many of our normal protocols -
and I've been too excited to notice. Pages don't have version banners, there's no
handoff, you haven't named yourself."* All three were true, and the first one had
already produced a real defect.

⚠️⚠️ **FOUR ARCADE FILES SPENT TEN ROUNDS LYING ABOUT THEIR OWN VERSION.**
`game-draw.js` header v1.2.0 / constant 1.0.0; `game-deadline.js` 1.5.0 / 1.0.0;
`game-chrome.js` 1.1.0 / 1.3.0; `game-layout.js` had **no constant at all**.
README's bump-both rule is enforced only for files in `versions.js` SOURCES, and
the arcade is deliberately not registered — **so it fell in the gap between two
correct decisions.** A classroom running a stale arcade file would have reported
itself as current. All five synced; `tests/arcade-versions-test.mjs` discovers
the files and pins header-to-constant agreement. ⭐ It is explicitly marked for
deletion when the arcade joins `versions.js`.

⭐ **`arcade.html` v3.1.0 gets a hover/click build panel** — the instrument
HANDOFF §2 describes, since there is no command line in a classroom. ⚠️ It is
**its own module and imports no Firebase**: the app module dies wholesale if the
SDK fails to load, and a build panel that only works when the app works is
useless at exactly the moment somebody needs it. Verified with Firebase entirely
unreachable — the panel still reports every version. It also states plainly that
it cannot see `firestore.rules`, which is deployed by hand and is a different
object from the file in the repo.

⚠️ A thirteen-round handoff block was written covering rounds 86-98, including
the three defects that reached a classroom and why no harness caught them. It
should have been thirteen blocks.

## Round 94 — 2026-09-08 — the buttons stop covering the game

Steps 1 and 2 of `ARCADE-SIDE-PANELS-PLAN.md`, which that plan is explicit must
ship without the radar: *"if the radar needs iteration, the button fix should
not be waiting on it."* Steps 3-5 are untouched.

⭐ **THE FIX FOR "the buttons are a nightmare" IS NOT A BETTER `bottom` VALUE.**
A floating bar over a full-bleed canvas has nowhere to sit that is not on top of
something — three rounds of repositioning it proved that by failing three
different ways. `game-chrome.js` **v1.3.0** takes an optional `barHost`; given
one, the buttons are an ordinary block in an ordinary card and cannot cover
anything by construction. `CHROME_BOTTOM_FRACTION` and
`CHROME_BOTTOM_NO_KEYBOARD` are retired, commented out with a note not to revive
them. Hosts that pass no `barHost` (learn.js, Escape Key) keep the old floating
bar unchanged.

⚠️ **THE COUNTDOWN AND MODAL DO NOT MOVE.** Jake ruled the countdown must not
cover the radar, which means it must not migrate to a card either — it overlays
the thing it counts down to.

⭐ **THE PLAY AREA GOT BIGGER, NOT SMALLER.** `.wrap` 760 → 1320: the old cap
was costing more than the panels do. Measured in a browser at four viewports —
**782 / 742 / 740 / 750px**, against 724 before. The plan's estimate of 816 did
not account for the panel's own padding; the measured number is the true one.
Radar folds out below 820 and controls drop below the frame under 1150, per
Jake's fold order.

⚠️⚠️ **THREE SIBLING CANVASES, NOT ONE WIDE CANVAS WITH AN INSET PLAYFIELD.**
Lane positions and dome radii are derived from the play canvas's own `W`, and
the radius **is** the coverage test that gives the city six lives. Round 91
shrank it for looks, silently ended the three-deep overlap, and it looked fine.
Siblings put none of that arithmetic in play. ⚠️ And the property is re-proved
rather than assumed: `arcade-lesson-test.mjs` Part E asserts the overlap at
seven play widths from 700 to 1284, asserts the outer pair still does NOT reach
each other (or the graduated reveal collapses), and asserts the play column can
never be floored below 724. Mutation-verified by widening the panels until the
play area would shrink.

## Round 93 — 2026-09-08 — arcade time actually counts

`daylog.js` **v1.10.0** added the `arcade` source last round; this round made a
write of it survive contact with the rules.

⚠️⚠️ **THE WRITE WAS REJECTED BY firestore.rules AND WOULD HAVE FAILED IN
SILENCE.** `validDailyLog()` ended with *"at least one recognised seconds field
must exist"* — listing `seconds`, `secondsLibrary`, `secondsSchool`. An
arcade-only flush names none of them, so every write from `arcade.html` was
refused: the student plays, banks nothing, and no error reaches them. Rules
**v2.13.0** accepts and bounds the arcade triple.

⚠️ **AND THE PAYLOAD WAS MISSING ITS ENVELOPE.** `dayLogPayloadFor()` returns
only the three source fields, but `validDailyLog()` requires `uid` and `date` on
the merged result — so an arcade write to a day the student had not otherwise
touched would CREATE the document and be rejected. The write now carries the
same envelope `learn.js` sends, and calls `noteDay()` **before** it, because
logdays.js's ledger may be a superset of the logs and never a subset — a day
present in `typing_logs` but absent from the ledger is planned as a skip by
`readWeek()`, and a skip reads as a zero. The student's own minutes would have
gone *down* after playing.

⚠️ **Both were found by reading, not by testing** — the emulator suite cannot run
in this environment — so `arcade-lesson-test.mjs` now pins the envelope, the
ledger ordering and the rules clause. ⚠️ That rules assertion took **three**
attempts to make real: it first matched the string in the rules' own header
comment, then matched the bounds line rather than the accept clause, and passed
against a deleted rule both times. Mutation-verified.

## Round 87 (Merritt) — 2026-09-08 — ⚠️⚠️⚠️ "Most Popular" counted a field that does not exist, and the harness required it

**Jake came in about the Library page.** Two rows rendering as 1.5 rows, no
author on either, a Featured shelf that never changed, and *"the real issue"* —
a popularity sort that was plain alphabetical. Baseline confirmed before
touching anything: **87 harnesses, `audit:versions` 0 problems.**

### ⚠️⚠️⚠️ ROADMAP 54, REOPENED AND CLOSED — `typing_logs` HAS NO PER-BOOK FIELD

`reports.html` v2.40.0 counted each book with a `getCountFromServer()` filtering
`typing_logs` on `bookId`. **Every writer of that collection was checked** —
`game.js`'s flush and guest carry-over, `learn.js`'s carry-over, and
`daylog.js`'s `dayLogPayloadFor()` / `carryOverPayloadFor()` which build the
payload for all of them. The fields are `uid`, `email`, `displayName`,
`classId`, `schoolId`, `date`, the seconds/chars/mistakes triple and
`lastUpdated`. That is the whole document.

⚠️⚠️ **AND IT COULD NEVER HAVE CARRIED ONE.** `typing_logs` is keyed
`{uid}_{date}` — one merged rollup per student per **DAY** — so a child who
reads two books in a period has ONE document with no single book to name. The
field lives on `typing_sessions`, the per-sprint rollup.

The query matched nothing, eighty zeros were written to `settings/popularity`,
and `sortBooks()` fell through to its `|| byTitle(a, b)` tiebreak. ⭐ **The
button worked perfectly. It faithfully counted zero, eighty times.**

⚠️⚠️ **`popularity-sort-test.mjs` v1.0.0 PINNED THE BROKEN QUERY AS A
REQUIREMENT** and stayed green for a round. All 27 of its assertions compared
the code against expectations invented in the same session as the code — **Rule
10 in one sentence.** Now **v2.0.0, 48 assertions**, whose new **Part E is a
ratchet**: it derives the fields `typing_logs` writers actually write (brace-
matching the four `setDoc()` payloads and *calling* `daylog.js`'s two builders
on both sides of the source-split cutover, never mirroring a list) and refuses
any filter on the page naming a field outside that set. **Mutation-verified
twice** — with the old query restored, and with `date` renamed to an invented
`dayKey`, to prove it guards the class and not the keyword.

⭐ **Jake chose the new source: `users/{uid}/progress`** — one document per
student per book, never TTL'd, so the score is *how many children have started
this book*, all-time. It needs **no console index change** (the obvious repair,
`typing_sessions.bookId`, is exempted from single-field indexing in
`firestore.indexes.json`, and Jake has no CLI) and **no rules change**
(`isSuper()` already reads that path; a `collectionGroup()` query would have
needed a new `match /{path=**}/progress/{id}`, and the harness pins that no such
rule was opened *and* no such query exists, so a later round cannot land half
the pair). ⚠️ It **ignores the scope pickers** and does not reuse
`readRosterUids()`: `settings/popularity` is one library-wide document, and
counting the selected class would publish one period's taste as the whole
library's order. ⚠️ **An unreadable student is a MISS, never a zero.**

### ⚠️⚠️ RULE 10 IS NOT SATISFIED YET, AND THE FIX SHIPS WITH ITS OWN INSTRUMENTS

**The new count was never executed.** This container cannot reach Firestore, so
none of that page's code ran — **the exact condition that produced the defect
above.** So the panel gained **Dry run** (counts and displays; `setDoc` appears
nowhere in it, asserted) and **Show saved** (reads the document back, including
a new `basis` field that tells an all-zero v2.40.0 map from a real one on
sight). ⚠️ **Item 54 stays open until Jake runs all three in order.**

⭐ **And `index.html` now admits when it has nothing to sort by** — an all-zero
map and a real one were indistinguishable from the shelf, and that silence is
why this survived a round.

### ⭐ THE TWO SPECIAL ROWS — `index.html` v3.23.0

⚠️⚠️ **THE WONK WAS A LOAD-BEARING INVARIANT DOING WHAT IT WAS WRITTEN TO
PREVENT.** `.continue-grid` declared `.library-grid`'s `auto-fill` tracks with
each card at `grid-column: span 2` so edges landed on shelf column lines — but
the shelf is capped at `max-width: 1100px`, **five columns at every desktop
width**, and three 2-span cards need six. The third wrapped.

Two equal columns cannot wrap: at five shelf columns each card is **2.5 columns**
(Jake's own number), and at four it is exactly two, landing back on the shelf's
lines for free. ⚠️ **`CONTINUE_MAX` and `FEATURED_MAX` are load-bearing now**
and are both 2 — `FEATURED_MAX`'s comment had said *"not load-bearing, just
matching"* for two rounds. **Part F reads the expected count out of the CSS**,
not from a literal in the test. ⚠️ It costs Continue Reading its third card,
accepted: the row is the shortcut, not the record.

Author line on both rows from `book.author`, same field and presentation as the
shelf's `.book-author`. ⭐ The dead vertical space Jake noticed is one
declaration — `justify-content: center` — **and it only moves the Featured
cards**, because a Continue card's `.continue-meta` has `margin-top: auto` and
an auto margin absorbs all free space before `justify-content` gets a say.

### ⚠️ FEATURED WAS DETERMINISTIC AND THE HARNESS HAD PROVED IT WAS

Only the *fallback* ever rolled dice; the newest branch was sort-then-slice with
no shuffle, so the row froze for as long as anything sat in the 14-day window —
**three books did.** B1–B4 and E5 all pinned that ordering. Now a mixture:
`FEATURED_NEW_SLOTS = Math.max(1, FEATURED_MAX - 1)` reserves a slot for a new
book drawn at random from inside the window, the rest are the untyped discovery
draw, the badge is **per card**, and a last-resort fill replaces v3.19.0's
behaviour of **hiding the row entirely** from a student who had started every
book.

⚠️⚠️ **A HAZARD I GOT WRONG, RECORDED RATHER THAN QUIETLY DROPPED.** E7 claimed
to guard the stamp's new-id component against a stale "New" badge; deleting that
component left it **green, 34/34**, because `newIds` is derived fresh every
render *outside* the cache. E7 keeps the behaviour with the negative result
written into it, and **E8** is the check that genuinely fails without it: a book
**replaced** in a live tab must still earn the reserved slot, and without the
re-roll the frozen pick can still point at the **deleted** book.

### NOTES

* ⚠️ **The comment-stripping trap, fourth and fifth instance.** Round 86
  predicted a fourth by name. `renderFeatured()`'s comment explains why the
  row-wide `isNew` was removed and D6's grep read the explanation as the
  violation; the popularity harness hit the same thing against `reports.html`'s
  own write-up of the fix. **Expect a sixth.**
* ⚠️ **Nothing rendered was looked at** — ROADMAP § CONVENTIONS requires it for
  a layout round and this container has no browser. The grid arithmetic is
  derived and asserted; the pixels are Jake's to confirm.
* **Untouched, on Jake's instruction:** `learn.js`, `arcade.html`, `game.js`,
  every `game-*` module. **Upload set: `index.html`, `reports.html`.**

## Round 86 (Victor II) — 2026-09-08 — ⭐⭐⭐ COMMIT 1000: the arcade lands, and kids can play a real lesson

**The milestone commit Jake saved for the games.** Round 82 (Victor) built them
in a side session and handed over a zip; this round folded them in and wired
**Deadline** to real lessons so children can play it against the same targets
School grades them on.

### ⭐ THE DROP, AND WHAT WAS CHECKED BEFORE TRUSTING IT

Eight modules, three harnesses, a bench page, four docs, one rules proposal.
Ran the suites before reading the prose: **193 game assertions pass**, and all
59 seam assertions still hold against a repo that moved four rounds under them.

⚠️⚠️ **ONE REAL DEFECT ON INTEGRATION.** `game-assumptions-test.mjs` — the
harness whose whole job is protecting the games from roadmap work — **would have
been permanently red the moment it was registered, while passing 59/59
standalone.** The runner marks a harness bad on its OUTPUT matching
`/FAIL|UNSAFE|\bERROR\b/`, and one assertion LABEL read "IF THIS FAILS".
Reworded, with a note at the site. Never put those words in an assertion label.

### ⭐ arcade.html v2.0.0 — DEADLINE ON A REAL LESSON, AT ITS REAL GATES

Jake: *"kids who are typing actively doing the final lesson and then playing
deadline - seeing if they line up."* A student picks a lesson they have reached
and a run inside it, plays at that run's own `minWPM`/`minAccuracy`, and gets a
table putting the game result beside the same targets.

⚠️ **v1.0.0 was a forwarder to `tools/game-lab.html` and that was wrong** — the
lab's toolbar lets a child set their own gate, which makes the comparison
worthless. The lab is unchanged; this is a second page for a different reader.

⚠️⚠️ **Only runs with a speed gate are offered.** `gatesForRun()` returns
`minWPM: null` for drills, so a drill has no WPM to line up with — and the three
types that DO carry a gate are deterministic text on the lesson document, so the
page reproduces them exactly without lifting `buildSequence()` out of `learn.js`.
**110 playable runs across 32 of 47 lessons, gates 15/18/20/25, 66 drill runs
excluded.** Run numbers come from `runPlan()` and mean what `learn.js` means —
**zero chunk mismatches across all 110**, or every comparison would be off by a
run, silently.

⚠️ **Nothing is saved.** Jake: *"No need to save. This is only a test and won't
be rolled out to everyone."* Two `getDocs` on load, nothing per launch, no
writes at all.

### ⚠️ WHAT COULD NOT BE VERIFIED, SAID PLAINLY

This environment blocks `gstatic.com`, so the Firebase SDK never loads and
`arcade.html`'s own code never executed here. The module graph resolves and the
JS is valid, but the dropdowns, a real run, and the two load timeouts are
**unverified**. The Deadline engine itself WAS driven end-to-end in a browser
through the bench. Jake was told before shipping.

### Bookkeeping

New harness `tests/arcade-lesson-test.mjs` (26 assertions, mutation-verified);
Round 82's three registered. ⚠️ It failed its own first run by reading
`arcade.html`'s *"DO NOT ADD A typing_logs QUERY"* warning as the violation it
warns against — comments are stripped before structural checks now, exactly as
`staff-tokens-test.mjs` already documents. **Third time this repo has hit that.**
87/87 harnesses pass; `audit:versions` 0 problems. ⚠️ The games are deliberately
NOT registered in `versions.js` — that waits for the deploy that wires them.

## Round 85 (Caligraph) — 2026-09-08 — a finished book leaves the shelf it was finished from

Jake asked for something knockable-out before commit 999, then found a real bug
mid-round. Ran `npm test` and `npm run audit:versions` first — 82/82, 0
problems, Round 84's claim exact.

### ⚠️⚠️ A FINISHED BOOK NEVER LEFT "CONTINUE READING"

Jake, 2026-09-08: *"It's still showing in my continue reading menu, although
I'm definitely done with it. Got to the library from the finished page, in
fact."*

The row had **no concept of "finished" at all** — `renderContinue()` filtered
on *has a progress timestamp* and nothing else, and a just-completed book is
always the most recently touched thing a student owns, so it sat at the TOP of
the row permanently. `game.js`'s completion branch was the only place in the
app that knew a book was over, and it wrote nothing down: there was no field
for `index.html` to ask.

`game.js` **v3.51.0** stamps `finishedAt` on the progress document, riding in
the write that branch already triggers. ⚠️⚠️ Flushed explicitly, and that is
load-bearing: `pagehide` only does `walSave()`/`flushSessionsNow()`
(localStorage, no Firestore progress write), and `visibilitychange:hidden`
reaches `flushAll()` only past a time/delta gate — a student clicking "Back to
the library", the button the completion modal itself draws, satisfies neither.

`index.html` **v3.22.0** filters through `isFinished()`. Every book finished
before v3.51.0 has no stamp, including the one in the report, so there is a
legacy fallback — deliberately conservative, because leaving a finished book in
the row is the bug, but hiding an unfinished one deletes a child's way back to
it from the row built to get them back to it. ⚠️⚠️ The fallback is **not**
`completedChapters.length >= bodyTotal`: front matter is typeable, lands in the
same array, and `bodyTotal` counts body chapters only, so a padded array would
hide a half-read book. It requires the current position to be the last body
chapter AND that chapter to be completed. `renderBooks()` is untouched — a
finished book stays on the shelf.

⭐ The first draft of the front-matter assertion **passed against the naive
implementation** — its `bodyIndex` was mid-book, so the index guard rejected the
case before the count ran. Caught by mutating the source and noticing the test
stayed green. A test that cannot fail is not coverage.

### ⚠️ THE BOOKS CSV EXPORT NAMED ITS FILE FROM A UTC DAY

`admin.js` **v3.55.0**. `toISOString()` rolls over at 7pm Central (6pm CST), so
an evening export was named with tomorrow's date; now `daylog.js`'s
`localDateStr()`. Filed-not-fixed for four rounds and that was right — it
touches a filename nothing reads back, and Jake exports during the school day.
Fixed because the round had room, not because the risk was re-assessed. ⚠️ The
class is the point, not the instance: the same mistake has now been found in
`sessionLogAdopt()`, `reports.html` (twice), and `generatePractice()`. A grep
for `toISOString()` is **not** a bug list — every other hit is a
`createdAt`/`updatedAt` timestamp where UTC is correct.

### Bookkeeping

New harnesses: `tests/finished-book-test.mjs` (22 assertions) and
`tests/csv-export-date-test.mjs` (5), both registered and mutation-verified.
83/83 pass; `audit:versions` 0 problems. `admin.js` v3.48.0 archived to
§ ARCHIVED FILE HEADERS for the 8-entry budget.

## Round 84 (Remington) — 2026-09-08 — a search box on the stacks, for the reader who already knows

**Came in cold on Jake's instruction to keep going** — this closes out his own
queue for the run-up to commit 1000 (week anchor, popular sort, book search),
leaving only the three typing games still waiting on material that hasn't
arrived. Ran `npm test` and `npm run audit:versions` before reading a line of
prose — 80/80, 0 problems, Round 83's claim exact.

### ⭐ SEARCH, PLACED WITHOUT EITHER OF JAKE'S OWN TWO SUGGESTIONS

`index.html` **v3.21.0**. Jake, 2026-09-03: *"a search feature on the
stacks... maybe to fill in blanks by resume? Or in the open padding on the
left or right? I dunno."* Both suggestions depend on space that only exists
sometimes — the resume row has slack only when a student has fewer
in-progress books than it has columns for, and the side padding only exists
on a wide screen. A control this central can't come and go by how many books
a student happens to be reading. Shipped as its own filter-bar row, above
Genre, at every width — same footing as Ages/Lead and Sort below it.

⚠️⚠️ **Rendered and looked at, not guessed from CSS.** Playwright was already
available in this environment; built a fixture from the real, updated file
and screenshotted it at desktop and mobile widths before calling it done.

`matchesSearch()` is a plain, case-insensitive substring match on the raw
title/author — deliberately not run through `titleSortKey()`/
`authorSortKey()`, which fold names and strip articles for ordering and would
make "Grahame" fail to find "Kenneth Grahame." Composed into the same filter
pass as age and protagonist, one array walk, not two. `.filter-search` is its
own CSS class, not `.filter-select` — that rule sets `cursor: pointer`, right
for a dropdown and visibly wrong for a text box. No debounce — the library is
already fully in memory for every other filter on this page.

Continue Reading and Featured are deliberately not filtered by search — Jake's
own framing treats those as serving the child who doesn't know what they
want, and blurring them back together would undo that distinction.

### Bookkeeping

New harness: `tests/search-test.mjs` (23 assertions, 2 mutation-verified),
registered. `tests/sort-test.mjs` had one regex loosened for a line break
`matchesSearch()` introduced into an existing call — assertion intent
unchanged. 81/81 harnesses pass; `npm run audit:versions` 0 problems.

## Round 83 (Densmore) — 2026-09-07 — library popularity, derived from writes that already happen

**Came in cold on Jake's instruction to keep going with his own queue** — week
views shipped last round, popular sort is this one, book search and the three
typing games at commit 1000 are what's left. Ran `npm test` and `npm run
audit:versions` before reading a line of prose — 79/79, 0 problems, Round 82's
claim exact.

### ⭐ THE READ-COST QUESTION, ANSWERED FOR REAL

Jake, 2026-09-03: *"I wish there was some way to sort by most popular, but I
know that would take another read or write, and it's probably not worth it."*
He was right to distrust a live counter and wrong that it needs a new write —
`session-log.js` already stamps `bookId` on every chunk it writes.
`reports.html` **v2.40.0**: a new "LIBRARY POPULARITY" panel, visible only to
`isSuper()`. `recalculatePopularity()` reads the book list once, then runs one
`getCountFromServer()` per book against `typing_logs` — an aggregation query,
not a read of every session — only on an explicit click. **No new write
anywhere on the student path.** `firestore.rules` **v2.12.0**:
`settings/popularity` joins `settings/goals` as guest-readable; write stays
`isSuper()`-only.

### ⭐ THE SORT ITSELF IS OPT-IN — THE ACTUAL RULING IS STILL OPEN

`index.html` **v3.20.0**. "Most Popular" is a new option in the sort control,
not a change to the default — Jake's own text leaves that as an open question,
and with eighty books and a discovery problem already open (ROADMAP 53), a
popularity default could bury the tail further. ⚠️⚠️ Zero added cost for a
student who never touches it: `settings/popularity` is fetched lazily, on
first selection of that sort, never on page load, and stays cached for the
rest of the page's life. A book missing from the counts (never typed, or
uploaded since the last recalculation) sorts as zero, tied at the bottom on
title — never crashes, never outranks a book that's actually been measured.
No document at all silently degrades to plain title order.

### Bookkeeping

New harness: `tests/popularity-sort-test.mjs` (27 assertions, spanning
`reports.html`/`index.html`/`firestore.rules` in one file since the feature
only works if all three agree on the same document shape), registered. 80/80
harnesses pass; `npm run audit:versions` 0 problems. No header-budget
archivals needed this round (`firestore.rules` isn't subject to the 8-entry
cap — it's deliberately excluded from `versions.js` SOURCES, see its own
header note).

## Round 82 (Crandall) — 2026-09-07 — a class can choose its own week

**Came in cold on Jake's instruction to pick up his own queue** (week views →
book search → popular sort) while he assembles material for three typing
games he wants to land at commit 1000. Ran `npm test` and `npm run
audit:versions` before reading a line of prose — 78/78, 0 problems, Round 81's
claim exact.

### ⭐⭐ ROADMAP 58 CLOSED — THE ANCHOR IS PARAMETERISED, NOT JUST COLLAPSED

`daylog.js` **v1.9.0**. Round 71's collapse made `weekStartOf()` the one place
the anchor lives; nothing before this version could ask for a day other than
Saturday. `weekStartOf(dateStr, weekStartDay = 6)` generalises `(getDay() + 1)
% 7` to `(getDay() - weekStartDay + 7) % 7` — the same formula at
weekStartDay=6, not a second implementation beside the first. Every existing
caller that omits the new argument is byte-identical to v1.8.0.
`week-agreement-test.mjs` Part B3 checks all 7 anchors against invariants
(the anchor falls on the right weekday; the query date is 0–6 days after it)
rather than a hand-built answer table, so the test can't share a directional
mistake with the code — mutation-verified: reverting the formula turns 66
assertions red.

### ⭐ THE LADDER: CLASS → SCHOOL DEFAULT → SATURDAY

`game.js` **v3.50.0**, `learn.js` **v2.48.0**. `goals.weekStartDay` resolves
inside the same `loadGoals()` read that already resolves the minutes. ⚠️
**Not quite free**: a class that sets its own minutes but not its own anchor
still needs `settings/goals`, once per student per 24h cache window — a cost
that didn't exist before this version, and worth it rather than pinning every
new class to Saturday forever. `GOALS_CACHE_KEY`/`LEARN_GOALS_KEY` bumped
v1→v2 in lockstep — they're one shared key by design; bumping only one turns
every load of the other page into a permanent cache miss.

### ⭐ THE CLASS EDITOR: "SCHOOL DEFAULT" IS A REAL THIRD STATE

`admin.html` **v1.23.0**, `lessons-admin.js` **v1.22.0**. The picker's blank
option means no override, not day 0 or day 6 — a class left there tracks the
school default automatically, even after it later changes. ⚠️⚠️ Clearing an
existing override needs `deleteField()` (`merge: true` never removes a key
that isn't in the payload); the sentinel it returns must never reach
`_classCache` directly, or the next edit reads it as a truthy non-integer and
shows garbage — caught before shipping, pinned by
`tests/class-week-anchor-test.mjs` Section B. `_weekStartDate()` (the
Students-tab "This week" filter) was deliberately left on the hardcoded
default: it spans classes and schools at once, and admin.html's `This week
(Sat–Fri)` label stays true because of that choice, not by accident.

### ⭐ REPORTS.HTML: THE NO-MODAL RULING, BUILT

`reports.html` **v1.10.0 / v2.39.0**. A new "Week Starts On" card sets the
school default. `resolveWeekAnchor()` reads exactly the class ids the
`<select>` is already offering for `'__mine__'`/`'__all__'` — never a fresh
query — so its mismatch note can never disagree with what's on screen. A
single named class is never ambiguous; when the relevant classes disagree,
the most common anchor wins and `#week-anchor-note` names the split, ties
breaking toward the lower day number. ⚠️⚠️ Found and fixed a real init-order
bug along the way: `setDefaultDates()` now depends on `classesById` and
`schoolWeekStartDay`, and used to run *before* the calls that populate them —
meaning the very first render of the date boxes on every login used the
pre-load defaults regardless of what was configured. `getLastSaturday()`/
`getNextFriday()` gained a plain `weekStartDay = 6` default rather than one
that calls `resolveWeekAnchor()`, because `week-agreement-test.mjs` lifts
`getLastSaturday()` into a sandbox with only `weekStartOf`/`toDateStr`
injected, and a default referencing an out-of-scope function throws.
`tests/class-week-anchor-test.mjs` Section F drives `resolveWeekAnchor()`
itself against a fake `<select>` across seven scenarios, two
mutation-verified.

### Bookkeeping

New harness: `tests/class-week-anchor-test.mjs` (31 assertions), registered.
79/79 harnesses pass; `npm run audit:versions` 0 problems.
Header-budget archivals (8-entry cap): `daylog.js` v1.4.0's stray
duplicate-title line removed outright (zero content — it repeated the module
tagline, not a real entry); `learn.js` v2.40.0 and `lessons-admin.js` v1.14.0
moved to § ARCHIVED FILE HEADERS below, verbatim, pointers left behind.

## Round 81 (Fox) — 2026-09-06 — a feature that had never run, and the page no registry watched

**Came in cold on Jake's instruction to read the handoff and the roadmap and
watch for anything else.** Ran `npm test` and `npm run audit:versions` before
reading a line of prose — 76/76, 0 problems, Round 80's claim exact.

### ⚠️⚠️ ROADMAP 53's FALLBACK WAS BUILT CORRECTLY AND HAD NEVER ONCE RUN

`index.html` **v3.19.0**. The Featured row's "random, **untyped**" fallback
excluded nothing, on every ordinary page load, for every signed-in student.

`_featuredRandomCache` was write-once. The first render of a page load precedes
auth — INIT's `loadBooks()` is fire-and-forget and `_loadBooksOnce()` calls
`renderBooks()` on all three of its paths — so the draw happened with
`userProgress` still `{}` and was then frozen. ⚠️⚠️ **ITEM 43's SHAPE, ONE ROUND
LATER AND IN THE ADJACENT FILE**: an empty map captured in the pre-auth window
and treated as a valid cached answer.

⚠️⚠️ **THE HARNESS WAS GREEN AGAINST IT BECAUSE OF THE ASSERTION MEANT TO GUARD
IT.** D4 demanded `if (!_featuredRandomCache)` — precisely the write-once shape
that froze the wrong answer. C1–C3 tested a lifted `untypedPool()` in isolation
and D3 grepped for `started.has(b.id)`; **nothing asked when the cache is
filled.**

✅ Fixed with `_featuredRandomStamp` — uid, `allBooks.length`, sorted started-ids.
Re-roll when the ANSWER changes, never when the VIEW does. **All three components
load-bearing**: a uid-only stamp still breaks, because `onAuthStateChanged` sets
`currentUser` on its first line and fills `userProgress` only after the await.

✅ `featured-shelf-test.mjs` **v1.1.0** — Part E **runs** `renderFeatured()`
against a stub DOM with a seeded RNG. Red against the shipped code (E1, E3)
before the fix. Mutation-verified three ways, each caught by the check that
claims to guard it. D4 rewritten into the rule that superseded it, old regex
quoted. ⚠️ **E2's first draft was too weak to fail** — pool exactly
`FEATURED_MAX`, so a re-roll changed only the order; caught by mutation-testing,
not by reading.

### ✅ ROADMAP 57 CLOSED — AND BOTH OF ITS BUILD INSTRUCTIONS WERE WRONG

`versions.js` **v1.17.0**, `tools/audit-versions.mjs` **v1.6.0**,
`tests/version-stamp-test.mjs` **§SOURCES**.

⚠️⚠️ **THE GAP HAD ALREADY COST WHAT THE ITEM PREDICTED**: Round 80 shipped the
whole Featured shelf into `index.html` with the constant still at 3.18.0 and no
header entry. v3.19.0 covers both rounds — **one bump per shipped release, and
corrections go forward**.

- ⚠️ **Its suggested pattern would have lied.** No `index.html vX` comment
  exists, but an incidental `(index.html v3.5.2)` does, in a sentence about a
  cache key. Registered on the runtime constant instead.
- ⚠️ **"Should NOT be exempt" would have bought coverage on paper only.** The
  `//` block is real but sits inside the `<script>`; both scans stop at
  `<!DOCTYPE html>`. ✅ **Section A2** finds it by the constant it sits above.
  Mutation-verified. ⚠️ A2's comment states what it *cannot* catch — Round 80's
  unstamped feature, where constant and header agreed and both disagreed with
  the code.

⭐ **A THIRD MIRROR NOBODY WAS CHECKING.** `HEADER_EXEMPT` is copied into the same
three files; the audit tool's was missing `reports.html` and `admin.html`, so it
believed it was header-checking two files it cannot read. **Section D3** compares
them both ways now, mutation-verified against the pre-Round-81 state.

### ⚠️⚠️ A HARNESS WENT RED ON A CALENDAR DATE, MID-SESSION

`session-merge-test.mjs` **v1.7.0**. The suite passed and then failed ~17 hours
later with nothing changed but a markdown file. Section B hard-coded
2026-08-17/18; `session-log.js` drops queued records older than `STALE_DAYS`
(21) — correctly, and that behaviour is under test in the same file. The
fixtures aged out and three assertions began failing about working code.

⭐⭐ **The dangerous repair is "fixing" `session-log.js` to make it pass**, which
deletes a real retention guard. Fixtures are relative to today now, with a guard
against literals creeping back. Verified with `Date` shifted +400 and +730 days.
⚠️ Only this file was swept — any harness with an absolute date near a staleness
window is the same bomb.

### ✅ ROADMAP 52 BUILT — `tests/docs-vs-repo-test.mjs` (NEW)

Jake, 2026-09-06: *"the docs vs code checker will be helpful for the next guy."*
Folded into the same commit as the doc updates at his instruction, so 995 was not
paperwork alone.

**Four sections, each built from a real Round 81 failure, each mutation-verified
against it**: the document map vs disk both directions; the START HERE stamps vs
the actual files; the harness count vs the runner's registry; and a "needs a
ruling" heading left standing over its own recorded answer.

⭐ **THREE REAL PROBLEMS ON ITS FIRST RUN.** `ROADMAP.md` was not in §9's map at
all — the document every round reads most, absent from the map listing the ones
it reads least. `tests/reconcile-test.mjs` was in the map and **does not exist**;
the row outlived the file, struck through rather than deleted. And `learn.js` was
cited at v2.46.0 while shipping v2.47.0 — **written stale in this very round**.
⚠️ It then caught the harness count the moment it was registered, because
registering it made the count wrong.

⚠️⚠️ **AND THREE FALSE ALARMS OF ITS OWN.** Its first run produced five failures
and three were the checker's fault — the precise failure its own header warns
against, committed immediately by that header's author. It flagged a Firestore
collection name as a missing directory; it miscounted the suite twice; and it
reported `index.html` as **v3.5.2** by inventing its own version-reading order and
matching an incidental mention deep in the body. ⭐⭐ **That is ROADMAP 57's trap,
which this same round documented in `versions.js` hours earlier** — a third copy
of a rule reproduced the bug the first two were fixed for. It reads `versions.js`'s
own `SOURCES` now.

⚠️ **IT CHECKS PATHS, STAMPS AND COUNTS — NOT PROSE.** Two of the four failures
that motivated it were English, and English still needs a person to run the thing
and look.

### ⚠️ ROADMAP 9 MEASURED AND DELIBERATELY NOT STARTED

Jake put the day-counter extraction first in the run-up to commit 1000. Measured,
scoped, and handed over intact instead.

⭐⭐ **THE MEASUREMENT FOUND THE DUPLICATION.** `STAT_KEYS` is declared once at
`game.js:1723` and `mergeGuestStats()` **re-lists the same twelve keys by hand**
at 1841–1844. A new counter must be added to both and **nothing checks that it
was** — miss the fold and it never folds; miss `STAT_KEYS` and it folds against a
baseline of zero forever, which is verbatim *"the arithmetic that doubled a
student's week on 2026-08-18."*

⚠️ **WHY IT WAS NOT STARTED:** it rewrites the merge path in the file where every
counting defect has lived, and its failure mode is silent and arrives days later
in a child's totals. **Starting a careful extraction without room to finish it
carefully is how a half-done one ships.** Item 9's first bullet was also stale —
it described a rollover defect as open that shipped in Round 57. Fourth stale
flag of the day.

### ✅ ROADMAP 30 — THE CAPS LOCK BAR WAS RENDERING BEHIND THE CANVAS

`adventure.css` **v1.0.4**, `tests/adventure-overlay-test.mjs` **NEW**.

⚠️⚠️ **JAKE'S SCREENSHOTS CLOSED HALF THE ITEM BY OBSERVATION.** The heading said
Adventure gives no colour feedback on a wrong key. **It does.** Nobody had run
the mode and looked — the third stale premise in one day.

✅ **The real defect: `#caps-warning` is a normal-flow child of `<body>`, and
`#adventure-canvas` is `position:fixed` at `z-index:5` covering the flow beneath
it.** The warning painted correctly, under the canvas, invisible — while its
~28px of flow height still pushed the bars below it down. **What showed was the
gap: a white band on a page with no white in it.** Fixed out of flow at
`z-index:6`; that also disposes of the sliver, since an element out of flow
cannot leave a gap when it hides. ⚠️ **Sliver awaiting Jake's confirmation** —
explained by the fix but never independently pinned.

⭐ **The class is the lasting part**: `adventure.css` skins by overriding paint,
safe inside `#game-container` and wrong outside it. The new harness pins it, and
is **mutation-verified against the plausible bad fix** — a `z-index` with no
`position` does nothing on a static element and looks like a repair.

### ⚠️⚠️ ITEM 42 MEASURED — THE HEADING WAS STALE BY 170 ATTRIBUTES

`node tools/audit-inline-styles.mjs` says `admin.js` carries **13 attributes /
57 declarations / 22 hex colours**. The item heading and index line both said
**183 / 539 / 60**. Rounds 58–59 did the work and nobody updated the flag —
**and Round 80 read it and passed it forward** as "the next candidate." A round
that trusted it would have gone hunting 170 attributes that do not exist.

✅ **The measurement found two real defects instead.** `#fr-commit-btn` and
`#repair-titles-go` both carried a static inline `background`, so `button:hover`
had never fired on either. ⭐ The second is the **twin of `#repair-titles-btn`**,
which Round 56c fixed for this exact reason — same feature, one half done.

⚠️⚠️ **`inline-styles-test.mjs` E1 WAS GREEN BECAUSE IT COULD NOT SEE THEM.** It
required whitespace before `style`; both tags split across concatenated string
literals, putting a `'` there instead. The match failed, the style read null,
the button was skipped **as a pass**. E1 **v1.2.0** accepts `[\s'"+]`.
**Mutation-verified: old regex + defect fully present = 35/35 green.**

✅ Fixed, `admin.js` **v3.54.1** / `admin.html` **v1.22.1**. **No colour
changed.** ⚠️ Neither button is ever disabled — hover half only.

⚠️ **What is left of 42 is a question, not a job**: ~11 runtime-conditional
attributes, plus whether those two commit-tier buttons should become
`.tier-commit`, which changes how they look and is **item 38's call and Jake's**.

### ✅ SMALLER, AND BOTH ABOUT A RECORD THAT HAD STOPPED BEING TRUE

- **`package.json` `engines.node` 22 → 24.** It had **never** matched the live
  runtime: it said 22 while the function ran on 20, then kept saying 22 after
  Round 80's console redeploy took it to 24. Nothing reads it (deploys are
  console clicks; `firebase.json` has no `functions` block) — but the day anyone
  wires up a CLI deploy, this field picks the runtime and a stale 22 **silently
  downgrades**, arriving as a deploy that appears to succeed.
- **Two documents registered in indexes that omitted them.** `HANDOFF.md` §9
  gained `docs/TEACHER-GUIDE.md`, `docs/archive/HANDOFF-ARCHIVE.md` and
  `library/contentCleaner/*`; `docs/README.md` **v1.2.0** gained the archive.
  ⚠️⚠️ **THE ARCHIVE OMISSION WAS THE ONE THAT MATTERED**: §9's own "GONE, AND
  GONE MEANS GONE" paragraph reads as if every split-out handoff file was
  deleted, so two indexes agreed by omission about a 2,177-line file that is
  right there. **Round 80 fixed this exact shape one directory up and this
  survived it.**

⭐ **New item 66** — `admin.js`'s CSV export names its file from a UTC day.
**Filed and deliberately NOT fixed**: it touches a filename, nothing reads it
back, and the standing rule is fix where reported. Recorded because the *class*
matters — and because a grep for `toISOString()` is not a bug list, since every
other hit is a timestamp where UTC is correct.

**76 harnesses pass; `audit:versions` 0 problems** — verified on arrival before
anything changed and again after, now including `index.html` for the first time.
`npm run test:rules` NOT run — nothing here touches `firestore.rules`.

⚠️ **CHANGELOG.md has no Round 80 entry either** — this one follows 79 directly.
That is now three gaps (56, 58, 80). Not reconstructed here, for the reason
already recorded: writing someone else's round from their ROADMAP summaries
produces a plausible document rather than a true one. ⚠️ It matters to item 52,
whose auditor reads this file.

## Round 79 (Duplex) — 2026-09-05 — the double row collapses, and the cover column shares one left edge

`admin.html` **v1.19.0**, `admin.js` **v3.53.0**.

### The superadmin `Uploaded by` control replaces the stamp

Jake: *"superadmin should get a dropdown in place of the label — that keeps it
from having the weird double row for that space alone."* A stamp **and** a select
**and** a `Set` button made one field three rows tall in a grid where every other
field is one.

⚠️⚠️ **No `Set` button: it writes on `change`, and the confirmation that guarded
`Set` still guards it.** The dialog was always the safeguard; the extra button
never was. ⚠️ A cancelled change puts the select back — a dropdown showing a value
the database does not hold is a control that lies, about who uploaded a book.
⚠️ Blank is the unset state and needs no message beside it.

### ⚠️⚠️ One declaration caused both cover-column complaints

`.meta-cover-controls > label { flex-basis: 100% }` on a spacer label **inside a
`nowrap` flex row**. It took the whole width and shoved the file input and
`Remove` to the right — **truncated AND misaligned, from one cause.** The cell is
a block now, with the controls in their own row beneath the spacer.

And the frame is **left-aligned, not centred**: it is narrower than its column, so
centring put the jacket ~20px right of the label, the note and the controls.
⭐ **One vertical line for every element in the column.**

⚠️ `build-list-test.mjs` N2 had asserted `margin: 0 auto` — Jake overruled it, and
the check now records the new rule rather than being deleted. **A superseded
assertion is worth replacing with the decision that replaced it.**

### ⚠️ A check that passed a disabled confirmation

T2's first draft grepped for `confirm(`, which still matches
`if (false && !confirm(...))`. It asserts `if (!confirm(` now — **the guard, not
the call.**

### New: ROADMAP 62 — nobody can change who teaches a class

Jake's classes predate multi-teacher support and show "no teacher", with no way to
fix them. ⚠️⚠️ **The gap is load-bearing.** `firestore.rules` says so in its own
words: a teacher can only create a class with themselves on it and only edit one
they are already on, *"so `teacherUids` is self-maintaining and can't be used to
widen their own scope."* ⭐ **The thing that makes it safe today is that nobody can
edit it** — an editor removes a property the authorisation model leans on, and a UI
letting a teacher add themselves is a privilege escalation that looks like a
helpful feature. **Rules first, UI second**, and that round must run
`npm run test:rules`.

### Verification

**72 harnesses pass, `audit:versions` 0 problems.** 4 new assertions (**62
total**), mutation-verified. ⚠️ `npm run test:rules` NOT run; nothing here touches
`firestore.rules`.

## Round 78 (Duplex) — 2026-09-05 — measured `admin.js`, and deliberately did not convert it

**Documents only. No code changed.**

### ⚠️⚠️ The count was wrong and the `async` answer is the opposite of reports.html's

**45 dialogs, not 42** — 30 `alert()`, 15 `confirm()`, counted with comments
stripped.

All eight of `reports.html`'s confirmations already sat in `async` functions,
which is why that page converted in one round. **Six of these fifteen do not**:
`createResetBtn`, `wizardCancelBtn`, `replaceAllBtn`, `replaceWordBtn` (two
confirms in one handler), `clearLink` — and **`mergeWithNext(index)`, which is a
plain function rather than a handler.**

⭐ Making a shared function `async` changes its contract for every caller, and a
caller that does not `await` gets a Promise and carries on silently. **It has
exactly one caller**, an `onclick` arrow that can become `async` in the same edit
— so the blast radius is one line. ⚠️ Verify that is still true before starting.

### ⚠️ Why this round measured instead of converting

45 sites and six handler conversions did not fit safely in the room left. ⭐ **That
is item 39's own rule applied to itself: a half-converted page is worse than an
unconverted one, and that is as true of the round that runs out of room as of the
one that gets lazy.** The map is filed so the next attempt is one round.

⚠️ And it surfaced the real first step, which is not the conversion: the dialog
primitives live in **`reports.html`**, and `admin.html` is a different page.
Copying them makes a second copy that will drift. **Whether they move to a shared
module is the decision that comes first.**

### ⭐ Jake's thinking on ROADMAP 60, recorded — the liability argument is the crux

*"If a colleague uploads Harry Potter, I'm the one who would be in trouble — not
the colleague."*

⚠️⚠️ That reframes the item. It began as "teachers choose what their kids see" — a
**preference** feature, where everyone uploads and a blocklist is natural. The
liability point makes it a **control** question, where the upload right is the
thing to restrict and curation becomes convenience on top of a vetted library.
⭐ His own conclusion follows from it, and **that combination is coherent where the
others are not**: if only vetted people upload, everything in the library is
already approved, so hiding is a taste decision and a blocklist is right.

⚠️ The `librarian` idea is a **fourth role in a three-role system** — `ROLE_LABELS`,
`firestore.rules`, the staff editor and every `_scope` check. Round 74's lesson is
that a role string is easy to get wrong and looks fine when you do. **A flag on an
existing role is much cheaper and buys the same thing.**

⚠️ **Nothing is decided.** The section records where the thinking got to, not a
ruling, and says so.

### Verification

**72 harnesses pass, `audit:versions` 0 problems.** No code changed.

## Round 77 (Duplex) — 2026-09-05 — three spacing complaints, one cause

`admin.html` **v1.18.0**.

### ⭐ The container owns the spacing. The control does not. Third time of asking.

All three of Jake's remaining spacing bugs are the global
`input, button { margin-bottom: 15px }`, which predates every container on the
page — the same rule Round 67 found in the metadata grid.

- **The filter field "floating".** Both `<select>`s beside it carry `.l-field
  u-margin-0`; the input was built from raw utilities and kept the 15px. ⚠️ In a
  row that **centres** its items, that margin is part of the item's **outer** box —
  so the visible field sat ~7px above its neighbours. It was floating, exactly.
- **`Open Book`: 10px above, ~35px below** — its own 15px plus the next divider's
  20px. **20/20 now.**
- **`Process Overwrite` shorter than its file input.** ⚠️ A native file input's
  height comes from its own internal button's metrics, so identical padding still
  renders two heights. `.btn-bar`'s `align-items: stretch` equalises them **by
  construction**. ⚠️⚠️ Do not tune padding to match them — that is chasing a widget
  metric with a magic number, which is Round 67's emoji lesson in a new costume.

⚠️ **The stretch has to reach the control, not stop at its wrapper.** A
`.btn-bar-grow` div reaches the row height on its own; its child does not unless
the wrapper passes it on — otherwise there are two heights inside two equal boxes,
which looks identical to the original bug.

⚠️ **The rest of the page has not been swept.** The global rule is still there and
every container doing its own spacing is a candidate. Do it where a symptom is
reported, not speculatively.

### Verification

**72 harnesses pass, `audit:versions` 0 problems.** 3 new assertions (**58
total**), mutation-verified three ways. ⚠️ `npm run test:rules` NOT run.

## Round 76 (Duplex) — 2026-09-05 — the class manager says whose class it is

`lessons-admin.js` **v1.20.0**, `admin.html` **v1.17.0**.

### ROADMAP 59 — school and teacher on every card, and filters on both

⭐ **The data was already there.** Every class document carries `schoolId` and
`teacherUids`, and `_classCache` has held both all along — **the card simply never
printed them.** Only the id→name lookups needed fetching, and both are lazy and
cached.

⚠️⚠️ **The filter narrows an already-scoped list and is not what scopes it.**
`firestore.rules` and `_scope` decide what a `building_admin` may read; clearing
these dropdowns can never widen it. ⭐ **A filter that were the boundary would leak
another building's classes the moment somebody reset it** — R2 fails if
`renderClassList()` ever fetches instead of filtering the cache.

⚠️ **The options come from the classes in view**, not the whole staff list.
Offering a teacher whose classes this account cannot read is a filter that can only
return nothing — and it leaks that they exist.

⚠️ The bar **hides entirely for a teacher**: two empty dropdowns over one person's
own classes read as broken rather than absent. ⚠️ `_teacherLabel()` names the
plural, because a class can have several teachers and showing the first silently is
a lie. ⚠️ Both labels fall back to the **id**, never to blank.

⚠️ Note the underscore in `building_admin` — Round 74 shipped six rounds of a dead
control by writing `superadmin` for `super_admin`. R3 pins this one.

### ⚠️ One assertion was satisfied by dead code

R4's first draft grepped for `usedTeachers` **anywhere** in the function, and still
passed when the options were rebuilt from the whole staff list and the declaration
was left behind. It asserts the **use** now. ⭐ **A check satisfied by dead code is
a check satisfied by nothing.**

### New: ROADMAP 60 — staff choose what books their own students see

Jake, in the middle of answering a different question: *"Staff should have access
to all of the books and decide what books their kids see."* ⚠️⚠️ **Filed
separately and NOT built** — it is a capability statement, not a display fix, and
folding it into this round would have shipped a guess at a feature described in one
line. ⚠️ The shelf is the read-budget surface; a per-class filter that cannot be
answered from the class document the page already fetches is the wrong shape.
⚠️ Default must be "all books", or every existing class goes empty on the day it
ships. Needs a ruling: allowlist or blocklist — they behave oppositely as the
library grows.

### Verification

**72 harnesses pass, `audit:versions` 0 problems.** 5 new assertions (**55
total**), mutation-verified four ways. ⚠️ `npm run test:rules` NOT run.

## Round 75 (Duplex) — 2026-09-05 — the preview crops like the shelf, and says what it cut

`admin.html` **v1.16.0**, `admin.js` **v3.52.0**.

### ⚠️⚠️ Round 72 matched the ratio. It did not match the FIT RULE.

`index.html`'s `.book-cover` is `object-fit: cover` — zoom until the 2:3 box is
full, then cut the overflow. This frame was `contain`, which letterboxes and cuts
**nothing**. ⭐ **The admin was approving a picture no student would ever see. A
preview whose fit rule differs from the shelf's is not a preview.**

`#cover-fit-note` reports the loss under the jacket:

```
1200 × 1800 · perfect fit
1400 × 1800 · 14% cut from the sides (≈200px)
1200 × 2400 · 25% cut top and bottom (≈600px)
```

⚠️ Computed from the image's **natural** dimensions, so it is the same answer at
any rendered size — the crop is a property of the image against the ratio, not of
the box the grid happened to give it. ⚠️ A **0.5% tolerance**: a 1200×1801 jpeg is
not a design problem, and below that a number is only noise. ⚠️ `is-heavy` at 15%+
is a **different sentence, not a louder one** — a sliver off the edge is normal, a
third of the picture gone means the wrong file. ⚠️⚠️ An image with **no natural
size says nothing**, not "0% cut": a confident number about an image that has not
loaded is worse than silence.

⚠️⚠️ **The `load` handler is attached before the `src`, and that order is pinned.**
A cached image fires `load` synchronously on assignment, so a handler attached
afterwards misses it — silently, and only for the covers that load fastest, which
is the hardest kind of intermittent to chase.

### The column gave its width back, which was the point

**240px → 175px.** The two controls still sit in one row, so it could not go all
the way down to the jacket's own ~130px — and the note is what fills the rest
rather than leaving the cover "drifting alone in a column by itself".

⚠️ The ratio now lives in **three** places — the shelf, the frame, and the crop
arithmetic — and Q2 holds them together: a percentage computed against a shape the
box does not have would be confidently wrong, which is the worst kind. ⭐ Q3 **runs**
`describeCoverFit()` rather than reading it. 4 new assertions, **50 total**,
mutation-verified four ways.

### Verification

**72 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run.

## Rounds 73–74 (Duplex) — 2026-09-04/05 — no browser dialogs on reports.html, and six controls that did nothing

### ⚠️⚠️ Round 74 first: the superadmin override never appeared, and my harness said it was fine

Round 68 gated it on `role === 'superadmin'`. The real value, in `staff-admin.js`'s
own `ROLE_LABELS`, is **`'super_admin'`** — with an underscore. **The control never
appeared for anyone.**

⭐ **The harness passed the whole time.** It asserted the comparison used `===`
rather than `!==` — the safe *shape* — and never asked whether the string on the
right was a role that exists. **A gate on a value nothing can equal looks exactly
like a gate that works.** It now reads the vocabulary out of `ROLE_LABELS` and
fails if the gate names anything absent from it: a literal in a test is the same
guess, typed twice.

### ⚠️⚠️ "How this works" did nothing — and five more like it

The panel is hidden by the **class** `u-display-none`; the handler toggled the
**inline** `style.display`. The class has no `!important`, so `= ''` removes the
inline declaration and lets the class win. First click `'none'` (already hidden),
second click `''` (still hidden). **A toggle that could only ever lose to the rule
it was fighting.**

⭐ Same family as Round 64's dead hovers, inverted — an inline value beat a
selector there, an empty inline value loses to a class here. **The rule that
covers both: whatever declares the state is what has to change it.**

A class guard found **five more**, all fixed: `Remove Access` never appeared for an
active staff member; `Cancel` never appeared while editing a class; the Lessons
pane stayed hidden on every student open; the staff candidate panel, twice.
⚠️ The guard flags only the `= ''` case — a real value like `'block'` *does* beat a
class, and a check that fires on the sites that work is one people learn to route
around.

`staff-admin.js` **v2.3.0**, `lessons-admin.js` **v1.19.0**, `admin.js`
**v3.51.0**.

### ROADMAP 39 — all 22 dialogs on `reports.html`, in one go

`reports.html` **v1.9.0 / v2.38.0**. ⚠️⚠️ **They went together because they had
to.** `if (!confirm(x)) return;` is synchronous and a modal is not, so an
**unawaited `ttbConfirm()` returns a truthy Promise** and the guard does nothing.
⭐ **A data-loss bug that looks exactly like a working confirmation.**

8 confirmations → `await ttbConfirm(...)` (all eight already sat in `async`
functions). 14 alerts → **banners**: an `alert()` that only reports something does
not deserve to steal focus or demand a dismissal.

⭐ `ttbChoose()` is the general primitive and `ttbConfirm()` is expressed in terms
of it — **ROADMAP 58 step two needs a three-way dialog**, and building the two-way
case first would mean building the general one twice.

⚠️ Dismissal resolves **no**, always (`=== true` exactly) — native `<dialog>`
closes on Escape whether you plan for it or not. ⚠️ Focus goes to the **safe**
choice, so Enter-out-of-habit does not delete a session. ⚠️ Row-scoped messages
land beside their row; the fallback host sits **above** the results, not at the end
of `<body>` where nobody reads it.

### Three harness notes

`staff-tokens-test.mjs` C1 rejected the modal's raw hex the moment it appeared and
was right to. `clear-mastery-test.mjs` and `day-flags-test.mjs` were grepping for
`confirm(` — they assert the **`await`** now, which is stronger than what they had.
⚠️ And a `B2` was written and **deleted**: it duplicated the parser badly and
failed against correct source. **A check that duplicates the parser badly is worse
than no check.**

`tests/dialogs-test.mjs` **NEW, 9 assertions**, mutation-verified four ways. Suite
is **72 harnesses**.

### Verification

**72 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run.

## Round 72 (Duplex) — 2026-09-04 — the cover preview is the shape the shelf shows

`admin.html` **v1.14.0 → v1.15.0**.

### The cover is 2:3, read out of the library page rather than chosen

`index.html`'s `.book-cover { width:100%; aspect-ratio: 2/3 }` is what a student
sees on the shelf. ⭐ **A preview in any other shape is previewing something
else.**

⚠️ **Height leads, width follows.** The frame still spans exactly three grid rows,
so its top and bottom stay on gridlines while it narrows; the ratio sets the width
from that height and `margin: 0 auto` centres it. Giving it an explicit width would
make the ratio drive its *height* and its bottom edge would leave the gridline it
took four rounds to land on — N2 pins the direction, and **N1 reads both files and
fails if the two ratios ever diverge**.

⚠️ The column stays wider than the frame on purpose: its width is set by the two
controls beneath, which belong in one row, and at the frame's own ~150px `Remove`
drops to a second line and hangs out of its cell.

### Row 4 is 4 + 2, and the old reasoning was wrong

`Prepared by` holds a producer credit and was truncating at half a row; `Cleaned up
by` holds one word from a dropdown. ⚠️⚠️ Round 65 made them equal so the two fields
this panel keeps confusing would invite comparison — **that was wrong the moment it
cost the longer one its content: a field you cannot read is not being compared with
anything.** The (i) hints carry the distinction, which is where it belonged.

### Filed: Jake's answer on `This Week` across mixed classes

Agree silently, ask when they disagree. ⭐ Better than all three options in the
item, and narrower than it sounds — `scope-class` is a single `<select>` and
`classesById` is already in memory, so **no modal can fire while a teacher is
looking at one class**. ⚠️ The modal's options must be *derived* from the selection
(each anchor named with the classes using it), and the answer remembered for the
session, or "All classes" plus one Monday class is a dialog on every press.
⚠️ It needs item 39's dialog work; the roadmap records both sequencing orders and
which I'd pick.

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run.

## Round 71 (Duplex) — 2026-09-04 — the week anchor has one home

### ROADMAP 58, step one: five copies of `(getDay() + 1) % 7` collapsed onto one

Two of them had **already** drifted once, and the symptom was that Saturday's
typing sat inside the number on a child's screen and outside the teacher's report
— every evening, which is when a teacher grades.

| file | was | now |
|---|---|---|
| `game.js` **v3.49.0** | `getWeekStart()` | shape adapter → `weekStartOf()` |
| `learn.js` **v2.46.0** | `getWeekStart()` | shape adapter → `weekStartOf()` |
| `lessons-admin.js` **v1.18.0** | `_weekStartDate()` | shape adapter (Date in/out) |
| `reports.html` **v1.8.0 / v2.37.0** | `getLastSaturday()` | shape adapter (Date in/out) |

⚠️⚠️ **The anchor is still hardcoded to Saturday, and that was the instruction.**
`weekStartOf()`'s signature is untouched. A round that collapses *and* configures
cannot tell a collapse bug from an anchor bug.

⭐ **It was possible because the "cannot import each other" note was stale.**
`lessons-admin.js` is imported as a module by `admin.js`, and `reports.html`
already imports `logdays.js` — the only thing `daylog.js` imports. No new
machinery on either page.

### ⭐ The guard is the point, and it is stronger than what it replaces

`week-agreement-test.mjs` **Part B2**: it **discovers** every `.js`/`.html` in the
repo and fails if any file but `daylog.js` contains `(getDay() + 1) % 7`. ⚠️ The
file list is deliberately not named — a seventh copy in a file nobody thought of
is the defect this catches. Comments are stripped, because four of these files now
*explain* the collapse by quoting the arithmetic they no longer perform. A second
half asserts each adapter actually **calls** `weekStartOf()`.

⭐ **Part B proved two implementations agree today. B2 proves there is only one
implementation to disagree with.**

⚠️ Three harnesses lift these functions and eval them, so all three needed
`weekStartOf` supplied into the lifted scope — not a second implementation, the
same export the pages import. ⭐ What was an agreement between three
implementations is now an agreement between three *callers of one*.

⚠️ **Noon, not midnight, in both new adapters.** A `Date` from a bare
`'YYYY-MM-DD'` parses as UTC and lands on the previous day here — `reports.html`
v2.20.0's live defect in a different costume.

### ⚠️ One copy could not be collapsed, and no grep will catch it

`admin.html`'s literal `This week (Sat–Fri)` label is **copy, not code**. It
becomes a lie the moment a class picks Monday, and Part B2 cannot see it.

### Verification

**71 harnesses pass** (`week-agreement-test.mjs` 49 assertions),
`audit:versions` 0 problems. ⚠️ `npm run test:rules` NOT run; nothing here touches
`firestore.rules`.

## Round 70 (Duplex) — 2026-09-04 — the safe/edit pass, and it found a control filed wrong

### ROADMAP 38 — four tiers, and item 38 is now CLOSED for admin

| tier | hue | means |
|---|---|---|
| safe | grey | reads or reports; changes nothing |
| edit | blue | changes something that exists, reversibly |
| create | green | ⚠️ nothing here existed before |
| commit | red | irreversible, or it reaches students |

`admin.html` **v1.13.0 → v1.14.0**, `admin.js` **v3.49.0 → v3.50.0**. Retired:
`btn-tint-save` `#224422`, `btn-tint-audit`, `btn-tint-scan`, `btn-tint-repair`,
`btn-bg-3a2200`, `btn-bg-004466`, `btn-bg-1a3a1a`, and seven orphaned utilities
that `inline-styles-test.mjs` A4 surfaced as each one's last user left.

### ⚠️⚠️ It found a control that was filed wrong

**`Write Repaired Order to Firestore` calls `setDoc()` on the LIVE book** — it
rewrites the chapter order every student is reading — and it wore a **decorative
blue**, sitting beside a grey `Cancel` **looking like its equal**. It is
`.tier-commit` now, with a hint that says what it reaches.

⭐ **Asking what a click costs is the only question that sorts controls
correctly.** A decorative palette had no way to notice that one, because it was
never asking.

Also re-filed: `Remove Chapter Titles` → edit (rewrites *staged* text only),
`Approve all "word"` → edit (the last second green), `Audit` / `Scan` / `Fix
Chapter Order` → safe (all three only report).

### ⚠️⚠️ And it uncovered a live defect shipped in Round 61

**None of the tier rules carried `:not(:disabled)`.** `button:disabled` sits
*earlier* in `admin.html`, so an unguarded tier rule ties on specificity and **wins
on source order** — `Upload All` and `Save Metadata` stayed at full colour the
whole time `admin.js` had them disabled for slow work. **That shipped from Round 61
to Round 70 with nothing on screen to say so.** The `:hover` rules needed the same
guard: `:hover` still *matches* a disabled button, so it repainted the grey-out the
moment the pointer crossed it.

⭐ `inline-styles-test.mjs` C3c caught it the moment the tiers inherited the
question it had been asking of the old tint classes. The check existed and was
aimed at the right property; it just had not been pointed at the new names yet.
⚠️ **When you replace a class, move the checks that were watching it, in the same
round.**

### Green is spent, and the harness measures it

G2 walks every `button` rule in the file and fails if more than one green
background survives — a measurement of the page's actual palette, not a grep for a
class name. G3 fails if anyone tiers the chapter row, which Jake ruled out because
those colours are how one control is found among forty rows.

`control-tier-test.mjs` gains **Part G, 4 assertions (30 total)**,
mutation-verified four ways. `tools/meta-panel-ab.html` **v1.4.0**.

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 69 (Duplex) — 2026-09-04 — the save confirmation listed four of twelve fields

### ⚠️⚠️ ROADMAP 55c — Jake could not remember the second omission. There were eight.

The confirmation listed genre, ages, lead and cover. `readBookMetadataForm()`
writes **twelve** fields: title, author, source, rights, both URLs, prepared by and
cleaned up by were all written in silence.

⭐ **A confirmation that lists *some* of what it wrote is worse than one that lists
none** — it teaches the reader to trust a list that is lying.

`admin.js` **v3.48.0 → v3.49.0**. `describeSave()` iterates
`Object.entries(updates)` — **the same object handed to `setDoc()`**. Add a field
to the form and it appears here with no edit. ⚠️ `SAVE_FIELD_LABELS` only
prettifies names and **never gates what is shown**: an unlabelled key is listed
anyway, humanised from its own name. A map that gated visibility would be the
hand-kept list again, one refactor later.

### ⭐ It reports what CHANGED, and that costs no read

Jake asked whether it could, and whether it would need one. It does not:
`loadBookMetadata()` already has the document open to fill the form, so
`_metaBaseline` keeps what it read.

⚠️ **The baseline is the DOCUMENT, never the form** — snapshotting the inputs would
compare against whatever autofill left behind and report a change the database
never had. ⚠️ The diff is exactly as fresh as the write is: a stale baseline means
a stale `merge` too, so it never claims more accuracy than the save has.

⚠️ A save that changed **nothing** now says so — it used to look identical to one
that changed everything, which is how a dead form field goes unnoticed. ⚠️ A book
with **no baseline** reports *first save*, not *nothing changed*. ⚠️ `minAge` and
`maxAge` are one fact with two keys; reported apart, one edit read as two changes.
⚠️ The cover line stays explicit — it is not in `updates` unless one was uploaded,
so the iteration cannot speak for it, and its silence is what let two books ship
coverless under a "✓ Saved".

Real output, before and after an age + genre edit:

```
✓ Saved at 12:05:13 PM · changed: ages 10–14 · genre: Science Fiction ·
  9 other field(s) unchanged · cover unchanged
✓ Saved at 12:06:02 PM · no field changed — 11 written as they were · cover unchanged
```

### ⭐ Part M runs the real function

`describeSave()` is pure, so `build-list-test.mjs` lifts it out of `admin.js` and
drives it. **M2 builds its input from the key list read out of
`readBookMetadataForm()` itself**, so "every written field is named" is *executed*
rather than grepped — the one assertion this item is actually about. 8 new
assertions, **42 total**, mutation-verified four ways: curated list instead of
iteration, labels gating visibility, the age keys split, and no-baseline collapsing
into no-change.

### ⚠️ 55d untouched, deliberately

The two `alert()`s at the top of the handler stay. Item 39 converts
`alert()`/`confirm()` **whole pages at a time**, never one call, and a
half-converted destructive confirmation fires without waiting for its answer.

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 68 (Duplex) — 2026-09-04 — the (i) buttons answer something, and the cover was the span all along

### ⚠️⚠️ ROADMAP 56a — a help affordance that answers nothing

They were `<span>`s carrying a `title`, so **there was nothing to click**. The
cursor promised an explanation and the click spent attention for nothing.

`admin.html` **v1.13.0**, `admin.js` **v3.48.0**. Real `<button>`s with
`data-note`; `initFieldHints()` copies each note into `title` so **hover and click
say the same words from one source**. ⚠️ Do not write a `title=` into the markup as
well — K1 fails on it, because two copies of a sentence drift and the one you edit
will be the wrong one. ⚠️ One delegated handler: per-element handlers die silently
when the panel re-renders, and **a dead help button looks exactly like a live
one**. ⚠️ `preventDefault()` is load-bearing — the (i) sits inside a
`<label for="…">`, so a click would otherwise focus the field and, on a `<select>`,
open it.

⭐ **The content is provenance, not definition, and all of it came out of
`readEpubMetadata()` / `autofillFromEpub()`** — not from memory. Every note says
where its field is auto-filled from, and every auto-filled one adds the thing that
answers the real worry: *only ever fills a BLANK field — it never overwrites what
you typed.*

⚠️ **The "if anywhere" mattered.** `Protagonist`, `Book Display Title` and `Author`
had **no (i) at all**, so three fields looked broken rather than unfilled. `Target
Age Range` and `Protagonist` now say plainly that nothing fills them.

### ✅ ROADMAP 55b — built, and the rules do not enforce it

A staff `<select>` and a `Set` button beside the stamp, shown only when
`_staffScope.role === 'superadmin'` **and** the book already exists.

⚠️⚠️ **`firestore.rules` does not enforce superadmin-only here.** `match
/books/{bookId}` carries no field whitelist, so any admin who can write a book
document can write `uploadedBy`. **This is a UI affordance, not a permission** — the
right trade for a correction only Jake needs, but the moment anyone cites it as a
control it has to move into the rules. L3 fails if that warning leaves the header.

⚠️ `=== 'superadmin'` exactly: `!== 'admin'` would hand the control to every
account whose staff document failed to load — the same shape as "unknown paints
green". ⚠️ One `getDocs` on first open, never on load (§READS). ⚠️ The stamp is
unchanged: first upload only, never Save Metadata, never a restamp.

### ⚠️⚠️ The cover, fourth time, and this time it was the span

Jake: *"the choose file image and graphic still don't quite line up there on the
right."*

**A grid item that spans rows contributes its content to the size of those rows.**
`.meta-cover` spans three, so the **jacket image itself** was making rows 1–3
taller than the fields needed — which is why there were gaps under the field rows
*and* why the frame overhung its column. Every previous round moved the frame; none
stopped the picture sizing the grid.

The image is `position: absolute` now. Out of flow it can size nothing, so the
frame takes exactly the three rows the **fields** asked for and its bottom edge is
a gridline. ⚠️ Do not put it back in flow — the symptom returns as a layout that is
*almost* right, which four rounds of this item show is the hardest kind to
attribute. Column **200px → 240px** with `nowrap`: at 200px the native file input's
own minimum pushed `Remove` onto a second line.

### Shipped

`admin.html` v1.13.0, `admin.js` v3.48.0, `tests/build-list-test.mjs` (Parts K and
L, 6 new assertions, **34 total**, mutation-verified four ways),
`tools/meta-panel-ab.html` v1.3.0. One header entry archived below.

**ROADMAP 56 is now closed. ROADMAP 55 a and b are done; c and d remain.**

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules` — which is itself the point of the 55b
warning above.

## Round 67 (Duplex) — 2026-09-04 — one 15px margin was behind all of it

### ⚠️⚠️ The cover problem was never the cover

Jake raised that column for the third time. Every input, select and button on the
page carries `margin-bottom: 15px` from a global rule that **predates the grid**,
and inside a grid cell that margin is **inside the cell** — so a control's visible
bottom sat 15px above its own cell's bottom while the cover frame (no margin)
filled its cell exactly.

Rounds 65 and 66 both moved the cover. The cover was fine. ⭐ **A layout bug that
survives two fixes is not in the thing being fixed.**

`admin.html` **v1.11.0 → v1.12.0**. The `gap` is now the only vertical spacing in
the panel. ⚠️ **Do not add a margin back to tighten or loosen a row** — change the
gap, once, for all of it.

### ⚠️ The two button rows had two different causes, and neither was padding

- **Export / Balance / Delete:** `⤓`, `📊` and `🗑` are not the same height. A
  colour emoji has bigger metrics than a plain glyph and **the tallest glyph in a
  line sets the line box**, so three buttons with identical padding rendered at
  three heights.
- **Parse / Start another book:** `Parse & Initialize Staging` inherits
  `button { width: 100% }`, took the row, and squeezed its neighbour until the
  label **wrapped to two lines**.

⭐ `.btn-bar` fixes both **without a single measurement**: `align-items: stretch`
gives every item the tallest one's height by construction, and `width: auto` stops
the greedy button squeezing its neighbour. ⚠️⚠️ **Do not "fix" emoji height by
tuning padding per button** — that is chasing a font metric with a magic number,
and it breaks the day an emoji font updates.

### Also

- Both Database Manager dividers are **20/20**; they were 12/10 and 15/15.
- Cover column **160px → 200px** so its file input and `Remove` fit **side by side,
  one row tall**. Stacked, they forced the last field row to grow and
  `Prepared by` / `Cleaned up by` stopped lining up with everything above.
- `.u-margin-left-6px` deleted — `.btn-bar` owns that gap. `inline-styles-test.mjs`
  A4 flagged it the moment its last user went, for the second round running.
- `build-list-test.mjs` gains **Part J, 5 assertions** (28 total),
  mutation-verified four ways. `tools/meta-panel-ab.html` **v1.2.0**.

### Two rulings from Jake, recorded not built

**ROADMAP 55b — superadmin only** may override `uploadedBy`. ⚠️⚠️ `firestore.rules`
needs no change, which also means **the rules will not enforce it — the UI will**.
That has to be said out loud in the round that builds it.

**ROADMAP 38 — the chapter row keeps its rainbow.** Its colours are doing a job:
they are how forty rows get scanned. Flattening them would remove a working index
and call it consistency. The `safe`/`edit` pass is now scoped to everything
*except* the chapter row.

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 66 (Duplex) — 2026-09-04 — the half Round 65 left on flex

### ⚠️⚠️ Two of Jake's three questions had one cause

*"Could we make the cover a little larger so that it lines up with the other rows
rather than being slightly off of all of them?"* and *"why is save metadata not
lined up with the title?"* — **Round 65 gridded the fields and left everything
else on flex.** The header row was still `.row { display:flex }`; the cover was
still a flex sibling beside the whole block. Two layout systems on one panel agree
only by accident.

`admin.html` **v1.10.0 → v1.11.0**:

- ⭐ **One `grid-template-columns`, shared by `.meta-head` and `.meta-grid`** — not
  two matching declarations, one on both selectors, the same pattern as
  `.tier-commit` / `.danger-btn`. Header spans **3 + 2 + 2 = seven tracks**, using
  the same `f2`/`f3` vocabulary as the fields.
- ⚠️ **`Save Metadata` lines up because of a spacer label.** Its cell has no label,
  so the button started at the top of the cell while the inputs beside it started
  below *theirs* — about twenty pixels, invisible in review, obvious on screen.
  **`visibility: hidden`, never `display: none`**: the latter reserves no height
  and the alignment silently reverts.
- ⭐ **The cover is a three-row slot in column 7**, not an image of whatever height
  the jacket happens to be. Top and bottom are gridlines; the picture sits in a
  `.cover-frame` at its own aspect ratio; the file input and `Remove` get their own
  cell on the last field row. **Column 120px → 160px.**
- ⚠️ The three inline `style="grid-column"` attributes in the first draft were
  caught by `inline-styles-test.mjs` A1 — the at-most-10 ratchet. They are classes.

### ⚠️ "Why isn't my name showing in uploaded by?" — the field was right and said nothing

`admin.js` **v3.46.0 → v3.47.0**. `uploadedBy` is stamped on **first upload**, from
the signed-in account, and **never by Save Metadata** — deliberately, since an
overwrite must not restamp (v3.38.0). A book being staged for the first time
therefore has no stamp, and the panel rendered a bare em dash, which reads as
*broken* rather than as *not yet*.

`paintUploadedByStamp()` adds the fourth state: **"— stamped when you upload"**.
⚠️⚠️ It writes only when `activeBookExists() === false`, never `!exists` —
`showUploadedBy()` owns that element for every book that exists, and `null` (book
list not loaded) must not stomp a real name with a placeholder. No read. **Still
read-only**; ROADMAP 55b is the dropdown.

### ⚠️ A date correction Jake caught

Round 65's handoff said the week of 2026-09-05 had already started. It had not:
09-04 is a **Friday**, weeks anchor on **Saturday**, so 09-04 is the last day of
the 08-29 → 09-04 week and the first week `since` sits under **begins Sat 09-05**.
Off-by-one on a Saturday-anchored week is precisely what
`week-agreement-test.mjs` exists for, and it happened in prose where no harness
could see it.

### The guards

`build-list-test.mjs` gains **Parts G and H, 6 assertions** (23 total),
mutation-verified four ways: splitting the shared template, `display:none` on the
spacer, `!exists` on the stamp, and the cover back on flex. ⚠️ F5 was rewritten to
compare with leading whitespace stripped — the previous version failed whenever the
A/B's slice started at a different depth, which is a bounds difference reading as a
stale render. `tools/meta-panel-ab.html` **v1.1.0** now carries the panel's CSS
block as well as its markup.

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 65 (Duplex) — 2026-09-04 — the metadata panel is one six-column grid

### ⚠️⚠️ ROADMAP 55a — both URL fields rendered as the string `https:/`

`admin.html` **v1.9.0 → v1.10.0**. The field block was `.row { display:flex }`
with **seven equal `.col`s** sharing whatever the 120px cover column left over.
The URLs were not truncated decoratively — they were **useless**: you could not
read, check or copy the link a book came from.

| row | fields | spans |
|---|---|---|
| 1 | Genre / Target Age Range / Protagonist | 2 + 2 + 2 |
| 2 | **Archive URL / Origin URL** | 3 + 3 |
| 3 | Source / License-rights / Uploaded by | 2 + 2 + 2 |
| 4 | **Prepared by / Cleaned up by** | 3 + 3 |

⚠️ **Four rows, not the three Jake asked for.** Ten fields over three rows of six
means somebody gets one column, and one column is what produced `https:/`. Four
rows also brings the field block's height up to the cover column beside it — the
vertical space item 55a noted was being wasted.

⭐ **The spans are the alignment.** Every field edge in every row lands on the same
six gridlines; four more flex rows would each solve their own widths and agree only
by accident. Spans are **2 or 3 of six, never 1.4 of three** — `.u-flex-1-4 {
flex: 1.4 }` is deleted, and `inline-styles-test.mjs` A4 flagged it as an orphan
the moment its last user went.

⚠️ `min-width: 0` on the grid children is load-bearing: a grid item's default
`min-width` is `auto`, so a long `<option>` sets its column's floor — a second,
quieter route back to `https:/`.

⚠️ `Uploaded by`'s bare text became `.meta-stamp`, a real box on the same baseline
instead of floating on a `padding-top` guess. **Still read-only** — ROADMAP 55b is
the control it should become, and that needs Jake's ruling on who may set it.

⚠️ **Every id, option value and handler is unchanged; `admin.js` did not move.**

### The guards, and the A/B

`build-list-test.mjs` gains **Part F, 5 assertions** (`run-all-tests.mjs`
**v1.23.0**; no new harness file). ⚠️ **Structure, never pixels** — a width
assertion in an item about widths goes red for reasons that are not defects. F2
walks the spans and fails if any row does not sum to exactly six. F5 fails if
`tools/meta-panel-ab.html` drifts from the shipped markup: **a stale A/B is a
picture of a page that does not exist, and it is what Jake signs off against.**
Mutation-verified four ways.

`tools/meta-panel-ab.html` **NEW, not deployed** — both panels at the same width
with the same cover column, the "after" lifted verbatim from `admin.html`, and the
six gridlines drawn in so the alignment is visible.

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 64 (Duplex) — 2026-09-03 — the guard, the sort, two dead hovers, and a README command that was hiding a defect

### ⚠️⚠️ Parse & Initialize could discard an afternoon with no confirm

Everything past the file check replaces `stagedChapters` wholesale — every split,
merge, retitle and matter change since the last parse. None of it is in Firestore,
so there is nothing to recover from and no undo.

`admin.js` **v3.45.0**. ⚠️ The prompt **names the file**: this is v3.25.2's defect
in the other panel — the file input survives everything, so the second press reads
whatever is sitting in it, which may not be the book you have been editing.
⚠️ It asks **only when something is staged**; a confirm on the first parse of every
book is a dialog people learn to dismiss, and then it is not there on the press
that mattered. Round 63's colour change stays: the colour is what you notice, the
dialog is what stops you.

### ROADMAP 51 — the build list sorts

`versions.js` **v1.16.0**. `renderBuildList()` sorts **a copy** — `results` is
`_buildCache` handed to every caller by reference, and three pages call it.
⚠️ `SOURCES` is untouched, and `build-list-test.mjs` A3 fails if a later round
alphabetises the array instead: it is mirrored in `tools/audit-versions.mjs` and
`version-stamp-test.mjs` §D, half its entries carry positional comments, and it is
the only record of registration order.

### ROADMAP 56b and 56c — and (c) was hiding a real bug

`Edit` and `Del` carry hints (`admin.js` **v3.46.0**); Del's says the part that is
not obvious — the chapter document is pruned **when you upload**.

The two dead hovers had **different causes**:

- `#repair-titles-btn` set `background` through `style.cssText`. It is built in
  JS, so it was never in Round 59's sweep of the eighteen inline backgrounds in
  the markup, and an inline value beats every selector. `btn-tint btn-bg-3a2200`
  now (`admin.html` **v1.9.0**).
- ⚠️⚠️ **The class manager's Delete carried two `class` attributes**
  (`lessons-admin.js` **v1.17.0**). HTML keeps the first and discards the second,
  so `class-del-btn` was never on the element. Both consequences were live: the
  inline `background:#500` killed the hover, and the click had to be found by
  `[data-id]:last-child` — correct only while Delete stays the last child of that
  card. `.lbtn-danger` already declared that exact treatment *and* a hover, four
  lines apart in `admin.html`.

⭐ `build-list-test.mjs` C1 is a **class guard**: it fails on any button built via
`createElement('button')` whose `cssText` sets a background. ⚠️ Scoped by what
`createElement` was asked for — the first draft flagged `showBootstrapWarning()`'s
`<div>`, which has no hover to lose.

### ⚠️⚠️ ROADMAP 29 — the README's own command was hiding ROADMAP 57

`README.md` **v2.4.0**. The regeneration command it prints —
`grep -oP "[a-z][a-z-]*\.(js|html)" versions.js` — matches anything shaped like a
filename **including inside comments**, so it reported `index.html` as registered.
**It is not in `SOURCES`.** The library landing page has never had its version
stamp audited (ROADMAP 57), and the one command in this repo that would have
surfaced that was answering the opposite. ⭐ **A check that over-reports is worse
than no check: it answers the question you asked, wrongly, and you stop asking.**

⚠️ **The item's own premise was stale.** It called the file "v2.0.0, twenty-five
rounds stale"; it was **v2.3.0, Round 57**. Also fixed: `rights-ladder.js` missing
from the module list (found by running the *corrected* command against the
paragraph), and the `tools/` row. jsdom count re-measured, not carried forward:
still thirteen.

### Shipped

`admin.js` v3.46.0, `admin.html` v1.9.0, `lessons-admin.js` v1.17.0,
`versions.js` v1.16.0, `README.md` v2.4.0, `tests/build-list-test.mjs` (**NEW**,
12 assertions, mutation-verified four ways), `run-all-tests.mjs` **v1.22.0**.
Suite is **71 harnesses**. Four header entries archived below.

### Verification

**71 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 63 (Duplex) — 2026-09-03 — "it existed, but it wasn't there"

### ⚠️⚠️ Round 62 asked whether the book EXISTS. The question is whether it has CHAPTERS.

Jake: *"I updated metadata and forgot to upload the chapters so it was just...
empty. It existed, but it wasn't there."* `Save Metadata` writes a book document
with no chapters, so v3.43.0 painted that book red — calling the most creative
act on the page an overwrite.

**Shipped:**

- `admin.js` **v3.43.0 → v3.44.0** — `activeBookHasChapters()`; the upload
  control and its confirm dialog both read it. The confirm has **three** states
  now (replacing / exists-but-empty / brand new); v3.43.0's two-way branch asked
  Jake to confirm destroying chapters that were never there.
- ⚠️⚠️ **The re-upload dot gains `needs: CHAPTERS`, first in the list.** A book
  with age, cover and licence and zero chapters drew a **filled** dot — done — and
  sat in the library for a child to open and find nothing. This is the actual fix
  for the anecdote; the button was only where it showed.
- **`Save Metadata`** is `.tier-create` when the book has no document, and **drops
  `.btn-tint-save`** when it does. **`Parse & Initialize`** is `.tier-create` when
  nothing is staged, and stops being green once something is — a second parse
  discards staged splits, merges and retitles with no confirm.
- `admin.html` **v1.7.0 → v1.8.0** — `title=` hints on the five controls that
  write; no new colour.
- `tests/control-tier-test.mjs` — Parts E and F, 11 new assertions,
  mutation-verified three ways. `tools/tier-ab.html` **v1.2.0**.
- `admin.js` v3.37.0's header entry archived below.

### ✅ Yes, Upload All writes metadata

`uploadAllBtn.onclick` calls `readBookMetadataForm()` — **the same reader `Save
Metadata` uses.** An upload writes all twelve metadata fields, the chapters,
`totalChapters`, `bodyChapters`, the content-version bump, and on a first upload
`uploadedBy`/`uploadedAt`. **`Save Metadata` is a strict subset.** F2 pins it,
because the hint is now a claim about a write, and F3 reads
`readBookMetadataForm()`'s own keys so the twelve-field list cannot rot the way
the page's own note did.

### ⭐ It costs no read

`b.chapters` has been inside `loadBookList()`'s snapshot since v3.21.0 — the dot
already read it to check `about`. E2 fails if a per-book `getDoc` appears in that
loop: forty books would be forty reads on every refresh, to sharpen a warning
already erring the safe way.

### Verification

**70 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 62 (Duplex) — 2026-09-03 — the tier is a property of the control AND the data

### ⭐⭐ Jake's amendment to ROADMAP 38, made on reading Round 61's A/B

*"If we're uploading a book for the first time, it's not destructive, it's
creative. It's new... Only if the book already exists does it delete anything,
which is when the red is important."*

Round 61 painted every upload red, which put the heaviest treatment on the page
onto the button pressed on a **good** day, after the work was done — and Round 61
said so in its own A/B. This is the answer, and it is a better one than the fourth
treatment for *publish* that the objection was heading toward.

| State | Class | Label |
|---|---|---|
| book does not exist | `.tier-create` (green) | Upload All Chapters to Database |
| book exists | `.tier-commit` (red) | **Overwrite Existing Chapters in Database** |
| ⚠️ not known yet | `.tier-commit` (red) | Upload All Chapters to Database |

**Shipped:**

- `admin.js` **v3.42.1 → v3.43.0** — `activeBookExists()` and
  `paintUploadButton()`. ⚠️ The predicate is **extracted, not copied**: v3.23.0's
  confirm dialog already branched on the same
  `hasOwnProperty(bookTitlesMap, activeBookId)` test, and **it now reads the
  shared function too.** A button that paints from one copy and confirms from a
  second can go green and then ask you to confirm an overwrite. Repainted at all
  four `activeBookId` set-points, after the book list loads, and after a metadata
  save adds the book to the map.
- `admin.html` **v1.6.0 → v1.7.0** — `.tier-create`, with the red's geometry
  exactly: same three channels, same border width, same text lightness.
- `tests/control-tier-test.mjs` — Part D, 5 new assertions, mutation-verified
  three ways. `admin.js` v3.35.0's header entry archived below.
- `tools/tier-ab.html` **v1.1.0** — all three states.

### ⚠️⚠️ "Not known yet" paints red, and that is the load-bearing part

`loadBookList()` empties `bookTitlesMap` **before** its `getDocs()` resolves, so
mid-refresh every book in the library reads as new. `bookListLoaded` is also
cleared in the `catch`, because a failed read leaves the map empty and confidently
wrong. **Green on a book that turns out to exist is a destroyed book; red on a
book that turns out to be new costs a raised eyebrow.**

D5 pins `=== false` specifically — `!exists` is true for `null`, which paints
UNKNOWN green, and that is the one mutation that matters. D4 brace-matches the
click handler rather than scanning a character window, after the first draft's
1400-char window went red on an added comment (§ GUARD ON STRUCTURE, NEVER ON
DISTANCE).

### ⚠️ This constrains the safe/edit pass: green is spent

`SAVE METADATA` is `#224422` today and item 38 already notes that the
safest-feeling colour on the page belongs to a write. The next pass **retires**
that green rather than joining it, or the page carries two greens meaning two
things — the exact defect item 38 exists to remove.

**Known and accepted:** a book document with zero chapters still reads as "exists"
and gets the red. The map carries titles, not chapter counts, and a count would be
a read on every book change to sharpen a warning already erring safe.

### Verification

**70 harnesses pass, `audit:versions` 0 problems.** ⚠️ `npm run test:rules` NOT
run; nothing here touches `firestore.rules`.

## Round 61 (Duplex) — 2026-09-03 — the button that pushes a book to every student looked like the one that opens a text box

### ⚠️⚠️ ROADMAP 38, the commit tier — `#upload-all-btn` had no class at all

It fell through to `admin.html`'s default `button { background: #0047AB }`, which
is the same blue as `EDIT`. Item 38 named this as the only part of that item that
can lose work, and said to fix it before touching a single decorative colour.

**Shipped:**

- `admin.html` **v1.5.0 → v1.6.0** — `.tier-commit` declared, **sharing one
  declaration with the legacy `.danger-btn`** so the two reds cannot drift apart.
  Applied to `#upload-all-btn` (the fix) and declared on `#overwrite-btn`,
  `#confirm-overwrite-btn`, `#delete-book-btn`, `#cover-remove-btn` — no visual
  change to those four.
- `admin.js` **v3.42.0 → v3.42.1** — one class, no behaviour: the chapter row's
  `Del` gains `.tier-commit` beside the `.danger-btn` it already had. `Del` is the
  canonical commit example in Jake's table, and most of this page's controls are
  built in template strings, so a vocabulary that lives only in the markup is half
  a vocabulary.
- `tests/control-tier-test.mjs` **NEW, 10 assertions**, registered in
  `run-all-tests.mjs` **v1.21.0**. Suite is **70 harnesses**.
- `tools/tier-ab.html` **NEW, not deployed** — the A/B item 38 asks for.
- `admin.js` v3.34.0's header entry archived below (8-entry budget).

**Not shipped, on purpose:** no decorative colour moved, the page's amber still
means three things, and `safe`/`edit` have no class declared — a vocabulary with
nothing using it reads as finished work. `Cancel Import` keeps `.danger-btn`: it
abandons staged work and reaches nobody, so by the ruling's own test it is not
commit, and moving it is a decision rather than a cleanup.

### ⚠️ The harness asserts the tier, never the shade

A hex pinned here would go red on the next pass of this same item for a reason
that is not a defect. Part C guards the one colour fact that is load-bearing —
commit must not resolve to the same declaration as the default button — and Part
B guards that `.tier-commit` and `.danger-btn` stay welded, because two blocks is
how one tier becomes two nearly-identical reds. Mutation-verified twice: class
removed from `#upload-all-btn` (A, C2 red), rule split in two (B1, B2, C1 red).

### New: ROADMAP 58 — a class should choose its own week

Jake, 2026-09-03: *"Some people may want to go Sunday to Monday or Monday to
Sunday — not everyone has to be forced into my nonsense."* Traced before filing:
the class document is **already** read and cached to resolve `dailySeconds` /
`weeklySeconds`, so a `weekStartDay` field costs **zero extra reads**; `match
/classes/{classId}` has **no field whitelist**, so **no rules change**; and
**nothing in Firestore is keyed by week** — weekly totals are derived from
`readWeek()` every time — so **no migration**.

⚠️ The cost is that `(getDay() + 1) % 7` is written out **six times**
(`daylog.js`, `game.js`, `learn.js`, `lessons-admin.js`, `reports.html`, and the
literal `This week (Sat–Fri)` label in `admin.html`). Six hand-written copies of
an anchor about to become a variable is `week-agreement-test.mjs`'s Priority-1
defect waiting to happen five more times, so the first step is to **collapse them
onto `daylog.js`'s with the anchor still hardcoded**, prove the suite unchanged,
and only then make it configurable. One question needs Jake's ruling:
`reports.html`'s `This Week` button has no single class when a report spans
classes with different anchors.

### Verification

Suite before (69 pass, `audit:versions` 0 problems) and after (**70 pass, 0
problems**). ⚠️ `npm run test:rules` NOT run; nothing here touches
`firestore.rules`.

## Round 60 (Duplex) — 2026-09-03 — a repair that was wired on one page of three

### ⚠️⚠️ ROADMAP 50: `reconcile()` existed in exactly one place in the repository

Round 58 shipped the mirror healer into `learn.js`'s `loadGateState()` and
nowhere else. `game.js` imported `{ noteDay, ensureSince }` and not `reconcile`.
`index.html` imported neither. **All three student surfaces paint the same weekly
figure, from the same `readWeek()`, off the same per-browser ledger** — and §C of
item 50 had already established that the fault is per-browser.

So a student who spent the day in Library or Adventure never healed their mirror.
`planReads()` turns a day the mirror is missing into a skipped read, and a skipped
read into a zero — item 50's photographed symptom, a weekly total that equals
today exactly.

**Shipped:**

- `game.js` **v3.47.0 → v3.48.0** — `reconcile(currentUser.uid, _udata)` in
  `noteActiveDay()`, on the user document already read for `ensureSince()` on the
  line above. **Zero extra reads.** ⚠️ Reached only by a student who types
  (`noteActiveDay()` is called from the tick, guarded by `_activeDayDone`), and
  heals the *next* load, exactly as `learn.js`'s does.
- `index.html` **v3.17.0 → v3.18.0** — `reconcile(currentUser.uid, ud)` in
  `resolveIndexGoals()`, **above** the `classId` early return, because a student
  with no class still has a week. ⚠️ Behind the goals cache, so it does not fire
  on every load; here it heals *this* load, since `loadIndexStats()` awaits it
  before its `readWeek()`. `logdays.js` is already in this page's module graph via
  `daylog.js`, so the import costs no extra fetch.
- `tests/mirror-heal-test.mjs` **NEW, 21 assertions** — registered in
  `run-all-tests.mjs` **v1.20.0**. Suite is **69 harnesses**.
- `game.js` v3.42.1's header entry archived below (8-entry budget).

### ⚠️⚠️ Nothing went red, and it is Round 59's failure shape in a different module

`logdays-test.mjs` drives `reconcilePlan()` and `reconcile()` as pure functions
and passed throughout ROADMAP 50. **It never asked whether a page CALLS them.**
That is `audit:versions` comparing `style.css`'s constant against `style.css`'s
own header — a check pointing at the logic and nothing pointing at the wiring.

`mirror-heal-test.mjs` Part A **discovers** the surfaces from real `readWeek()`
call sites (comments stripped first — every one of these files discusses
`readWeek()` in prose) rather than naming today's three, because a fourth surface
arriving unhealed is the defect a list of three would wave through. Part B
brace-matches the enclosing function and requires the user document to be an
identifier already bound from a `.data()` call in that body, so the heal cannot
quietly become a read tax. **Mutation-verified three ways:** call deleted (A2, C1
red), call moved below `index.html`'s `classId` guard (C2 red), fresh `getDoc()`
in the argument list (B3 red).

### ⚠️⚠️ The clean day of 2026-09-03 does not mean what it looks like

The `_v2` rename left every mirror with `since` at 09-02/09-03. Every earlier day
of the current week (08-29 → 09-04) falls **below** `since`, so `planReads()`
reads it **blind**. **No undercount was possible on any surface this week,
whatever the root cause is.** The repair switched the mechanism off; it did not
prove it fixed.

**The next week starts Sat 2026-09-05, and `since` sits under all seven of its
days.** From the week of 09-07 the mirror is authoritative again. A clean week
that ends before 09-05 is not evidence — the close condition is now the week of
**09-05 → 09-11**.

### New: ROADMAP 57 — `index.html` is in no version registry

`INDEX_VERSION` read `3.17.0` while the newest entry in its own header block was
`v3.16.0`. Nothing caught it because `versions.js`'s `SOURCES` and its mirror in
`tools/audit-versions.mjs` carry `game.html`, `learn.html`, `reports.html` and
`admin.html` — **not** `index.html`, the page every student lands on first.
Filed rather than fixed: it touches three mirrored files plus a harness, and it
would have ridden into the same upload as a fix to the counting path Jake is
watching (§0.-11.D). The stamp is bumped and the gap is written into the header.

### Verification

`npm install` first, then the suite before anything changed (68 pass,
`audit:versions` 0 problems) and again after (**69 pass, 0 problems**).
⚠️ `npm run test:rules` NOT run; nothing here touches `firestore.rules`.

## Round 59 (Jewett) — 2026-09-03 — a round that was written and never uploaded, and a fix that was right about the wrong thing

### ⚠️⚠️ ROADMAP item 12 was marked ✅ CLOSED in three documents and its code was not in the repository

`style.css` shipped at **v3.9.0** with the defect intact while CHANGELOG Round
48, ROADMAP §12 and the ROADMAP v3.36.0 entry all cited **v3.10.0**.
`hud-lead-test.mjs` was v1.1.0 with parts A–D and no Section E.

**The two halves went missing together, which is why the suite stayed green** —
the harness that would have caught the missing fix was the other file in the
same lost upload. `audit:versions` reported 0 problems throughout, because it
compares `style.css`'s constant to `style.css`'s own header. **A file always
agrees with itself.**

**⚠️⚠️ THE ASYMMETRY IS THE FINDING.** The three documents are re-shipped in full
every round; code files ship changed-only. So item 12's paperwork entered the
repo on Round 49's document upload while the code it described existed only in
Round 48's zip. **A missed upload deletes the work and keeps the receipt**, and
the receipt is what ten subsequent rounds read. Item 52 is the instrument that
would have caught it on the day.

Jake's hypothesis — that Round 48 forgot a version bump and the rules were live
— was the right thing to check first, and it was not that: `--hud-row-lead`,
`--hud-row-sub` and `.hud-lead:empty` appear nowhere in the shipped file.

### ⚠️⚠️ And then the re-landed fix was rejected on sight, so it is NOT shipping

Round 48's zip was re-applied, verified, mutation-checked four ways, and shown to
Jake as a rendered A/B against the shipped rules. He ruled against the one thing
it changes: *"What I don't love is that you bumped up the middle when there's no
second line to balance it. If it's two lines, they should all line up. If it's
one, it should center in the space like 'Home' does on the left."*

**⚠️⚠️ AND FOR A TWO-ROW STACK THE TWO VERSIONS ARE IDENTICAL.** Content height is
18.75 + 13.75 = 32.5px, which IS v3.10.0's `min-height`, so there is no free
space and `justify-content: center` and `flex-start` coincide. The `:empty`
rules fire only on the one-row centre. **So the left/right alignment Jake liked
in the preview was never the change — the promoted centre row is the whole of
Round 48, and it is the part he rejected.** His rule (two rows align, one row
centres) is what v3.9.0 already does.

✅ **He answered the question that settles it properly: School's second centre
row is ELAPSED TIME ON THE CURRENT RUN**, audience himself, read over a shoulder
while walking the room. Count-up, no limit, resets per run. Recorded in item 12
with the constraints that follow from it.

⭐ **THE INSTRUMENT THAT FOUND BOTH THINGS WAS A RENDERED A/B, NOT A HARNESS.**
68 harnesses agreed the fix was correct. § IF A ROUND TOUCHES LAYOUT, LOOK AT IT
RENDERED earned its place twice in one round.

- `style.css` and `tests/hud-lead-test.mjs` are **NOT in this upload.** Item 12
  is reopened with Jake's ruling as the spec.

### ✅ Item 50 did not recur

Jake, end of day 2026-09-03: *"weekly number came back right today! It was
fixed!"* A full school day of typing on top of Round 58's invalidation did not
re-corrupt the number, which points at **stale per-browser state** rather than a
live write bug. ⚠️ **Left OPEN deliberately** — one day on the browsers he
happened to check is not a week, and a write bug needing a particular sequence
takes longer to surface. Close it on the week, not the day.

### ⭐ Item 54 answered without spending anything

Jake asked whether the popularity counter's writes were affordable and showed the
console: **1.9K writes/day against 20K free, 17K reads against 50K.** They would
have been. ⚠️ **But `session-log.js` already writes `bookId` on every session
chunk, so popularity is derivable from writes that already happen** — a per-open
counter pays twice for a fact the database has, puts a write on the student path
that multiplies with a county rollout, and concentrates it on the most contended
documents. Item 54 updated; the book-document counter is struck out.

### ✅ ROADMAP 42, the colour half — the one that unblocks item 38

**232 declarations out of 150 template-string `style=` attributes.** `admin.js`
goes from **163 attributes to 13** and **289 declarations to 57**. 31 new
utility classes, 30 existing reused, 0 name collisions.

⚠️ **The blocking rule cost nothing.** The reset grep still returns exactly three
`.style.<prop> = ''` sites, and all three land on elements carrying no static
`style=` attribute, so none was ever a candidate. `.seg-row` excluded itself
again by being interpolated.

**⚠️⚠️ Eighteen of them were button backgrounds, and that part is not mechanical
although it looks it.** An inline value beats every selector, so each had been
suppressing BOTH `button:hover` and `button:disabled` since it was written — the
second being the defect class Jake ruled on in Round 57. **And the obvious
extraction makes it worse:** `u-background-333` is one class (0,1,0) and
`button:hover` is (0,1,1), so each button would have flooded Carolina blue on
hover. They take btn-tint's shape instead — `button.btn-bg-<v>:not(:disabled)`
plus `btn-tint` for the derived brightness hover. **Deliberately not `u-` names:**
that prefix promises a single-class single-property utility, and three separate
assertions read it that way.

- Three were **deleted** rather than moved — their value was `#0047AB`, which IS
  `button`'s own background, so the declaration said nothing and only
  suppressed. One was `background:none` and took the existing `.btn-plain`.
- **No colour was merged.** Value-named extraction only; item 38 still decides
  what amber means here. Jake's standing ruling licenses normalising sizes,
  explicitly not colours.
- 13 attributes refused: 2 dynamic, 11 **spliced** — the attribute text spans a
  JS string join, so deleting the span would delete the quote ending one literal
  and the one beginning the next. ⚠️ A quote alone is not a splice:
  `font-family:'Courier New'` is ordinary CSS inside a double-quoted attribute,
  and reading it as one refused seven healthy attributes on the first pass.
- A **specificity checker** was written before anything was touched: for every
  declaration moved, does a higher-specificity rule now win? It found the
  eighteen buttons and two links, and reports zero against the finished files.

### ⚠️ The item 38 metric was lying, and the tool that prints it was the last consumer to be fixed

`tools/audit-inline-styles.mjs` counted utility-class usage in `admin.html`'s
markup alone. After this round it reported **62 healthy classes as orphans**
while understating the single-use tail — the number item 38 is steering by.
**`inline-styles-test.mjs` A3/A4 had exactly this bug and Round 58 fixed it
there**, in the harness, and left it in the tool, because nothing points a check
at a tool. Fixed at v1.1.0; the metric now reads **104 used exactly once of 261**,
zero orphans.

### Files

- `admin.js` **v3.42.0**, `admin.html` **v1.5.0**
- `tests/inline-styles-test.mjs` **v1.1.0** — Section E, 5 assertions,
  mutation-verified four ways (drop `:not(:disabled)` → E2; drop `btn-tint` →
  E3; one inline background back on any button → E1; a `#0047AB` rule → E5).
  ⚠️ E1 asserts the CLASS, not the eighteen instances, because the nineteenth is
  the one that gets written without thinking about any of this.
- `tools/audit-inline-styles.mjs` **v1.1.0**
- `admin.js` v3.33.0's header entry archived to § ARCHIVED FILE HEADERS (8-entry
  budget). ⚠️ Two live references still cite it — line 671's "WRITES THE SPAN,
  NOT THE WHOLE FOOTER" and `session-merge-test.mjs`'s dead-HUD-reset assertion —
  so the pointer folded into v3.42.0's entry is load-bearing.
- ROADMAP.md **v3.61.0** — item 12 REOPENED; **new items 51, 52, 53, 54**

⚠️ **Items 51 (sort the build list) was specced and not shipped**: it is not the
one line it looks like — `versions.js`'s header is at the 8-entry budget, so it
drags a CHANGELOG archive with it — and it does not belong in an upload whose
job is the admin page.

**68 harnesses pass; `audit:versions` 0 problems.** Verified on arrival BEFORE
anything changed and again after. `npm run test:rules` NOT run — nothing here
touches `firestore.rules`.

⚠️ **`learn.html` still carries the false comment** that `#hud-sprint` "stays
empty here and the live row centres itself". It is now doubly stale: item 12 is
reopened AND that field is going to hold a run timer. Fix it in whatever round
lands the second centre row.

⚠️ **CHANGELOG.md has no Round 56 or Round 58 entry** — 57 is followed directly
by 55. Not reconstructed here: writing someone else's round from their ROADMAP
summaries produces a plausible document rather than a true one. ⚠️ It matters to
item 52, whose auditor reads this file.

## Round 57 (Bar-Lock) — 2026-09-02 — three things were being read from the wrong place

⚠️⚠️ **THE ROUND'S SHAPE: EVERY DEFECT WAS SOMETHING TRUSTING A PROXY INSTEAD OF
THE THING ITSELF.** A test that read filenames instead of books. A credits row
that read the cleaner's field instead of the preparer's. A day rollover that
could only be reached through a keystroke. None was a hard bug to fix; all four
had survived many rounds because the wrong source of truth looked right.

**⭐⭐ THE PERMANENTLY-RED HARNESS WAS TEST ROT, AND THE HANDOFF SAID IT WAS NOT**
(`tests/metadata-map-test.mjs` v1.5.0). `metadata-map-test.mjs` had been arriving
at **39 failing assertions** across three rounds of handoff, filed in writing as
*"a real disagreement, not test rot."* It was rot, in all 39. Checked against the
books' own `dc:` metadata, `admin.js` was **right every time**.

Two causes. (1) The bookclean pipeline now stamps *"the original text is in the
public domain … the editorial changes … CC0 1.0"* into every book it touches —
**72 of the 74** carry it — and the mapper correctly resolves that to the combined
licence, while the test still demanded plain public domain. (2) The test decided
*"is this Gutenberg?"* **from the filename**. ⚠️ Its own v1.4.0 header had
replaced a hand-kept list of book ids with that convention and written, in
capitals, *"anything that requires a human to remember to edit a test fixture will
eventually not be edited."* **It then made the filename the fixture.** Six
Gutenberg books have since been imported without the `_g` suffix and three Global
Grey books arrived as `_GG`, which the regex does not match. Both branches now
read the archive in front of them. **471 → 518 assertions**, and the six
unsuffixed books receive the origin and preparedBy checks they were being excused
from.

⚠️⚠️ **AND THE FIX'S OWN COMMENT WAS WRONG UNTIL IT WAS MUTATION-TESTED.** It
claimed Part 1 already covered the source-ladder ordering. It did not — and
**nothing did, in this version or the previous one.** `canonicalSourceFrom()` has
two protections, the pattern ORDER and the two-pass edition/upstream SPLIT, and
each was silently covering for the other: flipping the order left the entire suite
green, collapsing the split left it green, and **only both at once went red.** Two
new Part 1 fixtures pin each where the other cannot help. A coverage hole found
only because a claim was checked before it was written down.

**⚠️⚠️ THE `test:rules` SUITE RAN FOR THE FIRST TIME — 89 ASSERTIONS, ALL GREEN.**
Round 55 added six rules cases and the handoff has carried *"THESE HAVE NEVER BEEN
RUN"* ever since, because no environment had a JVM. This one did. The rules
deployed for items 24, 32 and 33 are now **executed** rather than reasoned about.
⚠️ `firestore.rules` is the one file Jake cannot test from a browser, so this is
worth re-running every round that touches it.

**⭐ ROADMAP 48 — "TEXT PREPARED BY" NAMED THE WRONG PERSON ON EVERY BOOK**
(`index.html` v3.17.0, `game.js` v3.47.0, `adventure-renderer.js` v1.5.5). Jake,
with a screenshot: *"It's ALWAYS claude....when it shouldn't be. You're awesome,
but not that awesome."* ⚠️ **TWO INDEPENDENT DEFECTS PRODUCING ONE SYMPTOM**, and
either alone was enough to make the field look broken — which is why editing it in
admin appeared to do nothing. (1) The label was bound to `cleanedBy` at **three
sites**, and `cleanedBy` is "Claude" on essentially every book. On the About panel
it was **also a duplicate**: that panel already had a correct `Cleaned up by` row
four lines above, so it printed the same name twice under two labels — three
labels existed for two people. (2) `preparedBy` **was never projected into the
library book list at all**, so `book.preparedBy` was `undefined` for every book
ever loaded and the correct row had never rendered for anybody since v3.6.3.
⚠️ The books cache key was bumped `v2 → v3` **as part of the fix** — the cached
value is the projection, so without it the fix would have appeared not to work for
hours, for the students who use the site most.

**⭐ ROADMAP 9 — THE DAY ROLLOVER IS NO LONGER TICK-ONLY** (`game.js` v3.47.0,
`learn.js` v2.43.0). It fired only on a **counted second**, so a tab that woke on
a new day and flushed — without the student typing — worked from yesterday's day
counters while the flush stamped its document with **today's** date. ⚠️ **That is
the same shape as the defect measured on two real students on 2026-08-21.** Round
26 closed the MERGE path that produced those two rows and **left the FLUSH path
open**, where it stayed for thirty rounds because `live-period-test.mjs` only ever
drove the merge. The block is now `rollDayIfNeeded()` in both files, moved
**verbatim** (diffed against the originals to prove it), with the tick calling it
at exactly the point the block used to occupy — so the ordering constraints Round
6 spent a round establishing hold by construction rather than by re-derivation.
⚠️ The merge path is **deliberately not** a caller: it has its own tested guard.

⚠️ **`midnight-test.mjs` v1.1.0 FOLLOWED THE CODE RATHER THAN BEING RELAXED**, and
in doing so found that **its own B4 had been passing vacuously** — it read
`iClose < iBump` where `indexOf` returns `-1` if the close is absent, so `-1 <
anything` held and the assertion reported success on a build with no rollover at
all. Both ordering assertions now require their left operand to exist. Four
mutations verified, including reverting the round's own fix.

**⚠️ ROADMAP 44 — THE BOOK ID FIELD** (`admin.js` v3.39.0). A hand-typed id with an
interior space now warns and offers to collapse it; **Cancel keeps what was
typed**, because series ids are hand-shaped and a blocker would fight Jake every
time he adds one. ⚠️ **Whitespace only.** The wider "does this match
`slugifyBookId()`" check that was originally proposed **fires on the flagship
book** — `DEFAULT_BOOK` is `wizard_of_oz` and the slugifier emits `wizard-of-oz`.

**⚠️ ROADMAP 45 ANSWERED, AND THE ANSWER WAS NEITHER OPTION OFFERED.** The item
was written to force a choice between a staff convenience filter and a Firestore
permission boundary. Jake wanted a third thing: **hiding books from STUDENTS** so
a local teacher can keep Dracula away from 6th graders while still seeing it
themselves. Student-facing, `index.html`, no rules work. ⚠️ He has been told
explicitly that this is **curation, not a lock** — a held URL still reaches the
book — and is content with that. Do not let a later round upgrade it into a
security claim.

**ROADMAP 29 — README** (v2.3.0). The file map was missing **seven shipped
modules**. It now carries the `grep` that regenerates it from `versions.js`, which
is the authoritative list, rather than inviting the next hand edit.

⚠️ **HEADER BUDGET: three files hit the 8-entry cap in one round.** `admin.js`
v3.31.1, `game.js` v3.42.0 and `learn.js` v2.35.0 archived **verbatim** to
§ ARCHIVED FILE HEADERS. ⚠️ `game.js` v3.42.0 is "I'm Done" and **three entries
still in the live header cite it**; `learn.js` v2.35.0 is the "open at the first
run that still counts" rule, which is the behaviour **ROADMAP 34 is about to be
measured against**. Read it before touching the mastery lock.

**⭐ AND THE HARNESS THAT SHOULD HAVE CAUGHT 48 SHIPPED IN THE SAME ROUND**
(`tests/credits-binding-test.mjs` v1.0.0, 54 assertions). ⚠️ **Nothing watched the
credit rows on any surface** — `credits-test.mjs` and `credits-scroll-test.mjs`
both build fixtures containing `cleanedBy` and **neither asserts a single label**.
It asserts the label→field **pairing**, never presence: *"does the string appear"*
would have passed on the broken build, at all three sites, for eleven versions.
⚠️⚠️ **Parts C and D are class guards and are the more valuable half** — every
field a credit surface READS must be carried by the thing that FEEDS it, so the
next forgotten field is caught rather than this one. **Mutation-verified against
the pre-fix build: 12 failing**, including Part E reproducing Jake's report
verbatim.

**⭐ ROADMAP 47 STEP ONE — THE LICENCE LADDER MOVED OUT OF admin.js**
(`rights-ladder.js` v1.0.0, `admin.js` v3.40.0, `metadata-map-test.mjs` v1.6.0).
Extracted **verbatim**: bodies unchanged, the four declarations gained `export`
and nothing else. ⚠️ `selectOptionValues()` stayed behind on purpose — it reads
the live `<select>`, which is the mechanism keeping admin.html the single source
of truth for what a mapping may return.

⚠️⚠️ **AND THE ITEM'S STATED REASON FOR THE MOVE WAS WRONG, CHECKED BEFORE
BUILDING.** ROADMAP 47 says to extract so the planned Cloud Function can IMPORT
the ladder. **It cannot** — `firebase deploy --only functions` packages the
`functions/` directory and nothing above it, so a root-level module is never
uploaded. The functions-side ladder will be a **copy** regardless. ⚠️ The repo
already has one unguarded duplication across that exact boundary:
`MIN_PROBLEM_CHARS = 3` is hand-written in both `variety-floor.js` and
`functions/index.js` and **nothing asserts they agree**.

✅ **The move was still right, for reasons that survive the correction.**
`metadata-map-test.mjs` **stopped lifting the ladder out of admin.js as text**
through `new Function(...)` — a lift that tested a re-evaluated copy rather than
the shipped code, with a slicer already known-broken for `async` functions — and
the ladder now has one canonical home for a future copy to be checked against.
**New Part F** guards the precondition: the module imports nothing, touches no
DOM, and admin.js keeps no local copy that would silently shadow the import.
518 → 532 assertions. ⚠️ Part F's first two mutations fail as a **crash** at
module load rather than as an assertion, and the header says so.

⚠️ **`version-stamp-test.mjs` §D caught the new module being registered in two of
its three mirrors and not the third** — which is exactly the drift that section
exists for, on its first opportunity.

**⚠️ ROADMAP 42's admin.js HALF — SURVEYED AND NOT STARTED, DELIBERATELY.** The
item has now been wrong about its own method twice, so Round 57 measured before
touching anything and found three things that change the plan.

⭐⭐ **THE DEFECT INSIDE IT WAS ALREADY FIXED, BY THE ROUND THAT WROTE THE
WARNING.** Item 42 says `button:disabled` is dead on admin and that a full-book
audit "runs behind a button that looks idle", one line each to fix. **Not any
more.** Round 56 moved those buttons to `btn-tint` classes written as
`button.btn-tint-save:not(:disabled)`, and that `:not(:disabled)` is exactly what
lets `button:disabled` win. The fix shipped in the same round as the warning and
nobody updated the warning — so the next round would have "fixed" a defect that
no longer exists by deleting inline backgrounds that are no longer there.

⚠️⚠️ **AND THE BLOCKING RULE IS FAR NARROWER THAN THE ITEM STATES.** "Do not
extract a property assigned at runtime", applied file-wide, blocks 203 of the 492
declarations — including all 123 `color` ones, which is most of what item 38
needs. **It is the wrong rule.** Setting `.style.color = '#f00'` is harmless;
inline still beats a class. **The hazard is assignment of `''`**, and there are
exactly **three** in the entire file: the build-panel `display`, `.seg-row`
background, `.seg-text` color. Everything else is extractable.

⚠️ **NOT STARTED ON PURPOSE.** Round 56's transformer parsed real HTML; these are
template strings with no parser, so adding a class means editing a tag that
exists only as text. Beginning a 492-declaration rewrite of the file Jake runs
his classroom from, without room to verify it element-by-element, is the
"shipped two broken features" outcome this item already caused once. The survey,
the three reset sites, the re-runnable grep that finds a fourth, and the
twelve-value font-size ladder (**Jake's call, not a refactor's**) are all written
into the item instead.

⭐⭐ **AND JAKE OVERRULED ONE OF MY CONCLUSIONS THE SAME DAY, CORRECTLY.** I wrote
into item 42 that admin.js's twelve-value font-size ladder was "a decision for
Jake, not a refactor's" and that a round should extract at exact values and
report. His answer: *"The whole point of the admin redesign is that it doesn't
look as good as the rest. I don't need to judge whether .7 is better than .72 on
a step by step basis — right now it looks bad. Consistency would help a lot, so
cleaning it up in any way would be a step in the right direction."*
⚠️ **The caution was the mistake, not the change** — preserving twelve
near-identical sizes byte-for-byte preserves the defect. I had read his stated
design pet peeve ("slightly off" reads worse than an obvious difference) as
*every size change needs sign-off*; it means the opposite. Recorded as a standing
ruling in items 42 and 38, with its edge: it covers dimension-like values, and
**not** colour, where item 38's finding that amber means three things still has
to be settled first.

**End state: all 67 harnesses pass, `test:rules` 89/89, `audit:versions` 0
problems.** The suite has not been fully green for several rounds.

## Round 55 (Smith-Premier) — 2026-09-01 — the clean day produced bugs, not a number

Round 54 set this build up to measure the reads floor for a county rollout. Jake
ran the day and brought **six defects** instead, and the round became about those.
⚠️ **The reads measurement was never taken** — ROADMAP §READS is unchanged and it
is still worth doing.

**⭐⭐ ROADMAP 43 — AN EMPTY PROGRESS CACHE LOCKED A STUDENT OUT OF THE WHOLE
CURRICULUM** (learn.js v2.42.0). A student reported losing all lesson progression
but none of his time. `refreshProgressCache()` wrote whatever `userProgress` held
with no check that it had ever been READ, and `loadUserProgress()` sets it to `{}`
then **awaits** a network round trip — so an ordinary tab switch inside that
window persisted the empty map. `{}` then passed the `typeof`-object cache-hit
test, Firestore was never consulted, and `isUnlocked()` offered lesson one **and
nothing else** for up to eight hours, re-stamping its own TTL while he worked.
⚠️ **The Firestore record and his minutes were intact the entire time**, which is
exactly why it looked like a lesson bug. Fixed with a uid-keyed load guard and
**empty-is-a-MISS on the read side**, which self-heals every poisoned cache on the
next page load — necessary because **students have no browser console**, so the
one-line repair first offered was never reachable by the person who needed it.

**⚠️⚠️ A PERMISSION CHECKED AGAINST ONE PRIVILEGED ACCOUNT IS NOT CHECKED, AND
THIS ROUND PROVED IT TWICE.** `firestore.rules` v2.8.0 allowed the new per-run
delete to `isSuper()` and the owner — it worked for Jake and would have been
silently denied for every teacher and building admin. **I asserted in writing that
no rules change was needed; Jake caught it.** Checking that turned up **v2.7.0
with the same hole on `lessonProgress`, live since Round 15** — open to
`readsWholeBuilding()` staff only, which is false for an ordinary teacher, so the
⛑ grade-reconstruction button has been teacher-denied for forty rounds. v2.10.0
adds both branches, clamped so staff can only ever REMOVE. **Deployed and verified
by Jake.**

**✅ ROADMAP 31** (learn.js v2.41.0) — the space-bar bug two students reported and
photographed. The idle-resume space skip advanced `drillPos` past a space and never
repainted, so the keyboard kept the space target — two thumb dots — while the game
expected the next letter. Fires only after a 3-second pause landing on a space,
which is why it read as intermittent and never reproduced for a teacher on demand.

**✅ ROADMAP 32, 33, 36** (reports.html v2.34.0) — per-run delete, clear-mastery,
and the at-a-glance day surface. ⭐ **The error-rate column is free**: `typing_logs`
already carries `mistakes` beside `chars` and the report already fetches it.
Everything else costs a read per student per day and lives behind a scan button
that states its cost. ⚠️⚠️ **"No answer" is never rendered as 0% and "not scanned"
never looks like "clean"** — both would lie in the direction nobody checks.

**✅ ROADMAP 37, 38, 40, 41** (reports.html v2.36.0, admin.html v1.2.0) — design
tokens and the product font on the staff pages, three severities with one meaning
each, keyboard usability, busy states. ⚠️ **38 is a correctness item**: amber meant
three different things across two pages. ⚠️ **41 contained a real defect** —
`recalc-btn` re-enabled on the line after its await with no `finally`, so any throw
left it dead until reload.

**⚠️ admin.js v3.35.0 — ROUND 27'S DEFECT INVERTED.** The constant read `3.33.0`
while the header carried honest v3.34.0 and v3.35.0 entries whose code is
demonstrably in the file. The HEADER was true and the CONSTANT was stale, so the
build footer — the only diagnostic at a classroom machine — under-reported by two
rounds. `npm test` and `audit:versions` were both red on arrival because of it.

**⭐ docs/TEACHER-GUIDE.md** — the first teacher-facing document in the repo. Its
body carries no roadmap numbers; the maintainer footnotes do.

**⚠️⚠️ WHAT I GOT WRONG.** A header-archive step searched the whole file for the
next version comment instead of the header block, matched an inline comment deep in
the code, and **deleted learn.js's import block**; `node --check` caught it and it
was restored byte-identical. **Two mutation tests silently did not mutate** — shell
escaping turned `\u2026` into a literal ellipsis, so a harness "passed" against
changes it should have caught. `recalc-guard-test.mjs` A5 **pinned a line's text
rather than the property it protects** and went red against a meaning-preserving
refactor; corrected to assert the property and re-verified. And normalising bare
⚠️ glyphs **widened the diff** into ~26 pre-existing lines.

**⚠️ Still unrun: six new `test:rules` cases.** No emulator in the environment they
were written in. **Still red on arrival: `metadata-map-test.mjs`**, 30 assertions,
a book classified as Gutenberg where the harness expects Standard Ebooks.

65 harnesses (64 pass), 0 audit problems.

## Round 54 (Blickensderfer) — 2026-08-26 — the closed-day cache

**✅ ROADMAP item 28 is CLOSED** (daylog.js v1.7.0). Days strictly before
yesterday are banked in localStorage. Measured on the shipped code, a student who
typed Mon–Wed with the ledger in play: **3 reads cold, 2 on every load after**,
with the week total identical across all of them.

**⚠️⚠️ The real defect was that reads GREW WITH THE WEEK.** `planReads()` skips
days known EMPTY, but a day with typing must be read for its numbers — so a
five-day-a-week typist paid five reads per page load by Friday. **It is now flat
at two, Monday or Friday.**

**⚠️⚠️ Yesterday is never cached.** "A closed day never changes" is *almost* true,
and the margin is where the bug would live: the Overnight Rescue
(`carryOverPlan()`) credits typing to the day it was typed on and reaches back
into yesterday's document. Hiding that correction from the child who earned it is
not worth one read.

**⚠️⚠️ The cache expires at local midnight, and that is not a guessed TTL.** A
teacher's ⟳ recalc rewrites a past day from the TEACHER's browser and cannot
invalidate a student's localStorage. There is no hook to add — an expiry is the
only mechanism, and a school day is the right grain.

**⚠️ It may over-read and must never under-read.** Expired, foreign-uid,
wrong-shape and corrupt caches are discarded and the day is read for real; a
faulted (`ok:false`) run banks nothing. `closed-day-cache-test.mjs`, 23
assertions, mutation-verified — caching yesterday fails B2/B3, banking on a
faulted run fails E2, ignoring the expiry fails D1.

**⚠️ Two reader harnesses needed BOTH cache layers dropped.** `logdays-test` and
`daylog-test` reuse one uid across fixtures, so a day banked by an earlier part
was served to a later one. Neither stubs the caches out — they drop them, so both
still test the reader that ships.

**⚠️⚠️ ITEM 27's VALUE COLLAPSED AND THE ROADMAP NOW SAYS SO.** With the v1.6.0
memo in place the second `readWeek()` call already costs nothing, and
`loadUserStats()` needs the week regardless — so the guard saves **roughly zero
reads**. It is a twin-symmetry item now, not a performance one.

**⚠️ AND THE CLEAN-DAY PLAN WAS CORRECTED.** Round 53 wrote it up as a
before/after comparison and told the next round to freeze before item 28. That
misread Jake's purpose: he is measuring **the floor**, to judge a county rollout.
Ship every tightening first, *then* run the day.

- `daylog.js` v1.7.0, `tests/closed-day-cache-test.mjs` **(NEW)**,
  `tests/logdays-test.mjs`, `tests/daylog-test.mjs`, `tests/run-all-tests.mjs`,
  `ROADMAP.md`, `HANDOFF.md`

**59 harnesses pass. `audit:versions`: 0 problems.**

## Round 53 (Blickensderfer) — 2026-08-26 — the backlog, made readable

**Documentation only — no code changed. 58 harnesses pass.**

**✅ 11a CLOSED by Jake's ruling.** `typing_logs` stamping `classId`/`schoolId`
at write time is INTENDED — it records where a student was *that day*, which is
what you want for a child who changes class mid-year. *"All the people who it
impacts are either my students — and I can get them all anyway — or didn't exist
when it was a problem."* ⚠️ **No backfill.**

**✅ 8b RETIRED TO CONVENTION.** *"Of course we do that."* Changed-files-only
uploads is a standing rule, not a backlog task. New **§ CONVENTIONS** section at
the top of ROADMAP.md holds it, plus three rules this session earned:
verify-a-flag-before-building, look-at-layout-rendered, and
guard-on-structure-not-distance.

**⚠️ §READS AND ITEM 21 HAD NO BODIES.** Both were index entries pointing at
nothing, for several rounds — the index promised sections that did not exist.
Both written up. §READS now carries the real 2026-08-26 measurement (31 reads,
`readWeek()` 65% of them), the three findings, and ⚠️ **the mechanics for
retaking it** — including *do not `reset()` after a page has loaded*, which cost
Round 52 a sample.

**⭐ Item 29 added:** README.md is v2.0.0 from Round 28 — twenty-five rounds
stale — and it is the file map and data model. ⚠️ It was destroyed once already.

**⭐ THE CLEAN DAY is recorded in the index.** Jake runs one ordinary school day
on a frozen build: item 5's baseline, and confirmation that Round 52's read work
is live (game.html should cost 5 daylog reads on a sprint, not 10).
⚠️⚠️ **Item 28 must not land before that run** — it moves the same numbers the run
exists to read.

**⚠️⚠️ AND THE HONEST CORRECTION:** Rounds 50 and 52 both said "no defect is
outstanding." Round 50 was wrong — item 6 was live. And **item 9's first bullet
is a repair, not tidying**: a tab that wakes on a new day and paints without
typing works from stale day counters until the first keystroke. Both the index
and the handoff now say so.

- `ROADMAP.md`, `HANDOFF.md`, `CHANGELOG.md`

## Round 52 (Blickensderfer) — 2026-08-26 — §READS measured, and the week memo

**✅ §READS HAS REAL NUMBERS NOW.** Measured on real hardware signed in as a
student, across a full session (Library → sprint → leaderboard → Library →
School → lesson → practice → map): **31 reads, 11 writes, 4 misses.**

**`readWeek()` was 20 of the 31 — 65%.** Every other read site in the entire
session was 1–2 calls. There is one cost centre, not several:

| Page | daylog reads | everything else |
|---|---|---|
| game.html (sprint) | 10 | 6 |
| index.html (cold AND warm) | 5 | **0** |
| learn.html | 5 | 3 |

**✅ daylog.js v1.6.0 memoises readWeek() per page load.** game.html read the
same week TWICE — `retroactiveSaveGuestSession()` then `loadUserStats()`, three
lines apart, same uid, same date, same seven documents. The memo holds the
PROMISE (overlapping callers share one round trip), never caches an `ok:false`
read, hands every caller a deep copy, and lives in memory only.
⚠️ **Every `typing_logs` writer now calls `invalidateWeek()`** — that is the
load-bearing half, and `weekly-memo-test.mjs` Part C asserts it structurally.

**⚠️ Two existing harnesses had to be given cold reads.** `daylog-test` and
`logdays-test` reuse one uid across several fake databases, so module-level memo
state leaked between parts — Part C was handed Part B's week and reported
`ok:true` on a read that had thrown. Both now drop the memo before each call,
with a comment saying why. ⚠️ The memo is **not stubbed out** in either: those
files test the reader's arithmetic, and `weekly-memo-test.mjs` deliberately does
NOT invalidate, because it tests the memo.

**⚠️ Two new roadmap items rather than two rushed fixes:**
- **28** — the closed-day cache. A closed day never changes, so caching days
  older than yesterday takes the week read from **5 to 2** on every load. Keep
  yesterday live: the Overnight Rescue path writes to the day typing happened on.
- **27** — the guard `learn.js` has and `game.js` does not. **Deliberately
  deferred**: `game.js` has no `anonSecondsAccum`, so the guard must be AUTHORED
  rather than copied, and it lives in the path that lost guest minutes in
  v3.36.0. A performance round is the wrong place to author a new correctness
  condition in the guest-merge path. **Harness first.**

- `daylog.js` v1.6.0, `game.js`, `learn.js` (invalidation call sites),
  `tests/weekly-memo-test.mjs` **(NEW)**, `tests/daylog-test.mjs`,
  `tests/logdays-test.mjs`, `tests/run-all-tests.mjs`

**58 harnesses pass. `audit:versions`: 0 problems.** Mutation-verified: a writer
that forgets to invalidate fails C2/C3, returning the memo uncloned fails B4/B5,
and caching a failed read fails B1.

## Round 51 (Blickensderfer) — 2026-08-26 — the midnight straddle, School half

**✅ ROADMAP item 6 is CLOSED, both halves.** learn.js v2.40.0 mirrors game.js
v3.38.0: the tick closes the open run on the OUTGOING day before resetting,
`logRun()`/`logOpenRun()` take a `dateOverride` for that one caller, and the
remainder is logged as a continuation by the ordinary path.

**⚠️⚠️ The rollover moved ABOVE the increments, and that is half the fix** — the
real reason this was held for several rounds. learn.js incremented `stepSeconds`
BEFORE its rollover check and compensated with `= 1` resets. That worked for the
counters and could not work for the log: by the time the rollover ran, the second
was already inside a `stepSeconds` that `logOpenRun()` was about to file under the
new day. The block now sits above `learnActiveSeconds++`, `anonSecondsAccum++` and
`armAnonLoginPrompt()`, with every `= 1` back to `= 0`. **One line lower and the
first second of each new day is filed under yesterday, invisibly, forever.**

**✅ midnight-test.mjs Part D was INVERTED, not deleted**, as the item instructed —
nine assertions instead of two. D5/D6 pin the ordering; D7–D9 pin that the
compensating `= 1`s are gone, since leaving one behind double-counts the first
second of every new day. Mutation-verified both ways.

**⚠️ A harness had to be repaired to accept the fix, and the HARNESS was wrong.**
`open-unit-test.mjs`'s graded-gate check allowed 400 characters between the gate
and the increment — a DISTANCE check wearing a STRUCTURE check's label. It failed
while the property it names was still true. Brace-matched now (v1.2.5), and
verified **stricter**: an increment moved outside the gate still fails it.
§0.-33.C's rule applies to harnesses as much as to writes.

**⚠️ Round 50's "no defect is outstanding" was one round early.** Item 6 was live,
and it read as measurement because its heading said *fixed in Library*. Read the
headings, not the summary.

- `learn.js` v2.40.0, `tests/midnight-test.mjs`, `tests/open-unit-test.mjs` v1.2.5
- learn.js v2.34.1's header entry archived to § ARCHIVED FILE HEADERS (8-entry
  budget); still cited once at the goals-cache hit-guard

**57 harnesses pass. `audit:versions`: 0 problems.**

## Round 50 (Blickensderfer) — 2026-08-26 — the run-list pairing, and an empty board

**✅ ROADMAP item 23 is CLOSED** (learn.js v2.39.0). `currentRunsFor` records what
`currentRuns` was built for, set at every site that assigns the list, and both
writers refuse when it does not match `currentLesson.id`. The refusal is total —
no attempt, no grade, no fire, nothing on `lastGrade` — and audible, because a
silent refusal is its own failure mode.

**⚠️⚠️ The guard the item proposed would have been wrong twice.** It suggested
`currentRuns.length !== buildRunList(currentLesson).length`. But `buildSequence()`
is **random per call** for `key_random`/`key_pattern_auto` — `buildRunList()`'s
own comment says sequences are baked for exactly that reason — so recomputing
invites a false positive, and **a false positive here refuses a REAL run**: silent
data loss, strictly worse than the hazard. It also passes any swap producing the
same run count, which the remediation drill on a 3-chunk lesson would. A pairing
token answers the real question in O(1).

**✅ ROADMAP item 14a is CLOSED BY VERIFICATION** — nothing built. Its ruling
(A🔥=2, A=1, B=0, mastered at 4, scored per run, with downward closure) was
already shipped verbatim by item 14 in learn.js v2.34.0. ⚠️ **That is the fourth
stale flag in ROADMAP.md, and it carried ⭐⭐** — the highest priority marker in
the file. The check cost minutes; the build would have cost a round.

**✅ NO DEFECT IS OUTSTANDING ON THE ROADMAP.** What remains is measurement,
process, and one open decision.

- `learn.js` v2.39.0, `tests/exit-flush-test.mjs` v1.1.0 (Section G, 7 assertions,
  mutation-verified: removing the guard fails G2/G3/G4/G7, accepting a falsy
  token fails G6)
- learn.js v2.33.0's header entry archived to § ARCHIVED FILE HEADERS (8-entry
  budget); still cited once at `loadBuildInfo()`

**57 harnesses pass. `audit:versions`: 0 problems.**

## Round 49 (Blickensderfer) — 2026-08-26 — the cover size regression

**⚠️⚠️ index.html v3.15.0 shipped a visible regression and this suite could not
see it.** An `@supports` block set `width:auto; height:auto; aspect-ratio:2/3` on
the Continue-reading cover. **An `<img>` has INTRINSIC dimensions**, so `auto`
does not mean "size me from my container" — it means "use the file's own
400x600". The flex line's cross size was computed from that, `aspect-ratio` never
applied, and the covers rendered at full size, dragging the cards to ~600px tall.
Jake caught it in the browser: *"the size of the books is horrible!"*

**✅ Fixed in v3.16.0 with both dimensions definite** — 56x84, a true 2:3 — plus
a 108px card floor so the cover is never what leaves a gap, and `align-self:
center` rather than `stretch` (stretch against a fixed width is what produced the
sliver in the pass before this one). The title is clamped to two lines: an
unbounded title made one card taller than its neighbour in the same grid row,
which is the "slightly off" complaint one row down.

**⚠️ The lesson, written into the harness rather than a comment.** Three CSS
declarations produced a defect no assertion in the file could reach, because
everything here tests markup and arithmetic. `continue-reading-test.mjs` C6 now
checks the cover states both dimensions in px, that neither is `auto`, that **no
conditional block sets them back to auto** (the original bug lived in
`@supports`, so checking the base rule alone would have passed it), that the
stated size is 2:3, and that the card floor covers the cover height.
Mutation-verified by reintroducing the exact bug through the exact route.

- `index.html` v3.16.0, `tests/continue-reading-test.mjs` v1.3.0

**57 harnesses pass. `audit:versions`: 0 problems.**

## Round 48 (Blickensderfer) — 2026-08-26 — the HUD lead axis

**✅ ROADMAP item 12 is CLOSED.** School's lesson HUD leaves `#hud-sprint` empty
by design, and `.hud-stack` was `justify-content: center` with auto height — so
the one remaining row centred on the BAR's midline (~30px) while every two-row
stack put its LEAD row at ~23px. WPM/accuracy, the headline number on that page,
sat **seven pixels low**. Fixed in `style.css` v3.10.0: the stack gets a two-row
`min-height` floor and pins to the top, an empty `.hud-lead` is removed, and the
row beneath takes its box — so it centres on the same axis `#hud-time` and
`#user-name` use.

**⚠️⚠️ The old comment asserted the bug as a feature.** v3.9.0 said an empty lead
row lets the remaining row "centre itself without any conditional CSS." It does
— on the wrong axis. **A comment explaining why no code is needed is the hardest
kind of wrong to notice.**

**⚠️ `min-height`, not `height`** — the opposite of `#hud`'s own rule above it,
deliberately: Library's centre during a sprint is genuinely taller than two rows
and a fixed height would clip it. **`+`, not `:has()`** — old Safari is a real
target on school Macs.

**⚠️ Two of the item's three bullets were STALE** and were checked before any
work was done. The student-ID bullet had it backwards — both panels print eight
characters on purpose, matching `reports.html`. The class bullet was folded into
item 11, which closed in Round 33. **Three stale flags in ROADMAP.md now; 14a is
still suspected.**

- `style.css` v3.10.0, `tests/hud-lead-test.mjs` v1.2.0 (Section E, 9 assertions,
  mutation-verified both ways)

**57 harnesses pass. `audit:versions`: 0 problems.**

## Round 47 (Blickensderfer) — 2026-08-26 — the Continue-reading row

**✅ ROADMAP item 26 is CLOSED.** The row is horizontal cards now — cover left,
"Resume" above the title, progress bar, "Last read …" line, accent rule down the
left edge — laid out on the SHELF's own grid tracks with each card spanning two
columns, so card edges land on the shelf's column lines rather than near them.
The shelf gained a heading ("The stacks") so the two rows read as two named
things.

**⚠️⚠️ The old row's widths were never what the stylesheet said.** The grid
element carried `class="library-grid continue-grid"`, and `.library-grid` is
declared LATER at equal specificity — so its columns and gap silently overrode
every width in `.continue-grid`. Nothing errored; the page rendered another
rule's numbers and it read as a design choice. **When a layout looks "slightly
off", check for a shared class before adjusting a number.**

**⚠️ The cover stretches to the card's height AND keeps its 2:3 shape.** The
first attempt only did the first half: `align-self: stretch` against a fixed
width grew the box vertically while the width stayed put, turning the cover into
a sliver on any card with a wrapped title — with `object-fit: cover` hiding it by
cropping. Height stretches and `aspect-ratio` derives the width, with the fixed
width kept as an `@supports` fallback.

**⭐ `chapter-position.js` v1.0.0 (NEW MODULE).** `chapterPositionOf()` and
`lastReadLabel()` moved out of index.html. The new bar needed the same number the
shelf card prints, and copying it would have been the fifth hand-maintained twin
this project has had to find. ⚠️ A local function would have killed the twin and
still been the wrong answer — a module is importable by the HARNESSES, so
`progress-test.mjs` and `continue-reading-test.mjs` no longer lift source text out
of an HTML file and rebuild it with `new Function`. Registered in all three
registries.

- `index.html` v3.15.0, `chapter-position.js` v1.0.0 **(NEW)**
- `versions.js`, `tools/audit-versions.mjs`, `tests/version-stamp-test.mjs` —
  registry entries for the new module
- `tests/progress-test.mjs` v1.2.0 and `tests/continue-reading-test.mjs` v1.2.0 —
  both import now instead of scraping; C3/C4/C5 are new and mutation-verified
  (C3 alone passed a mutation that forced the bar on, which is why C4 exists)

**⚠️ Item 26's own instruction is still undone:** nobody has checked whether kids
were MISSING the row or IGNORING it. The redesign was worth doing either way, but
only one of those is a layout problem.

**✅ Item 24 confirmed in production this round** — three sprints across a tab
switch and an immediate Home (the `pagehide` path), no duplicates in Reports.

**57 harnesses pass. `audit:versions`: 0 problems.**

## Round 46 (Blickensderfer) — 2026-08-26 — the session-log WRITER, closed

**✅ ROADMAP item 24 is CLOSED.** `session-log.js` v1.7.0's flush is now
IDEMPOTENT: `_sessionLogFlushInner()` derives a document id from the chunk
(`uid` + first sprint's `at` + `source` + `label`) and writes with `setDoc()`
instead of `addDoc()`'s random id, so a resend (killed `pagehide`, or a
silently-failed local `_write()`) overwrites its own document instead of
duplicating it. Fixes both known paths to the bug at once.

**Shipped as one unit, per Rule 9:** `firebase/firestore.rules` v2.8.0 gives
the `typing_sessions` owner `update` rights under the same validation `create`
already applies; `game.js` v3.46.0 and `learn.js` v2.38.0 both now pass
`doc, setDoc` into `sessionLogInit()`.

**⚠️⚠️ Verified against the real emulator, not just reasoned about.**
`npm run test:rules` was actually run (Java present) — 4 new cases, and the
first run caught a bug in the test's own seeding step (a super_admin cannot
`create` a `typing_sessions` doc on another student's behalf; only the owner
can). Fixed by seeding as the student instead. **65 rules cases pass.**

- `tests/session-writer-test.mjs` **(NEW)** — 6 parts, mutation-verified: 13
  failing against v1.6.0, 23/23 passing against v1.7.0
- Five existing harnesses updated for the new required dependencies
  (`session-merge-test.mjs`, `queue-owner-test.mjs`, `guest-merge-test.mjs`,
  `open-unit-test.mjs`, `version-stamp-test.mjs`'s version pins) — mock gaps,
  not logic regressions
- `session-log.js` v1.3.0's header entry archived to § ARCHIVED FILE HEADERS
  (line budget), same mechanism as `game.js`/`lessons-admin.js` before it
- `run-all-tests.mjs` v1.19.0, `ROADMAP.md`, `HANDOFF.md` §0.-36

**57 harnesses pass. `audit:versions`: 0 problems. `test:rules`: 65 cases, 0
failing.** ⚠️ `firestore.rules` v2.8.0 is written but not yet pasted into the
console — Jake does that step himself.

## Round 45 (Rem-Sho) — 2026-08-25 — handoff pass

**A `▶ START HERE` block now opens HANDOFF.md** — the next round, the file-editing
rules from four damage incidents, the state of play, and the roster warning.

**⚠️ The ROADMAP index had gone stale within three rounds of being built** — item
22 closed and still listed open, item 24 still warning after its fix. Rebuilt
from live headings, and `tests/roadmap-index-test.mjs` now asserts the index and
the body agree.

- `tests/roadmap-index-test.mjs` **(NEW)** — 8 checks, mutation-verified
- `tests/run-all-tests.mjs` v1.18.0, `HANDOFF.md` v15.30.0, `ROADMAP.md`

**56 harnesses pass. `audit:versions`: 0 problems.** No code changed this round.

## Round 44 (Rem-Sho) — 2026-08-25

**✅ Item 22 closed by measurement** — zero `runCount` drift across five students.

**⚠️ Item 24 measured at 12 of 51 student-days and is still happening.**
`splitSessionTotals()` now sums **sprints, not documents**, so `⟳` no longer
double-counts a sprint present in two overlapping rollups. The recalc guard is
**symmetric** — an unexplained increase now prompts exactly as a decrease does.

⚠️ **The writer is traced but unfixed** (next round): the server write and the
local queue removal are not atomic, the flush runs on `pagehide`, and `_addDoc()`
mints a random id so a resend appends a larger document instead of replacing.
The fix is a derived document id, and it needs a `firestore.rules` change in the
same round.

- `reports.html` v1.4.0 / inline v2.32.0

**55 harnesses pass. `audit:versions`: 0 problems.**

## Round 43 (Rem-Sho) — 2026-08-25

**⚠️ The §10.H signal fired on almost every row.** I set the threshold at 3
runs/student with no data; the real median over 138 students is ~6–7. It is now
relative — twice this scan's median, minimum 8 students — and flagged rows sort
first. One-student lessons no longer outrank 97-student ones.

**⚠️ Three pages were invisible to the read meter,** and they were the admin
pages where the expensive sweeps live. `lessons-admin.js`, `staff-admin.js` and
`school-audit.html` now import `./read-meter.js`. The stuck scan warns before
spending (any roster over 40) and prints its real read count on screen.

- `lessons-admin.js` v1.16.0, `staff-admin.js`, `school-audit.html`

**55 harnesses pass. `audit:versions`: 0 problems.**

## Round 42 (Rem-Sho) — 2026-08-25

**✅ ROADMAP 25 — "I'm done" stamped a child a receipt shorter than the HUD they
had been watching.** 9:31 against 10:02, the gap being exactly the run in
progress. `flushStats('done', true)` passed `final` and **the gate never read
it**, so every press mid-run wrote nothing and the receipt read a stale
`typing_logs`.

⚠️ **A twin divergence where `game.js` was already correct** — Library forced the
write, School skipped it, and both files carry comments swearing they are
identical in shape. `tests/im-done-test.mjs` drives **both**.

- `learn.js` v2.37.0 — the gate reads `final`
- `tests/im-done-test.mjs` **(NEW)** — 21 checks; 2 fail against v2.36.0
- `tests/run-all-tests.mjs` v1.17.0

**55 harnesses pass. `audit:versions`: 0 problems.**

## Round 41b (Rem-Sho) — 2026-08-25, same day

**⚠️⚠️ THE ⚑ BUTTON WROTE A WRONG GRADE ONTO A REAL STUDENT.** `mergeContinuations()`
merged retries as though they were fragments of one run, folded an abandoned
32%-accuracy tail into three good attempts, and double-counted every sprint
appearing in two overlapping rollups. `u1_l5 run 1 → D`; the true answer is **B**.

✅ **The student was never affected** — `runGrades` feeds nothing that advances or
unlocks. ✅ **Fixed and self-healing:** re-run the button and it **recomputes** the
entries it wrote, correcting them. Earned grades are still never touched.

✅ **The grades now show.** A `◈` beside each student renders lesson × run, with
reconstructed pips dimmed and underdotted so a derived fireball is always
distinguishable from an earned one.

⚠️ **NEW, UNFIXED — ROADMAP 24:** `⟳` over-counts a day with overlapping rollups,
and the drop guard only guards downwards, so the inflation is silent. **Do not
press `⟳` on a day whose drill-down shows two rollups at the same minute.**

- `run-grade.js` v1.1.0 — `mergeRunAttempts()` replaces `mergeContinuations()`
- `reports.html` v1.2.0 / inline v2.30.0 — recompute, the `◈` grades panel, dialog wrapping
- `tests/run-grade-test.mjs` — Part E rebuilt on Jake's real 2026-08-24 data

## Round 41 (Rem-Sho) — 2026-08-25

**⚠️⚠️ A PRACTICE DRILL WAS BEING GRADED AS THE LESSON.** The "🎲 Practice missed
keys" drill replaces `currentRuns` and leaves `currentLesson` alone, so every
writer downstream read it as the lesson's run 1: a sprint filed under the
lesson's id, mastery points banked, `runCount: 1` written over a 12-run lesson,
and the **whole lesson marked passed**. `key_random` is accuracy-only, so a clean
83-character random drill scored **A🔥** and unlocked the next lesson.
⚠️ The minutes still count, in both records — only the assessment is suppressed.

**⭐ ROADMAP 15 BUILT, BOTH HALVES.** `runGrades`/`runFires` store the grade where
it is earned; the `⚑` button reconstructs what 14b lost from `typing_sessions`,
preview-then-confirm, never overwriting an earned grade and never touching
`passed`, `fireCount`, `runScores` or `grade`.

**⚠️ `firestore.rules` v2.7.0 — REQUIRED, CONSOLE PASTE.** Staff could read a
student's `lessonProgress` and never write it; the button does nothing until this
is deployed. Scoped to `lessonProgress` only; 61 emulator cases, 7 new.

- `learn.js` v2.36.0 — remediation fix; `runGrades`/`runFires`; imports the rule
- `run-grade.js` v1.0.0 **(NEW)** — the one copy of the grade rule (Rule 9)
- `reports.html` v1.1.0 / inline v2.29.0 — the `⚑` reconstruction button
- `versions.js` v1.15.0 — registers `run-grade.js`; fixes the out-of-order entry
- `firebase/firestore.rules` v2.7.0 — the staff `lessonProgress` write branch.
  ⚠️ **Its v2.7.0 header note was missing on first delivery** — the title said
  v2.7.0 and the note stack stopped at v2.6.0. Nothing checked this file at all;
  `version-stamp-test.mjs` v1.2.0 Section F does now.
- `tests/remediation-test.mjs` **(NEW)** — 27 passing; **17 failing against v2.35.0**
- `tests/run-grade-test.mjs` **(NEW)** — 50 checks; Part D is the anti-twin ratchet
- `tests/run-all-tests.mjs` v1.16.0, `tests/open-unit-test.mjs`,
  `tests/exit-flush-test.mjs`, `tests/firestore-rules.test.mjs`,
  `tools/audit-versions.mjs`

**54 harnesses + 61 rules cases pass. `audit:versions`: 0 problems** (1 in the
repo as delivered).

## Round 35 — Fitch (2026-08-23) — ITEM 17 MEASURED, NOTHING SHIPPED

**No code changed this round, deliberately.** Documents only.

* ✅ **The date filter was already in the query.** Item 17 claimed the window was
  applied in the browser after the read. `buildScopedQuery()` has been spreading
  `where("date", …)` into every branch for some time. ⚠️ **A round that "fixed"
  it would have changed nothing and reported a saving.**

* ⚠️⚠️ **The cost is the roster sweep: `students × days`, unconditionally.**
  Jake measured three students across two days — six legitimate documents — at
  **1,155 reads.**

* ⚠️⚠️ **Jake's correction decides the fix.** They are not empty days: *"those
  days are chock full of data…for last week."* The misses are ACTIVE students
  whose activity sits elsewhere in time, so the question is per STUDENT, not per
  day.

* ⚠️⚠️ **The obvious fix is illegal under `firestore.rules`.** One range query
  per uid would read only existing documents — but rules run per returned
  document and **a query fails ENTIRELY if any is denied**, and a `classId: ''`
  log is denied for any non-super caller. **The point reads survive only because
  they fail one at a time.**

* **Three ways forward in item 17.** Round 33's writer fix already half-solves the
  cheapest. ⚠️ **One unmeasured number decides between them**: the fraction of
  recent logs carrying a non-empty `classId`.

* ✅ **One name per INSTANCE, not per round.** Rounds 31–34 had been written up as
  four different names; consolidated to **Fitch** across all documents.

**50 harnesses, all passing.**

---

## Round 34 — Fitch (2026-08-23) — THE GATE WAS TAXING THE STUDENT IT MEANT TO MOVE ALONG

Jake, after Round 32 went live and worked: *"Scoring works! locking works! It did
reveal that if the first one is locked, students have no way to get to the second
run legitimately."*

* ✅ **`learn.js` v2.35.0 — a lesson opens at the first run that still counts.**
  Runs are typed in order from run 0, so a student whose run 1 was mastered had
  to replay it — earning nothing — to reach the run that still pays. ⚠️ **Nothing
  in item 14 was wrong; it simply never asked how a student ENTERS a lesson.**

* ✅ **`firstOpenRunIdx()` is well-defined because of downward closure, not luck.**
  `runMastered(rec, k)` is true if any run at index ≥ k has four points, so the
  mastered runs are always a PREFIX and the open runs always a SUFFIX. ⚠️ **If
  closure is loosened this stops being a suffix and the function must be
  rewritten, not patched.**

* ⚠️ **BOTH INTRO ENTRY POINTS HARDCODED `beginStep(0)`** — the Start button and
  the Enter key. Fixing one would leave which key a child pressed deciding
  whether the feature worked. Part B asserts neither hardcodes 0.

* ✅ **`tests/run-mastery-test.mjs` IS WRITTEN.** learn.js had cited it in its own
  version header **since Round 32 without the file existing.** 18 checks, 8
  failing against v2.34.1. ⚠️ **A header asserting a harness is not evidence of a
  harness.**

* ⚠️⚠️ **I DELETED LIVE CODE ARCHIVING A HEADER ENTRY.** The last
  `// vX.Y.Z —` in learn.js is in the BODY, not the header, and the delete took
  working code with it. Caught by `undefined-calls-test` and `build-panel-test`
  going red, restored, re-applied. **Bound the search: slice at
  `const LEARN_VERSION` and search only above it.** Second file-destroying
  tooling error in three rounds, both caught only because the suite runs.

**50 harnesses, all passing.**

---

## Round 33 — Fitch (2026-08-23) — TWO BUGS, TWO FILES, ONE COMPLAINT

Jake, for the third time: *"my son … is a part of my 7th & 8th grade class but
isn't actually assigned to my school due to an error in the admin code."*

* ✅ **ROADMAP 11 FIXED.** `lessons-admin.js` v1.14.0, `learn.js` v2.34.1.

* ⚠️ **BUG A — THE WRITER.** Three paths assign a class and only two wrote
  `schoolId`. The single-student save and `_bulkAssign()` sent `{ classId }`
  alone, leaving `schoolId` **absent, not empty** — visible under *All schools*,
  invisible under their own, missing from every school-filtered report.

* ⚠️ **BUG B — THE READER.** The goals cache rejected an entry naming a class
  with no `className`, but an entry taken before assignment carries
  `classId: ''` — **falsy** — and passed as a hit. Settings answered "No class
  assigned" for 24 hours after the assignment landed. **A direct admin write
  cannot reach a cache on the student's Chromebook**, so the unassigned state
  must not be cacheable at all.

* ⚠️⚠️ **FIXING EITHER ALONE FIXES NOTHING VISIBLE**, which is why two correct
  diagnoses in a row produced no shippable fix. Each looked like the whole story.

* ⚠️⚠️ **THE OBVIOUS REPAIR DIES ON A COLD CACHE.** `_classCache` is filled
  when the CLASSES panel opens; an admin going straight to Students has an empty
  one, so `_classCache[classId].schoolId` reads `undefined` and writes `''`
  exactly as the bug did. `_schoolIdForClass()` is the one answerer, cache then
  class document. Part C of the harness asserts the fallback.

* ⚠️ **THE CSV LOOKUP IS PER ROW, NOT HOISTED.** A rollover file can name a
  different class on every line; one lookup for the file stamps the first row's
  building onto everyone in it.

* ✅ **NEW: `tests/class-assign-test.mjs`** — 10 checks, **6 failing against the
  shipped build**, verified on a clean extract. Part D extracts the cache guard
  from source and runs it, so the assertion is about the shipped line.

**49 harnesses, all passing.**

---

## Round 32 — Fitch (2026-08-23) — ITEM 14 BUILT, AND I MOVED JAKE'S NUMBER

* ✅ **ROADMAP 14.** Mastery is cumulative points per RUN — A🔥 = 2, A = 1, B and
  below = 0, **locked at 4**. Locked by run, unlocked by lesson, clock from the
  last lock. `lesson-gate.js` v1.1.0, `learn.js` v2.34.0.

* ✅ **Points are banked in `recordRunOutcome()`**, where the grade already is.
  This is item 13's fix: the student is shown fire for a RUN and `fireCount` only
  ever counted a LESSON — Jake's record read `lastGrade: "A🔥"` beside
  `fireCount: 0` after three fireballs in a row.

* ✅ **Downward closure, computed not stored.** Mastering 1.2 closes 1.1; lesson 2
  never touches lesson 1.

* ⚠️⚠️ **I CHANGED `>=` TO `>` AND SILENTLY MOVED JAKE'S WORKED EXAMPLE BY ONE
  LESSON.** It closes the farming hole correctly. It also means that at seven
  stalled days only lesson 27 opens, where §10.D specifies 26 and 27.
  `lesson-gate-test.mjs` Section C failed on exactly that — **which is the entire
  reason the worked example lives in a harness instead of a document.** The
  shipped fix is a guard, `if (reachBack === 0) return 'practice'`, with v1.0.0's
  comparison untouched above zero.

* ⚠️ **"The furthest lesson is always graded" is deleted**, and the deletion is
  half the fix. An unmastered run in that lesson still counts, so nobody is
  stranded on run 2 by mastering run 1.

* ✅ **`lastLockDay` replaces `lastAdvanceDay`**; `stampAdvanceIfNew()` is gone.
  The old clock ran from the last advance, so a student grinding one run accrued
  reach-back the entire time they were farming.

* ⚠️⚠️ **NOT VERIFIED, AND 48/48 IS NOT COVERAGE.** `runScorePill()` and
  `armRunMode()` — the banner and the score, the only two things a student sees —
  have never been executed. `learn.js`'s header cites
  `tests/run-mastery-test.mjs`, **which does not exist.**

* ⚠️⚠️ **THE ROUND'S REAL FAILURE IS PROCESS, AND IT IS IN HANDOFF §0.-24.A.**
  Jake: *"WHY WON'T YOU DELIVER ANYTHING? … GIVE ME A HANDOFF EVERY ROUND."* Many
  turns produced design decisions reported as progress, a zip shipped with a red
  suite, and advice to "test it on Nico tonight" — **he deploys through the GitHub
  web portal, so there is no such thing as a private test.** A round that produces
  no document produced nothing.

* ⚠️ **`learn.js` was truncated to zero bytes mid-round** by a Python heredoc
  hitting `UnicodeEncodeError` on a surrogate escape. Restored from the Round 31
  package, all six edits re-applied with an assertion on each.

**48 harnesses, all passing.**

---

## Round 31 — Fitch (2026-08-23) — THE WRITE SUCCEEDED AND STORED THE WRONG THING

Jake: *"I finished every single run. I finished the run, got a grade, and then
clicked back to map. Could the back to map not count as finishing? It counted the
time and everything."* ROADMAP item 14b.

* ⚠️⚠️ **THE ITEM SAID THE FLUSH WAS NEVER CALLED. THE FLUSH WAS CALLED.**
  14b named `flushLessonProgress()` as having *"exactly one caller … in the
  session-end path"*. That line is inside `flushStats()`, which also runs on the
  five-minute interval and on every `visibilitychange`. **A write fired after
  every single run.**

* ⚠️⚠️ **WHAT LOST THE RUN WAS THE RELOAD.** `stopLesson()` ended with
  `loadUserProgress()`, whose first statement is `userProgress = {}`. The
  outcomes recorded in memory were destroyed before the scheduled flush read
  them — while `pendingProgress` still named the lesson — so the flush found the
  freshly RELOADED record under that id and wrote **that** back. **It returned
  `true`, cost a billed write, cleared the queue and stored the numbers it had
  just read.** There is no error path here and there never was one, which is why
  a green suite never saw it.

* ⚠️ **THE OBVIOUS FIX WOULD HAVE CHANGED NOTHING.** *"`await
  flushLessonProgress()` in `stopLesson()`"* is a fix only if it lands **before**
  the reload; appended to the end of the function, where anyone adding a line
  would put it, it flushes the record `loadUserProgress()` just installed — same
  stale document, same successful write — and **every test that asks "is the
  flush called?" goes green.** THE ORDER IS THE FIX.

* ✅ **`learn.js` v2.33.1 — `exitLessonToMap()`.** Snapshot what is pending,
  flush, `refreshProgressCache()`, reload, then carry anything that did not land
  back over the top. ⚠️ **The cache refresh is not tidiness:**
  `loadUserProgress()` prefers `PROGRESS_CACHE_KEY` over Firestore, so an
  unrefreshed cache re-installs the pre-run copy and the map under-reports the
  attempt it just banked. ⚠️ **The carry-across is not tidiness either:** an
  offline Chromebook must not have its unflushed runs replaced by the server
  copy — that is the same defect with a network error in front of it.

* ⚠️ **WHY THE LOSS LOOKED RANDOM.** `saveStats()` fires `learnWalSave()`
  *before* the wipe, so the WAL holds the good record for a window and the next
  save after the reload overwrites it with the stale one. Only runs whose
  interval flush fired inside that window landed — Jake's `runAttempts {0:1,
  1:2}` against a dozen completed runs. **Not zero, which someone would have
  reported; a plausible minority, which nobody can.**

* ✅ **"NEXT LESSON →" WAS NEVER AFFECTED** — it calls `startLesson()`, which does
  not reload progress. **Only "← Map" lost work, and Jake named that path
  exactly.**

* ✅ **NEW: `tests/exit-flush-test.mjs`** — 31 checks, **18 failing against
  `learn.js` v2.33.0**. ⚠️ **Part A drives the OLD exit and must keep losing
  runs**; it passes on both builds by construction and is the only evidence that
  Parts B–F measure anything. Part D asserts the ORDER rather than the call.
  ⚠️ Two modelling details were load-bearing and both were wrong on the first
  attempt: the page's state must be real **bindings** (the defect IS a
  reassignment, so a snapshot object made the wipe invisible and the harness
  passed against a broken build), and **`merge: true` merges nested maps key by
  key** — modelling it as a wholesale replace made the old build look worse than
  it is and would have misdescribed the very record this round is about.

* ⚠️ **A TRAP IN THE RUNNER, RECORDED IN ITS HEADER (`run-all-tests.mjs`
  v1.13.0).** It marks a harness bad on
  `status !== 0 || /FAIL|UNSAFE|\bERROR\b/.test(out)` — **a text match over
  everything the harness printed.** A harness exiting 0 and printing
  *"PASS — 31 passing, 0 failing"* is still reported **FAIL** if a section header
  contains the word. **Do not loosen the detector** — a harness that reports its
  own failures in prose and exits 0 is exactly what it exists to catch. The rule
  belongs on the other side: a harness must not print those words except on a
  real failure.

* ✅ **JAKE AMENDED A SETTLED RULING.** *"Bulk repairing scores is fine — change
  the ruling to minutes so it doesn't bite us later."* ROADMAP's *"historical data
  is good enough, no bulk repair of past days"* was written without a noun and had
  come to read as a ban on repairing anything. It is now scoped to **minutes**;
  grades and run scores are a pure function of data still on the record and are
  out of scope.

* ⭐⭐ **ROADMAP ITEM 15 IS NOW THE NEXT BUILD** and has absorbed Jake's
  reconstruction button. ⚠️ **It cannot run off `typing_logs`** — a day
  aggregate with no lesson and no per-run WPM. `typing_sessions.sprints[]`
  carries `label` (lesson), `detail` ("run N"), `wpm`, `accuracy` and `mistakes`,
  and `calculateGrade()` needs nothing else. Three constraints in that item are
  not optional; the run-index one can grade the wrong material silently.

* ⚠️ **ROADMAP item 11 was diagnosed and NOT fixed** — HANDOFF §6 item 9 now
  names both direct writers (`lessons-admin.js:1129` and `:1776` write `classId`
  and never `schoolId`, while `learn.js`'s import path writes both and says why)
  and the 24-hour goals cache behind the *"No class assigned"* display.

* ⚠️ **ROADMAP §10.H — the measurement — is still not built.** Fourth round.

**48 harnesses, all passing.**

---

## Round 30 — Postal (2026-08-23) — THE DEPLOY INSTRUMENT CACHED ITS OWN ANSWER

Jake, after uploading two files and being unable to confirm it: *"Force
refreshing is not refreshing everything. I have to close the tab and open a new
one. It's still just fetching the old files."*

* ⚠️⚠️ **IT WAS NOT HIS BROWSER AND IT WAS NOT THE FILES. IT WAS THE PANEL.**
  `readDeployedVersions()` cached its result in **`sessionStorage`**, which
  **survives a reload — including a hard reload — and clears only in a new tab.**
  So the one instrument that reports what is deployed answered *"what is running
  right now?"* from a copy taken at first page load, and **every stronger refresh
  returned the same stale answer with the same confidence.** Closing the tab
  worked, which is why the tab got the credit.

* ⚠️ **THE FETCHES THEMSELVES WERE ALREADY CORRECT.** `readOne()` uses
  `cache: 'no-cache'`, with a comment saying exactly why: *"reporting a cached
  version number would defeat the purpose."* **A correct component behind a wrong
  cache is a wrong system** — and the comment on the fetch made the whole thing
  read as carefully considered, which is why nobody looked at the layer above it.

* ⚠️⚠️ **THIS IS THE THIRD WAY THE SAME INSTRUMENT HAS LIED IN THREE ROUNDS** —
  §0.-14 (five files misreporting their version), §0.-20.A (rendered correctly,
  faded to unreadable), §0.-20.B (its loudest warning false on every session), and
  now this. **The pattern is not that the file is buggy. It is that a diagnostic
  is the one thing nobody diagnoses:** it is consulted *instead of* checking, so
  when it is wrong there is nothing behind it to disagree. Anything whose job is
  to tell the truth about the system needs a harness pointed at it specifically.

* ✅ **THE FIX IS LIFETIME, NOT CLEVERNESS.** Module state with a 60-second TTL.
  ⚠️ **Module state dies with the page, which is the lifetime the old comment
  already claimed** — it said *"cached for the tab's lifetime"* and meant *"this
  page load"*; the words and the storage disagreed and the storage won. **Do not
  move it back to anything that outlives a page load.** The TTL is what saves a
  Chromebook tab left open for a week, which is a real case here.

* ⚠️ **THREE LAYERS OF STALENESS BECAME ONE.** `game.js` and `learn.js` each kept
  their own `dataset.loaded === 'true'` early return on top of this cache, on top
  of the HTTP cache. **None of the three expired inside a tab and none of them
  owned the question.** The pages now ask on every hover and let `versions.js`
  decide; `index.html`'s explicit build button passes `{ force: true }`, because a
  deliberate press means *right now*.

* ⚠️ **A NOTE FOR WHOEVER DEBUGS DEPLOYS NEXT: THE SITE IS GITHUB PAGES.**
  `firebase.json` here is **emulator config only** and deploys nothing — easy to
  misread as hosting config. **GH Pages cannot set cache headers**, so there is no
  `Cache-Control` fix to propose. To tell *"not deployed yet"* from *"cached"*,
  fetch with a throwaway query string (`/versions.js?x=1`) — a different URL, so
  it bypasses the browser and the CDN edge together.

* ⚠️ **I FILED THIS ROUND'S OWN HEADER ENTRY IN THE WRONG SLOT** — `v1.13.0`
  landed *below* `v1.12.0` in `versions.js`, and the ordering check caught it.
  **In the file that implements the ordering check.** Exactly the drift Round 14
  built it for: each edit anchors on the previous newest entry and lands one slot
  too deep.

* **`tests/build-panel-test.mjs` section H** — 44 checks, five mutations verified,
  including that the cache expires, that `{ force: true }` always reaches the
  network, that concurrent callers share one round of fetches, and that neither
  page controller rebuilds a staleness layer of its own.
  **47 harnesses pass. 0 audit problems.**

* ⚠️ **ROADMAP §10.H — the measurement Jake asked for first — is STILL not built**
  and is next. This jumped the queue because it was costing him the ability to
  tell whether a deploy had landed at all.


## Round 29 — Odell (2026-08-23) — ROADMAP ITEM 10, THE LESSON-FARMING GATE

Jake: *"Students are just redoing the first three lessons indefinitely because
they're easy... it's one of the dumbest things I have to police manually now."*

* ⭐⭐ **`lesson-gate.js` 1.0.0 — THE WHOLE RULE, AND IT IS PURE.** No Firestore,
  no DOM, no clock; every number is passed in. ⚠️ **That is why 56 checks cover
  the entire design without driving a browser** — the same discipline
  `daylog.js` and `drill-filter.js` are built on, and the reason those two have
  real coverage while the DOM wiring around them still does not.

  ```
  reachBack = floor(activeDaysSinceLastAdvance / 7)
  a MASTERED lesson L is graded iff  L >= furthest - reachBack
                                and  it has not re-fired inside the window
  ```

* ⚠️⚠️ **MASTERY IS WHAT CLOSES A LESSON, AND ONLY MASTERY.** A lesson with fewer
  than three A🔥 — a B, an A, two fires, no record at all — is **graded and
  replayable forever, at any distance.** ⚠️ **DO NOT ADD A DISTANCE OR TIME
  CONDITION THAT REACHES AN UNMASTERED LESSON.** It would invert the feature and
  punish the struggling student, who is the one this app exists for. Section A of
  the harness is that sentence made executable; if it goes red, the feature has
  turned around.

* ⚠️⚠️ **PROGRESS RESETS THE WINDOW, WHICH IS WHY THIS BEATS A COOLDOWN.** Two
  students, same twenty active days, same lessons: the one who advanced two days
  ago gets practice, the one who has not advanced at all gets a graded lesson
  back. **Review reaches the student who has actually forgotten something and
  withholds itself from the one who is coasting, with neither of them assessed by
  anybody.** The shape of the rule does the work a judgement call would need.
  **Lesson 1 needs 26 weeks of standing still and cannot open inside a two-month
  course** — the number Jake asked for by name.

* ⚠️⚠️ **THE ROADMAP NAMED AN INCREMENT SITE THAT WOULD NEVER HAVE FIRED.** §10.E
  said to count active days *"at the existing day-rollover in the tick."* **That
  rollover is the midnight-straddle path** — `statsData.lastDate` is set to today
  at load, so it runs only for a tab left open across midnight, which in a middle
  school is never. The counter would have sat at 0 for the life of the feature.
  ⚠️ **And the failure would have looked like success:** `reachBack` 0 is
  indistinguishable from "everyone is advancing normally," so nobody would have
  reported it. **Third instance this month of a document naming a code site that
  does not do what the document thinks** (§0.-19.C, §0.-20.J). Now reads the
  stored date: one read, at most one write, per student per day.

* ⚠️ **A PRACTICE RUN WRITES NOTHING, ANYWHERE — AND THE THREE OMISSIONS ARE ONE
  DECISION.** No grade, no session record, no second of time. **Half of it would
  manufacture the exact `typing_logs`/`typing_sessions` divergence that ROADMAP
  item 4's implausibility flag exists to catch**, at scale, and the report would
  be right to flag it. Recorded in neither, the two stay in perfect agreement.
  ⚠️ It is also what makes the re-lock coherent: a practice run cannot earn the
  A🔥 that would re-lock a lesson, because it cannot earn anything.

* ⚠️ **THE ONE INCREMENT SITE IS UNTOUCHED.** An earlier draft of this item was
  rejected for putting a condition on it. It does not have to: **a practice run
  simply never arms `startGradedTimer()`.** No new gate, no new flag, nothing
  between the gate and the increments — item 0b's pause work reused differently.

* ⚠️ **THE BANNER IS THE FEATURE, NOT DECORATION.** Not dismissible, no fade, no
  close button, present for the whole run. **A child typing for ten minutes while
  the daily total does not move reads as a broken app**, and silent counting
  failures are this project's specialty. This is the one case where nothing
  happening is correct, so it is the one case that must say so out loud. The
  mastered card is styled **warm, not grey, and carries no padlock** — the lesson
  is fully playable and the student earned the state.

* ⚠️⚠️ **`undefined-calls-test.mjs` CAUGHT AN ORPHAN `async` TOKEN AT `game.js`
  MODULE TOP LEVEL.** Left behind repairing a bad insertion. ⚠️ **It parses** —
  `acorn --module` accepted the file, so the suite's syntax check passed it — and
  a bare `async` as an expression statement throws `ReferenceError` **before any
  code runs**, blanking Library for every student. **"It parses" and "every
  reference resolves" are different questions**, and this is the third time in a
  month the second one has earned its keep.

* ⚠️ **NOT DONE: ROADMAP §10.H, THE MEASUREMENT JAKE PUT FIRST** — *"before any
  of it: measure."* The attempts-per-lesson column is cheaper now than when it was
  written, since `fireCount` sits on the same record as `attempts`. This project
  has twice built on a number nobody checked.

* **`tests/lesson-gate-test.mjs` 1.0.0** — seven sections, 56 checks.
  **47 harnesses pass. 0 audit problems.**


## Round 28 — Daugherty (2026-08-22) — THE DIAGNOSTIC THAT COULD NOT BE READ

* ⚠️⚠️ **THE BUILD PANEL WAS UNREADABLE, AND THE CAUSE WAS NOT IN THE PANEL.**
  `adventure.css` carried `body footer { opacity: 0.55 }` — **the only unscoped
  rule in a file whose own comment claimed every rule was scoped to
  `.view-adventure`.** It applied in classic view too, and `opacity` composites
  the entire **subtree**, so `#footer-full` inherited the fade and the panel's
  own `rgba(255,255,255,.97)` was multiplied by `.55` after the fact. No amount
  of reading the panel's background would have explained it. The fade was written
  for the one-line version stamp this footer used to be, **before v3.5.4 hung a
  panel inside it** — a rule that was correct when written and became wrong when
  something else moved underneath it. `adventure.css` **1.0.3**; the false claim
  under `body::after` is corrected and now names the exception.

* ⚠️⚠️ **THE PANEL'S LOUDEST RED WARNING WAS FALSE, ON EVERY SESSION, SINCE THE
  CHECK SHIPPED.** `game.js` seeds `rendererVersionStr = '—'` for *never
  mounted*. The drift guard excluded `'failed'` and nothing else, so in classic
  view — **the default view** — `'—' !== '1.5.4'` was true and the panel printed
  *"adventure-renderer.js mounted v—, deployed file reads v1.5.4 — stale module
  cache"* in red. **A red alarm that is always on is not an alarm**, and this one
  was sitting next to the genuine staleness checks teaching you to discount them.
  Now gated on a semver shape, which no sentinel can satisfy — not `'—'`, not
  `'failed'`, and not the next one somebody adds without reading the comment.

* ⚠️ **THE ⚠️ NOTES ARE STAFF-ONLY, AND THE DEFAULT IS OFF.** Nothing gated them:
  every student who hovered the footer on either typing page, or pressed *build
  info* in the Library, was shown twelve files' worth of header-budget scolding
  in red over their book. `renderBuildList(results, { notes })` now defaults to
  **false**, so a caller who forgets the flag fails toward silence rather than
  toward a nine-year-old reading *"40 version entries (budget 6)"*.

* ⚠️⚠️ **BUT SUPPRESSED IS NEVER SILENT, AND THAT IS THE LOAD-BEARING HALF.**
  `renderHiddenNotesLine(n)` prints a grey *"12 build notes — sign in as staff to
  read them."* Jake troubleshoots **at a student's machine, signed in as nobody**
  — exactly the state where notes are suppressed — so a panel that looked *clean*
  when something was wrong would be a diagnostic that lies, in the same direction
  §0.-14.C is a whole write-up about. Hidden is fine. **Absent is not.**

* ✅ **THE HEADER BUDGET IS PROPORTIONAL NOW (ROADMAP item 9, closed).** On
  Jake's ruling — *"if the code itself expands, the line limit should, too."*
  ⚠️ **THE SEVENTEEN STANDING NOTES WERE TWO PROBLEMS WEARING ONE LABEL.** The
  **line** budget was simply wrong: a flat 60 applied to files from 51 to 8,000
  lines called `drill-filter.js` (191 header lines documenting 105 lines of
  filter policy, where the policy *is* the product) the same violation as a
  40-entry changelog. Now `max(220, ceil(bodyLines × 0.08))` — ⚠️ **measured
  against the BODY, because a header measured against the total funds its own
  growth.** The **entry** budget was right and was catching something real:
  `game.js` had 40 entries in one block, `learn.js` 46, both partly out of order.
  Raised 6 → 8 and **deliberately left flat** — "nobody reads to the bottom of a
  changelog" gets *worse* as a file grows.

* ⚠️ **45 HEADER ENTRIES MOVED, NOT DELETED**, to `CHANGELOG.md` §&nbsp;ARCHIVED
  FILE HEADERS — verbatim, from `game.js`, `learn.js`, `lessons-admin.js` and
  `versions.js`. ⚠️ The first attempt at this **also swallowed the "Load-bearing.
  Do not simplify these" blocks and the module descriptors**, because the trim
  scanned forward from the *last* entry rather than the first archived one. Redone
  against a pristine copy with entry lines and prose classified separately. **A
  header is not a changelog with prose in it; it is prose with a changelog in it.**

* ✅ **SECTION E IS ENFORCED RATHER THAN PRINTED.** `version-stamp-test.mjs`
  **1.1.0**. The old warning said *don't promote these without doing the work
  first*, on the grounds that seventeen violations would leave `npm test`
  permanently red — the exact mechanism that let Round 26's five lying stamps
  ship past two already-failing harnesses. **The count is zero, so the condition
  was met rather than overridden.** 170 checks.

* ⚠️⚠️ **`ADMIN_EMAILS` WENT FROM FOUR COPIES TO ONE.** It lived in `game.js`,
  `learn.js`, `admin.js` and `reports.html` (as `BOOTSTRAP_EMAILS`) — four
  hand-maintained copies of two email addresses. **Nothing had drifted. That is
  luck, not design**, and the symptom of forgetting one is a colleague who can
  reach Reports but not the admin panel with no error anywhere to explain it.
  Now one export in `firebase-config.js` **1.3.0**, which won on the grounds that
  **all five consumers already import `db`/`auth` from it** — zero new
  dependencies, and no new module to remember to register in `versions.js`.
  ⚠️ It is a **UI gate, not a security boundary**; `firestore.rules` and the
  `setStaffRole` claims are what actually enforce access.

* ⚠️ **A CHECK OF MINE PASSED FOR THE WRONG REASON AND MUTATION TESTING CAUGHT
  IT.** `build-panel-test.mjs` asserted `src.includes('renderHiddenNotesLine')`
  — **satisfied by the import line alone.** Deleting the call site and keeping
  the import passed. Same family as §0.-14.G and §0.-18: the harness confirmed a
  name *resolved* and never asked whether anything *called* it. Fixed to require
  the trailing `(`.

* ⚠️ **AND ONE MUTATION NEVER RAN WHILE REPORTING SUCCESS.** M5's `sed` died on a
  delimiter clash; the harness printed `32 passed`, **which reads identically to
  a genuine pass.** Re-run through Python, it fails correctly. **A mutation that
  never applied is not a mutation that failed to matter** — check that the file
  actually changed, not that the suite still went green.

* ⚠️⚠️ **THE PARTIAL-UPLOAD SET SHIPPED WITHOUT `versions.js` ON ITS FIRST
  BUILD.** Jake asked for a changed-files-only zip — *"I would hate for one
  corrupted, unedited file to burn the whole thing down"* — and the first attempt
  dropped a file the diff had correctly identified, because the copying loop
  discarded its manifest's last line (no trailing newline; `while read` returns
  false on an unterminated final line). `wc -l` said 18, `grep -c .` said 19.
  **`game.js` v3.43.0 importing `countBuildNotes` from `versions.js` v1.11.0
  throws at import time — both student pages blank**, from a file Jake never
  opened. ⚠️ **Caught by applying the set to a pristine copy and running the suite
  there**, where `build-panel-test.mjs` — written this round — went red. Reviewing
  the file list would have passed it, because the list was correct.
  **"Every file I edited passes" and "these files are sufficient" are different
  claims.** ROADMAP item 8b makes the applied-suite run standing practice.

* **`tests/build-panel-test.mjs` 1.0.0** — six sections, 32 checks, five
  mutations verified. **46 harnesses pass. Zero version stamps lying. Zero header
  budgets over.** ⚠️ Verified twice: in the working tree, and on a pristine
  checkout with only the 19 changed files applied.


## Round 27g — Chicago (2026-08-22) — THE ID MOVES INTO SETTINGS

* ✅ **The corner `ID xxxxxxxx` stamp is deleted.** The student ID now lives in
  **Settings on both pages** — Library's ⚙ menu (`game.js` **3.42.3**) and
  School's ⚙ panel (`learn.js` **2.30.0**) — with the same eight characters
  `reports.html` prints beside each student, and **click-to-copy carried over**
  for the full uid. `settings-panel.js` **1.2.0** gained an optional `copy` on
  info rows so School's version comes from the shared module rather than a second
  implementation.

* ⚠️ **JAKE CAUGHT A HALF-BUILT TWIN BEFORE I DID** — *"as long as you fold it
  into the game/library settings, as it's not there right now."* School's panel
  had the ID; Library's menu did not. Deleting the stamp alone would have left a
  child in Library with no way to read their own ID at all. **The seventh twin
  failure of the week, and the first that would have been mine.**
  ⚠️ The pattern is structural rather than careless: two page controllers that
  cannot import each other make every student-facing feature a twin **by
  construction**, so half-building one is the default unless something checks.

* ⚠️ **`renderIdStamp()` deleted from both writers in one commit.** It was the
  duplicated twin its own header warned about (*"CHANGE ONE, CHANGE BOTH... if it
  grows any further, extract it"*). It never grew; deletion is the other way to
  resolve a twin, and the cheaper one when the feature has somewhere better to
  live.

* ⚠️⚠️ **`HANDOFF.md` §2's deploy check named the stamp and has been rewritten.**
  It read *"if the ID stamp is missing, the new code is not running and nothing
  else you check means anything"* — a troubleshooting instruction, followed at
  8:05am with a class arriving, that became **false** the moment the element was
  deleted. The build footer is the deploy instrument now, and a better one since
  this round made the version stamps honest.
  **When you delete a visible element, grep the docs for it, not just the code.**

* **45 harnesses pass. Zero version stamps lying.**

## Round 27f — Chicago (2026-08-22) — THE BUTTON THAT DID NOTHING

* ⚠️⚠️ **"I'M DONE" WAS NEVER WIRED IN LIBRARY.** Reported live by Jake after
  typing Pinocchio: clicked it, nothing happened, nothing in the console.
  Round 26 shipped `handleImDone()` (correct and complete), the button markup,
  the `.done-btn` styling and the whole of `receipt.js` — and attached the
  handler **only in `learn.js`.** School worked the entire time.
  **Round 26 built both halves of a twin and connected one** — the sixth twin
  failure of the week and **the first to reach a child.** `game.js` → **3.42.2**.

* ⚠️⚠️ **43 HARNESSES PASSED AND NOT ONE COULD HAVE FAILED.**
  `undefined-calls-test.mjs` asks *"does every reference resolve?"* —
  `handleImDone` resolves perfectly; it is simply never referenced. **A
  defined-but-unreachable function is outside that question by construction.**

* ⭐ **`tests/dead-handler-test.mjs` 1.0.0, new — the mirror question.** Is
  everything *defined* also *used*? Three sections: every function a page
  controller defines is referenced; every `<button>` with an id is mentioned by
  its controller; and both pages attach `handleImDone` — named explicitly,
  because twins fail one half at a time. **Mutation-verified** by deleting the
  wiring line again. **45 harnesses.**

* ⚠️ **The new harness had two false-positive runs, and both fixes made it
  looser.** Stripping string literals hid every element id (an id lives *inside*
  a string), reporting all ten buttons as inert; stripping template literals
  deleted real calls from `${...}`. Two explicit source views now, each
  documented with the failure that produced it. **Stripping comments stays
  mandatory** — `handleImDone` appears in a game.js comment, and a naive grep
  would have counted that as a use and passed the very defect.

* **`learn.js` → 2.29.1 — `updateWeeklyHUD()` deleted.** Its comment claimed
  *"several call sites"*; there were **zero**. The last went when `hud.js` v1.3.0
  split the readout. ⚠️ A comment asserting callers is not evidence of callers.

* ✅ **Jake confirms School's ⚙ panel and settings look right** — §0.-16's CSS was
  written blind and landed.

## Round 27c — Chicago (2026-08-22) — ROADMAP 0b: THE SCHOOL SETTINGS PANEL

* ⭐ **`settings-panel.js` 1.1.0, new — the sixth shared module.** A ⚙ in
  School's top bar, same id and same slot as Library's, opening a dialog with the
  reading font, the child's class, their goals and their student ID.
  ⚠️ **DOM-only and state-free**, the same contract as `celebrate.js` and
  `receipt.js`: it never reads Firestore, never flushes, never touches a counter.
  Every value it shows is already in memory, so **opening settings costs zero
  document reads.** `drill-filter-test` F7b asserts the contract by name.

* ✅ **THE CLASS HAS A HOME AGAIN, AND THIS WAS A DEBT.** `updateClassDisplay()`
  had been writing to `#user-class-name` — an element `learn.js` v2.24.0 deleted
  from `learn.html` **in the same version** that removed it from the bar. Every
  call landed in a null check and the class name went nowhere at all. Same shape
  as §0.-13.C's orphaned `loadIndexStats()` paint, two instances in four days.

* ⚠️ **RULE 9 — THE FONT MODEL MOVED, IT WAS NOT COPIED.** `DRILL_FONTS`,
  `applyDrillFont()`, `readDrillFont()` and `buildFontPicker()` are **deleted**
  from `learn.js` in the same deploy that adds them to `settings-panel.js`.
  F9b asserts no local copy grew back.

* ⚠️⚠️ **JAKE NARROWED "DON'T TOUCH THE TIMING MECHANISM"** (2026-08-22): it means
  *don't break accurate tracking*, not *never stop the clock*. This shipped for a
  few hours with the gear hidden during a drill on the strict reading; **the ⚙ is
  now available in both views and the graded clock pauses**, exactly like
  Library's menu. `learn.js` **2.27.1 → 2.29.0**.
  ⚠️ Note how little the pause buys, which is why it is safe: the gate is
  `drillPos > 0 && !isDrillIdle()` with a 3-second threshold, so **School's clock
  already stopped itself three seconds into any pause.**

* ⚠️⚠️ **THE RISK IS THE RESUME, NOT THE PAUSE**, and it is defended structurally
  rather than by care: one `close()` reached by ✕, Esc and backdrop alike; the
  resume in a `finally` so a teardown throw cannot eat it; handed through
  `onClose` rather than any one dismiss handler; guarded on `drillRunning`.
  A pause that never resumes means a child types on while **nothing counts** —
  silent, no error. F7c1–c5, F7d, F7e. **Mutation-verified both ways.**

* **The Tab hazard, solved the strong way.** The dialog is created on open and
  **removed** on close, not hidden — between opens there is no `<select>` in the
  document at all, which is stronger than the map picker it replaced. Focus
  returns to whatever held it. H2 / H8b / H8c.

* **`style.css` 3.7.3 → 3.8.0** (`.settings-overlay` and friends; the font picker
  restyled from a map pill into a dialog row, 0.8rem floor unchanged and still
  asserted). **`versions.js` → 1.11.0**, **`audit-versions.mjs` → 1.3.0**,
  **`undefined-calls-test.mjs`** widened from 16 files to 20 — it had never known
  about `drill-filter.js`, `celebrate.js` or `receipt.js`.

* **`drill-filter-test.mjs` 1.3.0 → 1.5.0.** Part H now **imports the real
  module** and drives it, instead of slicing the font block out of `learn.js` as
  text and eval'ing it through `new Function`. **92 checks. 44 harnesses pass.**

* ⭐ **ROADMAP item 10 is new** — students farming the first three lessons.
  ⚠️ Step one is a **measurement, not a build**: `attempts` is already stored per
  lesson per student, so the claim can be sized before it is designed for.

* ⚠️ **NOT DONE:** the corner ID stamp still stands (Jake asked for a move; it was
  added to the panel and the corner left pending his look — see ROADMAP 0b).

## Round 27b — Chicago (2026-08-22) — hud 2.0.0, and ROADMAP 9b closed

**Two rulings from Jake, both taken. No behaviour changed.**

* ⚠️⚠️ **`hud.js` 1.4.1 → 2.0.0 — MAJOR, ON EXPLICIT SIGN-OFF** (*"Give hud 2.0.
  It's earned it"*). No code changed; the number catches up with the breaking
  return-shape change that shipped as a minor in v1.3.0 (`{ left, long }` →
  `{ lead, sprint }`). **Why it is not bookkeeping:** a minor bump is a promise
  that the caller still works, and every v1.2.0 caller reads `.left` and gets
  `undefined` — which does not throw. It renders the word "undefined" into a
  child's top bar, or crashes a line later on `.includes()`. The public surface
  is now written into the file header so callers can be checked against it.
  ⚠️ **`tests/hud-test.mjs`'s pin moved to 2.0.0 in the same commit.**

* ✅ **ROADMAP 9b closed.** `drill-filter.js`, `celebrate.js` and `receipt.js`
  were extracted in Rounds 25–26 and never wired into the version machinery, so
  the build footer could not report them — a stale cached copy was invisible
  from the chair. `celebrate.js` **1.0.0 → 1.1.0** and `receipt.js` **1.0.0 →
  1.1.0** gained the runtime constants they shipped without; all three added to
  `versions.js` **1.9.0 → 1.10.0**, `tools/audit-versions.mjs` **1.1.1 →
  1.2.0**, and the harness mirror, in one commit.

* ⚠️ **THE COST QUESTION, RECORDED BECAUSE THE ANSWER GENERALISES.** It was never
  Firestore — `versions.js` fetches *static files* from the web host, and
  nothing there is billed per operation. The ~38 KB added sits against the
  684 KB `game.js` and `learn.js` already pull, on a hover, cached per tab.
  **localStorage could not have carried it:** the footer's job is to report what
  is *on the server*, and a cache of what the browser already loaded is the very
  thing being checked. And reporting the already-imported constants — genuinely
  free — would have been a **second mechanism answering a different question**,
  i.e. a fifth hand-maintained twin in the week that taught us what those cost.

* ⚠️ **THE RATCHET.** `version-stamp-test.mjs` D2 now reads the `import`
  statements out of `game.js` and `learn.js` and **fails if a module they import
  is missing from SOURCES.** Mutation-verified. The next extraction cannot
  repeat this. **44 harnesses, all passing.**

## Round 27 — Chicago (2026-08-22, cutover morning) — VERSION STAMPS

**⚠️⚠️ FIVE FILES WERE LYING ABOUT THEIR OWN VERSION, AND THE SUITE WAS RED IN
THE REPO AS DELIVERED** (two harnesses of 43). **No student-facing behaviour
changed this round** — not one line of arithmetic, not one write path.

* **The five stamps.** In every case the runtime stamp was stale and the header
  comment was the honest half; **the code was new**:

  | file | was | now |
  |---|---|---|
  | `game.js` | constant `3.38.0`, header 3.42.0 | **3.42.1** |
  | `learn.js` | constant `2.23.1`, header 2.27.0 | **2.27.1** |
  | `hud.js` | constant `1.2.0`, header 1.4.0 | **1.4.1** |
  | `style.css` | `body::before` v3.6.1, header v3.7.2 | **3.7.3** |
  | `adventure.css` | `body::after` v1.0.0, header v1.0.1 | **1.0.2** |

* ⚠️⚠️ **WHY IT WAS URGENT: IT WAS AIMED AT MONDAY'S CUTOVER VERIFICATION.**
  `ROADMAP.md` instructed Jake to *check the footer version first —
  `game.js` v3.38.1 / `learn.js` v2.23.2*. A **correctly deployed** build was
  going to answer 3.38.0 / 2.23.1, i.e. below the stale-day data-corruption fix.
  The one instrument that separates "the fix never reached the browser" from
  "the fix is there and something else is wrong" was reporting the first when
  the second was true — and the documented response to that reading is to go and
  fire the update gate at ninety Chromebooks. **The checklist is corrected.**

* ⚠️ **THE `hud.js` PIN COULD NOT FIRE, AND THAT IS THE PART WORTH READING.**
  `hud-test.mjs` asserts `HUD_VERSION === <n>` so that bumping the module forces
  the harness to move. It stayed green through v1.3.0 and v1.4.0 — because the
  constant was never bumped either — so a **breaking** return-shape change
  (`{ left, long }` → `{ lead, sprint }`) went in underneath it and the harness
  crashed on the old API. **A pin checks a hand-maintained number and inherits
  that number's honesty. It cannot catch "you forgot to bump the module."**

* **`tests/version-stamp-test.mjs` 1.0.0, new.** 99 checks: constant vs header
  for every file in `SOURCES`, both CSS stamps, all three module pins, and
  agreement between the three mirrored copies of the source list.
  ⚠️ **THE CHECK ALREADY EXISTED — `npm run audit:versions` had been reporting
  four of these for a whole round.** It is a separate command, outside
  `npm test`. **A guard that is not in the suite is a guard nobody runs.**
  ⚠️ It fails on lying stamps ONLY; the 17 header-length/coverage findings print
  as **notes** and exit 0, because seventeen permanent reds is the exact
  mechanism that let this ship past two already-failing harnesses.

* **`tests/hud-test.mjs` 1.1.1 → 1.2.0.** Part B rewritten against the real
  `{ lead, sprint }` API; pin moved to 1.4.1. Mutation-verified: resurrecting
  the `long`/`left` fields fails 2 checks, and making `lead` sprint-above-daily
  — the graded number moving between surfaces — fails 5.

* **`tests/run-all-tests.mjs`:** registered the new harness; corrected
  `drill-filter-test.mjs`'s description, which still called Part F1 *PENDING*
  long after it went green. **44 harnesses, all passing.**

* **`hud.js`** also had its doc-block corrected — it still documented the
  deleted v1.2.0 return shape, three versions on.

* ⚠️ **NOT DONE, ON PURPOSE:** ROADMAP item 0b (the School settings panel). A red
  suite and a broken instrument outrank a new feature. And `hud.js`'s
  **major-bump question remains open and is Jake's** — v1.3.0's own header flags
  that a breaking change to a shared module's public function is arguably v2.0.0.

## Round 26g — Elliott-Fisher (2026-08-21, evening) — ROADMAP 0d

**"I'M DONE" SHIPPED.** A student-facing exit in all three modes.

* **`receipt.js` 1.0.0, new.** The stamped library date-due card — the week's
  days, then today's total stamped RETURNED. Shared by both writers from the
  start, because four hand-maintained twins failed on this same day.
  ⚠️ **DOM-only and state-free**, same contract as `celebrate.js`: it is handed a
  week that has already been read and it draws it. It never reads Firestore,
  never flushes, never decides. Formatting comes from `hud.js`'s `fmt()` — the
  fifth surface onto it, so a receipt reading "12m 30s" beside a HUD reading
  "12:30" cannot happen.
* **`game.js` 3.41.0 → 3.42.0**, **`learn.js` 2.26.0 → 2.27.0.**
  `handleImDone()`: file the open sprint/run, take a `final` flush, read the
  week, draw the card. **Both halves already existed and are already called on
  every other exit path — this is a third caller, not new machinery.**
  ⚠️ It manufactures the deliberate exit §3.1 says does not exist. It does NOT
  fix the unflushed-tail gap; it gives every child a way not to be in it. And it
  closes the open sprint, so the drill-down matches the day total instead of
  dropping the tail under the five-second floor.
* ⚠️ **THE RULES, AND THEY ARE THE DESIGN:** never labelled "Save"; no confirm,
  no nag, no warning for skipping it; never the only way out (← Library and
  (Logout) are untouched); nothing anywhere gates on it. **A child who never
  presses it loses nothing.** The failure mode is not a crash — it is the button
  slowly becoming load-bearing, and `tests/done-button-test.mjs` asserts the
  wording and the shape for exactly that reason.
* **`tabindex="-1"`, mouse only.** ROADMAP item 8's ruling: a focusable control
  reachable by Tab from a typing view eats a keystroke the child should have been
  credited for. Item 8 solved that by moving the font picker out of the drill;
  this button has the opposite requirement — they are IN the drill when the bell
  rings — so it is unreachable by Tab instead.
* **Inside `#user-info`**, so guests never see it: no week to read, nothing to
  flush.
* **Re-entrancy guarded.** Twelve-year-olds double-click, and two overlapping
  runs would file the open sprint twice — §6 item 8's duplicate rollup,
  manufactured on purpose. Released in a `finally` so a throw cannot wedge the
  button shut.
* **A failed read still shows the card, marked short.** The flush already
  happened; showing nothing would read as "it didn't work", which is the one
  message this button must never send.
* **`style.css` 3.7.1 → 3.7.2.** `.done-btn` is outlined and quiet on purpose.
  ⚠️ If a later round wants to make it a solid accent button for
  discoverability, read `receipt.js`'s header first.
* **`tests/done-button-test.mjs` 1.0.0, new.** 55 assertions; mutation-verified
  by relabelling it "Save" (fails B1/B2) and reversing close-then-flush (fails
  A4). Part F re-runs the div-balance check that would have caught 26e's stray
  tag.
* **`tests/run-all-tests.mjs` → 1.12.0.** 43 harnesses.

⚠️ **NOT SEEN RENDERING.** Same as everything else this evening.

## Round 26f — Elliott-Fisher (2026-08-21, evening)

⚠️ **"DOUBLE IT" MEANT THE FIREWORKS, NOT THE ODDS.** 26e read Jake's *"I'm not
sure if they just didn't see it (so double it)"* as a probability argument and
built a recovery latch. He meant make the display twice as big. Both were worth
doing; this is the one he asked for.

* **`celebrate.js` 1.0.0, new.** `launchConfetti()`, `launchFireworks()`,
  `showGoalToast()` and the canvas, in one place.
  ⚠️ **THE FOURTH HAND-MAINTAINED TWIN FOUND IN A SINGLE DAY** — after
  `mergeGuestStats()`, `applyGoalCelebrationState()` (open-coded twice inside
  `learn.js` alone), and the ⚙ / ↺ furniture. `learn.js`'s header called its copy
  "copied from game.js" and had for months.
  ⚠️ **AND THEY HAD ALREADY DRIFTED, WITHOUT ANYONE CHOOSING TO:** School burst a
  fixed 80 particles where Library burst 60–100; School's particles never shrank
  as they faded (`p.size` against `p.size * p.life`); School's toast had no
  entrance animation. Nobody decided any of that. School and Library now show the
  same celebration.
* **The weekly fireworks are doubled.** `SHELL_COUNT` 5 → **10**, `SHELL_STAGGER`
  400ms → 300ms, `FIREWORK_FRAMES` 400 → **800**. Wider launch spread, higher
  bursts. ⚠️ **The DAILY confetti is deliberately unchanged** — it recurs every
  morning and should stay the smaller of the two; the weekly is crossed once per
  week per child and is the most-earned moment in the app.
* ⚠️ **A latent bug the doubling would have exposed, now commented in place.** The
  teardown test is `shells.length >= SHELL_COUNT && shells.every(...)` — the
  length term is NOT redundant, because shells arrive on staggered timeouts and
  `every()` is vacuously true on an empty array. Doubling the count lengthens
  that window; without the guard the display would tear itself down before the
  second shell launched.
* **`game.js` 3.40.0 → 3.41.0**, **`learn.js` 2.25.0 → 2.26.0.** Local copies
  deleted, shared module imported. These files decide WHETHER to celebrate;
  `celebrate.js` decides HOW, and knows nothing about goals, totals or students.
* **`tests/celebration-test.mjs` 1.0.0 → 1.1.0.** 41 assertions. New checks:
  neither writer defines a local `launchFireworks`/`launchConfetti`, the doubling
  constants hold, the weekly outlasts the daily, the canvas keeps
  `pointer-events:none` (a full-screen layer that swallowed keystrokes would
  interrupt typing), and the staggered-teardown guard survives.
  Mutation-verified: reverting the constants to 5/400 fails E11 and E12.

## Round 26e — Elliott-Fisher (2026-08-21, evening)

* ⚠️ **`learn.html` 1.1.0 → 1.2.0 — A STRAY `</div>`, AND IT WAS MINE.** Round
  26b's markup replacement sliced one closing tag short of the original block
  while the replacement text carried both, leaving `#hud` with six closers to
  five openers. **That is the missing top margin Jake saw in Safari and
  intermittently in Chrome** — an unbalanced close tag is a parse-error recovery
  path, and recovery is exactly where engines differ. `game.html` was checked and
  is balanced. ⚠️ **A div-balance check on both HUD blocks is now the first thing
  to run after any markup edit** — it took one command and would have caught this
  before it shipped.
* **`index.html` 3.10.0 → 3.11.0.** Daily removed from the landing bar on Jake's
  ruling — *"it just looks out of place; weekly is what matters most there."*
  The week stays under the name. `hud.lead` is still computed and deliberately
  not painted, so the day it comes back the change is an element to paint into
  rather than a second formatter invented beside the first.
* ⚠️ **`hud.js` 1.3.0 → 1.4.0, `game.js` 3.39.1 → 3.40.0, `learn.js` 2.24.0 →
  2.25.0 — "NOT EVERYONE GOT FIREWORKS."** Both writers fired correctly; the
  **suppression** was wrong. It asked *"is the total already past the goal"* —
  true for the entire remainder of the week — instead of *"have we actually
  SHOWN this to the child."* So any crossing that failed to fire at the moment
  it happened was gone permanently, and the plainest way to fail at that moment
  is `goals.weeklySeconds` still being 0 because the class read has not returned
  and the child started typing straight away.
  ⚠️ **A WEEKLY GOAL IS CROSSED EXACTLY ONCE PER WEEK, so one missed moment is
  the whole week.** The daily goal carried the identical defect invisibly because
  it re-arms every morning.
  New `celebrationDone()` / `celebrationMark()` latch what was actually shown,
  keyed to the period. **A child who crosses in School and misses it now gets it
  in Library, once.** ⚠️ localStorage on purpose: per-browser, so a second
  Chromebook may show it twice — the correct direction to fail, and Jake's own
  ruling was "if they just didn't see it, double it."
  ⚠️ `learn.js`'s two open-coded suppression pairs are now one named
  `applyGoalCelebrationState()`, so its call sites cannot drift the way the
  duplicated pairs could.
* **`tests/celebration-test.mjs` 1.0.0, new.** 28 assertions; mutation-verified
  by restoring the old suppression, which fails Part E. Part B is the recovery
  case and is the whole point of the change.
* **`tests/hud-lead-test.mjs`** updated for the landing page's ruling.
  **`tests/run-all-tests.mjs` → 1.11.0.** 42 harnesses.

## Round 26d — Elliott-Fisher (2026-08-21, evening)

* **`game.js` 3.39.0 → 3.39.1**, **`style.css` 3.7.0 → 3.7.1.** ⚠️ **THE ⚙ GEAR
  WAS NEVER IN THE BAR AND HAD NOT BEEN FOR A LONG TIME.** It was appended to
  `<body>` with `position:absolute; top:20px; right:20px` — which is 20px down
  the PAGE, i.e. dangling just below a 60px `#hud`, in the reading area, aligned
  to nothing. It shows that way in every render Jake has sent, including the ones
  from before this round. Nobody caught it because the one-row bar had no obvious
  right-hand home for it; the two-row bar does. Now a child of
  `.hud-section.right`, laid out in the flex row like every other control.
  **Not a regression from 26b — an old defect the redesign made visible.**

## Round 26c — Elliott-Fisher (2026-08-21, evening)

**THE LANDING PAGE JOINS THE BAR** (ROADMAP item 0c.1). Jake accepted the extra
read as worth it — and ⚠️ **THERE WAS NO EXTRA READ TO ACCEPT.**

* **`index.html` 3.9.0 → 3.10.0.** ⚠️ **`loadIndexStats()` WAS ALREADY DOING THE
  SEVEN-DOCUMENT READ AND THROWING THE ANSWER AWAY.** It painted
  `#index-stats-bar`, an element removed from the markup at some point with the
  function left orphaned, so every landing visit paid for `readWeek()` and then
  hit `if (!bar) return;`. The header readout is that read finally reaching a
  screen. **The cost was already being paid; only the benefit was missing.**
* **The landing page now uses `hud.js`.** Its open-coded `fmt()` was a FOURTH
  copy of the same formatting, on the one surface nobody checks against a
  report. Daily leads on the left; the week sits under the name.
* **Goals resolve cache-first**, reading `ttb_goalsCache_v1` — game.js's own key,
  same 24-hour TTL, same uid check — so the usual case costs **zero** additional
  reads and a miss costs two. ⚠️ **A GOAL THAT WILL NOT RESOLVE STAYS ZERO** and
  hud.js renders the bare figure with no denominator and no tick. Never guess a
  goal: a wrong denominator invents a ✓ the child did not earn.
* ⚠️ **Both readouts hide on sign-out.** On a shared Chromebook the next child
  must not find the last one's minutes sitting in the header.
* **Styles are scoped as `.idx-*`, not `.hud-*`.** This page has never linked
  `style.css`; linking it now to save six declarations would restyle the whole
  library. Deliberately a different prefix so nobody greps `.hud-stack`, finds
  these, and concludes one rule governs both bars.
* **`tests/hud-lead-test.mjs` 1.0.0 → 1.1.0.** 97 assertions. New Part D checks
  cover the fourth surface: it imports `hudStrings`, its `fmt()` copy is gone,
  Daily is the lead row, the week is under the name, and the readout clears on
  sign-out.

⚠️ **STILL NOT SHIPPED: the trophy on the landing page.** `index.html` has no
leaderboard and no entry point to one — `openLeaderboard()` lives in `game.js`.
That is a real feature, not a button, and it stays in item 0.

## Round 26b — Elliott-Fisher (2026-08-21, evening)

**THE TWO-ROW TOP BAR.** ROADMAP item 0's display half, built the same evening it
was specced. ⚠️ **The "not before Monday" hold in item 0 was lifted by Jake** on
two grounds, both good: nobody is typing between now and midnight and grades are
already in, so tonight carries no data risk — and the current bar is **already
unreadable for Monday's job**, truncating to `Daily 41:37 / 10:00…` with the goal
cut off. Fixing the instrument improves the verification rather than confounding
it. `hudStrings()` is a pure function over `secondsToday`/`secondsWeek` and never
touches the per-source fields, so it is orthogonal to the cutover.

⚠️ **THE "I'M DONE" STAMP IS *NOT* IN THIS SHIP.** It is a write path and it still
has an unanswered design question (item 0c.3). It stays in the roadmap.

* **`hud.js` 1.2.0 → 1.3.0.** ⚠️ **BREAKING RETURN SHAPE:** `{ left, long }` →
  `{ lead, sprint }`. `lead` is **always** the Daily figure; the sprint is its own
  field for the centre cluster. The `long` flag — v1.2.0's shrink-the-font
  band-aid for the 40-character glued string — is **deleted, not tuned**, because
  the string it compensated for no longer exists.
  ⚠️ **JAKE: A BREAKING CHANGE TO A SHARED MODULE IS ARGUABLY MAJOR (2.0.0).**
  Shipped as a minor since both callers moved in the same commit and nothing else
  imports it, but that call is yours.
* **`game.js` 3.38.1 → 3.39.0**, **`learn.js` 2.23.2 → 2.24.0**,
  **`game.html`**, **`learn.html`**, **`style.css` 3.6.1 → 3.7.0.** Left slot is
  Daily over context; centre is the sprint over WPM/accuracy/streak; right is the
  name over the week. ⚠️ **`#hud` IS STILL `height: 60px`** — the stack lives
  inside the fixed box (15px + 11px at line-height 1.25 ≈ 33px of 60px) and does
  not grow it. v3.5.3's `min-height` warning stands untouched.
  Overtime now colours the **sprint** instead of tinting the Daily figure orange
  for a sprint event. WPM and accuracy stay near their old 1.1em rather than
  dropping to sub-row size — the centre section's own comment about classroom
  readability is right.
* ⚠️ **`learn.js`: the ↺ Restart button is re-anchored to `.hud-section.left`.**
  It inserted itself after `#hud-lesson-label`, which is now inside the 11px sub
  row — the old anchor would have rendered Restart at sub-row size wedged under
  the Daily figure. Found by checking, not by looking at it.
* **`#user-class-name` is gone from the bar** on Jake's ruling ("forget about the
  class, it can live in settings"). `learn.js`'s write to it was already guarded,
  so nothing breaks.
* **`tests/hud-lead-test.mjs` 1.0.0, new.** 91 assertions. Part A proves `lead`
  is the Daily figure across every sprint/goal combination; Part D greps both
  painters and both markups, including **that `#hud-time` appears before
  `#hud-context`** — because in markup, order is what puts Daily on top.
* **`tests/run-all-tests.mjs` 1.9.0 → 1.10.0.** 41 harnesses.

## Round 26 — Elliott-Fisher (2026-08-21, afternoon)

⚠️⚠️ **A LIVE DATA-CORRUPTION FIX IN THE GRADED DOCUMENT, FOUND IN PRODUCTION.**
Two students out of two classes showed a 2026-08-21 daily total equal to their
real work **plus the whole of 2026-08-20** — exact to the second and the
character for one of them. `HANDOFF.md` §0.-12 is the full write-up.

⚠️ **THIS IS A STUDENT WRITE-PATH ROUND AND IT TOUCHES `learn.js`.** The standing
hold exists because 8th grade depends on that file. It was overridden on the
arithmetic: `learn.js` carries the identical defect on the identical path, the
cutover verification runs Monday, and leaving one writer corrupt while fixing
the other is the divergence Round 9 §4 warns about. ⚠️ **No timing mechanism was
touched** — the tick, the 3s idle threshold and the drill path are byte-for-byte
unchanged in both files.

* **`game.js` 3.38.0 → 3.38.1** and **`learn.js` 2.23.1 → 2.23.2.**
  `mergeGuestStats()` period-guarded the **server** side of `live - base` and
  never the **live** side — and on the only path that calls it, the server guard
  is a **tautology**, because `retroactiveSaveGuestSession()` /
  `retroactiveSaveAnonSession()` synthesise `lastDate: dateStr`. `learn.js`'s
  caller states the tautology as a guarantee: *"Both period guards match by
  construction."* A tab left open overnight re-authed with yesterday's day
  counters in `live`, so `mine` was yesterday's entire day and it landed on
  today's `typing_logs` document before a key was pressed. The function's last
  line, `statsData.lastDate = dateStr`, then restamped the stale counters as
  today's, so the tick's midnight rollover never fired.
  New `liveDay` / `liveWeek` gate **the contribution and the floor** — zeroing
  `mine` alone is a half-fix, because `max(live, …)` re-floats the stale value on
  its own. `liveWeek` is conditioned on `liveDay`: yesterday's week contribution
  was already flushed and is already inside the server's week sum.
* **`tests/live-period-test.mjs` 1.0.0, new.** 42 failing against the old build,
  63 passing against the new. Part A drives the two students' real figures in
  both files; **Part B passes on both builds on purpose**, re-driving the real
  2026-08-20 guest-minute numbers so that a fix which un-fixed Round 23 goes red.
  No student identifiers in the file.
* **`tests/run-all-tests.mjs` 1.8.0 → 1.9.0.** Harness registered. 40 harnesses.

## Round 25 — Hall (2026-08-21)

⚠️ **NOT a student write-path round.** Nothing in `game.js`, `learn.js`,
`daylog.js`, `stats-wal.js` or `session-log.js` is touched. One staff-facing
READ path and one harness.

⚠️ **SHIPPED ON CUTOVER EVE ON PURPOSE.** The gate this corrects becomes
load-bearing on 2026-08-22, and Monday's verification list includes the very
panel it feeds. Fixing it after the observation would have meant not knowing
whether a bad number was this defect or a stale deploy.

* **`lessons-admin.js` 1.13.0 → 1.13.1.** The Students roster panel dated each
  `typing_logs` document by `data.date` — the field the writer stamped — where
  `reports.html` warns in capitals at its own point read to key off the document
  id instead. New `_logDateFromId()` parses `{uid}_{date}` **anchored at the end
  of the string**, because a Firebase uid may legally contain an underscore and
  `split('_')[1]` would quietly truncate the date to nothing. Falls back to
  `data.date` when the id will not parse, which is the old behaviour exactly.
  The totals expression itself is UNCHANGED, so `daylog-cutover-test.mjs` Part G
  still lifts it byte-for-byte.
* **`lessons-admin.js` header repaired (same version).** `v1.13.0`'s entry had
  been pasted into the middle of `v1.11.0`'s sentence, truncating it at
  "reports.html". Entries descend again and `audit:versions` no longer reports
  this file out of order. Comments only.
* **`package.json` — the duplicate `//scripts` key is merged.** JSON takes the
  last of a repeated key, so the array explaining `npm test` and `--with-epubs`
  was discarded by every parser that read the file. New `//type` key records why
  `"type": "module"` must NOT be added to silence the Node warning: it would
  break the CommonJS Cloud Function that `main` points at.
* **`learn.js` 2.23.0 → 2.23.1 / `style.css` 3.6.0 → 3.6.1.** ⚠️ The reading-font
  control shipped INVISIBLE — correct code, right element, styled at 0.75rem in
  `#777` with no affordance, and Jake asked whether the feature existed. Now an
  "Aa" glyph rendered in the chosen face inside a bordered pill. ⚠️ The real
  defect was that 57 assertions covered the filter and none asked whether the
  other half was on screen; **Part H** renders `learn.html` in jsdom and enforces
  a visibility floor. Also fixes F11, which asserted a COUNT as a proxy for an
  invariant and went red on a correct change.
* **`learn.js` 2.22.0 → 2.23.0.** ⚠️ Two student-facing additions under Jake's
  condition that neither touch the timing mechanism — asserted, not promised, by
  `drill-filter-test.mjs` F7, which brace-matches the five new/changed functions
  and checks none mentions a counter, timer or flush. (1) The drill filter, wired
  into `generateRandom()` and the pattern generator's random phase 3; phases 1
  and 2 are deterministic and untouched. (2) The reading-font picker, five faces,
  `localStorage`, built into the map header by an idempotent call at the top of
  `renderMap()`.
* **`style.css` 3.5.6 → 3.6.0.** `#drill-text` reads `var(--drill-font)`.
  ⚠️ `.ttb-drill-proportional` swaps `.dt-fixed`/`.dt-dirty`'s `font-weight: bold`
  for an underline: bold changes advance width in a proportional face, so the
  "state classes never change dimensions" promise above `.dt-char` held only by
  luck of the font. Also fixes `body::before`, which still read `"v3.5.5"` after
  the v3.5.6 edit — the build footer had been under-reporting this file, and
  nothing checked the stamp against the header. F12 does now.
* **`drill-filter.js` NEW, at v1.3.0 after three same-morning revisions.**
  v1.0.0 matched SUBSTRINGS (wrong — would have stripped `lass` and `mass`);
  v1.1.0 matched WHOLE GROUPS on Jake's first ruling; **v1.2.0 matches LEADING**
  on his amendment — *"ass can't lead the word in the four letter clump. Fass is
  fine, but asse would probably get it."* ⚠️ That amendment REVERSED one of his
  own earlier examples, and v1.1.0's whole-group rule had a dead spot: a
  three-letter entry could not fire at groupSize 4 at all, so the original report
  was not covered by the fix written for it. Leading covers it.
  Then **v1.3.0**: *"all of the other words should be on a NEVER USE list."*
  `ass` is the sole `LEADING` entry; everything else is `NEVER`, matched anywhere.
  ⚠️ `fuk`/`fuks` deleted — my invention, and 80% of the filter's whole cost on
  the home+index key set. Second entry to do that after `kkk`; neither was
  visible by reading. Part A now prints a per-entry cost table every run.
  ⚠️ **Leading matching also blocks `assignment`, `assume`, `assist`, `assess`
  and `asset`** — correct for nonsense groups, catastrophic for prose. The
  never-use-on-`game.js` warning is now load-bearing.
  ⚠️ `kkk` was in tier 2 for an hour; a failing test threw it out, because it is a
  substring rule and `k` is a home key, so it fired on ordinary same-finger
  repetition more often than the defect it was there to fix.
* **`school-audit.html` NEW at v1.0.0.** Read-only diagnostic: why classes do not
  appear under a school. No writes, no repair button, no student names or emails.
* **`tests/drill-filter-test.mjs` NEW.** 36 checks. Part A reproduces
  `generateRandom()` over 200,000 groups and MEASURES the rate rather than
  asserting it — and holds `drill-filter.js`'s header to that measurement, after
  the first draft of that header guessed "one in ninety" and was out by half.
  Part F1 is PENDING by design.
* **`tests/run-all-tests.mjs` 1.5.0 → 1.6.0.** Registers the new harness and adds
  `daylog.js`, `update-gate.js` and `drill-filter.js` to the syntax-check list.
  ⚠️ `update-gate.js` is imported by both student HTML pages and had **no**
  coverage; a syntax error in it would have taken down School and Library at
  import time with the suite reporting success. 13 → 16 modules.
* **`tests/daylog-cutover-test.mjs` 1.1.0 → 1.2.0.** Part H (NEW, **12 failing
  against v1.13.0**, verified by running it against the pre-fix file). H1/H2 are
  the regression guard — they assert the roster LOOP calls the helper, because a
  perfect helper that nothing calls is the failure mode here. H5 is the defect
  end to end, on a mixed day. ⚠️ H5c asserts the OLD behaviour's loss and is
  green under BOTH builds on purpose: it is the control that proves H5b is
  measuring something.

## Round 23 — Empire (2026-08-20)

⚠️ **STUDENT WRITE-PATH ROUND.** Upload `session-log.js` FIRST.

* **`session-log.js` 1.4.0 → 1.5.0.** The queue store is now one slot PER
  ACCOUNT. `_write()` had no ownership guard, so any second uid on one profile
  destroyed the first's unflushed records. The `v: 1` record migrates in place
  under the same storage key. New: `GUEST_QUEUE_UID`, `sessionLogTake()`,
  `MAX_QUEUE_OWNERS`. ⚠️ Older version entries trimmed from the header to hold
  the 6-entry budget; the behaviour they describe is in SEMANTICS, not history.
* **`game.js` 3.35.0 → 3.36.0.** THE GUEST MINUTE. This file had no guest merge
  on the auth path while `learn.js` did, so time typed before signing in was
  erased by `applyWeekToStats()`, which assigns. The merge existed twice, inline,
  in two modal paths — so which of three sign-in buttons a child pressed decided
  whether their minutes survived. `retroactiveSaveGuestSession()` is the one
  copy, called by all three, before `loadUserStats()`. A true guest's sprints are
  queued under `GUEST_QUEUE_UID` and adopted at sign-in instead of dropped.
* **`learn.js` 2.20.0 → 2.21.0.** `logRun()` filed a guest's runs under the
  throwaway anonymous uid — its guard tested `currentUser`, but a guest IS signed
  in anonymously. They go to the guest slot now and are adopted.
  `retroactiveSaveAnonSession()` adopts them. Logout reloads, so a signed-out
  page stops painting the departed student's daily and weekly totals.
* **`reports.html` 2.24.0 → 2.25.0.** Reconcile vs Sessions and rebuild-all
  DELETED (~830 lines) on Jake's confirmed boundary. Kept: Generate, CSV,
  drill-down and its ⧉ badge, the per-day editor and its SAVE box, and ⟳ on a
  single day. `runPool()` — used by Generate — no longer depends on the
  reconcile's constants. `recalcDailyLog()`'s dead `expect` option removed.
* **`tests/run-all-tests.mjs` 1.4.0 → 1.5.0.** `guest-merge-test.mjs` (NEW, 11
  failing against the old build) and `queue-owner-test.mjs` (NEW, 8 failing)
  registered. `reconcile-test.mjs` and `union-clock-test.mjs` deleted with the
  code they covered — the registration audit caught the half-done deletion.
  `real-sessions-fixture.mjs` exempted as data.
* **`tests/real-sessions-fixture.mjs` NEW.** The only real production session
  data in the repository, lifted out of `union-clock-test.mjs` before deleting
  it. No student-identifying data.
* **`HANDOFF.md` 14.30.0 → 15.0.0**, and **`docs/archive/HANDOFF-ARCHIVE.md`
  NEW.** 237 KB → 112 KB; Rounds 15–20 narratives archived read-only.
* **`ROADMAP.md` 2.2.0 → 3.0.0.**


<!-- CHANGELOG.md v1.3.0 — created 2026-08-02 by Blick.
     v1.3.0 — Round 6 (Noiseless), second pass: four documents recovered from outside
              the repo and committed — TTL-GUIDE.md v1.4.1 (verified accurate),
              HANDOFF-round3.md (Rounds 1-3, contains the definitive document map at
              its §10), SCALE-PLAN.md v1.3.0 (status corrections only, arithmetic
              untouched) and MULTITENANCY.md v1.1.0 (⚠️ superseded; committed only
              because a warning header makes it safe to read). Three documents remain
              missing; HANDOFF-round4.md never existed at all.
     v1.2.0 — Round 6 (Noiseless): four entry blocks were filed under ## `metadata-map-test.mjs`

Current: **v1.3.0**

#### v1.3.0

Round 8 (Yost). **Repaired a harness that had been red since `admin.js` v3.30.0.**

         It lifted `CLASSROOM_NOTICE` and died on it. v3.30.0 deliberately removed
         `runDedication()`, `CLASSROOM_NOTICE`, `DEDICATION_TEXT` and the classroom
         argument to `canonicalRightsFrom()` — the feature went away and the harness did
         not.

         ⚠️ **Not the old tests with the argument dropped.** The replacements assert the
         *current* contract, which is the inverse of the old one: the combined PD & CC0
         option still exists in `admin.html` and is chosen **by hand**, and nothing in the
         mapper may reach it on its own. Auto-relicensing a book is quiet when wrong.

         Added: a leftover third argument must do **nothing**, so the parameter can only
         come back deliberately; and `readInBookSignals()` is checked by exact key set
         rather than `sig.classroom === undefined`, since an undefined check passes just
         as happily when the function has been renamed out from under it.

         ⚠️ **A permanently red harness trains everyone to read "1 failing" as normal**,
         and the next real failure hides behind it. Suite is 17/17.

---

## `game.js`
              that describe index.html and style.css, and every section's entries
              were re-sorted newest-first. The ordering claim below was aspirational
              until now; game.js, admin.js and index.html were all out of order.
              Nothing was deleted — the move was line-accounted both ways.
     v1.1.0 — Round 4 (Oliver): the cost/grades/stability audit pass. -->

The full per-file history. **File headers carry only the last six entries** — see
the header budget rule in `README.md`. Anything older lives here and nowhere else.

Versions are newest-first within each file. A file's runtime constant is the
authority for what's actually running; this document is the story of how it got
there.

## Contents

- [`game.js`](#gamejs) — currently v3.14.0
- [`adventure-renderer.js`](#adventure-rendererjs) — currently v1.4.0
- [`admin.js`](#adminjs) — currently v3.24.2
- [`index.js`](#indexjs-cloud-functions) — currently v1.6.0
- [`learn.js`](#learnjs) — currently v2.2.4
- [`index.html`](#indexhtml) — currently v3.6.1
- [`style.css`](#stylecss) — currently v3.5.0

- [`lessons-admin.js`](#lessons-adminjs) — currently v1.7.1

Files not listed here have short headers that fit the budget on their own:
`staff-admin.js`, `keyboard.js`, `versions.js`, `firebase-config.js`,
`adventure.css`.

---

## `game.js`

Current: **v3.19.1**

#### v3.19.1

Round 9 (Corona). **After a book switch, the only guidance was rendered behind the modal
that was asking for the decision.**

         `book-select.onchange` wrote *"Switched to X. Pick a chapter and hit Go."* into
         `textStream` — the page **underneath the still-open Settings modal.** The message
         was correct and completely invisible until after the choice had been made.

         Reported by Jake, who hit **Close** instead of **Go**. Close is not wrong: its
         handler carries a `bookSwitchPending` fallback that loads the chapter and starts
         the new book. **Correct behaviour, dishonest label** — "Close" promises far less
         than that handler delivers, so the safety net read as the main path.

         Two changes, both cosmetic: the hint now renders in a `#book-switch-hint` slot
         directly under the book picker, inside the modal; and the footer button relabels
         itself to **"Start Reading"** while a switch is pending. The `textStream` line is
         kept — it is useful the instant the modal closes — with a comment explaining why
         it cannot be the only signal.

         No behavioural change. `resetModalFooter()` rebuilds the button on every
         `openMenuModal()`, so the label needs no manual reset.

#### v3.19.0

Round 9 (Corona). **The Settings dropdown was scanning the whole `books` collection,
uncached, on every open.**

         `openMenuModal()` did a bare `getDocs(collection(db, "books"))`. It was the last
         read in the student path that ignored the caching discipline the rest of the file
         adopted in v3.4.0, and the only one that got **worse over time** — the bookclean
         project adds titles continuously, so the cost of opening a menu grew with the
         library. At ~42 books it was roughly the size of the entire rest of the read
         budget; at 100 books it would have been double.

         Replaced with `loadBookList()`, using the pattern `index.html` already had for
         the library grid: `{id, title}` cached in `localStorage` for an hour, validated
         by a **COUNT aggregation — one billed read for the whole collection** instead of
         one per document. A count catches a book being added or removed, which is the
         case that matters; a rename is caught by the TTL.

         ⚠️ **Only `id` and `title` are cached.** The `chapters` array is by far the
         largest field on a book document and the dropdown renders neither. `index.html`
         learned this the expensive way — see its `BOOKS_CACHE_KEY` note.

         Adds `getCountFromServer` to the Firestore imports. Console escape hatch:
         `ttbClearBookList()`, matching `ttbClearLibraryCache()`.

         See SCALE-PLAN.md v1.4.0 § Problem 7.

#### v3.18.0

Round 8 (Yost). **Flip Back reachable from the pause / sprint-stats screen**, in
`showStatsModal()`'s `extraHTML` slot — between the cumulative stats and the footer
buttons, where Jake asked for it.

         ⚠️ **That screen is where a student actually notices they are lost.** They stop
         typing *because* the text stopped making sense. Requiring them to dismiss the
         stats, land back in the book and pause again to reach the tool was asking them to
         navigate out of the exact confusion the tool exists to fix. **An escape hatch
         belongs where people are when they need it, not only where the flow begins.**

         `modalActionCallback` is cleared before opening, so the sprint being abandoned
         does not resume underneath the picker. Suppressed in practice mode: that text is
         generated rather than the book, so there is nowhere in it to flip back to.

         Also reaches the chapter-complete screen, which shares `showStatsModal()`. That
         is deliberate — "I finished that but don't remember reading it" is the exact
         symptom v3.15.0's dead offsets produced.

#### v3.17.0

Round 8 (Yost). **Flip Back — Game Genie's chapter-and-sentence navigation, given to
students and bounded so it can only go backwards.**

         Jake: *"Why not give students the aspect of Game Genie that jumps to any chapter
         and any sentence in the chapter, but limit it to previous to where they are now?
         Would that be a terrible idea?"*

         ⚠️ **The ceiling is `furthest`, not the current position, and the difference is
         the whole feature.** Bounding by where a student is standing collapses the moment
         it is used: flip back to Ch. 2 and Ch. 3 becomes "ahead", so the tool that just
         moved them can no longer move them home. Bounding by `furthest` gives free
         movement across everything already earned and still no route past the frontier —
         more useful, exactly as permissive.

         ⚠️ **Cross-chapter jumps are two-step by necessity.** The sentence map is built
         from `fullText`, which only exists for the chapter that is loaded. Picking a
         chapter loads it and reopens the modal at the sentence step. Collapsing that into
         one screen means prefetching every chapter — 284 reads on Aesop's.

         Sentences are listed as **text, not numbers**. A student choosing where to resume
         is looking for a moment they remember, and "Sentence 84" is not a moment.

         `buildChapterOptions()` and `wireChapterFilter()` take an optional `ceilingNum`;
         the three existing callers are untouched. A ceiling that is not in the body list
         yields *no* ceiling rather than an empty picker — a student locked out of their
         own book is a worse failure than one offered a chapter too many. The target
         sentence is clamped a second time in `flipBackTo()` rather than trusting the
         `<select>`, because the filter box rebuilds that list on every keystroke.

         Kept alongside v3.16.0's one-click restart rather than replacing it: restarting
         the current chapter is the common case and stays one click.

         ⚠️ **Known and accepted:** sentence-level backjump makes looping a memorised
         sentence to inflate WPM easier. Not a new hole — restart-chapter and practice mode
         both already allow it — but tighter. Flagged to Jake before shipping; if the
         leaderboard ever looks wrong, start here.

#### v3.16.0

Round 8 (Yost). **"Start this chapter over" — a link in the start modal, shown whenever
the student is partway into a chapter.**

         Jake, after testing v3.15.1: *"Typed some of Little Princess, and it felt new —
         which was both good and bad, as I'm not sure I was that far forward when I was
         typing… Not sure if we can fine tune past that, other than letting kids skip back
         to the beginning of the chapter."*

         ⚠️ **Every navigation students had ran FORWARD.** Jump-to-furthest was the only
         one, and there was no chapter picker outside Game Genie (admin-only). A student
         sitting ahead of what they had actually read had no move available at all — which
         is exactly the state v3.15.0's dead offsets left people in, and it is also the
         residue those offsets left behind: a chapter falsely ticked complete advances the
         student legitimately, and no later fix can un-write that. **The remedy for damage
         already committed is a way back, not a better guard.**

         Deliberately NOT gated on a re-anchor having occurred. A kid who lost the thread
         for a page wants this as much as one the software misplaced, and an affordance
         that surfaces only after a rare fault is one nobody has learned to look for.

         Leaves `furthestChapter` / `furthestCharIndex` untouched, so the jump link above
         it reverses the action in one click. That is what makes it safe without a confirm
         dialog: nothing is destroyed, and confirming a harmless action mostly teaches
         children to click through warnings.

         ⚠️ Still no way back to a PREVIOUS chapter — see HANDOFF §3b. That needs the
         `completedChapters` semantics decided first (does re-reading un-tick a ✓?) and is
         Jake's call, not a mechanical extension of this.

#### v3.15.1

Round 8 (Yost), same session. **v3.15.0's fix reproduced the bug it was written to fix.**
Jake hit it on Aesop's Fables within minutes of deploying, on a 544-character chapter.

         ⚠️ **An offset at or past the end of a chapter is a DEAD STATE, not a position.**
         The renderer draws the tail of the text, the student reads it as "one sentence
         left", and their first keystroke hits the `currentCharIndex >= fullText.length`
         guard in the keydown handler and runs `finishChapter()`. The tell is in the
         completion modal: **0 WPM, 100% accuracy, 0m 1s.** Nobody typed anything.

         v3.15.0 reached that state three separate ways, all mine:
         (a) the under-a-week rung clamped to `len` and called it "their exact spot" —
         recency is worthless when the content changed *after* the bookmark was written;
         (b) the week-to-month rung clamped to `len` and *then* snapped to the sentence
         start, which lands on the **last sentence of any chapter, every time** — a
         machine for manufacturing this exact symptom;
         (c) worst, the recent rung **laundered** the bad offset: one keystroke completed
         the chapter, the flush stamped the current `contentVersion` onto the dead
         position, the versions then agreed, and no reconcile ever fired again.

         `reconcilePosition()` can now never return a position with nothing left to type,
         at any age, with or without a job.

         ⚠️ **Anchor proof is consulted BEFORE the dead-state guard, and the order is
         load-bearing.** The first attempt put the guard first and the harness caught it
         in one run: a chapter that *shrank* below a student's stored offset is both out
         of range and perfectly rescuable, because the anchor still names the words they
         had reached. Bailing to the top of the chapter there discards the only hard
         evidence in the system.

         ⚠️ **`reanchor-test.mjs` v1.0.0 asserted the bug as correct and passed.** It
         checked that an out-of-range index "lands on a real sentence boundary" — which
         it did: the boundary of the final sentence. 25 green checks, one of them
         expecting the wrong number. A passing assertion is only as good as the value it
         expects. The regression block added in v1.1.0 fails against v3.15.0.

#### v3.15.0

Round 8 (Yost). **A student's place in a book did not survive the book being re-uploaded.**

         A bookmark is `(chapter, charIndex)`. Both coordinates are measured against one
         specific version of the text, and the progress document recorded NOTHING about
         which version that was. Jake re-uploaded the entire library after a cleaning
         pass — edits ranging from a few reworded words to wholesale chapter renumbering
         — and every stored `charIndex` silently became an offset into a text that no
         longer existed.

         ⚠️ **It threw nothing, logged nothing, and completed normally.** Jake opened
         *A Little Princess* and found ONE SENTENCE left in Ch. 2. Typing that sentence
         ran `finishChapter()`, which ticked the chapter off as read. A student would not
         report this as an error; they would report it as "the computer says I finished
         it". That is the entire reason this class of bug survives: the failure mode is a
         plausible success.

         `setupGame()` did `currentCharIndex = savedCharIndex` — a raw assignment with no
         clamp against `fullText.length`, in every version of this file ever shipped.
         Rounds 6 and 7 hardened the chapter *id* three separate times
         (`isKnownBodyChapter`, the `furthestChapter` companion check,
         `firstBodyChapterId`). Nobody ever looked at the other coordinate.

         **The fix, in two halves.** Every progress write now stamps `contentVersion`,
         `chapterTitle`, `chapterLen` and `anchorText` — the ~48 characters immediately
         behind the cursor. A matching `contentVersion` on load is the fast path and
         behaves exactly as before. A mismatch searches the new text for the anchor;
         finding it is not a guess about where the student was, it is where they were,
         and it survives both word-level edits elsewhere and a renumber that moved the
         chapter. Failing that, a staleness ladder — Jake's rule — degrades by how old
         the bookmark is: under a week keep the exact offset, under a month snap to the
         start of the sentence, beyond that to the start of the chapter.

         ⚠️ **The ladder needs no migration and no legacy branch.** `lastUpdated` has been
         on the progress document all along, so every pre-fix bookmark is simply stale and
         lands on the chapter-start rung by the ordinary rule. A one-off repair tool was
         considered and is not buildable anyway: `firestore.rules` allows staff and super
         to READ any student's progress but restricts `write` to `request.auth.uid == uid`.
         Healing has to happen in the client, which is also where it is free.

         Also: **chapter IDENTITY is now checked, not just chapter existence.** A renumber
         that shifts content between ids that all still resolve (Toby Tyler's 3-22 → 1-20
         is the precedent) passes `isKnownBodyChapter()` and drops the student into
         different content at the same offset. The stored title survives that. It refuses
         to remap when the title is ambiguous rather than guessing at a part.

         Also: **`completedChapters` was never revalidated**, so a ✓ could sit on an id
         that now means a different chapter — and `chaptersCompleted` in the stats rollup
         takes its `.size`. Now filtered against the chapters the book actually has.

         New harness `reanchor-test.mjs` (25 assertions).

#### v3.14.2

Round 7 (Hammond). Classic end-credits row label `Licence` → `License`; the Firestore
field is still `rights` and no data changed. Cosmetic only.

         ⚠️ Its `VERSION` constant said `3.14.1` while the header comment said
         `3.14.2` for a few minutes during this round, which `audit-versions.mjs`
         caught immediately — the §2.3 failure mode, one file after reading the warning
         about it. Both are now `3.14.2`.

         `Current:` in this section read **v3.14.0** while the shipped file was
         v3.14.1, so v3.14.1's entry is also missing from this file.

#### v3.14.0

Round 6 (Noiseless). **game.js never consumed `pendingClassAssignments`.**

         Only learn.js did — and index.html links students straight into game.html,
         so a student who typed a book chapter before ever opening the Lessons page
         was never assigned to their class. ttbClassId stayed '', so every log
         document written that session carried classId: '', making the student absent
         from every class-filtered report and denying them their class's daily and
         weekly goals. It self-healed whenever they happened to open learn.html,
         which could be days. On day one of a 9-week rotation it is every newly
         imported student at once, and it is silent.

         Also: **the goals cache defeated the fix in both files.** loadGoals() writes
         ttb_goalsCache_v1 with a 24 HOUR lifetime, so an unassigned student's cache
         entry says classId: ''. applyPendingClassAssignment() writes the real class
         and then calls loadGoals() to pick it up — which hit the entry written 200ms
         earlier and returned the empty value again. learn.js's cache guard rejects an
         entry with a classId but no className, and '' is falsy, so it sailed through
         as a hit. Both pages share the key, so the poisoned entry followed the
         student between them. Both now clear it before re-reading.

         Verified by student-flow-test.mjs, which is new and walks a cold-start
         student's first sign-in against the shipping functions. It fails four
         assertions on the pre-fix code.


#### v3.13.1

Round 6 (Noiseless). **Header only — no code changed in this release.** The header
was 73 lines with 7 version entries against this project's own 60-line / 6-entry
budget, which versions.js reports in index.html's build panel. v3.12.0 and v3.11.0
moved out; both were already here in full. Uploading this file is optional and can
be batched with the next real change.


#### v3.13.0

Round 5 (Mignon). The last of the body-list fixes, and the Classic end credits.

         1. THE PROGRESS BAR'S SEGMENTS were built from bookMetadata.chapters, so
            the bar drew a stripe for the title page, imprint, dedication, appendix,
            endnotes, colophon and uncopyright page — ten stripes for a two-chapter
            book. The labels went to the body list in v3.10.0 and the second label
            in v3.12.3; the GEOMETRY never did, so the bar was drawn against one
            denominator and filled against another. Sixth site in this file. The
            updater walks the same list now instead of relying on half its lookups
            silently finding nothing.
         2. END CREDITS IN CLASSIC VIEW, in the text stream — where the book was,
            because that is what just ended. v3.12.2 put a link in the stats modal,
            which is the wrong surface: the modal is a stats card that lives in the
            keyboard area. Title, author, source, licence, who prepared the text,
            then links to the book's own notice pages and back to the library.
            ⚠️ NOT a duplicate of index.html's About panel: that renders the stored
            notice PAGES (a subcollection read each), this is the one-line
            attribution already on the book document, which costs nothing.
         3. bookComplete now carries the credit fields, so the renderer can scroll
            its own version over the canvas without a second Firestore read.
            Adventure's scrolling credits are NOT built — that is canvas animation
            and it needs eyes on it running.

         ⚠️ creditLine() shipped with the SAME injection hole index.html's
         linkifyText() had already been fixed for: \S+ for the URL, and
         escapeHtmlG() is DOM-based so it does not escape quotes. A licence value
         carrying `https://x.test/"onmouseover="alert(1)` closed the href early. The
         second time in one round, which is the argument for the test that caught it
         rather than for trying harder to remember.

#### v3.12.4

Round 5 (Mignon). Both found by the overwrite test — which is the whole argument for
running it.

         1. furthestChapter WAS NEVER VALIDATED. v3.12.1 checked the CURRENT chapter
            against the book and left the furthest one alone, so after the fixture
            was re-imported with part numbering the start screen still offered
            "Jump to furthest point (Ch. 2)" against a book whose chapters are 1.01
            and 2.01 — and clicking it produced "Chapter 2 not found. Returning to
            the start of the book." Precisely the dead end v3.12.1's own note said it
            existed to prevent, one variable over. FORGOTTEN rather than clamped: an
            id that no longer exists is not evidence of how far anyone got, and
            snapping to a nearest match would silently move a student's record.
         2. A PART-NUMBERED BOOK RESTARTS ITS CHAPTER NUMBERS, and the picker's label
            logic prefers the title whenever it begins with "chapter" — discarding
            the id that would have told them apart. Heidi listed "Chapter 1" through
            "Chapter 14" and then "Chapter 1" through "Chapter 9" again. Treasure
            Island, Little Women and The War of the Worlds are the same shape. Jake
            hit it on the two-chapter fixture, where the Game Genie showed
            "Chapter 1" twice with no way to tell which was which. Now prefixed
            "Pt N ·", when and only when the book actually has parts, so a novel's
            picker is untouched.

         ⚠️ v3.12.3 shipped WITHOUT ITS VERSION BUMP — the CHANGELOG said 3.12.3
         while the file still said 3.12.2. Recorded here rather than quietly folded
         in, because that exact drift is what this round has spent most of its time
         catching in other people's work, and exempting myself would be worse than
         the mistake.

#### v3.12.3

Round 5 (Mignon). The chapter-count label had TWO sites and v3.10.0 only fixed one.
The condensed bar was switched to the body count; the uncondensed path still printed
every spine document, so a two-chapter book advertised "10 ch".

#### v3.12.2

Round 5 (Mignon). Two things, both from Jake testing on a real screen.

         1. THE ADVENTURE MAP DREW A DOT PER SPINE DOCUMENT. It was handed
            bookMetadata.chapters, so the title page, imprint, dedication, appendix,
            endnotes, colophon and uncopyright page were all stops on the journey.
            On the two-chapter fixture that is TEN dots for TWO chapters with the
            real ones fourth and fifth — the "funky map on the right". On a Standard
            Ebook it means every journey ends several dots past the end of the story.
            Body list only. `num` stays the real chapter id, not an ordinal, because
            the renderer matches completedChapters against it.
         2. FINISHING A BOOK NOW LOOKS LIKE FINISHING A BOOK. v3.12.0 made the event
            exist; this makes it feel like one. Names the book, and links to its
            credits at index.html#about=<bookId> — which is the honest place for
            them: someone who has just typed every word of a book is precisely who
            should get to see who made it. showStatsModal() gained an optional
            seventh parameter for the block, rather than abusing the hint slot, which
            starts display:none and is revealed conditionally. Optional and
            defaulted, so the five existing callers are untouched.

         ⚠️ Investigated and NOT a bug: Jake was signed out mid-chapter. signOut() is
         called from exactly one place in this file — the logout button's click
         handler. Nothing in any error path touches it. The WAL did its job: signing
         back in restored his position. Most likely a Google session expiry.

#### v3.12.1

Round 5 (Mignon). **The first chapter is not always called "1."** Found by Jake's
blank typing page on the parts test fixture, and it is far older and wider than
that fixture.

         Opening a book with no saved progress hardcoded `currentChapterNum = 1`
         and called `loadChapter(1)`. A part-numbered book's first chapter is
         "1.01", so chapter_1 does not exist: "Book content not found", or in
         Adventure mode a blank page with a stick figure and no text.

         ⚠️ NOT INTRODUCED BY THE FIXTURE. This has been true for **Heidi, Treasure
         Island, Little Women and The War of the Worlds** since part numbering
         shipped in admin.js v3.14.0. Any student opening one of those four for the
         first time got a blank book. It stayed invisible because those four were
         only ever opened by an account that already had progress stored, which
         supplied a real id and bypassed the default.

         Sixth appearance of "the id is not a number" in this project. Five sites,
         plus loadChapter()'s own not-found recovery, which ALSO went to "1" and was
         therefore a dead end on exactly the books that needed it — reporting "Book
         content not found" about a book whose content was fine. And the error
         screen's "Go to Chapter 1" button, same assumption.

         Stored progress is now VALIDATED against the book's body list, and falls
         back to the first real chapter with a console warning if the id has gone.
         That is the protection Fix C's renumbering needs: a student whose progress
         points at Toby Tyler's old chapter_22 lands at the start instead of nowhere.

#### v3.12.0

Round 5 (Mignon). Found because Jake asked whether he still has to delete front
matter. He does not — but only after this, because v3.11.0 was half a fix.

         1. AUTO-ADVANCE WALKED THE FULL SPINE. v3.11.0 filtered the chapter
            PICKER and left both "next chapter" paths iterating
            bookMetadata.chapters. That is worse than not filtering at all: the
            picker told a student the colophon was not a chapter, and then the
            Continue button handed it to them. Finishing the last chapter of a
            Standard Ebook offered the colophon, then the uncopyright page. Both
            sites now walk bodyChapterList().
         2. TWO MORE parseFloat-ON-AN-ID FALLBACKS, the fourth and fifth instances
            in the project. `parseFloat(currentChapterNum) + 1` turned Heidi's
            "1.14" into a request for "2.14" — nonexistent — and "1.01" into
            "2.01", which exists and is in the WRONG PART. Finishing Augie's
            chapter 19 offered "Ch. 20". Gone; the recovery path uses the first
            real id in the body list instead of assuming numbering.
         3. FINISHING A BOOK IS NOW A THING THAT HAPPENS. With the arithmetic
            removed, a null next-chapter MEANS something: there is no next body
            chapter, so the story is over. Shows the chapter stats with "That was
            the last chapter — you finished the book." This is the completion
            moment admin.js has been writing bodyChapters for since v3.18.x and
            which had never had a consumer — because the old code invented a
            chapter number rather than noticing, so a student who finished a book
            got an error instead of a congratulation. Judged on the BODY list, so
            an appendix, endnotes, a colophon and an uncopyright page no longer
            stand between a kid and the end of the story.

#### v3.11.0

Round 5 (Mignon). The student chapter picker offers **body chapters only**.

         buildChapterOptions() listed every document in the spine, so "Ch. 0.2" —
         the imprint, the copyright page, the colophon — sat in the picker as
         something to type. Which made deleting front matter on import the only
         safe workflow, and THAT deleted the copyright notice a Creative Commons
         licence requires be kept intact. A UI default was quietly setting a legal
         constraint.

         Front and back matter now stay in the book, where the notice belongs, and
         never reach a student. If a preface or an author's introduction IS worth
         typing — §B.7's point, and Baum's introduction is a real instance — flip it
         to Body with the button added in admin.js v3.19.0. One switch, one meaning:
         body means typeable.

#### v3.10.0

Round 5 (Mignon). **Stop doing arithmetic on chapter ids.** Requested as "the
part-id renumber sites outside admin.js" — there were none of those, but there
were four parseInt()-on-an-id sites in this file, which is the same disease.

         An id is a LABEL. Part-numbered books use ids like "1.14" (Heidi,
         Treasure Island, Little Women, The War of the Worlds) and
         parseInt("1.14") is 1. Consequences, all on the book progress bar:

         1. Every one of Heidi's fourteen part-one chapters was labelled "1" and
            all nine part-two chapters "2".
         2. bookProgressFraction() found the current chapter with
            `parseInt(c.id) === parseInt(currentChapterNum)`. Since
            parseInt("1.01") === parseInt("1.14"), findIndex() returned the FIRST
            chapter of the part, so the position marker never left the start of
            part one however far the student read.
         3. isCurrent/isPast were computed the same way, so THE WHOLE PART
            rendered as current simultaneously. Measured: reading chapter 1.14 lit
            14 segments as current. Now 1.
         4. The condensed-bar label counted every spine document, so Aesop
            advertised "290 ch" including the colophon and the uncopyright page.

         Position now comes from the chapter list by exact string match, via
         bodyChapterList() / bodyOrdinalMap(). Two fallbacks, because the data is
         not uniform: `matter` when admin.js v3.19.1+ wrote it, otherwise the ID
         CONVENTION from assignChapterIds (front 0.x, back 900.x). ⚠️ THAT SECOND
         FALLBACK IS LOAD-BEARING — without it a legacy document's front matter
         would count as body chapter 1 and shift every ordinal, which is worse
         than the bug being fixed. Verified: legacy and modern documents both
         yield 23 body chapters for Heidi with identical ordinals.

         The map is built once per render, not once per segment — Aesop has 284
         chapters and this is the loop the v3.6.0 audit already had to rescue.

         ALSO: the progress document now carries bodyIndex and bodyTotal. This is
         the only place with the chapter list loaded, and index.html strips that
         list before caching the grid, so those two integers are what let a CACHED
         library card place a part-numbered book. Same write, no extra billing,
         and neither field is written when the reader is in front matter — a
         made-up position is worse than none. Closes the known limitation logged
         against index.html v3.3.1.

         Verified with ordinal-test.mjs, which lifts the three helpers out of this
         file and runs them over a v3.19.1 document, a legacy document and a plain
         novel.

#### v3.9.3

Round 5 (Mignon). **Firefox's Quick Find no longer fires on every apostrophe.**

         The typing listener is bound to `document`, not to an input, so nothing
         absorbs a keystroke on our behalf — and only space, Tab and Enter were
         cancelled. Every other printable character was consumed by handleTyping()
         AND handed to the browser.

         Firefox still ships Quick Find, the type-ahead-find feature it inherited
         from Netscape: `/` opens Quick Find and `'` opens Quick Find (links only).
         Apostrophes are in every contraction and possessive, so a student typing
         "don't" or "Toby's" popped the find bar several times per paragraph.
         Chrome never implemented type-ahead find, which is exactly why this was
         invisible at school and broken on a home machine.

         `e.key.length === 1` catches every printable character while leaving named
         keys alone. ⚠️ The modifier guard is load-bearing — without it Ctrl+R,
         Ctrl+T and Cmd+Tab get swallowed and the kid is trapped in the tab.
         Backspace is included because handleTyping() consumes it and Firefox
         historically navigated BACK on it outside a text field.

#### v3.9.2

Round 5 (Mignon). Two defects in v3.9.0/v3.9.1's own audit work, both found
before either shipped. Neither file had been uploaded, so nothing in production
was ever affected.

         1. THE RE-ENTRANCY GUARD WAS `if`, NOT `while`. v3.9.0 added a guard
            to flushAll() to stop overlapping runs writing a duplicate
            typing_sessions rollup. It serialises TWO callers correctly and
            fails at three or more: when the running flush resolves, its
            `finally` nulls the slot, and every caller parked on that promise
            is already past the `if` — so they all claim the slot and their
            inner runs execute concurrently. Measured by lifting the shipping
            function into a harness: 6 simultaneous callers produced 5
            overlapping runs. `while` fixes it because the re-check after the
            await is synchronous with the assignment that follows, so the
            caller that leaves the loop claims the slot before any other
            caller can re-check. Four call sites (interval timer,
            visibilitychange, saveProgress(force), walRecover()) make
            three-deep reachable in ordinary use.
         2. THE SPRINT ROLLUP IS CHUNKED AT 200 SPRINTS PER DOCUMENT.
            firestore.rules v2.2.0 newly requires `sprints.size() <= 200` and
            `seconds <= 86400` on typing_sessions. Nothing on the client
            enforced either, and pendingSessions has no cap — walRecover()
            CONCATENATES a recovered log onto the live one. So one failed
            rollup could push the array past the ceiling, after which every
            write is denied, denial keeps the WAL, and the kept WAL is
            re-concatenated next session: a permanent, silent, self-feeding
            failure. Chunks advance out of pendingSessions one at a time and
            only after their write lands, so a mid-run failure keeps exactly
            the sprints not yet stored — verified for loss, duplication and
            cap compliance across eight scenarios including denial on the
            first and second chunk. `seconds` is also clamped as a backstop,
            with a console warning if it ever fires.
         ⚠️ SHIP THIS WITH firestore.rules v2.2.0. Rules 2.2.0 without this
         file introduces the poison pill described above; this file without
         rules 2.2.0 is harmless.

#### v3.9.1

         CHAPTER_CACHE_MS back to 7 days. v3.9.0 cut it to 12 hours because
         `contentVersion` — the field this cache invalidates on — was read here
         and written nowhere, making the expiry the only invalidation the cache
         had. admin.js 3.12.0 writes it, so seven days is now a ceiling for an
         unedited book rather than a floor on how long a correction takes.
         ⚠️ These two files are a pair. Rolling admin.js below 3.12.0
         reintroduces week-long stale chapters with no other symptom.

#### v3.9.0

Round 4 audit pass. Five changes, no new features.

         1. flushAll() RE-ENTRANCY GUARD. It was reachable from four places
            (interval timer, visibilitychange, saveProgress(force),
            walRecover()) and is async with four sequential awaits. Two
            overlapping runs both captured the same sessionsBeingWritten
            slice, both addDoc()'d it, and both then advanced the queue past
            it. The result was a DUPLICATE typing_sessions document, which
            double-counted minutes in the per-day sprint drill-down a teacher
            opens to check a student's work. typing_logs was unaffected — it
            is a merge, so it was always idempotent.
         2. HIDDEN-TAB FLUSH DEBOUNCED to once a minute. visibilitychange
            fires on every tab switch, not at session end, and each one was a
            full final flush: up to four Firestore writes plus a leaderboard
            write. The localStorage WAL write is free and still fires every
            time, which is the part that actually protects the work.
         3. PER-KEYSTROKE DOM WORK. highlightCurrentChar() ran
            document.querySelectorAll('.letter.active') — a full-document scan
            over ~8,000 spans — on every character, to find nothing, because
            handleTyping() had already cleared the class three lines earlier.
            It now tracks the element. centerView() read clientHeight and
            offsetTop right after a class mutation (forced synchronous layout,
            per character) and is now batched into one requestAnimationFrame
            with the container height cached until resize.
         4. CHAPTER CACHE TTL 7 days -> 12 hours. Not a tuning change: the
            comment claiming admin.html bumps `contentVersion` was false, so
            the expiry was the only invalidation this cache has ever had.
            Reverts to 7 days once admin.js actually writes the field.
         5. Leaderboard entries now carry classId / schoolId, written ahead of
            the queued scope toggle so it will not need a 7,000-document
            backfill. Nothing queries them yet. Still initials-only.

         Also: the comment claiming fetchLeaderboard() costs 40 reads was
         corrected to 60 (four categories at LB_FETCH_LIMIT 15), or 90 on the
         weekly fallback path.

#### v3.8.0

Tier 3. Two things, both small:

         STUDENT SCHOOL PICKER (§9 item 4). Until now a student's building was
         set only by staff, so a student nobody had added yet typed with
         schoolId:'' and was invisible to every building-scoped report — and
         there was no way for them to say where they were. Settings now has a
         School control. Never forced; "No school" stays a valid permanent
         state, which is the point (Jake's son isn't in a building).
         ⚠️ It is READ-ONLY once a teacher has put them in a class. A student
         must not be able to overrule their teacher, and making the teacher's
         assignment win means the picker self-corrects the moment one happens.
         PRACTICE GATING now tells the truth (§A.10). The cooldown counter
         only advances while you TYPE, which the old wording never said, and
         it rounded 5 seconds up to "~1m". The daily cap is also checked
         before the button is offered rather than after a failed round-trip.

#### v3.7.0

Chapter picker survives a 286-chapter book. A <select> with 286

         options and no search means finding "The Donkey and the Lapdog"
         is a scroll, not a lookup. Above CHAPTER_FILTER_MIN the picker gains
         a filter box matching chapter number or title, with Enter as Go.
         Also collapses THREE divergent copies of the chapter-option builder
         into buildChapterOptions(). They had already drifted — the settings
         list showed "✓ Ch. 4: Title" while the post-book-switch rebuild of
         the SAME dropdown showed "Chapter 4: Title" with no completion
         ticks, so switching books silently changed the labels.

#### v3.6.0

Book progress bar survives a 286-chapter book. Aesop's Fables was the

         first book to exceed ~40 chapters and it broke the bar two ways:
         VISUALLY, each chapter got 1/286th of a ~280px strip — under one pixel,
         with a 1px divider inside it, so the whole bar rendered as a grey
         hairline smear (confirmed by screenshot).
         And far worse, PER KEYSTROKE: the bar built 5 DOM nodes per chapter
         (~1,430 for Aesop) and updateProgressBars() then did FOUR
         getElementById calls per chapter on every character typed — 1,144 DOM
         lookups per keystroke, on Chromebooks. That is a typing-latency bug
         wearing a cosmetic bug's clothing.
         Above BOOK_BAR_MAX_SEGMENTS the bar now renders condensed: one track,
         one fill, one marker, three nodes total and three lookups per
         keystroke regardless of chapter count. The label carries the
         information the segments used to ("Ch 12 / 286").

#### v3.5.0

Adventure Mode leaves alpha. Three changes, one feature:

         1. FIRST-RUN SPLASH. A student who has never chosen a view gets a
            full-screen picker with an animated preview of each mode before
            they type a character. Adventure was previously reachable only
            through Settings → View, which most students never opened, so the
            mode with the better engagement numbers was the hidden one.
         2. THE CHOICE FOLLOWS THE STUDENT. viewMode now lives in
            users/{uid}/profile/info alongside initials, and is read as part
            of the SAME getDoc() that already loads initials — no extra reads.
            localStorage stays as the pre-auth fast path so the correct view
            paints before Firestore answers, and is reconciled after.
         3. HOT SWAP, NO RELOAD. applyViewMode() mounts/unmounts the renderer
            and replays textLoaded + positionSet into it. The old settings
            toggle called location.reload(), which was acceptable for a
            deliberate settings change but not for "you sat down at a
            different Chromebook and we noticed".
         Also: document.title driven from VERSION (open work §9 item 5);
         "(alpha)" removed from the Settings label.

#### v3.4.2

practice_sessions now also carries classId/schoolId. Without them the

         collection was unscopeable in security rules, so its read rule had to
         be "any staff member, any district" — and those documents contain
         email, displayName, and the full generated paragraph.

#### v3.4.1

practice_sessions now writes an expiresAt TTL field. It was the one

         append-only collection still growing without bound; typing_sessions
         got one in v3.4.0 and this was missed. TTL policies for both are in
         firestore.indexes.json fieldOverrides.

#### v3.4.0

Write reduction. saveProgress() used to fire on every '.', '!', '?'

         and newline, writing THREE documents each time (~236,000 writes/day
         at 7,000 students against a 20,000/day free tier).
         Replaced with a localStorage write-ahead log plus a coalesced flush:
           - every sentence still records EVERYTHING, synchronously, locally
           - Firestore gets a batched flush every 5 min and on session end
           - walRecover() replays unflushed work on next load
         This is MORE durable than what it replaced, not less. The old code
         lost everything since the last punctuation mark if the tab died; the
         WAL loses nothing. Student position, time, speed and accuracy are all
         still tracked and still resume exactly where they left off.
         Also:
           - progress + completedChapters merged into one document (was two
             writes to the same doc)
           - typing_sessions: one rollup doc per session with a sprints[]
             array instead of one doc per sprint, plus an expiresAt TTL field
           - chapter text cached in localStorage (biggest per-load read)
           - goals/class/school cached for a day (was 2-3 reads every load)
           - chapter advance does one write instead of two
           - classId/schoolId stamped on typing_logs and typing_sessions so
             reports can be scoped by class or building. See MULTITENANCY.md.

#### v3.3.0

Leaderboard scale rework. The old fetchLeaderboard() read EVERY

         document in the leaderboard collection to build four top-10 lists,
         and updateLeaderboard() busted its own cache before calling it on
         every sprint end. At 7,000 students that projected to ~327M reads
         and ~82GB egress per day. Now:
           - four indexed orderBy+limit(10) queries: 40 reads, not 7,001
           - cache is 10 minutes and is NOT busted on the hot path
           - placements computed locally against cached threshold values,
             so a normal sprint costs zero reads
         - own leaderboard doc read once per session, not once per sprint
         - writes coalesced to >=120s apart (or immediately on a new PB),
           flushed on visibilitychange:hidden
         - displayName no longer stored on leaderboard docs. It was written
           but never read; the UI shows initials. Real names for the admin
           panel still live in typing_logs / typing_sessions, untouched.
         Needs ONE composite index (weekly board). Falls back gracefully
         while it builds — see fetchLeaderboard().

#### v3.2.0

Per-mistake corrections: mistakes at the current letter accumulate

         (deepening red shade in classic view) and each backspace undoes
         exactly one — the cursor doesn't move back until all mistakes at
         the letter are undone, just like deleting real typed characters.
         New ttb:backspaceUndo event drives the adventure tilt-back.

#### v3.1.1

textLoaded emit carries chapters + completedChapters for the

         adventure chapter map (null chapters in practice mode)

#### v3.1.0

Leaderboard hardening: WPM sanity clamp (impossible speeds were being

         recorded), admin per-entry reset buttons, Accuracy category removed;
         400ms grace period on chapter-complete any-key advance; stale
         sprint/hard-stop state cleared on every chapter load; dead
         practice-restore variable removed

#### v3.0.7

Game Genie warps emit positionSet (adventure canvas was desyncing);

         hard-stop modal escapes the resume key before innerHTML injection

#### v3.0.6

Daily timer renders correctly on page load (was stuck at 00:00 until first keystroke)

#### v3.0.5

Chapter-end modal accepts Enter/Space; Day timer shows secondsToday;

         drop redundant colon between timer label and value

#### v3.0.4

Sentence-rollback on hard-stop only fires in adventure mode

#### v3.0.3

Hard-stop modal asks for sentence-start letter; spam threshold = 3

#### v3.0.2

Hard-stop rolls cursor back to start of current sentence

#### v3.0.1

Adventure Mode integration; cross-file version banner

---

## `adventure-renderer.js`

Current: **v1.5.4**

#### v1.5.4

Round 7 (Hammond). Adventure end-credits row label `Licence` → `License`. Cosmetic
only; `RENDERER_VERSION` bumped in step with the header, per §2.3 — that constant is
the one copy `versions.js` actually reads.

         ⚠️ **GAP: v1.4.1 — v1.5.3 are not recorded here.** `Current:` read **v1.4.0**
         while the shipped file was v1.5.3. Not reconstructed, for the reason given in
         the `admin.js` gap note.

#### v1.4.0

Round 6 (Noiseless). **End-of-book credits for Adventure — closing a dangling event,
not adding a nicety.**

         `game.js` has emitted `ttb:bookComplete` with the full credit payload since
         v3.13.0, and nothing listened: one emit, zero listeners in the entire repo.
         `game.js` also reads `if (VIEW_MODE !== 'adventure') renderClassicCredits()`
         — so Adventure was deliberately opted out of the DOM credits in favour of a
         canvas version that was never written. A student finishing a book in
         Adventure saw no credits at all. The library is CC-licensed and attribution
         is a licence term, so this was a compliance gap wearing the costume of a
         missing feature.

         Content mirrors `renderClassicCredits()` field for field — By / Source /
         Licence / Text prepared by, in that order, plus the chapter count. Two views
         of one book should not credit it differently, and an absent field is dropped
         rather than credited blank. A book with no metadata says so in words instead
         of scrolling an empty reel.

         **The geometry is three pure exported functions, and it is tested.** Two
         earlier rounds declined this work because canvas animation cannot be watched
         from a session like this. That is true of APPEARANCE and false of POSITION
         OVER TIME — the same distinction v1.3.0's condensed-map bug had been hiding
         behind. `creditsContent()`, `layoutCredits()` and `creditsScroll()` take
         injected text measurement and no canvas, and `credits-scroll-test.mjs`
         asserts 3 viewport heights against 4 book shapes: nothing visible at t=0,
         monotonic motion, every row fully visible at some point, the last row
         resting on screen, no row exceeding the wrap width, and a watchable duration.
         It **holds** at rest rather than scrolling away, so a student who looks up
         late still finds the attribution.

         The draw call is wrapped in try/catch and clears itself on failure. It runs
         inside the requestAnimationFrame loop, where an exception would stop the loop
         and freeze the whole canvas — figure, terrain, map — over a decorative
         feature. Also cleared on `ttb:textLoaded`, so opening another book does not
         leave the last one's credits pasted over live typing.

         ⚠️ **What is NOT verified: how it looks.** Fonts, colours, and whether the
         parchment wash sits well over the terrain need one human look. `#modal` is a
         329px bottom panel rather than a full-screen overlay, so the reel is visible
         behind the completion stats — the same relationship Classic's credits already
         have with that modal.


#### v1.3.0

Round 6 (Noiseless). **Condensed map (>40 chapters): two bugs, both invisible on the
book they were tested against.**

         `frac` read `curIdx / n`. First, it ignored within-chapter progress, so the
         "you are here" marker froze for an entire chapter and then jumped — while
         the DOTTED map inks the current chapter to `progress` and creeps smoothly.
         Second, it disagreed with the dotted map by a whole chapter: v1.2.0 fixed
         the denominator to n but left the numerator alone, so dotY placed the marker
         at (i+1)/n (the END of the current chapter) and this placed it at i/n (the
         START). Crossing the 40-chapter threshold moved the marker backwards.

         On Aesop's 284 fables a chapter is 0.35% of the strip and neither is
         noticeable. On a 41-chapter book — one past the condensing threshold — it is
         2.4% of a 500px strip, so the marker is stuck for ~12px of travel while the
         student works. Now `(curIdx + progress) / n`, which at progress = 1 equals
         dotY(curIdx) exactly. Asserted numerically in map-geometry-test.mjs at 41,
         60 and 284 chapters — canvas geometry is arithmetic, so it is testable
         without watching it run.


#### v1.2.0

Round 5 (Mignon), with a correction in Round 6 (Noiseless).

⚠️ **This version shipped with RENDERER_VERSION still reading `'1.1.0'`.** The
code, this entry and the file's header comment were all v1.2.0; only the runtime
constant disagreed — and that constant is the one copy versions.js reads, so the
build panel would have reported 1.1.0 for a correct deploy. Corrected in Round 6
with no change to the code; map-geometry-test.mjs passing against the v1.2.0
geometry is what established which of the two was lying.

**A dot marks the END of a chapter, not its start.**

         dotY was `top + span * i / (n - 1)`, which puts dot 0 at the very top. But
         segment i runs dot[i-1] → dot[i] and represents TYPING chapter i, so
         segment 0 had nowhere to go: from a 14-pixel stub above the top down to dot
         0, also at the top. Finishing the first chapter of a two-chapter book drew a
         14-pixel squiggle; finishing the second drew the entire height in one
         stroke. Jake's report was exact — "the squiggle at the top is all that the
         first chapter did, and the long straight line is from writing an entire tab
         key."

         `(i + 1) / n` gives every chapter an equal 1/n slice and puts the dots where
         a reader expects: finish 1 of 2 and you are halfway down. Measured across the
         real book sizes — 2, 12, 23, 34 and 284 chapters — first chapter lands at
         1/n and the last at 100% in every one.

         The condensed path (over MAP_MAX_DOTS chapters) divided by n-1 for the same
         reason; also fixed. Invisible on Aesop's 284, a whole chapter out on twelve.

         The `length < 2` guard became `< 1`: it only existed because the old formula
         divided by zero on a single chapter, and a one-chapter book deserves a route.

#### v1.1.0

Chapter map survives a 284-chapter book.

  Aesop's Fables put 284 dots at 4.2px radius down a ~500px strip — roughly
  1.8px of room each — so the map rendered as a solid brown caterpillar
  (confirmed by screenshot). Above MAP_MAX_DOTS the map now draws the route
  as a continuous inked line with sparse tick marks and only three dots that
  matter: start, finish, and where you are. The journey still reads; the
  clutter doesn't. Small books are untouched.

#### v1.0.0

OUT OF ALPHA. Adventure Mode is now offered to every student on a

  first-run splash (game.js >= 3.5.0) rather than hiding behind Settings →
  View, so the version number stops saying "prototype". No rendering changes.
  One behaviour change:
  - DIAGNOSTIC OVERLAY now needs Ctrl+Shift+` or Cmd+Shift+` instead of a
    bare backtick. Backtick is a real key in the virtual keyboard's numRow
    for both QWERTY and Dvorak, so any student could open the overlay by
    typing it — harmless (it's read-only, typing continues normally) but it
    covers part of the canvas and looks like a crash to a sixth grader.
    The modifier keeps it a one-keystroke teacher tool.

#### v0.4.0

Tilt-back corrections + chapter close-up strip:

  - TILT-BACK: each backspace at the current letter undoes exactly one
    mistake's worth of tilt (driven by the new ttb:backspaceUndo event
    from game.js >= 3.2.0) and marks the letter recovered (blue). Two
    mistakes need two backspaces to fully straighten — like deleting
    real typed characters. Tilts are now count-based (angle = kick ×
    mistakes remaining) instead of additive, and a fresh mistake on a
    recovered letter un-blues it.
  - CLOSE-UP: a left-edge strip mirrors classic view's chapter progress
    bar in map style — the current chapter as a vertical route, tiny
    pilcrow ticks at paragraph starts (inked once passed), a pulsing
    gold marker at the current position, and the route inking downward
    as you type. Right-edge book map dots and line slightly enlarged
    for legibility.

#### v0.3.0

Chapter map + pilcrow landing marks (minor bump: new feature):

  - CHAPTER MAP: an always-visible strip on the right edge of the canvas,
    Indiana-Jones style. Chapters are dots top-to-bottom; a wobbly
    hand-drawn red route line fills in as you type — the segment leading
    into the current chapter's dot creeps forward with currentPos, and
    completes with a gold burst on chapter finish (visible beside the
    stats modal). Completed dots are filled rubric red, the current dot
    glows with a pulsing ring and a "Ch N" label, upcoming dots are
    faded hollow rings. Requires game.js >= 3.1.1 (chapters +
    completedChapters in the textLoaded emit); hides itself otherwise.
  - PILCROW: every paragraph's leading tab gap now shows a faded rubric
    ¶ at letter height — the medieval manuscript paragraph mark, in the
    traditional red. The figure's big leap lands ON the pilcrow, then
    mini-hops onto the first word. Answers "what is he standing on?"
    with something period-correct.

#### v0.2.16

Indent mini-leap (no more tab teleport):

  - Typing across a wide within-paragraph gap (the tab indent) now
    triggers a short, low leap (250ms, small arc) using the same
    interpolation machinery as paragraph leaps. Before this, the figure's
    X snapped across the indent in one frame while the camera lerped to
    catch up — visible as a forward teleport right after the big jump.
  - Jump duration is now a field (jumpDurationMs) instead of a hardcoded
    600 in the loop, so big leaps and mini-leaps share one code path.
  - Chaining works both directions: a mini-leap triggered mid-big-leap
    (or vice versa) starts from the figure's current interpolated
    position, same as the v0.2.15 retrigger rule.

#### v0.2.15

Leap state hygiene (found in code review):

  - isJumping and leap anchors are now cancelled on fail, respawn,
    textLoaded, and positionSet. Before this, dying / respawning /
    switching chapters / Game-Genie-warping mid-leap left the loop
    driving cameraX/cameraY from stale leap interpolation for up to
    600ms, stomping the respawn/warp camera placement.
  - Mid-leap paragraph retrigger (consecutive short paragraphs, e.g.
    dialogue) now starts the new leap from the figure's CURRENT
    interpolated position instead of snapping back to the previous
    paragraph's end. _leapStartCameraY is also re-anchored on every
    trigger instead of keeping the first leap's stale value.

#### v0.2.14

Figure leap is no longer a teleport:

  - During a leap, the figure's coord X is interpolated from the OLD
    position (the period at the end of the previous paragraph) to the new
    position (the J at the start of the new paragraph) using the same
    smoothstep curve as the Y motion. CameraX is set directly off this
    interpolated value (no lerp during leap), keeping the figure perfectly
    anchored at 35% screen-X for the duration of the arc. Result: figure
    stays put visually while the world slides under it — the new
    paragraph "comes to meet" the figure as Jake described.
  - Before this, currentPos jumped to the new paragraph's start in one
    keystroke, which meant the figure rendered ~80px to the right of
    anchor for one frame, then lerped back over ~14 frames. Visible as
    a single-frame teleport in slow-motion video capture.

#### v0.2.13

Defensive transform reset + better diagnostics.

#### v0.2.8

Persistent tilts + (broken) backspace recovery via positionSet.

#### v0.2.7

Underscore-style cursor gap + keyboard skin shim:

  - Cursor-gap red bridge line drops to LETTER BASELINE (like an underscore).
    Space label below the line; tab/enter labels above.
  - Keyboard re-tinted to muted vintage finger colors via MutationObserver
    shim. keyboard.js untouched; classic view bit-for-bit unchanged.
  - Death cleans falling-letter and tilt state so the respawn sentence
    displays cleanly. (Already mostly working in v0.2.5; locking it down.)

#### v0.2.6

Letters become walkable surface, gaps render only at cursor.

#### v0.2.5

Connector line in gap only, letter tilt on stumble, letters fall

  on plummet, head-rolling ghost, leap arc clears next paragraph.

#### v0.2.4

Diagnostic overlay + stumble/plummet split + curly-quote flip +

  platform line below words.

#### v0.2.3

Integration of Gemini's refined animation block (gait, hop, leap,

  stumble, respawn, three ghost styles). X-eyes only on actual ghosts.

v0.2.2 bugfixes:
  - Respawn detritus: paragraph crossings now rebuild via
    _relayoutCurrentWorld instead of appending forever.
  - Preview paragraph fades to ~30% alpha and loses its platform underline.
  - Tabs render distinctly: wider gap, italic "tab" label.
  - Gravestone inscription: each grave displays the failed letter.
  - Space pit drops below the platform line so the figure visibly hops.

v0.2.1 bugfixes:
  - Per-letter rendering with active-cursor highlight.
  - Bigger text (32px).
  - "space" italic label restored.
  - Curly-quote fix: ctx.fontKerning = 'none'.

Observer of TTB events. Listens to ttb:* CustomEvents on document and renders
the typing experience as a stick figure walking across word-platforms with
a parchment aesthetic. Owns no game logic. Reads no game state directly.
All it knows is what game.js tells it via events.

Mounted by game.js when the user has selected Adventure view. Unmounted
(canvas hidden, listeners removed) when they switch back to Classic.

Events consumed:
  ttb:textLoaded   { fullText, chapterTitle }       — new chapter ready
  ttb:textCleared  {}                                — chapter unloading
  ttb:positionSet  { position, isResume }            — cursor jumped (resume, fail, etc)
  ttb:keystroke    { char, correct, position, expected, status }
  ttb:fail         { reason, position }              — hard stop / spam / afk
  ttb:respawn      { position }                      — resume after pause
  ttb:stats        { wpm, accuracy, ... }            — periodic stats update
  ttb:complete     {}                                — chapter finished

Event source: document.addEventListener('ttb:keystroke', ...). The renderer
never reads from window.* / DOM ids it doesn't own / globals.

Design rules:
  - Canvas-only DOM mutation. The renderer never touches #text-stream,
    #virtual-keyboard, the modal, or any classic-view element.
  - Idempotent mount/unmount. Calling mount twice is safe; unmount removes
    all listeners.
  - Survives missed events. If textLoaded was missed, the renderer just
    shows nothing until the next one arrives.

---

## `admin.js`

Current: **v3.38.0**

⚠️ **v3.32.0–v3.35.0 are written up in the file's own header, not here.** They are
not lost and they are not reconstructed below — an invented summary of someone
else's change is worse than a pointer to the real one.

#### v3.36.0 – v3.38.0 — Round 56 (Munson)

**Genre list.** Drama added; Classic Literature, Historical Fiction and Young Adult
retired at Jake's request. ⚠️ The two `SUBJECT_TO_GENRE` rows pointing at retired
genres went in the same edit: `guessGenre()`'s result is written through
`writeSelectOrCustom()`, which PRESERVES an unknown value in Custom…, so leaving
them would have re-created the retired genres on import one book at a time.
⚠⚠ This retags nothing — the student library's genre pills are built from the
books, not from `GENRES`.

**Contributor fallback.** A book with no `dc:creator` at all now falls back to the
first `dc:contributor`, so a compiler-led anthology (English Fairy Tales, credited
to Joseph Jacobs as a contributor) stops importing with a blank author.
⚠⚠ **Three separate places read `dc:creator` and all three needed it.** The third,
`bookMetaAuthor`, is not about attribution at all — it feeds
`looksLikeLeadingMatter()`, so a blank author means the Gutenberg title page is no
longer recognised as front matter and gets imported as chapter one.
⚠️ `preparedBy` now refuses a contributor already promoted to author, or the page
reads "By Joseph Jacobs / Prepared by Joseph Jacobs".

**ROADMAP 46 — uploaded-by provenance.** Stamped from the signed-in uid on CREATE
only and rendered read-only. ⚠️ An overwrite does not restamp, or the field answers
"who touched it last". ⚠️ The uid is stored, not a name — names go stale; the
staff document is resolved at display time and cached. ⚠️ A book with no stamp
reads "added before this was recorded" and **is never guessed as Jake**: a guessed
provenance stamp is indistinguishable from a recorded one afterwards.

⚠️ **v3.31.0's header entry was archived out to hold the 8-entry budget.** Unlike
v3.30.0 it was already written up below, so nothing needed recovering.

⚠️ **This section skips v3.29.0.** It shipped in the file but was never written up
here. Round 9 did not reconstruct it — filing an invented summary of someone else's
change is worse than an acknowledged gap.

⚠️ **v3.30.0 was recovered here, not reconstructed.** It was archived out of
`admin.js`'s header to hold the 8-entry budget when v3.36.0 was added, and the text
below is that entry verbatim rather than a summary of it — the gap this section used
to acknowledge is closed by moving the original, which is the only way to close one
honestly.

#### v3.30.0

⚠️ **CLASSROOM-DEDICATION MACHINERY REMOVED AT JAKE'S REQUEST.** v3.27.0 tied a
licence change to a notice on the title page, and v3.29.0 added a button to write that
notice. Two halves that looked like one feature and were not: the gap flag read the
License FIELD while its name pointed at the title-page TEXT, so adding the line never
cleared the dot and there was no way to tell that from a bug. Gone: `runDedication()`,
`CLASSROOM_NOTICE`, `DEDICATION_TEXT`, the classroom argument to
`canonicalRightsFrom()`, and the gap flag. KEPT: the v3.26.0 source/licence mapping,
the combined PD & CC0 option (pick it by hand), Gutenberg origin, Prepared by, and the
v3.28.0 genre data-loss fix.

#### v3.31.0

Round 9 (Corona). **Cover images were the single biggest cost in the project, and no
round had ever looked at them.**

         SCALE-PLAN.md spent three rounds on Firestore reads and writes — tens of dollars
         a year at full district scale — while Cloud Storage egress, the only line that
         could reach three figures, was not in the document at all.

         Covers were uploaded **exactly as extracted from the EPUB** with **no
         `Cache-Control` header**. Measured over the 24 EPUBs in `library/`: **mean 308 KB,
         max 942 KB** (Heidi), Standard Ebooks emitting a uniform 1400×2100. The library
         grid renders them into `minmax(180px, 1fr)` at `aspect-ratio: 2/3` — a ~360px
         slot on a 2× display. Everything past ~500px wide was billed and then thrown away
         by the browser's scaler.

         New `downscaleCover()`: canvas re-encode to fit **500×800, JPEG q0.82**,
         composited **onto white** so a transparent PNG source cannot flatten onto JPEG's
         implicit black. `uploadCover()` now also sets **`cacheControl: 'public,
         max-age=2592000'`**.

         **Measured: 7.22 MB → 1.56 MB across all 24 covers, 4.6× smaller, −78%.** Mean
         308 KB → 67 KB. That takes worst-case egress from ~206 GB/month to ~45 GB against
         a 100 GB/month free allowance — **under the free tier on downscaling alone**,
         with the cache header as margin on top.

         ⚠️ **It never blocks an upload.** Every failure path — object URL, decode error,
         10-second timeout, canvas exception, `toBlob` returning null — resolves with the
         **original blob**. A full-size cover costs a fraction of a cent; a cover that
         fails to upload costs Jake an afternoon. It also keeps the original when the
         re-encode comes out larger, which already-optimised small PNGs sometimes do.

         ⚠️ **30 days is safe despite the fixed path** (`covers/{bookId}`, overwritten in
         place) because clients never request that path — they request the download URL,
         and `uploadBytes` mints a **new download token on every upload**. A replaced cover
         has a URL no cache can match.

         `coverSizeNote()` puts the saving in the admin status line (`308 KB → 67 KB,
         −78%`) at both call sites. **This is how you tell a working downscale from a
         silent fallback** — covers uploading with no size note mean the canvas path is
         failing.

         ⚠️ **Applies to covers uploaded from now on.** Existing covers keep their size
         and missing header until re-uploaded. No migration, and none needed — the library
         grows continuously so the mix shifts on its own.

         See SCALE-PLAN.md v1.4.0 § Problem 6.

#### v3.28.0

Round 7 (Hammond). **The genre dropdown had no "Custom…" option, and the missing option
was quietly erasing data.**

         Reported by Jake with a screenshot: *"We lost custom genre — a category that so
         far has only included sports."* ⚠️ **Verified byte-identical to the original zip
         before anything else — this was not introduced in Round 7.** The population block
         appended `GENRES` and nothing else, so the `__custom__` value that **three
         separate handlers** tested for could never occur:

         1. the population block's own `genreSelect.onchange`
         2. a **second, duplicate** `change` listener ~3,000 lines further down
         3. `readGenreField()`

         All three dead, and `custom-genre-input` unreachable. Which is why Sports —
         entered once by hand, back when Custom presumably worked — had no way back into
         the list.

         **The data loss.** The load path was `genreSelect.value = meta.genre || ""`. A
         stored genre with no matching option sets `selectedIndex` to `-1`; reading
         `.value` back then returns `''`; `readGenreField()` returns that; and
         `readBookMetadataForm()` writes `genre: ''`. **So opening a Sports book and
         pressing Save Metadata erased its genre.** Proven in jsdom against the shipped
         option list before any fix was written — `Sports` and `Sword & Sorcery` both read
         back as `''`, `Adventure` survived.

         ⚠️ **This was urgent rather than merely old.** v3.27.0's `dedication` flag exists
         to send Jake through every already-cleaned book pressing exactly that button, so
         a latent bug from an earlier round was about to be triggered deliberately, once
         per Sports title.

         **The fix.** Genre becomes the FOURTH field on
         `readSelectOrCustom`/`writeSelectOrCustom`/`wireCustomSelect`, alongside source,
         rights and cleanedBy. `readSelectOrCustom`'s own comment says it was *"generalised
         from readGenreField()"* in v3.21.0 — this finishes that migration rather than
         leaving the original behind as a fourth parallel implementation. Both duplicate
         change listeners are gone, the custom input is renamed `active-book-genre-custom`
         to match the shared convention, and both form-clear blocks use
         `writeSelectOrCustom(id, '')` instead of `.value = ''`, which on a select+custom
         pair leaves the custom box visible holding the previous book's text.

         `Sports` restored to `GENRES`, between Short Stories and Thriller.

         ⚠️ **A leading blank option ("— Not tagged —") is part of the fix, not tidiness.**
         Without one, a fresh form defaults to `selectedIndex` 0 — *Adventure* — so the
         autofill's `!genreSelect.value` guard saw a truthy value and declined to fill the
         genre it had just guessed from `dc:subject`. That is the same symptom v3.23.0
         attributed to leftover state from the previous book (*"the Flat Edition came out
         tagged Adventure when its dc:subject says Humor"*). Leftover state was real and
         was fixed; **a fresh page produced the identical result by a different route**,
         and that half went unnoticed because the two are indistinguishable on screen.

         `metadata-map-test.mjs` v1.2.0 walks the shipped population code and asserts
         load → save round-trips for on-list genres, Sports, two off-list values and the
         empty case, plus that an off-list value routes through Custom… with the box
         visible and that clearing leaves no residue.

#### v3.27.0

Round 7 (Hammond). **A classroom edition is not a public-domain-only text, and the
licence field was saying it was.**

         Jake, on the cleaning passes another Claude instance is running across the whole
         library: *"I probably need to license that with CC0 or whatever it is that
         standard ebooks does."* Correct, and the reasoning matters more than the change.
         You cannot CC0 the public-domain source text — there is nothing there to
         license. What exists to license is **the editorial contribution**: the specific
         rewording choices. That is precisely why Standard Ebooks' rights statement has
         two halves, and it is why `Public domain (United States) & CC0 1.0` — the option
         added in v3.26.0 — is already the correct value for a cleaned book. **No new
         licence option was needed.**

         The real consequence is narrower and easy to miss: **cleaning a book changes its
         correct licence, but only for some books.** A Standard Ebooks book already
         carries the combined value, because SE dedicated its own contributions. A raw
         Gutenberg book carries `Public domain (United States)` — accurate until the
         moment somebody rewords it, at which point there are contributions the value
         does not account for, and nobody downstream can tell whether they may reuse the
         reworded text. So a cleaned Gutenberg book must move to the combined value.

         `canonicalRightsFrom()` takes an optional `{ classroom: true }` and upgrades a
         public-domain-only result. ⚠️ **It never touches a CC BY licence** — those terms
         belong to somebody else and cannot be dedicated away — and it still refuses to
         map anything it cannot name.

         **Detection.** `readGutenbergOrigin()` became `readInBookSignals()`: ONE spine
         walk, capped at four entries, collecting three things — the classroom notice on
         the title page, Gutenberg's canonical origin link, and Gutenberg's `Credits` row.
         Previously the walk was gated to Gutenberg books to spare the 17 SE imports;
         classroom detection applies to every book, so the walk now runs for all of them.
         ⚠️ **Still a cap, not a search** — a 286-chapter book must never be walked for a
         notice that lives in the front matter or nowhere. `CLASSROOM_NOTICE` matches on
         the two phrases that carry the meaning rather than the whole sentence, which is
         written fresh per book.

         **New field: `Prepared by`**, autofilled from Gutenberg's `Credits` row (*"An
         Anonymous Volunteer and David Widger"*, *"E-text prepared by …"*), scoped to the
         machine header because the word "Credits" appears in plenty of book prose.
         ⚠️ **Deliberately distinct from `Cleaned up by`.** Prepared by is whoever produced
         the SOURCE text — Gutenberg's transcribers and proofreaders. Cleaned up by is
         whoever did our classroom pass. Conflating them would credit volunteers for edits
         they did not make and hide the edits behind their names.

         **`Cleaned up by` is now a select** (`Claude` / `Jake Wilson` / Custom…) rather
         than free text. It defaults to Claude rather than being parsed out of the notice
         on the title page: Jake — *"the reality is that it's always been Claude"* — so
         parsing prose to recover a value we already know is machinery that can only
         sometimes be right. ⚠️ Both form-clear blocks had to move it out of the
         `.value = ''` loop, because that picks the blank option and leaves the custom
         input visible and still holding the previous book's text, which then wins on save.

         **The book dropdown flags `dedication`**, at Jake's request, on any book with
         `cleanedBy` set whose `rights` omits CC0 — which is exactly the backlog of
         already-cleaned Gutenberg books. ⚠️ **This is a proxy and the code says so.**
         What it would ideally check is whether the title page carries the dedication
         sentence, and that text is not in the book record; checking it properly would
         mean fetching chapter text for every book on every render of the dropdown, which
         is real money against the project's first priority. The sentence and the licence
         get fixed in the same pass, so the flag tracks the work.

         ⚠️ **A third bug in Round 7's own code, caught by the harness again.** The
         already-canonical short-circuit added in v3.26.0 returned before the classroom
         upgrade could run — so a book already stored as `Public domain (United States)`
         and since cleaned stayed unchanged. **That is Jake's entire backlog**, i.e. the
         one case that had to work. `metadata-map-test.mjs` v1.1.0 asserts it, along with
         the CC BY non-relicensing, and end-to-end against a purpose-built cleaned EPUB.

#### v3.26.0

Round 7 (Hammond). **The Source and License autofills had never once produced a
correct value, and three separate mechanisms were keeping it that way.**

         Reported by Jake: "every standard ebook fills in as a custom field
         (gutenberg), as does gutenberg. License fills in with a whole paragraph
         rather than just saying public domain." Measured before touching anything, by
         dumping `dc:rights` / `dc:source` / `dc:publisher` / `dc:identifier` from all
         24 EPUBs in `library/`: exactly **two** matched a dropdown option, and both
         were the test fixtures written to match. Nothing was malfunctioning. The
         mapping layer between EPUB metadata and the option lists was never written.

         **Source — precedence backwards.** `meta.source || meta.publisher` read
         `dc:source` first, but for Standard Ebooks `dc:source` is the *upstream
         transcription* (`https://www.gutenberg.org/ebooks/345`) while `dc:publisher`
         is `Standard Ebooks`. 17 of 23 books therefore put a Gutenberg URL into a
         field labelled "who produced this edition". Raw Gutenberg books have no
         `dc:publisher` at all and hit the same path. Global Grey missed on one word:
         `dc:publisher` is `Global Grey ebooks`, the option is `Global Grey`.

         **License — no normalisation.** Standard Ebooks' `dc:rights` is a 90-word
         statement; Gutenberg's is `Public domain in the USA.`; the option reads
         `Public domain (United States)`. Zero exact matches.

         Both now route through `canonicalSourceFrom()` and `canonicalRightsFrom()`,
         which take the select's **own option values** as `allowed` and can only return
         something already in that list — so `admin.html` stays the single source of
         truth and no mapping can outlive the option it names. Source uses a two-pass
         split: pass 1 asks who produced *this* edition (`dc:publisher`,
         `dc:identifier`), and only if that is silent does pass 2 fall back to
         `dc:source`. Unrecognised licence text is preserved verbatim in Custom…
         rather than guessed at, because a licence we cannot name is the one most
         likely to carry terms. A CC BY licence whose version has no option (CC BY 3.0)
         deliberately refuses to map rather than rounding to 4.0 and writing a false
         claim into Firestore.

         **New option, at Jake's direction:** `Public domain (United States) & CC0
         1.0`. Standard Ebooks' statement asserts both — the source text is believed US
         public domain, *and* SE's own editorial contributions are dedicated CC0 — in
         that order, which is the order the rights arose. Neither half obliges anyone
         to credit anybody, so this is a courtesy, not a duty.

         **Two more defects in the same block.** `reportMetadataMismatches()` compared
         the form's canonical value against the file's **raw** value, so on a book
         already fixed by hand it reported a mismatch and offered a button that put the
         paragraph *back* — the one panel designed to look authoritative was arguing the
         wrong value in, once per re-import. And the v3.20.0 attribution warning had
         **never been visible**: it wrote to `#autofill-status` and the summary `say()`
         in the same synchronous block overwrote it microseconds later. Dead since the
         day it shipped. It was also wrong to fire, triggering on any non-empty
         `dc:rights` — which Standard Ebooks always populates, so ~20 public-domain
         books. `CC BY*` is the only family that obliges credit. Status is now composed
         once, at the end, from a `notes` list, so a warning cannot be swallowed.

         **Origin URL, closing §4.2.** Jake: "gutenberg already includes its origin
         link on its license page." It does, in a block Gutenberg marks up for machines
         — `<div id="pg-machine-header">`, row `Other information and formats` — and
         `stripBoilerplate()` has been **deleting it on every import**, because
         `#pg-header` is on its removal list. The link was in the file, parsed into a
         DOM, and discarded a few hundred milliseconds before Jake typed it by hand.
         Now read before the strip, gated to Gutenberg books only (the 17 SE books pay
         nothing) and capped at three spine entries, so a 286-chapter book is not walked
         for something that lives in the front matter or nowhere. Verified identical in
         structure across all three Gutenberg books including the `.txt`-derived one.
         Falls back to deriving the ebook number from `dc:identifier`; both paths
         normalise to `https://www.gutenberg.org/ebooks/<id>`. For non-Gutenberg books
         Origin URL is filled from `dc:identifier`, which is the edition's own page.

         **Two bugs in this change were found by its own harness, not by reading.**
         `metadata-map-test.mjs` failed on first run: (1) all 17 Standard Ebooks were
         getting a *Gutenberg* origin, because SE cites Gutenberg as its own upstream
         and the gate matched `dc:source` — the identical edition-vs-upstream
         distinction the source mapper gets right, got wrong in the origin reader in
         the same sitting; (2) the two test fixtures mis-mapped to the combined SE
         value, because `CC0 1.0 Public Domain Dedication` mentions both — but "Public
         Domain Dedication" is *part of CC0's own name*, not a separate claim about the
         text. Fixed by an already-canonical short-circuit and by stripping CC0's brand
         phrase before testing for an independent public-domain assertion.

         Also `licence` → `license` in every user-visible string. British noun spelling,
         which is not a typo but is the wrong register for a Tennessee classroom.
         Comments are left alone deliberately.

#### v3.25.3 — v3.24.3 (transcribed from `admin.js`'s header, Round 7)

         ⚠️ **These five entries existed ONLY as the file's own header comment**, which
         is space-budgeted and was about to lose the oldest of them to make room. Round 7
         copied them here verbatim rather than let that happen. They are abbreviated
         because the header is abbreviated — **the header was the only record, so this is
         a transcription, not a reconstruction.** Nothing was inferred or filled in.

         **v3.25.3** — ⚠️ An overwrite replaced a hand-sourced cover with no prompt. Jake
         found a real jacket photograph for a Hancock title, re-uploaded the Gutenberg
         EPUB for its metadata, and the parse staged Gutenberg's generic placeholder over
         it; Upload All then wrote that to Storage. The cover was the most hand-made field
         on the screen and the only one with no protection. A file's cover is now only
         staged when the book has NONE; otherwise it is offered in the mismatch panel with
         both images side by side.

         **v3.25.2** — ⚠️ Data-loss guard. The overwrite file input and the mismatch panel
         both survived a change of book, so Jane Eyre could sit selected with a football
         book still loaded in "Overwrite Data with New EPUB" — and Process Overwrite reads
         the input, not the book. One click would have replaced Jane Eyre's chapters. The
         stale panel was the visible, harmless half; the loaded file was the dangerous
         half and predates the panel entirely.

         **v3.25.1** — Roman numerals survive title casing: "CHAPTER XIX" was becoming
         "Chapter Xix", mangling the whole contents of every Roman-numbered book.
         `stripLeadingOrdinal()` misses these because it needs text to REMAIN after the
         numeral. Restored only when the title is structural or is nothing but a numeral,
         so "THE MIX" and "I AM BORN" are untouched. Second bug found the same way:
         `stripLeadingOrdinal`'s `[IVXLCDM]+` class matched WORDS built from numeral
         letters, so "DID IT MATTER" lost its first word. Now validated. Also: the title
         page now counts as About, because that is where Jake credits the classroom
         edition and who prepared it.

         **v3.25.0** — Overwrite now fills blank metadata from the new EPUB, and reports
         disagreements. `autofillFromEpub()` only ran on the new-book path, so re-uploading
         — the one moment the file is in hand — ignored it. For books imported before the
         licence/source/archive/cleanedBy fields existed that meant typing all of it by
         hand, once per book. Safe because autofill writes into EMPTY fields only. Where
         BOTH are filled and they differ (an author spelled "Nesbitt" in the form and
         "Nesbit" in the file), the difference is shown with a per-field accept button
         rather than either value winning silently. Compared loosely, so case and
         punctuation do not nag.

         **v3.24.3** — The parse summary carried the same lie v3.24.2 fixed in the audit
         panel: "No character issues or language warnings found" when `langIssues` was
         already filtered by the approved list. Now names the hidden approvals.
         `ARCHIVE_BASE_DEFAULT` → `https://typethatbook.misterwilson.org/library`.

#### v3.24.2

Round 6 (Noiseless). **"No flagged language found" was answering a different question
than the one it appeared to answer.**

         `scanForLanguageIssues()` silently drops any match on this book's approved
         list, so a book with every flag approved reports zero issues — and the
         zero-issues branch rendered a green tick reading "No flagged language found".
         That reads as "this text is clean". It is not the same claim.

         Found the honest way: Jake approved "queer" and "gaily" on a book whose upload
         then failed for an unrelated reason (v3.24.1), re-ran the audit on the next
         attempt, and got a clean bill of health on text he knew contained both. He
         reasonably assumed the approvals had been forgotten. They had not — they were
         in localStorage, doing precisely their job, invisibly.

         Compounding it: the approved-word list and its "Clear all" link were rendered
         ONLY in the has-issues branch. Once approvals suppressed every warning the
         state was both invisible and unreachable from the UI, with no way back short
         of devtools. `wireClearApprovals()` is now factored out and called from both
         branches.

         The message now reads "No UNAPPROVED language found", names the approved
         words, keeps Clear all reachable, and states plainly that approvals are
         per-browser and are not part of the book record.

         ⚠️ **The underlying design issue is unchanged and is now recorded in HANDOFF
         §4.2:** approvals live in `localStorage` under `ttb_approved_lang_{bookId}`,
         not on the book document. They do not travel to another device, they are not
         visible to anyone else, and a browser reset loses the entire review pass.

         Also: ARCHIVE_BASE_DEFAULT corrected to
         `https://typethatbook.misterwilson.org/library`.


#### v3.24.1

Round 6 (Noiseless). **⚠️ ADDING A NEW BOOK WAS IMPOSSIBLE. Found by Jake's console,
not by me.**

         `uploadAllBtn.onclick` called `val('active-book-title')`. `val` was declared
         `const` INSIDE `readBookMetadataForm()` — a different function — so the call
         was a ReferenceError. It sits in the ELSE branch of the overwrite check, the
         one that runs only for a book that does not exist yet; the `alreadyExists`
         branch reads `bookTitlesMap` and was fine.

         So re-uploading an existing book worked perfectly and adding a new one died
         before writing a single document. Broken since v3.23.0, when that confirm
         was introduced, and completely hidden by an already-imported library where
         every upload is an overwrite. Safari names it ("Can't find variable: val");
         Chrome buries it in an unhandled rejection, which is why it went unreported
         for three versions.

         `val()` hoisted to module scope. Also corrected ARCHIVE_BASE_DEFAULT to
         `https://www.misterwilson.org/library`.

#### v3.24.0

Round 6 (Noiseless). **Two import fixes.**

         **(1) The metadata autofill was being erased one click after it ran.**
         `autofillFromEpub()` fires on the file input's `change` event, so the fields
         are populated before Parse is ever clicked. v3.23.0 then added a clear of
         genre, ages, protagonist, source, licence, archive, cleanedby and origin, so
         a second import could not inherit the first book's tags — a correct fix in
         the wrong order. It wiped exactly what autofill had just written. The
         guarded re-fill higher up could not save it: that only fires when the id or
         title is blank, and autofill had filled those too.

         Since v3.23.0, every new-book import silently lost every field except title,
         author and cover — which survive only because they live outside the cleared
         set. It presents as "the importer never read the metadata", which is the
         opposite of the truth. Autofill now re-runs after the clear; it is safe to
         call twice because it only ever writes into an empty field.

         **(2) Archive URL fills from the picked file's name** against
         ARCHIVE_BASE_DEFAULT, overridable at runtime via `window.TTB_ARCHIVE_BASE`.
         Jake asked for this and it was lost across a handoff.


#### v3.23.3

Round 6 (Noiseless). **One comment, corrected — but the comment was load-bearing
misinformation.**

         The AUTH block opened with "Staff identity from Auth custom claims (see
         firestore.rules)". Four lines below it, the code's own comment said the
         opposite: "the role comes from staff/{uid}, NOT from Auth custom claims."
         The code does the latter. Two comments, four lines apart, in direct
         contradiction.

         Claims were the Round 1 design. `firestore.rules` v2.0.0 reversed it, and
         the reversal is permanent for a structural reason: claims can only be
         written by the Admin SDK, which needs a Cloud Functions deploy, which needs
         a terminal — and this project deploys by uploading files in a browser.

         Worth naming rather than silently deleting, because the same confusion is
         why `firestore-rules.test.mjs` seeds roles as token claims and has never
         matched the rules it tests. Round 6 recovered `MULTITENANCY.md`, the
         document that specifies the claims model, which makes the stale wording
         traceable to a source instead of mysterious. See that file's header box.


#### v3.23.2

Round 6 (Noiseless). **Header refresh and the admin.html title. No behaviour
change beyond one line.**

         The header's entry list stopped at v3.18.4 while ADMIN_VERSION read
         3.23.1 — NINE releases absent from the file that implements them,
         including Delete Book, Upload All's orphan pruning, the attribution
         fields and the entire About system. versions.js's drift check compares the
         first v<semver> in the leading comment against the constant, and the top
         line was right, so the check passed while the history below it was nine
         versions out of date. Refreshed from this document and trimmed to budget.

         admin.html's `<title>` was hardcoded — HANDOFF §4.1's first open item, and
         the field that read v3.3.0 for nineteen minor versions. admin.js now sets
         document.title from ADMIN_VERSION on load, so the tab title cannot drift
         again; the static title in the HTML is reduced to a labelled pre-JS
         fallback rather than a second source of truth.


⚠️ **Versioning note.** v3.12.0 through v3.18.0 were bumped as MINOR versions and
most of them were straight bug fixes that should have been PATCH. Jake caught it:
"We haven't added any features in a couple of turns — just tweaked what's already
there." He's right, and six inflated versions in a row makes the number stop
carrying information. Corrected going forward: a bug fix is x.y.**Z**; a minor
bump means a new capability actually arrived. Past numbers are left alone because
some of those files are already deployed and rewriting history would make the
CHANGELOG disagree with what is running.

By that standard: v3.17.0 (sort staged chapters) and v3.18.0 (re-entrancy guard)
should have been v3.16.1 and v3.16.2.

⚠️ And then the very next release broke the rule again. It shipped as v3.19.0 on
the grounds that "Start another book" was a new control — but the whole release
was fixing "there is no way to clear the create form," and a second path to a
reset that was supposed to work is a fix, not a feature. Jake caught that too,
one turn after catching the first one. Renumbered to **v3.18.1**. Recorded here
rather than quietly corrected, because stating a standard and then exempting
yourself from it in the same message is the more instructive failure.

#### v3.23.1

Round 5 (Mignon). "Cleaned up with" → **"Cleaned up by"**. Jake's suggestion, and
the right one: the shorter label stops the circled-i hint wrapping to a second line,
and "by" is what the field actually means.

#### v3.23.0

Round 5 (Mignon). Four things, all from Jake using the panel rather than reading it.

         1. DELETE BOOK. There was no way to remove a book from this panel at all;
            the only route was the Firebase console. Typed confirmation rather than
            an OK button, because confirm() is one careless Return from gone and this
            loops over every chapter document. Counts the chapters BEFORE asking so
            the number in the prompt is a fact. Chapters are deleted before the book
            record: a half-failure then leaves a visibly broken book that re-uploading
            fixes, where the other order leaves an invisible pile of orphans.
            ⚠️ Does NOT delete users/{uid}/progress/{bookId} — those live under each
            student and this panel cannot enumerate them safely. They become orphans
            pointing at nothing, which is harmless and recoverable. The prompt says
            plainly that a student mid-book loses their place and that their typing
            history does not. The cover stays in Storage and the success message says
            where it is.
         2. A NEW BOOK NO LONGER INHERITS THE LAST ONE'S TAGS. autofillFromEpub()
            only fills a field that is EMPTY — deliberately, so it cannot argue with
            something typed by hand — but nothing cleared those fields between books.
            So importing a second EPUB in one session kept the first one's genre,
            ages and protagonist and the autofill politely declined to correct them.
            That is why the Flat Edition arrived tagged **Adventure** when its
            dc:subject says Humor: left over from the book before it. Only the
            NEW-book path clears; the overwrite path must keep the metadata it is
            about to re-save.
         3. "Overwrite <id>?" ON A BOOK THAT DOES NOT EXIST YET. The id exists as a
            variable long before it exists as a document, so the very first upload of
            every book asked about overwriting nothing. Now asks "Create X with N
            chapters?" or names the actual existing book it is about to replace.
            Training someone to click through a warning is how the real one gets
            clicked through too.
         4. ORIGIN URL, beside Archive URL as Jake asked. Archive is his copy; Origin
            is upstream. Both, because the provenance should survive whichever host
            disappears first — and because with several instances doing text passes,
            knowing which edition was cleaned matters as much as who cleaned it.

#### v3.22.1 (admin.html only)

Round 5 (Mignon). **Layout, no functionality.** Jake's screenshot made the case
better than any argument: the metadata block had become ONE row of nine columns,
each with a hint paragraph printed underneath, several of them taller than the input
they described. The inputs were squeezed to roughly six characters wide and the
licence hint ran to fourteen lines.

         Two rows now — identity/tagging on the first, provenance on the second —
         with the cover in its own fixed 120px column to the right of both, so the
         cover cannot steal width from eight inputs and eight inputs cannot squash
         the cover. Stacks below 900px.

         Hints became title="" tooltips on a circled i. Same words, on hover, zero
         vertical space.

         FRONT/BODY/BACK and EDIT were the SAME BLUE, sitting adjacent, doing very
         different things — one reclassifies a page, the other opens its text. The
         matter toggle is amber now (the colour the untagged dot already uses for "a
         judgement call") and About is green when on.

         ⚠️ admin.js IS UNCHANGED, which was the point — Jake needed to run the
         import test while this was being written. Verified: all 14 metadata element
         ids present, no duplicates, HTML balanced, and the set of ids admin.js
         expects but admin.html lacks went from 27 to 23 with NO new entries. The
         four that disappeared are the fields v3.20.0 and v3.21.0 added, which is
         the first time the panel has actually contained them.

         Also set the hardcoded page title to v3.22.1. It had said v3.3.0 since
         admin.js was at 3.3.0 — nineteen minor versions ago. admin.html still has no
         version constant of its own; that is a separate job.

#### v3.22.0

Round 5 (Mignon). Upload All PRUNES orphaned chapter documents. It wrote the
chapters it had and never removed ones it did not, which was survivable while ids
were stable and is not now that v3.18.5's Fix C renumbers the Gutenberg books.

         Re-importing Toby Tyler, whose chapters move from 3–22 to 1–20, would have
         left chapter_21 and chapter_22 in the subcollection permanently: readable,
         billable, and loadable by any student whose stored progress still pointed at
         them. Deliberately runs AFTER the book document is written, so a failed book
         write leaves the old chapters intact rather than deleting content the new
         list never replaced. Non-fatal on error and reported in the completion line.

         ⚠️ There is still NO delete-a-whole-book function in this panel. Overwrite
         is the supported path and is now safe; deleting a book means the Firebase
         console.

#### v3.21.0

Round 5 (Mignon). **"About this book."** Jake's question — if nobody can SEE that
the rules are followed, are they followed? — turned out to have a smaller answer
than it felt: the standard is discoverable, not unavoidable, and a licence URI is
sufficient. What was actually missing was the copyright notice, because the
workflow deleted it.

         `about` is a new boolean on each chapter, ORTHOGONAL to `matter`. matter
         says whether a page is typeable; about says whether it is part of the
         credits; those cross. A chapter is typeable and not credits. A colophon is
         credits and not typeable. An author's real preface is neither. Collapsing
         them into one field is the mistake — so this is a second flag, and the
         About view renders EVERY chapter carrying it in id order. Standard Ebooks'
         colophon AND uncopyright both appear with nothing special-cased.

         Auto-set on import from filename and epub:type (imprint, copyright,
         uncopyright, colophon, licence, rights), and only ever for non-body
         documents — a chapter is never credits whatever it is called. Toggled per
         row with an ℹ button that appears ONLY on non-body rows, so a 31-chapter
         novel grows four buttons, not thirty-five.

         ⚠️ ALSO FIXES A SILENT DATA LOSS. Open Book's chapter push never carried
         `matter`, so opening a book and re-uploading it reset every front and back
         matter document to 'body' — classification was only ever correct on the
         FIRST import, and the About flag would have evaporated on the second. Both
         now restore from the stored chapter list.

         Source and Licence became dropdowns sharing readSelectOrCustom /
         writeSelectOrCustom, generalised from readGenreField — which existed
         because Upload All once stored the literal string "__custom__". Three
         fields with that shape means one reader, not three chances to repeat it.
         New Archive URL (provenance, not compliance) and "Cleaned up with" fields.

         THE DOT NOW NAMES WHAT IS MISSING. v3.7.0 checked age alone; it now checks
         age, cover, licence and about, and prints "· needs: cover, licence" beside
         the title. A hollow dot on forty books says there is work without saying
         what, which is how the age backlog sat. '' for licence now means "not
         decided", because public domain is an explicit dropdown choice rather than
         an absence.

#### v3.20.0

Round 5 (Mignon). **Attribution fields.** Prompted by Jake asking where the credit
for a Creative Commons book is supposed to go. Forty public domain books needed
none of this; the first CC book needs it as a condition of use, and the schema had
nowhere to put it.

         Two fields, Source and Licence/rights, because Creative Commons' own TASL
         formula is Title-Author-Source-Licence and the first two are already on
         the card. Both auto-fill from the EPUB — dc:rights for the licence,
         dc:source then dc:publisher for the edition — so the one field with a legal
         obligation attached is populated before Jake types anything. When a licence
         IS found the autofill status goes amber and says so, because it changes what
         has to appear on the library card and is easy to scroll past.
         Blank is written as '' rather than omitted, so clearing a field can clear a
         stored value (§A.14).

         ⚠️ Attribution belongs on the CARD, NOT IN THE TYPED TEXT. A student meets
         and chooses the book on the card, which is what "a manner reasonable to the
         medium" asks for. Putting it in the typing stream would make a child type
         the credit as prose and corrupt the very work being credited.

         Also retired the "multiple" protagonist option. It was a synonym for
         "ensemble" and having both split the student age/gender filter's results
         across two values for one concept.

#### v3.19.2

Round 5 (Mignon). Eleven more names in MATTER_FILE_NAMES, found by importing a real
book rather than by reading code: Augie and the Green Knight ships an
acknowledgements page, and v3.18.4's filename rescue had no entry for it, so it
displayed as "Front matter 1". Added acknowledgements/acknowledgments, foreword,
afterword, prologue, epilogue, glossary, bibliography, notes, errata, imprimatur.

#### v3.19.1

Round 5 (Mignon). Each chapter in the book document now carries its `matter`
class. bodyChapters has been written since v3.18.x with **no consumer**, and this
is why: a reader could see how many body chapters there were but not WHICH ones,
so it could not turn that number into a position. chapterMeta was `{id, title}`.

         ⚠️ Old book documents lack the field. index.html v3.3.1 falls back
         accordingly; re-upload a book to populate it.

#### v3.19.0

Round 5 (Mignon). Prompted by Jake asking whether the importer deletes anything.
It does not — but checking the answer turned up the reason that mattered.

         1. RELABEL, DON'T DELETE. Every matter class in this file is a GUESS: a
            filename pattern, an epub:type, a heading shape, or v3.18.5's
            leading-matter test. The staging row offered Merge, Split, Edit and
            Del but NO WAY TO SAY "that IS a chapter" — so the only remedy for a
            misclassified chapter one was to delete it, which is the opposite of
            what anyone wanted. New Body/Front/Back button cycles the class,
            re-derives every id, and reports the new body count. The badge tooltip
            already showed matterWhy; now the verdict can be overruled.
            This is what makes v3.18.5's three uncertain books (Oz_g, Scranton
            Chums, Camp Fire Girls) a one-click correction rather than a reason to
            distrust the whole fix.
         2. DELETING A CHAPTER NO LONGER FLATTENS EVERY ID. §B.13 item 4, open
            since v3.14.0. Three sites — Delete, Merge and Split — did
            `stagedChapters.forEach((ch, i) => ch.id = i + 1)`, which turns Heidi's
            1.01–2.09 into 1–22 and collapses front matter's 0.x and back matter's
            900.x into body positions. All three now call assignChapterIds(), which
            is the function that knows about parts and matter classes.
            ⚠️ These two fixes had to ship together: the relabel button is only
            useful if re-deriving ids is correct, and editing the staged list is
            exactly the workflow that trips the flattening bug.

#### v3.18.5

Round 5 (Mignon). **Fix C — front matter hiding inside a bodymatter file.**
Measured across Jake's full 42-book library, not two examples.

         classifyDocument() classifies a whole spine FILE; the TOC route then
         splits that file into units and every unit inherits the file's class. So
         a title page, contents list, dedication or e-text credit sharing a file
         with chapter one all became BODY chapters. This hit 9 of the 11 Gutenberg
         books and pushed real chapter numbering out by 1 to 4 — a kid told to
         type chapter 1 of The Crimson Sweater got "E-text prepared by David
         Edwards, Graeme Mackreth…". Reclassified as FRONT, never deleted: §B.7
         keeps front matter visible and labelled, so Baum's real Introduction
         stays available, just not as chapter 2.

         Signals, in order: a front-matter title vocabulary; a publisher/credit
         pattern; the heading equalling dc:title or being its leading words; the
         heading equalling dc:creator; stranded subtitle debris ("OR"); and a
         narrow dedication pattern. ⚠️ ONLY RUNS BEFORE THE FIRST REAL CHAPTER —
         the first body unit that does not match switches the filter off for the
         rest of the book, so nothing after chapter one can be touched.

         ⚠️ The dc:title test is ONE-DIRECTIONAL by design. Also testing
         heading.startsWith(dc:title) would fire on any book whose title is a
         short name its chapters reuse — dc:title "Heidi" would have swallowed a
         chapter called "Heidi Goes to the Mountain".

         RESULT: 33 of 42 books unchanged in body count. 9 changed, all Gutenberg.
         Five land exactly on canonical — Dracula 27, Toby Tyler 20, Rebecca 31,
         Outdoor Girls 25, HS Left End 25 — and Crimson Sweater's 27 matches
         Jake's own corrected count.

         ⚠️ THREE NEED A HUMAN EYE BEFORE THIS IS TRUSTED: Wizard of Oz_g lands on
         23 against a canonical 24, Scranton Chums on 19 against Jake's 20, Camp
         Fire Girls on 12 against Jake's 13. All three may be over-removing by one.
         The suspected cause is the dc:title test: Gutenberg often repeats the book
         title as an <h1> directly above chapter one IN THE SAME UNIT, so
         reclassifying that heading can take chapter one's paragraphs with it.
         Verify against those three before relying on Fix C.

#### v3.18.4

Round 5 (Mignon). Two importer fixes aimed at the non-Standard-Ebooks sources,
each measured against all eight of Jake's real EPUBs BEFORE shipping. Combined
they change 9 chapters — every one of them front or back matter — and move **no
body chapter's id on any book**, which is the §B.7 invariant that keeps a
student's stored chapter pointer where it is.

         1. FRONT MATTER CANNOT FOLLOW BODY MATTER. Toby Tyler's final spine file
            — the Gutenberg licence: zero paragraphs, no heading, no keyword in
            its filename — classified as 'front', which gave it id 0.2 and
            therefore SORTED IT TO POSITION 2 OF THE BOOK. A document that appears
            after the story has started is not front matter by definition,
            whatever its shape looks like, so `seenBodyMatter` reclassifies it as
            back. Fires exactly once across the eight books: on the one file that
            had the bug.
         2. A NON-CHAPTER IS NEVER TITLED "Chapter N". composeChapterTitle() falls
            back to the running counter for any document without a usable heading,
            regardless of kind — so Gatsby's dedication.xhtml was "Chapter 3" and
            Alice's frontispiece.xhtml was "Chapter 4", numbers that were not even
            those items' ids, sitting in the staging list beside real chapters.
            §B.7 keeps front matter visible and labelled rather than hidden, which
            only works if the label is true. Named from the filename now
            (dedication → Dedication, loi → List of Illustrations), falling back
            to "Front matter N" / "Back matter N" for the opaque names Global Grey
            and some Gutenberg builds use (index_split_001). Only consulted when
            the old code produced a bare "Chapter N", so a real title is never
            overwritten.

         ⚠️ STILL OPEN, deliberately: Toby Tyler's title block and table of
         contents become BODY chapters 1 and 2, pushing its 20 real chapters to
         3–22. classifyDocument() classifies a whole spine FILE, and the TOC route
         then splits that file into units which all inherit 'body' — so
         front-matter units INSIDE a bodymatter file are invisible to the
         classifier. Fixing it needs per-unit classification against a title
         vocabulary, and tuning a vocabulary on two examples is how you overfit.
         Waiting on the full corpus.

#### v3.18.3

Round 5 (Mignon). **The EPUB cover bug**, plus four defects found on the same
path while proving it.

         THE BUG. JSZip's `.async("blob")` builds its Blob with an EMPTY type —
         `""`, hardcoded, jszip/lib/zipObject.js:65. Firebase's uploadBytes()
         then falls through `metadata.contentType || blob.type ||
         'application/octet-stream'` and stored every EPUB-extracted cover as
         application/octet-stream. storage.rules v2.0.0 required
         `contentType.matches('image/.*')`, which that never satisfies — so every
         cover from an EPUB was denied with storage/unauthorized while every
         cover chosen by hand sailed through, because the file picker hands over
         a File carrying a real image/jpeg. That single difference is why this
         presented as an EPUB problem rather than a permissions one. It had been
         diagnosed once as an AVIF mapping issue, which was the wrong half: the
         format is irrelevant, the type is gone before anyone looks at it.
         Confirmed against Jake's Northanger Abbey failure and his report that
         manual uploads worked — those two facts identify the failing clause by
         elimination, since nothing about identity can tell the paths apart.

         Fixed at the source: sniffImageType() reads magic bytes (JPEG, PNG,
         GIF, WEBP, BMP, AVIF, HEIC, and SVG by tag), the Blob is rebuilt
         carrying that type so the preview is honest too, and the type is passed
         explicitly to uploadBytes. uploadCover() now REFUSES a blob with no
         image type rather than uploading something that stores as octet-stream
         and fails to render for reasons nobody connects back to it.

         1. DETECTION DID NOT CHECK THE MEDIA TYPE. Methods 1 and 2 accepted
            whatever the manifest pointed at. Standard Ebooks points
            `properties="cover-image"` at `images/cover.svg` — a WRAPPER whose
            only content is an <image> referencing the real raster. An SVG in an
            <img> tag runs in secure static mode and cannot load external
            resources, so that wrapper is a permanently blank cover. All three
            methods are type-checked now, and when the chosen cover is an SVG the
            raster inside it is read out of the wrapper and preferred; failing
            that, a cover-ish raster sibling; failing that the SVG is kept and
            flagged as probably blank.
         2. PERCENT-ENCODED HREFS WERE NEVER DECODED. `decodeURIComponent`
            appeared nowhere in the file, so `images/cover%20art.jpg` never
            matched the zip entry `images/cover art.jpg`. New zipEntry() helper
            tries the raw name first (a zip entry may legally contain a literal
            %) then the decoded one, and is used for cover, spine and nav.
         3. A MISSING SPINE FILE KILLED THE WHOLE IMPORT ANONYMOUSLY. It was
            `zip.file(p).async(...)`, which throws on null with a TypeError
            naming nothing. Now the file is named on screen, counted, and costs
            one chapter instead of the book — partial-and-labelled beats nothing.
         4. THE PARSE SUMMARY NEVER MENTIONED THE COVER. It reported chapters,
            splits, paragraph reconciliation and language warnings and was silent
            about the cover in both directions, so a silent extraction failure
            looked exactly like success. The one message it did write was
            overwritten unconditionally. The cover is now named in every outcome,
            with its content type, and both save paths name it on success too —
            §B.9's rule finally applied to the parse.
         5. parseEpubFile() HAD NO RE-ENTRANCY GUARD, despite §B.9 stating the
            rule that would have caught it. It opens with `stagedChapters = []`,
            is reachable from two file inputs, and nulls stagedCoverBlob several
            awaits in. Dropped rather than queued — the opposite of flushAll(),
            because a second parse of a file picker is a double-click with no
            work worth keeping. Released in a finally.
         6. THE INLINE SAVE MESSAGE COULD NOT GO AWAY. `save-title-status` was
            written in one place and cleared in none, so a green "✓ Saved ·
            genre: Horror · cover saved" from one book sat beside the NEXT book's
            form while the top of the page showed that book's COVER FAILED. The
            message was accurate about the book it was written for — which is
            §B.9 in mirror image, a success reported about the wrong SUBJECT
            rather than a failure in the wrong PLACE, and it cost real trust in a
            message that was telling the truth. Cleared on book change, Open
            Book, EPUB parse and Upload All.

         Verified by a rebuilt §B.7-style harness (cover-harness.mjs) that lifts
         sniffImageType(), zipEntry() and resolvePath() out of this file by
         brace-matching and replays them against ten synthetic EPUBs modelled on
         the real structures: SE with an SVG wrapper over AVIF, SE with a dangling
         wrapper reference, a wrapper with no raster at all, Gutenberg with a
         percent-encoded href, EPUB 2 <meta name="cover">, a meta pointing at the
         cover PAGE, a manifest that lies about the format, a declared cover
         absent from the zip, non-image bytes, and no cover at all. Every case
         resolves to the right file with the right type, and every warning fires
         exactly when it should.

#### v3.18.2

⚠️ **This entry was reconstructed in Round 5.** v3.18.2 shipped, is the version in
the repo, and is documented in the file header — but it was never added here, so
the CHANGELOG jumped from v3.18.1 straight to v3.18.3 and this file's own
"currently vX" line still said v3.18.1. Recorded from the header rather than left
as a hole.

         A failed cover upload is no longer invisible. uploadCover() reported its
         errors to the status bar at the TOP of the page — roughly seventy lines of
         markup above the button that triggered it, and reliably scrolled out of
         view — while the inline message beside Save Metadata said "✓ Saved",
         because the Firestore write DID succeed and only the cover did not. So a
         failed cover looked exactly like a successful save, and two books went up
         with no cover before anyone noticed. Save Metadata now refuses to write at
         all if the cover fails, uploadCover() returns a result rather than a
         URL-or-null so callers cannot swallow the error, and both paths name
         Firebase STORAGE rules specifically — which are separate from
         firestore.rules and had never existed anywhere in this repo.

         ⚠️ This fix is what made Round 5's diagnosis possible: it is the error
         message in Jake's Northanger Abbey screenshot. The defect it fixed was
         real, but it was the REPORTING of the cover failure, not the cause — see
         v3.18.3.

#### v3.18.1

         Two ways back to an empty create form, because there were none. Also
         paired with admin.html — the EPUB picker now sits ABOVE the three
         fields it auto-fills, since asking for them first was asking a
         question the next control answers.

         1. "Start another book" clears the form AND the staging state. Not
            just the visible inputs: stagedChapters, stagedFromDB, activeBookId,
            the cover blob, the audit panels. A blank form sitting over a
            populated stagedChapters is the setup for the worst bug available
            in this panel — clear the fields, parse book B, and Upload All
            writes B's chapters under book A's id.
         2. ⚠️ THE DROPDOWN'S OWN RESET WAS DEAD CODE. bookSelect.onchange has
            always cleared the new-book fields, and it never ran after an
            upload. loadBookList(false) silently restores whatever was selected
            before, and during a new-book upload that is "__NEW__" — so the
            picker was ALREADY on "Create New Book...", re-picking it changed
            no value, and no change event fired. Jake's screenshots showed
            turn-of-the-screw / The Turn of the Screw / Henry James still in the
            form while the file input held a different book.
            After an upload the picker now points at the book that was just
            created. That makes it honest about what exists, and makes "Create
            New Book..." a genuine change next time so its reset fires.
            ⚠️ Set SILENTLY — never dispatchEvent('change') there. onchange
            hides the staging area and reassigns activeBookId, which would throw
            away chapters that were just uploaded and are still worth auditing.
            Same trap documented on loadBookList's selectFirst parameter.
         3. onchange never cleared new-book-author, which has been auto-filled
            from <dc:creator> since v3.14.0, so the previous book's author sat
            in the form for the next one.

#### v3.18.0

         RE-ENTRANCY GUARD ON OPEN BOOK — the actual cause of the scrambled
         staging list, found by taking the numbers seriously instead of
         theorising about the code a fourth time.

         Loading a book is one sequential round trip per chapter — 13 for Tom
         Sawyer Abroad, 284 for Aesop — so there is plenty of time to click the
         button again mid-load. Both handlers then reset `stagedChapters = []`
         and push into the same array as their awaits resolve: the second reset
         discards what the first had collected, and the two loops interleave
         from wherever each had reached.

         The reported order was 4, 5, 1, 6, 2, 7, 3, 8. That is not random —
         it is (4,5,6,7,8) interleaved with (1,2,3), one run continuing while
         another started over. Reconstructed step by step it matches digit for
         digit. The stored `chapters` array was perfectly sequential the whole
         time, which is why "Repair Chapter Order" correctly reported clean and
         why no data was ever at risk.

         ⚠️ Third instance of this bug class in the project, after game.js
         flushAll() (duplicate typing_sessions, double-counted minutes in
         teacher reports) and learn.js flushStats(). The shared shape: an async
         handler that resets module state before its first await. Grep for
         `= []` or `= {}` at the top of an async function and ask what happens
         if it runs twice.

         Guard released in a `finally` so a failed load cannot leave the button
         permanently disabled.

#### v3.17.0

         stagedChapters is now sorted by chapter id after both load and parse.
         Del, Merge ↓ and Split all operate on array INDICES and all three end
         with `stagedChapters.forEach((ch, i) => ch.id = i + 1)`, so an
         out-of-order array was not cosmetic: one Del click would have
         rewritten every id from the wrong positions, and Merge would have
         merged two chapters that only looked adjacent. Sorting the array
         rather than the render is deliberate — sorting only the render would
         have fixed the appearance and left the index operations still reaching
         for the wrong rows.

         ⚠️ STILL OPEN: that renumber flattens part-aware ids. Delete one
         chapter from Heidi and 1.01-2.09 becomes 1-22. Needs the part scheme
         threaded through all three handlers. Avoid Del/Merge/Split on a
         multi-part book until then.

#### v3.16.0

         Chapter titles are tidied on import. Project Gutenberg headings arrive
         as "I. TOBY'S INTRODUCTION TO THE CIRCUS"; the number is already the
         document id, and shouting is harder to scan than mixed case, which is
         the one job a chapter list has.

         stripLeadingOrdinal() removes exactly one leading ordinal, and only
         when text remains behind. ⚠️ The trap is "I AM BORN": "I" is both a
         Roman numeral and an English word, so a bare-numeral rule turns David
         Copperfield's first chapter into "Am Born". A single-character numeral
         is therefore stripped only when punctuation follows it — that is what
         distinguishes an ordinal from a pronoun. "CHAPTER I. I AM BORN" strips
         one ordinal and correctly yields "I Am Born".

         toTitleCase() runs ONLY when a title is at least 90% uppercase. A
         mixed-case title was set deliberately and is left byte-identical —
         "The Tale of Peter Rabbit" needs no help. Capitalisation happens after
         hyphens and slashes but never after an apostrophe, so TOBY'S becomes
         Toby's rather than Toby'S; these titles are full of possessives and
         that is the case a naive implementation always breaks.

         A bare ordinal passes through untouched, because Pride and Prejudice
         and Gatsby genuinely do not name their chapters and "II" is the best
         available title. 14/14 on a fixture set covering both directions of
         the "I Am Born" case.

#### v3.15.0

         1. ⚠️ parseFloat CANNOT COMPARE PART NUMBERS, AND EVERY SORT USED IT.
            parseFloat("1.10") is 1.1 — the SAME VALUE as parseFloat("1.1"). So
            1.1 and 1.10 were not merely misordered, they were
            indistinguishable, and 1.2 sorted after both: a two-part book came
            out 1.1, 1.10, 1.11, 1.2. A dotted id is not a number, it is a
            sequence of numbers, so chapterSortKey() splits on the dot and
            compareChapterIds() compares element-wise as integers. Both sort
            sites (Upload All, Repair Chapter Order) now use it.
            ⚠️ This fixes books ALREADY numbered by hand with no renumbering,
            so no student's stored chapter pointer moves. Running the existing
            "Repair Chapter Order" button on a multi-part book is now enough.
         2. New ids are also zero-padded, as a second line of defence for any
            naive numeric sort elsewhere. Width is taken from the largest part
            in the BOOK so every id in one book has the same shape — Heidi
            becomes 1.01-1.14 and 2.01-2.09, not a mix. A book whose largest
            part is under ten chapters stays unpadded (1.1-1.9), because there
            is nothing to disambiguate and the short form reads better.
         3. REPAIR TOOL: "Remove chapter titles from typed text". For books
            uploaded before v3.13.0, whose segment zero repeats the chapter
            title. Re-importing would fix it and cost the titles Jake typed by
            hand, renumber everything, and orphan student chapter pointers —
            this drops the duplicate first segment and nothing else. Titles and
            ids untouched. Previews every change and waits for confirmation,
            because a false positive would silently delete a real opening line;
            titlesMatch() compares on letters and digits only, and requires a
            whole-string match so a sentence that merely BEGINS with the title
            is never touched. Bumps contentVersion so students see it at once.

#### v3.14.0

         1. PART-AWARE NUMBERING. v3.13.0 numbered every body chapter 1..n,
            which is right for a novel and destructive for a book with internal
            divisions — it flattened Heidi's two parts, which Jake had
            hand-numbered 1.1-1.13 and 2.1-2.8, into a single run of 1-23.
            The signal was in the filenames all along: Standard Ebooks names a
            multi-part chapter `chapter-{part}-{n}.xhtml` and drops
            `part-1.xhtml` / `part-2.xhtml` in as dividers. Heidi now imports
            as 1.1-1.14 then 2.1-2.9; Pride and Prejudice, with no parts, is
            unchanged at 1-61. A book needs two or more distinct parts before
            the scheme engages, so single-part books cannot be affected.
            Position within a part is POSITIONAL, not the book's own ordinal —
            Heidi's chapter-2-1 is headed "XV" because that edition numbers
            straight through, but 2.1 is what Jake wants and what he had. One
            rule therefore covers both restart-at-1 and continue-from-14 books.
            Part divider files carry a heading and no prose, so they yield zero
            segments and drop out with no special case.
         2. METADATA AUTO-FILL. Every field the create form demanded was
            already in the EPUB. Confirmed across the 20 test books:
            <dc:title> 20/20, <dc:creator> 20/20, <dc:subject> in most. Picking
            a file now fills title, a slugified book id, author, and a genre
            guess from dc:subject. Nothing already typed is ever overwritten,
            and a metadata read that fails leaves the manual path untouched.
            ⚠️ Only the FILE is required to parse now. The old gate demanded id
            and title up front — which is why the author extraction that had
            existed inside parseEpubFile for versions never saved anyone any
            typing: you had to type the metadata to earn the right to press the
            button that read the metadata.

            Age range remains the one field that cannot be derived and still
            needs a human.

#### v3.13.0

         Ran the shipping import code against 20 real EPUBs in a Node harness
         (jszip + jsdom) rather than reasoning about it. Two bugs, both silent.

         1. EVERY SPINE DOCUMENT WAS BECOMING A NUMBERED CHAPTER. Standard
            Ebooks' `imprint.xhtml` — their publishing boilerplate — was
            chapter 2 of every book in the library, and `titlepage.xhtml` was
            chapter 1. That shifted the real chapters by a different amount per
            book: Pride and Prejudice's Chapter I sat at position 3, Gatsby's at
            5, Douglass's at 6. Aesop reported 289 fables instead of 284 for the
            same reason. classifyDocument() now reads epub:type
            (frontmatter/bodymatter/backmatter), which resolved 18 of the 20
            test books; the two Gutenberg files fall back to filename then
            shape. Counts now match the actual books — P&P 61, Gatsby 9,
            Alice 12, Wind in the Willows 12, Pinocchio 36, Douglass 11,
            Aesop 284.
         2. CHAPTER TITLES WERE BEING TYPED INSTEAD OF READ. Standard Ebooks
            marks a titled chapter as an <hgroup> holding the ordinal in the
            heading and THE TITLE IN A <p epub:type="title">. headingTextOf()
            only queried h1-h6, so it returned "II" and never saw "Old Tom and
            Nancy" — twelve of twenty books, every one of which Jake retyped by
            hand. And because the title was a <p>, querySelectorAll('p') swept
            it into the prose, making the chapter title SEGMENT ZERO of what
            students type. headingInfoOf() returns title, ordinal, and the
            elements to exclude; the caller honours that list. Pollyanna: 32
            titles read, 32 title paragraphs removed.

         Numbering (assignChapterIds): body chapters 1..n so chapter 1 is
         chapter 1; front matter 0.1, 0.2; back matter 900.1, 900.2 — high
         enough never to collide with the 1.1 / 2.1 convention for books with
         internal parts. Front and back matter are LABELLED in the staging
         list, not hidden; some of it is real prose worth typing (Aesop's
         Introduction, Douglass's Preface). `bodyChapters` is written to the
         book document separately from `totalChapters` so "finished the book"
         can be judged on the story — Jake's catch: keeping the colophon meant
         a student never got the completion celebration.

         ⚠️ Also fixed a bug introduced by v3.12.0's own paragraph
         reconciliation: it counted the deliberately-stripped title paragraphs
         as lost text, so Pinocchio would have warned "36 paragraphs did not
         reach any chapter" in amber on every import. Caught by the regression
         run, which is the check earning its keep.

#### v3.12.0

         1. contentVersion IS NOW WRITTEN. game.js has invalidated its cached
            chapter text on `books/{id}.contentVersion` since v3.4.0, and no
            version of this file had ever set it. The chapter cache therefore
            had only its expiry, so an edited chapter took up to seven days to
            reach a student. bumpContentVersion() is called from all seven
            paths that change chapter text. A failed bump is non-fatal on
            purpose — the chapter save it follows already succeeded.
         2. THE TOC IMPORTER WAS DROPPING PARAGRAPHS. In
            chapterUnitsFromToc(), `current` started null, so every <p> before
            the FIRST TOC anchor was skipped and never reached a chapter.
            Content between anchors was always safe; content after the last
            anchor was safe. The loss case was the run-up to anchor one — a
            dedication, an epigraph, a transcriber's note sharing a file with
            chapter I. Orphans are now prepended to the first unit rather than
            dropped, and if more than half a file's paragraphs fall outside
            the TOC the whole TOC route is declined as a bad map of that file.
         3. PARAGRAPH RECONCILIATION. Every import counts <p> elements seen
            per spine file against <p> elements actually placed into a
            chapter, and warns in amber on any shortfall. The importer will
            keep getting cleverer; this is what will say so when a clever
            change loses text.


admin.js v3.10.0

#### v3.10.0

ONE PASS PER BOOK. Two divergent copies of "write the book document"

         had drifted apart, so every book had to be visited twice and you had
         to know which button wrote which field.

         ROOT CAUSE of "Save Metadata loses the chapters": saveTitleBtn called
         loadBookList() to refresh the picker (added v3.6.0, well meant), and
         loadBookList ended with `selectedIndex = 1` + a synthetic change
         event. bookSelect.onchange hides the staging area AND reassigns
         activeBookId — to the FIRST book alphabetically, not the one being
         edited. So it didn't merely hide the chapters, it silently repointed
         the editor at a different book. loadBookList() now preserves the
         selection and takes an explicit flag before it fires onchange.

         Upload All was missing minAge/maxAge/protagonistGender entirely (my
         miss in 3.7.0 — I added them to Save Metadata only), read genre via
         .value instead of readGenreField() so "Custom..." stored the literal
         "__custom__", and still had the `if (author)` guards that v3.6.0
         removed from the other path. That genre read is the FOURTH instance
         of the read-the-field-properly bug HANDOFF §11 warned to look for.

         Both paths now share readBookMetadataForm(). One reader, one writer,
         no drift. Upload All writes chapters AND metadata, so a new book is
         finished in one pass.

         Also: find & replace across a staged book, with case preservation and
         automatic a/an correction. Built after doing 169 of them by hand in
         Aesop's Fables.
v3.9.0

#### v3.9.0

EPUB import: split multi-work spine files.

         The importer assumed one spine file == one chapter. Standard Ebooks
         (where most of this library comes from) puts every short work of a
         COLLECTION in a single XHTML file as sibling <article>/<section>
         elements — Aesop's Fables is 284 fables in one file. That imported as
         one 238KB "chapter" with 284 titles run together, and the alternative
         was splitting and naming 284 chapters by hand.
         findChapterUnits() now detects that shape and splits on it. Novels are
         unaffected: one heading per file means no split, and the old path runs.
         Also fixes a latent bug — title extraction used hTag.innerText, which
         is undefined on a DOMParser document in Firefox because innerText
         needs layout. Every imported title would have been blank there.
         Also: the seven period words previously held back are now flagged, at
         Jake's request. See the note above FLAGGED_WORD_GROUPS.review.
v3.8.0

#### v3.8.0

Language filter: regex + audit. The persistent "always flag these"

         list now accepts /…/ patterns like the free-text search already did,
         patterns are validated on entry AND defensively at scan time (one bad
         stored pattern used to be able to break every scan), and there is
         finally a way to SEE the effective list — built-in plus custom, with
         a live tester. FLAGGED_WORDS regrouped by category and substantially
         expanded for period literature; see the note above it.
         Also: book list CSV export + an on-page balance report, for checking
         the library's spread of genre / age / protagonist.
v3.7.0

#### v3.7.0

Book tags: target age range (minAge/maxAge) and protagonistGender on

         books/{id}. Written unconditionally by Save Metadata, same as author
         and genre — see the v3.6.0 note on `if (author)` silently keeping the
         old value when a field is blanked. Age is validated as a RANGE, not
         two independent numbers: half a range is a data bug, and min > max is
         silently unmatchable by the library's overlap test.
         The book picker now marks untagged books with a bullet so the tagging
         backlog is visible while working through it.
v3.6.0

---

## `index.js` (Cloud Functions)

Current: **v1.6.0**

#### v1.6.0

         1. DELETED ~360 LINES — the seven abandoned custom-claims functions
            (setStaffRole, setStaffReadScope, lookupStaffCandidate, listStaff,
            syncMyClaims, revokeStaffRole, resyncStaffClaims). No client called
            any of them and no security rule consulted the claims they wrote;
            admin.js v3.0.0 replaced the model with a staff/{uid} document read.
            ⚠️ Removed rather than left alone because dead code in an
            undeployable file is not harmless: syncMyClaims was callable by any
            signed-in user, and the header's "only generatePractice is deployed"
            was true only until someone ran `firebase deploy`, which would have
            shipped an access-control system the rules no longer read.
         2. The daily practice limit is now a TRANSACTION. It used to read the
            count, spend several seconds generating a paragraph, then write
            count + 1 — so two overlapping calls both read 2, both wrote 3, and
            the student got extra turns. The slot is reserved BEFORE generation,
            which means a failed generation costs one of the five. Deliberate:
            a limit that can be bypassed by causing failures is not a limit.
         3. A 429 NO LONGER FANS OUT. It used to fall through the whole
            six-model chain, so thirty students hitting the practice unlock at
            the same moment — they all start class together — became up to 180
            API calls, making the quota problem worse the harder it was hit. A
            429 now stops immediately with a friendly message. 5xx and 404 are
            per-model faults and still fall through.

         `package.json`: Node 18 (decommissioned for Cloud Functions deploys) →
         22, firebase-functions ^5 → ^6, firebase-admin ^12 → ^13.

---

## `learn.js`

Current: **v2.2.4**

#### v2.2.4

Round 6 (Noiseless). Goals-cache half of the class-assignment bug — see game.js
v3.14.0 for the full account, since the two files share the cache key and the defect.


#### v2.2.3

Round 6 (Noiseless). **`beginStep()` called a function that does not exist.**

         `if (!currentStep) { finishLesson(); return; }` — and there is no
         finishLesson() in learn.js, or in any other file in this repo. The
         completion path has always been finishStep() -> showLessonResultModal().

         The guard exists to catch currentStepIdx landing outside currentRuns, so
         it fired only in the situation it was written to rescue, and when it fired
         it threw a ReferenceError. The throw abandons beginStep() BEFORE the intro
         panel is hidden or the keyboard is wired, so the student is left on a dead
         drill screen with no modal, no error and no route back but the browser's
         Back button. Nothing is written, which means it is also invisible from the
         teacher side — the exact failure mode the Batch A/B instrumentation exists
         to eliminate.

         Reachable two ways, both real. The Game Genie's step jump calls
         beginStep(parseInt(select.value)) with no bounds check. And a saved run
         checkpoint outlives a lesson edit: re-chunking a five-run step into three
         leaves a resume pointing at run 4 of 3. startLesson() bounds-checks the
         resume it reads, but the checkpoint itself survives.

         Recovery is stopLesson(), not completion. `!currentStep` means the run list
         and the index disagree; grading a run that does not exist would write a
         score for work nobody did. clearRunPosition() goes with it so a stale
         checkpoint cannot bounce the student straight back out.

         Also in this release: the mid-drill resume condition read
         `!drillModal.classList.contains('hidden') === false`. That is CORRECT —
         unary ! binds tighter than ===, so it reduces to "the modal is hidden" —
         but it is shaped exactly like a typo, and the next person to touch it will
         "fix" it into its own negation. Rewritten as two named booleans, with
         equivalence checked across all four input combinations first.


#### v2.2.2

Round 5 (Mignon). Same Firefox Quick Find fix as game.js v3.9.3. handleDrillKey
is bound to #drill-keyboard, which is a **div** — a div absorbs nothing, so
Firefox was free to act on anything not cancelled, and lessons drill punctuation
on purpose.

#### v2.2.1

Round 5 (Mignon). flushStats()'s re-entrancy guard was `if`, which serialises
two callers and lets three or more overlap — the identical defect as game.js
v3.9.0, introduced in the same round by the same analogy that found the bug in
the first place. Now `while`. Verified by lifting the shipping function into a
harness at 2, 3, 6 and 12 concurrent callers: one inner run at a time, no
caller dropped. learn.js was never uploaded, so production was unaffected.

#### v2.2.0

The cost headline of the Round 4 audit. game.js had accumulated a caching
layer over several versions; learn.js never got any of it, and learn.js is
the page 6th and 7th graders open every day. A returning student cost ~5
reads in game.js and ~115 here, for the same ten minutes of typing.

         1. LESSONS CACHED, validated by getCountFromServer(). Firestore
            bills an aggregation at one read per up to 1000 matched index
            entries, so checking the cache costs ONE read instead of
            re-reading ~80 documents. A count catches added or removed
            lessons instantly; an edit to an existing lesson is caught by the
            4-hour TTL. That trade is deliberate and documented at the code.
         2. loadLessons() DOUBLE-FIRED ON MOST LOADS. The guard was
            `if (allLessons.length === 0) await loadLessons()` in the auth
            handler, with a fire-and-forget call at module load. Auth settles
            in ~200ms and the fetch takes ~300ms, so the guard tested a
            length that had not been populated yet and ran the biggest read
            in the app a second time. An in-flight promise is the only thing
            that closes that race; the old comment acknowledged it and the
            old guard did not.
         3. lessonProgress cached 8h, uid-namespaced, written through on
            every flush so the cache tracks what this tab already did.
         4. GOALS CACHED 24h, sharing game.js's exact ttb_goalsCache_v1 key,
            so a student who opens both pages in a day pays one read. An
            entry written by game.js lacks className and is treated as a miss
            rather than blanking the class banner for a day.
         5. pendingClassAssignments read SKIPPED when the student already has
            a class. It was firing on every login, for every student, to find
            nothing. loadGoals() now runs first so classInfo is populated in
            time to make that decision.
         6. flushStats() re-entrancy guard — same class of bug as game.js
            flushAll(), reachable from the timer, visibilitychange,
            beforeunload and walRecoverLearn().
         7. Hidden-tab flush floored at 60s. The run-position localStorage
            write still fires on every hide.

         All caches are uid-namespaced. A shared cart machine must never hand
         one student's progress to the next one who sits down.

learn.js — TypeThatBook School v2.1.0

#### v2.1.0

Batch B: run-level instrumentation. lessonProgress was written from one

         place (the final run's modal, grade != F), so a student stuck on run 2 of
         12 wrote nothing at all and showed in admin as "not started" — the exact
         failure the audit was about was the one the data couldn't show. Now every
         finished run records runAttempts/runFailures/furthestRunIdx/lastSeenAt.
         Writes are queued onto the existing coalesced flush rather than fired per
         run, so this costs no extra Firestore writes or reads. Also fixes
         timeSpentSeconds, which counted only the final run, and adds merge:true to
         saveProgress, which was replacing the whole document.

#### v2.0.0

MAJOR (signed off by Jake 2026-08-01). Lesson mechanics rebuilt after an

         audit found students stalling mid-curriculum and blaming their own typing.
         Full analysis in PEDAGOGY-AUDIT.md. Seven changes:
           1. STEPS ARE CHUNKED INTO RUNS. Six authored steps were longer than a
              10-minute class period at the pace needed to pass them (u6_l2 step 1:
              789 chars at a 20 WPM gate = 10.5 min of flawless typing). Chunking
              happens in the engine, so all 47 lessons are fixed with no data change.
           2. RUN POSITION IS PERSISTED (ttb_learnpos_v1). The old WAL saved stats
              only, so the bell erased the whole run — making any run longer than
              the time left in the period permanently unfinishable.
           3. KEY DRILLS ARE GRADED ON ACCURACY ONLY. Speed on random letter groups
              is not a meaningful measure, and gating it made the new-key drill the
              hardest thing in its own lesson.
           4. WPM IS NET. chars++ ran before the correct/incorrect branch, so errors
              inflated reported speed — three deliberate mistakes could turn a
              failing 14 WPM perfect run into a passing 15 WPM one.
           5. THE GRADED CLOCK PAUSES ON IDLE. It previously ran regardless, so an
              interruption could put the gate out of reach and the app would then
              tell the student to type faster.
           6. C ADVANCES, AND A FAILED RUN RETRIES THAT RUN. Missing the gate on the
              last step used to replay the entire lesson including the intro.
           7. A🔥 IS REACHABLE — a clean run on drills, 1.5× (not 2×) on prose.
         Removed: DRILL_STOP_TIME_THRESHOLD, which did not do what it claimed.
NOTE: the authoritative version is LEARN_VERSION below, not this comment. An
      earlier header claimed v1.0.0 while the constant read 1.6.3; the
      constant was right. This file's real lineage is 1.6.x → 1.7.0.

#### v1.7.1

applyPendingClassAssignment now stamps schoolId alongside classId.

         Without it a student had a class but no building, which made them
         invisible to their own teacher under the new security rules.

#### v1.7.0

Write reduction to match game.js v3.4.0. saveStats() fired on every

         completed lesson step and wrote two documents each time (~20-40
         writes per student per block). Now backed by a localStorage
         write-ahead log with a coalesced flush every 5 min and on session
         end; walRecoverLearn() replays anything unflushed on next load, so
         this is more durable than the old fire-and-forget beforeunload path.
         Also stamps classId/schoolId onto typing_logs for scoped reporting,
         and adds a visibilitychange handler (beforeunload is unreliable on
         Chromebooks).

---

---

## `lessons-admin.js`

Current: **v1.7.1**

#### v1.7.1

Round 6 (Noiseless). **Two functions were wired into the UI and never written.**

         admin.html has the whole "Add one student" form — #student-one-section,
         #student-one-email, #student-one-class, #student-one-add-btn — and
         initStudentsPanel() attached listeners for both `_populateOneStudentClasses`
         and `_addOneStudent`. Neither was declared anywhere in the repo.

         That is not a dormant feature. `addEventListener('click', _addOneStudent)`
         EVALUATES the identifier, so initStudentsPanel() threw a ReferenceError at
         that line and never reached anything after it:

         · Preview CSV and Commit CSV were never wired, so the roster import
           buttons did nothing at all;
         · the Lessons/Books progress tabs were never wired;
         · loadStudentRoster() is the last statement in the function, so the roster
           never loaded — an empty student table was the only visible symptom;
         · and `_studentsInited = true` is set BEFORE the throw, so reopening the
           tab took the early-return path and rebuilt two dropdowns instead of
           recovering. Broken for the rest of the session.

         Both functions were written from _commitCSV() and _bulkAssign() rather than
         from scratch, because the single-student case is exactly one iteration of
         the bulk loop: same users/{uid} vs pendingClassAssignments/{email} split,
         same rule that schoolId must ride along on a create, same roster-cache
         update. admin.html's own help text ("If they haven't, the assignment waits
         for them and applies on their first sign-in") describes the pending path,
         which is how the intent was confirmed rather than guessed.

         Found by undefined-calls-test.mjs, which is new this round and exists
         because of this class of defect. Grep finds one hit for `_addOneStudent`
         and it looks like a reference to something real.

---

## `index.html`

Current: **v3.6.3**

⚠️ **This section was created in Round 5.** index.html had no CHANGELOG section at
all, despite carrying the student-facing library grid, the age/genre filters and
the progress bars — and despite being one of only two files that got the
single-version-constant discipline right (INDEX_VERSION drives both the title and
the footer, since v3.0.1). Entries before v3.3.1 live only in the file header.

<!-- Relocated here in Round 6 (Noiseless). This block was filed under
     ## `game.js`, which never contained the code it describes. -->
#### v3.6.3

Round 7 (Hammond). The About panel now shows `Prepared by` and `Cleaned up by` rows.

         Nothing obliges either credit — the source text is public domain and the
         editorial changes are CC0 — but the first names the volunteers who made the text
         exist, and the second is a plain disclosure that this edition was modified.
         ⚠️ **About only, deliberately.** Jake: *"as it applies to literally every book"*
         — every book in the library gets a cleaning pass, so a "classroom edition" badge
         on the library card would appear on all of them and therefore mean nothing. Same
         reasoning as v3.26.0's cry-wolf licence warning.

#### v3.6.2

Round 7 (Hammond). Library-card About panel row label `Licence` → `License`. Cosmetic
only; `creditLinkFor()` and the `rights` field are untouched.

#### v3.6.0

Round 5 (Mignon). **"The index page is ugly" was not a styling problem. The markup
was invalid.**

         v3.5.0 put a licence `<a>` and an About `<button>` INSIDE the card, which
         was itself an `<a>`. HTML forbids both: an anchor may not contain another
         anchor or a button. Browsers do not ignore that — they RECOVER from it, and
         the recovery closes the outer `</a>` early and reparents everything after
         the offending tag. Which is exactly what Jake saw: the credit line splitting
         mid-sentence, half of it and the About button sitting on the page background
         outside the card, the card's white background stopping short.

         Measured with card-markup-test.mjs, which parses the output as a real DOM:
         the v3.5.0 structure yields TWO grid children instead of one, with both the
         credit and the About button outside the card. The `<a>` now wraps only the
         cover and metadata; credit and About are siblings inside a plain `<div>`
         card. Nine structural assertions across three book shapes.

         ALSO:
         · CACHE KEY BUMPED to ttb_booksCache_v2. The cache stores a snapshot of the
           book objects, so v3.5.1's aboutTitles never reached a browser that already
           had a cache — for up to six hours. That is why Jake still saw "NOTICE" on
           every About section AFTER the fix shipped: the code was live and the data
           feeding it was stale. ⚠️ Any future change to what is cached needs this
           number bumped or the change silently does nothing.
         · ARCHIVE URL WITHOUT A SCHEME is a relative path.
           "typethatbook.misterwilson.org/library/x.epub" resolved against the
           current page and produced ".../typethatbook.misterwilson.org/library/x.epub".
           Now prefixed with https:// when no scheme is present, and any non-http(s)
           scheme is refused rather than rendered as a link.
         · Opens the About panel on arrival at index.html#about=<bookId>, from
           game.js v3.12.2's completion screen. Hooked into all THREE paths that
           populate allBooks — fresh, cached and stale-cache — because a reader
           arriving from the completion screen must get the panel regardless of which
           one served them.

<!-- Relocated here in Round 6 (Noiseless). Filed under ## `game.js`, which
     does not render the About panel. HANDOFF §7 records the bug as index.html’s. -->
#### v3.5.1

Round 5 (Mignon). Three rendering bugs, all found by Jake's screenshots rather
than by me reading the code.

         1. `[object Object]`, once per paragraph, where the copyright notice
            should have been. **A segment is `{ text: "…" }`, not a string** —
            admin.js has always stored it that way — and String({}) is
            "[object Object]". I wrote `escapeHtml(String(t))` without ever
            checking the shape. Also strips the leading tab admin.js prepends for
            paragraph indentation: meaningful when typing, just a gap when reading.
         2. Every section headed **"Notice"**. The lookup used `book.chapters`,
            which the grid STRIPS before caching — the same fact that made
            `aboutIds` necessary in v3.5.0, applied to the ids and not to their
            titles. `aboutTitles` is now captured at load time alongside them.
         3. The card credit printed a **raw URL as its own link text**, so "CC0 1.0
            Public Domain Dedication https://creativecommons.org/publicdomain/zero/1.0/"
            became four wrapped underlined lines that dwarfed the book's title. The
            licence VALUE containing its URI is correct and deliberate — a licence
            URI is what CC asks for — so the fix belongs in the rendering. New
            creditLinkFor() uses the label as the link text and keeps the URI in the
            href, shared by the card and the panel.

         Verified with about-render-test.mjs: eight segment shapes including {} and
         undefined, three headings from a cache-stripped book, and six credit values
         including one carrying an event-handler injection in both the label and the
         URL.

<!-- Relocated here in Round 6 (Noiseless). This block was filed under
     ## `game.js`, which never contained the code it describes. -->
#### v3.5.0

Round 5 (Mignon). The **About this book** panel. Renders the pages flagged
about:true — imprint, colophon, licence, uncopyright — VERBATIM, from the
document actually being served. Not a paraphrase on a card, not a link to a copy
hosted somewhere else. That is what a Creative Commons notice asks for, and it is
what deleting front matter was destroying.

         ⚠️ COST. The credits TEXT is a chapters-subcollection read, one document
         per page, and is NOT fetched on page load — only when someone opens the
         panel, then cached for the session. A book nobody asks about costs nothing.
         `aboutIds` is extracted from the chapter array at LOAD time precisely
         because that array is stripped before caching, so the ℹ button survives a
         cached grid while the text does not need to.

         The ℓ button renders only when a book HAS credits pages, so a book whose
         front matter was deleted shows nothing rather than an empty box. A failed
         subcollection read leaves the credits block standing, since that block is
         what carries the licence URI.

         ⚠️ The card is itself an <a>, so the ℹ handler needs preventDefault AND
         stopPropagation or clicking it navigates into the book. Delegated once at
         init rather than rebound per render.

         linkifyText() was hoisted to module scope and is now shared by the card and
         the panel — two copies of an escaping rule is one copy too many. This broke
         credit-test.mjs, which was extracting it by matching source text, and that
         is the correct thing for the test to have done. Now nine cases including a
         hostile book id in the button's data attribute.

#### v3.4.0

Round 5 (Mignon). Renders the attribution line on the library card, under the
author, in deliberately quiet type — it is a legal requirement rather than
something a ten-year-old needs to read, and it must not compete with the title.
Renders NOTHING when both fields are empty, which is every public domain book in
the library. URLs become links with target="_blank" and rel="noopener noreferrer",
so a student clicking a licence does not lose their place in a book.

         ⚠️ SECURITY. This string is admin free text going into innerHTML.
         index.html's escapeHtml() is DOM-based (textContent -> innerHTML), which
         neutralises < > & but NOT quotes — quotes need no escaping in element
         content, and very much do inside an href. The first draft matched URLs with
         [^\s<]+, so a "URL" of
             https://x.test/"onmouseover="alert(1)
         survived escaping, matched as a single URL, and closed the href early to
         inject an event handler. Fixed by excluding quotes from the URL character
         class AND escaping them in the attribute — both, deliberately.

         Verified with credit-test.mjs across a CC book, a public domain book,
         partially-tagged books, two XSS attempts and a two-URL field. The test
         PARSES the output as a DOM rather than regexing it, because an earlier
         version flagged correctly-escaped "&lt;img onerror=...&gt;" as unsafe on the
         strength of the literal text — the only way to tell an attribute from text
         that resembles one is to build the DOM and ask.

#### v3.3.2

Round 5 (Mignon). Reads bodyIndex/bodyTotal off the progress document when
game.js v3.10.0 has written them, which closes v3.3.1's known limitation: a
part-numbered book on a CACHED grid can now be placed exactly, because those two
integers survive the cache while the chapter list does not. Preference order is
progress fields → chapter list → arithmetic, so every older combination still
degrades the way v3.3.1 documented.

#### v3.3.1

Round 5 (Mignon). Two bugs in the library progress bar, one of them ugly.

         1. THE DENOMINATOR COUNTED FRONT AND BACK MATTER. totalChapters includes
            the imprint, the colophon and the uncopyright page, so finishing every
            fable in Aesop still left three pages between the reader and 100% and
            the bar never filled. This is bodyChapters' first consumer — the field
            has been written since v3.18.x with nothing reading it.
         2. parseInt() ON A CHAPTER ID. Part-numbered books use ids like 1.01 and
            2.09 — Heidi, Treasure Island, Little Women, The War of the Worlds.
            parseInt("2.09") is 2. **A student who had finished all 23 chapters of
            Heidi saw "Ch. 2 / 27" and a bar at 7%**; one fourteen chapters in saw
            "Ch. 1 / 27" at 4%. For a project whose open question is why students
            stall without generating progress data, a progress bar that does not
            move is not a cosmetic defect. The ordinal now comes from the chapter
            LIST rather than from arithmetic on the label.

         Degrades in three steps, because the data is not always present: chapter
         list available → exact ordinal among body chapters; list stripped (the grid
         strips it before caching, it being the largest field on the document) or
         document older than admin.js v3.19.1 → parseFloat rather than parseInt, so
         2.09 rounds to 2 instead of truncating silently; no bodyChapters at all →
         previous behaviour exactly.

         Verified with progress-test.mjs, which lifts the patched block out of the
         file and runs it over a part-numbered book, a cache-stripped document, a
         pre-v3.19.1 document and a garbage progress value.

         ⚠️ KNOWN LIMITATION: from a CACHED grid a part-numbered book still reads
         low, because the exact ordinal needs the chapter list. The proper fix is for
         game.js to write the body ordinal alongside progress. Queued, not done.

---

## `style.css`

Current: **v3.5.0**

⚠️ **Section created in Round 5.** style.css had no CHANGELOG section despite owning
every colour a student reads. Entries before v3.4.0 live only in the file header.

<!-- Relocated here in Round 6 (Noiseless). This block was filed under
     ## `game.js`, which never contained the code it describes. -->
#### v3.5.0

Round 5 (Mignon). **`#modal-body` no longer uses `justify-content: center`.**

         That property on a scrollable flex container CLIPS THE OVERFLOW AT THE
         START, and the clipped region cannot be scrolled to — the scrollbar appears
         and works, but everything above the scroll origin is unreachable. Which is
         what Jake hit: "scroll is there, but not there enough to utilize", with the
         Game Genie title appearing to cover the chapter picker it was in fact
         sitting above. The Genie panel is the tallest thing that ever goes in this
         modal, so it is the only one that overflowed far enough to lose content.

         `flex-start` plus auto margins on the first and last child gives both
         behaviours with no @supports and no browser caveats: short content still
         centres, tall content pins to the top and every pixel stays reachable.

#### v3.4.0

Round 5 (Mignon). **Classic view contrast inverted.** `.letter` was `#ccc` and
`.letter.done-perfect` was black — light grey for the words about to be typed, full
black for the words already behind the cursor. That is backwards for the only reader
who matters: the text a student is reading AHEAD needs the contrast, and #ccc at
reading size is close to invisible for a struggling eleven-year-old. Typed-and-correct
is now `--ink-spent` (#9b968e) — legible if you look back, out of the way if you
don't. done-fixed (blue) and done-dirty stay loud, because those are diagnostics
rather than prose. The tab guide moved from #ddd to #b8b2a8, having been chosen to
sit beside light grey text and being invisible beside black.

Adventure mode was fixed this way some time ago. Classic never was, and Classic is
what a student sees by default.

## ARCHIVED FILE HEADERS — moved 2026-08-22 (Round 28, Daugherty)

### game.js v3.57.0 — archived Round 167, 8-entry budget

Pushed over by v3.65.0. Verbatim.

```
// v3.57.0 — Round 148: ⭐ each student's name and email are saved on their account, once
//           (lesson-gate.js identityPlan()), in a write separate from the day stamp.
//           ⚠️ A deliberate second copy — Rule 9 explicitly overruled by Jake, 2026-09-25.
```

### learn.js v2.50.1 — archived Round 167, 8-entry budget

Pushed over by v2.57.0. Verbatim.

```
// v2.50.1 — Round 149: saveProgress() no longer files a passed lesson under the
//   NEXT lesson's id when the student clicks Next before the write lands; the
//   progress cache key moves to v2 so already-affected students re-read Firestore.
```

### versions.js v1.14.0 — archived Round 167, 8-entry budget

Pushed over by v1.22.0. Verbatim.

```
// v1.14.0 — ROADMAP 16: registers reports.html and admin.html. ⚠️ A STALE
//           admin.js WAS INVISIBLE TO THE DRIFT DETECTOR, which is backwards for
//           the file that writes every book in the library.
```

### game.js v3.56.0 — archived Round 166, 8-entry budget

Pushed over by v3.64.0. Verbatim.

```
// v3.56.0 — Round 147: ⚠️ THE HAND GUIDE REPORTS ON ITSELF. In standard mode the dash key
//           lit up but its finger circle never appeared; the live cause could not be
//           found from the code. updateHandGuide() now falls back to the lit key when it
//           can't place a finger, records every decision (ttbGuide.last() in the console),
//           and warns once per kind of problem with the exact character's code point.
//           See tests/hand-guide-test.mjs.
```

### learn.js v2.50.0 — archived Round 166, 8-entry budget

Pushed over by v2.56.0. Verbatim.

```
// v2.50.0 — Round 148: ⭐ each student's name and email are saved on their account, once
//           (lesson-gate.js identityPlan()), in a write separate from the day stamp.
//           ⚠️ A deliberate second copy — Rule 9 explicitly overruled by Jake, 2026-09-25.
```

### lessons-admin.js v1.17.0 — archived Round 166, 8-entry budget

Pushed over by v1.24.0. Verbatim.

```
// v1.17.0 — ⚠️⚠️ THE CLASS MANAGER'S DELETE BUTTON CARRIED TWO `class`
//           ATTRIBUTES. HTML keeps the first and silently discards the second, so
//           `class-del-btn` was never on the element. Two consequences, and both
//           were live: the click had to be found by `[data-id]:last-child` —
//           correct only for as long as Delete stays the last child — and the
//           HOVER WAS DEAD, because the inline `background:#500` beat
//           `.lbtn:hover` exactly as the eighteen inline backgrounds in admin.js
//           v3.42.0 did. That is ROADMAP 56c's second button, and Jake found it
//           by hovering.
//           ⚠️ `.lbtn-danger` already declared this exact treatment AND a hover,
//           four lines apart in admin.html; the inline copy was a second spelling
//           of a rule that already existed. Both are gone.
```

### versions.js v1.13.0 — archived Round 166, 8-entry budget

Pushed over by v1.21.0. Verbatim.

```
// v1.13.0 — ⚠️⚠️ THE BUILD PANEL NO LONGER ANSWERS FROM A COPY IT TOOK AT PAGE
//           LOAD. The sessionStorage cache is replaced by module state with a
//           60-second TTL. Module state dies with the page, which is the
//           lifetime the old comment already CLAIMED ("the tab's lifetime" was
//           what it said and what it meant was "this page load"); the TTL is
//           what saves a Chromebook tab left open for a week. ⚠️ A DEPLOY
//           INSTRUMENT MAY BE CHEAP OR IT MAY BE CACHED, NOT BOTH — this one is
//           read exactly when someone doubts what is running, which is exactly
//           when a remembered answer is the wrong one. HANDOFF §0.-22.
```

### versions.js v1.12.0 — archived Round 165, 8-entry budget

Pushed over by v1.20.0. Verbatim.

```
// v1.12.0 — ⚠️⚠️ THE ⚠ NOTES ARE STAFF-ONLY NOW, AND THE DEFAULT IS OFF.
//           renderBuildList(results, { notes }) — omit the option and you get
//           NO notes. That direction is deliberate: this function has three
//           call sites on three student-reachable surfaces (game.js, learn.js,
//           index.html), so a caller that forgets the flag must fail toward
//           silence, not toward a child reading "40 version entries (budget 6)"
//           over their book. §0.-13.E's twin problem, defused by making the
//           unsafe state the one you have to ASK for.
//           ⚠️ IT DOES NOT GO SILENT — renderHiddenNotesLine(n) prints "n build
//           notes — sign in as staff" and every caller ends with it. THAT IS
//           LOAD-BEARING: Jake troubleshoots at a student's machine while
//           signed in as nobody, and a panel that looked CLEAN when something
//           was wrong would be a diagnostic that lies — the exact failure
//           direction §0.-14.C is about. Hidden is fine. Absent is not.
//           ⚠️ countBuildNotes(results) exists so a caller can add its own
//           notes (game.js's renderer-drift line) to the same count.
```

### learn.js v2.49.0 — archived Round 165, 8-entry budget

Pushed over by v2.55.0 (resume and run picker). Verbatim.

```
// v2.49.0 — Round 145: the same gated WAL recovery as game.js v3.54.0 — a teacher's
//           correction is no longer undone by this browser's write-ahead log.
```

### game.js v3.55.0 — archived Round 164, 8-entry budget

Pushed over by v3.63.0 (Wipe today). Verbatim.

```
// v3.55.0 — Round 146: ⭐ INITIALS OUTLIVE THE STUDENT. Chapters now records the date
//           its best was set, like Speed and Streak; a date is NEVER written blank, so an
//           open tab cannot erase one stamped by reports' one-time backfill; and each
//           board row shows the admin alone when its score was set, and whether it is a
//           kept record from a student who has left. See tests/leaderboard-keep-test.mjs.
```

### learn.js v2.48.0 — archived Round 164, 8-entry budget

Pushed over by v2.54.0 (Wipe today). Verbatim.

```
// v2.48.0 — ⭐ ROADMAP 58 STEP TWO: A CLASS CAN CHOOSE ITS OWN WEEK. Mirrors
//           game.js v3.50.0 exactly. `goals.weekStartDay` (0=Sun…6=Sat,
//           default 6) resolves inside the SAME loadGoals() read as
//           dailySeconds/weeklySeconds: class doc → settings/goals → 6, at
//           the cost of one extra document ONLY in the new middle case (a
//           class exists but doesn't override the anchor), once per student
//           per LEARN_GOALS_MS window. `getWeekStart()` passes it to
//           daylog.js's weekStartOf(); every readWeek() call site now sends
//           `weekStartDay: goals.weekStartDay`. ⚠️ LEARN_GOALS_KEY BUMPED
//           v1 → v2 — SAME KEY game.js WRITES, so a bare bump here without the
//           matching one there would make each page invalidate the other's
//           cache on every load. ⚠️ CHANGING A CLASS'S ANCHOR MID-WEEK MOVES
//           ITS CELEBRATION-LATCH KEY, same as game.js's note — harmless, not
//           guarded, said here so it isn't rediscovered as a bug.
```

### versions.js v1.11.0 — archived Round 164, 8-entry budget

Pushed over by v1.19.0 (Wipe today). Verbatim.

```
// v1.11.0 — SOURCES gained settings-panel.js (ROADMAP 0b). ⚠️ The D2 ratchet
//           added in Round 27 caught this omission on the first test run after
//           the module was created, which is what it is for.
```

### session-log.js v1.3.0 — archived Round 164, header line budget

Pushed over by v1.8.0 (the day-wipe save lock). Verbatim.

```
// v1.3.0 — SERIALIZED FLUSHES, closing the 2026-08-19 duplicate-session race
//          (two flush handlers firing unawaited). Archived to CHANGELOG.md
//          § ARCHIVED FILE HEADERS (line budget); the `_flushChain` note
//          above `_sessionLogFlushInner` still cites it and resolves there.
```

### game.js v3.54.0 — archived Round 161, 8-entry budget

Pushed over by v3.62.0 (goal-ladder.js). Verbatim.

```
// v3.54.0 — Round 145: ⚠️⚠️⚠️ A TEACHER'S CORRECTION NOW SURVIVES THE STUDENT'S NEXT LOAD. The
//           stats-wal recovery took the LARGER of the browser's log and the server for
//           the whole week, so deleted minutes came back on every load — and on the same
//           day, flushAll wrote them back into today's record. loadUserStats() now calls
//           statsWalRecoverChecked(), which reads users/{uid}.logsChangedAt only when the
//           log would raise a number; on a teacher change the log is discarded and the
//           week re-read. The leaderboard's weekly floor yields too, and each best now
//           records the date it was set. See tests/teacher-change-stamp-test.mjs.
```

### learn.js v2.47.0 — archived Round 161, 8-entry budget

Pushed over by v2.53.0 (goal-ladder.js). Verbatim.

```
// v2.47.0 — ⚠️⚠️ ROADMAP 35: THE SPAM GUARD COULD NOT FIRE IN A TWO-KEY LESSON.
//           Jake, 2026-08-29: *"kids spamming the keyboard in the early lessons.
//           When it's just two keys, it's not hard to finish a lesson with an
//           F."* His ruling, 2026-09-06: *"Reduce the threshold for error
//           stopping when it's only 2 keys. It's not punishing, it's just asking
//           kids to slow down."*
//           ⚠️ THE GUARD WAS NEVER BROKEN, IT WAS UNREACHABLE. Both thresholds
//           count CONSECUTIVE mistakes and reset on any correct key, so over two
//           keys a masher needed a coin-flip run of five — about 1 attempt in 30.
//           The numbers were written for prose. Now computed per drill by
//           hardStopThresholdFor()/spamThresholdFor() (lesson-gate.js v1.2.0).
//           ⚠️ ONLY EVER TIGHTENS — capped at the old 5/10, so book typing is
//           byte-for-byte the behaviour it shipped with.
//           ⚠️⚠️ WHAT THIS IS NOT: it does NOT make an F worth zero minutes, and
//           nobody should claim it does. Time is banked one second at a time into
//           the SINGLE increment site four counting bugs died to create; there is
//           no subtract path and there must not be one. What it does is make the
//           EXISTING hard stop reachable — and that stop already runs
//           clearInterval(timerInterval), so the clock dies the moment it fires.
//           A masher banks a few seconds instead of a run. Fewer, never zero.
//           ⚠️ A STRUGGLING CHILD IN A SHORT LESSON MEETS THE OVERLAY SOONER TOO.
//           Named to Jake before he ruled; he ruled anyway, on the grounds that
//           the overlay shows the key rather than penalising. If the early
//           lessons start feeling sticky, THIS is the first thing to look at.
```

### lessons-admin.js v1.16.0 — archived Round 161, 8-entry budget

Pushed over by v1.23.1 (goal-ladder.js). Verbatim.

```
// v1.16.0 — ⚠️⚠️ THE LESSON-TRAFFIC SIGNAL FIRED ON ALMOST EVERY ROW, AND THE
// SWEEP SPENT ~4,000 READS WITHOUT SAYING SO. Both found by Jake on the first
// real run, over 138 students.
//   1. v1.15.0 flagged anything above 3 runs/student. The real median is ~6-7,
//      so "replayed after passing" appeared on nearly every line. ⚠️ THAT IS
//      §0.-20.B's ALARM THAT IS ALWAYS ON — a signal on every row is decoration,
//      and it teaches a teacher to stop reading the column. The threshold is now
//      RELATIVE (twice this scan's MEDIAN, min 8 students) because a constant
//      chosen without data cannot know what normal looks like in this building.
//   2. Ordering by runs/student alone put ONE-STUDENT lessons above 97-student
//      ones. Flagged rows lead now; small samples are listed but never flagged.
//   3. ⚠️ THIS FILE WAS NOT METERED. It imported Firestore directly, so
//      ttbMeter never saw the most expensive click in the app. Now imports
//      ./read-meter.js (a URL swap), warns before scanning >40 students, and
//      prints the actual read count next to the results.
```

### versions.js v1.10.0 — archived Round 161, 8-entry budget

Pushed over by v1.18.0 (goal-ladder.js). Verbatim.

```
// v1.10.0 — SOURCES gained drill-filter.js, celebrate.js and receipt.js:
//           three modules game.js and learn.js import, which the footer could
//           not report because nobody added them here when they were extracted.
//           ⚠️ tests/version-stamp-test.mjs D2 now reads the writers' imports
//           and FAILS if a module they load is missing from this list, so the
//           next extraction cannot repeat it. ROADMAP 9b; HANDOFF §0.-15.
//           ⚠️ Cost: three more static-file fetches on a footer hover, ~38 KB
//           against the 684 KB game.js and learn.js already pull, cached per
//           tab in sessionStorage. NOT Firestore reads — nothing here is billed
//           per operation.
```

### game.js v3.53.0 — archived Round 158, 8-entry budget

Pushed over by v3.61.0 (Adventure's own hands drop-down). Verbatim.

```
// v3.53.0 — Round 134 (Bodoni II): ⭐⭐ THE LIBRARY LESSON GATE — ROADMAP 131a, as
// Jake ruled it. Every minute of active Library typing is judged; under 15 WPM OR
// under 80% accuracy offers GO TO LESSONS or ANOTHER CHANCE at the next sentence
// end, hard-stop resume, or (after 20 s) word boundary. A second bad minute offers
// the same choice, except that keeping going means time will not count — and then
// NOTHING is recorded (seconds, characters or mistakes) and the timer greys out and
// pulses red. ⭐ THE UNLOCK IS PERFORMANCE: one good minute and counting resumes.
// It resets daily; a reload does NOT reset it. ⚠️⚠️ "NOTHING RECORDED" IS THE ONLY
// CONSISTENT CHOICE — freezing only the day's seconds leaves the run's growing and
// ⟳ Recalculate rebuilds the day from runs; freezing seconds but counting
// characters manufactures a 100 WPM run and trips 🚩. ⚠️ NO EXEMPTION YET (134a).
// Console: ttbGate.state() / .force('first'|'second') / .reset().
// See tests/library-gate-test.mjs.
//
```

### versions.js v1.10.0 — archived Round 157, 8-entry budget

Pushed over by v1.18.0 (hand-skeleton.js in SOURCES). Verbatim.

```
// v1.10.0 — SOURCES gained drill-filter.js, celebrate.js and receipt.js:
//           three modules game.js and learn.js import, which the footer could
//           not report because nobody added them here when they were extracted.
//           ⚠️ tests/version-stamp-test.mjs D2 now reads the writers' imports
//           and FAILS if a module they load is missing from this list, so the
//           next extraction cannot repeat it. ROADMAP 9b; HANDOFF §0.-15.
//           ⚠️ Cost: three more static-file fetches on a footer hover, ~38 KB
//           against the 684 KB game.js and learn.js already pull, cached per
//           tab in sessionStorage. NOT Firestore reads — nothing here is billed
//           per operation.
//
```

### game.js v3.52.0 — archived Round 157, 8-entry budget

Pushed over by v3.60.0 (skeleton hands). Verbatim.

```
// v3.52.0 — Round 131 (Garamond): ⚠️⚠️⚠️ A HELD BACKSPACE EARNED TEN MINUTES.
// Jake, 2026-09-23: *"students have learned that they can hold the backspace key
// and it counts it as time."* `handleTyping()` stamped `lastInputTime` on its
// FIRST LINE, for every key, before looking at which one — and a held key
// auto-repeats ~30 Hz, so the idle clock never ran out. Once the hold rewound to
// the start of the run, every further Backspace was a NO-OP that still stamped.
// ⭐ School was always immune: learn.js stamps only on a real character press.
// countsAsActivity() copies that rule and also refuses `e.repeat`, which nothing
// in this repo had ever read, so the whole "hold a key" family closes, not just
// the key being used. ⚠️ It governs AFK too, deliberately: a held Backspace now
// auto-pauses the game after five seconds. See tests/backspace-farm-test.mjs.
//
//
```

### learn.js v2.46.0 — archived Round 153, 8-entry budget

Pushed over by v2.52.1 (side-hands storage moved to keyboard.js). Verbatim.

```
// v2.46.0 — ⚠️⚠️ ROADMAP 58, THE COLLAPSE STEP: THE WEEK ANCHOR HAS ONE HOME.
//           `(getDay() + 1) % 7` was written out SIX times across the repo. Two of
//           them had ALREADY drifted once, and the symptom was that Saturday's
//           typing sat inside the number on a child's screen and outside the
//           teacher's report — every evening, which is when a teacher grades.
//           This file's week function is a SHAPE ADAPTER now: daylog.js's
//           weekStartOf() owns the rule, and this converts the argument type its
//           callers already use. ⚠️ DO NOT REINTRODUCE THE ARITHMETIC.
//           ⚠️ THE ANCHOR IS STILL HARDCODED TO SATURDAY, DELIBERATELY — a round
//           that collapses AND configures cannot tell a collapse bug from an
//           anchor bug. Making it per-class is ROADMAP 58 step two.
//           ⚠️ week-agreement-test.mjs Part B2 now DISCOVERS every .js/.html in
//           the repo and fails if any but daylog.js contains that expression.
//
```

### game.js v3.51.0 — archived Round 153, 8-entry budget

Pushed over by v3.59.0 (side hands in Library). Verbatim.

```
// v3.51.0 — ⚠️ ROADMAP 67 (Jake, 2026-09-08): A FINISHED BOOK KEPT APPEARING
//           UNDER "CONTINUE READING". *"It's still showing in my continue
//           reading menu, although I'm definitely done with it. Got to the
//           library from the finished page, in fact."* This file's completion
//           branch was the ONLY place that knew a book was over, and it wrote
//           nothing down — index.html had no field to ask. `finishedAt` is now
//           stamped on the progress document in the write that branch already
//           triggers. ⚠️⚠️ FLUSHED EXPLICITLY: pagehide only does walSave()/
//           flushSessionsNow() (localStorage, no Firestore progress write) and
//           visibilitychange:hidden reaches flushAll() only past a time/delta
//           gate — a student clicking the "Back to the library" button this
//           very modal draws can satisfy neither, and the stamp would die with
//           the tab. Once per book, at the one moment it is knowable.
//
```

### learn.js v2.45.0 — archived Round 152, 8-entry budget

Pushed over by v2.52.0 (side hands). Verbatim.

```
// v2.45.0 — ⚠️ ROADMAP 50: loadGateState() now calls logdays.js's reconcile()
//           beside its existing ensureSince(), on the user document it ALREADY
//           HOLDS — zero extra reads. Unions the server's ttbLogDays back into
//           this browser's mirror so a missing day cannot become a skipped read
//           and a lost week.
//           ⚠️ IT HEALS THE NEXT PAGE LOAD, NOT THIS ONE. loadGateState() runs
//           after loadUserStats()'s readWeek(), and reordering startup to gain
//           one refresh was judged not worth the risk. Say that rather than
//           implying it is instant.
//
```

### learn.js v2.43.0 — archived Round 149, 8-entry budget

Pushed over by v2.50.1 (saveProgress() files a pass under the lesson that earned it). Verbatim.

```
// v2.43.0 — ⚠️⚠️ ROADMAP 9: THE DAY ROLLOVER IS NO LONGER TICK-ONLY. The twin of
//           game.js v3.47.0(a), and it must stay the twin. The rollover fired
//           only on a COUNTED SECOND, so a tab that woke on a new day and
//           flushed — without the student typing — worked from yesterday's day
//           counters while _flushStatsInner() stamped its document with today's
//           date. The block is now rollDayIfNeeded(), moved VERBATIM, with the
//           tick calling it at exactly the point the block used to occupy, so
//           the ordering constraints this file spent Round 6 getting right hold
//           by construction: above the increments, above `anonSecondsAccum++`,
//           above `armAnonLoginPrompt()`. Two new callers: the existing
//           visible-half visibilitychange handler, and _flushStatsInner()'s top.
//           ⚠️ ABOVE THE `!currentUser` GUARD ON PURPOSE. A guest tab goes stale
//           the same way, and the roll needs no account — it writes localStorage
//           and zeroes memory. That guard is about who may write to Firestore.
//           ⚠️ ROADMAP 9 RECORDS THAT THESE TWO TICK LOOPS HAVE ALREADY DRIFTED
//           ONCE ON THIS EXACT PATH. midnight-test.mjs v1.1.0 Part B2 asserts
//           that BOTH files have more than one caller, so a fix applied to one
//           file and forgotten in the other goes red.
```

### daylog.js v1.2.0 — archived Round 92, 8-entry budget

Pushed over by v1.10.0 (the `arcade` source). Verbatim.

```
// v1.2.0 — ⚠️ ROADMAP PHASE B, STEP B2. THE READER HALF OF THE §3.1 FIX, AND IT
//          SHIPS ALONE. totalsOf() is now DATE-GATED and EXPORTED.
//
//          §3.1: game.js and learn.js each write the whole day total under
//          `seconds`, so a tab left open from an earlier period overwrites a
//          newer total and a whole mode's time disappears. The fix is per-source
//          FIELDS — secondsLibrary / secondsSchool — which firestore.rules
//          v2.5.0 has permitted since v2.4.0 and which needs NO RULES DEPLOY.
//          Verified by execution: tests/rules-probe.test.mjs Part B.
//          (⚠️ The per-source DOCUMENT id design in HANDOFF §0.-4.C is DENIED by
//          the deployed rules. Do not revive it. §0.-5.B.)
//
//          ⚠️ THE BLOCKER WAS NEVER THE WRITERS — IT WAS THIS FUNCTION. Reading
//          legacy-first means a document holding `seconds` beside split fields
//          returns `seconds` and silently drops the splits. Move the writers
//          first and every afternoon after the switch vanishes behind that
//          morning's flat number. So the readers go first, alone, and with no
//          writer producing splits the totals are BIT-FOR-BIT what they were.
//          That is the safety argument for shipping this file by itself: it is
//          a no-op until game.js and learn.js follow.
//
//          ⚠️ WHY A DATE GATE INSTEAD OF JUST SUMMING. Plain flat+split summing
//          double-counts the days written during the v3.29.x window, when the
//          split shipped and was reverted — those documents carry a flat number
//          AND splits describing the same seconds. That is precisely why v2.14.0
//          made this legacy-first, and undoing it blindly re-breaks days that
//          are currently right. Jake has ruled that historical data is good
//          enough and is not to be repaired (HANDOFF §0.-7.A item 4); the gate
//          honours that exactly — every day before the cutover reads as it does
//          today and no past number moves.
//
//          ⚠️ tests/daylog-test.mjs PART B IS THE PROOF AND IT PASSES UNCHANGED.
//          Its documents are dated 08-17/18/19, all pre-cutover. IF THAT
//          HARNESS EVER NEEDS EDITING TO ACCOMMODATE THIS CHANGE, THE CUTOVER IS
//          WRONG — stop and re-read this note.
//
```

### learn.js v2.40.0 — archived this round, 8-entry budget

Pushed over by v2.48.0 (ROADMAP 58 step two, the per-class week anchor). Verbatim.

```
// v2.40.0 — ⚠️⚠️ ROADMAP 6, THE SCHOOL HALF — THE MIDNIGHT STRADDLE. Library was
//           fixed in game.js v3.38.0; School had the same defect and kept it for
//           several rounds because the fix is NOT a one-liner here. A lesson
//           straddling midnight filed ONE record stamped with the day it ENDED
//           on, so the day counters and the drill-down disagreed — neither wrong,
//           answering different questions.
//
//           ⚠️⚠️ THE ROLLOVER MOVED ABOVE THE INCREMENTS AND THAT IS HALF THE FIX.
//           This file incremented stepSeconds BEFORE its rollover check and
//           compensated by resetting counters to `1` rather than `0`. That worked
//           for the COUNTERS and could not work for the LOG: by the time the
//           rollover ran, the second was already in a stepSeconds that
//           logOpenRun() was about to file under the new day. The block now sits
//           above `learnActiveSeconds++`, above `anonSecondsAccum++` and above
//           `armAnonLoginPrompt()`, and every `= 1` is back to `= 0`.
//           ⚠️ ONE LINE LOWER AND THE FIRST SECOND OF EACH NEW DAY IS FILED UNDER
//           YESTERDAY, invisibly, forever. midnight-test.mjs D5/D6 assert the
//           ordering; D7–D9 assert the compensations are gone. Mutation-verified.
//
//           `logRun()` and `logOpenRun()` take a `dateOverride` for exactly one
//           caller — the rollover — and default to today for every other.
//           ⚠️ THE 5-SECOND FLOOR STILL APPLIES, as in game.js: a run begun at
//           11:59:58 has 2 seconds to close, the floor refuses them, and the
//           watermark is NOT advanced, so they roll into the first record of the
//           new day rather than vanishing.
```

⚠️ Still cited inline at four sites in learn.js (the rollover block, the
`dateOverride` comment, and both `= 0` resets) — those citations stand on their
own describing what that version changed and needed no pointer added.

### learn.js v2.39.0 — archived by Round 81 (Fox), 8-entry budget

Pushed over by v2.47.0 (ROADMAP 35, the scaled mistake thresholds). Verbatim.

```
// v2.39.0 — ⚠️⚠️ ROADMAP 23 — THE RUN LIST IS NOW PAIRED WITH THE LESSON, AND
//           THE TWO WRITERS ASSERT IT. The Round 41 defect was possible because
//           four writers read `currentLesson` and NONE checked that
//           `currentRuns` still belonged to it — and the symptom was a GRADE on
//           a child's record, not an error. `remediationRun` (v2.36.0) guards
//           the one detour that breaks the pairing today; this guards the SHAPE,
//           so the next feature that swaps the run list fails loudly.
//           `currentRunsFor` is set at EVERY site that assigns `currentRuns`
//           (startLesson, the remediation detour, and the exit reset), and
//           recordRunOutcome() / saveProgress() refuse when it does not match.
//
//           ⚠️ THE ROADMAP PROPOSED COMPARING buildRunList() LENGTHS AND THAT
//           WOULD HAVE BEEN WRONG TWICE: buildSequence() is RANDOM per call for
//           key_random / key_pattern_auto, so recomputing invites a false
//           positive — and a false positive here REFUSES A REAL RUN, which is
//           silent data loss and strictly worse than the hazard. It also passes
//           any swap that happens to produce the same run count, which the
//           remediation drill on a 3-chunk lesson would. A pairing token answers
//           the real question in O(1) with no recomputation.
//
//           ⚠️ IT CANNOT FIRE TODAY — finishStep() returns at the remediation
//           branch before either writer. That is the point: it is a backstop for
//           a hazard that has already cost one round, not a fix for a live bug.
//           tests/exit-flush-test.mjs Section G drives it (7 assertions,
//           mutation-verified: removing the guard fails G2/G3/G4/G7, and
//           accepting a falsy token fails G6).
//
// ⚠️ v2.38.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 71).
```

### admin.js v3.48.0 — archived this round, 8-entry budget

Pushed over by v3.55.0 (ROADMAP 66, the UTC-day CSV filename). Verbatim,
nothing deleted.

```
// v3.48.0 — ⚠️⚠️ ROADMAP 56a: THE (i) BUTTONS ANSWER SOMETHING NOW. They were
//           <span>s carrying a `title`, so there was nothing to click — a help
//           affordance that promises an explanation and spends the click for
//           nothing. initFieldHints() copies each `data-note` into `title` so
//           HOVER AND CLICK SAY THE SAME WORDS FROM ONE SOURCE, and installs ONE
//           delegated handler (per-element handlers die silently when the panel
//           re-renders, and a dead help button looks exactly like a live one).
//           ⚠️ preventDefault IS LOAD-BEARING: the (i) sits inside a
//           <label for="…">, so a click would otherwise focus the field and, on
//           a <select>, open it.
//           ⭐ THE NOTES ARE PROVENANCE, NOT DEFINITION, and every one of them is
//           DERIVED FROM readEpubMetadata()/autofillFromEpub() rather than from
//           memory. Change what a field is filled from, change its note in the
//           same edit.
//
//           ⚠️ ROADMAP 55b: THE SUPERADMIN-ONLY `Uploaded by` CORRECTION.
//           ⚠️⚠️ firestore.rules DOES NOT ENFORCE IT. `match /books/{bookId}` has
//           no field whitelist, so any admin who can write a book document can
//           write this field. IT IS A UI AFFORDANCE, NOT A PERMISSION — the right
//           trade for a correction only Jake needs, but never describe it as a
//           security boundary.
//           ⚠️ `=== 'super_admin'` EXACTLY — and note the UNDERSCORE, which Round 68 got wrong; an undefined role must not read as
//           permission, and `!== 'admin'` would be exactly that bug.
//           ⚠️ ONE getDocs ON FIRST OPEN, never on load (§READS).
//           ⚠️ THE STAMP IS UNCHANGED: upload still writes uploadedBy on FIRST
//           upload only, Save Metadata still never writes it. This is a
//           correction affordance, not the normal path.
```

### admin.js v3.47.0 — archived by Round 81 (Fox), 8-entry budget

Pushed over by v3.54.1 (the two dead hovers). Verbatim, nothing deleted.

```
// v3.47.0 — ⚠️ "WHY ISN'T MY NAME SHOWING IN UPLOADED BY?" — Jake, of a book he
//           was staging for the first time. THE FIELD WAS RIGHT AND SAID NOTHING.
//           `uploadedBy` is stamped on FIRST UPLOAD from the signed-in account and
//           never by Save Metadata (v3.38.0), so a book with no document yet has
//           no stamp — and a bare em dash reads as broken rather than as "not
//           yet". paintUploadedByStamp() adds the fourth state: "— stamped when
//           you upload".
//           ⚠️⚠️ IT WRITES ONLY WHEN THE BOOK DOES NOT EXIST (`=== false`, never
//           `!exists`). showUploadedBy() owns that element for every book that
//           does, and a repaint must never stomp a real name with a placeholder.
//           ⚠️ NO READ. It rides the predicate that was already there.
//           ⚠️ THE FIELD IS STILL READ-ONLY. ROADMAP 55b is the dropdown, and it
//           needs Jake's ruling on who may set it.
//
// ⚠️ v3.46.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (8-entry
// budget, Round 80, Imperial). It was ROADMAP 56b and 56c: the Del/Edit
// button hints and #repair-titles-btn's dead hover.
// ⚠️ v3.45.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 79).
// ⚠️ v3.44.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 75).
// ⚠️ v3.43.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 70).
// ⚠️ v3.42.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 69).
// ⚠️ v3.41.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 68).
// ⚠️ v3.40.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 66).
// ⚠️ v3.39.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 64).
// ⚠️ v3.38.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 64).
// ⚠️ v3.37.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 63).
// ⚠️ v3.35.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 62).
//
// ⚠️ v3.34.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 61) —
//    the 8-entry budget, not a deletion. It is the dc:contributor / Global Grey
//    preparer-credit round.
//
// ── Full history: CHANGELOG.md § admin.js ─────────────────────────────────
//
// ── Load-bearing. Do not "simplify" these ─────────────────────────────────
//
//   * loadBookList(selectFirst) defaults to FALSE and preserves the current
//     selection. Passing true fires onchange, which hides the staging area
//     and reassigns activeBookId — that is how Save Metadata used to throw
//     away a book's staged chapters.
//   * loadCustomWords() must not run at module-eval time; settings/{docId}
//     is gated behind signedIn() and it would race auth.
//   * Never use innerText on a DOMParser document. It needs layout and
//     returns undefined in Firefox.
```

### versions.js v1.9.0 — archived by Round 81 (Fox), 8-entry budget

Pushed over by v1.17.0 (ROADMAP 57, registering `index.html`). Verbatim,
nothing deleted. ⚠️ Its own pointer to v1.8.0's archived entry travels with
it, so the chain back through Round 64 is unbroken.

```
// v1.9.0 — registers daylog.js, the FIFTH module game.js and learn.js both
// import — and the one whose staleness is worst. A cached copy of it reads the
// wrong seven documents, on both pages, and the symptom is a student seeing a
// number that is merely WRONG rather than obviously broken. HANDOFF §0.0.
//
// ⚠️ v1.8.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 64).
// It is update-gate.js's registration, and its reason still applies: the gate
// loads from its own script tag, so nothing else on the page would reveal that
// it failed to load.
//
```

### admin.js v3.46.0 — archived by Round 80 (Imperial), 8-entry budget

Pushed over by v3.54.0 (ROADMAP 39, the admin.js dialog conversion).
Verbatim, nothing deleted.

```
// v3.46.0 — ROADMAP 56b AND 56c, both small and both about a control that makes
//           a promise it does not keep.
//           (b) ⚠️ `Edit` AND `Del` WERE THE ONLY TWO BUTTONS IN THE CHAPTER ROW
//           WITHOUT A HINT, and Del is the destructive one — the button where a
//           moment's hesitation is worth most. Jake: "about, merge, split and
//           body are great. Edit and Del don't have them." ⚠️ Del's hint says the
//           thing that is NOT obvious: removing a chapter here stages a removal,
//           and the chapter document is pruned when you upload (v3.22.0).
//           (c) ⚠️⚠️ #repair-titles-btn HAD NO HOVER, AND THE CAUSE WAS NOT
//           ROUND 59. This button is BUILT IN JS and set `background` through
//           style.cssText, so it was never in that round's sweep of the eighteen
//           inline backgrounds — and an inline value beats every selector, so
//           `button:hover` could not reach it. The colour is `btn-bg-3a2200` in
//           admin.html v1.9.0 now, with `btn-tint` for the brightness.
//           ⚠️ THE OTHER DEAD HOVER WAS THE CLASS MANAGER'S DELETE, and it was a
//           worse bug than a missing glow — see lessons-admin.js v1.17.0.
```

### lessons-admin.js v1.15.0 — archived by Round 151 (Olympia), 8-entry budget

Pushed over by v1.23.0 (the CSV import receipt). Verbatim, pointer lines included.

```
// v1.15.0 — ⭐ ROADMAP §10.H — THE MEASUREMENT JAKE ASKED FOR FIRST, unbuilt for
// five rounds and shipped here for ZERO EXTRA READS. scanForStuck() already reads
// every record it needs — one lessonProgress subcollection per filtered student —
// so the per-lesson aggregate rides the same sweep. A second button would have
// re-read ~300 documents to answer a neighbouring question about the same data.
// ⚠️⚠️ TWO COLUMNS, NOT ONE: replay-rate high with a HIGH pass rate is the strong
// ones coasting; the same number with a LOW pass rate is the struggling ones
// grinding. Opposite problems, opposite fixes, and one "attempts" column cannot
// tell them apart. ⚠️ It sums runAttempts, NOT `attempts` — a student stuck on
// run 2 of 12 has attempts: 0 and is exactly who this is looking for (§0.-13).
// ⚠️ A🔥 counts are recorded from 2026-08-25 onward only; a dash means NOT
// RECORDED, not zero earned, and the table footnote says so.
//
// ⚠️ v1.14.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS, along with its
// own pointer lines to v1.13.2/v1.13.1/v1.13.0/v1.12.0/v1.11.0 — all moved
// together, unchanged.
//
```

### lessons-admin.js v1.14.0 — archived this round, 8-entry budget

Pushed over by v1.22.0 (ROADMAP 58 step two, the per-class week anchor).
Verbatim. Its own pointer lines to v1.13.2/v1.13.1/v1.13.0/v1.12.0/v1.11.0
move down with it, unchanged, and still work from here.

```
// v1.14.0 — ⚠️⚠️ ROADMAP 11 — A STUDENT IN A CLASS BUT NOT A SCHOOL. THREE
//           writers assigned a class and only TWO wrote schoolId; the
//           single-student save and _bulkAssign() sent classId alone, so the
//           student had NO building — visible under "All schools", invisible
//           under their own, missing from every school-filtered report. Jake's
//           own son, three rounds running. ⚠️ _schoolIdForClass() is now the ONE
//           answerer and it FALLS BACK TO THE CLASS DOCUMENT: _classCache is
//           filled when the CLASSES panel opens, so a fix reading it directly
//           would have looked right and written '' exactly as the bug did.
//           ⚠️ The CSV lookup is PER ROW — a rollover file can name a different
//           class on every line. tests/class-assign-test.mjs.

⚠️ v1.13.2's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (8-entry
budget, Round 80, Imperial). It was itself a header-only stub pointing at
four earlier archives; those pointers (below) are untouched and still work.

⚠️ v1.13.1's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 76).
⚠️ v1.13.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 74).
⚠️ v1.12.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 71).
⚠️ v1.11.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 64).
It is the read-side of the source split.

⚠️ v1.13.2 — v1.8.1, v1.8.0, v1.7.1 and v1.7.0 moved to CHANGELOG.md
   § ARCHIVED FILE HEADERS. Nothing deleted.
```

### lessons-admin.js v1.13.2 — archived by Round 80 (Imperial), 8-entry budget

Pushed over by v1.21.0 (ROADMAP 62, the Teachers multi-select). Verbatim,
nothing deleted. It was already a header-only stub with no code of its own —
its whole content was a pointer to an earlier archival, and the four
one-line pointers it introduced (`v1.13.1`, `v1.13.0`, `v1.12.0`, `v1.11.0`,
plus an older one for `v1.8.1`/`v1.8.0`/`v1.7.1`/`v1.7.0`) are UNTOUCHED and
still sit in the live header below where this entry used to be — they don't
count against the budget, so there was no reason to move them too.

```
// v1.13.2 — HEADER ONLY, NO CODE. Four older entries moved to CHANGELOG.md
//           § ARCHIVED FILE HEADERS; this file was over the build panel's
//           entry budget. See versions.js v1.12.0.
//
```

### admin.js v3.33.0 — archived by Round 59 (Jewett), 8-entry budget

⚠️ **TWO LIVE COMMENTS STILL CITE v3.33.0** — `admin.js` line 671 ("WRITES THE
SPAN, NOT THE WHOLE FOOTER") and `tests/session-merge-test.mjs`, which asserts
the dead v3.33.0 HUD reset is gone. The pointer folded into v3.42.0's entry is
load-bearing, not courtesy. ⚠️ It also carried the v3.32.0 pointer, which is
the entry directly below this one — both resolve here, nothing is deleted.

```
// v3.33.0 — ROADMAP 16. The build panel, and admin.html is now registered in
//           versions.js SOURCES — a stale admin.js was previously invisible to
//           the one instrument built to find stale files, which is backwards for
//           the file that writes every book. ⚠️ The version line now writes a
//           SPAN inside the footer, not the footer's innerText, which would
//           delete the new button.
//          ⚠ v3.32.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS
//          (8-entry budget, Round 58). It is the read-meter.js routing — ONE
//          changed import URL, no behaviour change — and it carried the v3.25.3
//          pointer, which FOUR live comments in this file depend on. NOTHING
//          DELETED; both resolve in the CHANGELOG.
//
```

### admin.js v3.32.0 — archived by Round 58 (Emerson), 8-entry budget

Pushed over by v3.41.0 (ROADMAP 42, the admin.js half). Verbatim, nothing
deleted. ⚠️ **It carries the v3.25.3 pointer, which FOUR live comments in
`admin.js` depend on** — both resolve here now, and the note folded into
v3.33.0's entry points at this section.

It is the read-meter.js routing: one changed import URL, no behaviour change,
with the shim re-exporting the whole SDK and wrapping only the billable calls.

```
// v3.32.0 — Firestore SDK routed through read-meter.js — ONE CHANGED IMPORT URL,
//           no behaviour change. The shim re-exports the whole SDK via `export *`
//           and wraps only the billable calls in counters, so every symbol this
//           file imports still resolves. `ttbMeter.report()` gives reads and
//           writes by collection AND by call site.
//           ⚠️ THE v3.25.3 ENTRY MOVED to CHANGELOG.md § ARCHIVED FILE HEADERS
//           to stay inside the 8-entry budget. NOTHING WAS DELETED, and this
//           note is load-bearing: FOUR live comments in this file cite that
//           version as their explanation and now have nowhere else to point.
//
```

### learn.js v2.37.0 — archived by Round 58 (Emerson), 8-entry budget

Second archive from this file in one round; ROADMAP 49 and 50 both landed in it.
Verbatim, nothing deleted. Cited twice in live code; the pointer folded into
v2.38.0's entry resolves here.

⚠️ **It is ROADMAP 25 — "I'm done" stamping a child a receipt shorter than the
time they typed.** Library flushed before the write, School did not, **and both
files carried comments swearing they were identical in shape.** That is why
`im-done-test.mjs` drives both files rather than one: *identical in shape is not
identical in behaviour*, which is the same lesson Round 58 met again in
`game.js`'s hard-stop modal (ROADMAP 49 §E).

```
// v2.37.0 — ⚠️⚠️ ROADMAP 25 — "I'M DONE" STAMPED A CHILD A RECEIPT SHORTER THAN
//           THE HUD THEY HAD BEEN WATCHING. 9:31 against 10:02, the gap being
//           exactly the run they were mid-way through. handleImDone() did
//           everything right — logOpenRun('done'), then `await flushStats('done',
//           true)` — but `final` was NEVER READ by the flush gate, so the flush
//           returned having written nothing and the receipt read a typing_logs it
//           had not touched. ⚠️ THE TICK INCREMENTS secondsToday AND DOES NOT SET
//           learnDirty; only saveStats() does, at RUN BOUNDARIES — so the flag was
//           false for the entire window in which a child presses this button.
//           ⚠️⚠️ A TWIN DIVERGENCE WHERE THE SIBLING WAS ALREADY CORRECT: game.js
//           gates on `!walDirty && !final && queued === 0`. Library forced the
//           write; School skipped it — and both carry comments swearing they are
//           identical in shape. IDENTICAL IN SHAPE IS NOT IDENTICAL IN BEHAVIOUR.
//           tests/im-done-test.mjs drives BOTH files.
//           ⚠️ EVERY HEADER ENTRY WAS CITED IN LIVE CODE, so v2.31.0 went to
//           CHANGELOG.md's archive rather than an uncited one; its citations
//           resolve there.
//           ⚠️ v2.36.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS
//           (8-entry budget, Round 58). ⚠️⚠️ TEN LIVE COMMENTS IN THIS FILE
//           STILL CITE v2.36.0 — the remediation stamp, the run-list rebuild,
//           both modal exits — so that pointer is load-bearing, not courtesy.
//           It is the round that stopped the 🎲 practice drill being graded as
//           the lesson's run 1.
//
```

### learn.js v2.36.0 — archived by Round 58 (Emerson), 8-entry budget

Pushed over the budget by v2.44.0 (ROADMAP 49, the stale hard-stop overlay).
Verbatim, nothing deleted.

⚠️⚠️ **TEN LIVE COMMENTS IN `learn.js` STILL CITE v2.36.0** — `remediationRun`'s
guard, the run-list rebuild in `startLesson()`, the `practice` stamp on the
session record, both modal exits, and the note that records written *before*
v2.36.0 carry no stamp and cannot be told from real runs. **So this is where
those citations resolve**, and the pointer left in v2.37.0's entry is
load-bearing rather than courtesy — §0.-30.G's rule about checking for citations
before archiving an entry.

It is the round that stopped the 🎲 practice-missed-keys drill being graded as
the lesson's run 1 — a clean 83-character random drill scoring A🔥 and unlocking
the next lesson.

```
// v2.36.0 — ⚠️⚠️ A REMEDIATION DRILL WAS BEING GRADED AS A RUN OF THE LESSON.
//           "🎲 Practice missed keys" replaces currentRuns with a synthetic
//           key_random drill and deliberately leaves currentLesson alone, so
//           everything downstream read it as the lesson's run 1: logRun() filed
//           a sprint under the lesson's id, recordRunOutcome() banked mastery
//           points into runScores["0"] and wrote runCount: 1 over a 12-run
//           lesson's count, and saveProgress() marked the WHOLE LESSON passed.
//           ⚠️ AND key_random IS ACCURACY-ONLY, so a clean 83-character random
//           drill scored A🔥 and unlocked the next lesson. remediationRun now
//           branches ABOVE the isLastRun fork — both modals write, so a guard in
//           one still grades a multi-chunk drill. ⚠️ THE MINUTES STILL COUNT, in
//           BOTH records: this is NOT ROADMAP 10's practice run, and suppressing
//           them would manufacture item 4's divergence. tests/remediation-test.mjs.
//           ⭐ ROADMAP 15 — runGrades/runFires store the grade WHERE IT IS
//           EARNED (runScores is a SUM and cannot tell one A🔥 from two A's), and
//           the grade rule moved to run-grade.js so reports.html can reconstruct
//           without a second copy of it. Rule 9: the copies here are DELETED.
//
```

### admin.js v3.31.2 — archived by Round 57 (Bar-Lock), 8-entry budget

Second archive from this file in one round; the ladder extraction pushed it back
over 8. Verbatim, nothing deleted.

⚠️ **It records `ADMIN_EMAILS` collapsing to one home in `firebase-config.js`** —
four hand-maintained copies, nothing drifted, *"which is luck, not design."*
Worth reading next to Round 57's ladder extraction, which is the same move for
the same reason: `build-panel-test.mjs` §E fails if a second literal list
reappears under any name, and `metadata-map-test.mjs` Part F now does the
equivalent for the licence ladder.

```
// v3.31.2 — IMPORT ONLY, NO BEHAVIOUR. ADMIN_EMAILS is imported from
//           firebase-config.js instead of declared here. It was one of FOUR
//           hand-maintained copies of the same two addresses; nothing had
//           drifted, which was luck. HANDOFF §0.-20.H. v3.25.2's entry moved
//           to CHANGELOG.md § ARCHIVED FILE HEADERS — this file was one over
//           the 8-entry budget once v3.31.2 was added.
//
// Book authoring: EPUB import, chapter editor, metadata and tags, language
// filter, CSV export. Hosts the Lessons and Staff panels from their own files.
//
```

### game.js v3.42.0 and learn.js v2.35.0 — archived by Round 57 (Bar-Lock), 8-entry budget

Both files hit the 8-entry budget in the same round for the same change
(ROADMAP 9). Archived verbatim; nothing deleted.

⚠️ **game.js v3.42.0 is "I'm Done" (ROADMAP 0d)** and THREE entries still in the
live header cite it — v3.42.1, v3.42.2 and v3.42.3 are all follow-ups to it.
This block is where those pointers resolve.

⚠️ **learn.js v2.35.0 is the "open at the first run that still counts" rule**,
and it is the behaviour ROADMAP 34 is about to be measured against: it is why a
student re-entering a lesson lands on their first unmastered run rather than at
the top. Read it before touching the mastery lock.

```
// v3.42.0 — "I'M DONE" (ROADMAP item 0d). A student-facing exit that files the
//           open sprint and takes a `final` flush, then shows receipt.js's
//           stamped card. ⚠️ IT IS A RECEIPT, NOT A SAVE BUTTON — nothing is
//           gated on it, nothing warns if it is skipped, and ← Library and
//           (Logout) remain untouched. See handleImDone() and receipt.js.
//
// Typing engine, sprint timer, WPM/accuracy, streaks, leaderboard, practice
// mode, chapter navigation, all modals, write-ahead-log persistence.
//
```

```
// v2.35.0 — ⚠️⚠️ A LESSON NOW OPENS AT THE FIRST RUN THAT STILL COUNTS. Jake:
//           "if the first one is locked, students have no way to get to the
//           second run legitimately." Runs are typed in order, so a student whose
//           run 1 was mastered had to replay it FOR NOTHING to reach the run that
//           still pays — the gate was taxing the student it meant to move along.
//           firstOpenRunIdx() is well-defined because DOWNWARD CLOSURE makes the
//           mastered runs a PREFIX and the open runs a SUFFIX; loosen closure and
//           it must be rewritten, not patched. tests/run-mastery-test.mjs — which
//           learn.js had CITED SINCE ROUND 32 WITHOUT IT EXISTING, now written.
//
```

### game.js v3.42.0 and learn.js v2.35.0 — archived by Round 57 (Bar-Lock), 8-entry budget

Both files hit the 8-entry budget in the same round, for the same change
(ROADMAP 9). Archived verbatim, nothing deleted.

⚠️ **game.js v3.42.0 is "I'm Done" (ROADMAP 0d)** and three later entries still
in the live header cite it — v3.42.1, v3.42.2 and v3.42.3 are all follow-ups to
it. This block is where those pointers resolve.

⚠️ **learn.js v2.35.0 is the "open at the first run that still counts" rule**,
which is the behaviour ROADMAP 34 is about to be measured against: it is the
reason a student re-entering a lesson lands on their first unmastered run rather
than at the top. Read it before touching the mastery lock.

```
// v3.42.0 — "I'M DONE" (ROADMAP item 0d). A student-facing exit that files the
//           open sprint and takes a `final` flush, then shows receipt.js's
//           stamped card. ⚠️ IT IS A RECEIPT, NOT A SAVE BUTTON — nothing is
//           gated on it, nothing warns if it is skipped, and ← Library and
//           (Logout) remain untouched. See handleImDone() and receipt.js.
//
// Typing engine, sprint timer, WPM/accuracy, streaks, leaderboard, practice
// mode, chapter navigation, all modals, write-ahead-log persistence.
//
// ── Full history: CHANGELOG.md § game.js ──────────────────────────────────
//
// ⚠️ v3.43.0 — 33 OLDER ENTRIES (v3.39.0 back to v3.17.0) MOVED TO CHANGELOG.md
//    § ARCHIVED FILE HEADERS. Nothing was deleted. The header budget is
//    PROPORTIONAL now — see versions.js's HEADER_MAX_LINES — so this block is
//    allowed to grow as the file does. The ENTRY budget is not proportional and
//    is the one that fired: a changelog nobody scrolls to the bottom of is the
//    defect, and it does not get better because the file got bigger.
//
// ── Load-bearing. Do not "simplify" these ─────────────────────────────────
//
//   * The write-ahead log is MORE durable than the per-sentence writes it
//     replaced. visibilitychange:hidden is the flush event that matters;
//     beforeunload does not fire reliably on Chromebooks.
//   * The leaderboard cache is deliberately NOT busted on the hot path.
//     Doing so cost ~$34,300/year at 7,000 students.
//   * VIEW_MODE is `let`. It changes at runtime three ways: Settings, the
//     splash, and reconciliation against the student's Firestore profile.
//   * applyViewMode() must replay textLoaded + positionSet. A renderer
//     mounted mid-session missed those events and will draw nothing.
import { db, auth, ADMIN_EMAILS, isStaffUser } from "./firebase-config.js";
// ROADMAP item 10's gate lives in School, but its clock is fed from BOTH pages —
// Jake: "when I say a month, I mean a month of typing ANYTHING". A student who
// spends the period in Library is having an active day, and a School lesson must
// know about it. ⚠️ THIS FILE IMPORTS THE MODULE ONLY TO COUNT DAYS; it renders
// no lesson gate and must not start.
import { activeDayPlan } from "./lesson-gate.js";
// The day/week counters' WAL, shared with learn.js. Extracted BECAUSE this
// file's WAL was the bug: one key held reading position (book-scoped) and the
// time counters (not book-scoped), and walRecover()'s correct bookId guard
// meant the counters were declined on a book switch and then overwritten.
import { statsWalSave, statsWalRecover } from "./stats-wal.js";
// The sprint/run history queue, shared with learn.js. Extracted BECAUSE the
// rollup writer lived here and nowhere else: lesson mode wrote no sprint detail
// at all, and this file dated every rollup at flush time rather than at typing
// time. See session-log.js for both defects.
import {
    sessionLogInit, sessionLogPush, sessionLogFlush,
    // sessionLogPendingSeconds is NOT imported — see the daylog.js import note.
    sessionLogPending, sessionLogAdopt, sessionLogTake, GUEST_QUEUE_UID,
} from "./session-log.js";
// The time readout, shared with learn.js. Extracted BECAUSE this file's timer
// slot held three different quantities depending on settings, and School's held a
// fourth. DOM-free: it returns strings and this file writes them.
import { hudStrings, HUD_VERSION, hudCacheSave, hudCacheLoad,
         celebrationDone, celebrationMark } from "./hud.js";
// ⚠️ v3.41.0 — THE CELEBRATIONS MOVED OUT. They were a hand-maintained twin of
// learn.js's, and the two had already drifted. celebrate.js owns them now; this
// file decides WHETHER to celebrate, that file decides HOW. Do not re-add a
// local launchFireworks() — "make the fireworks bigger" must stay ONE edit.
// showGoalToast is intentionally NOT imported: celebrate.js raises its own
// toast as part of each celebration. It stays exported there for any future
// caller that wants the banner without the animation.
import { launchConfetti, launchFireworks } from "./celebrate.js";
import { showReceipt } from "./receipt.js";
// ⚠️ HANDOFF §0.0 — the student now reads the GRADED document. See daylog.js.
// ⚠️ readDaySessions/projectDayTotal are NOT imported. They exist in daylog.js
// and are used by nothing shipped — v3.34.0 reverted the projection. Leaving the
// import in would make it one keystroke to re-enable a grade computed from
// records known to overlap. See HANDOFF §0.0 before touching this line.
import { readWeek, invalidateWeek, applyWeekToStats, dayLogPayloadFor, SOURCE_SPLIT_CUTOVER, DAYLOG_VERSION,
         carryOverPlan, carryOverPayloadFor, sourceTotalsOf } from "./daylog.js";
import { qualifyingChars, VARIETY_FLOOR_VERSION } from "./variety-floor.js";
// The version footer's three primary reads (this html file, this js file's own
// VERSION, style.css) plus the lazy full-build panel on hover. See
// updateVersionBanner() below and the header on readOneDeployedVersion() for
// why this doesn't just re-fetch game.js from inside itself.
import { readOneDeployedVersion, readDeployedVersions, renderBuildList,
         countBuildNotes, renderHiddenNotesLine,
         readAppliedCssVersion } from "./versions.js";
// serverTimestamp is imported for ONE purpose: to hand it to session-log.js so
// rollups carry a clock the student cannot set. It is not used anywhere else in
// this file, and ⚠️ it must not be: a serverTimestamp() sentinel inside a
// setDoc(merge:true) on typing_logs would be a second
// dating scheme on the documents Round 12 spent a day reconciling.
import { doc, getDoc, setDoc, deleteDoc, getDocs, collection, addDoc, query, orderBy, limit, where, updateDoc, getCountFromServer, serverTimestamp, arrayUnion } from "./read-meter.js";
import { noteDay, ensureSince } from "./logdays.js";
import {
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
    signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";

// ⚠️ THIS LINE IS THE VERSION — the comment at the top of the file is decoration.
// versions.js parses THIS, the footer renders THIS, and ROADMAP's verification
// steps tell Jake to read THIS. It sat at "3.38.0" across six releases, through
// the whole of Round 26, and the stale-day fix that shipped in v3.38.1 was
// therefore invisible from the chair. Bump it in the SAME EDIT as the header
// entry above, always. tests/version-stamp-test.mjs now fails the suite if you
// do not.
const VERSION = "3.47.0";

// Hand the shared session queue its Firestore surface. Done at module scope,
// once, because session-log.js imports no SDK of its own on purpose — one page
// controller's Firestore version is the only one that should ever be in play.
//
```

```
// v2.35.0 — ⚠️⚠️ A LESSON NOW OPENS AT THE FIRST RUN THAT STILL COUNTS. Jake:
//           "if the first one is locked, students have no way to get to the
//           second run legitimately." Runs are typed in order, so a student whose
//           run 1 was mastered had to replay it FOR NOTHING to reach the run that
//           still pays — the gate was taxing the student it meant to move along.
//           firstOpenRunIdx() is well-defined because DOWNWARD CLOSURE makes the
//           mastered runs a PREFIX and the open runs a SUFFIX; loosen closure and
//           it must be rewritten, not patched. tests/run-mastery-test.mjs — which
//           learn.js had CITED SINCE ROUND 32 WITHOUT IT EXISTING, now written.
//
import { db, auth, ADMIN_EMAILS, isStaffUser } from "./firebase-config.js";
// ROADMAP item 10 — the lesson-farming gate. ⚠️ PURE MODULE, NO FIRESTORE: every
// rule in it is a function of numbers this file passes in, which is why the whole
// design is covered by lesson-gate-test.mjs without driving a browser.
import { activeDayPlan, activeDayCountOf, fireCountOf, isMastered,
         lessonModeFor, runModeFor, runScoreOf, runMastered, pointsForGrade,
         lastLockDayOf, furthestIndexOf, reachBackFor,
         MASTERY_POINTS, MASTERY_FIRE_COUNT, REACH_BACK_DAYS } from "./lesson-gate.js";
// ROADMAP item 15 — the grade rule. ⚠️ PURE MODULE, AND THE ONLY COPY: every
// function below used to live in this file, and reports.html needed all of them
// to reconstruct a grade. Two copies of calculateGrade() is the shape Rule 9
// forbids, so the copies here were DELETED in the same deploy that added this
// import. ⚠️ gatesForRun() TAKES THE LESSON'S GATES AS AN ARGUMENT now — the
// old one read `currentLesson` out of module scope, which is what made it
// impossible to call from anywhere else.
import { calculateGrade, gradeAdvances, gatesForRun, betterGrade,
         chunkSequence, DRILL_TYPES, FIRE_GRADE, GRADE_ORDER,
         REACH_HOME_COMPANION, CHUNK_TARGET, CHUNK_SLACK,
         RUN_GRADE_VERSION } from "./run-grade.js";
// The day/week counters' WAL, shared with game.js. It is a separate module
// because the counters are the one piece of state that is true regardless of
// which page or which book a student is on, and both previous copies of it were
// scoped to something narrower than that. See stats-wal.js for the bug.
import {
    statsWalSave, statsWalRecover,
    guestAccumSave, guestAccumLoad, guestAccumClear
} from "./stats-wal.js";
// The sprint/run history queue, shared with game.js. ⚠️ THIS FILE HAD NO SESSION
// LOGGING OF ANY KIND BEFORE v2.6.0 — see the header. A run is the lesson-mode
// equivalent of a sprint: a bounded stretch of typing with a duration, a
// character count and a derived WPM, which is exactly what the module stores.
import {
    sessionLogInit, sessionLogPush, sessionLogFlush, sessionLogPending,
    sessionLogAdopt, sessionLogTake, GUEST_QUEUE_UID,
} from "./session-log.js";
// The time readout, shared with game.js. ⚠️ Both pages render the SAME string in
// the SAME element id — see hud.js for why that is the whole point.
import { hudStrings, HUD_VERSION, hudCacheSave, hudCacheLoad,
         celebrationDone, celebrationMark, fmt } from "./hud.js";
// ⚠️ v2.26.0 — THE "copied from game.js" BLOCK IS GONE, and its header said so
// in as many words for months. celebrate.js owns the celebrations; School and
// Library now show the SAME one. Do not copy it back.
// showGoalToast is intentionally NOT imported: celebrate.js raises its own
// toast as part of each celebration. It stays exported there for any future
// caller that wants the banner without the animation.
import { launchConfetti, launchFireworks } from "./celebrate.js";
import { showReceipt } from "./receipt.js";
// ⚠️ ROADMAP 0b. The reading-font model MOVED here from this file in v2.28.0 —
// there is no local copy left and there must not be a new one. `openMenuModal()`
// in game.js is deliberately NOT imported: it reaches into book, chapter, sprint
// and view state School has none of. This module is its shape, not its body.
import { openSettingsPanel, buildSettingsButton, applyDrillFont, readDrillFont,
         SETTINGS_PANEL_VERSION } from "./settings-panel.js";
// ⚠️ HANDOFF §0.0 — the student now reads the GRADED document. See daylog.js.
// ⚠️ readDaySessions/projectDayTotal deliberately NOT imported — v2.19.0
// reverted the projection. See HANDOFF §0.0.
import { readWeek, invalidateWeek, applyWeekToStats, dayLogPayloadFor, SOURCE_SPLIT_CUTOVER, DAYLOG_VERSION,
         carryOverPlan, carryOverPayloadFor, sourceTotalsOf } from "./daylog.js";
import { qualifyingChars, VARIETY_FLOOR_VERSION } from "./variety-floor.js";
// ⚠️ v2.23.0 — THE DRILL TEXT FILTER. A student reported "ass" in a lesson.
// Whole-group matching on Jake's ruling: `lass`, `mass` and `asse` are FINE.
// See drill-filter.js's header — it holds the ruling and its edge cases.
import { safeGroup, DRILL_FILTER_VERSION } from "./drill-filter.js";
// The version footer's three primary reads (this html file, this js file's own
// LEARN_VERSION, style.css) plus the lazy full-build panel on hover. ⚠️ SAME
// STRUCTURE AS game.js, ON PURPOSE — see updateVersionFooter() below.
import { noteDay, ensureSince } from "./logdays.js";
import { readOneDeployedVersion, readDeployedVersions, renderBuildList,
         countBuildNotes, renderHiddenNotesLine,
         readAppliedCssVersion } from "./versions.js";
import {
    collection, getDocs, query, where, doc, getDoc, setDoc, addDoc, deleteDoc,
    // Aggregation query. Firestore bills getCountFromServer at ONE read per up
    // to 1000 matched index entries, which is what makes the lessons cache
    // validation cost 1 read instead of ~80. Available since SDK v9.11.
    getCountFromServer,
    // v3.46.0 — for logdays.js's ledger write. See the noteDay() call in the
    // flush path below and the ordering rule in logdays.js's header.
    updateDoc, arrayUnion,
    // v2.7.1 — for session-log.js's `serverAt` and nothing else. ⚠️ Do not reach
    // for it in flushStats(): a sentinel inside the typing_logs or
    // typing_logs merge writes would be a second dating scheme on the
    // two documents Round 12 spent a day getting to agree.
    serverTimestamp
} from "./read-meter.js";
import {
    onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
    FINGER_COLORS, FINGER_NAMES, LAYOUTS, KB_VERSION,
    createKeyboard, buildFingerMap, getFingerInfo,
    createHandGuide, buildFingerSVG, setHandGuideToChar, setHandGuideToChars,
    resetHandGuideToHome, colorKeyboardKeys, flashFingerPressed,
    getHomePositions, getKeyCenterInKB, toggleKeyboardCase
} from "./keyboard.js";

// ─── Constants ────────────────────────────────────────────────────────────────
// ⚠️ THIS LINE IS THE VERSION — the comment at the top of the file is decoration.
// versions.js parses THIS, the footer renders THIS, and ROADMAP's verification
// steps tell Jake to read THIS. It sat at "2.23.1" across five releases. Bump it
// in the SAME EDIT as the header entry above, always.
// tests/version-stamp-test.mjs now fails the suite if you do not.
const LEARN_VERSION = "2.43.0";

// Hand the shared session queue its Firestore surface, once, at module scope.
// session-log.js imports no SDK of its own on purpose — see that file.
//
// ⚠️ THIS LINE MUST MATCH game.js's. Both page controllers configure the same
// shared module, and a dependency passed on one side and not the other means
// School and Library write differently shaped documents — which is the R2
// symmetry failure DESIGN-TELEMETRY.md exists to prevent, in its smallest
// possible form. session-merge-test.mjs Part C asserts the two calls agree.
//
```

### admin.js v3.31.1 — archived by Round 57 (Bar-Lock), 8-entry budget

⚠️ **Archived, not deleted, and it is the entry that predicted this round.** It
records two import-metadata defects found by `metadata-map-test.mjs` after that
harness had been dismissed for several rounds as *"a book-metadata question, not
an app defect."* Round 57 found the same harness's next 39 assertions dismissed
the same way, in writing — and those WERE rot. The opposite error, from the same
habit of ruling on a red harness without opening it.

⚠️ **Its half (1) is why 72 of 74 books now map to the combined licence.** That
is the fix which made `dc:rights` read ALL its elements rather than only the
first, so a book carrying a public-domain statement AND a CC0 dedication keeps
both. The bookclean pipeline now emits a single sentence carrying both halves,
and the same code path serves it.

```
// v3.31.1 — TWO IMPORT-METADATA DEFECTS, both surfaced by the harness that had
//           been failing 42 assertions for several rounds and was recorded in
//           HANDOFF §6 item 3 as "a book-metadata question, not an app defect."
//           It was an app defect. Twice.
//
//           (1) dc:rights read only its FIRST element. Standard Ebooks emits
//           two — a short "Public domain (United States)" and then the CC0
//           dedication — so every SE book carrying both had the CC0 half of its
//           licence silently dropped at import. Identical in shape to the
//           dc:source bug fixed in v3.26.0, sitting two lines away.
//
//           (2) readInBookSignals() no longer loses the transcriber credit on a
//           bookclean'd Gutenberg import. The pass strips the
//           #pg-machine-header wrapper and keeps its contents; the Credits
//           lookup was scoped to that id and therefore found nothing on all
//           thirteen cleaned Gutenberg books in library/. Falls back to the
//           whole document, gated on the page mentioning gutenberg.org so the
//           original protection against "Credits" in book prose survives.
//           Found by tests/metadata-map-test.mjs v1.4.0 — the harness that had
//           been failing 42 assertions for several rounds and was recorded as
//           "not an app defect."
//
```

### admin.js v3.28.0 and v3.27.0 — archived by Round 55, 8-entry budget

⚠️ **admin.js still cites both in live code** — v3.28.0 five times and v3.27.0
four, including one citation of v3.28.0 from inside the v3.29.0 entry itself.
This block is where those pointers resolve.

⚠️⚠️ **THEY WERE ARCHIVED IN THE ROUND THAT CAUGHT ADMIN.JS LYING ABOUT ITS OWN
VERSION.** The constant read `3.33.0` while the header carried honest v3.34.0 and
v3.35.0 entries whose code is demonstrably present in the file
(`readStandardEbooksSignals`, `findStandardEbooksProducer`, the generic
`readEpubMetadata` contributor read). **The header was true and the constant was
stale** — the reverse of Round 27's five files, and the same defect class. The
constant is what `versions.js` parses and what the in-page build footer renders,
which is the only diagnostic available at a classroom machine, so admin.js has
been reporting a two-round-old version to the one instrument that exists to
prevent exactly this.

```
// v3.28.0 — ⚠️ THE GENRE DROPDOWN HAD NO "Custom…" OPTION AND WAS ERASING DATA. The
//           population loop appended GENRES and nothing else, so the __custom__ value that
//           THREE handlers tested for could never occur and Sports had no way back into the
//           list. Worse, the load path was `genreSelect.value = meta.genre`: a stored genre
//           with no matching option sets selectedIndex -1, reads back as '', and the next
//           Save Metadata wrote genre:''. Proven in jsdom. Genre is now the fourth field on
//           readSelectOrCustom/writeSelectOrCustom/wireCustomSelect; Sports restored; a
//           leading blank option added, without which a fresh form defaulted to "Adventure"
//           and the autofill's !value guard declined to fill the genre it had just guessed.
// v3.27.0 — CLASSROOM EDITIONS ARE NOT PUBLIC-DOMAIN-ONLY: rewording slurs is an editorial
//           contribution and needs its own licence. readInBookSignals() does ONE spine walk
//           (cap 4) for the classroom notice, Gutenberg's origin link and its Credits row; a
//           cleaned PD-only book moves to combined PD+CC0, a CC BY book never does. New
//           'Prepared by' field; 'Cleaned up by' is now a select.
```


### learn.js v2.34.0 — archived by Round 55 (second pass), 8-entry budget

⚠️ learn.js still cites v2.34.0 in live code — the `recordRunOutcome()` header
block. This is where that pointer resolves.

```
// v2.34.0 — ⚠️⚠️ ROADMAP 14 — MASTERY IS CUMULATIVE POINTS PER **RUN**.
//           A🔥 = 2, A = 1, B and below = 0, LOCKED AT 4. recordRunOutcome()
//           banks the points where the grade already is — which is the fix for
//           item 13: the student is shown fire for a RUN and fireCount only ever
//           counted a LESSON, so Jake's record read lastGrade "A🔥" beside
//           fireCount 0 after three fireballs in a row.
//           ⚠️ DOWNWARD CLOSURE: mastering run k closes runs 0..k-1 of the SAME
//           lesson only — lesson 2 never touches lesson 1. ⚠️ practiceRun is now
//           armed PER RUN in beginStep(), not once per lesson: one lesson can
//           hold a mastered run and an unmastered one at the same time.
//           ⚠️ lastLockDay REPLACES lastAdvanceDay and stampAdvanceIfNew() is
//           GONE — the clock runs from the last LOCK, so a student grinding one
//           run no longer accrues reach-back while farming. runScorePill() shows
//           the score, because the old rule was unfalsifiable from outside.
//           tests/run-mastery-test.mjs.
//
// Lesson-mode engine, separate from game.js. Same write-ahead-log and
// coalesced-flush persistence pattern.
//
// ── Full history: CHANGELOG.md § learn.js ─────────────────────────────────
// ── Why it looks like this: PEDAGOGY-AUDIT.md ─────────────────────────────
//
// ⚠️ v2.31.0 — 39 OLDER ENTRIES (v2.26.0 back to v2.2.0) MOVED TO CHANGELOG.md
//    § ARCHIVED FILE HEADERS. Nothing was deleted. Same reasoning as game.js.
//
// ── Load-bearing ──────────────────────────────────────────────────────────
//
//   * saveProgress() uses merge:true. Without it, completing a lesson erases
//     every run-level field.
//   * ttb_learnwal_v1 and ttb_learnpos_v1 both carry an explicit `v`. Bump it
//     rather than changing the payload shape, or a mid-run student on the old
//     shape gets a corrupt resume.
//   * Do NOT scale gates by grade level. An 8th grader may have had this
//     teacher twice or never; unit position is the only honest signal.
```


### learn.js v2.33.1 — archived by Round 55, 8-entry budget

⚠️ **learn.js still cites v2.33.1 twice in live code** — the exitLessonToMap()
block (`⚠️⚠️ v2.33.1 — LEAVING A LESSON MUST BANK THE RUN, NOT JUST THE TIME.`)
and the reload note further down (`⚠️ v2.33.1 — THIS USED TO BE
loadUserProgress().then(...)`). This block is where both pointers resolve.

```
// v2.33.1 — ⚠️⚠️ ROADMAP 14b — "← MAP" BANKED THE TIME AND THREW AWAY THE RUN.
//           stopLesson() reloaded progress on the way out, and loadUserProgress()
//           opens by EMPTYING userProgress — so every run outcome recorded in
//           memory died before the scheduled flush could read it, while
//           pendingProgress still named the lesson, so the flush wrote the
//           freshly-reloaded copy back and reported success. ⚠️ THE WRITE NEVER
//           FAILED; it stored the numbers it had just read. Jake's u1_l1 read
//           runAttempts {0:1, 1:2} after a dozen runs. New exitLessonToMap()
//           flushes, refreshes the progress cache, THEN reloads, and carries
//           anything unflushed across. ⚠️ A flush added AFTER the reload would
//           read as correct and change nothing. tests/exit-flush-test.mjs.
//
```


### learn.js v2.34.1 — archived by Round 51 (Blickensderfer), 8-entry budget

⚠️ **learn.js still cites v2.34.1 once in live code** (the goals-cache hit-guard,
`⚠️⚠️ v2.34.1 — ROADMAP 11, BUG B. AN ENTRY WITH NO CLASS IS ALSO A MISS.`).
This block is where that pointer resolves.

```
// v2.34.1 — ⚠️⚠️ ROADMAP 11, BUG B — SETTINGS SAID "NO CLASS ASSIGNED" FOR 24
//           HOURS AFTER A CORRECT ASSIGNMENT. The goals cache's hit-guard only
//           rejected an entry naming a class with no className; an entry taken
//           BEFORE assignment has classId '' — falsy — and passed as a hit. A
//           direct admin write cannot clear a cache on the student's Chromebook,
//           so the unassigned state must not be cacheable at all. Paired with
//           lessons-admin.js v1.14.0, which fixes the writer half.
//
```


### learn.js v2.33.0 — archived by Round 50 (Blickensderfer), 8-entry budget

⚠️ **learn.js still cites v2.33.0 once in live code** (the build-panel note above
`loadBuildInfo()`). This block is where that pointer resolves.

```
// v2.33.0 — ⚠️ TWIN OF game.js v3.45.0. The build panel's per-page "already
//           loaded" flag is gone; versions.js v1.13.0 owns freshness. Nothing
//           about ROADMAP item 10 changed. HANDOFF §0.-22.
//
```


### session-log.js v1.3.0 — archived by Round 46 (Rem-Sho), line budget

⚠️ **session-log.js still cites v1.3.0 once in live code** (the `⚠️ SERIALIZED
— DO NOT CALL _sessionLogFlushInner DIRECTLY` note above `_flushChain`). This
block is where that pointer resolves.

```
// session-log.js v1.3.0 — the sprint/run history queue, shared by game.js and
// learn.js. The third shared module, after firebase-config.js and stats-wal.js.
//
// v1.3.0 — SERIALIZED FLUSHES. `sessionLogFlush()` is now a thin wrapper that
//          chains onto `_flushChain` and calls `_sessionLogFlushInner()`; a second
//          flush starts only after the first has resolved and cleared what it
//          wrote. This closes the duplicate-session race of 2026-08-19: clicking
//          Home fires BOTH visibilitychange:hidden and pagehide, each calling
//          flushSessionsNow() unawaited, and the second read a queue the first had
//          not cleared yet. Callers WAIT rather than being dropped — one arriving
//          mid-flush may carry records the in-flight run never saw. Guarded by
//          session-merge-test.mjs Part E, which is mutation-tested. The full
//          reasoning is in the comment block above sessionLogFlush().
//          ⚠️ HEADER REPAIR, Round 17 (Linotype): this file arrived with
//          SESSION_LOG_VERSION already set to '1.3.0' and its header still saying
//          1.2.1, so `npm run audit:versions` reported "header comment says
//          v1.2.1 — one of the two is a lie", the twelfth problem in a repo whose
//          standing count is eleven. The code was correct and complete; only the
//          header was missing. This entry was written from the file's own
//          sessionLogFlush() comment block and the concurrent round's HANDOFF §0.6
//          item 8, not invented. NOTHING EXECUTABLE WAS CHANGED.
//
```

### learn.js v2.32.0 — archived by Round 46 (Rem-Sho), 8-entry budget

⚠️ **learn.js still cites v2.32.0 in many live code comments** (ROADMAP item 10's
lesson-farming gate — the gate rule itself lives in `lesson-gate.js` and is
unaffected by this archive). Every header entry was cited when this was
archived, so there was no uncited one to take instead. **This block is where
those pointers resolve.**

```
// v2.32.0 — ⭐⭐ ROADMAP ITEM 10 — THE LESSON-FARMING GATE. Jake: "students are
//           just redoing the first three lessons indefinitely because they're
//           easy." ⚠️⚠️ THE RULE IS IN lesson-gate.js AND IT IS PURE; this file
//           only supplies numbers and draws the result. MASTERY IS WHAT CLOSES A
//           LESSON, AND ONLY MASTERY — a lesson with fewer than three A🔥 is
//           always graded and always replayable, forever, at any distance.
//           ⚠️ A PRACTICE RUN WRITES NOTHING ANYWHERE: no grade, no session, no
//           second. The three omissions are ONE decision — splitting them would
//           manufacture the exact typing_logs/typing_sessions divergence that
//           ROADMAP item 4's implausibility flag exists to detect. And it never
//           arms startGradedTimer(), so ⚠️ THE ONE INCREMENT SITE IS UNTOUCHED:
//           no new condition, nothing between the gate and the increments.
//           ⚠️ THE BANNER IS THE FEATURE, NOT DECORATION — a child typing for ten
//           minutes while the daily total does not move reads as a broken app.
//           See HANDOFF §0.-21.
//
```

### lessons-admin.js v1.10.0 — archived by Round 43 (Rem-Sho), 8-entry budget

```
// v1.10.0 — THE ROLLOVER IMPORT. A returning student kept last year's class and
//          nothing anywhere said so. Three parts:
//            1. The preview no longer claims a student with no uid is new. A
//               missing uid means only "no typing_logs in the last ROSTER_DAYS" —
//               a student who last typed in the spring is indistinguishable from
//               one who has never typed, and the old label promised "will apply
//               on first login" for the case where nothing happened at all.
//            2. A decision block, in the preview, asking what to do about
//               students who already have a class. Commit stays LOCKED until it
//               is answered. Not an overlay: it sits beside the table it is about
//               and cannot be dismissed by a stray click.
//            3. The answer travels with the record as `overwrite`, so the
//               consumer (game.js / learn.js applyPendingClassAssignment) is told
//               rather than left to guess which fact is newer. It governs BOTH
//               write paths — visible students are skipped here, queued students
//               are decided at sign-in — because an answer that applied to only
//               half the file would reproduce the original defect.
//          Also: the Create-classes button was losing its click listener to a
//          later `innerHTML +=` whenever a file had both new classes and valid
//          rows. All wiring in this panel now happens after the last write.
//          Also: the commit summary reports queued and skipped counts, not just
//          a bare "N assigned" that was true and misleading at the same time.
//
```

### learn.js v2.31.0 — archived by Round 42 (Rem-Sho), 8-entry budget

⚠️ **learn.js still cites v2.31.0 in live code comments.** Every header entry was
cited when this was archived, so there was no uncited one to take instead.
**This block is where those pointers resolve.**

```
// v2.31.0 — ⚠️ THE BUILD PANEL'S ⚠️ NOTES ARE STAFF-ONLY. versions.js v1.12.0
//           gates them and defaults to OFF; this file passes the flag and
//           re-renders from the cached results when auth changes underneath, so
//           signing in mid-session reveals them without a reload. ⚠️ TWIN OF
//           game.js v3.43.0 — the two panels must agree, and game.js has one
//           extra note (renderer drift) that School has no equivalent for by
//           construction, because keyboard.js is a STATIC import here. The
//           readability half of the fix is in adventure.css v1.0.3 and
//           style.css v3.8.1; nothing in this file was the cause. §0.-20.
//
```

### learn.js v2.31.0 — archived by Round 42 (Rem-Sho), 8-entry budget

⚠️ **learn.js still cites v2.31.0 in 2 live code comment(s).** Every header entry
was cited when this was archived, so there was no uncited one to take instead.
**This block is where those pointers resolve.**

```
// v2.31.0 — ⚠️ THE BUILD PANEL'S ⚠️ NOTES ARE STAFF-ONLY. versions.js v1.12.0
//           gates them and defaults to OFF; this file passes the flag and
//           re-renders from the cached results when auth changes underneath, so
//           signing in mid-session reveals them without a reload. ⚠️ TWIN OF
//           game.js v3.43.0 — the two panels must agree, and game.js has one
//           extra note (renderer drift) that School has no equivalent for by
//           construction, because keyboard.js is a STATIC import here. The
//           readability half of the fix is in adventure.css v1.0.3 and
//           style.css v3.8.1; nothing in this file was the cause. §0.-20.
//
//
//
//
//
//
// Lesson-mode engine, separate from game.js. Same write-ahead-log and
// coalesced-flush persistence pattern.
//
// ── Full history: CHANGELOG.md § learn.js ─────────────────────────────────
// ── Why it looks like this: PEDAGOGY-AUDIT.md ─────────────────────────────
//
// ⚠️ v2.31.0 — 39 OLDER ENTRIES (v2.26.0 back to v2.2.0) MOVED TO CHANGELOG.md
//    § ARCHIVED FILE HEADERS. Nothing was deleted. Same reasoning as game.js.
//
// ── Load-bearing ──────────────────────────────────────────────────────────
//
//   * saveProgress() uses merge:true. Without it, completing a lesson erases
//     every run-level field.
//   * ttb_learnwal_v1 and ttb_learnpos_v1 both carry an explicit `v`. Bump it
//     rather than changing the payload shape, or a mid-run student on the old
//     shape gets a corrupt resume.
//   * Do NOT scale gates by grade level. An 8th grader may have had this
//     teacher twice or never; unit position is the only honest signal.
import { db, auth, ADMIN_EMAILS, isStaffUser } from "./firebase-config.js";
// ROADMAP item 10 — the lesson-farming gate. ⚠️ PURE MODULE, NO FIRESTORE: every
// rule in it is a function of numbers this file passes in, which is why the whole
// design is covered by lesson-gate-test.mjs without driving a browser.
import { activeDayPlan, activeDayCountOf, fireCountOf, isMastered,
         lessonModeFor, runModeFor, runScoreOf, runMastered, pointsForGrade,
         lastLockDayOf, furthestIndexOf, reachBackFor,
         MASTERY_POINTS, MASTERY_FIRE_COUNT, REACH_BACK_DAYS } from "./lesson-gate.js";
// ROADMAP item 15 — the grade rule. ⚠️ PURE MODULE, AND THE ONLY COPY: every
// function below used to live in this file, and reports.html needed all of them
// to reconstruct a grade. Two copies of calculateGrade() is the shape Rule 9
// forbids, so the copies here were DELETED in the same deploy that added this
// import. ⚠️ gatesForRun() TAKES THE LESSON'S GATES AS AN ARGUMENT now — the
// old one read `currentLesson` out of module scope, which is what made it
// impossible to call from anywhere else.
import { calculateGrade, gradeAdvances, gatesForRun, betterGrade,
         chunkSequence, DRILL_TYPES, FIRE_GRADE, GRADE_ORDER,
         REACH_HOME_COMPANION, CHUNK_TARGET, CHUNK_SLACK,
         RUN_GRADE_VERSION } from "./run-grade.js";
// The day/week counters' WAL, shared with game.js. It is a separate module
// because the counters are the one piece of state that is true regardless of
// which page or which book a student is on, and both previous copies of it were
// scoped to something narrower than that. See stats-wal.js for the bug.
import {
    statsWalSave, statsWalRecover,
    guestAccumSave, guestAccumLoad, guestAccumClear
} from "./stats-wal.js";
// The sprint/run history queue, shared with game.js. ⚠️ THIS FILE HAD NO SESSION
// LOGGING OF ANY KIND BEFORE v2.6.0 — see the header. A run is the lesson-mode
// equivalent of a sprint: a bounded stretch of typing with a duration, a
// character count and a derived WPM, which is exactly what the module stores.
import {
    sessionLogInit, sessionLogPush, sessionLogFlush, sessionLogPending,
    sessionLogAdopt, sessionLogTake, GUEST_QUEUE_UID,
} from "./session-log.js";
// The time readout, shared with game.js. ⚠️ Both pages render the SAME string in
// the SAME element id — see hud.js for why that is the whole point.
import { hudStrings, HUD_VERSION, hudCacheSave, hudCacheLoad,
         celebrationDone, celebrationMark, fmt } from "./hud.js";
// ⚠️ v2.26.0 — THE "copied from game.js" BLOCK IS GONE, and its header said so
// in as many words for months. celebrate.js owns the celebrations; School and
// Library now show the SAME one. Do not copy it back.
// showGoalToast is intentionally NOT imported: celebrate.js raises its own
// toast as part of each celebration. It stays exported there for any future
// caller that wants the banner without the animation.
import { launchConfetti, launchFireworks } from "./celebrate.js";
import { showReceipt } from "./receipt.js";
// ⚠️ ROADMAP 0b. The reading-font model MOVED here from this file in v2.28.0 —
// there is no local copy left and there must not be a new one. `openMenuModal()`
// in game.js is deliberately NOT imported: it reaches into book, chapter, sprint
// and view state School has none of. This module is its shape, not its body.
import { openSettingsPanel, buildSettingsButton, applyDrillFont, readDrillFont,
         SETTINGS_PANEL_VERSION } from "./settings-panel.js";
// ⚠️ HANDOFF §0.0 — the student now reads the GRADED document. See daylog.js.
// ⚠️ readDaySessions/projectDayTotal deliberately NOT imported — v2.19.0
// reverted the projection. See HANDOFF §0.0.
import { readWeek, applyWeekToStats, dayLogPayloadFor, SOURCE_SPLIT_CUTOVER, DAYLOG_VERSION,
         carryOverPlan, carryOverPayloadFor, sourceTotalsOf } from "./daylog.js";
import { qualifyingChars, VARIETY_FLOOR_VERSION } from "./variety-floor.js";
// ⚠️ v2.23.0 — THE DRILL TEXT FILTER. A student reported "ass" in a lesson.
// Whole-group matching on Jake's ruling: `lass`, `mass` and `asse` are FINE.
// See drill-filter.js's header — it holds the ruling and its edge cases.
import { safeGroup, DRILL_FILTER_VERSION } from "./drill-filter.js";
// The version footer's three primary reads (this html file, this js file's own
// LEARN_VERSION, style.css) plus the lazy full-build panel on hover. ⚠️ SAME
// STRUCTURE AS game.js, ON PURPOSE — see updateVersionFooter() below.
import { noteDay, ensureSince } from "./logdays.js";
import { readOneDeployedVersion, readDeployedVersions, renderBuildList,
         countBuildNotes, renderHiddenNotesLine,
         readAppliedCssVersion } from "./versions.js";
import {
    collection, getDocs, query, where, doc, getDoc, setDoc, addDoc, deleteDoc,
    // Aggregation query. Firestore bills getCountFromServer at ONE read per up
    // to 1000 matched index entries, which is what makes the lessons cache
    // validation cost 1 read instead of ~80. Available since SDK v9.11.
    getCountFromServer,
    // v3.46.0 — for logdays.js's ledger write. See the noteDay() call in the
    // flush path below and the ordering rule in logdays.js's header.
    updateDoc, arrayUnion,
    // v2.7.1 — for session-log.js's `serverAt` and nothing else. ⚠️ Do not reach
    // for it in flushStats(): a sentinel inside the typing_logs or
    // typing_logs merge writes would be a second dating scheme on the
    // two documents Round 12 spent a day getting to agree.
    serverTimestamp
} from "./read-meter.js";
import {
    onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
    FINGER_COLORS, FINGER_NAMES, LAYOUTS, KB_VERSION,
    createKeyboard, buildFingerMap, getFingerInfo,
    createHandGuide, buildFingerSVG, setHandGuideToChar, setHandGuideToChars,
    resetHandGuideToHome, colorKeyboardKeys, flashFingerPressed,
    getHomePositions, getKeyCenterInKB, toggleKeyboardCase
} from "./keyboard.js";

// ─── Constants ────────────────────────────────────────────────────────────────
// ⚠️ THIS LINE IS THE VERSION — the comment at the top of the file is decoration.
// versions.js parses THIS, the footer renders THIS, and ROADMAP's verification
// steps tell Jake to read THIS. It sat at "2.23.1" across five releases. Bump it
// in the SAME EDIT as the header entry above, always.
// tests/version-stamp-test.mjs now fails the suite if you do not.
```

### lessons-admin.js v1.11.1 — archived by Round 41 (Rem-Sho), 8-entry budget

```
// v1.11.1 — follows reports.html v2.13.1: the legacy `seconds` field is now
//          SUMMED with the split fields rather than superseded by them, so time
//          recorded earlier the same day by pre-split code isn't dropped.
//
```

### learn.js v2.30.0 — archived by Round 41 (Rem-Sho) to stay inside the 8-entry budget

```
// v2.30.0 — THE CORNER ID STAMP IS GONE. renderIdStamp() deleted; the student ID
//           lives in the ⚙ panel only, with click-to-copy carried over. Twin
//           deleted from game.js in the same commit. ⚠️ HANDOFF §2's deploy check
//           referenced the stamp and has been rewritten. §0.-19.
```

### versions.js v1.7.0 — archived by Round 41 (Rem-Sho) to stay inside the 8-entry budget

```
// v1.7.0 — registers game.html and learn.html, and exports readOneDeployedVersion()
// so a page can read its OWN entry (and only its own entry) without paying for
// the full SOURCES fetch. Built for the game.html/learn.html footer redesign:
// each page shows its own html/js/css triad immediately (three small, targeted
// fetches — game.html is ~2KB, not the 210KB fetching game.js from outside it
// would cost) and defers the full cross-file list to the SAME lazy
// readDeployedVersions() index.html's build panel already uses, on first hover.
// ⚠️ game.html and learn.html carry their version the same way style.css does —
// a comment near the top, because they are markup shells with no runtime JS of
// their own to hold a constant. HEADER_EXEMPT covers them for the same reason
// it covers the stylesheets: there is no second (constant) copy to drift from.
//
//
//
//
// ⚠️ v1.12.0 — v1.4.0's entry moved to CHANGELOG.md § ARCHIVED FILE HEADERS.
//
// Explicit patterns rather than one clever regex, so an unexpected match is
// impossible and adding a file is obvious.
```

⚠️ **NOTHING HERE WAS DELETED.** These are verbatim header entries lifted out
of four files when the per-file **entry budget** fired in the build panel. The
LINE budget was raised and made proportional to file size in the same round
(`versions.js` v1.12.0), so rationale prose was left where it was — only
changelog runs moved. The entry budget is deliberately NOT proportional: a
changelog nobody scrolls to the bottom of is the defect, and it does not get
better because the file got bigger.

Each block below is exactly what stood in the file header, newest first.

### § game.js — archived header entries

⚠️ **v3.41.0 archived by Round 46 (Rem-Sho), 8-entry budget.** game.js still
cites it at two other points in the file (the version-history summary line and
the celebrate.js extraction note) — this block is where that pointer resolves.

```
// v3.41.0 — THE CELEBRATIONS MOVED TO celebrate.js, and the fireworks DOUBLED
//           there (10 shells, not 5; twice the run time). Jake's "so double it"
//           meant the display, not the odds — the weekly goal is crossed once a
//           week per child and should be impossible to miss. ⚠️ The fourth
//           hand-maintained twin found in one day, and it had already drifted.
//
```

```
// v3.39.0 — THE TWO-ROW TOP BAR (ROADMAP item 0). The left slot is now Daily
//           over context and the sprint has moved to the centre with WPM,
//           accuracy and the streak, because a sprint is a LIVE quantity and
//           was on the left only because hud.js glued it there in parentheses.
//           ⚠️ DAILY IS THE LEAD ROW AND MUST STAY THERE — hud.js v1.3.0's
//           return block has the argument, tests/hud-lead-test.mjs has the
//           assertion. `.hud-time-long` and `hud.long` are deleted, not tuned:
//           the 40-character string they compensated for no longer exists.
//           Overtime now colours the SPRINT rather than tinting the Daily
//           figure orange for a sprint event.
//
// v3.38.1 — ⚠️ THE STALE DAY CARRIED FORWARD. mergeGuestStats() period-guarded
//           the SERVER side of `live - base` and never the LIVE side — and on
//           the one path that calls it the server guard is a TAUTOLOGY, because
//           retroactiveSaveGuestSession() synthesises `lastDate: dateStr`. A
//           tab left open overnight re-authed with yesterday's day counters in
//           `live`, so `mine` was yesterday's WHOLE DAY and it landed on
//           today's typing_logs document. Two students, 2026-08-21, exact to
//           the second and the character. `liveDay` / `liveWeek` now gate the
//           contribution AND the floor. See the block above the function and
//           tests/live-period-test.mjs.
//
// v3.38.0 — ⚠️ ROADMAP ITEM 6 CONFIRMED AND FIXED. A sprint crossing midnight
//           was split correctly by the day counters (243s to yesterday, 6s to
//           today) and filed WHOLE by the session record, stamped with the day
//           it ENDED on — the observed 4m 9s rollup beside a 0m 6s daily log.
//           The tick now closes the open sprint on the OUTGOING day before it
//           resets, and the midnight check MOVED ABOVE `sprintSeconds++` so the
//           second that just elapsed is not filed under yesterday.
//           ⚠️ THE ROADMAP'S SECOND CANDIDATE IS INNOCENT — session-log.js dates
//           from the caller and always did. tests/midnight-test.mjs.
//
// v3.37.0 — ⚠️ THE OVERNIGHT RESCUE, on Jake's ruling. A child who typed as a
//           guest and did not sign in until the NEXT DAY now has those minutes
//           credited to the day they typed them, via
//           carryGuestDaysToTheirOwnDocuments(). Input is the dated, sourced
//           guest queue, so it can only ever under-credit; sessionLogTake() is
//           atomic, so it cannot run twice. ⚠️ PRE-CUTOVER DAYS ARE REFUSED BY
//           daylog.js — adding to the shared flat triple is §3.1 with an
//           addition in front of it. The rescue switches itself on at
//           SOURCE_SPLIT_CUTOVER and never runs against the shape it would
//           corrupt. The argument is in daylog.js v1.4.0's footer.
//
// v3.36.0 — ⚠️⚠️ THE GUEST MINUTE. This file had NO guest merge on the auth
//           path and learn.js did. Jake, 2026-08-20, one student, one machine:
//           School guest 1:04 → sign in → 8:31 (server 7:27, merged); Library
//           guest 1:11 → sign in → 8:31 (the SAME number — the minute erased by
//           applyWeekToStats(), which ASSIGNS). The merge existed here twice,
//           inline, in two modal paths, so whether a child kept their minutes
//           depended on which of three sign-in buttons they pressed.
//           retroactiveSaveGuestSession() is now the one copy, called by all
//           three, BEFORE loadUserStats(). A true guest's sprints are queued
//           under GUEST_QUEUE_UID instead of dropped, and adopted at sign-in,
//           so the minutes reach the RECORD and not only the total.
//
//
// ⚠️ THE LINE ABOVE SAID v3.30.0 FOR FIVE VERSIONS while `const VERSION` said
// 3.34.0. tools/audit-versions.mjs has been reporting it as "one of the two is
// a lie" that whole time. Fixed here because this deploy touches the file
// anyway — HANDOFF §0.-7.D's instruction exactly.
//
// v3.35.0 — ⚠️⚠️ §3.1 IS CLOSED. THIS FILE NO LONGER WRITES THE DAY TOTAL.
//           On and after daylog.js's SOURCE_SPLIT_CUTOVER, the daily-log write
//           names `secondsLibrary`/`charsLibrary`/`mistakesLibrary` and nothing
//           else, fed by a counter seeded from THOSE FIELDS. learn.js writes the
//           School triple the same way. Two pages, one document, no shared
//           field — so a merge from the other page cannot mention this page's
//           numbers and therefore cannot replace them.
//
//           ⚠️ THE COUNTER SEEDS FROM ITS OWN FIELD, NEVER FROM THE DAY TOTAL.
//           Seeding from the total folds School's time into Library's bucket and
//           the reader then adds it twice. That was the v3.29.0 bug, it is why
//           the source split was reverted in v3.30.0, and
//           tab-lifetime-test.mjs Part E drives it deliberately so it cannot
//           come back unnoticed.
//
//           ⚠️ THE WRITE IS DATE-GATED AND THAT IS WHAT MAKES THIS UPLOAD SAFE
//           ON ANY DAY. Before the cutover this file writes the flat triple,
//           byte-for-byte as v3.34.0 did. The readers are legacy-first before
//           the cutover, so a page that started writing split fields early would
//           file a whole afternoon somewhere every reader ignores.
//
//           `statsData.secondsToday` is UNCHANGED in meaning — still the whole
//           day, still what the HUD paints, still seeded from the graded
//           document. The student's number does not move.
//
// v3.34.0 — ⚠️⚠️ EMERGENCY REVERT OF THE v3.32.0 PROJECTION. The daily total is
//           the in-memory counter again. `typing_sessions` was found to contain
//           OVERLAPPING rollups and NEGATIVE character counts (HANDOFF §0.0), so
//           deriving a grade from it makes the grade the corrupt number. Stage 1
//           — one document, HUD reads typing_logs, no stats/time_tracking — is
//           KEPT and does not depend on sessions. Sessions are still written and
//           still feed the drill-down; they just cannot decide a grade.
//
// v3.33.0 — ⚠️ THE HUD FOLLOWS THE DOCUMENT. Stage 2 made the WRITE a projection
//           of typing_sessions and left the HUD painting the old in-memory
//           counter — two different quantities, which is the divergence this
//           round exists to end, rebuilt by the fix for it. After a successful
//           daily-log write, statsData is reset to what was actually written and
//           the HUD repaints. The displayed number can drop once; that means the
//           counter was ahead of the record, and correcting it is the point.
//
// v3.32.0 — ⚠️ STAGE 2: THE DAILY TOTAL IS DERIVED FROM typing_sessions, AND
//           THE LEADERBOARD IS DERIVED TOO — it was the last place in the app
//           that accumulated a student's time independently, and it is now a
//           view of statsData.secondsWeek (itself the sum of seven daily docs)
//           with the old accumulator kept only as a floor. See flushLeaderboard(). The
//           typing_logs write is no longer this tab's in-memory counter; it is
//           (server sessions + local queue + this tab's open sprint). Two tabs
//           can no longer overwrite each other's day. A failed session read
//           writes NOTHING rather than a computed-from-nothing total. Requires
//           session-log.js v1.4.0 and daylog.js v1.1.0, both uploaded first.
//           HANDOFF §0.0.
//
// v3.31.0 — ⚠️⚠️ ONE NUMBER. `users/{uid}/stats/time_tracking` IS GONE FROM THIS
//           FILE — every read and every write of it. The day and week totals the
//           HUD paints are now read from `typing_logs/{uid}_{date}`, THE SAME
//           SEVEN DOCUMENTS reports.html grades from, via the new shared
//           daylog.js. HANDOFF.md §0.0 is the full statement; the short version
//           is that the student's screen and the teacher's report were two
//           independently-written copies of one quantity and no amount of
//           auditing was ever going to make two copies agree.
//
//           ⚠️ REQUIRES firestore.rules v2.5.0, DEPLOYED FIRST. Until v2.5.0 the
//           read rule on typing_logs was staff-only, which is precisely why the
//           second copy existed. Without it every load fails its read, and the
//           guard below leaves the counters untouched rather than painting zero.
//
//           ⚠️ THE WEEK IS DERIVED AND STORED NOWHERE. It is the sum of the seven
//           daily documents, recomputed every load. checkForWeekRepair() and
//           `lastKnownRepairedAt` are DELETED along with the stored counter they
//           defended — there is nothing left to repair, and reports.html's
//           week-counter audit goes with them. If either idea comes back, a
//           second copy has come back; go and find that instead.
//
// v3.30.0 — ⚠️ THE SOURCE SPLIT IS REVERTED. This file's typing_logs write is
//           byte-for-byte what v3.28.1 shipped: the flat seconds/chars/
//           mistakes triple, from statsData.*Today. v3.29.0 and v3.29.1 both
//           tried to give Library its own fields and both were wrong in ways
//           only live use caught (v3.29.0 fed both fields from the shared
//           cross-mode counter; v3.29.1 fixed that but the round as a whole
//           had by then produced two student-visible defects in two days).
//           Reverted deliberately, on Jake's clock, rather than attempting a
//           third counter change overnight with students arriving in the
//           morning. The bug the split was meant to fix — DESIGN-TELEMETRY.md
//           §2.4, two page controllers overwriting each other's daily total —
//           IS STILL PRESENT and is once again a known, lived-with defect
//           rather than a half-landed fix. See HANDOFF §0.6 item 9.
//           Everything else from Round 16 stays: the week-repair resync
//           (v3.28.0) and the variety floor (v3.28.1) are untouched.
//
// v3.28.1 — EXTRACTED `_qualifyingPracticeChars()`'s FILTER into the new
//           variety-floor.js, the fifth shared module. No behavior change —
//           see that file's header. Closes the "no harness coverage" flag
//           Round 15/16 left on this logic: the filter itself is now a real,
//           directly-imported, directly-tested pure function
//           (variety-floor-test.mjs) rather than something only reachable by
//           lifting it out of the monolith with brace-matching. The DOM-level
//           wiring around it (button gating) still isn't extracted, and still
//           isn't covered — that part is unchanged this round.
//
// v3.28.0 — THE REPAIR RESYNC. Fixes a real incident: a student's week counter
//           got audit-repaired in reports.html and came back inflated on the
//           next check — twice. Root cause was a MacBook that's supposed to
//           restart between class periods but sometimes doesn't; the tab (and
//           its in-memory statsData) survives, still holding the pre-repair
//           number, and the next 5-minute flush wrote that stale number
//           straight back over the fix. mergeGuestStats()'s data-loss floor
//           (Math.max, never trust a decrease) is what made the repair
//           unwindable in the first place — it can't tell "the number went
//           down because of a bug" from "the number went down because someone
//           corrected it." reports.html's repair now stamps a `repairedAt`;
//           new checkForWeekRepair() (called from flushAll(), right before the
//           write that would otherwise clobber a repair) compares it against
//           what this session saw at load and resyncs — server's corrected
//           value plus this browser's own contribution since baseline, no
//           floor — when it's newer. New `lastKnownRepairedAt`, set in
//           loadUserStats() and reset on week rollover alongside the counters
//           it travels with. See checkForWeekRepair()'s own comment, next to
//           flushAll(), for the full mechanism.
//
// v3.27.1 — TWO STUDENT-REPORTED FIXES. (1) THE AI-PRACTICE VARIETY FLOOR:
//           startPracticeMode()/getMissedCharsHTML() now require at least
//           PRACTICE_MIN_QUALIFYING_CHARS (3) DIFFERENT characters, each missed
//           at least PRACTICE_CHAR_MISS_THRESHOLD (3) times, before the ✨
//           Practice button offers or the Gemini call fires. Before this, a
//           single missed letter — Jake's example was "F" and "J", with only F
//           really qualifying — could produce an AI paragraph "focused on" one
//           dominant, common letter: fast and easy to type, free banked time,
//           not remediation. Server-side floor is index.js v1.7.0, which also
//           moved input validation ahead of the daily-limit reservation so a
//           rejected request no longer burns one of the student's 5 slots.
//           (2) THE HUD LONG-FORM CLIP: hud.js v1.2.0's new `long` flag drives
//           a `.hud-time-long` class (smaller font) and a `title` attribute
//           (full-string tooltip) on #hud-time, so the combined Sprint+Daily
//           form — 40+ characters — ellipsises instead of silently hard-
//           clipping past the section boundary. See style.css v3.5.5.
//
// v3.27.0 — VERSION FOOTER REDESIGN. #footer-primary always shows game.html /
//           game.js / style.css — the three files most likely to explain what
//           a student is seeing. #footer-full is the rest of the deployed
//           build (hud.js, session-log.js, stats-wal.js, firebase-config.js,
//           etc.), fetched lazily on first hover via versions.js's existing
//           readDeployedVersions()/renderBuildList() — the same mechanism
//           index.html's build-info button already used. Built because Jake,
//           debugging the HUD bug below, had no way to see which hud.js was
//           actually deployed. Touch gets a tap-to-pin `.pinned` class since
//           hover doesn't exist on a touchscreen. FEATURE, minor bump.
//
// v3.26.3 — ⚠️ THE 0:00-UNTIL-FIRST-KEYSTROKE BUG, FOR REAL THIS TIME. v3.26.2's
//           cache seed in loadChapter() was overwritten on the very next line by
//           an unconditional updateTimerUI() call, which repainted from statsData
//           — still zero, since loadUserStats() hadn't resolved yet. Separately,
//           the init handler carried a comment claiming a repaint happened after
//           loadGoals() landed; the call it described did not exist in the code.
//           Net effect: nothing painted real numbers until gameTick() started on
//           the first keystroke. Fixed two ways: the cache fallback now lives
//           INSIDE updateTimerUI() itself (same pattern as learn.js's
//           renderTimeHUD(), which never had this bug), so every caller gets it
//           for free; and the missing post-loadGoals() repaint is restored, so
//           real numbers land the moment they're available. Reported by Jake,
//           who noticed the predecessor's fix didn't actually fix it.
//
// v3.26.2 — ⚠️ THE READOUT NO LONGER OPENS AT 0:00 WHILE FIRESTORE IS READ.
//           v3.26.1 fixed the paint; the NUMBER still was not there yet, because
//           statsData holds its initialised zeros until an async read lands.
//           hud.js v1.1.0 caches the last known totals; this paints them once at
//           load and lets the real read overwrite. ⚠️ DISPLAY ONLY — statsData is
//           never seeded from the cache. Reported by Jake, twice, both times right.
//
// v3.26.1 — ⚠️ THE TIME READOUT IS PAINTED EVERY TICK, NOT ONLY WHEN IT CHANGES.
//           v3.26.0 correctly gated the ACCUMULATOR on the first keystroke and
//           left updateTimerUI() inside that gate, so nothing drew the readout
//           until a keystroke plus a full accumulator rollover. Students saw
//           game.html's hardcoded `Daily 0:00` and an empty `#hud-week` instead of
//           their real totals — reported by Jake within an hour of deploy. No
//           number was ever wrong; the drawing was late. Painting now happens
//           unconditionally, above the gate.
//
// v3.26.0 — ⚠️ NO CLOCK UNTIL THE FIRST KEYSTROKE. DESIGN-TELEMETRY §7 step 1.75,
//           ruled by Jake 2026-08-18. gameTick() gated both its AFK check and its
//           accumulator on `lastInputTime`, which startGame() stamped with
//           Date.now() — so a sprint began counting the moment it opened and a
//           student earned IDLE_THRESHOLD seconds for typing nothing. Two seconds
//           a sprint, every sprint. `lastInputTime` now starts at 0 and both gates
//           test it for truthiness first. ⚠️ THE AFK GUARD IS NOT OPTIONAL: an
//           unguarded `now - 0` exceeds AFK_THRESHOLD immediately and would
//           auto-pause every sprint into the break screen before a key was
//           pressed. Recorded minutes drop slightly from this deploy forward;
//           NOTHING STORED IS REWRITTEN — the seconds already banked stay banked,
//           which is Jake's explicit ruling.
//
// v3.25.1 — COMMENTS ONLY. No code, no behaviour, no field, no gate changed.
//           Invariant citations renumbered against the single consolidated
//           HANDOFF.md §5. ⚠️ The §5 numbers are APPEND-ONLY from now on: a new
//           invariant takes the next free number and nothing is ever renumbered
//           again. This one repair was unavoidable because the old sequence was
//           genuinely ambiguous — Round 9 assigned 56-81 and Round 11, told to
//           continue from Round 8's 55, also started at 56.
//
// v3.25.0 — (1) ⚠️ THE TOP-BAR READOUT MOVES TO hud.js AND IS IDENTICAL TO
//           SCHOOL'S. The left slot used to hold three different quantities
//           depending on the session-length setting — sprint, or day, or sprint
//           again labelled "Active" — in one position. It now always reads
//           `Sprint 0:27 / 0:30 (Daily 9:22 / 10:00)`, or Daily alone with no
//           sprint limit, and the right slot always reads Weekly.
//           (2) ⚠️ QUEUED SESSIONS UPLOAD ON HIDE AND ON pagehide. Reports showed
//           n-1 sessions: the queue was only drained by a `final` flush, so
//           clicking Home recorded the sprint locally and uploaded nothing until
//           the next visit. See flushSessionsNow().
//
// v3.24.0 — ⚠️ THE OPEN SPRINT IS NOW RECORDED. Session records were only ever
//           written when a sprint ENDED (chapter complete, AFK pause, guest
//           nudge), so a student who switches books every few sentences produced
//           counter time with NO session history behind it. Harmless today;
//           an undercount the moment totals derive from sessions. logOpenSprint()
//           closes the open sprint on visibilitychange:hidden and pagehide
//           WITHOUT ending it, and logSession() therefore writes DELTAS against
//           a watermark rather than sprint totals. DESIGN-TELEMETRY §7 step 1.5.
//           ⚠️ Reset the watermark wherever sprintSeconds is reset — four sites,
//           counted by open-unit-test.mjs.
//
// v3.23.1 — Hands `serverTimestamp` to session-log.js so sprint rollups carry
//           `serverAt` — a clock a student cannot change — alongside the client
//           `timestamp` they can. DESIGN-TELEMETRY.md §6.3 / §7 step 1. One
//           import, one dependency, no behaviour change in this file; nothing
//           reads the new field yet, deliberately.
//
// v3.23.0 — ⚠️ THE STATS ROLLUP NOW SHARES A WRITE TRIGGER WITH THE DAILY LOG.
//           They hold the same numbers and were written on different schedules,
//           so about half of ninety students had no stats document at all and the
//           rest had one from an arbitrary moment. See the block at step 3 of
//           _flushAllInner() before changing the gate back.
// v3.22.0 — ⚠️ THE DOUBLED WEEK COUNTER, and the sprint history that was filed
//           under the wrong day. Four changes; the first is the one that was
//           actively corrupting a student's numbers.
//           (1) A SIGNED-OUT USER IS NOT A GUEST. Sessions expire at 24h and can
//           expire mid-period. onAuthStateChanged fires with null, and every
//           `!currentUser || isAnonymous` test in the file then reads a student
//           halfway through a lesson as a brand-new visitor — including the
//           login ladder, which re-offered sign-in after 60 seconds. Signing
//           back in ran the guest merge, which ADDS Firestore's stored totals to
//           the live ones. But statsData was never reset by the sign-out: it
//           still held everything loaded at page open. 20 minutes + 20 minutes
//           = 40. See sessionExpired and mergeGuestStats().
//           (2) The merge is a BASELINE DIFF now, not a sum and not a max().
//           Both were wrong in opposite directions. See mergeGuestStats().
//           (3) Sprint rollups move to session-log.js, shared with learn.js,
//           which had no sprint logging whatsoever. Records carry the date they
//           were TYPED; this file used to stamp them at flush time.
//           (4) Typing while signed out is no longer discarded in silence.
//
// v3.21.1 — applyPendingClassAssignment() honours an explicit reassignment, and
//          always consumes the record it read. The old `if (existing) return;`
//          silently discarded every rollover assignment for a RETURNING student —
//          the one student the importer cannot see — and left the record in place
//          to be re-read and re-rejected on every sign-in thereafter. Intent now
//          travels on the record as `overwrite` (lessons-admin.js v1.10.0), stale
//          records expire at 30 days, and the goals cache is dropped on a move as
//          well as a first placement, because last year's cached class is
//          well-formed and therefore invisible to a validity check.
//
// v3.21.0 — ⚠️ THE CLOSED-TAB DATA LOSS. `ttb_wal_v2` held reading position AND
//           the day/week time counters in one record, overwritten wholesale on
//           every visibilitychange. walRecover() bails on
//           `wal.bookId !== currentBookId` — right for a position, wrong for a
//           clock — so: type in Dracula, close the tab (up to 5 minutes lives
//           only in the WAL), open Treasure Island, and the first hide
//           overwrites the slot. Those minutes were gone, silently, and nothing
//           reported it. Counters now live in stats-wal.js, keyed by uid and
//           period rather than by book, written and recovered by BOTH pages.
//           The hide-flush 60s rate limit also gains a delta escape hatch: the
//           gap governs how often we flush, the un-flushed delta governs
//           whether we flush at all.
//
// v3.20.1 — Deleted lastSavedIndex and practiceRealLastSavedIndex: 22 references,
//           ZERO consumers. Eighteen assignments kept a "where we last saved"
//           counter accurate, and the only two reads copied it into a shadow so
//           practice mode could zero it and put it back afterwards — a value
//           carefully preserved across a mode switch and never once used to
//           decide anything. walDirty is what actually drives flushing.
//           ⚠️ Dead state is not free: every one of those eighteen sites was a
//           place a future edit could be told to "keep lastSavedIndex in sync",
//           and Round 8 nearly did exactly that rather than leave one load path
//           inconsistent. Flagged in Round 8 §6; removed here.
//
// v3.20.0 — ONE guest login ladder, replacing two that did not know about each
//           other: a one-shot prompt at 2 sprints/150s, and a separate two-rung
//           150s/300s ladder that only armed in infinity mode. They disagreed
//           about the thing that matters — the first retroactively saved the
//           guest's minutes and position into the new account, the second called
//           location.reload() and threw the session away — and the second was the
//           one firing at five minutes, with the most to lose. Now: rungs at 60s
//           and 300s of active typing, in EVERY session mode, always the
//           retroactive-save path, never a third prompt.
//           ⚠️ Fires at a SPRINT BOUNDARY, not mid-sprint. See anonNudgeDue().
//
// v3.19.1 — Book-switch guidance was written to textStream, which sits BEHIND the
//           open modal — invisible exactly when needed. "Close" also loaded the
//           book (correct behaviour, dishonest label). Hint now renders in the
//           modal; the footer button relabels to "Start Reading".
//
// v3.19.0 — Settings dropdown stopped scanning the whole `books` collection.
//           openMenuModal() did an uncached getDocs on every open — the last read in
//           the student path ignoring the caching discipline the rest of the file
//           adopted in v3.4.0. Now cached for an hour and validated by a COUNT
//           aggregation. Console escape hatch: ttbClearBookList().
//
// v3.18.0 — Flip Back reachable from the PAUSE/sprint stats screen too. That screen
//           is where a student notices they are lost — they stop typing because the
//           text stopped making sense — so requiring them to dismiss it and pause
//           again asked them to navigate out of the confusion the tool exists to fix.
// v3.17.0 — FLIP BACK. Game Genie's chapter+sentence navigation, for students, bounded.
//           ⚠️ Ceiling is `furthest`, NOT where they stand — that bound collapses on first
//           use, since flipping back makes their old place "ahead". Two-step cross-chapter.
```

### § learn.js — archived header entries

```
// v2.25.0 — ⚠️ "NOT EVERYONE GOT FIREWORKS" — the same fix as game.js v3.40.0.
//           A child who crosses their weekly goal in School and misses it now
//           gets it in Library. ⚠️ A STRAY </div> THIS ROUND INTRODUCED in
//           learn.html is fixed in that file at v1.2.0 — it is the missing top
//           margin Jake saw in Safari and intermittently in Chrome.
//
// v2.24.0 — THE TWO-ROW TOP BAR (ROADMAP item 0), identical in structure to
//           game.js v3.39.0. Daily over the lesson name on the left; WPM and
//           accuracy centred under an #hud-sprint slot that stays empty here.
//           ⚠️ THE ↺ RESTART BUTTON IS NOW ANCHORED TO .hud-section.left rather
//           than inserted after #hud-lesson-label — the label lives inside the
//           11px sub row now, and the old anchor would have rendered Restart at
//           sub-row size wedged under the Daily figure. #user-class-name is
//           gone from the bar on Jake's ruling ("forget about the class, it can
//           live in settings"); learn.js's write to it was already guarded.
//           ⚠️ NO TIMING MECHANISM TOUCHED — this is paint only.
//
// v2.23.2 — ⚠️ THE STALE DAY CARRIED FORWARD — the identical defect and the
//           identical fix as game.js v3.38.1. mergeGuestStats() guarded only
//           the SERVER side of `live - base`; this file's caller states the
//           tautology outright ("Both period guards match by construction"), so
//           the only term that could be stale was the only one unchecked. A tab
//           open overnight credited yesterday's whole day to today.
//           `liveDay` / `liveWeek` now gate the contribution AND the floor.
//           ⚠️ NO TIMING MECHANISM TOUCHED — the tick, the 3s idle threshold and
//           the drill path are byte-for-byte unchanged.
//
// v2.23.1 — ⚠️ THE READING-FONT CONTROL IS FINDABLE. v2.23.0 shipped it as a
//           bare label in #777 at 0.75rem, tucked under the lesson counter, and
//           Jake asked whether the feature had shipped at all. It had — it was
//           invisible. Now an "Aa" glyph rendered IN the chosen face, inside a
//           bordered pill, with real contrast. style.css v3.6.1.
//           ⚠️ A CONTROL NOBODY CAN FIND HAS NOT SHIPPED. "Deliberately quiet"
//           is not a defence for a feature whose entire point is a child
//           choosing something, and no render test existed to catch it —
//           drill-filter-test.mjs Part H is that test now.
//           ⚠️ IT IS ON THE MAP ONLY, STILL DELIBERATELY. A <select> inside the
//           drill view is one Tab from eating a keystroke the student typed.
//
// v2.23.0 — ⚠️ TWO STUDENT-FACING ADDITIONS, AND NEITHER TOUCHES THE TIMING
//           MECHANISM. Jake's condition, 2026-08-21, the morning after the
//           source-split cutover shipped: do these "if you think you can make
//           them without touching the timing mechanism."
//
//           NOTHING in the tick loop, the day counters, stepSeconds,
//           anonSecondsAccum, the WAL, the flush path, logRun() or the midnight
//           rollover is modified. The diff is: one import, the two RANDOM text
//           generators, one new self-contained font block, and one idempotent
//           call at the top of renderMap().
//
//           1. THE DRILL FILTER. A student reported "ass" in a lesson.
//              generateRandom() and generateReachPattern()'s phase 3 now draw
//              each group through drill-filter.js's safeGroup(), which redraws a
//              whole group that spells something. ⚠️ WHOLE-GROUP MATCHING ON
//              JAKE'S RULING — `lass`, `mass` and `asse` are FINE. Phases 1 and 2
//              of the pattern generator are deterministic and deliberately
//              untouched. An exhausted redraw budget is LOGGED and the group is
//              used anyway: a drill that never appears is worse than one that
//              briefly spells something.
//           2. THE READING FONT (ROADMAP item 8). Five faces, per-student, in
//              localStorage, scoped to #drill-text only — never the HUD, which is
//              monospace on purpose. No webfonts: a district can block a CDN.
//              ⚠️ A PROPORTIONAL FACE BREAKS THE DRILL'S NO-REFLOW GUARANTEE via
//              .dt-fixed/.dt-dirty's `font-weight: bold`; style.css v3.6.0 swaps
//              that for an underline. See the block above buildFontPicker().
//
// v2.22.0 — ⚠️ THE OVERNIGHT RESCUE, SCHOOL HALF. Mirrors game.js v3.37.0: a
//           guest who did not sign in until the next day has those minutes
//           credited TO THE DAY THEY TYPED THEM, via
//           carryGuestDaysToTheirOwnDocuments(). Inert until
//           SOURCE_SPLIT_CUTOVER — daylog.js refuses a pre-cutover day, which
//           is the §3.1 guard, not a gap.
//
//           ⚠️⚠️ AND ROADMAP ITEM 3 IS DELETED AS A PHANTOM, NOT FIXED. It said
//           `_flushStatsInner()`'s `if (!currentUser) return;` misses guests
//           "because a guest is signed in anonymously." **`signInAnonymously`
//           APPEARS NOWHERE IN THIS REPO.** There is no anonymous auth, a guest
//           has `currentUser === null`, and that guard has always caught them.
//           No orphan `typing_logs/{anonUid}_{date}` document has ever existed.
//           ⚠️ Every `currentUser.isAnonymous` test in this file and game.js is
//           therefore belt-and-braces against a state the app cannot produce —
//           harmless, and NOT evidence that the state occurs. Do not "fix" this
//           by adding another one. See HANDOFF §0.-10.J.
//
// v2.21.1 — YOU COULD NOT HARD-REFRESH IN SCHOOL. handleDrillKey() had a
//           modifier guard on its preventDefault() and nowhere else, so Cmd+R
//           (key `'r'`, length 1) walked past it into the printable-character
//           path and was cancelled at the bottom — refresh eaten, `r` scored.
//           One early return, no behaviour change to typing. See the comment.
//
// v2.21.0 — ⚠️ THREE FIXES ON THE GUEST PATH. (1) logRun() filed a guest's runs
//           under the throwaway ANONYMOUS uid — its guard tested `currentUser`,
//           but a guest IS signed in anonymously, so the guard never fired.
//           They go to GUEST_QUEUE_UID now and are adopted into the real
//           account. (2) retroactiveSaveAnonSession() adopts those records, so
//           the minutes land in the drill-down and not only in the total.
//           (3) LOGOUT NOW RELOADS, like game.js: a signed-out page was still
//           painting the departed student's `Daily 8:31 / Weekly 59:12`.
//
//
// ⚠️ THE LINE ABOVE SAID v2.16.0 FOR FOUR VERSIONS while `const LEARN_VERSION`
// said 2.19.0. tools/audit-versions.mjs has been calling that out as "one of the
// two is a lie" the whole time. Fixed here because this deploy touches the file
// anyway — HANDOFF §0.-7.D's instruction exactly.
//
// v2.20.0 — ⚠️⚠️ §3.1 IS CLOSED. THIS FILE NO LONGER WRITES THE DAY TOTAL.
//           Mirrors game.js v3.35.0 in full; read its header for the incident.
//           On and after daylog.js's SOURCE_SPLIT_CUTOVER this page writes
//           secondsSchool/charsSchool/mistakesSchool and nothing else, from a
//           counter seeded from THOSE FIELDS — never from the day total, which
//           was the v2.14.0/v3.29.0 bug that got the whole split reverted.
//           The write is date-gated through the shared daylog.js helper, so the
//           upload is safe to land on any day and changes nothing until the
//           cutover. `statsData.secondsToday` is unchanged in meaning: still the
//           whole day, still what the HUD paints.
//
//           ⚠️ `source: 'school'` IS DROPPED FROM THE POST-CUTOVER WRITE. It was
//           a single string tag on a document that can hold both modes at once,
//           and the field names now say which mode each number came from with
//           more precision than the tag ever did. It is still written on the
//           pre-cutover path, where the payload is byte-for-byte v2.19.0's.
//
// v2.19.0 — ⚠️⚠️ EMERGENCY REVERT of the v2.17.0 projection. Mirrors game.js
//           v3.34.0. HANDOFF §0.0.
//
// v2.18.0 — ⚠️ THE HUD FOLLOWS THE DOCUMENT. Mirrors game.js v3.33.0 exactly.
//
// v2.17.0 — ⚠️ STAGE 2: the daily total is DERIVED from typing_sessions, not
//           reported from this tab's counter. Mirrors game.js v3.32.0 exactly.
//           A failed session read writes NOTHING. Requires session-log.js v1.4.0
//           and daylog.js v1.1.0, uploaded first. HANDOFF §0.0.
//
// v2.16.0 — ⚠️⚠️ ONE NUMBER. `users/{uid}/stats/time_tracking` IS GONE FROM THIS
//           FILE. Day and week totals are read from `typing_logs/{uid}_{date}` —
//           the same seven documents reports.html grades from — through the new
//           shared daylog.js, identically to game.js v3.31.0. HANDOFF.md §0.0.
//
//           ⚠️ REQUIRES firestore.rules v2.5.0, DEPLOYED FIRST, and game.js
//           v3.31.0 should go up in the same batch: a page still writing the old
//           rollup is writing to a document nothing reads, which is harmless,
//           but a page still READING it would show a student a number the
//           teacher no longer has.
//
//           ⚠️ THE WEEK IS DERIVED AND STORED NOWHERE. checkForWeekRepair() and
//           `lastKnownRepairedAt` are deleted with the stored counter they
//           defended.
//
// v2.15.0 — ⚠️ THE SOURCE SPLIT IS REVERTED. Mirrors game.js v3.30.0 — see its
//           header. This file's typing_logs write is what v2.13.1 shipped:
//           the flat triple plus `source: 'school'`. DESIGN-TELEMETRY.md §2.4
//           is once again an open, known defect. The week-repair resync and
//           the remediation variety floor are untouched.
//
// v2.13.1 — EXTRACTED `_qualifyingRemediationChars()`'s FILTER into the new
//           variety-floor.js, mirroring game.js v3.28.1 exactly — see that
//           file's header. No behavior change. Closes the "no harness
//           coverage" flag Round 16 left on this logic in the previous
//           entry below.
//
// v2.13.0 — THE REPAIR RESYNC. Mirrors game.js v3.28.0 exactly — see its header
//           for the incident and full mechanism. Short version: a week-counter
//           audit repair (reports.html) was getting silently overwritten back
//           to the inflated value by the next flush from a MacBook that's
//           supposed to restart between periods but sometimes doesn't. New
//           `lastKnownRepairedAt` + `checkForWeekRepair()`, called from
//           flushStats() right before the write that would otherwise clobber
//           a repair.
//
// v2.12.0 — THE REMEDIATION VARIETY FLOOR. Closes the gap flagged in v2.11.1
//           below: "🎲 Practice missed keys" already required each letter to
//           clear n >= REMEDIATION_CHAR_MISS_THRESHOLD (3), but not that 3
//           DIFFERENT letters clear it — a student who missed only "F" a
//           dozen times could still get a synthetic key_random drill built
//           from that one letter, which isn't remediation for a pattern, it's
//           a drill on a single miss. Mirrors game.js v3.27.1's variety floor
//           exactly: same threshold, same "count qualifying letters, don't
//           just cap the display list" shape. New
//           REMEDIATION_MIN_QUALIFYING_CHARS (3) and _qualifyingRemediationChars()
//           helper (returns ALL letters clearing the per-letter threshold, not
//           the top-3 display slice); buildRemediationLinks() now checks the
//           floor before emitting the button's HTML at all — the "You often
//           missed: ..." lesson links are unaffected, since those point at a
//           real lesson per letter and were never the synthetic-drill risk.
//           Defense-in-depth: window._practiceMissedKeys() re-derives the
//           qualifying set from missedChars itself and bails if it's short,
//           the same "checked again here so nothing that reaches this
//           function directly can skip it" reasoning game.js's
//           startPracticeMode() uses. Different risk profile than game.js's
//           AI paragraph (a random-key drill, not Gemini prose one letter can
//           dominate), same fix shape.
//
// v2.11.1 — HUD LONG-FORM WIRING. ⚠️ SAME AS game.js v3.27.1's HUD half: hud.js
//           v1.2.0's new `long` flag now drives a `.hud-time-long` class and a
//           `title` attribute on #hud-time here too, kept in lockstep even
//           though School's sprintLimit is hardcoded to 0 (so `long` is always
//           false today) — see the comment at renderTimeHUD()'s hudTimer block.
//
// v2.11.0 — VERSION FOOTER REDESIGN. ⚠️ SAME AS game.js v3.27.0: #footer-primary
//           always shows learn.html/learn.js/style.css; #footer-full is the rest
//           of the deployed build (hud.js, session-log.js, stats-wal.js,
//           firebase-config.js, keyboard.js, etc.), fetched lazily on first
//           hover via versions.js's readDeployedVersions()/renderBuildList() —
//           the same mechanism index.html's build-info button already used.
//           Touch gets a tap-to-pin `.pinned` class. Replaces the old static
//           one-line footer, which showed only 'School vX / keyboard.js vY' and
//           left hud.js, session-log.js, stats-wal.js and firebase-config.js
//           with no version visible anywhere on either student page. FEATURE,
//           minor bump.
//
// v2.10.2 — ⚠️ SAME AS game.js v3.26.2: renderTimeHUD() falls back to hud.js's
//           display cache while Firestore is still being read, and loadUserStats()
//           saves to it after the authoritative read. DISPLAY ONLY.
//
// v2.10.1 — ⚠️ SAME FIX AS game.js v3.26.1: renderTimeHUD() moved OUT of the
//           gate, plus a paint at step start so there is no placeholder window
//           at all. See startGradedTimer(). Counting was correct throughout.
//
// v2.10.0 — ⚠️ ONE INCREMENT SITE. DESIGN-TELEMETRY §7 step 1.75, ruled by Jake
//           2026-08-18: time typed starts at the first CORRECT keystroke. There
//           were THREE sites — stepSeconds under the graded gate, secondsToday in
//           a second interval under an idle-only gate, and a third copy of that
//           second interval inside closeGenie() with ggBypassIdle wired
//           differently from game.js. All three are now one increment on one line
//           inside startGradedTimer(); read that function's header before adding
//           anything to it. This also closes, without fixing any of them
//           separately: the hard stop that stopped one clock and not the other,
//           the admin No-Idle flag meaning two things, and the 1s/100ms sampling
//           difference. Recorded minutes drop slightly from this deploy forward;
//           NOTHING STORED IS REWRITTEN.
//
// v2.9.1 — COMMENTS ONLY. No code, no behaviour, no field, no gate changed.
//          Invariant citations renumbered against the single consolidated
//          HANDOFF.md §5, whose numbers are APPEND-ONLY from now on. See
//          game.js v3.25.1 for why the one-time repair was unavoidable.
//
// v2.9.0 — (1) ⚠️ THE TOP-BAR READOUT MOVES TO hud.js AND IS IDENTICAL TO
//          LIBRARY'S — same element id, same string, same position. School showed
//          `Today: 9:22` and never showed the current run; Library showed one of
//          three quantities in the same slot. Both now read
//          `Daily 9:22 / 10:00` on the left and `Weekly …` on the right, and
//          renderTimeHUD() is the single writer for both.
//          (2) ⚠️ QUEUED SESSIONS UPLOAD ON HIDE AND ON pagehide, same as
//          game.js v3.25.0. See flushSessionsNow().
//
// v2.8.0 — ⚠️ THE OPEN RUN IS NOW RECORDED. Same change as game.js v3.24.0 and
//          shipped with it: a run abandoned halfway (the bell, a lid, a toggle to
//          Library) used to leave counter time with no session record. logRun()
//          writes deltas against a watermark; logOpenRun() closes the open run
//          without ending it, on visibilitychange:hidden, pagehide and
//          beforeunload. The inline sessionLogPush() in finishStep() is gone —
//          it wrote run totals, which after a partial would double-file.
//          DESIGN-TELEMETRY §7 step 1.5.
//
// v2.7.1 — Hands `serverTimestamp` to session-log.js so lesson-run rollups carry
//          `serverAt`. Identical to game.js v3.23.1 and shipped with it; if only
//          one of the two is uploaded, one mode's documents carry the field and
//          the other's do not. DESIGN-TELEMETRY.md §6.3 / §7 step 1.
//
// v2.7.0 — ⚠️ THE STATS ROLLUP NOW SHARES A WRITE TRIGGER WITH THE DAILY LOG.
//          Same change as game.js v3.23.0; read the block above the write.
// v2.6.0 — ⚠️ THE DOUBLED WEEK COUNTER, AND SCHOOL'S MISSING SESSION HISTORY.
//          The defect a student reported on 2026-08-18 was in THIS file, not
//          game.js — he was in lessons — and the report drill-down that would
//          have diagnosed it had never existed here at all.
//          (1) SESSION LOGGING, FIRST TIME EVER IN THIS FILE. Sprint rollups
//          were built in game.js in v3.4.0 and never built here, so a student
//          who spends the period in School leaves a daily total and no detail
//          behind it: no per-run WPM, no timeline, nothing to check work or
//          spot a suspicious jump against. It read as a regression from the
//          cost work because as lesson mode grew, the share of the roster with
//          any session detail fell toward zero. Now shared: session-log.js.
//          (2) A SIGNED-OUT USER IS NOT A GUEST. Auth sessions expire at 24h
//          and can expire mid-lesson. currentUser goes null, the drill tick
//          keeps counting (it never checked auth), anonSecondsAccum starts
//          climbing as though this were a visitor, and the guest ladder offers
//          sign-in 60 seconds later. That sign-in ran retroactiveSaveAnonSession(),
//          which ADDED the server's stored totals to counters that were seeded
//          from the server at page load. 20 minutes became 40.
//          (3) The merge is a BASELINE DIFF now — not a sum, and not a max().
//          Both are wrong, in opposite directions. See mergeGuestStats().
//
// v2.5.3 — HUD lesson label carries a title attribute, because style.css v3.5.1
//          ellipsises it. Cosmetic half of a layout fix that lives in the CSS.
//
// v2.5.2 — applyPendingClassAssignment() mirrors game.js v3.21.1: an explicit
//          reassignment is honoured, every exit consumes the record, records
//          expire at 30 days, and the shared goals cache is dropped on a move.
//          ⚠️ Two copies of this function exist on purpose (neither page
//          controller can import the other). Change one, change both.
//
// v2.5.1 — ⚠️ HOTFIX. beginStep() threw a ReferenceError on `resume`, a variable
//          v2.5.0 deleted with the checkpoint system while leaving one reader of
//          it in place. Every lesson start, every student, blank drill view. One
//          line; see the block at the assignment. Also: line 1 of this header
//          said v2.3.0 while the constant said 2.5.0 — corrected, both now 2.5.1.
//
// v2.5.0 — LESSONS ARE ATOMIC. Jake's ruling: a lesson not finished in one
//          sitting restarts, it does not resume at the last word. The whole
//          `ttb_learnpos_v1` checkpoint system is deleted — 143 lines, six
//          clearRunPosition() call sites, and the checkpointOwner() identity
//          that existed only to decide whose half-finished drill a snapshot
//          was. ⚠️ DO NOT REBUILD IT; read the block where it used to live.
//          Time is unaffected and now better: stopLesson() calls saveStats(),
//          so abandoning a lesson schedules its minutes for flush instead of
//          leaving them in memory until a hide. Adds a ↺ Restart control in the
//          HUD, which is the other half of "lessons can't be easily restarted"
//          — clicking a lesson you were part-way through used to resume it
//          silently, so there was no way to ask for a clean run at all.
//
// v2.4.0 — THE BLANK LESSON SCREEN, and progress that survives a closed tab.
//          (1) ⚠️ beginStep() never removed `hidden` from #active-drill.
//          learn.html ships that div hidden and showIntro() was the ONLY line
//          in the file that unhid it — so startLesson()'s resume path, which
//          skips the intro on purpose, showed #drill-view with BOTH children
//          hidden. Blank screen, no error, and only for a student who had a
//          checkpoint on the lesson they clicked, which is why it looked random.
//          (2) Guest checkpoints moved from sessionStorage to localStorage.
//          ⚠️ SUPERSEDED BY v2.5.0, WHICH DELETED CHECKPOINTS ENTIRELY. Kept in
//          this list because the reasoning is still the reasoning — v2.3.0's
//          shared-machine premise is false at Ellis and anything else keyed to
//          it is wrong for the same reason.
//          (3) Guest minutes and lesson results now persist across a tab close
//          (stats-wal.js guest accumulator, date-guarded) so retroactive save
//          on sign-in has something to credit.
//          (4) Day/week counters move to stats-wal.js, shared with game.js.
//          game.js's single WAL was book-scoped on recovery and overwritten
//          unconditionally on save, so closing a tab in one book and opening
//          another destroyed the first one's unflushed minutes. See that file.
//          (5) The hide-flush 60s rate limit gains a delta escape hatch.
//          (6) renderMap() builds into a fragment and swaps at the end, so a
//          throw leaves the previous map standing instead of a blank div.
//          (7) buildSequence()'s key_pattern case gets the `|| ''` every other
//          case already had.
//
// v2.3.0 — GUEST MODE, three fixes. (1) loadLessons()'s in-flight promise shared
//          a FAILED attempt with a caller that had different credentials: the
//          module-load call fired before auth, was denied, swallowed the error in
//          its own catch and resolved with an empty list — and the auth handler,
//          arriving 200ms later with a token, awaited that same doomed promise and
//          got a successful-looking empty map. Intermittent by construction: a race
//          against how warm the student's session was. ⚠️ Request coalescing is only
//          valid when the callers are interchangeable, and an unauthenticated caller
//          and an authenticated one are not. Failures are no longer shared.
//          (2) The comment above it claimed "lessons collection is public, no auth
//          needed" — false until firestore.rules v2.3.0, and the whole reason for (1).
//          (3) The resume checkpoint keyed guests on the literal string 'anon', so
//          two guests on one machine matched each other. Per-browser guest id now.
//          Login nudge rebuilt to two rungs at 60s/300s, matching game.js v3.20.0.
//
// v2.2.4 — applyPendingClassAssignment() drops the goals cache before re-reading.
//          loadGoals() had written ttb_goalsCache_v1 with classId:'' and a 24 HOUR
//          lifetime moments earlier, so the re-read handed back the empty class the
//          function had just fixed. game.js shares that key, so the poisoned entry
//          followed the student between pages, and every log flushed in the window
//          was stamped classId:''.
// v2.2.3 — beginStep()'s out-of-range guard called finishLesson(), which does not
//          exist in this file or anywhere in the repo. It threw a ReferenceError
//          from the one branch written to rescue the situation, abandoning
//          beginStep() before the intro was hidden or the keyboard wired: a dead
//          drill screen, no record written, nothing for a student to report. Now
//          clears the stale checkpoint and returns to the map.
// v2.2.2 — Firefox Quick Find fix, matching game.js 3.9.3. #drill-keyboard is a
//          div, so it absorbs nothing, and lessons drill punctuation on purpose.
// v2.2.1 — flushStats()'s re-entrancy guard was `if`, which serialises two
//          callers and lets three or more overlap. Now `while`.
// v2.2.0 — Read caching, backported from game.js. This page had NONE and was
//          the most-used one: ~115 reads per load became ~3.
//
```

### § lessons-admin.js — archived header entries

```
// v1.8.1 — The Students list said "31 students loaded." above a table showing one
//          row. loadStudentRoster() wrote that string AFTER _renderRoster() had
//          already written the true one — "1 student (filtered from 31)" — into the
//          same element. Two writers, one status line, and the one that ran last
//          knew less. The sentence explaining the screen existed and was destroyed
//          a line later. _renderRoster() now owns it outright, and says both
//          numbers plus which range is filtering, because the gap between them is
//          the diagnosis. Also relabelled: this panel is built from typing_logs, so
//          an imported student who has never typed cannot appear under any filter,
//          and a bare count read like enrollment.
//          (The Sat–Fri default that caused it lives in admin.html.)
//
// v1.8.0 — CSV import can CREATE the classes it doesn't recognise. It used to
//          print "class not found" in red and stop, which left the only route
//          through the Classes tab, typing each name by hand, then re-running
//          the import — for a file that already listed every name needed.
//          Two halves:
//            1. The lookup now normalises, so "Period 3", "period-3" and
//               "Period  3" all match an existing class. A large share of what
//               was reported as missing was a punctuation mismatch, and
//               creating a duplicate class for it would have been the WORSE
//               outcome — two classes, one roster split between them.
//            2. Genuinely new names are listed with a school picker and a
//               button. ⚠️ NEVER automatic: a typo'd name in a CSV is
//               indistinguishable from a new class, and silently creating
//               "Perod 3" splits a roster in a way that looks fine on the
//               screen it was made on.
//          Class id + record shape now come from _newClassId()/_newClassRecord(),
//          shared with saveClass(), so the two creation paths cannot drift.
//
// v1.7.1 — _addOneStudent() and _populateOneStudentClasses() were WIRED AND
//          MISSING. initStudentsPanel() evaluated `_addOneStudent` while
//          attaching a listener, threw a ReferenceError there, and so never
//          reached the CSV preview/commit wiring, the progress tabs, or
//          loadStudentRoster() — an empty roster and dead import buttons, with
//          _studentsInited already true so reopening the tab could not recover.
//          Both functions written from _commitCSV()/_bulkAssign().
// v1.7.0 — Lesson + class authoring, CSV roster import, stuck-student scan.
```

### § lessons-admin.js — archived header entries (second pass, v1.8.1)

```
// v1.8.1 — The Students list said "31 students loaded." above a table showing one
//          row. loadStudentRoster() wrote that string AFTER _renderRoster() had
//          already written the true one — "1 student (filtered from 31)" — into the
//          same element. Two writers, one status line, and the one that ran last
//          knew less. The sentence explaining the screen existed and was destroyed
//          a line later. _renderRoster() now owns it outright, and says both
//          numbers plus which range is filtering, because the gap between them is
//          the diagnosis. Also relabelled: this panel is built from typing_logs, so
//          an imported student who has never typed cannot appear under any filter,
//          and a bare count read like enrollment.
//          (The Sat–Fri default that caused it lives in admin.html.)
//
```

### § game.js — archived header entries (Round 29)

```
// v3.39.1 — ⚠️ THE ⚙ GEAR WAS NEVER IN THE BAR. It was appended to <body> at
//           `absolute; top:20px; right:20px`, so it floated in the reading area
//           just below the HUD, attached to nothing. Long-standing; visible in
//           every render Jake sent. Now a child of .hud-section.right.
```

### § learn.js — archived header entries (Round 29)

```
// v2.26.0 — THE CELEBRATIONS MOVED TO celebrate.js. ⚠️ This file's copies had
//           DRIFTED from Library's without anyone choosing to: a fixed 80
//           particles against 60–100, particles that never shrank as they faded,
//           and a toast with no entrance animation. School and Library now show
//           the same celebration, and the fireworks are doubled.
```

### § versions.js — archived header entries (Round 30)

```
// v1.6.0 — registers hud.js, the FOURTH shared module. Same reasoning as v1.5.0.

// v1.5.0 — registers session-log.js, the THIRD module game.js and learn.js both
// import. The warning below applied to stats-wal.js and applies here twice over:
// this one is the only writer of typing_sessions on either page, so a stale
// cached copy takes out the teacher's entire drill-down — on both pages at once,
// with the build panel showing three correct version numbers and no sign of the
// fourth.
```

### § game.js — archived header entries (Round 30)

```
// v3.40.0 — ⚠️ "NOT EVERYONE GOT FIREWORKS." The goal suppression asked whether
//           the total was already past the goal — true for the rest of the week
//           — rather than whether the child had actually been SHOWN it. One
//           missed moment was the whole week's fireworks. Now latched per period
//           via hud.js v1.4.0, so a crossing missed in one mode fires in the
//           next. ⚠️ The daily goal hid the same defect because it re-arms every
//           morning.
```

### § learn.js — archived header entries (Round 30)

```
// v2.27.0 — "I'M DONE" (ROADMAP item 0d), the School half of game.js v3.42.0.
//           ⚠️ `tabindex="-1"` IN THE MARKUP IS LOAD-BEARING — item 8's ruling
//           says a focusable control inside the drill is one Tab away from
//           eating a keystroke the child should have been credited for. Mouse
//           only. ⚠️ NO TIMING MECHANISM TOUCHED; this files the open run and
//           takes the flush that every other exit path already takes.
```

### § learn.js — archived header entries (Round 34)

```
// v2.31.0 — ⚠️ TWIN OF game.js's _buildNotesAllowed(). Read at RENDER time and
// never cached: the panel outlives the sign-in, so a guest hover followed by
// Jake signing in on the same tab must show more on the next hover.
// ⚠️ A DISPLAY GATE, NOT A SECURITY ONE — everything it hides is in the raw
// .js files anyone can open, and none of it is student data.
function _buildNotesAllowed() {
    return isStaffUser(currentUser);
}

function _renderFullBuildPanel(results) {
    const full = document.getElementById('footer-full');
    if (!full) return;
    const showNotes = _buildNotesAllowed();

    let html = `<div style="opacity:.6;margin-bottom:4px">learn.html (this page)</div>`
             + renderBuildList(results, { notes: showNotes });
    // keyboard.js is imported statically (not dynamically like game.js's
    // adventure-renderer.js), so KB_VERSION here IS the deployed constant —
    // no separate drift check needed the way adventure-renderer.js gets one.
    // ⚠️ WHICH IS WHY THIS COUNT HAS NO `+ (drift ? 1 : 0)` TERM and game.js's
    // does. The twins differ here on purpose; do not "fix" it into symmetry.
    html += renderHiddenNotesLine(showNotes ? 0 : countBuildNotes(results));

    full.innerHTML = html;
    full.dataset.notes = String(showNotes);
}

// ⚠️⚠️ v2.33.0 — THIS NO LONGER KEEPS ITS OWN "already loaded" FLAG.
// It used to return early on `dataset.loaded === 'true'`, which was a THIRD
// layer of staleness on top of versions.js's cache and the HTTP cache — and the
// one that made a hard reload useless, because nothing in the chain expired
// inside a tab. versions.js v1.13.0 owns the freshness policy now (60s TTL,
// page-scoped), so every hover simply asks and lets it decide whether that costs
// a fetch. HANDOFF §0.-22.
//
```

### § learn.js — archived header entries (Round 34)

```
// v2.29.1 — DEAD CODE. updateWeeklyHUD() deleted: its comment claimed "several
//           call sites" and there were zero. Found by the new
//           tests/dead-handler-test.mjs. No behaviour change. §0.-18.
//
```

### § learn.js — archived header entries (Round 32)

```
// v2.29.0 — ⚠️⚠️ THE ⚙ IS AVAILABLE DURING A DRILL AND THE CLOCK PAUSES, on
//           Jake's ruling the same day: *"I meant not to break the ability to
//           track the time accurately. It acting the same way it does in library
//           mode — namely, counting time typed and pausing when necessary — is
//           just fine."* v2.28.0 hid the gear during a drill on the stricter
//           reading of item 7b/8's condition; this replaces that with a pause.
//           ⚠️ THE RISK IS THE RESUME. A pause that never resumes means a child
//           types on while NOTHING COUNTS. It rides on settings-panel.js's
//           `onClose`, in a `finally`, from the one close() all three dismiss
//           paths share, guarded on `drillRunning`. drill-filter F7c1–c5.
//           ⚠️ IT IS A TENTH CALLER OF AN EXISTING PATH, NOT A NEW MECHANISM —
//           `learnTickInterval` is an alias for `timerInterval` and nine sites
//           already stop the clock this way. No second timer, no second gate.
//           ✅ The student ID joins the panel, on Jake's ask.
//
```

### § learn.js — archived header entries (Round 31b)

```
// v2.28.0 — ⭐ THE SCHOOL SETTINGS PANEL (ROADMAP item 0b). A ⚙ in the top bar
//           opens settings-panel.js's dialog. THREE things that had nowhere to
//           live now do: the reading font, the child's CLASS, and their goals.
//           ⚠️ THE CLASS IS THE DEBT v2.24.0 CREATED, BEING PAID —
//           `updateClassDisplay()` had been writing to `#user-class-name`, an
//           element deleted from learn.html in that same version, so the text
//           went nowhere at all. Same shape as §0.-13.C's orphaned paint.
//           ⚠️ RULE 9 — THE FONT MODEL MOVED, IT WAS NOT COPIED. DRILL_FONTS,
//           applyDrillFont(), readDrillFont() and buildFontPicker() are DELETED
//           from this file in the same deploy that adds them to
//           settings-panel.js. drill-filter-test F9b asserts no copy came back.
//           ⚠️⚠️ THE GEAR IS HIDDEN DURING A DRILL AND THAT IS DELIBERATE —
//           Library's ⚙ pauses the game first and School CANNOT, because item
//           7b/8 shipped on Jake's condition "without touching the timing
//           mechanism" (drill-filter F7). Read the block above
//           ensureSettingsButton() before changing it. HANDOFF §0.-16.
//
```

### § learn.js — archived header entries (Round 31)

```
// v2.27.1 — ⚠️ STAMP ONLY, NO BEHAVIOUR. `const LEARN_VERSION` still read
//           "2.23.1" after v2.23.2, v2.24.0, v2.25.0, v2.26.0 and v2.27.0 all
//           shipped — the School half of game.js v3.42.1, same defect, same
//           evening, which makes the version stamp the FIFTH hand-maintained
//           twin to fail in one day (HANDOFF §0.-13.E counted four).
//           ⚠️ ROADMAP told Jake to check the footer for v2.23.2 on Monday. A
//           correctly deployed build was going to answer "2.23.1" — one patch
//           BELOW the stale-day fix, i.e. exactly the reading that means "the
//           fix is not running". See HANDOFF §0.-14.
```

### § lessons-admin.js — archived header entries (Round 33)

```
// v1.9.0 — Import JSON validates STEPS, not just lesson ids. parseImportJSON()
//          checked one field — that each lesson had an `id` — and wrote whatever
//          else the file held straight to Firestore. learn.js reads a different
//          field per step type, so a step whose type and fields disagree yields
//          either a throw out of renderMap() or a drill with no characters. Both
//          look like a blank screen, in another file, to every student at once,
//          and neither names the lesson. ⚠️ The validator belongs at import
//          because that is the last moment a human is looking at the file.
//          Rejects rather than repairs, reports every problem rather than the
//          first, and names lessons by id rather than by array index.
//
```

### § admin.js — archived header entries

```
// v3.26.0 — ⚠️ THE SOURCE AND LICENSE AUTOFILLS HAD NEVER ONCE BEEN RIGHT. Of 24 books in
//           library/, two ever matched an option: SE put a gutenberg.org URL in Source
//           (dc:source is UPSTREAM, read before dc:publisher) and a 90-word paragraph in
//           License. Both now map through canonicalSourceFrom()/canonicalRightsFrom(). The
//           mismatch panel argued the paragraph back in; the v3.20.0 warning was overwritten
//           by its own summary say(). Origin URL read from Gutenberg's #pg-header.

// v3.25.3 — ⚠️ AN OVERWRITE REPLACED A HAND-SOURCED COVER WITH NO PROMPT. Jake found a
//           real jacket photograph for a Hancock title, re-uploaded the Gutenberg EPUB
//           for its metadata, and the parse staged Gutenberg's generic placeholder over
//           it; Upload All then wrote that to Storage. The cover was the most hand-made
//           field on the screen and the only one with no protection. A file's cover is
//           now only staged when the book has NONE; otherwise it is offered in the
//           mismatch panel with both images side by side.

// v3.25.2 — ⚠️ DATA-LOSS GUARD. The overwrite file input and the mismatch panel both
//           survived a change of book, so Jane Eyre could sit selected with a football
//           book still loaded in "Overwrite Data with New EPUB" — and Process Overwrite
//           reads the input, not the book. One click would have replaced Jane Eyre's
//           chapters. The stale panel was the visible, harmless half; the loaded file
//           was the dangerous half and predates the panel entirely.
```

### § versions.js — archived header entries

```
// v1.4.0 — registers stats-wal.js, the second module game.js and learn.js both
// import. ⚠️ A shared module that is not in this list is the worst kind to have
// stale: a cached copy of it misbehaves on BOTH pages at once, and the build
// panel would show two files at their correct versions and no sign of the third.
```

### § game.js — archived header entries (Round 60)

```
// v3.42.1 — ⚠️ STAMP ONLY, NO BEHAVIOUR. `const VERSION` still read "3.38.0"
//           after v3.38.1, v3.39.0, v3.39.1, v3.40.0, v3.41.0 and v3.42.0 all
//           shipped. ⚠️⚠️ THE COST WAS AIMED SQUARELY AT MONDAY'S CUTOVER
//           VERIFICATION: ROADMAP told Jake to check the footer for v3.38.1
//           before concluding anything about a stale-day carry, and a correctly
//           deployed build was going to answer "3.38.0" — the PRE-FIX version.
//           The one instrument for telling "the fix never reached the browser"
//           apart from "the fix is there and something else is wrong" was
//           reporting the wrong answer, in the direction that sends you chasing
//           the update gate. See HANDOFF §0.-14.
//           ⚠️ The warning at line ~84 about this exact defect has now been true
//           twice, so v3.42.1 also puts the reminder ON the constant itself.
```

### § admin.js — archived header entries (Round 61)

```
// v3.34.0 — dc:contributor read generically at import (readEpubMetadata()), and
//           used as a fallback for Prepared By alongside Gutenberg's in-book
//           credit scan. Global Grey editions credit their preparer in a personal
//           sign-off glued onto the LAST CHAPTER'S PROSE, not in a scoped in-book
//           element the way Gutenberg's machine header is — no reasonable scan
//           target, and not classroom content even if there were. The
//           restructuring pipeline (ttb-fix-epubs.py 1.14.0) now extracts that
//           name at conversion time into dc:contributor instead, and this file
//           simply reads it — a source-agnostic Dublin Core field, not a
//           Global-Grey-specific branch, so any future source crediting a
//           preparer this way is covered for free. Also closes the matching gap
//           in canonicalSourceFrom(): Global Grey conversions previously emitted
//           a bare 'Public domain text' dc:source/dc:identifier with no
//           publisher at all, so SOURCE_PATTERNS' existing /global\s*grey/i case
//           never once matched a converted book — the real product-page URL and
//           publisher name were being discarded by the converter before this
//           file ever saw them. Fixed on the converter side; this file needed no
//           change for that half.
```

### § admin.js — archived header entries (Round 62)

```
// v3.35.0 — Standard Ebooks' own producer credit (colophon.xhtml's "This ebook
//           was produced for Standard Ebooks by NAME") now fills Prepared By.
//           readInBookSignals() couldn't reach it: that function is gated to
//           Gutenberg AND scans only the first SIGNAL_SPINE_LIMIT (4) spine
//           documents — right for Gutenberg's front-matter header, wrong for
//           Standard Ebooks' colophon, which is backmatter (confirmed: itemref
//           14 of 14 on a real book). New readStandardEbooksSignals() looks the
//           document up by name instead of position — "colophon" is Standard
//           Ebooks' own fixed filename — and findStandardEbooksProducer() reads
//           the credit by its semantic shape (the anchor immediately after the
//           one linking to standardebooks.org itself), not by pattern-matching
//           prose. Verified the original Gutenberg transcriber credited two
//           sentences later in the same colophon (David Widger, on Jekyll and
//           Hyde) is never mistaken for this — he's marked
//           epub:type="z3998:personal-name", never a link.
```

### § admin.js — archived header entries (Round 63)

```
// v3.37.0 — TWO UNRELATED CHANGES, BOTH SHIPPED IN ROUND 56, FOLDED INTO ONE
//           ENTRY BECAUSE NEITHER HAD BEEN DEPLOYED YET (the 8-entry header budget
//           is worth more than a second stamp for an unshipped step).
//
//           (a) GENRE LIST. Drama added; Classic Literature, Historical Fiction
//           and Young Adult retired at Jake's request ("they're lame and not
//           helpful"). ⚠️ The two SUBJECT_TO_GENRE rows pointing at retired genres
//           went in the same edit — guessGenre()'s result is written through
//           writeSelectOrCustom(), which PRESERVES an unknown value in Custom…, so
//           leaving them would have re-created the retired genres on import one
//           book at a time with nothing on screen to say so.
//           ⚠⚠ THIS RETAGS NOTHING. The student library's genre pills are built
//           from the books (index.html:1085), not from GENRES, so a book still
//           stored as "Young Adult" keeps its pill until that book is changed. No
//           stored value is at risk: Custom… preserves it.
//
//           (b) ⚠️ NO dc:creator AT ALL NOW FALLS BACK TO THE FIRST dc:contributor.
//           A compiler-led anthology carries no dc:creator: English Fairy Tales
//           files Joseph Jacobs as a CONTRIBUTOR, so it imported with a blank
//           author and lost him from both the title page and the filename.
//           ⚠⚠ THREE SEPARATE PLACES IN THIS FILE READ dc:creator and all three
//           needed it — readEpubMetadata(), the author-input autofill, and
//           bookMetaAuthor. Fixing one leaves the author right in the form and
//           blank on the title page, or the reverse.
//           ⚠️ The bookMetaAuthor one is not about attribution at all: it feeds
//           looksLikeLeadingMatter(), so a blank author there means the Gutenberg
//           title page stops being recognised as front matter and gets imported as
//           chapter one — a child typing boilerplate.
//           ⚠️ And preparedBy no longer reuses a contributor already promoted to
//           author, or the title page reads "By Joseph Jacobs / Prepared by Joseph
//           Jacobs". The guard is `creators.length === 0`, never `!creators[0]`:
//           on a normal Gutenberg book the contributor is the TRANSCRIBER, and a
//           book that has an author must never be overridden by one.
```

### § admin.js — archived header entries (Round 64)

```
// v3.38.0 — ⚠️ ROADMAP 46: WHO UPLOADED THIS BOOK, STAMPED AND NOT TYPEABLE.
//           Jake, on a second building admin joining: "he may not be as strict as
//           I am." The field exists to answer, months later, who added a book that
//           turned out to be wrongly licensed — so a hand-typed value would record
//           who REMEMBERED to fill it in, not who did it. Stamped from
//           _staffScope.uid, rendered read-only.
//           ⚠⚠ STAMPED ON CREATE ONLY. `alreadyExists` (already computed from
//           bookTitlesMap, so it costs NO read) gates it: an overwrite must not
//           restamp, or the field answers "who touched it last" — a different
//           question nobody asked. Save Metadata never writes it at all.
//           ⚠️ THE uid IS STORED, NOT A NAME. Names and emails go stale; staff/{uid}
//           is resolved at display time and cached for the session, and only for a
//           book that HAS a stamp.
//           ⚠️ A BOOK WITH NO STAMP READS "— (added before this was recorded)",
//           NOT Jake. He is almost certainly right that everything so far is his,
//           but a guessed provenance stamp is indistinguishable from a recorded one
//           afterwards, and this field's whole value is that it can be trusted.
//           Backfill on an explicit instruction, never by inference.
```

### § versions.js — archived header entries (Round 64)

```
// v1.8.0 — registers update-gate.js. It is NOT imported by game.js or learn.js
// — it loads from its own script tag in each shell — which is exactly why it
// needs to be here: nothing else on the page would reveal that it failed to
// load. A silently absent update gate looks identical to a working one right up
// until a deploy doesn't reach the building.
//
const SOURCES = [
    { file: 'game.js',               pattern: /\bconst\s+VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'learn.js',              pattern: /\bconst\s+LEARN_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'keyboard.js',           pattern: /\bexport\s+const\s+KB_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'adventure-renderer.js', pattern: /\bexport\s+const\s+RENDERER_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'admin.js',              pattern: /\bconst\s+ADMIN_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'lessons-admin.js',      pattern: /window\.LESSONS_ADMIN_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'staff-admin.js',        pattern: /window\.STAFF_ADMIN_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'firebase-config.js',    pattern: /\bexport\s+const\s+CONFIG_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'stats-wal.js',          pattern: /\bexport\s+const\s+STATS_WAL_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'session-log.js',        pattern: /\bexport\s+const\s+SESSION_LOG_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'hud.js',                pattern: /\bexport\s+const\s+HUD_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'chapter-position.js',   pattern: /\bexport\s+const\s+CHAPTER_POSITION_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'variety-floor.js',      pattern: /\bexport\s+const\s+VARIETY_FLOOR_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'rights-ladder.js',      pattern: /\bexport\s+const\s+RIGHTS_LADDER_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'versions.js',           pattern: /\bexport\s+const\s+VERSIONS_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'update-gate.js',        pattern: /\bexport\s+const\s+UPDATE_GATE_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'daylog.js',             pattern: /\bexport\s+const\s+DAYLOG_VERSION\s*=\s*["']([^"']+)["']/ },
    // ⚠️ ROADMAP 9b, Round 27. Three modules extracted in Rounds 25–26 that the
    // footer could not see. celebrate.js and receipt.js had no constant at all
    // until this commit. ⚠️ THIS LIST IS MIRRORED IN tools/audit-versions.mjs
    // AND tests/version-stamp-test.mjs — section D of that harness FAILS if the
    // three ever disagree, so all three move together or none do.
    { file: 'drill-filter.js',       pattern: /\bexport\s+const\s+DRILL_FILTER_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'celebrate.js',          pattern: /\bexport\s+const\s+CELEBRATE_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'receipt.js',            pattern: /\bexport\s+const\s+RECEIPT_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'lesson-gate.js',        pattern: /\bexport\s+const\s+LESSON_GATE_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'run-grade.js',          pattern: /\bexport\s+const\s+RUN_GRADE_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'read-meter.js',         pattern: /\bexport\s+const\s+READ_METER_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'logdays.js',            pattern: /\bexport\s+const\s+LOGDAYS_VERSION\s*=\s*["']([^"']+)["']/ },
    { file: 'settings-panel.js',     pattern: /\bexport\s+const\s+SETTINGS_PANEL_VERSION\s*=\s*["']([^"']+)["']/ },
    // Stylesheets carry theirs in a comment on line 1 as well as in a
    // body::before / body::after stamp. The comment is what we parse here,
    // because a page that doesn't load the stylesheet can still report it.
    { file: 'style.css',             pattern: /style\.css\s+v([0-9][^\s*]*)/ },
    { file: 'adventure.css',         pattern: /adventure\.css\s+v([0-9][^\s*]*)/ },
    // Markup shells, versioned the same way the stylesheets are: a comment near
    // the top, because there is no runtime JS in either file to hold a constant.
    { file: 'game.html',             pattern: /game\.html\s+v([0-9][^\s\->]*)/ },
    { file: 'learn.html',            pattern: /learn\.html\s+v([0-9][^\s\->]*)/ },
    // ⚠️ ROADMAP 16 — THE TWO STAFF PAGES WERE UNWATCHED, WHICH IS BACKWARDS.
    // A stale admin.js is the single most damaging stale file in the project (it
    // is what writes books), and it was the one file the drift detector could
    // not see. reports.html and admin.html are shells like game.html: they hold
    // no runtime constant of their own, so they carry a comment near the top.
    { file: 'reports.html',          pattern: /reports\.html\s+v([0-9][^\s\->]*)/ },
    { file: 'admin.html',            pattern: /admin\.html\s+v([0-9][^\s\->]*)/ },
];

export const VERSIONS_VERSION = '1.16.0';

// ⚠️ v1.13.0 — THE OLD sessionStorage KEY, KEPT ONLY TO BE CLEARED. A tab that
// loaded v1.12.0 or earlier has a stale build list sitting in sessionStorage
// under this key; nothing reads it any more, but leaving it there means a
// future reader finds a plausible-looking cache and wonders what writes it.
// Cleared once at module load, then the name can go.
const LEGACY_CACHE_KEY = 'ttb_buildVersions_v3';
try { sessionStorage.removeItem(LEGACY_CACHE_KEY); } catch (_) {}
```

### § lessons-admin.js — archived header entries (Round 64)

```
// v1.11.0 — READ-SIDE OF THE SOURCE SPLIT (DESIGN-TELEMETRY.md §2.4). Same
//          incident as game.js v3.29.0 / learn.js v2.14.0 / reports.html
//          v2.13.0: typing_logs now carries secondsLibrary/secondsSchool
//          instead of a shared `seconds` field two page controllers used to
//          silently overwrite on each other. The roster panel's weekSeconds
//          tally now sums both split fields when either is present, falling
//          back to the legacy flat field for documents written before this
//          shipped — the same rule reports.html's readLogTotals() applies,
//          duplicated inline rather than imported, because this file and
//          reports.html are two separate standalone pages with no shared
//          module between them (the same reason getWeekStart() is a
//          hand-maintained twin in game.js/learn.js, not an import).
```

### § admin.js — archived header entries (Round 64, second)

```
// v3.39.0 — ⚠️ ROADMAP 44: A HAND-TYPED BOOK ID WITH A SPACE IN IT NOW WARNS.
//           `.trim()` strips the ends and nothing else, and the autofill only
//           fills a field that is EMPTY — so anyone who types the id themselves
//           bypasses slugifyBookId() entirely. One book already carries an
//           interior space (`alice1_in wonderland`).
//           ⚠️ NOTHING IS BROKEN BY IT, WHICH IS WHY THIS WARNS AND DOES NOT
//           BLOCK, AND WHY THE EXISTING BOOK IS BEING LEFT ALONE. Every URL that
//           carries a book id encodes it, and chapterCacheKey() is colon-
//           delimited so a space cannot collide. Renaming would be a migration
//           with student data in it, for a cosmetic space.
//           ⚠️⚠️ IT GUARDS WHITESPACE ONLY. The obvious wider guard — "warn when
//           the id is not what slugifyBookId() would produce" — FIRES ON THE
//           FLAGSHIP BOOK: DEFAULT_BOOK is "wizard_of_oz" and the slugifier emits
//           "wizard-of-oz". The corpus and the slugifier already disagree by
//           design, and slugifyBookId() is not idempotent (40-char truncation, a
//           leading "the-" strip), so ids that are fine do not survive it.
//           ⚠️ THE OFFERED REPAIR IS NOT slugifyBookId() EITHER — it collapses
//           whitespace to one hyphen and changes nothing else. Cancel keeps the
//           typed id exactly, because series ids like
//           `l-frank-baum-oz01-the-wonderful-wizard-of-oz` are hand-shaped and a
//           blocker would fight every new series.
```

### § admin.js — archived header entries (Round 66)

```
// v3.40.0 — ⚠️ ROADMAP 47, STEP ONE: THE LICENCE LADDER MOVED TO rights-ladder.js.
//           SOURCE_PATTERNS, looksLikeBareUrl(), canonicalSourceFrom() and
//           canonicalRightsFrom() left VERBATIM — bodies unchanged, the four
//           declarations gained `export` and nothing else. Imported at the top of
//           this file now.
//           ⚠️ selectOptionValues() STAYED. It reads the live <select>, which is
//           the whole mechanism by which admin.html remains the single source of
//           truth for what a mapping may return, and it is the one piece a
//           DOM-free consumer cannot have.
//           ⚠️⚠️ ROADMAP 47's STATED REASON FOR THE MOVE WAS WRONG AND THE MOVE
//           IS STILL RIGHT. The item says to extract so the planned Cloud
//           Function can IMPORT the ladder. It cannot: `firebase deploy --only
//           functions` packages the `functions/` directory and nothing above it.
//           What the move actually buys is that metadata-map-test.mjs stops
//           LIFTING these four out of this file as text and imports them, so the
//           harness now exercises the shipped code rather than a re-evaluated
//           copy — and the ladder gets one canonical home to check a future
//           functions-side copy against.
//           ⚠️ metadata-map-test.mjs PART F guards the property that makes that
//           copy possible: the module imports nothing and touches no DOM.
```

### § admin.js — archived header entries (Round 68)

```
// v3.41.0 — ⚠⚠ ROADMAP 42, THE admin.js HALF. 250 declarations moved out of
//           136 template-string style= attributes into admin.html's utility
//           block — 31 new classes, 46 existing ones reused, 0 name collisions.
//           ⭐ JAKE'S STANDING RULING OF 2026-09-02 APPLIED: the twelve-value
//           font-size ladder collapses onto SIX, every move to the nearest
//           surviving rung. "I don't need to judge whether .7 is better than
//           .72 on a step by step basis — right now it looks bad."
//           ⚠⚠ COLOUR WAS DELIBERATELY NOT TOUCHED, AND THE COLOUR HALF IS THE
//           ONE THAT UNBLOCKS ITEM 38. 128 color and 39 background declarations
//           are still inline. Every excluded property is one this file assigns
//           at RUNTIME (.style.borderColor ×43, .style.color ×16, .style.opacity
//           ×6, .style.background ×6, .style.display ×4, .style.fontWeight ×1),
//           and item 38's finding is that amber means three different things
//           here — merging two ambers merges two meanings. SO 42 IS NOT ONE JOB
//           BUT TWO, and this is the half that does not unblock 38.
//           ⚠⚠ 13 ATTRIBUTES WERE REFUSED AS DYNAMIC and that is how the one
//           hazard shape excluded ITSELF rather than by anyone remembering it:
//           .seg-row's heading background is built by interpolation, and it is
//           the element cleared with .style.background = ''.
//           ⚠ A HAZARD ROUND 57's SURVEY DID NOT NAME: 21 styled tags ALREADY
//           carry a class=. A second class= attribute is discarded SILENTLY by
//           every parser — the first wins — so the utilities would simply not
//           apply and nothing on screen would say so. 16 rewrites MERGE.
//           ⚠ Round 56's transformer does not apply (it aligned a real DOM;
//           these are template strings). Every edit was a (start,end) SPAN
//           computed in one pass and applied right-to-left, asserted
//           non-overlapping — nothing located by anchor text, so there is no
//           anchor to match the wrong occurrence.
```

### § admin.js — archived header entries (Round 69)

```
// v3.42.0 — ⚠⚠ ROADMAP 42, THE COLOUR HALF — THE ONE THAT UNBLOCKS ITEM 38.
//           232 declarations out of 150 template-string style= attributes: 31
//           new utility classes, 30 existing reused, 0 collisions. This file
//           goes 163 style= attributes to 13 and 289 declarations to 57.
//           ⚠⚠ EIGHTEEN OF THEM WERE BUTTON BACKGROUNDS AND THAT PART IS NOT
//           MECHANICAL. An inline value beats every selector, so each had been
//           suppressing BOTH `button:hover` and `button:disabled` since it was
//           written — the second is the defect class Jake ruled on in Round 57
//           ("buttons that don't work or are invisible need to be fixed").
//           ⚠⚠ AND THE OBVIOUS EXTRACTION MAKES IT WORSE: `u-background-333` is
//           one class (0,1,0) and `button:hover` is (0,1,1), so the button would
//           flood Carolina blue on hover. They take btn-tint's shape instead —
//           `button.btn-bg-<v>:not(:disabled)` plus btn-tint for the derived
//           brightness hover. ⚠ NOT `u-` NAMES ON PURPOSE: that prefix promises
//           a single-class single-property utility and these are neither.
//           ⚠ THREE WERE DELETED RATHER THAN MOVED — their value was #0047AB,
//           which IS `button`'s own background, so the declaration said nothing
//           and only suppressed. One was `background:none` and took .btn-plain.
//           ⚠ NO COLOUR WAS MERGED. Value-named extraction only; item 38 still
//           gets to decide what amber means here. Jake's standing ruling of
//           2026-09-02 licenses normalising SIZES, explicitly not colours.
//           ⚠ THE BLOCKING RULE COST NOTHING: the three `.style.<p> = ''` resets
//           (build-panel display, .seg-row background, .seg-text color) all land
//           on elements with no static style= attribute, so none of them was in
//           the candidate set. Re-run the grep in ROADMAP 42 before extending
//           this — a new `= ''` anywhere adds a fourth.
//           ⚠ 13 attributes refused: 2 dynamic (contain ${{}}), 11 SPLICED — the
//           attribute text spans a JS string join, so deleting the span would
//           delete the quote that ends one literal and the one that begins the
//           next. A quote alone is not a splice: font-family:'Courier New' is
//           ordinary CSS inside a double-quoted attribute, and reading it as one
//           refused seven healthy attributes on the first pass.
//           ⚠ v3.33.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS
//           (8-entry budget). It is the build panel and the versions.js SOURCES
//           registration, and TWO live references depend on it — line 671's
//           "WRITES THE SPAN, NOT THE WHOLE FOOTER" and session-merge-test.mjs's
//           dead-HUD-reset assertion. It carried the v3.32.0 pointer too.
//           NOTHING DELETED; all of it resolves in the CHANGELOG.
```

### § admin.js — archived header entries (Round 70)

```
// v3.43.0 — ⚠️⚠️ ROADMAP 38 — `Upload All` IS TWO CONTROLS WEARING ONE BUTTON.
//           Jake: "If we're uploading a book for the first time, it's not
//           destructive, it's creative. It's new." Round 61 painted every upload
//           red, which put the heaviest treatment on the page onto the button he
//           presses on a GOOD day, after the work is done. Most uploads are new
//           material. paintUploadButton() now swaps class AND label from
//           activeBookExists(): green "Upload All Chapters to Database" when the
//           book is new, red "Overwrite Existing Chapters in Database" when it is
//           not.
//           ⚠️⚠️ activeBookExists() IS EXTRACTED, NOT COPIED, AND THE CONFIRM
//           DIALOG NOW READS IT TOO. v3.23.0's confirm already branched on the
//           same hasOwnProperty(bookTitlesMap, activeBookId) test; leaving a
//           second copy behind is how a green "create" button comes to open an
//           "already exists, overwrite it?" dialog. One function, two callers.
//           ⚠️⚠️ IT RETURNS null FOR "NOT KNOWN YET" AND null PAINTS RED.
//           loadBookList() empties bookTitlesMap BEFORE its getDocs() resolves,
//           so mid-refresh every book in the library reads as new — the one
//           direction this must never guess wrong in. `bookListLoaded` is also
//           cleared in the catch, because a failed read leaves the map empty and
//           confidently wrong.
//           ⚠️ COSTS NO READ. bookTitlesMap is already in memory from the list.
//           ⚠️ A book document with NO chapters still reads as "exists" and gets
//           the red. Titles are what the map carries; a chapter count would be a
//           read per book change to sharpen a warning already erring safe.
//
// v3.42.1 — ⚠️ ONE CLASS, NO BEHAVIOUR. ROADMAP 38's commit tier: the chapter
//           row's `Del` button gains `.tier-commit` beside the `.danger-btn` it
//           already carried. ⚠️ NOTHING MOVES ON SCREEN — the two selectors share
//           one declaration in admin.html v1.6.0 by design. The class is here so
//           that tests/control-tier-test.mjs can ask the question in the vocabulary
//           Jake ruled in, rather than by hunting a legacy name, and so the next
//           pass can rename `.danger-btn` without having to work out which of its
//           eight call sites were actually commit-tier. `Del` is the canonical
//           commit example in his table.
```

### § game.js — archived header entries (Round 71)

```
// v3.44.0 — ROADMAP item 10's ACTIVE-DAY COUNTER, and nothing else. This file
//           renders no lesson gate; it counts days, because Jake's rule is "a
//           month of typing ANYTHING" and a period spent in Library is an active
//           day that a School lesson has to know about. ⚠️ TWIN OF learn.js's
//           noteActiveDay() — a page that fails to count silently starves the
//           gate on the OTHER page, with no error and no symptom except a review
//           window that never opens. lesson-gate-test.mjs section G greps both.
//           ⚠️ THE CALL SITS BELOW THE TICK'S INCREMENTS, NOT BETWEEN THEM AND
//           THE GATE — open-unit-test.mjs Part E asserts those two are adjacent.
//
// ⚠️ .43.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 71).
```


### § learn.js — archived header entries (Round 71)

```
// v2.31.0 — ⚠️ TWIN OF game.js's _buildNotesAllowed(). Read at RENDER time and
// never cached: the panel outlives the sign-in, so a guest hover followed by
// Jake signing in on the same tab must show more on the next hover.
// ⚠️ A DISPLAY GATE, NOT A SECURITY ONE — everything it hides is in the raw
// .js files anyone can open, and none of it is student data.
```


### § lessons-admin.js — archived header entries (Round 71)

```
// v1.12.0 — legacy-first read, matching reports.html v2.14.0 after the source
//          split was reverted in game.js v3.30.0 / learn.js v2.15.0.
```

### § learn.js — archived header entries (Round 71, second)

```
// v2.38.0 — ROADMAP item 24, the writer half — TWIN OF game.js v3.46.0.
//           `sessionLogInit()` now passes `doc` and `setDoc` (both already
//           imported from read-meter.js for other writes) alongside the
//           existing four dependencies, so session-log.js v1.7.0's
//           idempotent flush has what it needs on this page. ⚠️ THIS MUST
//           LAND IN THE SAME ROUND AS game.js's call — session-log.js's own
//           header says the two must agree, and session-merge-test.mjs Part C
//           checks it. Nothing else in this file changed; the fix lives
//           entirely in session-log.js. See its v1.7.0 entry and HANDOFF
//           §0.-36 for the full trace. ⚠️⚠️ SHIPS WITH firestore.rules v2.8.0
//           — do not deploy this without it.
//           ⚠️ v2.32.0 ARCHIVED THIS ROUND (8-entry budget) — its citations
//           throughout this file resolve to CHANGELOG.md § ARCHIVED FILE
//           HEADERS now.
//          ⚠️ v2.37.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS
//          (8-entry budget, Round 58, second archive from this file this
//          round). It is ROADMAP 25 — "I'm done" stamping a child a receipt
//          shorter than the time they typed, Library writing and School not,
//          both files carrying comments swearing they were identical in shape.
//          ⚠️ IDENTICAL IN SHAPE IS NOT IDENTICAL IN BEHAVIOUR, and
//          im-done-test.mjs drives BOTH files because of it.
```

### § lessons-admin.js — archived header entries (Round 74)

```
// v1.13.0 — ⚠️⚠️ THE ROSTER PANEL LEARNED THE PER-SOURCE CUTOVER. This file is
//           the FOURTH reader of typing_logs and the only one Round 21's cutover
//           work missed. Its weekSeconds column was legacy-first with no date
//           gate, so from 2026-08-22 it would have reported a roster of students
//           with a week of nearly nothing while reports.html showed their real
//           minutes. No student-facing change; this is a staff page.
```

### § admin.js — archived header entries (Round 75)

```
// v3.44.0 — ⚠️⚠️ "IT EXISTED, BUT IT WASN'T THERE." v3.43.0 ASKED THE WRONG
//           QUESTION. Jake: *"I updated metadata and forgot to upload the
//           chapters so it was just... empty. It existed, but it wasn't there."*
//           Save Metadata writes a book document with no chapters, so "does the
//           book exist" and "is there anything to destroy" come apart the first
//           time somebody saves and walks away. activeBookHasChapters() is what
//           the upload control asks now, and uploading to an empty book is green:
//           it destroys nothing.
//           ⚠️⚠️ AND THE RE-UPLOAD DOT HAD THE SAME BLIND SPOT, WHICH IS WORSE —
//           a book with age, cover and licence and NO CHAPTERS drew a FILLED dot
//           and sat in the library for a child to open and find nothing. `needs:
//           CHAPTERS` now, first in the list, because every other gap is a book
//           that works badly and this one is a book that does not work at all.
//           ⚠️ COSTS NO READ: `b.chapters` has been in hand in loadBookList()
//           since v3.21.0 — the dot already read it to check `about`.
//           ⚠️ THE CONFIRM HAS THREE STATES NOW and they match what the button
//           said; v3.43.0's two-way branch asked Jake to confirm destroying
//           chapters that were never there.
//
//           ⭐ GREEN SPREADS TO TWO MORE CONTROLS, ON THE SAME ONE RULE —
//           NOTHING HERE EXISTED BEFORE:
//           • Save Metadata is `.tier-create` when the book has no document yet,
//             and ⚠️ DROPS `.btn-tint-save` when it does, because two greens
//             meaning two things is the defect item 38 exists to remove.
//           • Parse & Initialize is `.tier-create` when NOTHING is staged. ⚠️ It
//             touches no database either way, so it is never `commit` — but a
//             second parse discards every split, merge and retitle staged since
//             the first, with no confirm and no undo, so it stops being green.
//           ⚠️ Repainted from renderChapterList(), the one place every staging
//           change passes through.
//
//           ⭐ AND EVERY ONE OF THEM NOW CARRIES A HINT THAT NAMES WHAT IT
//           WRITES. Jake: *"I've never been sure what clicking it does"* and
//           *"uploading chapters also does metadata... or I've been acting like
//           it does, so I HOPE it does."* ⚠️ IT DOES — this file's upload handler
//           calls readBookMetadataForm(), the SAME reader Save Metadata uses. The
//           hint on Save Metadata lists all twelve fields; ⚠️ ADD TO IT IN THE
//           SAME EDIT AS readBookMetadataForm().
```

### § lessons-admin.js — archived header entries (Round 76)

```
// v1.13.1 — ⚠️ THE ROSTER PANEL'S DATE NOW COMES FROM THE DOCUMENT ID. It read
//           `data.date`, the field the writer stamped, where reports.html warns
//           in capitals at its own point read to key off the id instead. Before
//           the cutover a wrong stamp only mis-sorted a row; from 2026-08-22 it
//           also picks the read BRANCH, and a post-cutover document read under a
//           pre-cutover date goes legacy-first and drops that day's per-source
//           afternoon. New helper `_logDateFromId()`; the totals expression
//           itself is untouched, so daylog-cutover-test.mjs Part G still lifts
//           it unchanged. Part H is new and covers the derivation.
//           ⚠️ THE QUERY ABOVE STILL FILTERS ON `date` AND CANNOT DO OTHERWISE —
//           an id is not an indexable field. So a document whose stamp is wrong
//           can still fail to be DISCOVERED here. This fix makes the ones that
//           are discovered read correctly; it does not make discovery sound.
//           Staff page, read-only. No student write path is touched.
//           ⚠️ ALSO REPAIRS THIS HEADER: v1.13.0's entry had been pasted
//           into the MIDDLE OF v1.11.0's sentence, truncating it at
//           "reports.html" and orphaning the paragraph that finished it
//           — which is why `npm run audit:versions` reported the entries
//           out of order. Entries are descending again and v1.11.0 reads
//           as one sentence. Comments only; no code moved.
//
// Imported by admin.js. Call initLessonsPanel(db, auth) after auth check.
// Version exposed as a window global so admin.js can read it.
```

### § admin.js — archived header entries (Round 79)

```
// v3.45.0 — ⚠️⚠️ PARSE & INITIALIZE COULD DISCARD AN AFTERNOON WITH NO CONFIRM.
//           Everything past the file check REPLACES stagedChapters wholesale, so
//           every split, merge, retitle and matter change made since the last
//           parse went with it — none of it in Firestore, no undo, nothing to
//           recover from. ⚠️ THIS IS v3.25.2's DEFECT IN THE OTHER PANEL: the
//           file input survives everything, so a second press reads whatever is
//           sitting in it, which may not be the book you have been editing. THE
//           FILENAME IS IN THE PROMPT FOR THAT REASON.
//           ⚠️ IT ASKS ONLY WHEN THERE IS SOMETHING TO LOSE — a confirm on the
//           first parse of every book is a dialog people learn to dismiss, and
//           then it is not there on the press that mattered (v3.23.0's lesson,
//           one control over).
//           ⚠️ v3.44.0's colour change was a WARNING, not a guard. Keep both.
```

### game.js v3.45.0 — archived by Round 134 (Bodoni II), 8-entry budget

Round 134 added v3.53.0 (the Library lesson gate) and put game.js one entry over
its budget; the oldest live entry moves here verbatim. Nothing deleted.

```
// v3.45.0 — ⚠️ THE BUILD PANEL NO LONGER KEEPS ITS OWN "already loaded" FLAG.
//           It was a THIRD layer of staleness on top of versions.js's cache and
//           the HTTP cache, and none of the three expired inside a tab — which
//           is why a hard reload could not refresh the one instrument that
//           reports what is deployed. versions.js v1.13.0 owns freshness now
//           (60s TTL, page-scoped); this file just asks on every hover.
//           ⚠️ DO NOT REINTRODUCE A CACHE HERE. HANDOFF §0.-22.
//
// ⚠️ v3.44.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 71).
// ⚠️ v3.42.1's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (Round 60) —
//    the 8-entry budget, not a deletion. It was the stale-stamp round, and its
//    warning still lives ON the constant itself at `const VERSION` below.
//
// ── Full history: CHANGELOG.md § game.js ──────────────────────────────────
//
// ⚠️ v3.43.0 — 33 OLDER ENTRIES (v3.39.0 back to v3.17.0) MOVED TO CHANGELOG.md
//    § ARCHIVED FILE HEADERS. Nothing was deleted. The header budget is
//    PROPORTIONAL now — see versions.js's HEADER_MAX_LINES — so this block is
//    allowed to grow as the file does. The ENTRY budget is not proportional and
//    is the one that fired: a changelog nobody scrolls to the bottom of is the
//    defect, and it does not get better because the file got bigger.
//
// ── Load-bearing. Do not "simplify" these ─────────────────────────────────
//
//   * The write-ahead log is MORE durable than the per-sentence writes it
//     replaced. visibilitychange:hidden is the flush event that matters;
//     beforeunload does not fire reliably on Chromebooks.
//   * The leaderboard cache is deliberately NOT busted on the hot path.
//     Doing so cost ~$34,300/year at 7,000 students.
//   * VIEW_MODE is `let`. It changes at runtime three ways: Settings, the
//     splash, and reconciliation against the student's Firestore profile.
//   * applyViewMode() must replay textLoaded + positionSet. A renderer
//     mounted mid-session missed those events and will draw nothing.
```

### game.js v3.46.0 — archived by Round 145, 8-entry budget

Round 145 added a new entry to game.js's header and put it one over its budget; the
oldest live entry moves here verbatim. Nothing deleted.

```
// v3.46.0 — ROADMAP item 24, the writer half — TWIN OF learn.js v2.38.0.
//           `sessionLogInit()` now passes `doc` and `setDoc` (both already
//           imported from read-meter.js for other writes) alongside the
//           existing four dependencies, so session-log.js v1.7.0's
//           idempotent flush has what it needs on this page. ⚠️ THIS MUST
//           LAND IN THE SAME ROUND AS learn.js's call — session-log.js's own
//           header says the two must agree, and session-merge-test.mjs Part C
//           checks it. Nothing else in this file changed; the fix lives
//           entirely in session-log.js. See its v1.7.0 entry and HANDOFF
//           §0.-36 for the full trace. ⚠️⚠️ SHIPS WITH firestore.rules v2.8.0
//           — do not deploy this without it.
```

### learn.js v2.41.0 — archived by Round 145, 8-entry budget

Round 145 added a new entry to learn.js's header and put it one over its budget; the
oldest live entry moves here verbatim. Nothing deleted.

```
// v2.41.0 — ⚠️ ROADMAP 31 — THE IDLE SPACE-SKIP LEFT THE SPACE BAR LIT. The
//           idle-resume skip in handleDrillKey() advanced drillPos past a space
//           and never repainted, so the keyboard kept showing the space target
//           — thumb circles and #space-hint — while the game already expected
//           the first letter of the next word. Kids reported it and photographed
//           it; it only fires after a LEARN_IDLE_THRESHOLD (3s) pause landing on
//           a space, which is why it reads as intermittent and never reproduces
//           for a teacher on demand. One advanceHandGuide() call, guarded on
//           drillPos having actually moved. ⚠️ NOTHING ELSE CHANGED — no
//           threshold, no timing, no scoring. tests/drill-paint-test.mjs asserts
//           the INVARIANT (every drillPos mutation is followed by a paint), not
//           this call site, because guarding the line leaves the next one open.
//           ⚠️ v2.33.1 ARCHIVED THIS ROUND (8-entry budget) — its two citations
//           in this file resolve to CHANGELOG.md § ARCHIVED FILE HEADERS now.
//
// ⚠️ v2.40.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS — still cited
// inline at the midnight-rollover block, the dateOverride comment, and both
// `= 0` resets below; those citations stand alone and needed no pointer.
```

### daylog.js v1.3.0 — archived by Round 145, 8-entry budget

Round 145 added a new entry to daylog.js's header and put it one over its budget; the
oldest live entry moves here verbatim. Nothing deleted.

```
// v1.3.0 — ⚠️ ROADMAP ITEM 1, THE WRITER HALF. Adds SOURCE_FIELDS and
//          sourceTotalsOf(), and readWeek() now returns `todaySources`.
//          totalsOf() IS UNTOUCHED — daylog-cutover-test.mjs Part F drives it
//          against reports.html's twin and any edit here breaks that pair.
//
//          ⚠️ WHY A WRITER NEEDS ITS OWN READ. game.js and learn.js each keep a
//          per-source counter now, and ROADMAP item 1 is explicit about the one
//          way to get it wrong: **the counter seeds from its own field, never
//          from the day total.** Seeding from the total folds the other mode's
//          time into your own bucket and the post-cutover reader then adds it
//          twice — that is the v3.29.0 bug, and tab-lifetime-test.mjs Part E
//          drives it deliberately. totalsOf() returns the DAY, which is the
//          right number for a HUD and the wrong number for a seed, so a second
//          accessor is not duplication: the two answer different questions.
//
//          It rides on readWeek()'s existing seven reads. No extra round trip.
//
// ⚠️ v1.2.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS (8-entry budget,
// Round 92). It is the reader half of the §3.1 source-split fix.
//
// v1.1.0 adds the Stage 2 half: sessionSignature(), sumDaySessions() and
// projectDayTotal(). v1.0.0's readWeek() is unchanged.
//
// HANDOFF.md §0.0. This module exists so that the number on a student's screen
// and the number in Jake's report are THE SAME DOCUMENT, not two documents that
// somebody has to keep reconciling.
//
// ⚠️ WHAT THIS REPLACES, AND WHY IT COULD NOT HAVE EXISTED BEFORE NOW.
//
// Until `firestore.rules` v2.5.0 the read rule on `typing_logs` was
// `canReadActivity(resource.data)` — STAFF ONLY. A student's browser could write
// its daily log and could never read it back. So the HUD had nowhere to get a
// number and kept a private second copy in `users/{uid}/stats/time_tracking`,
// accumulated separately in memory and flushed on its own schedule. Two records
// of one quantity, updated on different paths. That is the sentence behind every
// counting incident this project has had, and it was a RULES CONSTRAINT, not
// carelessness. v2.5.0 added owner-read. This module is what that unlocks.
//
// ⚠️ SEVEN getDoc() CALLS BY ID — NOT A QUERY, AND THAT IS DELIBERATE.
// The document id is `uid + '_' + date`, so a week is seven direct reads. No
// composite index, and no change to firestore.indexes.json — which matters,
// because that file EXEMPTS `uid` from indexing, so `where('uid','==',…)` is not
// available and adding it would mean re-indexing the fastest-growing collection
// in the database. Seven reads per page load against the one it used to do.
//
// ⚠️ THE WEEK IS DERIVED, NEVER STORED. `secondsWeek` used to be a counter that
// was carried, merged and repaired — and doubled, twice, in production. Here it
// is the sum of seven documents, recomputed on every load. A derived quantity
// cannot drift from its inputs, cannot be double-merged, and has no repair path
// because it has no stored value to be wrong.
//
// ⚠️ SATURDAY-ANCHORED. The school week is Sat–Fri. This must agree with
// getWeekStart() in game.js and learn.js and weekStartOf() in reports.html;
// tests/week-anchor-test.mjs and tests/daylog-test.mjs both hold that line. A
// mismatch here does not throw — it silently reads the wrong seven days.
```

### game.js v3.47.0 — archived by Round 146, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v3.47.0 — TWO FIXES, BOTH ABOUT SOMETHING BEING READ FROM THE WRONG PLACE.
//
//           (a) ⚠️⚠️ ROADMAP 9: THE DAY ROLLOVER IS NO LONGER TICK-ONLY. It
//           fired only on a COUNTED SECOND, so a tab that woke on a new day and
//           flushed — without the student typing — worked from yesterday's day
//           counters, while _flushAllInner() stamps its daily-log document with
//           getLocalDateStr(), i.e. TODAY. Yesterday's whole day onto today's
//           ledger line. That is the shape measured on two real students on
//           2026-08-21; Round 26 closed the MERGE path that produced those rows
//           and left the FLUSH path open, where it sat for thirty rounds. The
//           block is now rollDayIfNeeded(), moved VERBATIM, with the tick
//           calling it at exactly the point the block used to occupy — so every
//           ordering constraint is preserved by construction. Two new callers:
//           the visible half of visibilitychange, and _flushAllInner()'s top.
//           ⚠️ THE MERGE PATH IS DELIBERATELY NOT A CALLER. loadUserStats()
//           already refuses a stale contribution via its own `liveDay` guard,
//           which live-period-test.mjs drives with those students' real figures.
//           One guard per path, and that one is tested.
//           ⚠️ midnight-test.mjs v1.1.0 FOLLOWED THE CODE RATHER THAN BEING
//           RELAXED — and found its own B4 had been passing VACUOUSLY, because
//           `indexOf` returns -1 when the close is absent and -1 < anything.
//
//           (b) ⚠️ ROADMAP 48: "Text prepared by" NAMED THE WRONG PERSON. Both
//           credit surfaces in this file read `cleanedBy` under that label, and
//           cleanedBy is "Claude" on essentially every book — so the credits
//           told every student Claude prepared the text, whoever actually had.
//           Jake: "You're awesome, but not that awesome." The row reads
//           `preparedBy` now, and the cleaner keeps a row of its own labelled
//           "Cleaned up by": that credit is a DISCLOSURE that the text was
//           modified, not only a courtesy, so it is relabelled, never dropped.
//           ⚠️ The adventure payload never carried `preparedBy` at all, so
//           fixing adventure-renderer.js's label alone would have shown nothing.
```

### game.js v3.48.0 — archived by Round 147, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v3.48.0 — ⚠️⚠️ ROADMAP 50: THE RECONCILER WAS WIRED ON ONE OF THE TWO STUDENT
//           PAGES. Round 58 added logdays.js's reconcile() to learn.js's
//           loadGateState() and nowhere else, so a student who spent the day in
//           Library or Adventure never healed their mirror — while this page
//           paints the same weekly figure, from the same readWeek(), off the
//           same per-browser ledger. One call in noteActiveDay(), on the
//           `_udata` it already holds for ensureSince(): zero extra reads.
//           ⚠️ NOTHING WENT RED BECAUSE NOTHING POINTED AT THE WIRING.
//           logdays-test.mjs drives reconcilePlan()/reconcile() as pure
//           functions and never asked whether a page CALLS them — Round 59's
//           finding in a different file. tests/mirror-heal-test.mjs asks the
//           mirror question now, of BOTH controllers, and of index.html.
//           ⚠️ THE CLEAN DAY OF 2026-09-03 DOES NOT COVER THIS. The _v2 rename
//           left every mirror with `since` at 09-02/09-03, so every earlier day
//           of the week falls BELOW it and is read blind — no undercount is
//           currently possible on any surface. The week beginning Sat 2026-09-05
//           is the first one `since` sits under in full. HANDOFF Round 60.
```

### game.js v3.49.0 — archived by Round 148, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v3.49.0 — ⚠️⚠️ ROADMAP 58, THE COLLAPSE STEP: THE WEEK ANCHOR HAS ONE HOME.
//           `(getDay() + 1) % 7` was written out SIX times across the repo. Two of
//           them had ALREADY drifted once, and the symptom was that Saturday's
//           typing sat inside the number on a child's screen and outside the
//           teacher's report — every evening, which is when a teacher grades.
//           This file's week function is a SHAPE ADAPTER now: daylog.js's
//           weekStartOf() owns the rule, and this converts the argument type its
//           callers already use. ⚠️ DO NOT REINTRODUCE THE ARITHMETIC.
//           ⚠️ THE ANCHOR IS STILL HARDCODED TO SATURDAY, DELIBERATELY — a round
//           that collapses AND configures cannot tell a collapse bug from an
//           anchor bug. Making it per-class is ROADMAP 58 step two.
//           ⚠️ week-agreement-test.mjs Part B2 now DISCOVERS every .js/.html in
//           the repo and fails if any but daylog.js contains that expression.
```

### learn.js v2.42.0 — archived by Round 148, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v2.42.0 — ⚠️⚠️⚠️ ROADMAP 43 — AN EMPTY PROGRESS CACHE WAS LOCKING
//           STUDENTS OUT OF THE WHOLE CURRICULUM. `refreshProgressCache()` wrote
//           whatever `userProgress` held with no check that it had been read,
//           and `loadUserProgress()` sets it to `{}` then AWAITS a network round
//           trip. A flush inside that window — an ordinary tab switch —
//           persisted the empty map; `{}` then passed the `typeof === 'object'`
//           cache-hit test on the next load, Firestore was never consulted, and
//           isUnlocked() offered lesson one and nothing else for up to eight
//           hours, re-stamping its own TTL while the student worked. ⚠️ THE
//           SERVER RECORD WAS NEVER TOUCHED and neither was their time, which is
//           why it presented as lost lesson progression with intact minutes.
//           Two halves: a uid-keyed load-state guard on the write side, and
//           empty-is-a-MISS on the read side, which SELF-HEALS every already
//           poisoned cache on the student's next page load — no console needed,
//           which matters because students do not have one.
//           ⚠️ v2.34.0 ARCHIVED THIS ROUND (8-entry budget).
//           tests/progress-cache-test.mjs.
```

### learn2.js v2.41.0 — archived by Round 148, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v2.41.0 — ⚠️ ROADMAP 31 — THE IDLE SPACE-SKIP LEFT THE SPACE BAR LIT. The
//           idle-resume skip in handleDrillKey() advanced drillPos past a space
//           and never repainted, so the keyboard kept showing the space target
//           — thumb circles and #space-hint — while the game already expected
//           the first letter of the next word. Kids reported it and photographed
//           it; it only fires after a LEARN_IDLE_THRESHOLD (3s) pause landing on
//           a space, which is why it reads as intermittent and never reproduces
//           for a teacher on demand. One advanceHandGuide() call, guarded on
//           drillPos having actually moved. ⚠️ NOTHING ELSE CHANGED — no
//           threshold, no timing, no scoring. tests/drill-paint-test.mjs asserts
//           the INVARIANT (every drillPos mutation is followed by a paint), not
//           this call site, because guarding the line leaves the next one open.
//           ⚠️ v2.33.1 ARCHIVED THIS ROUND (8-entry budget) — its two citations
//           in this file resolve to CHANGELOG.md § ARCHIVED FILE HEADERS now.
//
// ⚠️ v2.40.0's ENTRY IS IN CHANGELOG.md § ARCHIVED FILE HEADERS — still cited
// inline at the midnight-rollover block, the dateOverride comment, and both
// `= 0` resets below; those citations stand alone and needed no pointer.
```

### game.js v3.50.0 — archived by Round 150 (Nesmith), 8-entry budget

Moved verbatim. Nothing deleted.

```
// v3.50.0 — ⭐ ROADMAP 58 STEP TWO: A CLASS CAN CHOOSE ITS OWN WEEK. `goals` now
//           carries `weekStartDay` (0=Sun … 6=Sat), resolved the SAME way
//           dailySeconds/weeklySeconds already are — class doc → settings/goals
//           → 6 — inside the SAME loadGoals() read, at ZERO extra Firestore
//           cost. `getWeekStart()` passes it to daylog.js's weekStartOf(); every
//           readWeek() call site now sends `weekStartDay: goals.weekStartDay`.
//           ⚠️ GOALS_CACHE_KEY BUMPED v1 → v2 — an entry cached before this
//           version has no weekStartDay field, and `|| 6` on the read makes a
//           cache miss on the anchor read as Saturday rather than as `undefined`
//           flowing into date arithmetic. ⚠️ CHANGING A CLASS'S ANCHOR MID-WEEK
//           MOVES ITS CELEBRATION-LATCH KEY (`celebrationMark('week', ...)` is
//           keyed by the week-start STRING), so a student can re-earn or miss a
//           weekly fireworks moment the day the anchor changes. Harmless and
//           rare enough not to guard; said here so it isn't rediscovered as a
//           bug.
```

### learn.js v2.44.0 — archived by Round 150 (Nesmith), 8-entry budget

Moved verbatim. Nothing deleted.

```
// v2.44.0 — ⚠️⚠️ ROADMAP 49: A RESTARTED DRILL INHERITED THE PREVIOUS ONE'S
//           HARD-STOP OVERLAY. `#drill-hardstop` was removed at two sites and
//           `drillIsHardStop` cleared at two; beginStep() was the one that
//           cleared the flag and left the ELEMENT standing. Its parent,
//           #drill-keyboard-wrap, is static markup in learn.html that
//           beginStep() never rebuilds, so nothing tore it down.
//           ⚠️ WHAT JAKE PHOTOGRAPHED: a drill reading `;lfd;` under a red `S`
//           and "Too many errors — type the correct key to continue". The `S`
//           was the expected character of the sequence that had just been
//           discarded. Two students, two browsers.
//           ⚠️⚠️ THE FLAG WAS ALREADY FALSE, SO THE DRILL UNDERNEATH WAS LIVE
//           AND SCORING under a 92%-white sheet — the app grading a run the
//           child believed it was refusing them. Worse than a lock.
//           ⚠️ THE FIX IS OWNERSHIP, NOT A LINE: both now go through
//           _hideHardStopOverlay(), and hardstop-overlay-test.mjs asserts the
//           PAIRING at every site that clears the flag — a third site appearing
//           unnoticed is what this defect WAS.
//           ⚠️⚠️ CAPS LOCK IS WHAT GETS A STUDENT HERE AND IS NOT FIXED, ON
//           JAKE'S RULING (2026-09-02): "The kid needs to learn to turn off caps
//           lock... that's the kid needing to learn." With Caps Lock on the
//           child really is producing the wrong character and the banner says
//           so. DO NOT "fix" the e.key comparison — this file teaches capitals,
//           and forgiving case would make every capital drill unfailable.
```

### game.js v3.60.0 — archived by Round 173, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v3.60.0 — Round 157: ⭐ SKELETON HANDS IN ADVENTURE. In Adventure view the keyboard-side
//           hands are a skeleton (hand-skeleton.js) instead of the Classic hand; Classic
//           view is unchanged. Same Settings choice, same colours, same SHIFT/SPACE rules —
//           a finger lights by painting its bones. ⚠️ LOADED ON DEMAND: hand-skeleton.js is
//           ~50KB of path data, dynamically imported the first time Adventure shows hands
//           (the way adventure-renderer.js is), so Classic never downloads it. Until it
//           arrives the keyboard side simply shows no hands; if it FAILS to load, the
//           Classic hand is used so a student is never left with none. Switching views
//           re-draws the hands (applyViewMode → mountSideHands).
```

### learn.js v2.52.1 — archived by Round 173, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v2.52.1 — Round 153: THE SIDE-HANDS CHOICE MOVED INTO keyboard.js, so Library
//           (game.js v3.59.0) stores it identically. No behaviour change in School:
//           same Settings row, same account field, same 7-day cache — the cache read
//           and write are keyboard.js's readHandGuideCache()/writeHandGuideCache()
//           now, and HAND_GUIDE_MODES is imported from there. Rule 9: one home.
```

### game.js v3.59.0 — archived by Round 172, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v3.59.0 — Round 153: ⭐ SIDE HANDS IN LIBRARY — the twin of learn.js v2.52.x. ⚙ →
//           Hand Guide → "Show hands": Off / Beside the words / Beside the keyboard /
//           Both. The target finger lights in its row colour with the character on the
//           back of the hand (SHIFT on the other pinky, SPACE on both thumbs).
//           ⚠️ SAME CHOICE, SAME PLACE AS SCHOOL: keyboard.js v1.3.0 owns the
//           vocabulary and the 7-day localStorage cache, and the account copy is
//           users/{uid}/profile/info.handGuide — so a setting made in School is
//           already on in Library. ⚠️ ZERO EXTRA READS HERE: profileInfo is already
//           the session's one read of that document (see loadProfileInfo()).
//           ⚠️ INDEPENDENT OF "Show fingers": that toggle is the older sliding
//           fingertip dot and keeps its own rainbow/colour options; this is a
//           separate picture and neither switches the other.
//           ⚠️ "BESIDE THE WORDS" NARROWS THE TEXT COLUMN to 700px while it is on
//           (style.css v3.11.0), because the classic column is 80% wide and leaves
//           no margin to put a hand in. ADVENTURE has no text column, so there the
//           words-side hands stay away and only "beside the keyboard" shows.
//           Hidden below 1000px wide, where there is no room.
```

### learn.js v2.52.0 — archived by Round 172, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v2.52.0 — Round 152: ⭐ SIDE HANDS. An optional pair of hands beside the words
//           and/or beside the keyboard, the target finger lit in its row colour with
//           the character on the back of the hand (SHIFT on the other pinky for a
//           capital, SPACE on both for the space bar). For students who need more
//           than the sliding fingertip dot. ⚙ Settings → "Show hands": Off / Beside
//           the words / Beside the keyboard / Both.
//           ⚠️ THE CHOICE FOLLOWS THE STUDENT: written to
//           users/{uid}/profile/info.handGuide (the document Library's view mode
//           lives in; the rules already allow it) and cached in localStorage for 7
//           days. COST: one extra read of that document per student per machine per
//           week, ZERO while the cache is fresh. Opening Settings reads nothing.
//           ⚠️ settings-panel.js STILL SAVES NOTHING — it calls onChange and THIS
//           file does the write (see its contract). keyboard.js v1.2.0 draws the
//           hands from getFingerInfo()/FINGER_COLORS: there is no second finger map.
```

### game.js v3.58.0 — archived by Round 171, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v3.58.0 — Round 150 (Nesmith): ⚠️⚠️⚠️ RE-TYPED GROUND IS NOT PAID. Jake: a student
//           typed `h`, pressed Backspace, typed `h` — forever. Each `h` was a real,
//           correct keystroke, so it paid time AND counted a character, held 100%,
//           climbed the 🔥 streak (a leaderboard) and fooled the Library gate.
//           isNewGround(): below `backspaceOrigin` a key is processed but earns
//           nothing. TWO CLOCKS: lastInputTime (AFK) and lastProgressTime (pay).
//           ⭐ Also: isRealKey() refuses script-made keys (bookmarklets);
//           window.ttbGate is admins-only; a signed-out tab inherits the last
//           student's gate. See tests/retype-farm-test.mjs.
```

### learn.js v2.51.0 — archived by Round 171, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v2.51.0 — Round 150 (Nesmith): ⚠️⚠️ RE-TYPED GROUND IS NOT PAID — twin of game.js
//           v3.58.0. A correct key below drillBackspaceOrigin is typed but not
//           counted: not in `chars` (the GRADED numerator — h-backspace could lift
//           a run's WPM over the pass line), not in the day, no pay stamp. The idle
//           space skip moves to its own clock (learnLastKeyTime) so a long honest
//           correction cannot trigger it. Held keys type once; script-made keys are
//           refused (isRealKey). See tests/retype-farm-test.mjs.
```

### versions.js v1.15.0 — archived by Round 171, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v1.15.0 — SOURCES gained run-grade.js (ROADMAP 15), the shared grade rule that
//           learn.js and reports.html both import. ⚠️ THE D2 RATCHET CAUGHT THE
//           OMISSION on the first test run after the module was created — the
//           third time it has done that (settings-panel.js, then the Round 27
//           trio), which is exactly what it is for.
//           ⚠️ AND THE v1.14.0 ENTRY BELOW WAS FILED IN THE WRONG PLACE — it sat
//           between v1.8.0 and v1.7.0, so `npm run audit:versions` reported
//           "version entries out of order" on a clean checkout. Moved up here.
//           The audit was RIGHT and had been red in the repo as delivered.
```

### daylog.js v1.4.0 — archived by Round 171, 8-entry budget

Moved verbatim. Nothing deleted.

```
// v1.4.0 — ⚠️ THE OVERNIGHT RESCUE, on Jake's ruling: a child who typed as a
//          guest and did not sign in until the next day gets those minutes
//          credited TO THE DAY THEY HAPPENED ON, not to today. Adds
//          carryOverPlan() and carryOverPayloadFor(). ⚠️ PRE-CUTOVER DAYS ARE
//          REFUSED BY BOTH — adding to the shared flat triple is §3.1 with an
//          addition in front of it. The rescue switches itself on at
//          SOURCE_SPLIT_CUTOVER. See the block at the foot of this file, which
//          is the argument and not just the code.
```
