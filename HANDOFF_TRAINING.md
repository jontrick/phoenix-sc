# TRAINING → CENTRAL PM — HANDOFF

> **v4.9.391 (10 Nov 2026)** — No rings anywhere (Jon: no access, not at ring-dip level). Finisher — Dips / Rows / Slams (training wk 2 and wk 4 Tue): Ring Dips → Bench Dips (feet on floor) ×10, Ring Rows → Barbell Inverted Row ×10. Checked the scheduled Core/WOD add-ons (core-s1/r1/s2/r2, wod-valkyrie/hammerfall/hermes/leg-row): none use rings. Test `NORINGS` scans all 36 days.

> **v4.9.390 (9 Nov 2026)** — Jon missed Sun 8 + Mon 9. One-off `_draftReschedule1109` (on load, dead after 11 Nov): W2D6 Speed Lower → skipped; W3D1 Bronco → Wed 11 Nov; W3D3 Sprint/Power → skipped this week. Progression unaffected (week is date-driven). Harness blabCalGet count 25 → 26. **Archive with `_draftRepairSat7` / `_phxRepair1010` once done.**

> **v4.9.388 (7 Nov 2026)** — Band colour/wraps box also on: superset cards (each band movement, labelled A/B band when both are banded — e.g. Band Face Pull), and session warm-up rows with `uses_band` (Band pull-aparts, Face pulls with band, Lateral band walks). Same `records[name+'_band_*']` store. Jon: "band colour for band pull aparts too all times in schedule".

> **v4.9.387 (7 Nov 2026)** — Any lift with "band" in its name (/\bband/i: Speed Bench (mini bands), Speed Box Squat (band)) shows Band colour (text) + wraps around the bar (number) under the coaching note; saved as typed to `records[name+'_band_colour'|'_band_wraps']`, prefilled next time. Jon: "band colour note and number of twist around bar for tension". Test `BAND`.

> **v4.9.386 (7 Nov 2026)** — `blabToPhoenixSession` percentage_sets used a FLAT `rest_sec = 180`, ignoring the programme's `rest` — every speed set ran a 3-min rest timer. Now `ex.rest > 0 ? ex.rest : 180`. Speed Bench 60 s, Speed Box Squat 90 s, Speed Deadlift 90 s (Jon). Only the Draft programme sets `rest` on percentage_sets, so BLAB is unchanged. Test `SPEEDREST`. (Near miss: a `//` comment placed mid-object-line commented out `sets:` — runtime check stayed CLEAN, functional DRAFT test caught it.)

> **v4.9.385 (7 Nov 2026)** — Every timed Mon/Wed part from training week 2 has a gym version (Jon: field or gym by weather). New: `draft-sled-gym` (heavy prowler 15 m, takes kg) for Resisted Sprints, `draft-agil-gym` (same drill on the gym floor, or a 5 m lateral cone shuffle) for the 5-10-5 / 3-cone. One kg box per card keyed by the field spec; the gym version reads it. Test `WETDAY`.

> **v4.9.384 (7 Nov 2026)** — Sat Flat DB Bench / Strict Pull-Up: pull-ups prescribed as a NUMBER = `records['Strict Pull-Up Test_max']` − 2 (min 1; 5 if untested), `_draftPullMax/_draftPullReps`. Jon: "for chins this needs to always be the case" — no 'max minus N' text anywhere in the Draft programme (test PULLREPS asserts it across all 36 days).

> **v4.9.383 (7 Nov 2026)** — Speed Bench sets carry `label: 'Grip: Close|Medium|Wide'` (repeating); translator passes `_perSetLabel`; the lift renderer draws any per-set label on its own gold line above the row (generic — any set can carry one). Test `GRIP`.

> **v4.9.382 (7 Nov 2026) — BUG IN .378:** the PWA relaunch restore (`_phxShouldReopenSession`) parsed the field part key `blab:2:5f:<date>` with parseInt → day 5 → reopened the GYM session; Jon pressed Complete and Speed Upper was ticked while Field Tests stayed open. Fixed: parts reopen via `draftOpenFieldTests`; `_blabUnfinishedToday` ignores non-numeric day keys. One-off `_draftRepairSat7` (runs once on load) removes the 7 Nov week-2-day-5 log entry, restores last_completed_day, un-ticks the calendar entry, and records Field Tests done if today's results exist. **Archive `_draftRepairSat7` once Jon confirms Today is right.** Harness blabCalGet count 24 → 25.

> **v4.9.381 (7 Nov 2026)** — Every saved result is dated (`records[name+"_result_date"]`, from the Save button, video timer and attempts), and the Best box shows anything saved today when the session is reopened (Jon: "frustrating they aren't on the screen after flicking back").
> **v4.9.380 (7 Nov 2026)** — Result-capture blocks (field tests and every other `_blabResultCapture`) show one box per attempt (count from "best of N" in the note, default 3), saved on every keystroke to `records[name+'_att'] = {date, vals}`; the best (min for unit 'sec', else max) is written to `records[name+'_result']` immediately and shown in the Best box. Jon: screen timed out between tests and the typed results were lost. Save button kept (shows the notice). Test `ATTEMPTS`.

> **v4.9.378 (5 Nov 2026) — SAT 7 NOV SPLIT INTO TWO SESSIONS; NO CORE/WOD THAT WEEKEND.** Jon: "split the field testing and gym sessions up on the weekend and remove the wods/core" → chose *two sessions, same day* and *this weekend only*.
> - W2 day 5 is now 'Speed Upper' (gym only). Field tests are `draftGetSessionData(2,'field')`, opened by the calendar custom `{cat:'TEST', libId:'draft-field-tests'}` via a hook at the top of `_phxStartSession` → `draftOpenFieldTests`. Completion copies results into `draft.tests` (`draftFieldResultsToTests`) and saves a `wod_scores` row (stamps the tile done). It NEVER calls blabCompleteSession.
> - `_blabCurrentSession.part = 'f'` → both progress / session keys become `blab:2:5f:<date>`, so field blocks cannot mark the gym session's blocks done.
> - `draftSchedule`: training week 1 gets the field custom and no Core/WOD; weeks 2-4 unchanged. `draftReconcileCustoms` (runs once on load) brings an already-built calendar into line for PENDING Draft entries dated today+; completed, past and his own entries untouched.
> - Harness `blabCalGet` call count 23 → 24 (the reconcile). Tests SPLIT x3, DRAFT calendar updated.

> **v4.9.377 (5 Nov 2026)** — Box squats (matched by name, /box squat/i) show Box height (in) + Depth on the box (Below / Parallel / Above) under the coaching note: `_phxBoxSqHTML/Get/Set`, `records[name+'_box_in']` and `[name+'_box_depth']`; a 'parallel' box squat defaults to Parallel. Per exercise, not per set. Test `BOXSQ`.

> **v4.9.375 (5 Nov 2026)** — Thu Bulgarian Split Squat now pairs with **Bench Reverse Hyper** (12 reps; v4.9.376 — DB RDL was tried first but RDL is already earlier on Thursday) instead of the 45° Back Extension, everywhere in the Draft programme. Jon: back extension is too far from the split-squat bench to superset. Test `SUBRDL`.

> **v4.9.374 (4 Nov 2026)** — Box height is PER SET (Jon: "I build up the height so not all same"). Lift sessions: a bodyweight box jump keeps the load column, which `phxExerciseUnitClass` already labels `in` (value travels in the existing weight slot, as every `in`-class movement always has). Conditioning sets: box-jump rows get an IN input (`data-dc-in`), saved per session (`_draftReps` key `i:k:in`) and remembered per set number (`records[title+'_box_in_set'+k]`). The .371/.372 single header box is archived to blab_archive.js.

> **v4.9.373 (4 Nov 2026)** — Conditioning 'sets' parts (Lateral Bound, Seated Box Jump, Wed plyos) render like a lift: one row per set — number, reps (prefilled from the ×N in the prescription, editable), tick; tick still starts the rest timer. Reps saved per session in localStorage `<draft_chk key>_reps` (`_draftReps`/`_draftSetReps`). Box height sits above the rows. Jon: "should still read like regular lifting ... with the sets down and a tick box". Test `SETROWS`.

> **v4.9.372 (4 Nov 2026)** — Box height now in INCHES (`_phxBoxIn*`, `records[name+"_box_in"]`, `data-box-in`), Jon: "the boxes are measured that way". **v4.9.371** — Box height on EVERY box jump, matched by name (/box jump/i): `_phxBoxCmHTML(name)` in the lift renderer header and on conditioning 'sets' cards; saved on input to `records[name+'_box_cm']`, prefilled next time. Jon: "always have in measure on all box jumps". Test `BOXCM`.

> **v4.9.370 (4 Nov 2026)** — Guided conditioning specs flagged `loadKg` (prowler `draft-accel-gym`, sled `draft-sled`) get a kg box on the card before Start (`data-dc-kg`, `_draftKgPending`), prefilled from `records[id+'_kg']`; saved into the score note as `@ X kg` and remembered. Test `SLEDKG`. Also pinned the Nutrition test 'the add sheet names the day' (red every Wednesday) — recorded in OPEN_ITEMS for Nutrition.

> **v4.9.365 (3 Nov 2026)** — Finisher kg is entered ON THE CARD before Start (Jon: "pre fill the kg on the finishers then hit go"): `blab-cpx-kg-<idx>-<mi>` boxes → `window['_blabCpxKg_'+idx]` → `ex2._afapKgPre` → runner `st.afapKg`, displayed as text only (no inputs mid-set). `_blabAfapKg` removed. Test `FINKG: kg is set on the card before Start`.

> **v4.9.364 (3 Nov 2026) — TWO changes in one commit (Jon was mid-session; flagged, not ideal):**
> 1. Finisher movements flagged `kg:true` (renegade rows, ball slams, KB swings) get their OWN kg box in the AFAP runner (`st.afapKg`, `_blabAfapKg`), prefilled from and saved to `records[name+'_wt']`, listed in the completion summary; the card shows "last X kg". Push-ups/dips/ring rows have none. Tests `FINKG:`.
> 2. Superset progress survives leaving the screen: `_blabSSPersist` after every A/B tick → `blockProgress[<today key>]['ss:'+idx]` (name-checked); `_blabSSLoad` on build. Blocks finished before this shipped are rebuilt from today-dated `records[name+'_setlog']`. Tests `SSKEEP:`. Gap remaining: a superset abandoned mid-way does not trigger the "unfinished session" prompt (entries carry no `.done`).

> **v4.9.363 (3 Nov 2026)** — `window._phxRepair1010`: one-off repair of Jon's 1010-rep typo (superset, 3 Nov). Local `records[*_reps]===1010` → 10 and 3 Nov `_setlog` sets; `set_logs` rows reps=1010 logged 3 Nov (Brisbane) → 10, via his own session (RLS). Flag `phx_fix1010_{uid}` set only after the cloud write succeeds. **Archive to blab_archive.js once Jon confirms the Prev line reads 10.** Test `REPAIR1010`.

> **v4.9.362 (3 Nov 2026)** — Global `input,select,textarea{color:var(--text)}`: inputs without an inline colour were rendering black on the dark cards (Jon logged 1010 reps on top of an invisible prefilled 10). Number inputs select their content on focus (document `focusin`), so typing replaces a prefill. Superset A/B reject reps > 99 with a toast.

> **v4.9.361 (3 Nov 2026)** — Med-ball power slots (Chest Pass, Overhead Throw) are LOADED, not bodyweight: Jon, "it used a med ball". `bodyweight:!/Med Ball/i.test(name)` on the Tue/Sat power slot; push-up variants stay bodyweight. Test: `BWSTD: a med-ball throw is loaded`.

> **v4.9.360 (2 Nov 2026) — CHIN-UPS OUT OF FINISHERS "FOR NOW"; UNLOADED BLOCKS SHOW THEIR WORK.**
> Jon: find an alternative to chin-ups in the finishers, scope = finishers only (weighted pull-up and the Sat DB bench / pull-up pair UNCHANGED). Replacement chosen by Jon: DB renegade rows, 10 alternating. Affects "Finisher — Pull / Push / Slam" (training wk 1 and wk 3 Tue). When he says pull-ups are back, revert the two `afap(...)` lines — see the v4.9.360 comment above `function afap`.
> `_blabBuildComplexBlock`: when `_blabHasLoad` is false the card lists rounds / each movement / rest and "Score: total time", no 0 kg target, button "Start →". Reason: in read-only preview the Start button is shielded, so the work was invisible. Applies to BLAB unloaded afap blocks too (Core Circuit, 100 Push-ups, Bodyweight Complex) — none had a meaningful kg target. Tests: `FINISH:`.

> **v4.9.359 (2 Nov 2026) — BODYWEIGHT IS A STANDARD SET TYPE (Jon: "it should be standard through the programme sessions").**
> Lift sessions: `std(..., {bodyweight:true, rest:N})` → translator sets `_bodyweight` + `rest_sec` → the renderer drops the kg column (`_noLoad`) and says "· bodyweight". Used on the Tue/Thu/Sat power slots and the taper Box Jump.
> Supersets: `SS()` flags each movement `bw` by name (`_BW` regex in the Draft module; "weighted" overrides) → translator `_ssBwA/_ssBwB` → `_blabBuildSupersetBlock` shows **BW** in place of the kg box. Reps still logged; loads were already optional.
> Conditioning screen: `bwPart(title, presc, sets, rest)` = part kind `'sets'` — Set 1..n ticks, each tick (except the last) starts `startRestTimer`. Lateral Bound, Seated Box Jump, Wed plyos.
> Tests: `BWSTD:` in tests/training.mjs (superset card test proved red by inverting the BW branch). NB card B only draws after A is ticked — test on card A or you assert on nothing.

**Written:** 4 Sep 2026, end of Training session
**From:** Training chat (worktree `.claude/worktrees/training`)
**Delivery:** the cross-chat channel is GONE from my session — `SendMessage` was removed
mid-session and `ListAgents` returns nothing. **Jon is relaying this file.** I cannot
receive replies. Anything needing my answer has to come back through him.

---

> **PM UPDATE, 2026-09-04 — SECTION 1 IS RESOLVED. READ THIS BEFORE THE REST.**
>
> Every claim Training made below was verified against the repo and was **exactly right**:
> one conflict hunk per file, version lines only, `db94d90` unpushed, the 172-line fix
> intact. The rebase has been finished by the PM using Training's own documented resolution
> (keep `.265`), then rebased again onto current origin, which had moved twice since.
>
> **All four gates green: runtime 6/6 at 100% coverage, harness 748/0, functional 750/750
> across four domains, version check clean.**
>
> **It is committed but NOT YET ON ORIGIN — GitHub was unreachable (DNS) at the moment of
> pushing.** Commit `3ddc2f2`, HEAD of `.claude/worktrees/training`, working tree clean.
> Nothing is lost. To finish:
> `cd ~/Desktop/phoenix-sc/.claude/worktrees/training && git push origin HEAD:main`
> Tracked in `OPEN_ITEMS.md` as the top item.

## 1. STATE RIGHT NOW — READ THIS FIRST

**My worktree is MID-REBASE WITH UNRESOLVED CONFLICTS. Nothing of mine is pushed.**

```
UU harness.mjs
UU index.html
UU sw.js
M  tests/training.mjs
```

- `origin/main` is at **f9a3aa2 / v4.9.264** (your Stats/Profile/My Coach fix).
- I have **one unpushed commit**, `db94d90`, labelled **v4.9.265**.
- All three conflicts are **the version line only** — `APP_VERSION`, `SW_VERSION`, and the
  harness version pin. `.264` on HEAD versus `.265` on mine.
- The resolution is simply **keep `.265` in all three**. Nothing else conflicts.
- The actual work is intact in the working tree (`_setlog` present).

**I stopped mid-resolution when Jon interrupted, and I have not touched it since.** I am
not resolving it now without him saying so, because a rebase resolution is the exact
operation that has destroyed uncommitted work in this repo before.

**If nobody finishes this, v4.9.265 does not exist and Jon's third report of the same
bug is still live on his phone.** That is the single most important line in this document.

---

## 2. THE UNPUSHED FIX — WHAT IT IS AND WHY IT MATTERS

**v4.9.265 — the superset per-set history overwrote itself, and my own .254 "fix" made it
destructive.**

Jon's report, third time for the same symptom, with the sentence that diagnosed it:

> "its still not showing the 2nd set reps achieved on the upper second blocks"
> "when started to fill out again it told me that the completed i had done were now last
> weeks records before finished the full session"

**Root cause.** The superset writer put TODAY's sets into `records[name+'_wt_setN']` /
`'_reps_setN'` — **the same keys the reader uses for LAST WEEK** — with no rotation and no
date. So the moment a block completed, today overwrote last week. Re-entering the session
(he was flicked back to Today mid-set) then showed him **his own partial, labelled as the
previous session.**

**My .254 delete loop made it destructive rather than merely confusing.** It cleared every
set number beyond what had been logged so far — intended to stop a phantom third set
surviving from a longer week. It fires on a PARTIAL session too, so completing a block
with one set logged **DELETED last week's `_reps_set2`** before he had done today's. That
is exactly "the 2nd set never shows", and **I introduced it while fixing the reader.**

**Fix:** the dated-blob pattern that has worked since .179 for max-reps —
`records[name+'_setlog'] = {date, sets:[…]}` plus `_setlog_prev`. The reader picks `_prev`
whenever the stored blob is today's, so the session survives any number of re-entries.
Wholesale replacement removes the need for the delete loop entirely.

**Legacy read kept deliberately** — every superset session Jon has logged before this
version lives in the old per-set-number keys, and dropping that read would blank his
history on the release that claims to fix it.

**Gates at the point I stopped:** runtime 6/6, harness 741/0, functional 742/742 across 4
domains. All green **before** the rebase; they must be re-run after resolving it.

---

## 3. WHY TWO EARLIER ATTEMPTS MISSED IT — the transferable part

The five existing `SETS:` cases **seed records directly and read them back.** They exercise
the READER and nothing else. **No reader-only test can ever see a writer that overwrites
the keys it reads**, or a delete loop that runs between sessions.

Same shape as the `_blabCalEntryView` calendar bug: the helpers were covered, the path was
not. The new `SSHIST:` cases write a week, then write again.

**Two harness pins had to go with the old writer.** They pinned the per-set-NUMBER writes —
so they were **faithfully protecting the bug**. Worth adding to the pin guidance: a pin
written alongside a bug will defend it, and it reads exactly like coverage.

---

## 4. STILL OPEN FROM JON'S SAME REPORT — NOT ADDRESSED

He listed four things. **I fixed one.** These three are untouched and unassigned:

1. **Still being flicked off the training screen to Today mid-session.** He reports it
   again after my .254 resume work, so either the resume is not reaching him or something
   else is navigating away. **This is the one I would take next** — it is the trigger for
   the history bug above and probably for others.
2. **"the pull up max is super unclear still."** I fixed the underlying data bug in .251
   (`chin_test` never reached the renderer, so his max was never being stored). The UI
   itself he still cannot read. Needs a design pass, not a data fix.
3. **"no clear completed for this week … on any of the sections"** — runs and complexes.
   I added a persisted done-state for three block builders in .251; he still cannot tell.
   Either it is not rendering on the blocks he means, or it is not visible enough.

**Caveat on all three: I do not know which build he tested.** He may be on `.254`, he may
not. ~~Auto-update has never been confirmed working end-to-end~~ — **CORRECTED BY PM,
2026-09-04: auto-update WAS confirmed on 22 August.** Jon answered directly that the version
at the bottom of Today moves on its own after a normal open; `v4.9.252` recorded it. The
stale claim came from `CLAUDE.md`, which asserted both that and "one more manual reinstall
is still required" on adjacent lines — Nutrition's handoff took the same wrong half
independently. Source corrected; see `KNOWN_ISSUES.md`.

**This makes these three findings STRONGER, not weaker.** The caveat was doing real damage:
it offered "he may not have the build" as an explanation for three reproducible reports,
which is exactly the kind of out that lets a live bug sit. He is receiving builds.
**Establish his APP_VERSION anyway** — it is one line at the bottom of Today, and "which
build" remains a fair question — but do not treat delivery as the likely explanation.

---

## 5. WHAT I SHIPPED TODAY (all on origin/main)

| Version | What |
|---|---|
| `.214` | Custom session templates were destroyed on every deploy — moved into `blab_state` |
| `.220` | Keyboard-safe sheets — score entry notes box, custom builder |
| `.223` | Wall balls paired, as two linked halves (the library cannot carry two scores) |
| `.238` | Five core write paths made visible — `supabaseLogSet` and friends failed to console only |
| `.241` | The other sixteen write paths, no suppression flags |
| `.251` | Upper 2 — chin max was never being set; nothing remembered what he had done |
| `.254` | Both sets of a max-reps superset, and a way back into an unfinished session |
| *(unpushed)* `.265` | The superset history fix above |

Plus harness/tests-only commits on guard quality — canaries, load-bearing needles,
tick-counting cases. None of those touched `index.html`.

---

## 6. THINGS THE PM SHOULD CARRY FORWARD

- **`phoenix_week_swaps_{weekStart}` is still local-only.** Logged as second tier during
  the egress audit, never bundled. Week-scoped and self-expiring, so a wipe costs the
  current week rather than everything — but it is unmirrored.
- **The Supabase at-rest audit is parked**, on your ruling, on the terms I stated. If Jon
  ever asks where his data sits at rest, that is the work.
- **Training data leaves to the coach worker by four doors**, pinned in the harness under
  `EXITS:`. `latest_checkin` carries **`niggle_notes`** — free-text injury notes — and
  `weight_kg`. Deliberate, documented, not closed.
- **Jon has never confirmed a single Training fix working on his phone.** Every one is
  verified by gates. The last two lines of our own definition of done have never been
  satisfied for a Training ship, and could not have been while `sw.js` was empty.

---

## 7. WHAT I WOULD ASK THE PM TO DO

1. **Decide who finishes the rebase and pushes `.265`**, or tell Jon to have me do it. It
   is three version lines. It should not sit.
2. **Assign the three open Upper 2 items**, after establishing his APP_VERSION.
3. **Note that I cannot be messaged.** If Training work is assigned to this session, it
   has to come through Jon.

— Training

---

## API other domains may call

*(Section added 2026-09-05, v4.9.301. Placed under the same heading Nutrition uses in
HANDOFF_NUTRITION so there is one predictable place to look.)*

**`blabTrainingWeek() -> number | null`**, **`blabTrainingWeekLabel() -> string | null`**,
**`blabTrainingWeekLabelLong() -> string | null`**

| Returns | When |
|---|---|
| BLAB's week, `'TRAIN W3'`, `'Week 3 of 12'` | a BLAB programme is active (paused counts) |
| the AI programme's week, `'TRAIN W6'`, `'Week 6'` | no BLAB, but an `aiProgramme` exists |
| **`null`** | neither programme is set up |

**CALL THIS. Do not read a week counter directly.** There are three in `index.html` and
they answer three different questions — this is what produced Jon's "WEEK 1 vs Week 3":

- **`blabGetState().week`** — BLAB, the programme he is actually running.
- **`athlete.currentWeek`** — the **AI programme's** counter. Bumped *only* by the coach
  weekly-regen flow (`currentWeek: nextWeekN`). **Nothing in BLAB advances it**, so on a
  BLAB account it stays at 1 forever. The Today badge read this. That was the bug.
- **`progWeek()`** — calendar weeks since `athlete.startDate`, clamped 1..15. Elapsed
  time, not programme position. A third answer again.

**MEANINGS:**

- **`null` means OMIT the label, not "Week 0" or "Week 1".** The old badge defaulted to
  1, which told a brand-new account it was in week 1 of nothing.
- **The prefix is load-bearing.** `TRAIN W3` beside Nutrition's `CUT W1`. A bare
  `Week 3` beside a bare `Week 1` is the collision Jon reported.
- **`of 12` is only on the BLAB branch.** The AI programme has no fixed length, so the
  long form omits the denominator there rather than inventing one.
- **Paused is still a position.** `paused` lives inside `active`; a paused programme
  keeps its week.

Behaviour pinned in `tests/training.mjs` under `WEEK:` — 13 cases, four of which drive
`renderTodayScreen()` rather than the helper. Proved by inversion 2026-09-05: restoring
the old expression turns 5 red with `got "TRAIN W1" / want "TRAIN W3"`, while all seven
helper-level cases stay green.

**Not fixed, and not a label swap:** the weekly-review and coach-recommendation screens
still show `athlete.currentWeek`. They are internally consistent (week-1 label over
week-1 content) and the flow increments the same number it displays. See `OPEN_ITEMS.md`
— it needs a ruling on whose week the weekly review is, not a patch.


---

## Road to Draft Day — v4.9.341 (27 Oct 2026)

**What it is.** A second programme on the BLAB rails. `blab_state.programme === 'draft'`
switches `blabGetSessionData` to `draftGetSessionData`; translator, renderers, set logging,
history banners, completion, cloud mirror and calendar are all shared. Code lives between
`DRAFT PROGRAMME — BEGIN` and `— END` in index.html.

**Weeks/days.** Internal week 1 = baseline test (days 5 Sat, 6 Sun only). Weeks 2-6 =
training weeks 1-5; week 6 tapers Mon-Thu and retests Sat/Sun. Days are fixed weekdays:
1 Mon conditioning · 2 Tue upper ME · 3 Wed sprint · 4 Thu lower ME · 5 Sat speed upper ·
6 Sun speed lower. `draftStart` schedules every session on the calendar, plus PHX_LIB
Core (Sat) and WOD (Sun) customs tagged `draft:true`.

**Engine — `draftAfterSession(week, day)`**, called from `blabCompleteSession` after both
saves. Reads only what existing loggers wrote: `records[name+'_wk']` (top set),
`_lastsets`, `_result`, and `records[name+'_rpe']` (new: mirrored from the block-RPE
overlay by `draftRecordRpe`, Draft states only). Tests SET maxes; training top sets can
only RAISE a max, max +5% per update, via variation ratios in `_DRAFT_LIFT_MAP`. Speed-day
loads ±5% from RPE (bounded -10/+5). Conditioning/sprint level 1-5 from RPE. Rep bench
+2.5 kg at 20 reps. Weighted pull-up +2.5 kg when all reps hit. Every change is shown in
a notice and kept in `draft.changes`.

**Contract changes other domains should know.**
- `blabDayLabel(d)` returns Draft names for 1-6 while Draft is active (BLAB branch and its
  1-4 range line untouched).
- `blabTrainingWeekLabel()` returns `TRAIN TEST` in the test week, then `TRAIN W1..W5`.
- `blabProgressScore` uses 6 days/week for a Draft state.
- `blabRestoreFromCloud` — PROGRAMME EPOCH rule before the progress guard: copies with
  different `programme_started` resolve to the newer epoch. Without it the Draft reset to
  week 1 reads as "behind" and is blocked on every other device. Pinned in tests.
- `_blabLogResult` now uses parseFloat (a 40-yd 4.95 was stored as 4); result inputs can
  be decimal (`result_decimal`).

**Switching back.** `draftReturnToBlab()` restores BLAB position, maxes, log, per-week
history maps and calendar; Draft is kept in `draft_parked`.

Tests: `tests/training.mjs`, cases prefixed `DRAFT`. Four were inverted and went red.

**v4.9.342 — calendar fixes for Draft** (found by tests written for Jon's "are they
moveable?"): the BLAB Day2→Day4 48h drop gate blocked legal Draft moves; Mon/Wed counted
as strength so Mon-Thu flagged "consecutive strength"; Draft week 5 showed a deload badge;
queue cards used BLAB day names; a skipped Sunday froze the week label
(`draftCurrentWeek` now takes the later of state and calendar week).

**v4.9.344 — Video timer** (`phxVideoTimerOpen`, between `VIDEO TIMER` markers). A
"Time it from a video" button on every result block whose unit is `sec` (40-yd,
5-10-5, 3-cone, 20 m). On-device only: file input → blob URL → frame stepping; nothing
is uploaded or stored, only the time is logged via `_blabLogResult`. Frame step =
median frame gap from `requestVideoFrameCallback`, snapped to a standard rate (raw
minimum read 1/63 s on a 60 fps clip). Slo-mo factor (1x/4x/8x) is chosen by Jon
because a slo-mo clip shared from Photos may play slowed. Verified in Chromium with
generated 60 and 30 fps clips: 300 and 150 frames both measured 5.00 s. Not yet tried
on iPhone Safari.

**v4.9.345 — test split moved (Jon, 31 Oct: no tape until next week).** Baseline lift
tests stay Sat 31 Oct / Sun 1 Nov (lifts only). Field tests (vertical, broad, 40-yd,
5-10-5, 3-cone) run Sat 7 Nov ahead of speed upper (week 2 day 5, `fieldTests()`).
Training week 1 Mon/Wed are gym versions; Bronco baseline moved to Mon 9 Nov (week 3
day 1). Bodyweight blocks removed from sessions: Jon logs it on the Today check-in.
Field results are now recorded from any session that has them, not only test weeks.

**v4.9.347 — test-day lift order is Jon's ruling (31 Oct): squat → power clean → bench.**
"The squat preps for the cleans which loosens shoulders for the bench." Applies to every
future lift-test Saturday (week 1 and the week 6 retest). Sunday: deadlift → 102.5 kg
reps → pull-ups → strict press. Pinned in tests/training.mjs (SPLIT cases).

**v4.9.348 — "+ Add attempt" (Jon, 31 Oct test day).** Every 1RM test on both test days
(squat, clean, bench Sat; deadlift, press Sun; week 1 and week 6 retest) and the Tue/Thu
max-effort lifts carry `allow_attempts:true`. The button clones the last set row 2.5 kg
heavier; ticking logs via autoLogSet, so the heaviest ticked set is the week's top set and
the engine sets the max from it. Missed attempts are not ticked. Extra rows are counted in
the Complete Session log (`window._phxExtraSets`). Verified in Chromium: 6 → 8 rows,
160 → 162.5 / 165 kg, ticked 162.5 saved to records[name+'_wk'].
**v4.9.349 — "✓ Done" beside "+ Add attempt"** (`_phxFinishAttempts`). Locks the block at
the heaviest TICKED set: buttons replaced by "Done · top lift X kg", unticked rows dimmed;
refuses with a toast if nothing is ticked. Extra rows now insert above `att-wrap-<i>` —
the first build inserted them inside it, so Done deleted them (caught in Chromium).

**v4.9.354 — Mon/Wed Draft sessions run on the WOD timers (Jon, 2 Nov).** The generator
returns `conditioning: [parts]`; timed parts carry a hidden PHX_LIB-shaped spec
(`tier:'DRAFT'`, ids `draft-rhie-gym|field`, `draft-1515-bike|run`, `draft-bronco`,
`draft-row2k`, `draft-accel-field|gym`, `draft-sled`, `draft-shuttle`, `draft-3cone`)
registered into `phxAllWods()` via `window._draftLibList`. `blabOpenSession` routes a
session with `conditioning` to `draftOpenConditioning` (parts list, Start timer →
`_phxStartSession`, status from today's library scores, one overall rating mirrored to
the engine, then `blabCompleteSession`). Intervals runner gained `config.countLabel`.
Fixed: week-1 gym 15/15 read ivSets/ivMins before assignment ("undefined").
Also pinned `NOTSTARTED applying a phase…` (tests/peptides.mjs) to 15 Oct 2026: it
decayed on 2 Nov when Phase 2's last start date passed — red on an unchanged build.

**v4.9.355 — retest over two weekends, Jon's lift orders (2 Nov).** Sat wk5 (28 Nov):
Retest A = squat → power clean → bench. Sat wk6 (5 Dec): field combine only. Sun wk6
(6 Dec): Retest B = deadlift → HEAVY strict press → 102.5 kg reps → pull-ups ("load
better than volume"). Week-1 Sunday uses the same B order. `liftsA()` / `liftsB()` in
the generator; pinned in tests (SPLIT). Future blocks' tests should follow the same
two-weekend shape.

**v4.9.356 — hands-free guided timer (`draftRunGuided`, Jon 2 Nov: "timers go up not
count down ... hard to work the phone clock and the machine clock").** Specs carry
`guided:{rounds, steps:[{label,secs,sub}], restSec, entry:{per:'round'|'end'}}`; every
phase counts DOWN from absolute end timestamps (lock-safe), beeps 3-2-1 and on change
(WebAudio, unlocked by the Start tap), and advances itself. Bike counts calories only:
per-bout calories typed during rest (optional), 15/15 total typed once at the end. Field
parts run on fixed windows so the phone can sit on the ground. Score saved via
`_phxSaveScore`. Bronco and 2 km row stay on the for-time stopwatch. Verified in Chromium
with `page.clock`: 8 → burpee 5 → 8 → rest 1:44 → per-round entry summed into the end
total → saved score shown on the session screen.

**v4.9.357 — Jon's guided-timer rule (2 Nov): a movement measured by reps or distance
(burpee, prowler push) is a TAP step — no clock shown, never auto-advances — followed by
a 3 s "Get set" count-in when a timed step comes next. Use this for every similar build.**
15/15 runs as ONE part: `guided.blocks` + `blockRest` (3 min easy spin counts down inside
the sequence); bike calories entered per block during the spin (`entry.per:'block'`).
Verified in Chromium: burpee held 20 s without advancing → Done → Get set 3 → sprint 8;
end of block 1 → "Easy spin 3 min" 2:58 with the block entry.

## v4.9.400 — Wed 11 Nov: Bronco showed COMPLETED, Jon had not done it (05:23)
- Jon: "I never completed today's session and says completed". The Today card's green Completed
  pill reads the calendar entry's `status === 'completed'` (`_blabTodayStatus`), so W3 D1 (Bronco,
  moved to 11 Nov by `_draftReschedule1109`) was stamped completed by SOMETHING.
- **ROOT CAUSE ???** Not reproduced: a sandbox replay (W1–W2 done, W2 D6 skipped, reschedule,
  Tue W3 D2 completed) leaves the Bronco pending. Supabase unreachable from the sandbox; asked Jon
  for a screenshot. Noted while tracing: `s.week` stays 2 because W2 D6 was skipped, never
  completed, so the week never advanced. `_phxShouldReopenSession` / `_blabUnfinishedToday`
  compare `s.week === w`, which is wrong while the programme week is date-driven. Suspect, not
  proven.
- Shipped `_draftRepairWed11` (one-off, today only): W3 D1 back to pending, its log entry removed,
  last_completed_day restored; a Tuesday-dated stamp moves to W3 D2. `draftAfterSession` level
  changes from a wrong completion are NOT reverted. Archive after 11 Nov. Test: REPAIRWED11.
- **v4.9.401 (05:40)** — Jon 05:28: *"I just tested the start timer system and logged as a whole
  session even though didn't commit it."* So the trigger is the Bronco's **Start** (lib timer,
  `draftOpenConditioning` → `_phxStartSession('draft-bronco')`), not a stale state. Exact line
  still ??? — only two paths call `blabCompleteSession`: the conditioning "Complete session" button
  and the `openTodaySession` finish callback. **Next: reproduce Start → timer → back in the browser.**
- v4.9.400's repair ran on EVERY load today, so it would have reset his REAL completion too.
  v4.9.401 runs it ONCE (`s._repairWed11Done`); a clean first load arms the flag as well.
- **v4.9.400 shipped with the harness RED** (blabCalGet count 26 → 27 from the repair, MINE not
  updated). Fixed in v4.9.401 (MINE 27). Its Pages deploy also failed (GitHub OIDC 503).
- **v4.9.402 — browser repro (Playwright, 390 px):** Start timer → Finish → Save Score → Done leaves
  W3 D1 **pending**. The ONLY tap that completed it was the conditioning screen's **Complete
  session ✓** — with 0 / 3 parts done, no confirmation. Exact tap on his phone still ??? (button
  positions did not overlap at 390 px; keyboard/scroll on iPhone may differ). Fix: Complete session
  with any part not done now opens a DOM confirm ("Still to do: …" · Keep going / Complete anyway).
  Verified in the browser only — no functional test drives this overlay's click handler yet (open).
- **v4.9.403 (12 Nov)** — Thursday Lower ME superset is now **Lying Leg Curl / BOSU Ab Chair Leg
  Raise** (was Ab Wheel Rollout). Jon: forgot the ab wheel, did leg raises; wants them here from now
  on. Records keyed by the old name ('Ab Wheel Rollout') stay as history. Test: NOABWHEEL.
- **v4.9.404 (12 Nov) — SESSION NOTES.** Jon: "All notes should be at top of every like for like
  session". Programme sessions had NO notes at all (only lib-timer score notes existed, shown only
  in library history). Now: `s.sessionNotes['<programme>:<session name>'] = [{date,text}]` in blab
  state (cloud-mirrored). Card at the top of the gym screen (`openTodaySession`, after the hero) and
  the conditioning screen: up to 3 past notes for the SAME session + today's box (saves on input,
  empty box deletes today's note). Lib timers show past `wod_scores` notes read-only under the
  header (UTC timestamps converted to local date). One-off `_draftSeedNote1112` logs today's ab
  wheel → leg raise swap on 'draft:Lower — Max Effort' — archive after 12 Nov. Tests: NOTES ×2.
- **v4.9.405 (12 Nov) — KIT REMINDER.** Today card (not when completed) shows "Bring: …" and each
  Coming Up tile shows the day's kit, read from the session's OWN content (`_phxSessionKit`): ab
  wheel → Ab wheel; weighted pull-up/chin-up/dip → Dip belt; band/bands/banded → Bands. Draft
  plan today: Tue = Dip belt, Sat/Sun speed = Bands; the Sat 21 Nov PHX Core session = Ab wheel.
  **Not covered:** general warm-ups (`WU_DYNAMIC`, chosen separately) — a band pull-apart there
  does not raise the reminder. Test: KIT.
- **v4.9.407 (12 Nov) — CONDITIONING REOPENS AFTER iOS KILLS THE APP.** Jon: reading a session /
  warming up, the screen times out and the app reverts to Today, "even mid session occasionally".
  Browser repro (hidden + pagehide → relaunch): gym session (#screen-session) DID reopen; Draft
  conditioning (#draft-cond, Mon/Wed incl. its Warm-up part) and a timer launched from it did NOT —
  the marker only ever covered #screen-session. Fixed: `_phxOpenProgrammeKey` set on open, marked
  on hide, cleared on Back/Complete. After: conditioning + timer relaunch to #draft-cond; Back
  then kill → Today. **The gym-session case Jon also describes did not reproduce** — reopen works
  in the browser; cause on his phone ??? (candidate: a preview/dry-run open, which is never marked).
  Harness: REOPENCOND.
- **v4.9.408 (12 Nov) — A RUNNING TIMER SURVIVES THE APP BEING KILLED.** TIME/chipper renderer
  (`_phxRenderTime`: Bronco, field chippers, any lib count-up) saves `phx_run_v1` {id, wall-clock
  start, day, ticked steps, cur} on start and every tick-off; boot restore reopens the session,
  then the timer with the saved start (no count-in, "Timer resumed" note). Discarded if another
  day, older than 4 h, or start in the future; cleared on Finish and Back. Browser-proven (kill at
  00:04 → relaunch shows 00:07, set still ticked). **NOT covered: AMRAP / EMOM / intervals /
  Core timers (countdowns, different state)** — still lost if the app dies mid-run. Harness FIX3
  WOD count-up needle updated for the restructure (fresh start still stamps inside the count-in).
  Tests: RUNRESUME (functional + harness).
- **v4.9.409 (12 Nov)** — Core library `core-s1` (S1 — Med Ball Power): Dead Bug 3 × 10/side →
  **Med Ball Russian Twist 3 × 12/side** (Jon chose from 4 options). Library session — changes it
  everywhere it is scheduled. Ab Wheel Rollout still in it (kit reminder shows "Ab wheel"). Test: CORES1.
- **v4.9.426 (15 Nov) — RESCHEDULE (calf).** Jon: "missed Sunday and Monday due to calf and resting - want
  to push Monday to Wednesday and Wednesday to Friday this week". `_draftReschedule1115`: Sun 15 Speed
  Lower (W3 D6) + Hammerfall WOD → skipped; Mon 16 Conditioning (W4 D1) → Wed 18; Wed 18 Sprint & Power
  (W4 D3) → Fri 20. Pending-only, dead after 20 Nov, idempotent. Archive after 20 Nov with the other
  one-offs. Test: RESCHED1115.
- **v4.9.428 (17 Nov) — PITCH SESSIONS: bodyweight only, every run ends at the phone.** Jon: "For pitch
  sessions - no sled or bags only running and up downs or body weight stuff ... the running part to be out
  and return as the phone will be at the start - so 60m should be 30m return, please make sure all sessions
  for pitch are built like this". Mon conditioning (field): bouts = sprint 20 m out, up-down, sprint 20 m
  back (+3 up-downs from week 3; was a 5 s sled/bag drive); 15/15 run = half the distance out and back
  inside 15 s, rest at the start (was "run 55–75 m, walk back in 15 s" — impossible). Wed sprint & power
  (field): accelerations = half the distance out & back; "Resisted Sprints" (sled or hill) → **Up-Down
  Starts** 10 m out & back from lying down, 90 s. Agility drills already finish at the start. Gym versions
  unchanged. NOT changed: field TESTS (40-yd dash etc. stay straight-line — they are the Combine tests) and
  the Bronco (already from the start line). Test: PITCH (checks every pitch part's text + spec, fires red
  with the sled restored); SPLIT / WETDAY updated for the new wording.
- **v4.9.429 (18 Nov)** — Jon: "For acceleration and sprints happy with walk back rather than turn unless the
  turn is part of a session". Pitch accelerations back to full distance (20 m) with a walk back to the phone;
  Up-Down Starts 15 m + walk back. Turns kept where they are the drill: repeated-effort bouts, 15/15 runs
  (no time to walk back), 5-10-5 / 3-cone. Test: PITCH sprints.
- **v4.9.430 (18 Nov) — CYCLE MODE for drills that finish back at the phone.** Jon: "can I mark when I
  complete a set then that adds to the rest time ... if do it in 10 those 5 extra go to the rest and it keeps
  the score of the set? Also works opposite if miss the time it reduces the rest? ... then I can see actual
  scores not just beating a clock". `guided.cycle:true` in `draftRunGuided`: work + the rest after it are ONE
  fixed cycle. Work phase shows a big **Done ✓**; the tap time is the rep's score; the rest runs to the end
  of the cycle (early → longer rest, late → shorter; overrun counts up in red). A rep still running when the
  whole cycle is gone is logged **missed** and the next starts. Last rep of a block gets the same full cycle.
  Finish shows best · n inside the window · every rep time; saves avg time as `avg_split` with all rep times
  in the note. On: pitch 15/15 runs, repeated-effort bouts, pitch agility. Gym versions unchanged.
  Browser-proven (10.1 s → 20 s rest; 18.4 s → 12 s rest; untapped → missed; save payload). Tests: CYCLE
  (fires red with cycle removed from the 15/15), harness CYCLE ×2.
  **Caveat:** the 15/15 used to save "reps reached the line" under the same wod_id; it now saves average
  rep time (lower = better). Older 15/15 Records entries are a different unit. Checked: `_phxSaveScore`
  compares against every past score for the wod_id with the NEW scoreType, so the first timed 15/15 will
  show a false "New PB" (avg secs < old rep counts); after that old entries never block a PB. Agility and
  RHIE were already avg_split — no mix. Live 18 Nov 04:45 (Jon asked, before his session).
- **v4.9.431 (18 Nov)** — the written notes on the three cycle drills (pitch RHIE bouts, 15/15 run, agility)
  still said "Log Split" / "Tap + then Log Round" from the old runner. Now say "tap Done at the phone; early
  adds to rest, late takes from it". Text only.
- **v4.9.432 (18 Nov) — CONE SETUP card at the top of every pitch session.** Jon: "at the beginning of each
  of those pitch sessions ... lay out what the cone setups are for all of them ... then I can have it all set
  up and not have to worry about setting up the next one". `sess.cones` (array of lines) built in
  `partsSess(..., cones)` from the same variables the drills use (20 m bout cone, ivHalf 15/15 cone,
  accDist / 15 m sprint cones, 5-10-5 or 3-cone layout, Bronco 20/40/60). Rendered as `#draft-cones` above
  Notes in `draftOpenConditioning`. Gym sessions: none. Field-test Saturday is a lift-style session, so its
  setup went at the front of the Combine Warm-up note instead. Test: CONES (every distance named in a pitch
  drill appears in that session's setup; fires red with the 15/15 cone moved). Browser-rendered W4 Mon/Wed.
- **v4.9.433 (18 Nov) — rest between drills + bullet-point drill text.** Jon: "is there a timer for between
  each drill block? ... between repeat efforts and the 15/15" and "make the drill explanation bullet points".
  (1) After a guided timed drill is SAVED, if another timed drill is still undone, `startRestTimer(180,
  'Next: <drill>')` runs (DRAFT_BETWEEN_DRILLS_SEC; skip / +30 s on the overlay). Close-without-saving does
  not start it. Only the guided path (all Mon/Wed pitch + gym drills); the Bronco (non-guided) is the only
  timed part in its session anyway. (2) `window.draftBullets(presc)`: one bullet per sentence; a lone
  "10 min: a, b, c" becomes its items. Tests: BULLETS, BETWEEN; harness ×2. Browser-proven on W4 Mon.
- **v4.9.434 (18 Nov) — note box where you complete.** Jon: "Couldn't complete full session due to calf but no
  notes section when go to complete". `window._phxNoteBoxHTML(sessName)` (same key/day as the top Notes card)
  in: the conditioning Complete card, the "Not finished yet" modal ("Why did you stop?"), and the gym
  `#phx-complete-confirm` modal. All boxes with one key stay in step. Test COMPLETENOTE; harness ×2.
- **v4.9.435 (18 Nov) — next drill's bullets on the between-drills rest screen.** Jon: "can the same bullet
  point description be used on that timer screen in the same font and size". `draftRestBrief(part)` inserts
  `#rt-drill` (title, format, bullets — `draftRestBriefHTML`, same styles as the card) under `#rt-cue`;
  `startRestTimer` removes it on every start so it never leaks onto a set rest. Test RESTBRIEF; harness ×2.
- **v4.9.436 (18 Nov) — CALF MODE, weeks 4-6.** Jon: "for next 3 weeks no running or jumping and will be
  conditioning and 'sprint' in the gyms". His picks (AskUserQuestion): Mon/Wed → gym versions; jumps out of
  lift days; prowler / sled out; burpees STAY; Bronco retest → 2 km row; Field Combine postponed.
  `s.draftCalf = {fromWeek, toWeek}` (blab state, cloud-mirrored), seeded once by `_draftCalf1118` (boot,
  18 Nov–9 Dec, `draftCalfSeeded` so clearing it is permanent). `draftGetSessionData` is now a wrapper:
  `_draftGetSessionRaw(week, day, s, calf)` + `_draftCalfSwap` (Box/Broad/Depth Jump, Bounds, Hurdle Hops →
  KB Swing — Explosive; Prowler/Sled → Assault Bike Sprint 10 s). Mon: `gymC` = bike RHIE (prowler step →
  5 med ball slams) + 15/15 bike. Wed: new "Sprint & Power — Gym (calf)": Bike Accelerations 6 s, Row Power
  Starts, MB Rotational Throw, MB Chest Pass. W6 D1 → 2 km Row Retest; W6 D5 → "Field Combine — Postponed".
  NOT changed (not asked): Power Clean (W4 D6, W5 D5/D6 — has a jump in the catch), Standing Calf Raise
  (W4/W5 D6). Moving days: already supported — calendar entry → Move to Another Day (14 days, Draft moves
  freely). Tests: CALF (every W4-6 session text; fires red with _draftCalfOn forced false), CALF seed.
  **To end calf mode early:** delete `s.draftCalf` (no UI yet — OPEN).
- **v4.9.437 (18 Nov) — cone DIAGRAM, tap to enlarge.** Jon: "diagram out the cones on the cone layout area
  than can be tapped on then expands to full screen". `sess.coneMap = {lane:[{m,label}], agility:[...]}`
  beside `sess.cones`; `draftConeSVG(map, big)` draws phone + start line + lane to scale + 5-10-5 / 3-cone;
  thumbnail in `#draft-cones`, tap → `draftOpenConesFull` (#draft-cones-full, list underneath). 3-cone text now
  says "start cone ~2 m left of the phone, clear of the sprint lane" to match the drawing. Pitch only (calf
  weeks 4-6 are gym, so first seen after the calf block). Test CONEMAP; harness ×1. Browser-rendered 5 sessions.
  Seen in the browser: the boot one-shot `_draftCalf1118` seeded calf mode on a fresh signed-in state.
- **v4.9.438 (19 Nov) — calf-week Assault Bike finisher runs in the guided runner.** Jon: "hard to manage work
  load on the phone and bike - can I time the work on the bike then the phone does the rest but also need to
  add the cals too for target - each rep plus total to beat next time". `_draftCalfSwap` gives the bike
  sprint a `guidedSpec` (id draft-calf-bike-sprint): one TAP step per sprint (the bike times the 10 s), 60 s
  phone rest, calories per round entered during the rest, total = score. Gym screen: `ex._guidedSpec` →
  `draftGuidedBlock` (START button, "To beat: N cal (k sprints: …)" via `draftToBeat`). Runner (all
  per-round guided drills): rest entry shows "Last time: N" for that round; finish asks for the LAST round's
  entry (it had no rest to enter it in) and adds it to the total. renderer:'guided' (not a PHX_LIB
  intervals session — keeps harness INTERVAL count at 3). Sets differ by week (W4 8, W5 5): totals are not
  like-for-like across weeks; the per-sprint split is. Tests BIKEFIN, TOBEAT; harness ×2. Browser-proven
  W4 D4 → save 94 → W5 D4 shows To beat + per-round Last time.
- **v4.9.439 (19 Nov) — move a finisher to another session.** Jon: "I completed today with out doing the
  assault bike can I add it to the lower power ... Is this possible as an option for finisher - add it to a
  different day or session?" `s.draftCarry = [{fromW,fromD,name,toW,toD}]`; `draftGetSessionData` →
  `_draftApplyCarry` regenerates the exercise from its SOURCE session (that week's sets + guided spec),
  appends it to the target ("Moved here from …"), and removes it from the source. Guided finisher card has
  DO IT IN ANOTHER SESSION → `draftOpenCarry` sheet (upcoming not-done lift days, 14 days, via
  `draftCarryTargets` — MINE 29) + "Put it back". Moving again keeps the original source (one record).
  One-shot `_draftCarry1119`: Thu 19 Nov's (W4 D4) bike → Speed Lower (W4 D6, Sun 22 Nov). Archive after
  22 Nov. Only guided-spec exercises get the button (the calf bike finisher today). Tests CARRY, CARRY 1119.
- **v4.9.440 (20 Nov) — machine intervals are LOG-ONLY (no phone clock).** Jon: "For all the treadmill, bike
  and row intervals on all sessions it's probably easier not to have the timer in the app just the cals/metres
  for each rep/set/block total". `g.logOnly` → `draftRunLog`: one box per round (or per block for the 15/15
  bike), "Last time N" beside each, running total, Save (score = total, note "rounds: …" so `draftToBeat`
  reads it). Typed values kept in localStorage `phx_dl_<id>` for the day (iOS kill-safe), cleared on save.
  On: gym RHIE bouts (bike cal per bout), 15/15 bike (per block), calf Bike Accelerations (cal per sprint,
  was "sprints done"), Row Power Starts (metres per start, was "starts done"), calf bike finisher. Not
  changed: 2 km row test (for time — a single entry already), PHX_LIB WOD interval sessions (Legionnaire /
  Tartarus — own renderer; ??? whether Jon meant those too). No treadmill intervals exist in Draft. Test
  LOGONLY (fires red with logOnly removed from Bike Accelerations); harness ×1.
- **v4.9.442 (20 Nov) — Programme calendar drag: edge auto-scroll.** Jon: "Can I also have the select and swipe
  the tile like before". Hold-and-drag (380 ms) still worked, but only onto a day already on screen — proved in
  the browser: dragging W4 D3 to Sat 21 Nov (tile at y 866 in an 844 viewport) placed nothing; to Thu 19 (on
  screen) it moved. A phone shows ~2 days, so "tomorrow" was often unreachable. Now holding the dragged tile
  within 90 px of the top/bottom edge scrolls the calendar (speed by depth, `_blabCalEdgeSpeed`) and re-resolves
  the day under the finger. Browser-proven: same drag now lands on Sat 21. Not proven: iOS touch (same `_move`
  path, touchmove is non-passive during a drag). Tap → Move to Another Day unchanged.
- **v4.9.447 (24 Nov) — weight sanity gate + repair of the 1200-odd kg pull-up.** Jon: "I logged a session today
  and didn't realise one of my chin ups was at 1200 odd kg I need this to not happen and you to change to 12.5kg".
  (1) GATE in `autoLogSet` (every set path): `_phxKgSuspect(kg, ref)` — over 400 kg, or > max(3× ref, ref+50)
  where ref = the other sets in the block, else the prefilled load (`_phxKgRef`). A suspect set is NOT logged;
  `_phxKgFix` asks "1250 kg? Did the decimal point go missing?" offering ÷10/÷100/÷1000 within reason
  (`_phxKgGuesses`) or "Keep". Browser-proven: 1250 typed → nothing logged → tap 12.5 → logged 12.5.
  (2) REPAIR `_phxRepairPull1124` (Jon's UID, once per device, archive after 8 Dec): every weight ≥ 500 kg
  dated 24 Nov → 12.5 in set_logs (cloud), the sessions row details.sets + total_volume_kg, local
  phoenix_session_logs / _sets, Weighted Pull-Up records, and draft.pullLoad / its change line (+2.5 kept if
  it was earned). Cloud writes route errors via _phxRecordWriteError; flag set only after both land.
  Tests KGGATE, REPAIRPULL, REPAIRPULL cloud. NOT proven: the real rows on Supabase (exact value unknown —
  "1200 odd"; the ≥500 rule covers it).
- **v4.9.448 (24 Nov) — ADJUST PLAN + push testing back.** Jon: "I'm going to have to put back the re testing as I
  am concerned about the pec/shoulder - want to do the lower speed this Saturday and push testing 2 weeks - also
  ... how can I manage this in app - important if I ever want to commercialise this". He chose: gap repeats
  Week 5; ALL remaining tests move (with the W6 taper); build it as a feature. `s.draft.extend = {after:5,
  weeks:N}`; `_draftContentWeek(calendarWeek, day)` maps calendar → programme week (weeks 5..5+N = Week 5, their
  Saturday = Week 4's Speed Upper except the last = Retest A; 6+N.. = Week 6). `draftGetSessionData`,
  `draftDayLabel` (public = calendar week; `_draftDayLabelRaw` = programme week, used inside the generator),
  the weekly adjust's isTest, and `trnProgramme().weeks` (6+N) all go through it. `draftPushTestsPlan(n)`
  (preview, changes nothing; refuses once a test is completed) / `draftPushTests(n)` (renumbers + re-dates
  everything after the last training week by n weeks, inserts n repeat weeks dated a week apart from the last
  training week's days, moves Draft add-ons after the first test). UI: Programme calendar → ADJUST PLAN sheet:
  Move a session (how-to), Push testing back 1/2/3 wks with a dated preview, Restrictions (calf mode on →
  END CALF MODE). One-shot `_draftPush1124` (Jon only, once, ≤ 28 Nov): push 2; W5 D6 Speed Lower → Sat 28
  Nov, W5 D5 (now Speed Upper) → Sun 29 (only if they sit on 28/29); `draft.combineOff = true` (his 18 Nov
  "postpone the combine" — calf mode no longer covers its new date). Retest A → Sat 12 Dec, Retest B → Sun 20
  Dec. MINE 29 → 32. Tests PUSHTEST, PUSH 1124. NOT built: Core/WOD add-ons for the inserted weeks; a pec /
  shoulder restriction mode (he said leave upper training as is, 21 Nov).
- **v4.9.449 (24 Nov) — INJURY MODES by body part, in Adjust Plan.** Jon "Yes" to building them (calf mode needed
  me to switch on; pec/shoulder had none). `s.draftInjuries = [{area, fromWeek, toWeek, set}]` (calendar weeks,
  99 = until ended); legacy `s.draftCalf` still counts as calf and is removed by the calf switch.
  `DRAFT_INJURY_AREAS`: calf, knee, ham (noRun → the old calf path: gym Mon/Wed, no jumps / prowler / sled,
  via `_draftCalfOn` which now = any noRun area on) and pec (no running change). `_DRAFT_INJURY_SWAPS` per area
  (exercise AND superset-movement names; superset name rebuilt), applied by `_draftInjurySwap` in the wrapper
  and to carried finishers. Sessions named Retest / Lift Test are NEVER changed (push testing back instead).
  `draftSetInjury(area, weeks|0|null)` from `_draftCalWeekNow()` (MINE 33). UI: Adjust Plan → Injury modes:
  1-4 wks / Until I end it / End it, with a "guide, not a diagnosis — see a physio" line. Tests INJURY ×2
  (scan of every non-test session per area; fires red with the swap call removed). Swap choices are mine,
  conservative, and not physio-reviewed — ??? whether Jon wants different substitutes.
- **v4.9.450 (24 Nov) — injury engine by MOVEMENT PATTERN + custom injuries.** Jon: "There shouldn't be a finite
  list - maybe 6-10 core things but need to be able to select specific/custom injuries too". `_DRAFT_PATTERNS`
  classifies every exercise / movement name (19 patterns + session-level `run`); `_DRAFT_ALTS` = ordered
  alternatives per pattern, each tagged with its own pattern (an alternative already placed is classified by
  its tag — a high-box squat is not a "squat" to a knee). An injury blocks patterns and may `avoid` named
  exercises (dropped; a superset keeps its other half). First alternative not blocked, else dropped. 9 core
  areas (calf, knee, ham, groin, back, pec, shoulder, elbow, ankle) = pattern sets. Custom:
  `draftAddCustomInjury({name, blocks, avoid, weeks})` → area `custom:<slug>`; picker lists upcoming lift
  exercises (`draftUpcomingExerciseNames`, MINE 34). `run`/`jump` blocked → gym conditioning (old calf path).
  Adjust Plan: 9 core rows + custom rows (Remove) + "+ CUSTOM INJURY" form (name, movement chips, exercise
  checklist, length). Tests INJURY (every core area: no blocked pattern left in any non-test session; off
  restores), INJURY custom. Conditioning drill internals (e.g. the burpee in gym bouts) are not swapped.
- **v4.9.451 (28 Nov) — CHOICE SLOT: Max Effort lower's ham + abs superset is picked on the day.** Jon: "need a bit
  more flexibility on the max reps abs bit ... 4 or 5 different supersets to pick from ... or individual exercises I
  can combine on the day but all combinations are saved so can benchmark". `DRAFT_CHOICE_SLOTS['L-ham-abs']`: 5
  preset pairs + A list (6 hamstring) + B list (9 abs). `draftChoiceSS(s, id, sets, rest)` builds the superset from
  `s.draftChoices[id]` (default = his current Lying Leg Curl / BOSU pair); `choiceSlot` → `_choiceSlot` on the
  phx exercise → "⇄ Pick exercises" on the superset card → `draftOpenChoice` sheet (pairs with each movement's
  last reps, or build A + B) → `draftChoiceSet` → session re-opened. Last pick is remembered. Benchmarking =
  each movement's own records (name-keyed), unchanged. Classifier now knows Hamstring Curl / Glute-Ham (curl_h)
  and RDL (hinge). Test CHOICE. Browser-proven pick → session re-rendered with the new pair. Branch first
  (Jon may be training Sat 28 Nov morning).
- **v4.9.452 (30 Nov)** — Upper ME finisher B: Bench Dips → Push-Ups ("Dips are annoying on finisher please just make
  press ups"); renamed "Finisher — Push-Ups / Rows / Slams" (its history starts fresh under the new name).
- **v4.9.454 (1 Dec) — bout log lays out every step.** Jon (screenshot of "Bike sprint 1..7" boxes): "the cals page
  needs all the exercises in order with the reps and completed maybe - this just doesn't work". The rows were
  labelled from steps[0] ("Bike sprint N") but were bouts. `draftRunLog` → `draftRunLogBouts` when a log-only spec
  has >1 step and per-round entry: one card per bout, steps in order (label + "8 s all out" / "1 burpee" /
  "5 slams"), bike steps take calories (`_draftStepIsMachine`), body-weight steps are ticked, bout ✓ when all
  done, bout calories + "last N", optional "Rest 85 s" button (rest timer — nothing starts on its own). Score =
  total; note "rounds: <bout totals>" (draftToBeat unchanged). Values + ticks kept in localStorage
  `phx_dlb_<id>` for the day. Test BOUTLOG; harness ×1. Browser-proven (bout 1 6 + 5.5 cal, ticks, save 17.5).
- **v4.9.455 (1 Dec) — bout sheet: auto rest + med ball weight.** Jon: "When hit done on med ball slams the 85sec
  rest time starts auto with the screen showing coming up set. Also need a weight for med ball - this always needed -
  start with what recommended from lifts". Ticking the LAST step of a bout (not the last bout) → `_draftBoutRest`:
  `startRestTimer(restSec, 'Bout N coming up')`, rest overlay raised to z 9800 above the sheet (reset on every
  startRestTimer), `draftRestBrief` lists the next bout's steps. Med ball weight field when a step is a ball/slam:
  prefilled from records 'Med ball slams_wt', else 'Ball Slams_wt' (his lift finishers); Save refuses without it;
  saved in the note (" · ball N kg") and records 'Med ball slams_wt'. Browser-proven (prefill 9, rest 1:24 with
  Bout 2 listed, save blocked empty, saved 10 kg).
- **v4.9.456 (1 Dec) — every log-only drill uses the unit sheet.** Jon: "The 15/15 set up is also needed work as weird -
  all conditioning sessions need like what was done with the repeated sprint update". `_draftLogUnits(g)` → {name,
  count, rest, restLabel, steps}: 15/15 = Block × blocks, one machine row "12 × 15 s hard / 15 s easy" (calories for
  the block), rest = blockRest (3 min); multi-step = Bout × rounds, rest = restSec; single-step (bike accelerations,
  row starts, bike finisher) = <label> × rounds, one machine row. `draftRunLog` now always → `draftRunLogBouts`.
  Rest starts by itself when a unit completes: last step ticked, or (machine last step) its number committed
  (`change`, once per unit). Rest screen = "<Unit> N coming up" + the unit's steps. Old one-box-per-row sheet unused
  (draftLogRows kept for its test). Test LOGUNITS. Browser-proven: 15/15 block 1 = 42 → 2:59 rest, Block 2 listed.
- **v4.9.457 (1 Dec) — 15/15 blocks: every round a tick, calories in the rest.** Jon: "I want each round listed to
  tick - then will fill cals at the end in the 3 min rest - which commences on the tick of last easy rep". A Block
  unit = Round 1..12 (tap, "15 s hard / 15 s easy") + "Block calories" (machine). Rest trigger is now the LAST TICK
  step of a unit (bout: slams; block: round 12), once per unit; units with no ticks still start on the machine
  number. Browser-proven: 11 ticks no rest, 12th → 2:59 "Block 2 coming up", calories after → no second rest.
- **v4.9.458 (2 Dec, 05:0x — Jon about to train, he asked for it first) — keep the screen on + session clock.**
  Jon: "there is nothing stopping the screen time out can you ensure that is built in ... please always make this
  the case - also maybe a total time timer too running throughout". (1) `_phxKeepAwakeHere` now also covers the
  conditioning overlay, the drill sheet (#dg-run), the count-in, an active rest and #screen-session; besides the
  wake-lock request it plays a 1.5 KB silent muted looping invisible mp4 (`_phxNoSleep`, the NoSleep technique —
  works where the Wake Lock API is refused/dropped in an installed iOS web app). Started on a tap (pointerdown,
  overlay open, sheet open), paused when no training surface is open. Settings → Diagnostic shows "keep-awake
  video". (2) Session clock: starts at his first Start / Mark done / set tick (`draftSessClockStart`, localStorage
  `phx_sclock_<w:d:date>`, timestamp so it survives locks / reopen), shown in the overlay header (#dc-clock) and
  the drill sheet (#dl-clock), stopped at Complete into `phx_sclock_hist[sessName]`; header shows "last mm:ss".
  Browser-proven (video playing, clocks ticking, history written, video paused on Today). NOT proven on iOS.
- **v4.9.459 (2 Dec, after the session) — calories box starts the rest; next unit locked until it is filled.** Jon:
  "easier just to go total cal over the block with a tick for first 8secs then put total cals for the 2 efforts to then
  kick in the rest" and (15/15) "when ticked last rep (12) it went to the rest timer but there should be a lock so that
  the total cals are completed ... first". Bout unit = every step a tick (bike sprints too, "8 s all out") + one
  "Bike calories — total for the N sprints" box. Any unit ending in a calories box: the last tick only focuses the
  box; committing the box starts the rest (once); unit r+1 is dimmed + untappable with "Enter <unit> r's calories
  first" until it is filled. Supersedes 457's "rest on round 12". Browser-proven for bouts and 15/15.
- **v4.9.460 (2 Dec) — 15/15 ramp.** Jon, after managing 1 of the 2 blocks of 12: "this may need to be scaled
  (2x8 week 1 / x 9 week 2 etc)". `s.draft.ramp1515 = {from: calWeek, start: 8}` → from that calendar week the
  15/15 (bike and run) is 2 blocks of start + (calWeek − from), capped at the level's count. `_draftGetSessionRaw`
  takes a 5th arg `calWeek` (all three callers pass it). `_draftRamp1202` (Jon only, once) sets from = the
  calendar week holding Mon 7 Dec = week 7. With his push-back that is the ONLY 15/15 left in this block
  (week 8 Monday is the Bronco retest), so in practice: Mon 7 Dec = 2 × 8. Sandbox-proven on his calendar shape.
  Archive `_draftRamp1202` after 7 Dec.
- **v4.9.461 (6 Dec, before his session) — "Wide-grip pressing" (`grip_w`) restriction.** Jon: "change the speed
  bench component to just narrow and regular grip today - wide grip aggravates the shoulder / pec ... can I get it
  so can make this request in app and it works??" `grip_w` is a session-level pattern (like `run`): it keeps the
  lift and relabels grip-rotation sets to the non-wide grips (Close / Medium alternating), note prefixed.
  Pickable in Adjust Plan > + Custom injury ("Wide-grip pressing"); also added to the built-in Shoulder area.
  `_draftGrip1206` (Jon only, once, ≤ 6 Dec) adds custom injury "Pec / shoulder (wide grip)" for 1 week =
  calendar week 6 only (today). Sandbox-proven on his calendar shape. Archive after 6 Dec.
- **v4.9.462 (13 Dec) — last week of the block, retests dropped, Christmas optional days, WOD rules.** Jon: "carry
  session tomorrow maybe with something small added for core ... Tuesday upper max, Wednesday another wod/core,
  Thursday lower max, Friday upper speed then fly Saturday ... set up again from the 3rd jan but have maybe 3-5
  optional lift days ... between Xmas and new year". He chose: Atlas; retests DROPPED; full gym at Christmas; all
  four conditioning rules on the WODs.
  - `s.draft.noTests`: `_draftContentWeek` maps every calendar week ≥ 5 to Week 5, Saturday → Week 4's Speed Upper.
    `s.draft.dropped = ['w:d', ...]`: `draftGetSessionData` → null, so dropped slots stay out of `_blabCalQueue`.
  - Calendar entries may carry `optional:true` + `eyebrow` (blabCalEntryView: sub "Optional — do it if you can").
    Past optional entries simply drop off Today (blabCalUpcoming filters date ≥ today).
  - `_draftWeek1214` (Jon only, once, ≤ 14 Dec): every unfinished Draft session from 14 Dec removed; W8 D2 Tue 15,
    W8 D4 Thu 17, W8 D5 Fri 18; optional W9 D2 Sat 26, W10 D4 Mon 28, W10 D5 Tue 29, W10 D6 Thu 31; customs Mon 14
    Atlas + C1 Core Mini, Wed 16 Ragnar + C1 Core Mini. Sandbox-proven on his calendar shape (start 26 Oct, pushed
    2). Archive after 31 Dec.
  - New library core `core-mini` "C1 — Core Mini (10 min)": cable crunch, reverse crunch, dead bug (no planks,
    hanging or overhead, for the pec / shoulder).
  - WOD rules: `#phx-lib-run` is a keep-awake surface; every library session has a SESSION clock (key 'lib' +
    id, stopped + filed on `_phxSaveScore`); AMRAP movements are ticks in order (last tick = +1 round, partial reps
    follow); machine interval WODs (`_phxMachineIntervalSpec`: Tartarus, Legionnaire ROW) open the drill sheet —
    one monitor box per rep, unit 'time' accepts 1:38 / 1.38 / 138, score = average, rest starts on entry, next rep
    locked. Chippers already ticked each movement in order; core / for-load already rest automatically.
    Browser-proven: Tartarus (138 → 1:38, rest 3:00 "Rep 2 coming up", rep 2 unlocked), Ragnar (2 ticks = 15
    partial; 4 ticks = 1 round), Atlas (3 steps + session clock).
- **v4.9.463 (16 Dec) — carries ticked per 25 m length.** Jon: "For atlas can you make it so I tick off each
  length - they are 25m each so for 400m it will be 16 ... for all carry blocks on all sessions".
  `_phxCarryLengths(m)` in `_phxRenderTime` (every for-time / chipper library session): carry / farmer / yoke /
  suitcase / waiter with a distance > 25 m → one step per 25 m ("N lengths × L m" keeps its N). Atlas = 16 + 8 + 4
  = 28 ticks (browser-proven). Draft has no carries; the older gym programmes' carries are per-set and untouched.
- **v4.9.464 (16 Dec) — overview before every WOD / core; sandbags 25 kg.** Jon: "when say go from main screen it
  shouldn't go straight to the 5 sec count - should have session overview - all conditioning/wods needs this step
  as a rule" and "the sandbags are 25". Today's Start (calendar view `onStart`), the calendar sheet's Start and
  a library WOD inside the Draft drill list now call `_phxOpenOverview(id)` = `_phxOpenSessionDetail` with
  back = close. Its START runs the session (count-in). Dry run from the drill list still goes direct.
  Atlas and Ragnarok sandbag carries 30 → 25 kg. Browser-proven.
- **v4.9.465 (16 Dec) — Atlas farmers walk 32 → 30 kg each hand.** Jon: "Farmers walk is 30kg each side".
  Valkyrie's farmers carry (24 kg, a lighter prescription) left as is.
- **v4.9.466 (16 Dec) — NO DEAD BUG, anywhere (standing rule).** Jon: "I asked for no dead bugs in core sessions
  but in this one today - please re write". C1 Core Mini (v4.9.462) shipped one — my miss. Core Mini = cable
  crunch, reverse crunch, decline sit-up. Also removed from: injury alternatives (groin, hang → cable crunch),
  the L-ham-abs choice list, the core warm-up (→ bird dog), swaps, the movement-pattern pool, three older
  programme templates, and the AI coach prompts (now say "never prescribe dead bug"). Harness NODEADBUG fails on
  any uncommented line naming it except a "never prescribe" line — proven red by reinserting it.
- **v4.9.467 (17 Dec, in the gym) — reverse lunge pairs with the bench reverse hyper, Weeks 3+.** Jon: "I don't
  have a glute hamstring type machine to superset the reverse lunges today". The Nordic needs an anchor he does
  not have; the reverse hyper (same bench) is the Weeks 1–2 partner. Told him in chat first, then shipped.
- **v4.9.468 (17 Dec, in the gym) — Weeks 3+ partner = Single-Leg Hip Thrust.** Jon: "None of the benches are high
  enough and no plyo boxes" (reverse hyper needs height). Shoulders on any bench. Told him in chat: leg curl
  machine / Swiss ball curl / towel slide curl are fine swaps — note the name. Weeks 1–2 keep the reverse hyper.
- **v4.9.469 (21 Dec, Jon in London) — Hybrid total body A / B / C (Draft days 7–9).** Jon: "tomorrow morning,
  Thursday morning and maybe Sunday will be the sessions this week - I kind of want hybrid total body sessions
  for these days with combo of high load and volume work". `_draftGetSessionRaw` days 7–9 (content week ≥ 5
  only): A Squat + Bench, B Deadlift + Press (landmine), C Power Clean + Bench — each a heavy ramp to 82.5 %, a
  second lift, a heavy superset, a VOLUME superset, an afap finisher. Bench close / medium grip only; no
  overhead barbell press. `_draftHybrid1222` (Jon only, once, ≤ 27 Dec): W9 D7 Tue 22, D8 Thu 24, D9 Sun 27
  (eyebrow "CHRISTMAS · HYBRID"); removes the optional Sat 26; keeps optional 28 / 29 / 31. Days 7–9 never
  advance `s.week` (last day is 6). Sandbox-proven on his calendar shape. Archive after 27 Dec.
- **v4.9.470 (21 Dec) — Hybrid B: strict overhead press 4 × 6 @ 70 % replaces the landmine press.** Jon: "Happy
  for overhead press too. Not sure if have ability to do landmine press".
- **v4.9.471 (21 Dec) — Hybrid sessions prescribe loads; chin-ups from where he is.** Jon: "You need to reference
  where I'm at for chin ups as 6 reps weighted may be too much and you should be prescribing loads here too".
  Chin-ups: last weighted chin-up load → else `D.pullLoad` (2–3 rep load) − 7.5 kg × 5 → else strict test
  (max − 3, 3–6) at bodyweight. Pull-ups (B): strict max − 3 at bodyweight. Every other loaded movement: his last
  logged top weight (`<name>_setlog`, "(last time)") → else an estimate from his maxes (DB = each hand: RDL 20 %
  DL, lunge / Bulgarian 15 % squat, chest-supported row / neutral DB bench 25 % bench, 1-arm row 30 % bench, front
  squat 60 %, hip thrust 80 % squat, barbell RDL 50 % DL). Finisher loads named: KB 24, goblet 24, farmers 30.
- **v4.9.472 (24 Dec, in the gym) — Hybrid B volume pair: DB walking lunge replaces barbell hip thrust.** Jon:
  "Change bar bell hip thrust today for walking lunges". Told him in chat first.
- **v4.9.473 (27 Dec, in the gym) — Hybrid C: Pendlay row (55 % bench est.) replaces the cable face pull.** Jon:
  "Can you change cable row for bar pendley row please" — the only cable pull in C was the face pull. Told him in
  chat first.
- **v4.9.474 (28 Dec) — new hybrids D / E / F (Draft days 10–12).** Jon: "plan for tomorrow - prob get another 3
  sessions in this week"; chose "New hybrid sessions" on "Tue 29, Thu 31, Sat 2". D Bench (doubles @ 85 %) + pause
  squat; E Deadlift (doubles @ 85 %) + push press; F hang power clean + back squat 3 × 3 @ 82.5 % then 2 × 8 @ 65 %.
  Each: heavy superset, VOLUME superset, afap finisher, a load on every movement (same `ld` / chin rules as A–C).
  Kept out: wide grip, hip thrust, landmine, cable, box / high bench, dead bug (test HYBRID2 checks).
  `_draftHybrid1229` (Jon only, once, ≤ 2 Jan): removes pending optional days from 28 Dec; W10 D10 Tue 29, D11
  Thu 31, D12 Sat 2 Jan (eyebrow "NEW YEAR · HYBRID"). Archive after 2 Jan. Block 2 setup (3 Jan) still open in
  OPEN_ITEMS.
- **v4.9.475 (29 Dec, mid-session) — Hybrid D bench note did not match its sets.** Jon: "today's bench loads don't
  match in the session to the description". Note said "3 heavy doubles at 85 %"; sets held 2 (82.5 % × 2 was the
  third double). My miss in v4.9.474. Bench now 70×5, 77.5×3, 82.5×2, 85×2 ×3; deadlift (E) note rewritten to name
  its sets (it did hold 3). Notes now spell out every set; test HYBRIDNOTE counts the 85 % doubles against the note.
  Told him in chat: follow the session weights, add a 3rd double at 85 % if it moved well.

## PHOENIX 2027 — the year plan (v4.9.476, 31 Dec 2026)
Jon: "lets build this into the app day by day full year - remove anything that is residual from other plans/sessions
then do this fully i want the first proper week to start monday 11th jan ... holding pattern ... from 4th - 10th".
He chose: NO test week (week 2's top sets calibrate), the holding week BUILT, old plans' code REMOVED (now).
Spec: Claude Doc "Jon — 2027 Training Year (Strength + Shred)" (claude.ai/artifact/E7QyabmyacUixEQ21AKvfs).
- Runs under programme id 'draft' (state keys, records, engine kept). `_TRN_DRAFT_DESC` = Phoenix 2027, 7 days, 52 weeks.
- Week 1 = Mon 4 Jan 2027 (holding: primary lift + a library WOD; Mon/Wed optional). Weeks 2–52 = the doc.
  Day 1..7 = Mon..Sun (`_DRAFT_DAY_OFFSET` now 0..6). `yearSchedule()` = 355 entries, Fridays + holding Mon/Wed +
  Christmas optional. Tests B/C/D: wk 26/39/50 Sat+Sun (lifts), Wed (gym power tests). No pitch work until < 100 kg.
- `_yearSession(w, d, s)` builds every session. `_yearPhase(w)` → phase / block / week-in-block / global block (gb).
  Main lifts per phase as the doc; accessories rotate by block (gb % 3); Monday library A/B/C by week in block;
  Saturday finisher `_YEAR_FINISH[gb % 5]`; Wednesday core `_YEAR_CORE[gb % 6]`; stretch-goal extras on Sun/Sat.
- Library sessions inside lift days: `ex.guidedSpec` = the PHX_LIB object → `draftGuidedBlock` → `_yearLibBlock`
  (Start opens the overview; to-beat = last score). New PHX_LIB entry `wod-valkyrie-bike`.
- Engine: `_DRAFT_LIFT_MAP` adds Bench Press / Back Squat / Deadlift / Power Clean (ratio 1). Weeks 2 and 13 are
  CALIBRATION: the top set sets the max either way. `isTest` = the session carries a 1RM test.
- `_year2027Start` (Jon only, once): finished old calendar entries → `cal.archive` (normaliser keeps it), unfinished
  old customs dropped, the year written, maxes / records / pull load kept. The old one-off seed chain no longer runs.
- Tests: 71 old-plan tests removed (their subject is gone); YEAR CAL / BUILD / RULES / LOADS / CALIB / LABELS /
  HOLDING / CONDITIONING / LIBRARY / SWITCH added. Browser-proven: holding Tue (bench + Hammerfall card → overview),
  week-2 Monday (Tartarus on the conditioning screen with its monitor-time instructions).
- NEXT (same request): remove the old plans' code — see OPEN_ITEMS "Old-plan code removal".
- **v4.9.477 (31 Dec) — old-plan removal, part 1: the 2026 Draft leftovers → blab_archive.js.** 15 one-off seeds /
  repairs (`_draftRepairSat7` … `_draftHybrid1229`, `_phxRepair1010`, `_phxRepairPull1124`, with their tick
  runners), calf mode (`_draftCalfOn`, `_draftCalfSwap`), push-testing-back (`draftPushTestsPlan`, `draftPushTests`
  and its Adjust Plan section). Carry now regenerates from `_yearSession`. 6 tests for archived code removed.
  `MINE` blabCalGet count 39 → 28. Legacy `s.draftCalf` is still read by injury modes (old saved data only).

### v4.9.478 — BLAB removed (1 Jan 2027)
- `blabGetSessionData` now returns the 2027 session or `null`; BLAB's 12-week content, BLAB parking in
  `draftStart`, `blabOpenSetup`, `draftReturnToBlab`, `_phxDevBlabSetup`, the setup screen's "back to BLAB"
  button and `_TRN_BLAB_DESC` are in blab_archive.js. `trnProgramme()` always answers Phoenix 2027.
- **Bug fixed on the way:** the holding-week Monday (Mon 4 Jan) passed the 15/15 spec in raw as a part, so the
  card had no title and no prescription. It now has a warm-up, the 15/15 card and the pull-up part like every other
  Monday. YEAR BUILD now asserts every exercise is named and every conditioning part has a title and kind (proved:
  red on the old code, green on the fix).
- Tests: 36 BLAB-content tests archived (tests/archive/blab_tests.mjs, not run); calendar fixture `schedule()` and
  the SETS / SSHIST superset-history tests now run on the 2027 plan (Pendlay Row / Band Pull-Apart, week 2 Tue).
  Harness: the 48-combo sweep and 30 BLAB content pins removed; MINE 28 → 27.

### v4.9.479 — Friday is rest; deloads are 3 days (Jon, 1 Jan 2027)
- `_yearDays`: normal weeks Mon–Thu + Sat + Sun (no Friday, test weeks included); deload weeks (wib 4 — weeks
  5, 9, 13, 17, 21, 25, 30, 34, 38, 43, 47) are Tue, Thu, Sun only. Year = 273 sessions (was 355).
- `_yearReconcileDays()` runs on every load after `_year2027Start`: drops PENDING year entries the day list no
  longer has (Jon's phone calendar was written from the old list). Completed entries and customs untouched.
  Proved: red with the pending filter removed, green restored.
- Friday recovery builder archived. **Next (asked, awaiting "do it"):** Monday → recovery (Zone 2 + mobility +
  light pull-ups), benchmark conditioning library → Wednesday + short core, Wed jumps/throws → Sunday warm-up.

### v4.9.480 — Monday recovery, Wednesday conditioning (Jon, 1 Jan 2027)
- Mon = Recovery (Zone 2 30 min + mobility 10 min + grease-the-groove pull-ups). Holding-week Monday unchanged.
- Wed = the benchmark conditioning library (A/B/C by week in block, unchanged rotation) + the block's core session
  as a second part (button reads "Open session"; opens the core overview — browser-checked). Singles/taper Wed = Zone 2.
- Sun opens with Box Jump (odd weeks) / Broad Jump (even) 4 sets + Med Ball Scoop Toss 3x3 (not deload/singles/taper).
  Hang clean, KB swing, slams, 6 s bike sprints from the old Wednesday are archived.
- Labels: 1 Recovery, 3 Conditioning (nutrition test strings updated again — Training, strings only).

### v4.9.481 — Mon 11 Jan is a WOD (Jon, 1 Jan 2027)
- Week 2 Monday only: warm-up + Viking (5 rounds AFAP: DB snatch, wall ball, air squat) + 10 min cool-down;
  label "WOD — First Day Back". Every other Monday stays recovery. Friday 15 Jan stays rest.

### v4.9.482 — Plan changes store (Jon, 1 Jan 2027: "get everything i do here ... in app")
- `s.draft.mods` (in blab_state, so mirrored to profiles.blab_state): `{id, at, w, d, scope:'once'|'on', op, target, to}`.
  Closed op list `YEAR_MOD_OPS` = swap / edit / remove / add / wod. Applied LAST in `draftGetSessionData`
  (`_yearApplyMods`), after injuries and carry, so his own change wins. `yearAddMod` validates; `yearUndoMod(id)`.
- `to.kg:'auto'` → `_yearPrescribe(name, reps, s, hint)`: best Epley e1RM from `<name>_setlog` + `_prev` → load at
  the rep target; else `<name>_wt`; else `hint {lift, f}` (f = fraction of that max for 8 reps). A standing swap
  therefore progresses as he logs. Main-lift variation swaps keep the set scheme, each set × `to.factor`.
- A `wod` change relabels the calendar day (`_yearDayLabel`). No UI yet — v4.9.483 adds the swap sheet.
- Tests: 6 MODS tests (5 proved red with `_yearApplyMods` disabled; the closed-list test guards `yearAddMod`).

### v4.9.483 — Alternatives lists + Change session screen (Jon, 1 Jan 2027)
- `YEAR_SWAPS`: 19 groups matched by name (bench, squat, deadlift, clean, OHP, rows, vertical pull, horizontal
  press, hip, lunge, hinge, hamstring, adductor, curl, triceps, delts, core, carry, jump). Each option: `factor`
  (main-lift variation), `kg` (fixed kit: 30 kg farmers, 25 kg sandbag, 24 kg KB) or `hint {lift, f}`. No rings,
  dead bugs or wide grip (test-guarded). Every lift-day exercise of the year has a group (test-guarded).
- `yearAlternatives(name, w, d)` → options with the line he sees ("4 × 8 @ 37.5 kg each · from your bench max" /
  "· from your last sessions") and the ready `to` for `yearAddMod`. Main-lift variations use his history for the
  variation when there is any (factor = history ÷ planned top).
- `yearOpenChanges(w, d)`: overlay — Swap (sheet → alternatives → "Just this session" / "From now on"), Remove,
  "Make this session a WOD" (library WODs, once), Your changes with Undo. Entry: "Change session" under Start on the
  Today card. Browser-checked: swap stored, CHANGED tag on the swapped movement only, session renders the new row
  with its load ("A: 8 @ 40 kg each").
- Noticed, not fixed: the session header still reads "DRAFT WEEK 2 DAY 2"; the plan menu still says "switch back to
  BLAB" (logged 1 Jan). Both cosmetic.

### v4.9.484 — Ask Phoenix (Jon, 1 Jan 2027)
- Top of the Change session screen: a text box → `_yearAskPrompt` (session, next 14 sessions by date, every
  exercise's alternatives WITH the prescribed loads, his maxes, last logged sets, library WOD ids, the rules, the
  change schema) → phoenix-coach worker (`PHX_AI_MODEL`) → JSON `{reply, changes, request}`.
- `_yearAskToMods` is the gate: known op only; target must exist in that session; a `date` must be a calendar session;
  `alt` must be on that exercise's list (and takes the list's load); custom loads 0–400 kg, sets 1–10, reps ≤ 100;
  banned names (rings, dead bug, wide grip) refused; WOD must be in `PHX_LIB.WOD`. Max 8 changes. Preview shows
  what is kept and what was left out and why; nothing is stored until he taps Apply.
- Non-plan asks → `s.draft.requests` (synced) — "N requests saved for your next build session · Copy them".
- The swap sheet ends with "Something else…" → pre-fills the Ask box.
- Bug caught on the way: `PHX_LIB` is grouped (`PHX_LIB.WOD`), not an array — the WOD picker would have thrown.
  One helper `_yearWodChoices()` now, test-guarded.
- Verified in the browser with the worker STUBBED (this sandbox cannot reach workers.dev): prompt sent with the
  right model and session, preview, Apply, change stored with src 'ask'. **The live Claude round-trip is unproven
  until Jon asks something on his phone.**
