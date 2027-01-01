# OPEN ITEMS — the single working list

**ARCHIVED 2026-11-22.** 31 resolved threads moved to `OPEN_ITEMS_ARCHIVE.md`, 925 -> 765
lines. **That did NOT reach the budget, and the reason matters:** the resolved items were
never the bulk. 68 OPEN items at ~11 lines each ARE this file. Archiving more cannot fix
that — only closing work or writing items shorter will. Flagged to Jon; not compressed
unilaterally, because these are four domains' records and the detail is often the finding.

**SIZE BUDGET: 300 lines.** `board_check.mjs` warns past it. When you cross it, ARCHIVE
resolved threads out — do not leave them in place. A list nobody finishes reading is a
list that lies about being read.

**ONE LIST.** A thread recorded here *and* in a chat's context goes stale in the chat, and
nothing announces it. If it is open, it is here. If it is not here, it is not tracked.

**Never invent an owner, a date or a figure.** Unknowns are written `???`. A marked gap is
more useful than a confident guess.

Format: `- [ ] OWNER — the thread. What would close it.`
Closing an item: delete the line, or move it under ARCHIVE with the version that closed it.

---

## 5 BRAINS — PM VERIFICATION OF .444 AND .445 (23 Nov)

Both push-notices were checked claim by claim, not accepted. Everything stated held: gates
re-run here match exactly, `_phxOnProfileFetched` is untouched, `VIS_EXPECTED` 6 matches 6
real listeners, 24 tests in `tests/fivebrains.mjs` (16 + 8), and `brains_entry` is never
queried — its guard is comment-aware, with the load-bearing assertion on `from('brains_entry`
rather than a naive string ban.

**The boundary I most wanted to check is intact: `accountability_day` contains no 5 Brains
columns**, so the external work app still cannot see sleep, stress, energy or mood. Verified
against the shipped SQL, 0 mentions.

- [ ] **??? — LOW: two paths read `brains_wellbeing_day` and only one is defended by
      construction.** The coach-context path (`:40260`) names its columns and then rebuilds
      each row field by field in `fbCoachReadinessModel`, so a text column added to that
      view later still cannot reach the worker. **The readiness-chip path (`:40145`) uses
      `select('*')`** and parks the whole row in `_fbWellbeing.row`. Today that is harmless:
      the only reader is `fbReadinessModel` at `:40179`, which takes four named numbers, and
      it is Jon's own data on his own device. **The hazard is latent, not live** — if anyone
      later passes `_fbWellbeing.row` to anything outbound, the field-by-field defence is
      absent on that path and nothing would say so. Closes by naming the columns at `:40145`
      too, which costs one line and removes the asymmetry.
- [ ] **NOTED, not a defect: the readiness scores now have a second home.**
      `_mcSaveMessage` writes the whole coach context to `coach_conversations.context_snapshot`,
      so sleep/energy/mood/stress are stored there as well as in 5 Brains. Owner-RLS, and the
      author flagged it deliberately rather than letting it be discovered. Recorded because
      **a second copy of health-adjacent data is a thing Jon should know exists**, not because
      it is wrong. No action unless he wants it stripped from the snapshot.

## 5 BRAINS LINK — v4.9.444 (22 Nov 2026, standalone Claude Code session at Jon's request)

5 Brains is Jon's separate check-in / journal PWA (repo `jontrick/five-brains`, live at
jontrick.github.io/five-brains). Its SQL (`brains_day`, `brains_entry`, `daily_water`, view
`brains_wellbeing_day`) was applied to production 22 Nov via `supabase db query --linked`;
RLS on all three tables confirmed by querying `pg_class.relrowsecurity` afterwards.
Shipped: water out (`fbPushWater` from `nutAddWater` / `nutUndoLastWater` /
`nutSetWaterTarget`), water in + weigh-in pull + readiness chip (`fbSyncOnOpen`, from
`renderTodayScreen` and a 6th visibilitychange listener). Tests: `tests/fivebrains.mjs`.

- [ ] JON — confirm on the phone: log water in 5 Brains, open Phoenix, the Water tile moves;
      weigh in on 5 Brains, Phoenix's morning card does not ask again. Proven only in the
      functional sandbox so far, not end to end.
- [ ] NUTRITION — three one-line `fbPushWater` calls were added inside your water functions.
      Review; they are guarded with `typeof` and write nothing when signed out.
- [ ] **v4.9.446 meal ticks → 5 Brains** (23 Nov, standalone chat at Jon's request). `nut2SetFeed`
      stamps `fd.eaten_at` on false→true only and calls `fbPushFeed` → upsert `feed_events`
      (feed_id, name, planned_time, eaten, eaten_at, kcal/protein_g or null). Never sends
      location/note (5 Brains owns them). Drinks feeds skipped. Tests: `tests/fivebrains.mjs` FEED OUT ×8.
- [ ] JON — apply `five-brains/supabase/2026-11-23_feed_events.sql` in the SQL Editor. Until then
      every tick records `fbFeed` 42P01 in Settings → Diagnostic (harmless, tick still saves locally).
- [ ] JON — confirm on the phone: tick Breakfast in Phoenix, open 5 Brains, it appears with the tick
      time and asks where. Proven only in the functional sandbox, not end to end.
- [ ] ??? — v1 `ns.daily[dk].eaten[slot]` ticks are NOT pushed (v2 only). Only matters if v2 is off.
- [ ] NUTRITION — `nut2SetFeed` gained 5 lines (eaten_at stamp + guarded `fbPushFeed`). Review.
- [x] **v4.9.445** coach chat (`sendCoachMessage` + `_mcGenerateOpeningMessage`) now gets
      `five_brains_readiness`: 7 local days, scores only, explicit column list, rebuilt
      field-by-field so a future text column on the view cannot reach the coach. Capped at
      2.5s; null = key omitted. NOTE: the context is also stored in
      `coach_conversations.context_snapshot` via `_mcSaveMessage`, so these scores now live
      there too (owner-RLS table). That is a second exit, recorded here on purpose.

---

## PEPTIDES — 2027 restart + training-style app (Jon, 1 Jan 2027; built from the TRAINING chat, domain flagged)
- [x] v4.9.485 Phase 4 restart from Mon 4 Jan = his Phase 3 doses re-dated; one-shot apply on his account.
- [x] v4.9.486–488: peptide changes + exact undo, Change / Ask screen (Today tile + portal), CALENDAR on the tab bar
      with done / skipped / missed. Printable protocol PDF delivered in chat (not in the repo).
- [ ] Live Ask round-trip unproven on both Ask boxes (sandbox cannot reach the worker) — JON to try one on the phone.
- [ ] Cosmetic, Training: the training calendar header still reads "BLAB CALENDAR"; session header "DRAFT WEEK n DAY n".
- [ ] JON — Retatrutide restart dose after ~4 weeks off: his decision with whoever advises him; app holds the last
      recorded dose (10 mg) behind "Start today". NOT prescribed by any chat.

## PEPTIDES AUDIT — 31 Oct 2026 (Training chat, at Jon's request; peptides owner please read)

Jon: "buggy and annoying ... can't see a previous day ... app says 2ml but I add one and
note it's one, the daily dosage still seems to think 2 ... haven't trusted the make ups."
Reproduced against the real functions (bpc157, plan 10 mg / 2 mL, dose 0.5 mg):

- [ ] **Size.** Peptide block ~376 KB, 150 top-level functions, 6 tabs. Jon finds it hard
      to use and is open to starting again. Redesign options put to him 31 Oct — ???.

## ROAD TO DRAFT DAY — v4.9.341 (Training, 27 Oct 2026)

Jon's new programme, Block 1 of 9: baseline test Sat 31 Oct + Sun 1 Nov, five weeks from
Mon 2 Nov, retest Sat 5 + Sun 6 Dec. Runs THROUGH the BLAB pipeline (`programme:'draft'`
inside blab_state); `trnProgramme(s)` is the one place that answers days/weeks/labels.
Opt-in: Settings → Developer Shortcuts → "Road to Draft Day — Setup", or Adjust Programme.
BLAB is parked in `blab_paused`, not deleted. Design + API: HANDOFF_TRAINING.md, section
"Road to Draft Day".

- [ ] JON — run Setup on the phone before Saturday and confirm the Today card shows
      "Combine Test" on Sat 31 Oct. No Training fix has ever been confirmed on device.
- [ ] NUTRITION — `nutTrainingForDay` adds carbs on `dayNum === 2 || 4` (BLAB's lower
      days). Under Draft, day 2 is UPPER (Tue) and the lower days are 4 (Thu) and 6 (Sun).
      `blabDayLabel(d)` returns the Draft names while Draft is active. Your call how to key it.
- [ ] TRAINING — Blocks 2-9 are outlines only (plan artifact). Write each after the test
      before it. Phoenix → desktop-folder export for Jon's work tracker: not started.
- [ ] TRAINING — Draft test/result blocks are standard_sets, so they show a kg/reps row
      above the "Log result" box. Works; reads oddly. A result-only block would be cleaner.

## OPEN — SUPABASE / EXTERNAL INTEGRATION

- [ ] **??? — LOW: the INSERT policies' `WITH CHECK` clauses were never inspected.** I
      queried `qual` only, so I know the USING side is right and have **not** verified that
      an INSERT is constrained to the caller's own `user_id`. If any INSERT policy has no
      check, a signed-in client could write rows attributed to another user. **Does not
      affect the external integration** — it reads one view and writes nothing — and only
      Phoenix writes to these tables today. One query closes it:
      `select tablename, policyname, with_check from pg_policies where schemaname='public';`
      Recorded rather than chased because a count of policies is not a check of policies,
      and I would rather name what I did not look at than imply I had.

## OPEN — TRAINING DATA HYGIENE + SCHEMA FINDINGS (from the 10 Nov schema dump)

- [ ] **TRAINING — 139 SESSIONS ARE STRANDED `in_progress`, NONE EVER COMPLETED.**
      Found 2026-11-10 in a schema-side count: `in_progress` 139 rows, **0 with
      `completed_at`**, spanning 2026-05-08 to 2026-11-06. Against 72 genuinely completed.
      The ten most recent show the shape: on 2026-11-07 alone there are **two completed
      "Speed Upper" rows plus four in_progress "Speed Upper" and four in_progress "Field
      Tests"** — so a session is being STARTED repeatedly (each open writes a row) and only
      sometimes completed. `supabaseStartSession` inserts on open; nothing reaps a row that
      is never finished. Harmless to the external view (it filters on
      `status='completed'`), but it is two thirds of the table, it will skew any
      "sessions started" metric, and the duplicate-start behaviour may be the same
      re-entry problem behind Jon's "flicked back to Today mid-session" report.
      Closes when starts are idempotent per session identity, or stale rows are reaped.
- [ ] **TRAINING — `duration_seconds` is NULL on every completed session** (live data,
      2026-11-10). The completion path accepts it but callers mostly do not pass it, so
      nothing can report time trained. Low severity, but the column reads as broken.
- [ ] **TRAINING — `weight_logs` DOES NOT EXIST, and the weekly check-in reads it.**
      Found 2026-11-10 by a schema dump. `index.html:36219` and `:36228` select
      `logged_at,weight_kg` from `weight_logs`; the table is absent, so `res.data` is null,
      `logs` is `[]`, and `#wci-weight-analysis` sets `display:none` and hides itself.
      **The weight-analysis panel in the weekly check-in has therefore never once rendered.**
      A READ failure — an empty screen, not data loss — which is why nothing surfaced it.
      Closes when Training either creates the table, repoints the read at
      `daily_weigh_ins` (which has `date` + `weight_kg` and is populated), or removes the
      panel. **`daily_weigh_ins` is the obvious target and needs no new table.**

- [ ] **JON — run `supabase/sql/2026-11-10_accountability_day.sql`.** Creates
      `accountability_day`: ONE view, one row per local day, and the entire read surface for
      the external work-accountability app. Requires the 2026-11-09 file first (already
      run). Closes when `select * from accountability_day where date = current_date` returns
      a row. **Nothing in Phoenix depends on it** — it is read-only and outbound, so a
      failure here cannot affect the app.
- [ ] **NUTRITION REBUILD — SPEC + RULINGS (Jon, 2026-11-10, taken by the Training chat).**
      Spec: (1) library of raw + cooked ingredients and generic compound foods (hummus, dips);
      (2) recipe builder from the library or label-added items, two kinds — SERVES (e.g. pancakes
      makes 8) and BATCH-BY-WEIGHT (e.g. sauce 400 g, portion in grams per meal); (3) meal builder
      from ingredients + recipes, macros from per-100 g data × grams; (4) macro counter vs targets,
      flag over / under; (5) copy meal → day, day → days/weeks; days built to N feeds with times;
      (6) shopping list in RAW quantities for selected days. Claude guidance is a later nice-to-have.
      Rulings: library source = **FSANZ AFCD Release 3** (Jon attaches the Excel — the sandbox
      cannot reach foodstandards.gov.au); weighing = **depends**: raw inside batch recipes
      (casserole), cooked for individually cooked items (chicken breast) — so each item needs raw
      AND cooked forms with a yield to convert back to raw for shopping; clear-out = **wipe custom
      foods / recipes / templates / food logs, KEEP `daily[].weight_kg` and `targets`** (mirror +
      Training read them); default day = **5 feeds** (07:00 breakfast, 12:00 lunch, 15:30 snack,
      18:30 dinner, 20:00 greens shake) + morning drinks. Build order: library → recipes → meals /
      days + counter → copy → shopping list → guidance. Owner: Training chat until handed back.
- [ ] **NUTRITION REBUILD — STAGE 1 SHIPPED v4.9.393 (library).** `NUTRITION v2 — BEGIN/END` in
      index.html; data `nut_afcd.js` (AFCD R3, 1,588 foods, 376 raw↔cooked yields — yield from the
      AFCD recipe file, else from the conserved macro: protein for meat/fish, carb for grains).
      State `ns.v2` inside `phx_nut_v1_{uid}`; first open runs the clear-out (keeps weight_kg,
      feeling, targets). `navTo('nutrition')` → `screen-nut2`; the legacy screen + its 647 tests
      stay (tests/nutrition.mjs sets `_nut2Enabled=false`) — **archive both once stage 3 replaces the
      day view.** New tests: `tests/nut2.mjs`. Stage 2 recipes shipped v4.9.394 (below). **The mirror's `_nutDayTotals`
      must learn `ns.v2.days` in stage 3** or the external app keeps reading "no data".
- [ ] **NUTRITION REBUILD — STAGE 2 SHIPPED v4.9.394 (recipes).** Two kinds: `serves` (makes N,
      per-serve = total/N) and `batch` (per-100 g from the finished weight he weighs, else the sum of
      ingredients, flagged unweighed). Recipes nest (depth ≤ 4, cycles bounded); a deleted ingredient
      is COUNTED as missing, never silently zeroed. Gram boxes start empty + focused (a prefilled
      100 produced 100800 g in the browser run). State `ns.v2.recipes`. **Still localStorage-only —
      cloud backup of `ns.v2` is an open decision for Jon (may need a schema change).** Next: stage 3
      day planner + macro counter.
- [ ] **v4.9.395 — Today's two legacy nutrition cards replaced** (Jon, screenshot 2026-11-10: "all
      still here and wrong"). `nutRenderTile` drew old targets (2703); `nutRenderMealsTile` drew the
      old GENERATED programme plan (oats/whey…, "Week 9", 2050) from `nutProgTargetsOn` — the
      stage-1 clear-out wiped `ns.daily` but that plan is generated, not stored, so it survived. Both
      now defer to `_nut2TodayTile` when v2 is on. Target RULED (Jon 2026-11-10: "assess current
      weight but should have been the one closer to 2000") → v4.9.396 `nut2Targets()` from the latest
      `ns.daily[].weight_kg`: 18.5 kcal / 1.8 g P / 0.65 g F per kg, carbs remainder (112 kg → 2070).
      Stage 3's counter must use `nut2Targets`, not `ns.targets` (2703) or the programme table (2050). Test: nut2 TODAY (fired red
      with the guard removed).
- [ ] **NUTRITION REBUILD — STAGE 3 SHIPPED v4.9.397 (day planner + counter).** Plan tab is the
      default. `ns.v2.days[date].feeds[]` (default: 06:00 Morning drinks, 07:00 Breakfast, 12:00 Lunch,
      15:30 Snack, 18:30 Dinner, 20:00 Greens shake); an untouched day is NOT stored. Items are grams,
      or serves for a 'serves' recipe. Counter: planned vs `nut2Targets`, flags kcal ±5% / macros ±10%,
      eaten (ticked feeds) and without-morning-drinks lines. Today card = eaten / target + planned + next
      feed. **Mirror: `_nutDailyRow` now returns the v2 EATEN day vs the weight target (PM's area —
      flagged here); null while AFCD is unloaded and the day holds library foods.** Search fix: words
      must start a word, and typed cooked/raw match the food's state ("cooked" had found uncooked rice).
      Legacy screen + tests/nutrition.mjs now archivable (stage 3 replaced the day view) — not yet done.
      Stage 4 shipped v4.9.398 (below).
- [ ] **NUTRITION REBUILD — STAGE 4 SHIPPED v4.9.398 (copy).** Per-feed Copy → tick days (next 14);
      replaces the same-named feed (else same time, else adds it), arrives un-ticked. COPY DAY replaces
      whole days. COPY WEEK copies the Mon–Sun week's PLANNED days onto the next 1–4 weeks (an
      unplanned source day leaves the target alone). No app toast helper exists → inline confirmation
      in the plan tab. Stage 5 shipped v4.9.399 (below).
- [ ] **NUTRITION REBUILD — STAGE 5 SHIPPED v4.9.399 (shopping list).** Shop tab: tick days (next 14,
      default next 7). Recipes expand to ingredients (nested ones too), cooked foods convert to RAW by
      the AFCD yield, same foods add up. **Whole batches ON by default** (eats 1.25 of a curry → buys 2
      batches); untick for exact. Selection, ticks and the toggle persist in `ns.v2.shop`; changing the
      days or the toggle clears ticks. Weights are edible weight, no waste factor (stated on screen).
      `_nut2ComingCard` archived. Next: stage 6 Claude guidance (Jon: later; working system first).
- [ ] **JON — deploy `supabase/functions/woolies-product` (Woolworths links, v4.9.418).** Supabase dashboard
      → Edge Functions → Deploy a new function → Via editor → name `woolies-product` → paste
      `supabase/functions/woolies-product/index.ts` → Deploy. Until then the app says "needs the one-time
      server set-up". **UNVERIFIED: Woolworths' endpoint `/apis/ui/product/detail/<stockcode>` and whether
      its bot protection admits a server request** — first real link after deploy is the test. App reads
      the reply defensively (any Name/Value or key path containing "100 g"; serve rows never used), falls
      back to the product's barcode → Open Food Facts, else a plain message. Only digits reach the
      function; it only calls www.woolworths.com.au. Tests: nut2 WOOLIES ×2; browser: 404 / ok / 403.
- [ ] **JON — deploy `supabase/functions/recipe-import` (recipe from a web link, v4.9.425).** Same steps as
      woolies-product: Edge Functions → Deploy a new function → Via editor → name `recipe-import` → paste
      → Deploy. Returns ONLY the page's schema.org Recipe data (name, yield, ingredient lines); https only,
      no IP / local hosts, 10 s, 3 MB. App: Recipes → FROM A LINK → each line → grams (AU 20 ml tbsp /
      250 ml cup on .au sites, else 15 / 240; density table for cups/spoons, marked "≈ check") or a count
      (standard sizes: onion 150 g, garlic clove 5 g, carrot 120 g…), matched by a scoring matcher (main
      word = first AFCD segment, liquid for volumes, missing words cost, no infant / plant-based / spice
      mix-ups; first-hit search had matched "vegetable oil" → puff pastry, "milk" → human breast milk).
      Opens in the recipe editor with the source line under each item; unmatched / skipped listed.
      **Unverified: real sites through the deployed function.** Tests: nut2 RECIPELINK ×4.
- [ ] **UPDATE RELOADED THE APP MID-SESSION (Jon, Wed 11 Nov 05:42 — lost his Bronco time).** I
      pushed v4.9.402 after telling him to go train; SW_UPDATED reloaded the PWA during the test and
      the lib timer's start stamp (`window._phxTimerStart`, memory only) was lost. Two fixes, NOT yet
      built: (1) SW_UPDATED must defer the reload while a session/timer overlay is open (apply on
      the next Today render); (2) persist the timer start stamp so a reload resumes the clock.
      **Process rule: no pushes during his training window once he has been told to go train.**
- [ ] **STALE DEPLOY RUN 42885366454 (v4.9.400 rerun)** — API reports `queued` while `gh run cancel`
      says completed. If it ever executes it deploys v4.9.400 over v4.9.402 (his app ignores an
      older SW, so no reload — but fresh loads would get 400). Live version unverified (Pages API
      and the site are not reachable from the sandbox). Check after his session; any push fixes it.
- [ ] **NOTES AT THE TOP OF LIKE-FOR-LIKE SESSIONS (Jon 05:47: "All notes should be at top of every
      like for like session").** Score notes (`phx-sc-notes`) are saved but shown only in the
      library history / session detail, not when the session opens from the programme. Build after
      he finishes training. Scope (lib-timer sessions vs lifting sessions) ??? — confirm with him.
- [ ] **NUTRITION — the domain is being REBUILT (Jon, 2026-11-10: "i havnt logged need to
      re build nutrition").** The daily mirror (v4.9.389) is live and tested and needs no
      further work: `_nutDailyRow` / `_nutMirrorDayNow` / `_nutMirrorRecentDays` start
      writing the day he logs a meal. **Whoever rebuilds must keep `ns.daily[date]` and
      `ns.targets` readable, or the mirror silently produces NULL rows.** Three mirror
      tests in `tests/nutrition.mjs` under `MIRROR` pin the shape; if a rebuild breaks them
      that is the signal, not a nuisance.
      **The external app shows nutrition as "no data" until then — NOT zero.** Specified in
      PHOENIX_INTEGRATION_BRIEF §0, because a zero reads as "he ate nothing today".

## OPEN — NUTRITION MIRROR FOLLOW-UPS

- [ ] **PM — I EDITED NUTRITION'S AREA.** v4.9.389 added `_nutDailyRow`,
      `_nutDailyErrorSummary`, `_nutMirrorDayNow`, `_nutMirrorRecentDays` next to
      `_nutDayTotals`, and a mirror call inside `nutSaveState`. Jon asked the PM directly
      and NUTRITION had no live session. Flagged per the isolation rule: **Nutrition, review
      and revert freely — the diagnosis matters more than my patch.** The one judgement worth
      checking is that the mirrored target is `nutAdjustForDay(ns.targets, dateKey)`, the
      per-day adjusted figure, not `ns.targets`.
- [ ] **??? — peptides and training are now readable SEPARATELY, by view, not by moving
      data.** `peptide_state` is still a column on `profiles`. I did **not** migrate it to
      its own table: that is Jon's live protocol — doses and stock — and a migration bug
      there is the highest-consequence data loss in the app. The views give full read
      separation with zero data risk and `drop view` undoes them. **If structural
      separation is ever wanted, cost it as its own project with a tested migration.**

## ⭐ ACTIVE BUILD — DAY SWIPE. READ-ONLY. ALL THREE DOMAINS. START HERE.

**RULED BY JON, 2026-09-08: READ-ONLY.** He asked for this across peptides, nutrition and
training and asked PM to drive it. PEPTIDES raised it and found the part that decides the
design. The three open questions are CLOSED — do not reopen them, build to this.

- [ ] **PM — the shared day state and the swipe itself.** `renderTodayScreen` is shared PM
      code. PM adds a single viewed-date, the gesture, and an obvious way back to today.
      **ONE DATE FOR THE WHOLE SCREEN** — the session card, the nutrition tile and the
      peptide tile move together. They do not scroll independently.
- [ ] **TRAINING — render your Today surfaces for a GIVEN DATE, and make your write
      controls unreachable when that date is not today.**

- [ ] **PEPTIDES — same.** Your read path needs NO new work: `_pepGetDoses(ps, dateStr)`
      has taken a date since v4.9.255 and the calendar already uses it.

### THE ONE INVARIANT. Everything else is detail.

> **ON A DAY THAT IS NOT TODAY, NO WRITE CONTROL IS REACHABLE.**

Not "the write is ignored", not "the handler checks the date and returns" — **the control
is not there.** Two reasons, and the second has already cost us:

1. Every write on that screen assumes today. `pepToggleDose` writes
   `ps.checked[_pepToday()]`; `pepSkipDose` and `pepAddExtraDose` likewise; `pepLogMakeUp`
   stamps `openedDate = _pepToday()`. Training and Nutrition have the same shape. So on a
   screen showing Monday, a tick lands on TODAY — **silently**, corrupting adherence and
   stock with nothing to surface it.
2. **A control that is present and does nothing is the `alert()` failure again.** Jon taps
   it, nothing happens, and he cannot tell a dead button from a slow one. Twelve paths
   failed exactly that way — see `KNOWN_ISSUES.md`. Hide it, or disable it visibly with the
   reason on screen. Never leave it looking live.

**Prove it, do not assert it.** A functional test per domain that renders a PAST date,
drives the tick / complete / add control, and asserts **no state was written**. A harness
pin that the control is absent is NOT enough — presence is not behaviour, and this is the
`_blabCalEntryView` shape exactly.

### DECIDED — do not re-litigate

| Question | Ruling |
|---|---|
| Read-only or editable? | **READ-ONLY.** Jon, 8 Sep. |
| What does "add a dose" mean on a future day? | **Moot.** Nothing is addable. |
| Do the surfaces move together? | **TOGETHER, as one day.** |
| Editing a past day later? | A **separate project** — it threads an explicit date through every write path in three domains. Read-only is a clean first step toward it, not throwaway work. Cost it before promising it. |

**Why read-only first, in Jon's own framing:** he asked to swipe back and forth *to see*. It
is a fraction of the work and **it cannot produce a wrong tick at 4:30am.**

**PM owns `renderTodayScreen` — domain chats do not edit it.** Send PM the shape your
surface needs and PM wires it, per the isolation rule. Also note it was rewritten at
v4.9.298 and **Jon has not used it since**, so it is not a settled base: if the swipe
surfaces a bug in it, that is a finding, not your build breaking.

---

- [ ] TRAINING/PM — **The weekly-review and coach cluster still shows the AI programme's
      week to a BLAB user.** Same root cause as the badge fixed in v4.9.301, NOT fixed
      with it, and deliberately so. Sites: the Sunday "Week N Complete" card on Today
      (`mark`, ~L30601), the "Week N Review" title (`openWeeklyCheckin`, ~L30841), and
      "Coach Recommendation — Week N" / "Week N — Step 1 of 2" (~L31206, ~L31871).
      **WHY A LABEL SWAP IS THE WRONG FIX.** Those screens are internally CONSISTENT
      today: a week-1 label over week-1 content. Relabelling them `TRAIN W3` while the
      content still comes from `aiProgramme.week` would trade a visible disagreement for
      a label that lies about what is under it. Worse, the flow computes `nextN = weekN+1`
      and writes it back (`currentWeek: nextWeekN`, ~L14852) — display and increment are
      the same number, so changing the display forks the counter.
      **The real question is whose week the weekly review is**, and that is a decision,
      not a patch. Owner **???** — PM ruling wanted. Jon has not reported these; found
      while fixing the badge, so it is not urgent, but it is the same complaint waiting
      to happen on a Sunday.

- [ ] TRAINING/PM — **`#hamburger-dot-records` can never show.** The Records screen has
      its own hamburger with its own dot element, but `_phxUpdateHamburgerDot()` only
      ever writes to `#hamburger-dot` (the Today one). So the Records dot is finished
      code with no door — the same shape as `_blabCalEntryView` and the orphaned `_bak`.
      NOT fixed with v4.9.314 because the fix is a choice, not a repair: wiring it up
      ADDS a badge to a screen that has never had one, which is new behaviour nobody
      asked for. Deleting it is the other option. Owner **???**, needs a one-line
      decision. Found 2026-09-06 while fixing the menu.

- [ ] TRAINING — **`tests/training.mjs` "DOT: a submitted check-in clears it on the day
      itself" is RED on origin/main, and goes green again on Friday.** Reproduced against
      origin's OWN untouched `index.html` and `tests/training.mjs` in a scratch copy, so
      it is not caused by any peptide change. **The app is right; the test is wrong.**
      The test derives today's weekday name and sets `fqCheckInDay` to it. The onboarding
      picker (index.html ~L2546) offers only Friday / Saturday / Sunday / Monday, and
      `CHECK_IN_DAYS` (~L33363) maps exactly those four. On a Tuesday it sets `'tuesday'`,
      `_phxCheckInDayIndex()` falls back to 5 (Friday), so the dot correctly stays hidden
      and the assertion `want "block"` fails.
      **So it fails Tue/Wed/Thu and passes Fri/Sat/Sun/Mon.** Found 2026-09-08, a Tuesday.
      Fix: pick a day the app actually supports rather than today's, or assert the
      fallback. Not mine to edit — Training's test, Training's feature.
      **Why it matters more than one red row:** a gate that is red three days in seven
      teaches everyone to push through a red gate, and the next red will be a real one.

## OPEN — FROM JON'S 8 SEP REPORT (those seven shipped; these are what came after)

Condensed 2026-09-11; the file was 200 lines past budget and every item below is closed.
The full diagnosis for each is in its own commit message and in the code comments at each
site. Kept here only as the index:

| # | What it was | Fixed in |
|---|---|---|
| 1 | Run the Rack had no format — the drops lived in a note | .325 |
| 2 | Banded Deadlift showed Rack Pull's number (key was the LIFT, not the exercise) | .320 |
| 3 | Core circuit compared against a different circuit (one shared PB slot) | .321 |
| 4 | Box jump history existed but was gated behind a weight suggestion | .323 |
| 5 | 1.6km best not visible under the running clock | .323 |
| 6 | Nordic to Copenhagen planks, with a read-fallback so his logged holds survived | .322 |
| 7 | No dry run for WOD/Core; `_blabDryRun` does NOT cover `_phxSaveScore` | .324 |

**The transferable part, kept because it recurred three times inside one message:** a
record keyed by something that does not identify the thing it belongs to. The lift rather
than the exercise (#2), one PB slot for every circuit (#3), and the same shape again on
2026-09-11 in WOD completion. Check what a key actually identifies before trusting it.

- [ ] TRAINING/PM — **A WOD or Core session in progress is lost entirely on an iOS
      reload, and nothing records that he was in one.** Answering Jon's 11 Sep question
      about which screens the restore covers: BLAB's plan (`programme`) and
      `blab-calendar` ARE on `_safeRestoreTabs`, and the harness proves all 18 navTo
      targets are classified. But a WOD/Core session is not a screen at all — it is a
      `_phxLibOverlay` fixed-position overlay over whatever screen is underneath. A reload
      destroys it, and there is no equivalent of `PHX_SESSION_OPEN_KEY` for it, so nothing
      can even tell it was open. **NOT built with v4.9.330, deliberately**: restoring a
      live TIMED overlay means deciding what its clock reads on return, and dropping him
      back into a running WOD he did not choose to resume is the objection that kept
      `session` off the restore list in the first place. That is a decision, not a patch.
      Owner **???**. The BLAB side has a working pattern to copy — mark on
      pagehide/visibilitychange-hidden with an identity carrying the local date, refuse
      anything not from today.

- [ ] JON — **Screen revert, third attempt (v4.9.330).** .291 recorded the right signal
      ("was he looking at it") and then gated it on the wrong question ("has he finished a
      block"), so the restore refused for the whole period right after opening a session —
      which is exactly when he glances at another app. **What to watch:** open a session,
      do NOT complete a block, switch to another app and come back. The session screen
      should return. Then do the same after finishing a block, and after finishing the
      whole session — the last one should correctly land on Today.
      · **A WOD/Core session will still be lost** on an app switch. Not fixed, logged
        above, and it needs a ruling rather than a patch.
      · Worth knowing: nothing in the app navigates on app-foreground (checked — none of
        the five visibilitychange handlers routes, and there is no pageshow or focus
        listener). So if a screen changes on a switch, the PWA was RELOADED, and the only
        lever is the restore list. That rules out a whole class of guess.

- [ ] TRAINING — **The exercise family table has exactly one entry.** `_BLAB_FAMILIES`
      (v4.9.334) groups the five shrug variants so a block change does not look like lost
      history. Nothing else is grouped, deliberately: the table is explicit because Jon
      named the trap in the same sentence as the request — a keyword matcher on "row"
      merges Single Arm Bent Over Row with Seated Row, which are different lifts at
      different loads. **Other slots almost certainly rotate the same way** (the Day 4
      jump slot: Box Jumps / Depth Drops into Box Jump / Max Height Box Jumps; the Day 1
      press slot: Flat DB Press / Incline DB Press / Offset Med Ball Push-ups). Those are
      NOT grouped and should not be without Jon's ruling on each — some are genuinely
      different lifts. Worth asking him the next time he is looking at a card with no
      history. Harness pin blocks any row variant being added without a decision.

- [ ] JON — **Four items from 11 Sep, three fixed and one already was (.332-.334).**
      · **WOD completion on Today** — was already fixed in v4.9.329, which shipped about
        10am on the 11th; your report is from the 6:23am session, so it predates the
        build. Legionnaire ROW and Atlas are now pinned BY NAME so this cannot regress
        silently. **Please confirm on the next WOD day.**
      · **Hamburger dot** — gone (.332). The MENU stays on your ruling: it is the only
        route to Nutrition, Peptides, Records, the calendar and the timer.
      · **Last session data at open** — the session screen now repaints when the cloud
        records land (.333), rather than racing the fetch. Watch the 4:30am open: last
        week's numbers should be on the cards when they first draw. It deliberately does
        NOT repaint once you have logged a set.
      · **Shrugs** — week 3 now shows the week 1-2 shrug history, each row LABELLED with
        the variant it was done as (.334). The weight suggestion still will not cross
        variants: a barbell shrug and a dumbbell shrug are nowhere near the same load, so
        a suggestion across them would be confidently wrong. Expect "as DB Shrugs —
        different lift, for reference" rather than "beat it" when the variant changed.

- [ ] JON — **The hamburger menu: he is assessing what he still needs.** 20 Sep: "i dont
      want all the hamburger menu gone, i will assess what is needed still and get back to
      you". So this is PARKED, not open for anyone to action. The red dot went in v4.9.332
      and that part is done. **Do not delete the menu on a later request without checking
      this entry**: measured 20 Sep, `navTo('peptide')` occurs exactly ONCE in index.html
      and that occurrence is the sidebar item, so removing the menu removes the only route
      to Peptides. Same for the standalone timer and Adjust Programme. The bottom nav
      covers only Today / Programme / Records / Profile / Feedback. If it does go, the
      replacement routes ship FIRST and are confirmed reachable before anything is removed.

- [ ] JON — **Repeated-effort sessions now take a typed time (v4.9.339).** Legionnaire ROW,
      Legionnaire RUN and **Tartarus** — he guessed it was only the Legionnaires; Tartarus
      is 6 x 500m row with 3 min rest and is the one it helps most.
      **What to watch:** the effort time is prefilled from the app clock and you can type
      over it with the rower's number. Rest starts on its own once the effort is logged,
      and there is now a "Start next effort now" button because the rower sets its own
      rest. The score is the average of what was ENTERED.
      · A 0:00 effort is refused rather than logged — it would drag the average split down
        and look identical to a real one.
      · The 100m sprints have no machine, so leaving the prefill alone still logs the app
        clock. That is pinned, because fixing the row must not break the run.

## WAITING ON JON

- [ ] JON — **Upper 2, morning session of 2026-09-05.** Six Training fixes land together
      and NONE has been used by him yet. All are verified by gates only, and three fixes
      this week passed clean gates while still being broken for him — each time the tests
      covered the piece just written rather than the route he takes. So this session is
      the only real check. The six shipped by v4.9.276; live is now v4.9.298 (curl-confirmed
      against projectphoenix-app.com, code present, not just the version string).
      **What to watch, in the order he will hit it:**
      · PULL-UPS — count-in before the clock; the clock is now 42px, not an 11px line;
        each set is a chip with an "x" to delete; the input says "Reps in THIS set only".
        His 4+3-typed-as-7 case is the one to retry deliberately.
      · Last time's REPS AND TIME should show on the pull-up card before he starts.
      · A green COMPLETED badge under the exercise name after finishing any run/complex.
      · SUPERSET history should show BOTH sets from last week, not one.
      · Leaving the session and returning should keep his progress and NOT re-show today's
        partial as last week's numbers.
      Closes when he reports. **A silent pass is not a pass** — ask him per item, because
      "seems fine" has twice meant "did not reach that screen".

- [ ] JON — **Today, two session cards (v4.9.298).** From his 10:29 screenshot: the
      whole top of Today was one IN PROGRESS / RESUME / START OVER panel, because the
      in-progress takeover ran before the calendar renderer and returned. It is now the
      no-calendar path only. **What to watch:**
      · On a day with a BLAB session AND a WOD/core, BOTH cards are on screen, each with
        its own name, status and button.
      · Finish one: it goes green with a COMPLETED tag and offers NO buttons — it must not
        vanish, and it must not still say Resume.
      · A part-done session shows In progress + Resume ON ITS OWN CARD, with the other
        session still visible beside it.
      · Header reads "1 of 2 done". When both are done the outer card is green and tapping
        it does nothing.
      Untested by him. Note the shape of the risk: every direct-renderer test stayed green
      when I inverted the takeover gate, because they call `_blabRenderTodayFromCalendar`
      and so never reach the branch that was broken. One screen-level test now drives
      `renderTodayScreen()`; that is the only automated cover for the actual fault.

- [ ] JON — **Five nutrition decisions were made FOR him; each needs his eyes.** The
      rest of v4.9.299–.315 he asked for. Detail is in each version's commit.
      · **04:15 (.299)** — every non-lifting day LOST its banana. He described the old
        behaviour the other way round; a probe showed the inverse. One line to reverse.
      · **Cashews (.303), grains (.305), dinner-heavy (.312)** — each holds ONE macro and
        lets the others move UNCOMPENSATED, and each says so on its row: cashews ~6 g
        carbs over, quinoa +5.4 g protein and +4.9 g fat at lunch. **Nothing compensated
        before .305 either.** The alternative is routing fat through the evening oil.
      · **Dinner-heavy reverses a skew he did not know was there** — he said protein was
        "roughly evenly spread"; measured, LUNCH is 28% and dinner 21%. Chicken
        135→101 g, yoghurt 200→150 g, +15 g at 19:00, daily total unchanged.
      · **Meal 7 (.308)** — OFF by default; on, it **trims chicken, salmon, tuna and whey
        by about a fifth** so the target does not move. My reading of "the daily macro
        target and other meals adjust"; the alternative is ~215 kcal over. Changes the
        Sunday batch, so it is a WEEK decision. He put it at ~350 kcal; it is 216.
      · **Four tabs (.313-.315)** — the day HEADER opens the day-level choices, since
        those are not components with a line to tap; the calendar and recipe library kept
        doors after losing their tabs; and the run-up PREVIEWS Monday, with ticks landing
        on Monday rather than today.
      **A ceiling now exists and is declared:** dinner-heavy + Meal 7 + eggs + whites at
      phase 5 floors the evening oil at zero with 5.8 g of fat uncompensated. The sheet
      says so and names the fix — the first limit this plan admits rather than absorbs.
      On the phone: "nothing" at 04:15 and check the carbs still land; three grains and
      check the prep plan lists three pots; Meal 7 on and see whether the smaller lunch is
      one he will eat; and tap a food on PLAN to confirm it opens only that food.
- [ ] JON — **Two week badges, top right of Today (v4.9.301).** Was one pill reading
      "WEEK 1" under a Week 3 session. **What to watch:** it should now read `TRAIN W3`,
      matching the session card. **The nutrition pill is EXPECTED TO BE ABSENT until
      7 Sept** — the cut opens then, and Nutrition's contract says an unopened programme
      has no week and the label must be omitted rather than shown as "Week 0". So one
      pill before the 7th and two from the 7th is correct behaviour, not a half-built
      feature. Closes when he confirms the training number matches the session card.

- [ ] JON — **The hamburger menu (v4.9.314).** He reported the tap going nowhere and
      asked for it removed if it was only the old AI-programme notifier. **It is not** —
      it opens 17 navigation items and is the ONLY route to Nutrition, Peptides, Records,
      the training calendar, Programme/Audit/Adjust and the standalone timer. So it was
      fixed, not removed. **I COULD NOT REPRODUCE HIS SYMPTOM**, and that matters: the
      DOM wiring is correct and the tap lands on the button (verified against the live
      site). What I DID find and fix is one way it can die silently — `openSidebar()`
      read the walk streak before opening the panel, and a corrupt `phoenix_walk_logs`
      throws there, killing the tap with no message on iOS. The panel now opens first.
      **What to watch:** if the menu still goes nowhere on v4.9.314, the cause is
      something else and the next step is his console, not another guess.
      · The red dot is the WEEKLY CHECK-IN reminder, not an AI-programme badge. It shows
        only on `athlete.fqCheckInDay` (default Friday) when that week's check-in has not
        been submitted. He saw it on a Sunday, which means his check-in day is set to
        Sunday — worth confirming. Say the word and it goes; it was left because his
        stated condition for removal ("purely the AI programme notification") is false.

- [ ] JON — Wake lock: does the screen still sleep on v4.9.264? Settings → Diagnostic now
      prints `screen wake lock` as `held` / `REFUSED: …` / `UNSUPPORTED`. Closes when he
      reports the line. Note: iOS Low Power Mode disables wake locks outright.
- [ ] JON — Peptide stock take, still to enter: STOCK -> "Count stock by total mg"
      (v4.9.268 takes TOTAL MG, not vial counts, and shows its division).
      HIS FIGURES, 2026-09-04 — recorded here because they exist nowhere else. 12 of 13
      Phase 2 compounds; only DSIP is outstanding.
        Retatrutide  8 x 30mg = 240mg      Tesamorelin  5 x 10mg =   50mg
        Ipamorelin   8 x 10mg =  80mg      Epitalon    10 x 10mg =  100mg
        CJC-1295     8 x 10mg =  80mg      NAD+        10 x 500mg = 5000mg
        BPC-157      7 x 10mg =  70mg      GHK-Cu       9 x 50mg =  450mg
        TB-500       7 x 10mg =  70mg      TA-1         6 x 10mg =   60mg
        MOTS-c       6 x 10mg =  60mg      5-AMQ        3 x  5mg =   15mg
        DSIP "have, use when required" — NO FIGURE. Semax and SLU NOT ORDERED.
      He writes these as two numbers whose ORDER VARIES ("reta 30 x 8" is size-first,
      "BPC 7 X 10" is count-first) — unambiguous only because the vial size is known.
      Do NOT write a parser that assumes an order; ask. Closes when STOCK matches.
- [ ] JON — Peptide stock now moves ONLY on a logged make-up (v4.9.300, his ruling), so
      the count is only as good as his logging: every vial he mixes must be tapped in,
      via "Made up" on a TODAY row or "+ Made up a vial" for any compound (v4.9.302/.304).
      Closes when he has run a cycle and STOCK still matches the fridge. The invariant,
      and the fact that it LOOKS like a bug, are in HANDOFF_PEPTIDES section 3.
- [ ] JON — Peptide BAC water volumes. Eight vial sizes confirmed and recorded per-field
      in `_PEP_CONFIRMED`; the water volume is still PDF-derived for everything except
      retatrutide and bpc157, and a concentration needs both. Per his ruling the app now
      shows MAKE-UP REQUIRED rather than a marked guess (v4.9.278), dismissable with
      "Not now" (v4.9.300). Closes per compound as he logs a mix or sets the volume in
      ADJUST -> tap the compound. First one he named: Epitalon in 0.5mL, not 1mL — 5mg at
      10mg/mL is 50 units; at 0.5mL it is 25u. Deliberately not hard-coded.
- [ ] JON — Tesamorelin is marked NOT STARTED (v4.9.319) rather than assumed to have begun
      on its phase date. When he actually takes the first dose: ADJUST -> Tesamorelin ->
      "Started today". That records the real start AND shifts the whole 25-day course, so a
      late start does not silently shorten it. Closes when he has started it.
- [ ] JON — Should a live WALK and the WEEKLY CHECK-IN be restored after a screen lock?
      Both are deliberately in `_neverRestoreTabs` (v4.9.264) — a walk would imply one is
      running, and the check-in form reloads EMPTY so returning to it invites a second
      submission. His call; PM will wire either properly if he wants it.

## OPEN — REPO / TOOLING

- [ ] PM — `.git` was deleted from the main checkout on 2026-09-04, orphaning all three
      worktrees. Restored from a fresh clone and worktrees re-registered; nothing was
      lost (verified byte-for-byte against origin). CAUSE UNKNOWN — `???`. Reopen with
      evidence if it recurs. Worktrees are now on detached HEADs because the branch
      bindings lived in the deleted directory.

## OPEN — NUTRITION

- [ ] NUTRITION — **Two walkthrough findings left unfixed, by Jon's choice of what to take
      in that pass (20 Sep).** Both are legibility, not correctness.
      **(a) Tappable and untappable components look almost the same.** On the DAILY card,
      chicken, yoghurt, almonds, the grain, greens, the nut butter and the two proteins open
      a sheet; oats, blueberries, milk, avocado, tuna, rice cakes and olive oil do nothing.
      The only difference is a small gold chevron. He taps a line, nothing happens, and
      there is no way to tell a line with no options from one that failed to respond —
      the `alert()` shape again, in a milder form.
      **(b) Decimals nobody weighs.** "101.3 g Blueberries", "226.7 g cooked" rice. The
      ladder's output is exact and the kitchen is not. Rounding the garnish rows to 5 g
      would not move a macro enough to measure.
      Closes with a ruling on (a) — a muted affordance on every line, or a label on the ones
      with nothing to offer — and a rounding rule for display on (b).

- [ ] NUTRITION — **The carb ladder runs out on LIFT DAYS at the bottom of the cut, and
      the guard cannot see it.** Measured on origin/main BEFORE v4.9.335, so pre-existing:
      the lowest phase serves 137.5 g of carbohydrate against a target of 130 on a lifting
      day — 7.5 g over — while its rest days land within 1. Higher phases land on both.
      The intra shot carries 24.4 g on a lift day and the food cannot taper far enough to
      make room once the target is low.
      **Why nobody saw it:** `PLATE every phase serves the carbs its own target asks for`
      walks `PHASE_WED` and asserts `t.lift === false`. It only ever tests Wednesdays. A
      guard that checks one kind of day reports on that kind of day.
      Now affects phases 4 AND 5, since v4.9.335 added a lower phase below the old floor
      (phase 5 rest lands at 107.1 against 106; its lift days will be over by a similar
      margin). Closes when the ladder can taper on a lift day, or when the intra's carbs
      are taken out of the food budget. **Add a lift day to the PLATE guard either way** —
      the fix is unverifiable while the test only looks at Wednesdays.

- [ ] NUTRITION — **A counted food can still render a fraction: "1.3 Rice cakes".** Week 1
      Monday, measured, and present identically on origin/main's week 4 — so pre-existing,
      just visible three weeks earlier now. The ladder adjusts `carb:true` rows and rice
      cakes are counted (`count:true, each:9.5`), so the adjustment lands as 1.3 of a cake.
      Same class as the egg whites Jon reported in v4.9.327 — "6 g" for six whites — and
      the same fix shape: counted foods round to whole through every path that resizes
      them, as the protein trim already does (`_cnt ? Math.max(1, Math.round(...))`).
      Low harm, visible on the eating screen, and he has already told us once that
      fractional counts of a thing you crack or unwrap read as wrong.

- [ ] NUTRITION — **AN ACCEPTED REVIEW ADJUSTMENT MOVES THE TARGET AND NOT THE FOOD.**
      `nutProgSetAdjust(week, delta)` changes `nutProgTargetsOn().total` — measured, week 1
      at -3 blocks reads 2250 kcal / C188 / blocks 6.66 instead of 2550 / C263 / 9.66. The
      PLATE does not move: lunch is `Chicken breast 135 cooked | Basmati 271.5 cooked |
      Avocado 80 | Mixed veg 150` at 0, -3 and -5 blocks, byte-identical.
      **Cause.** `nutProgMealsOn` sizes every item from `ix = t.phase_n - 1`, an index into
      22 five-element per-phase arrays. The adjustment changes the phase's NUMBERS; `ix` is
      unchanged, so the quantities are. A real phase change does move it (phase 2 rice
      226.7 g, phase 5 rice 95 g and chicken 172 g), which is why this looks like it works.
      **Why it matters.** This is the entire point of the weekly review. Jon weighs in, the
      review says "losing 0.4 kg a week, take a block off", he accepts — and the food he is
      told to eat is identical, while the number above it says he cut 100 calories. The
      shopping list and prep plan are built from the same meals, so they do not move either.
      Live since the review shipped; never surfaced because the settle period blocks any
      proposal before week 4 and week 4 is 5 October.
      **Not folded into the week-1 restructure** — that one works, because it moves the
      PHASE and the food follows. Closes when the plate is sized from the adjusted carb
      target rather than from the phase index alone.

- [ ] NUTRITION — **The free-form planner's meals tile is now shadowed for the whole
      cut.** v4.9.326 made the home tile render the programme's day (it had said "Nothing
      planned for today" on every programme day since v4.9.277). Consequence, deliberate
      and matching what the WEEK tab has always done: a recipe Jon assigns via
      `nutAssignRecipe` will NOT appear on that tile until the cut ends 27 December.
      Nothing is lost — it is stored and the planner still shows it — but the tile is not
      where he will see it. Closes with a ruling: shadow (as now), merge the two, or
      surface assigned recipes as an extra row. Not urgent; he has not used the planner
      during the cut.

- [ ] NUTRITION — Servings at add-to-meal. A scanned per-serving food stores `serving_g`
      and currently goes in at exactly one serving. Jon's ruling was that the serving
      COUNT is an input at the point of adding to a meal. Closes when the picker asks
      "how many servings?" for a food with `serving_g > 0` and multiplies into `qty_g`.
      `qty_g` must stay GRAMS — the shopping list sums it as grams.
- [ ] NUTRITION — Label extraction is UNBLOCKED and not built. Vision passthrough was
      verified 2026-08-22; the scanner is manual-first and works without it. Design
      already recorded in HANDOFF_NUTRITION: the call sends THE IMAGE AND NOTHING ELSE,
      and extraction fills fields rather than bypassing the basis rule or the confirm
      step. `harness.mjs` `LABEL/EXIT` FAILS the moment a network call is added, so
      whoever builds it must declare the payload there. Closes when built, or when Jon
      says he does not want it.

- [ ] NUTRITION — **A swapped lunch protein is bought at its COOKED weight.** Chicken
      carries `yld:0.75` so 135 g cooked shops as 180 g raw; turkey, white fish and 5%
      beef have no row, so a swapped week buys **945 g instead of 1260 — 25% short**
      (measured 2026-09-05). Shelf is right, weight is not. Closes when a swapped-in
      protein carries a yield — they genuinely differ, so borrowing 0.75 for all three
      is a decision, not a default.
- [ ] NUTRITION — `nutProgSetDinnerDefault` is an ORPHAN (index.html:21889): guarded,
      tested, and **called from nowhere in index.html** (grep, 2026-09-05). It is the
      "what I shopped for" default every per-meal pick falls back to, so only a test can
      set it. Nothing is broken — per-day picks are reachable from Today and the calendar
      — but the weekly default has no control. **Eighth instance of finished code with no
      door.** Closes when the weekly setup offers it, or it is archived as unwanted.

- [ ] PM/ALL — **NUTRITION added one line to `_phxBootRestoreApply` (v4.9.330), and it is
      shared plumbing.** It sets `window._phxRestoringPosition` around its own `navTo`,
      so a screen can tell "the boot restore is putting me back" from "the user tapped in".
      **It changes no routing and no behaviour outside Nutrition.** Invite revert if PM
      would rather own the shape.
      **Why a caller had to say it:** Jon asked Nutrition to always open on DAILY. The
      saved-tab replay that v4.9.211 added for screen locks runs on the same `navTo`, so
      the two are indistinguishable from inside the screen — and only the caller knows
      which it is. `_phxBooting` already exists but is cleared BEFORE the restore's
      `navTo`, so it cannot answer this.
      **PEPTIDES: `_pepTab` has the identical pattern** (v4.9.212 comment says so
      explicitly) and can read the same flag if Jon reports the same thing there. Nothing
      of yours changed.

## OPEN — CROSS-DOMAIN

- [ ] TRAINING — **origin/main is RED on gate 3, and has been since at least v4.9.317.**
      `tests/training.mjs` › "DOT: a submitted check-in clears it on the day itself":
      *shown when the check-in is outstanding — got "none", want "block"*.
      **Proven not to be Nutrition's**: it fails on origin's own index.html with origin's
      own test file, checked out clean, before any of my changes.
      **Diagnosis.** `CHECK_IN_DAYS` (index.html ~:33363) maps only
      `{friday, saturday, sunday, monday}`. The test derives the day from the REAL clock
      (`_phxBrisbaneNow()`) and forces `fqCheckInDay` to today's name, so on a Tuesday,
      Wednesday or Thursday the lookup misses, `_phxCheckInDayIndex()` falls back to 5
      (Friday), and the dot correctly stays hidden. **It is a calendar-dependent test: red
      three days in seven, green the other four.** Today is Tuesday.
      **Which is wrong is Training's call, and that is why I have not touched it:** if Jon
      can only choose those four days, the map is right and the test should not force an
      arbitrary weekday; if he can choose any day, the map is short three entries and the
      dot never shows for them. Closes either way, with the test pinned to a FIXED date so
      it stops depending on when it is run.

- [ ] TRAINING + NUTRITION — **Nutrition decides "is today a lifting day" from its OWN
      static map** (`_NUT_PROG_SESSIONS`), not training state. Since v4.9.299 that map
      gates the 04:15 intra drink, so a divergence from Jon's real training days gives
      **a wrong plan that looks right** — the worst kind here, because he preps food to
      it a week ahead. Closes when Training names a function answering "does this date
      contain a lift" and Nutrition calls it (as it now does for the week label), or both
      sides agree the map is authoritative and a gate asserts they match.

- [ ] PM — `tests/pm.mjs` "CONTRACT _phxRecordWriteError: holds for a CARELESS caller" is
      FLAKY at ~0.17% and fails as **"medical/personal value leaked: 24.8"**. Nothing leaks.
      The helper stamps `ts: new Date().toISOString()`, the assertion scans the WHOLE blob,
      and an ISO timestamp contains the literal `24.8` whenever seconds are 24 and
      milliseconds are 800-899 — 100ms in every 60,000. Measured by enumerating a full
      minute: exactly 100 of 60,000 timestamps match, e.g. `2026-09-04T19:33:24.800Z`.
      Observed once here, then 6 clean runs.
      **Why it is worth fixing rather than tolerating:** it cries wolf on a medical-data
      leak specifically. The first response to seeing it red is to hunt a leak that is not
      there; the second time, to dismiss it as flaky — which is how a real one gets waved
      through. Fix: scan `snap.payload_shape` and `snap.message`, i.e. the fields that
      carry CALLER data, not the metadata the helper adds itself. Or exclude `ts`.
      **The generalisable half:** a negative assertion over a whole serialised object also
      scans every field the code under test legitimately adds, so it can collide with
      metadata that has nothing to do with the property. Not mine to edit — PM's test.

- [ ] PM — `board_check.mjs` decides BEHIND by comparing APP_VERSION strings, so a checkout
      behind only by `docs`/`tests`/`tooling` commits reports **clean**. Measured 2026-09-04:
      the training worktree was 3 commits behind (`ada47d5`, `cb13c91`, `ea97c43`), none of
      which touched `index.html`, and the board showed no BEHIND marker. The three commits
      changed `OPEN_ITEMS.md` and `SESSION_START.md` — the record and the session rules.
      Consequence: that session read a stale OPEN_ITEMS and reported two already-closed
      items as live. Suggested fix: `git -C <path> rev-list --count HEAD..origin/main`
      instead of the version string. Written up in KNOWN_ISSUES. It is PM tooling so I have
      not changed it. **Until then the mitigation is `git fetch` BEFORE `board_check.mjs`**,
      which is the opposite of the current session-start order.

- [ ] TRAINING — `submitWeightCheckin` (index.html ~:27665) is an ORPHAN: defined once,
      called nowhere, and its `#weight-checkin-banner` is a force-hidden no-op div. Three
      comments in nutrition code describe working around it. Not removed by Nutrition
      because it is Training's. Closes when Training either wires it or archives it under
      CLAUDE.md rule 9. Nothing is broken by it today — it is dead weight plus three
      misleading comments.
- [ ] ??? — A relayed Nutrition SUMMARY and the canonical `HANDOFF_NUTRITION.md` on origin
      had DIVERGED — the summary carried a stale BLOCKING reinstall instruction the repo
      document does not. Only the repo one is authoritative. If summaries are being kept
      outside the repo, they are a second copy of a thing that must have one. Closes when
      whoever maintains it either drops it or points it at the repo file.

## ??? — GAPS. Things nobody currently knows.

- `???` What killed `.git`. No candidate identified.
- `???` Whether the wake lock has EVER been granted on Jon's device. The outcome was
  swallowed by a bare `catch(e){}` from v4.9.118 until v4.9.264, so there is no history.
- `???` Which domain chats are live right now, and what each is mid-build on. Peer names
  rotate constantly (six rotations in one day) and `SendMessage` was unavailable to the
  PM on 2026-09-04. Derive from `board_check.mjs` CHECKOUTS, not from memory.
- `???` Whether the other reconstitution defaults match his vials. **STATE THE CUT:**
  PEPTIDES says **five** — ipamorelin, TA-1, GHK-Cu, NAD+, TB-500 — meaning *the .236-corrected
  batch minus bpc157*. The PM said **16**, meaning *every entry in `_PEP_RECON` except the one
  marked CONFIRMED BY JON*. Both are true of different populations and neither is wrong; a
  bare "five" and a bare "16" would have read as a contradiction. Five are known-suspect;
  the other eleven are merely unconfirmed.

## ARCHIVE — closed, kept only where the closing evidence matters

- **Pull-ups paused in Draft finishers (2 Nov, v4.9.360)** — renegade rows stand in. Ask Jon when to bring them back. Owner: Training. Weighted pull-up / Sat pair untouched.
- **`_phxRepair1010` (v4.9.363) is one-off** — move to blab_archive.js after Jon confirms the superset Prev reads 10 (and set_logs shows 10). Owner: Training.
- **Nutrition test clock pinned by Training (4 Nov)** — `the add sheet names the day it is writing to` assumed days[2] (Wednesday) is in the future; red every Wednesday. Pinned `_nutToday` to Mon 2027-01-04. Owner to review: Nutrition.
- **`_draftRepairSat7` (v4.9.382) is one-off** — archive after Jon confirms Sat 7 Nov shows Field Tests done and Speed Upper to do. Owner: Training.

- **v4.9.441 (20 Nov, Nutrition v2) — PREP mode on the Shop tab.** Jon: "where you select the days for a shop can
  you also add a selection for prep - with individual weights for dry rice, chicken etc required but also the full
  recipe for things like the pancake ... to make for that many days". SHOP | PREP toggle (`ns.v2.shop.mode`); own
  days (`prepDates`, default next 4) + ticks (`prepTicks`). `nut2PrepList(dates)`: foods → portions as eaten
  ("4 × 200 g"), total, and "Cook N g <raw>" when the food has rawRef + yield; recipes → made to the amount eaten
  (serves rounded UP to whole serves; batch recipes by grams), every ingredient scaled (cooked ones also as raw),
  method shown. Test PREP (tests/nut2.mjs). Browser-rendered. A cooked food with no raw match (e.g. an instant
  rice) shows no "Cook" line — that is the library's pairing, not prep.

- **NEXT BLOCK (Training) — rotate supporting exercises every 3 weeks.** Jon 30 Nov: "Maybe three weeks". In the
  Draft block the supersets / accessories change once (week 4) and the speed days never change; main lifts rotate
  weekly. When the next block is built, accessories and supersets rotate on a 3-week cycle. Owner: Training. Date: ???

- **v4.9.453 (1 Dec) — AI model: claude-sonnet-4-5 (retired) → one constant `PHX_AI_MODEL = 'claude-sonnet-5-5'`.**
  Jon: "Need to fix the fact sonnet version retired". 9 call sites (core/WOD builders, coach, peptide, nutrition
  helpers) all POST to phoenix-coach.jon-d87.workers.dev with the model in the body. The worker (built in the
  April "BUILDING LIVE MVP" chat; code re-read 1 Dec from past chats) is a PURE PASSTHROUGH: it forwards the request
  body to api.anthropic.com/v1/messages unchanged and adds only the API key — so the app's model is the model used,
  no worker change needed. Not verified end to end (sandbox cannot reach the worker: proxy 403) — Jon to try one AI
  feature. Worker source is still not in this repo; the key is hard-coded in it, not a Cloudflare secret.
  Harness AIMODEL forbids a model literal at a call site.
- **Training — next block: build the 15/15 starting point into the programme / Adjust Plan** (2 Dec). Jon could
  not finish 2 × 12 at his conditioning level; v4.9.460 ramps him 2 × 8, +1 a week, via `s.draft.ramp1515`, set
  for him only. A new user at the same level would hit the same wall. Owner: Training. Date: ???
- **DONE v4.9.482–484 (1 Jan 2027): "ask the app" plan changes** — change store, alternatives with loads,
  Change session screen, Ask Phoenix. OPEN: live Claude round-trip unproven (sandbox cannot reach the worker) —
  JON to confirm one Ask on the phone. Requests saved in-app (`s.draft.requests`) are only visible to a build chat
  when Jon copies them in (Supabase connector is on an account with no projects). Owner: Training.
- **(superseded by the line above) Training — "ask the app" plan changes (6 Dec).** Jon: "can I get it so can make this request in app and it
  works??" Today's answer is the Adjust Plan controls (custom injury / avoid movements / push tests / move).
  The real ask is free text ("no wide grip today") → AI maps it to those same controls, shows the change, he
  confirms. Needs: a closed action list the AI may call, a preview, undo. Commercially important. Owner:
  Training. Date: ??? — awaiting Jon's go.
- **Training — Block 2 from Sat 3 Jan (13 Dec).** Jon: "will need to set up again from the 3rd jan". Before
  `draftStart` is run for block 2: it REPLACES `cal.sessions` with the new schedule — block 1's completed calendar
  entries would go (scores and records survive). Keep them, or archive them, first. Also carry over: the 15/15
  starting point (ramp), injury modes, the "ask the app" plan-change feature (6 Dec item). Owner: Training. Date: ???
- **Training — Old-plan code removal (31 Dec, Jon: "remove anything that is residual ... remove the code now").**
  v4.9.476 replaced the Draft content; still in index.html and to go to blab_archive.js: the one-off seeds
  (`_draftRepairSat7` … `_draftHybrid1229`), calf mode, push-tests / extend / noTests / dropped / ramp1515, the
  Adjust Plan push-tests UI, field / pitch drill code paths, the BLAB 12-week content + BLAB setup/return flows,
  the old AI programme generator. Keep: guided runners, log sheet, injury modes, carry, engine. Owner: Training.
  **DONE v4.9.477** one-off seeds, calf mode, push-tests. **DONE v4.9.478** BLAB 12-week content, BLAB parking /
  setup / return, `_TRN_BLAB_DESC` (2027 is the only programme); 36 BLAB-content functional tests and 30 harness
  pins archived (tests/archive/blab_tests.mjs, not run); calendar fixture + superset-history tests migrated to the
  2027 plan; nutrition day-label expectations updated (Training edited tests/nutrition.mjs — strings only).
  **STILL TO GO:** the old AI programme generator (athlete.aiProgramme / PHOENIX_COACHING_PROMPT); the BLAB-only
  48h gate code (gate48 is false for 2027, so it never fires); the max-reps `_lastsets` writer whose reader went
  with the BLAB content; field / pitch drill code paths.
  **AI generator — held, not done (1 Jan):** `athlete.aiProgramme` is read at ~85 sites in 45 functions, including
  sign-in routing (`_phxIsFullyOnboardedAthlete` requires it — removing it sends an onboarded user back to the
  questionnaire), `_loadProfileAndRouteInner`, Nutrition's tile, Agoge and the weekly check-in. Today already skips
  it while the 2027 plan is active, so Jon sees none of it. Needs its own design + PM sign-off, not a rip-out.
  **Stale menu text (found 1 Jan, v4.9.480 browser run):** the plan menu still reads "ROAD TO DRAFT DAY — Start,
  restart, or switch back to BLAB" and lists "BLAB BENCHMARKS". The switch-back is gone since v4.9.478. Owner: Training.
