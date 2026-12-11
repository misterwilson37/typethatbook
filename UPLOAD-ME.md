# Round 171 — lost days (and two copies of one page)

**On branch `claude/wonderful-galileo-j5hku8`; goes live when it reaches `main`.**
Rules v2.21.0 — **published** (Jake, 2026-12-11).

## Order

1. Rules v2.21.0 published ✅
2. The code reaches `main` (GitHub Pages serves it).
3. Firestore → `settings` → `appVersion` → `nonce` → increase by one, so open pages reload onto it.

## What changes

* A page that could not read today's total no longer saves over it (Library, School, BETA, Arcade).
* Two copies of a page open at once: the stale copy's save is refused and it adds only its own new
  seconds instead of putting its old number back.
* Teach → Classes → **Find lost minutes**: lists past days whose time is below their own runs and
  restores them (raise-only), after telling you how many reads it will cost.

## Check

Teach → Classes → your class, 11/22 to yesterday → Load → Find lost minutes. The 12-01 Library day
(0m 0s / 12m 56s) and the 12-10 School day (0m 19s / 12m 19s) should both be listed.

Expect **ALL 130 HARNESSES PASS**.
