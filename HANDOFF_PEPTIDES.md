> **v4.9.488 (2 Jan 2027, Training chat for Jon)** — the bar is TODAY · CALENDAR · MY PEPTIDES · MORE (CALENDAR = key
> `overview`, so persisted tabs still resolve; it left `_PEP_MORE_KEYS`). `_pepPanelCalendar` now starts
> `_pepCalBack` (7) days back with ✓ done / SKIPPED / MISSED, "Week of …" headers on each week's first dosing day,
> "↑ Earlier" (+14 days), and a Change button on today and later (→ `pepOpenChanges(iso)`). Test drives the renderer.
> **v4.9.487 (2 Jan 2027, Training chat for Jon)** — `pepOpenChanges(iso)`: Change / Ask screen (Today tile button +
> portal TODAY button). Day chips (7 days); per due dose Skip / Move (sheet of free days) / Dose (this day or from now
> on → `_pepAskNumber` DOM modal); Pause / Start today; Your changes with Undo. Ask Phoenix → `_pepAskPrompt`
> (protocol, next 14 days, "never give dosing advice; only what he asks") → worker → `_pepAskToChanges` keeps only what
> `pepChangeProblem` accepts; advice asks go to `ps.requests` ("Copy them"). Harness: worker egress 2 → 3 (deliberate,
> commented), `_phxKeyboardSafe` sites 9 → 11. Browser-checked with the worker stubbed; live round-trip unproven.
> **v4.9.486 (2 Jan 2027, Training chat for Jon)** — peptide CHANGES, closed list `PEP_CHANGE_OPS` = skip / dose_day /
> move / dose_on / pause / start, built only on existing mechanisms (ps.skipped, one-day blocks put FIRST in
> `st.blocks`, doseSteps, awaitingStart, pepStartToday). `pepChangeProblem` validates (dose kept within ¼×–2× of the
> planned amount that day; no past days). `ps.changes` logs exactly what each touched; `pepUndoChange` reverses only
> that — never a whole-stack restore (would rewind openUsedAmt). Tests prove red on a broken undo and on not setting
> aside later steps. No UI yet — v4.9.487 adds Change / Ask.
> **v4.9.485 (2 Jan 2027, from the Training chat at Jon's request — Peptides owner please read)** — `phase4`
> "Restart from Mon 4 Jan 2027" = Phase 3 AS RECORDED, re-dated (test pins every dose and step to Phase 3; nothing
> new prescribed — Jon asked for "same as before" and the Training chat declined to design a stack). Base from 4 Jan
> (`planned:true`), NAD+/TA-1 fresh 8-week courses from 4 Jan, GHK-Cu 6 Jan–4 Feb, Reta + 5-Amino `paused`.
> `_pepSeedRestart0104` applies it ONCE on Jon's UUID, 2–31 Jan, runs beside `_pepSeedRecovery1121`.
> Coming next from the same chat: Today-card parity with training, a Change / Ask box, calendar, PDF.
> **v4.9.369 (3 Nov)** — GHK-Cu is now a fresh 30-day course from Sun 8 Nov (`planned:true`, 1mg d1–15, 2mg d16–30, last dose 7 Dec) — Jon: not run consistently, start the block Sunday. Supersedes the .368 GHK periods.
> **UPDATE 3 Nov 2026 (later), v4.9.368 — PHASE 3 REWRITTEN at Jon's request ("scrap what is there and reapply it the same way as the gym programme").**
> Continuous base: BPC daily, TB-500 Mon 2mg, Ipa + CJC 6 day (Mon off). GHK-Cu periods 24 Sep–7 Nov, then 7 Dec–5 Jan (its own 30 on / 30 off rule; 2mg carried, unconfirmed). NAD+ and TA-1 8-week courses from Sun 8 Nov (Jon's date) with `planned:true` = no Start tap needed. MOTS-c course 2 `complete` (Jon: "as if I ran that last vial on day 20"). Reta and 5-Amino paused. Calendar verified from `_pepStackDueOn` over 70 days. Supersedes the .367 Phase 3 shape below.
> **UPDATE 3 Nov 2026, v4.9.366–.367 (from the Training chat at Jon's request).**
> PHASE 3 (`_PEP_PHASES[1]`, id `phase3`) = Jon's reset, stated 3 Nov: running Ipa, CJC, BPC, TB-500 (maint.), GHK-Cu daily; PAUSED Reta, TA-1, NAD+, 5-Amino, MOTS-c; FINISHED Epitalon, Tesamorelin; DSIP unchanged. GHK-Cu 2mg is CARRIED from Phase 2's last step — he did not restate it.
> New phase field `paused:true` → `awaitingStart` on apply regardless of date (a start date alone cannot express "paused" if applied late). MY PEPTIDES shows paused rows with a Start today button (`data-pep-schedstart`).
> `pepApplyPhase` now ALWAYS carries the open-vial facts (openedDate/openVialMg/openWaterMl/openUsedAmt/openDosesUsed/actualVialMg/waterConfirmedAt), and keeps his sealedVials when the phase states none. Previously both were dropped for uncounted compounds. Tests: PHASEVIAL, PHASE3.
# PHOENIX — PEPTIDES DOMAIN HANDOFF

> **UPDATE 31 Oct 2026, v4.9.350–.353 (done from the Training chat at Jon's request).**
> Section 1's six-tab table is SUPERSEDED. The bar is TODAY · MY PEPTIDES (`mine`) · MORE
> (`more`); `overview/stock/adjust/order/bloods` keep their keys and open from MORE.
> Also: make-ups always confirmed (`pepMadeUpTodayAction` opens the sheet), new
> `pepCorrectOpenVial`, every draw-up reads `_pepLiveRecon`; TODAY steps back 7 days
> (`pepShiftDay`); "prep for tomorrow AM" (`ps.prepped[iso]`). Details in OPEN_ITEMS.md
> under PEPTIDES AUDIT.
# Rewritten 2026-09-01 at v4.9.263. Supersedes the previous version entirely.
# Read CLAUDE.md first — every rule in it applies here. Then COMMS_PROTOCOL.md.
#
# The previous handoff described "TODAY | PROTOCOL | ORDER" and pointed at line
# ~19100. Neither had been true for weeks. Everything below was verified against
# the shipped file on the day it was written, not recalled — if you are reading
# this more than a few days later, re-derive before relying on any number in it.

---

## 1. WHAT THIS DOMAIN IS

The Peptide Portal: `#screen-peptide`, six tabs, backed by `profiles.peptide_state`
(jsonb) and `localStorage['peptide_v1_{uid}']`.

**Tabs — label vs key.** The key is what persists and restores; the label is
cosmetic and has changed. Do not rename keys.

| key        | label     | what it is |
|------------|-----------|------------|
| `today`    | TODAY     | today's doses, tick / skip / add |
| `overview` | SCHEDULE  | the calendar, and nothing else |
| `stock`    | STOCK     | counts, vial sizes, mix log, import/export |
| `adjust`   | ADJUST    | Protocol info + AI review + bloods |
| `order`    | ORDER     | Tong cart |
| `bloods`   | BLOODS    | blood panels |

`overview` carries the label SCHEDULE since v4.9.263. The key stayed so his
persisted tab and every restore path still resolve.

**Not yours:** `blab*` / WOD (Training), `nut*` (Nutrition), auth and profile
plumbing (PM). A harness guard fails if the peptide block references either
prefix.

---

## 2. STATE SHAPE

`localStorage['peptide_v1_{uid}']`, mirrored to `profiles.peptide_state`.

```
stacks[]           the protocol — one entry per compound
checked{iso:[id]}  doses ticked
skipped{iso:[id]}  doses DELIBERATELY declined  (v4.9.259)
extra{iso:[{compoundId,dose,at}]}  doses added by hand  (v4.9.260)
phases[]           phases he built in the app     (v4.9.258)
activePhase        id of the phase last applied
historyConfirmed   readiness gate, half 2
bloods[]           blood panels — NEVER mirrored to the cloud
notes[] cart[] advice settings
```

### Stack fields

Scheduling — `_pepStackDueOn` reads these, in this precedence:

```
dates[]        explicit ISO dates. If present these ARE the schedule.
endDate        no doses after it, whatever the rule says
periods[]      [{from,to}] several active windows for ONE compound
intervalDays   every N days from startDate (Reta = 6, rotates the week)
freq           string, see below
cycleWeeks / offWeeks / continuous
```

`freq` understands: `daily`, `eod`, `weekly`, `2x/week`, `3x/week`,
`mon/wed/fri`, `wed`+`sat`, `6 day` (Monday off), `every 5 day`,
`20 consecutive nights`, `10 day`, `as needed`, and any single weekday name
(`mon`, `tue`…) — the last added v4.9.263 for TB-500 Monday-only.

Dosing and stock:

```
dose            flat dose
doseSteps[]     [{fromDay,dose}] titration; last step reached wins  (v4.9.257)
vialMg waterMl  the PLAN's reconstitution
actualVialMg    override for a differently-sized vial received
openVialMg openWaterMl  what he ACTUALLY mixed into the open vial  (v4.9.256)
openedDate      when, for shelf life
openUsedAmt     amount drawn from the open vial, in mg (or units)   (v4.9.249)
openDosesUsed   legacy count, kept for the edit sheet only
sealedVials, onOrder, arrivalDate, onOrderVials, onOrderVialMg
stockCounted    he has physically counted this one
status          instock | pipeline | onorder | complete
```

---

## 3. FOUR INVARIANTS THAT COST REAL DOSES WHEN BROKEN

Each of these was a shipped bug. They are not style preferences.

**1. Consumption is MEASURED, not counted.** `openUsedAmt` holds the amount
drawn. A count of doses is only meaningful beside the dose it was counted at, so
counting them means a titration silently rewrites history — three 50mg doses
became "300mg used" the moment he stepped to 100mg. Fixed v4.9.249.

**2. The open vial is a fact; the plan is an intention.** `_pepLiveRecon` returns
the mixed vial when one is open, the plan otherwise. Editing the plan must not
restate the strength of a vial already dissolved. Fixed v4.9.256.

**3. A guessed vial size must never look like a measured one.** `_pepRecon`
returns `source`; `_pepReconAssumed` flags a library default; every display
marks it. Six wrong defaults were dangerous rather than merely wrong because
nothing said the number rested on an assumption. Fixed v4.9.245 / .250.

**4. STOCK MOVES ON A MAKE-UP AND AT NO OTHER TIME.** Jon's ruling, 2026-09-05:
"vials are considered full until he explicitly marks one as made up. Don't
auto-deduct stock based on protocol doses." `pepLogMakeUp` is the ONLY thing
that changes `sealedVials`. Ticking a dose still advances `openUsedAmt` inside a
vial he has actually mixed — that is the v4.9.249 invariant and it is not
"stock" — but it must never open a vial, close one, or touch the count.

> **IF YOU SEE THAT TICKING A DOSE DOES NOT DECREMENT STOCK, THAT IS THE
> FEATURE.** It looks exactly like a bug and it is the thing a future session is
> most likely to "fix". Before .300 the app opened a sealed vial the moment a
> dose was ticked with none open, stamping the mix from the PLAN — inventing a
> reconstitution he had never performed, at the unchecked library volume that
> v4.9.278 exists to withhold.

`pepLogMakeUp` deducts on any make-up dated a NEW day, and not on a same-day
re-save. The day is the only evidence available to tell "I mixed the next vial"
from "I am correcting what I just recorded"; deducting unconditionally eats a
vial every time he fixes a typo, and the old `!openedDate` guard meant stock
moved once and then never again.

---

## 4. WHAT THE APP DOES NOW (all shipped, all tested)

- **Phase library** — Phase 2 lives in `_PEP_PHASES` as code. `pepApplyPhase()`
  installs it in one tap; `pepSavePhase()` keeps the current protocol as a new
  phase. Both go through `_pepValidateImport`, so there is ONE gate and no way in
  that skips it.
- **Titration** — `_pepDoseOn(stack,c,dayNum)`. Today and the calendar announce
  the change on the first DOSING day at or after the step, not its calendar day.
- **Make-up log** — `pepLogMakeUp()` records vial + water actually used.
- **Skip** — `pepSkipDose()`. A skipped day leaves the adherence DENOMINATOR; it
  is not a miss.
- **Add a dose** — `pepAddExtraDose()` on TODAY and on the main-screen tile.
  Appears with its draw-up, ticks, and comes out of the vial. Undo returns stock.
- **Compound panels** — ADJUST → tap a compound → make-up, dose, draw, doses per
  vial, editable vial and water. Editing maps through everything because one
  compound is one stack.
- **Calendar** — SCHEDULE, day by day, compounds with dose AND units.
- **Make-up required** (v4.9.278) — no unit count off a BAC volume nobody has
  checked. Cleared by a logged make-up, by the compound panel (which stamps
  `waterConfirmedAt`), or by `_PEP_CONFIRMED`. NOT by the edit sheet.
- **Not now** (v4.9.300) — dismisses the note without claiming a vial was mixed.
  `needsMakeUp` stays true, so the units stay withheld; a later make-up clears
  the dismissal so the next vial asks again.
- **Made up today** (v4.9.300/.302) — on each TODAY row, and on "+ Made up a
  vial" for ANY compound in the protocol, including ones with nothing due that
  day. One tap where the volume is known; the sheet where it is not. It must
  never mix silently at the library figure.

---

## 5. WHERE THE GATE IS AND WHY IT MOVED

`_pepGateCard` lives on **ADJUST**, with the forecast it protects. SCHEDULE is
never gated.

The line is what a thing CLAIMS. A forecast asserts he has stock and needs the
count to be true. A calendar states the plan — true whether or not anything is
counted, and the thing he reads to know what to count. Gating it inverted the
dependency and made the calendar unreachable the moment he applied a phase
(applying clears `historyConfirmed`, correctly). Fixed v4.9.262.

---

## 6. OPEN — NOT DONE, NEEDS JON

1. **Five vial sizes unconfirmed.** Ipamorelin, TA-1, GHK-Cu, NAD+, TB-500 are
   still PDF-derived. That document has been **wrong twice** (RT30 "+5mL" the
   vial cannot hold; BPC-157 1mL when he uses 2mL — which shipped a HALF DOSE
   from .236 to .250). Do not "correct" a value marked CONFIRMED BY JON back
   toward the document.
2. **Photo scanner untested on a real report.** Vision passthrough is proven
   (PM, against the live worker). His end is not. Real panel due ~week of 8 Sep.
3. **Stock counts likely read high.** Until .261 the main Today tile ticked doses
   without decrementing. Tell him to physically recount.
4. **Blood data leaves by two doors.** `_pepCloudPayload` strips bloods from the
   Supabase mirror; `_pepBuildContext` sends `latest_bloods` and
   `pepExtractMarkers` sends the PHOTO to the coach worker, whose source is not
   in this repo. **Neither is a bug** — both are features he asked for. He was
   told and has not objected. The egress is pinned at 2 worker calls and 9
   context fields; adding either fails the harness deliberately.

---

## 7. TRAPS — EVERY ONE OF THESE COST A REAL BUG TODAY

- **A pin whose LABEL claims behaviour is redundant or lying.** A pin can only
  assert text exists. Found three: `_pepGetDoses` "is date-parameterised",
  `_pepAdherence` "14-day", the mirror's "inspects res" — all zero coverage.
- **Narrowing a needle is not a safe refactor.** It can remove protection
  somewhere else. My own sweep of 18 pins stripped the `_pepAdherence` guard.
- **A negative that cannot fail early asserts nothing.** `read(x) || {}` turns
  absent into empty, and empty satisfies every "does not contain". My pathology
  assertion passed whether or not the scrub worked. Put a POSITIVE control first.
- **A probe that fails to match reports "nothing wrong" in the same words as a
  probe that worked.** Three false cleans today. Feed the probe a known-bad case.
- **Fix the second instance, leave the first.** Four times. Proximity does not
  help — mine were two lines apart.
- **A test helper that ignores its caller reads exactly like a product bug.**
- **`git checkout <file>` destroyed uncommitted work three times.** Copy aside.
  Never `git stash` — the stack is shared across worktrees.

---

## 8. GATES

```
node runtime_check.mjs      every block parses and its top level runs
node harness.mjs            source assertions
node functional_check.mjs   calls the real functions, 4 domains
node version_check.mjs      reads the STAGED file, not the working tree
```

Deliberately no assertion counts here. I wrote them, and they were stale within
the minute — another domain pushed while this file was being saved. A number
that decays that fast is a thing you check, not a thing you record.

All four, unpiped, before every push. `version_check` compares against
origin/main and refuses a collision — three domains ship concurrently and the
number moves under you.

---

*Verified against origin/main at v4.9.263, 2026-09-01. Peptides domain.*

> **v4.9.443 (21 Nov, from the Training chat at Jon's request) — BLOCKS: time-boxed changes built in the app.**
> Jon: "Can I make the peptide plan built in and smart and not from a file? I need to add a recovery phase in to
> the BPC and tb500 - not just maintenance - have the calf thing and right pec need to heal". He chose: build in
> the app, auto-switch back, stock check, tie to injuries — "all of the above integrated". Doses: he asked if
> research gives one; it does not (BPC-157: three small uncontrolled human pilots; no established human dose), so
> he said "the loading phase will work" = his library's own TB-500 note ("Loading 2mg 2x/wk"). BPC unchanged
> (0.5 mg daily — no other figure in his protocol). 4 weeks.
> Model: `stack.blocks = [{id,name,from,to,dose,days}]` ("daily" or weekday numbers). `_pepStackDueOn` checks
> `_pepBlockOn` first (inside the window the block's days ARE the schedule); `_pepDoseOn` returns the block dose
> for a dayNum inside it. Every reader (Today, calendar, forecast, adherence) agrees; outside the window the base
> plan is back with no switch. `ps.blockMeta` = name/reason/dates/items for the screen. `pepApplyPhase` carries
> `blocks` (VIAL list). API: `pepSaveBlock(def)` (validates, replaces same id), `pepEndBlock(id)` (ends
> yesterday; a not-yet-started block is removed), `_pepBlockStock` (simulator over the window → "runs out
> before the block ends"), `pepOpenBlockBuilder` (MY PEPTIDES → Blocks card → + New block: name, why, start,
> weeks, per compound dose + days). Seed `_pepSeedRecovery1121` (Jon's UID only, once): Recovery, calf + right
> pec, Mon 23 Nov – Sun 20 Dec, TB-500 2 mg Mon + Thu, BPC-157 0.5 mg daily. Archive after 20 Dec.
> Limits: `_pepSimulate` sizes vials from the stack's base dose, so a block that CHANGES the dose forecasts
> stock at the base dose (TB-500 recovery keeps 2 mg, so exact). "Tie to training" is the reason text only —
> no link to the Draft calf weeks yet (peptide code must not reference blab*). Tests: BLOCK, BLOCK seed 1121.
> Harness keyboard-safe count 8 → 9.
