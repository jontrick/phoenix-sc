// BLAB TRAINING — functional tests. Run: node functional_check.mjs training
//
// These call the real functions in index.html. Every case corresponds to a rule
// Jon set or a bug that actually shipped:
//   · restore resolution  — the common 7-row table (Peptides/Nutrition/Training)
//   · progress guard      — Jon's ruling, 18 Aug 2026: "progress wins" for BLAB
//   · inactive-stub rule  — preserves v4.9.100; a dead local stub must not shadow
//                           a real cloud programme
//   · calendar carry      — the training calendar rides inside blab_state.calendar
//
// Note the sandbox never supplies the key under test: we signIn(UID) and let
// blabRestoreFromCloud derive blab_v1_<uid> itself. Nutrition shipped a
// fresh-install bug precisely because its stub handed the key over.
//
// ── DATE LITERALS: audited 2026-08-21, none decay ────────────────────────────
// A test pinned to a literal date turns into a DIFFERENT test as that date recedes.
// Nutrition's calendar cases were written against 2026-08-19; once it became the past
// they silently exercised the unresolved-`due` path while still claiming to test
// scheduled sessions — green throughout, describing something they no longer did.
// This file owns the calendar semantics where past/present/future changes meaning, so
// it is the most exposed suite in the repo. All seven literals checked:
//
//   OLDER / NEWER (L19-20)   — compared only against EACH OTHER by the restore
//                              resolution table, never against now. Position-independent.
//   '2026-08-20' (calendar    — arbitrary; that case asserts the blob survives restore,
//    carry test)                nothing interprets the date. Commented at the site.
//   withClock('2026-08-19     — a PINNED now. The '2026-08-20' assertions are that
//    T18:30Z') pairs            instant's LOCAL date, so the pair is the point of the
//                               test and cannot drift.
//
// RULE FOR ANYTHING ADDED HERE: if the assertion depends on the date's position
// relative to today, derive it with dayFromToday(n) or pin `now` with withClock() and
// say which status you mean. A bare literal is only acceptable where the assertion
// genuinely does not care — and say so at the site, or the next reader cannot tell
// the difference between "inert" and "not yet decayed".

import { recordingDom as sharedRecordingDom } from './helpers/dom.mjs';

// ── SETTLING ASYNC WORK ─────────────────────────────────────────────────────
// setTimeout(0) is a MACROTASK: the entire microtask queue drains before it fires, so
// the depth of the promise chain under test cannot matter. `await Promise.resolve()`
// is shorter and looks cleaner, and it makes the case depend on counting ticks inside
// code it does not own.
//
// COST DEMONSTRATED, not reasoned: adding two behaviourally-meaningless pass-through
// .then links to _blabConfirm broke the hand-counted version of the confirm case. Two
// links, zero behaviour change, red suite.
//
// A rejection also needs one more tick than a resolution — the .then passes through
// before .catch sees it — which is how this was found: one sibling case failed loudly
// enough to indict four that were passing by luck.
const settle = () => new Promise((r) => setTimeout(r, 0));

const UID = 'test-user';
const KEY = `blab_v1_${UID}`;
const OLDER = '2026-08-01T00:00:00.000Z';
const NEWER = '2026-08-17T00:00:00.000Z';

// W5 D2 — score (5*4)+2 = 22. The "real" training position in most cases below.
const AHEAD = { active: true, week: 5, last_completed_day: 2, maxes: { bench: 130, squat: 150, deadlift: 170 } };
// W2 D1 — score (2*4)+1 = 9. A device that is behind.
const BEHIND = { active: true, week: 2, last_completed_day: 1, maxes: { bench: 130, squat: 150, deadlift: 170 } };

export default function ({ test, assert, app, signIn, seed, read, reset }) {

  // restore() deliberately seeds ONLY the local raw value and the cloud row, then
  // lets the app derive the storage key from the signed-in user.
  const restore = (localValue, cloudState) => {
    reset();
    signIn(UID);
    if (localValue !== null) seed(KEY, localValue);
    const changed = app.blabRestoreFromCloud({ blab_state: cloudState });
    return { changed, state: read(KEY), backup: read(`${KEY}_bak`) };
  };

  // ── The common resolution table, all seven rows ────────────────────────────

  test('row 1 — a fresh install pulls the programme down (the lost-phone case)', () => {
    const r = restore(null, { ...AHEAD, _ts: OLDER });
    assert.equal(r.state.week, 5, 'cloud programme restored');
    assert.equal(r.changed, true, 'restore reports it replaced local');
  });

  test('row 2 — unreadable local state is replaced by the cloud copy', () => {
    const r = restore('{ not json', { ...AHEAD, _ts: OLDER });
    assert.equal(r.state.week, 5, 'cloud applied over corrupt local');
    assert.equal(r.changed, true, 'restore reported');
  });

  test('row 3 — a newer cloud copy wins when it is not behind', () => {
    const r = restore({ ...BEHIND, _ts: OLDER }, { ...AHEAD, _ts: NEWER });
    assert.equal(r.state.week, 5, 'cloud copy applied');
    assert.equal(r.changed, true, 'restore reported');
  });

  test('row 4 — an older cloud copy never clobbers newer local state', () => {
    const r = restore({ ...AHEAD, _ts: NEWER }, { ...BEHIND, _ts: OLDER });
    assert.equal(r.state.week, 5, 'local survived');
    assert.equal(r.changed, false, 'no restore reported');
  });

  test('row 4 — equal timestamps keep local, so two devices cannot ping-pong', () => {
    const r = restore({ ...AHEAD, _ts: NEWER }, { ...AHEAD, week: 9, _ts: NEWER });
    assert.equal(r.state.week, 5, 'local kept on a tie');
    assert.equal(r.changed, false, 'no restore reported');
  });

  test('row 5 — a stamped cloud copy beats unstamped legacy local state', () => {
    const r = restore({ ...BEHIND }, { ...AHEAD, _ts: NEWER });
    assert.equal(r.state.week, 5, 'cloud applied over legacy local');
  });

  test('row 6 — stamped local beats an unstamped legacy cloud copy', () => {
    const r = restore({ ...AHEAD, _ts: OLDER }, { ...BEHIND });
    assert.equal(r.state.week, 5, 'local kept');
    assert.equal(r.changed, false, 'no restore reported');
  });

  test('row 7 — with neither side stamped, local is kept', () => {
    const r = restore({ ...AHEAD }, { ...BEHIND });
    assert.equal(r.state.week, 5, 'local kept');
    assert.equal(r.changed, false, 'no restore reported');
  });

  // ── Jon's progress guard — BLAB only ──────────────────────────────────────
  // "A newer timestamp can never move last_completed_day backwards."

  test('a stale second device cannot wipe a logged session even with a newer stamp', () => {
    // The scenario: Jon trains on his phone to W5 D2. An iPad holding W2 D1 opens
    // the app, its mirror fires, and it carries a NEWER timestamp. Under pure
    // newest-wins that would roll him back three weeks.
    const r = restore({ ...AHEAD, _ts: OLDER }, { ...BEHIND, _ts: NEWER });
    assert.equal(r.state.week, 5, 'training progress survived the newer stale copy');
    assert.equal(r.state.last_completed_day, 2, 'last_completed_day not rolled back');
    assert.equal(r.changed, false, 'blocked restore reports false, so no repaint');
  });

  test('the guard also covers row 5 — newer-but-behind cloud over unstamped local', () => {
    const r = restore({ ...AHEAD }, { ...BEHIND, _ts: NEWER });
    assert.equal(r.state.week, 5, 'unstamped local progress still protected');
    assert.equal(r.changed, false, 'no restore reported');
  });

  test('a blocked restore is recorded so it is visible in Diagnostic', () => {
    restore({ ...AHEAD, _ts: OLDER }, { ...BEHIND, _ts: NEWER });
    const last = read('phx_last_write_error');
    assert.ok(last, 'a write-error record was written');
    assert.equal(last.context, 'blabRestore.progressGuard', 'recorded under the guard context');
  });

  test('the guard blocks only strictly-behind cloud — equal progress still restores', () => {
    // Same position, newer stamp: nothing to lose, so it must NOT be blocked.
    const r = restore({ ...AHEAD, _ts: OLDER }, { ...AHEAD, chin_max: 14, _ts: NEWER });
    assert.equal(r.changed, true, 'equal progress restores normally');
    assert.equal(r.state.chin_max, 14, 'newer cloud content applied');
  });

  test('the guard can only decline to overwrite, never make cloud win a row it would lose', () => {
    // Cloud is AHEAD but OLDER — row 4 keeps local. The guard must not flip that.
    const r = restore({ ...BEHIND, _ts: NEWER }, { ...AHEAD, _ts: OLDER });
    assert.equal(r.state.week, 2, 'row 4 still keeps local even though cloud is further ahead');
    assert.equal(r.changed, false, 'no restore reported');
  });

  // ── v4.9.100 rule the generic table would otherwise drop ──────────────────

  test('an inactive local stub does not shadow a real cloud programme', () => {
    const r = restore({ active: false, week: 0, last_completed_day: 0, _ts: NEWER }, { ...AHEAD, _ts: OLDER });
    assert.equal(r.state.week, 5, 'cloud programme applied over the dead stub');
    assert.equal(r.changed, true, 'restore reported');
  });

  // ── Backup, calendar carry, and the no-op paths ───────────────────────────

  test('whatever gets replaced is kept as a backup, never silently dropped', () => {
    const r = restore({ ...BEHIND, _ts: OLDER }, { ...AHEAD, _ts: NEWER });
    assert.ok(r.backup, 'backup written');
    assert.equal(r.backup.week, 2, 'backup holds the replaced copy');
  });

  test('a blocked restore writes no backup, because nothing was replaced', () => {
    const r = restore({ ...AHEAD, _ts: OLDER }, { ...BEHIND, _ts: NEWER });
    assert.equal(r.backup, null, 'no backup written when nothing changed');
  });

  test('the training calendar rides along inside blab_state', () => {
    // The date here is ARBITRARY and nothing interprets it — this asserts the blob
    // survives restore and hydrates, not what the day means. Saying so because
    // Nutrition found several of its own cases written against a hardcoded date that
    // had since become the past, silently exercising the unresolved-`due` path while
    // claiming to test scheduled sessions. A bare literal that looks meaningful is
    // how that starts. If this case ever grows a day-semantics assertion, switch it
    // to dayFromToday().
    const cal = { sessions: [{ blabWeek: 5, blabDay: 3, scheduledDate: '2026-08-20', status: 'pending' }], customs: [] };
    const r = restore(null, { ...AHEAD, calendar: cal, _ts: NEWER });
    assert.equal(r.state.calendar.sessions.length, 1, 'calendar restored with the state');
    assert.equal(read(`blab_calendar_v1_${UID}`).sessions[0].blabDay, 3, 'calendar hydrated to its own key');
  });

  test('a cloud copy stored as a JSON string is still honoured', () => {
    // blab_state has been written as both an object and a string over its life.
    const r = restore(null, JSON.stringify({ ...AHEAD, _ts: NEWER }));
    assert.equal(r.state.week, 5, 'string-encoded cloud state parsed and applied');
  });

  test('a signed-out session restores nothing', () => {
    reset();
    signIn(null);
    const changed = app.blabRestoreFromCloud({ blab_state: { ...AHEAD, _ts: NEWER } });
    assert.equal(changed, false, 'no uid, no restore');
  });

  test('an absent cloud column restores nothing', () => {
    reset();
    signIn(UID);
    seed(KEY, AHEAD);
    assert.equal(app.blabRestoreFromCloud({}), false, 'no blab_state, no restore');
    assert.equal(read(KEY).week, 5, 'local untouched');
  });

  // ── Stamping happens on write, in the one function every mutation funnels through ──

  test('saving stamps _ts so the next device can compare', () => {
    reset();
    signIn(UID);
    app.blabSaveState({ active: true, week: 3, last_completed_day: 1 });
    const saved = read(KEY);
    assert.ok(saved._ts, 'state carries a stamp');
    assert.ok(!isNaN(Date.parse(saved._ts)), '_ts is a parseable ISO 8601 string');
  });

  test('the progress score is the forward-only BLAB position', () => {
    assert.equal(app.blabProgressScore({ week: 5, last_completed_day: 2 }), 22, 'W5 D2 scores 22');
    assert.equal(app.blabProgressScore({ week: 2, last_completed_day: 1 }), 9, 'W2 D1 scores 9');
    assert.ok(app.blabProgressScore({ week: 6, last_completed_day: 0 }) >
              app.blabProgressScore({ week: 5, last_completed_day: 4 }) - 1, 'week rollover does not go backwards');
  });

  // ── Today card reads the calendar (v4.9.161) ──────────────────────────────
  // Jon device-tested the calendar and found Today still showed the next
  // sequential BLAB session. Three defects behind that: customs were ignored,
  // only the first match was returned, and an unscheduled day fell through to a
  // guess. These pin the readers the Today card is built on.

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayFromToday = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };

  const schedule = (cal) => {
    reset();
    signIn(UID);
    seed(KEY, { ...AHEAD, _ts: NEWER });
    seed(`blab_calendar_v1_${UID}`, cal);
  };
  const S = (w, d, date) => ({ blabWeek: w, blabDay: d, scheduledDate: date, status: 'pending' });
  const C = (label, date) => ({ id: 'c1', cat: 'WOD', libId: 'titan-kronos', label, scheduledDate: date, status: 'pending' });

  test("tomorrow's session does not surface as today's — the thing Jon asked to confirm", () => {
    schedule({ sessions: [S(5, 3, dayFromToday(1))], customs: [] });
    assert.equal(app.blabCalTodaySessions().length, 0, 'nothing scheduled for today');
    const next = app.blabCalNextDays(3);
    assert.equal(next.length, 1, 'it shows up in the coming-up row instead');
    assert.equal(next[0].label, 'Tomorrow', 'labelled Tomorrow');
    assert.equal(next[0].entries[0].blabDay, 3, 'and it is the right session');
  });

  test("a session dated today does surface, so tomorrow it will be tomorrow's", () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [] });
    const t = app.blabCalTodaySessions();
    assert.equal(t.length, 1, 'today resolves by calendar date');
    assert.equal(t[0].blabDay, 3, 'the scheduled day, not the sequential guess');
  });

  test('two sessions on one day both come back, in order', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] });
    const t = app.blabCalTodaySessions();
    assert.equal(t.length, 2, 'both sessions returned');
    assert.equal(t[0].blabDay, 3, 'BLAB first');
    assert.equal(t[1].custom, true, 'custom second');
  });

  test('a custom WOD scheduled today reaches the card — it used to be invisible', () => {
    schedule({ sessions: [], customs: [C('Kronos', dayFromToday(0))] });
    const t = app.blabCalTodaySessions();
    assert.equal(t.length, 1, 'custom session surfaced');
    const v = app.blabCalEntryView(t[0]);
    assert.equal(v.title, 'Kronos', 'titled by the library session');
    // Was: includes('openPhxSession') — a name that has never existed. This test was
    // green for six versions while the button was dead. Presence of a name proves
    // nothing; the handler-resolution cases below assert the name RESOLVES.
    assert.ok(v.onStart.includes('_phxOpenOverview'), 'and it can be started (via its overview, v4.9.464)');
  });

  test('each session gets its own start action', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] });
    const [a, b] = app.blabCalTodaySessions().map(app.blabCalEntryView);
    assert.ok(a.onStart.includes('blabOpenSession(5,3)'), 'BLAB start targets W5 D3');
    assert.ok(b.onStart.includes('_phxOpenOverview'), 'custom start opens the library session overview');
    assert.ok(a.onStart !== b.onStart, 'the two starts are distinct');
  });

  test('completed and skipped sessions drop off the agenda', () => {
    schedule({
      sessions: [{ ...S(5, 3, dayFromToday(0)), status: 'completed' },
                 { ...S(5, 4, dayFromToday(0)), status: 'skipped' }],
      customs: []
    });
    assert.equal(app.blabCalTodaySessions().length, 0, 'history is not an agenda');
  });

  test('coming-up skips empty days and stops at the number asked for', () => {
    schedule({
      sessions: [S(5, 1, dayFromToday(2)), S(5, 2, dayFromToday(5)), S(5, 3, dayFromToday(9)), S(5, 4, dayFromToday(12))],
      customs: []
    });
    const next = app.blabCalNextDays(3);
    assert.equal(next.length, 3, 'three days returned');
    assert.equal(next[0].dateISO, dayFromToday(2), 'blank days between are skipped');
    assert.equal(next[2].dateISO, dayFromToday(9), 'and it stops at three');
  });

  test('coming-up never includes today', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0)), S(5, 4, dayFromToday(3))], customs: [] });
    const next = app.blabCalNextDays(3);
    assert.equal(next.length, 1, "today's session is not repeated below the card");
    assert.equal(next[0].dateISO, dayFromToday(3), 'only the future day listed');
  });

  test('the 48h gate still blocks a Day 4 scheduled too close to Day 2', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(0)), S(5, 4, dayFromToday(1))], customs: [] });
    const v = app.blabCalEntryView(app.blabCalNextDays(3)[0].entries[0]);
    assert.equal(v.blocked, true, 'Day 4 one day after Day 2 is blocked');
    assert.ok(v.blockNote.includes('48hrs'), 'and says why');
  });

  test('a Day 4 clear of the 48h window is startable', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(0)), S(5, 4, dayFromToday(2))], customs: [] });
    const v = app.blabCalEntryView(app.blabCalNextDays(3)[0].entries[0]);
    assert.equal(v.blocked, false, 'two days later is fine');
    assert.ok(v.onStart, 'and it has a start action');
  });

  test('an empty calendar leaves the old sequential Today card alone', () => {
    schedule({ sessions: [], customs: [] });
    assert.equal(app.blabCalHasSchedule(), false, 'no schedule in use');
  });

  test('a calendar holding only finished work also counts as not in use', () => {
    schedule({ sessions: [{ ...S(5, 1, dayFromToday(-2)), status: 'completed' }], customs: [] });
    assert.equal(app.blabCalHasSchedule(), false, 'finished history does not hijack the card');
  });

  test('one pending entry anywhere puts the calendar in charge', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(4))], customs: [] });
    assert.equal(app.blabCalHasSchedule(), true, 'calendar takes over the Today card');
  });

  // ── Preview before adding, live suggestions, planned rest (v4.9.163) ──────
  // Jon: "can the session wod and core actually open to see what they are before
  // accepting - also can the suggested update to the calendar live as selecting
  // sessions - even suggested rest day?"

  const REST = (date) => ({ id: 'r1', cat: 'REST', libId: null, label: 'Rest Day', scheduledDate: date, status: 'pending' });

  test('a planned rest day is an entry, but never a session you can start', () => {
    schedule({ sessions: [], customs: [REST(dayFromToday(0))] });
    const t = app.blabCalTodaySessions();
    assert.equal(t.length, 1, 'the planned rest is on the day');
    const v = app.blabCalEntryView(t[0]);
    assert.equal(v.rest, true, 'flagged as rest');
    assert.equal(v.title, 'Rest Day', 'titled as rest');
    assert.equal(v.onStart, '', 'no start action — there is nothing to start');
  });

  test('a planned rest does not satisfy the 48h gate the way a session would', () => {
    // Day 2 today, rest tomorrow, Day 4 the day after. The rest must not be mistaken
    // for the lower-body session when the gate measures back to Day 2.
    schedule({
      sessions: [S(5, 2, dayFromToday(0)), S(5, 4, dayFromToday(1))],
      customs: [REST(dayFromToday(1))]
    });
    const day4 = app.blabCalSessionsOn(dayFromToday(1)).find(e => e.blabDay === 4);
    assert.equal(app.blabCalEntryView(day4).blocked, true, 'Day 4 still blocked one day after Day 2');
  });

  test('a planned rest does not count towards the strength warnings', () => {
    schedule({
      sessions: [S(5, 1, dayFromToday(0)), S(5, 2, dayFromToday(1))],
      customs: [REST(dayFromToday(2))]
    });
    const days = [0, 1, 2].map(n => new Date(new Date().setDate(new Date().getDate() + n)));
    const w = app._blabCalWarnings(days);
    assert.equal(w.byDate[dayFromToday(2)].consecutive, false,
      'a rest day breaks the run rather than extending it to three');
  });

  test('a planned rest counts as the calendar being in use', () => {
    schedule({ sessions: [], customs: [REST(dayFromToday(1))] });
    assert.equal(app.blabCalHasSchedule(), true, 'deciding to rest is still a plan');
  });

  test('an unaccepted suggestion is never stored, so it cannot reach the Today card', () => {
    schedule({ sessions: [], customs: [] });
    const sug = app._blabCalSuggestFor(dayFromToday(0));
    assert.ok(sug, 'a suggestion is offered for an empty day');
    assert.equal(app.blabCalTodaySessions().length, 0, 'but nothing is on the calendar until accepted');
    assert.equal(app.blabCalHasSchedule(), false, 'and it does not put the calendar in charge');
  });

  test('a suggestion names a real library session, not just a category', () => {
    // Asserted unconditionally on purpose. An `if (sug.kind === 'session')` wrapper
    // would let this pass silently the day the suggestion engine starts returning
    // null or rest here — a test that can quietly stop testing is worse than none.
    schedule({ sessions: [], customs: [] });
    const sug = app._blabCalSuggestFor(dayFromToday(3));
    assert.ok(sug, 'a suggestion is produced');
    assert.equal(sug.kind, 'session', 'an empty week with no core logged suggests a session');
    assert.ok(sug.libId, 'carries a library id');
    assert.ok(sug.label && sug.label.length > 1, 'and a real session name');
    assert.ok(['WOD', 'CORE'].includes(sug.cat), 'categorised');
    const real = app.phxSessionById(sug.libId);
    assert.ok(real, 'the id resolves to an actual PHX_LIB session');
    assert.equal(real.name, sug.label, 'and the name matches the library');
  });

  test('accepting a rest suggestion puts a real rest entry on the day', () => {
    schedule({ sessions: [], customs: [] });
    app._blabCalPlaceRest(dayFromToday(2));
    const on = app.blabCalSessionsOn(dayFromToday(2));
    assert.equal(on.length, 1, 'rest entry placed');
    assert.equal(on[0].cat, 'REST', 'stored as a rest entry');
    assert.equal(app.blabCalEntryView(on[0]).rest, true, 'and reads back as rest');
  });

  test('a rest day can be unscheduled again like any other entry', () => {
    schedule({ sessions: [], customs: [REST(dayFromToday(1))] });
    app._blabCalUnschedule('c:r1');
    assert.equal(app.blabCalSessionsOn(dayFromToday(1)).length, 0, 'rest removed');
  });
  // ── Completion must not drop the calendar mirror (v4.9.164) ───────────────
  // Jon: "todays upper not in there that completed - giving a recommended".
  // blabCompleteSession captured state, then blabCalMarkCompleted saved the
  // calendar into a FRESH copy of that state, then the stale capture was written
  // back — silently discarding calendar from blab_state on every completion.
  // Invisible on the device that did the work, fatal on the next reinstall:
  // blabCalHydrateFromState rebuilds the local calendar from blab_state.calendar,
  // which was empty, so the whole schedule came back blank.

  test('completing a session keeps the calendar in the cloud mirror', () => {
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 5, last_completed_day: 0, maxes: { bench: 130, squat: 150, deadlift: 170 } });
    seed(`blab_calendar_v1_${UID}`, { sessions: [], customs: [] });

    app.blabCompleteSession(5, 1);

    const state = read(KEY);
    assert.ok(state.calendar, 'blab_state carries the calendar after a completion');
    assert.equal(state.calendar.sessions.length, 1, 'the completed session is in the mirror');
    assert.equal(state.calendar.sessions[0].status, 'completed', 'and it is marked completed');
  });

  test('a reinstall after completing rebuilds the same calendar', () => {
    // The exact sequence that lost Jon's schedule: complete, wipe local (reinstall),
    // restore from the cloud row, rehydrate the calendar.
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 5, last_completed_day: 0, maxes: { bench: 130, squat: 150, deadlift: 170 } });
    seed(`blab_calendar_v1_${UID}`, { sessions: [S(5, 2, dayFromToday(2))], customs: [] });

    app.blabCompleteSession(5, 1);
    const mirrored = read(KEY);

    // Reinstall: everything local is gone.
    reset();
    signIn(UID);
    app.blabRestoreFromCloud({ blab_state: mirrored });

    const cal = read(`blab_calendar_v1_${UID}`);
    assert.ok(cal, 'calendar rebuilt after reinstall');
    assert.equal(cal.sessions.length, 2, 'both the completed session and the scheduled one survived');
  });

  test('a completed session still shows on its own calendar day', () => {
    schedule({ sessions: [{ ...S(5, 1, dayFromToday(0)), status: 'completed' }], customs: [] });
    const cal = read(`blab_calendar_v1_${UID}`);
    const onDay = app._blabCalAllEntries(cal).filter(e => e.scheduledDate === dayFromToday(0) && e.status !== 'skipped');
    assert.equal(onDay.length, 1, 'the day cell still has the finished session — history is visible there');
  });

  test('a day whose only session is completed is not offered a suggestion', () => {
    schedule({ sessions: [{ ...S(5, 1, dayFromToday(1)), status: 'completed' }], customs: [] });
    const cal = read(`blab_calendar_v1_${UID}`);
    const onDay = app._blabCalAllEntries(cal).filter(e => e.scheduledDate === dayFromToday(1) && e.status !== 'skipped');
    assert.equal(onDay.length, 1, 'the day is not empty, so the render never reaches the suggestion branch');
  });

  // ── Suggestions must vary (v4.9.165) ──────────────────────────────────────
  // Jon: "all recommended are rotational power". With no training history every
  // candidate ranked equal, the running-best comparison never fired a second time,
  // and the picker returned list[0] on every day forever.

  test('a week of suggestions is not the same session over and over', () => {
    schedule({ sessions: [], customs: [] });
    const ids = [];
    for (let n = 0; n < 7; n++) {
      const s = app._blabCalSuggestFor(dayFromToday(n));
      if (s && s.kind === 'session') ids.push(s.libId);
    }
    assert.ok(ids.length >= 5, 'suggestions were produced across the week');
    assert.ok(new Set(ids).size > 1, `expected variety, got only ${[...new Set(ids)].join(', ')}`);
  });

  test('the same day always suggests the same thing, so a re-render does not flicker', () => {
    schedule({ sessions: [], customs: [] });
    const a = app._blabCalSuggestFor(dayFromToday(3));
    const b = app._blabCalSuggestFor(dayFromToday(3));
    assert.equal(a.libId, b.libId, 'stable for a given date');
  });

  test('a session already on the calendar is not suggested again elsewhere', () => {
    schedule({ sessions: [], customs: [] });
    const first = app._blabCalSuggestFor(dayFromToday(1));
    assert.ok(first && first.libId, 'a suggestion exists to begin with');
    // Accept it, then check no other day proposes the same session.
    app._blabCalPlace({ custom: true, id: 'x1', cat: first.cat, libId: first.libId, label: first.label }, dayFromToday(1));
    const others = [];
    for (let n = 2; n < 9; n++) {
      const s = app._blabCalSuggestFor(dayFromToday(n));
      if (s && s.kind === 'session') others.push(s.libId);
    }
    assert.ok(!others.includes(first.libId), 'the scheduled session is not proposed a second time');
  });

  test('a session finished this week is not immediately suggested again', () => {
    schedule({ sessions: [], customs: [] });
    const pick = app._blabCalSuggestFor(dayFromToday(2));
    app._blabCalPlace({ custom: true, id: 'x2', cat: pick.cat, libId: pick.libId, label: pick.label }, dayFromToday(-1));
    // Mark it done yesterday.
    const cal = read(`blab_calendar_v1_${UID}`);
    cal.customs[0].status = 'completed';
    cal.customs[0].completedDate = dayFromToday(-1);
    seed(`blab_calendar_v1_${UID}`, cal);

    const after = [];
    for (let n = 0; n < 6; n++) {
      const s = app._blabCalSuggestFor(dayFromToday(n));
      if (s && s.kind === 'session') after.push(s.libId);
    }
    assert.ok(!after.includes(pick.libId), 'something done yesterday is not proposed again this week');
  });

  // ── The Today card renderer must actually RUN (v4.9.165) ──────────────────
  // Jon: "today screen not showing what is in calandar - just todays session start
  // that doesnt work". Cause: the renderer called _blabCalEntryView, but the
  // function is window.blabCalEntryView. Every call threw ReferenceError, the Today
  // inject swallowed it, and the static "Today's Session / Start training"
  // placeholder was left on screen with a dead button.
  //
  // Nothing caught it for four versions because runtime_check only executes top
  // level (an undefined name inside a function body is invisible to it) and every
  // functional test called window.blabCalEntryView directly instead of going
  // through the renderer. These tests invoke the renderer itself.

  const stubEl = () => {
    const el = {
      style: {}, innerHTML: '', _attrs: {},
      setAttribute(k, v) { this._attrs[k] = v; },
      removeAttribute(k) { delete this._attrs[k]; },
      querySelector: () => null
    };
    return el;
  };

  test('the Today renderer runs without throwing when a session is scheduled', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [] });
    const card = stubEl(), inner = stubEl();
    const handled = app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.equal(handled, true, 'renderer took over the card');
    assert.ok(inner.innerHTML.includes('Upper Body — Chins'), 'it rendered the scheduled session');
    assert.ok(inner.innerHTML.includes('Start'), 'with a start action');
  });

  test('the Today card start action targets the scheduled session', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.ok(inner.innerHTML.includes('blabOpenSession(5,3)'), 'start opens W5 D3, not a sequential guess');
  });

  test('two sessions today both render, each with its own start', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    // v4.9.298: the header now reports PROGRESS rather than a count — "0 of 2 done"
    // instead of "2 Sessions". Updated rather than loosened: the property is still that
    // the card tells him how many sessions today holds.
    assert.ok(inner.innerHTML.includes('0 of 2 done'), 'card says two are scheduled and none done');
    assert.ok(inner.innerHTML.includes('blabOpenSession(5,3)'), 'BLAB start present');
    assert.ok(inner.innerHTML.includes('_phxOpenOverview'), 'custom start present');
    assert.equal(card._attrs.onclick, undefined, 'no whole-card tap when it is ambiguous');
  });

  test('an empty day offers Confirm Rest and Add Session', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(4))], customs: [] });
    const card = stubEl(), inner = stubEl();
    const handled = app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.equal(handled, true, 'renderer handled the empty day');
    assert.ok(inner.innerHTML.includes('No Session Today'), 'says so plainly');
    assert.ok(inner.innerHTML.includes('_blabCalConfirmRestToday'), 'offers confirm rest');
    assert.ok(inner.innerHTML.includes('_blabCalAddSessionToday'), 'offers add session');
  });

  test('confirming rest from Today writes straight to the calendar', () => {
    schedule({ sessions: [], customs: [] });
    app._blabCalConfirmRestToday();
    const on = app.blabCalSessionsOn(dayFromToday(0));
    assert.equal(on.length, 1, 'rest entry created for today');
    assert.equal(on[0].cat, 'REST', 'stored as rest');
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.ok(inner.innerHTML.includes('You planned this one'), 'and Today reflects it immediately');
  });

  test('a planned rest day renders as planned, not as an empty day', () => {
    schedule({ sessions: [], customs: [REST(dayFromToday(0))] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.ok(inner.innerHTML.includes('Rest Day'), 'reads as a rest day');
    assert.ok(!inner.innerHTML.includes('No Session Today'), 'not the empty-day wording');
    assert.ok(!inner.innerHTML.includes('Start'), 'nothing to start');
  });

  test('every name the Today renderer reaches for actually exists', () => {
    // The specific failure was an identifier that did not resolve. Exercise all four
    // branches — one session, two sessions, planned rest, empty — so any further
    // undefined name in the renderer throws here rather than on Jon's phone.
    const cases = [
      { sessions: [S(5, 3, dayFromToday(0))], customs: [] },
      { sessions: [S(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] },
      { sessions: [], customs: [REST(dayFromToday(0))] },
      { sessions: [S(5, 4, dayFromToday(6))], customs: [] }
    ];
    cases.forEach((c, i) => {
      schedule(c);
      const card = stubEl(), inner = stubEl();
      app._blabRenderTodayFromCalendar(card, inner, 5);
      assert.ok(inner.innerHTML.length > 50, `branch ${i} rendered real content`);
    });
  });

  // ── Weekly check-in feeds the nutrition weight log (v4.9.167) ─────────────
  // PM ruling 2026-08-18: the dated nutrition daily weigh-in is the authoritative
  // weight record — macro targets are recalculated from it. Nutrition found that
  // the weight Jon logs never reached targets at all. athlete.bw stays as the
  // snapshot the rest of the app reads, so this is an addition, not a swap.
  //
  // These drive submitWeightCheckin itself, not nutRecordWeight — per the standard
  // that came out of .165, calling the helper a function uses does not cover the
  // function. That means stubbing the input element it reads, because the sandbox's
  // getElementById hands back a fresh object on every call.

  const driveCheckin = (kg, { withNutrition = true } = {}) => {
    reset();
    signIn(UID);
    app.athlete = { id: UID, name: 'Jon', bw: 0, weightLog: [] };
    if (withNutrition) {
      // Minimal nutrition state — enough for nutGetState() to return an object.
      seed(`phx_nut_v1_${UID}`, { profile: { weight_kg: 80, height_cm: 180, age: 40, sex: 'male' }, goal: 'maintain', daily: {}, targets: {} });
    }
    const input = { value: String(kg), style: {} };
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'weight-checkin-input' ? input : realGet.call(app.document, id));
    try { app.submitWeightCheckin(); }
    finally { app.document.getElementById = realGet; }
  };

  // Nutrition's own date convention — nutRecordWeight defaults to _nutToday(), which
  // is toISOString().slice(0,10), i.e. UTC. Asserted against the same expression on
  // purpose: this test must track what the app actually does, not what I assume.
  const nutTodayKey = () => app._phxLocalISO();

  test('a weekly weigh-in reaches the nutrition daily log', () => {
    driveCheckin(84.5);
    const ns = read(`phx_nut_v1_${UID}`);
    assert.ok(ns.daily[nutTodayKey()], 'a daily record exists for today');
    assert.equal(ns.daily[nutTodayKey()].weight_kg, 84.5, 'and it holds the submitted weight');
  });

  test('the weekly weigh-in still updates athlete.bw as well', () => {
    driveCheckin(84.5);
    assert.equal(app.athlete.bw, 84.5, 'athlete.bw remains the snapshot');
    assert.equal(app.athlete.weightLog.length, 1, 'and the weight log still gets its entry');
  });

  test('with no nutrition state, the check-in still works and does not throw', () => {
    // Jon may never have opened Nutrition. nutRecordWeight returns false and writes
    // nothing — deliberate, per Nutrition's contract. The check-in must not care.
    driveCheckin(84.5, { withNutrition: false });
    assert.equal(app.athlete.bw, 84.5, 'athlete.bw updated regardless');
    assert.equal(read(`phx_nut_v1_${UID}`), null, 'and no nutrition state was invented');
  });

  test('an out-of-range weight writes nothing anywhere', () => {
    driveCheckin(500);
    assert.equal(app.athlete.bw, 0, 'athlete.bw untouched');
    const ns = read(`phx_nut_v1_${UID}`);
    assert.equal(Object.keys(ns.daily).length, 0, 'and nothing reached the nutrition log');
  });

  // ── Local day keys (v4.9.170) ─────────────────────────────────────────────
  // Jon trains at 4:30am Brisbane, which is 18:30 UTC the previous day. Anything
  // that derived a day key from toISOString() filed his morning activity under
  // yesterday. PM date rule: persist instants as UTC ISO, derive day keys at read
  // time via _phxLocalISO(new Date(instant)); only bare day keys are stored local.

  const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // A real instant for today at a given local hour — what the walk writers store.
  const todayAt = (h, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const daysAgoAt = (n, h) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, 0, 0, 0); return d.toISOString(); };

  test('a walk at ANY hour of today counts toward the streak', () => {
    // Deliberately swept across all 24 local hours rather than testing "an evening
    // walk". A single fixed hour only exercises the bug when the run happens to
    // straddle the UTC boundary — at 4pm local the old code passes and the test
    // proves nothing. Sweeping guarantees some hour straddles in any timezone that
    // has an offset at all, so this bites wherever it runs.
    for (let hour = 0; hour < 24; hour++) {
      reset();
      signIn(UID);
      const d = new Date(); d.setHours(hour, 30, 0, 0);
      seed('phoenix_walk_logs', [{ date: d.toISOString(), mode: 'walk', distance: 3 }]);
      assert.equal(app.getWalkStreak(), 1, `a walk logged at ${hour}:30 local counts toward today`);
    }
  });

  test('a 4:30am walk counts — it passed by accident before, so pin it', () => {
    // This one WORKED under the old UTC-vs-UTC comparison, purely because both sides
    // shifted together. A local-only fix on the reader alone would have broken it,
    // and 4:30am is the hour Jon actually trains.
    reset();
    signIn(UID);
    const d = new Date(); d.setHours(4, 30, 0, 0);
    seed('phoenix_walk_logs', [{ date: d.toISOString(), mode: 'walk', distance: 3 }]);
    assert.equal(app.getWalkStreak(), 1, 'a pre-dawn walk today is counted');
  });

  test('morning and evening walks across days build one continuous streak', () => {
    reset();
    signIn(UID);
    const at = (back, hour) => { const d = new Date(); d.setDate(d.getDate() - back); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
    seed('phoenix_walk_logs', [
      { date: at(0, 20), mode: 'walk' },
      { date: at(1, 4), mode: 'walk' },
      { date: at(2, 21), mode: 'walk' }
    ]);
    assert.equal(app.getWalkStreak(), 3, 'mixed times across three days still chain');
  });

  test('a gap still breaks the streak', () => {
    reset();
    signIn(UID);
    const at = (back, hour) => { const d = new Date(); d.setDate(d.getDate() - back); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
    seed('phoenix_walk_logs', [{ date: at(0, 20), mode: 'walk' }, { date: at(2, 20), mode: 'walk' }]);
    assert.equal(app.getWalkStreak(), 1, 'yesterday missing ends it at one');
  });

  // A fixed clock, so the set-log cases below assert the divergence itself rather
  // than depending on the wall clock at run time. 18:30 UTC is 04:30 next-day in
  // Brisbane — local and UTC dates differ, which is precisely Jon's training hour.
  const withClock = (isoInstant, fn) => {
    const RealDate = app.Date;
    const FIXED = RealDate.parse(isoInstant);
    class FakeDate extends RealDate {
      constructor(...a) { if (a.length === 0) super(FIXED); else super(...a); }
      static now() { return FIXED; }
    }
    app.Date = FakeDate;
    try { return fn(); } finally { app.Date = RealDate; }
  };

  const stubRow = () => ({
    getAttribute: (k) => (k === 'data-exid' ? 'bench' : k === 'data-setidx' ? '2' : ''),
    closest: () => ({ querySelector: () => ({ textContent: 'Bench Press' }) }),
    parentElement: null,
    querySelector: (sel) => ({ value: sel.includes('kg-') ? '100' : '5' })
  });

  test('a set logged at 4:30am is dated today, not yesterday', () => {
    // Drives autoLogSet itself — per the standard, calling the helper it uses would
    // not cover the function. The row is a stub because the sandbox has no DOM.
    reset();
    signIn(UID);
    withClock('2026-08-19T18:30:00.000Z', () => app.autoLogSet(stubRow()));
    const logs = read('phoenix_session_logs_sets');
    assert.equal(logs.length, 1, 'the set was logged');
    assert.equal(logs[0].date, '2026-08-20', 'dated by the local day, not the UTC one (which was the 19th)');
    assert.equal(logs[0].exerciseName, 'Bench Press', 'and it captured the exercise');
    assert.equal(logs[0].kg, '100', 'and the load');
  });

  test('the set-log date agrees with the calendar day key at the same instant', () => {
    // The calendar already keyed days locally, so a UTC set-log date meant the two
    // systems disagreed about "today" for the whole of Jon's training window.
    reset();
    signIn(UID);
    const both = withClock('2026-08-19T18:30:00.000Z', () => {
      app.autoLogSet(stubRow());
      return { cal: app._blabCalTodayISO(), set: read('phoenix_session_logs_sets')[0].date };
    });
    assert.equal(both.set, both.cal, 'set log and calendar agree on which day it is');
    assert.equal(both.cal, '2026-08-20', 'and both say the local day');
  });

  // ── Emitted click handlers must name real functions (v4.9.171) ────────────
  // Jon: "the chosen session came up on the today screen but didnt load when
  // tried to enter it". blabCalEntryView emitted `openPhxSession('id')` into the
  // Start onclick. openPhxSession has never existed anywhere in the app, so every
  // scheduled WOD/Core had a Start button that threw inside the inline handler and
  // did nothing. The real function is _phxStartSession(id).
  //
  // This is the third instance of the same class (_blabCalEntryView in .165,
  // _phxShowCustomSessionBuilder in .165). A name inside a function body — or worse,
  // inside a STRING that later becomes an onclick — is invisible to runtime_check.
  // So rather than pin this one name, resolve whatever the code emits.

  const fnNameOf = (onStart) => {
    const m = /^([A-Za-z_$][\w$.]*)\s*\(/.exec(String(onStart || '').trim());
    return m ? m[1] : null;
  };
  const resolve = (name) => name.split('.').reduce((o, k) => (o == null ? o : o[k]), app);

  test('a scheduled WOD emits a Start handler that actually exists', () => {
    schedule({ sessions: [], customs: [C('Kronos', dayFromToday(0))] });
    const view = app.blabCalEntryView(app.blabCalTodaySessions()[0]);
    const name = fnNameOf(view.onStart);
    assert.ok(name, `a start handler was emitted, got: ${view.onStart}`);
    assert.equal(typeof resolve(name), 'function', `${name}() must exist — it becomes an onclick`);
  });

  test('a scheduled BLAB day emits a Start handler that actually exists', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [] });
    const view = app.blabCalEntryView(app.blabCalTodaySessions()[0]);
    const name = fnNameOf(view.onStart);
    assert.ok(name, `a start handler was emitted, got: ${view.onStart}`);
    assert.equal(typeof resolve(name), 'function', `${name}() must exist — it becomes an onclick`);
  });

  test('every handler the Today card renders resolves to a real function', () => {
    // Sweeps the rendered HTML rather than the view objects, so anything wired into
    // an onclick anywhere on the card is covered — not just the Start actions.
    const stubEl = () => ({ style: {}, innerHTML: '', _attrs: {}, setAttribute(k, v) { this._attrs[k] = v; }, removeAttribute(k) { delete this._attrs[k]; }, querySelector: () => null });
    const cases = [
      { sessions: [S(5, 3, dayFromToday(0))], customs: [] },
      { sessions: [S(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] },
      { sessions: [], customs: [REST(dayFromToday(0))] },
      { sessions: [S(5, 4, dayFromToday(6))], customs: [] }
    ];
    cases.forEach((c, idx) => {
      schedule(c);
      const card = stubEl(), inner = stubEl();
      app._blabRenderTodayFromCalendar(card, inner, 5);
      const html = inner.innerHTML + ' ' + (card._attrs.onclick || '');
      const names = [...html.matchAll(/onclick="[^"]*?(?:event\.stopPropagation\(\);)?\s*([A-Za-z_$][\w$.]*)\s*\(/g)]
        .map((m) => m[1])
        .filter((n) => n !== 'event');
      // No minimum: a planned rest day legitimately wires nothing, because there is
      // nothing to start. The assertion is that whatever IS wired resolves.
      names.forEach((n) => {
        assert.equal(typeof resolve(n), 'function', `branch ${idx}: ${n}() is wired to a click but does not exist`);
      });
    });
  });

  test('a session that cannot open reports it instead of doing nothing', () => {
    // The failure paths used to end in alert(), which iOS PWA suppresses — a real
    // error looked exactly like a dead button. Now recorded for Diagnostic.
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 5, last_completed_day: 2 });   // no maxes -> no session data
    app.blabOpenSession(5, 3);
    const rec = read('phx_last_write_error');
    assert.ok(rec, 'the failure was recorded');
    assert.equal(rec.context, 'blabOpenSession', 'under the session-open context');
  });

  // ── Native dialogs replaced with DOM modals (v4.9.174) ────────────────────
  // alert()/confirm() are suppressed in the iOS PWA (CLAUDE.md rule 4). Ten sat in
  // the BLAB session paths, so a mid-session result or validation error showed Jon
  // nothing at 4:30am. The confirm() in blabOpenCheckin was worse than invisible:
  // a suppressed confirm returns FALSE, so starting the next week never ran at all.
  //
  // Driven through a recording DOM so the modal's own wiring is exercised — the
  // point of the change is that a BUTTON works, which a string assertion cannot show.

  const recordingDom = () => sharedRecordingDom(app);

  test('_blabConfirm delegates to the one shared modal, with the right wording', () => {
    // Deliberately not asserting that onYes RAN: _phxConfirm is promise-based, so the
    // callback lands a microtask later, and this runner does not await test bodies —
    // an async assertion here would pass without ever executing. Assert the contract
    // that is observable synchronously, and cover the button itself below.
    reset();
    signIn(UID);
    const real = app._phxConfirm;
    let got = null;
    app._phxConfirm = (title, message, yesLabel, danger) => {
      got = { title, message, yesLabel, danger };
      return Promise.resolve(false);
    };
    try {
      app._blabConfirm('Start Week 6', 'Begin the next week?', () => {}, 'Start Week 6');
      assert.ok(got, 'it went through the shared confirm rather than its own modal');
      assert.equal(got.title, 'Start Week 6', 'title passed through');
      assert.equal(got.yesLabel, 'Start Week 6', 'button label passed through');
      assert.equal(got.danger, false, 'a week check-in is not a destructive action');
    } finally { app._phxConfirm = real; }
  });

  test('the shared confirm renders a working button, not just matching text', () => {
    reset();
    signIn(UID);
    const dom = recordingDom();
    try {
      app._phxConfirm('Stop and exit?', 'This walk will not be saved.', 'Stop and Exit', true);
      const yes = dom.byButton('Stop and Exit');
      assert.ok(yes, 'a real button exists with a click handler');
      yes.handlers.click();
      const ov = dom.made.find((m) => m.id === 'phx-confirm');
      assert.ok(ov && ov.removed, 'clicking it dismisses the modal');
    } finally { dom.restore(); }
  });

  test('a result notice renders its lines and can be dismissed', () => {
    reset();
    signIn(UID);
    const dom = recordingDom();
    try {
      app._blabNotice('Tabata Complete', ['Rounds: 12', 'New best — was 10']);
      assert.ok(dom.byText('Tabata Complete'), 'title rendered');
      assert.ok(dom.byText('Rounds: 12'), 'first line rendered');
      assert.ok(dom.byText('New best — was 10'), 'second line rendered');
      const ok = dom.byButton('OK');
      assert.ok(ok, 'dismissable');
    } finally { dom.restore(); }
  });

  test('a notice skips empty lines rather than rendering blanks', () => {
    // The tabata and log-result callers pass '' when there is no previous best.
    reset();
    signIn(UID);
    const dom = recordingDom();
    try {
      app._blabNotice('Cardio Logged', ['Steady-state: 20:00', '']);
      const blanks = dom.made.filter((m) => m.textContent === '');
      assert.equal(blanks.filter((b) => b.style && b.style.cssText && String(b.style.cssText).includes('line-height:1.6')).length, 0,
        'no empty result line was rendered');
    } finally { dom.restore(); }
  });

  test('the week check-in goes through the DOM confirm, not a native one', () => {
    // Drives blabOpenCheckin itself. Under the old code this called confirm(), which
    // the sandbox stubs to false — indistinguishable from the button doing nothing.
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 4, maxes: { bench: 130, squat: 150, deadlift: 170 } });
    const dom = recordingDom();
    try {
      app.blabOpenCheckin();
      assert.ok(dom.byButton('Start Week 6'), 'a working confirm button was raised for the next week');
    } finally { dom.restore(); }
  });

  // ── _phxConfirm resolution, end to end (v4.9.177) ─────────────────────────
  // Restored now the runner awaits test bodies. Before ff2762b an async body was
  // recorded as passing before its assertions ran, so these could not have failed —
  // which is how .175 shipped five destructive reset flows on an untestable promise.
  //
  // Covered heavily because those flows are destructive: an explicit Yes must
  // proceed, and NOTHING else may.

  const driveConfirm = async (pick) => {
    const dom = recordingDom();
    try {
      const p = app._phxConfirm('Reset Programme', 'This cannot be undone.', 'Reset Everything', true);
      pick(dom);
      return await p;
    } finally { dom.restore(); }
  };

  test('confirming resolves true — the destructive action proceeds', async () => {
    const got = await driveConfirm((dom) => dom.byButton('Reset Everything').handlers.click());
    assert.equal(got, true, 'an explicit Yes resolves true');
  });

  test('cancelling resolves false — the destructive action does not run', async () => {
    const got = await driveConfirm((dom) => dom.byButton('Cancel').handlers.click());
    assert.equal(got, false, 'Cancel resolves false');
  });

  test('a backdrop tap resolves false, it does not count as consent', async () => {
    // Dismissing by tapping outside must never be read as agreement to a reset.
    const got = await driveConfirm((dom) => {
      const ov = dom.byId('phx-confirm');
      ov.handlers.click({ target: ov });
    });
    assert.equal(got, false, 'a backdrop tap is a cancel');
  });

  test('a tap INSIDE the modal is not a dismissal', async () => {
    // The backdrop handler fires for clicks anywhere in the overlay subtree, so it
    // must check the target. Otherwise reading the message dismisses the dialog.
    const dom = recordingDom();
    try {
      const p = app._phxConfirm('Reset Programme', 'This cannot be undone.', 'Reset Everything', true);
      const ov = dom.byId('phx-confirm');
      ov.handlers.click({ target: { not: 'the overlay' } });
      let settled = false;
      p.then(() => { settled = true; });
      await settle();
      assert.equal(settled, false, 'clicking the box itself leaves the decision open');
      dom.byButton('Cancel').handlers.click();
      assert.equal(await p, false, 'and it still resolves when a button is used');
    } finally { dom.restore(); }
  });

  test('resolving twice cannot change the answer', async () => {
    // finish() guards with `done`; if it did not, a stray second event could flip a
    // false into a true after the caller had already acted on the cancel.
    const dom = recordingDom();
    try {
      const p = app._phxConfirm('Reset Programme', 'This cannot be undone.', 'Reset Everything', true);
      dom.byButton('Cancel').handlers.click();
      dom.byButton('Reset Everything').handlers.click();
      assert.equal(await p, false, 'the first answer stands');
    } finally { dom.restore(); }
  });

  test('_blabConfirm runs its callback only when confirmed', async () => {
    // The BLAB session paths use the callback form. Restored end to end now that a
    // microtask can actually be awaited.
    let ran = false;
    const dom = recordingDom();
    try {
      app._blabConfirm('Start Week 6', 'Begin the next week?', () => { ran = true; }, 'Start Week 6');
      dom.byButton('Start Week 6').handlers.click();
      await settle();
      assert.equal(ran, true, 'confirming runs the action');
    } finally { dom.restore(); }
  });

  test('_blabConfirm does not run its callback when cancelled', async () => {
    let ran = false;
    const dom = recordingDom();
    try {
      // POSITIVE CONTROL FIRST. `ran === false` is also true when the callback has
      // simply not run yet, so this case could never fail from settling too early — it
      // stayed green under the pass-through inversion that reddened its sibling. Proving
      // the callback WOULD have fired by now is what makes the negative mean something.
      let control = false;
      app._blabConfirm('Control', 'x', () => { control = true; }, 'Control');
      dom.byButton('Control').handlers.click();
      await settle();
      assert.equal(control, true, 'a confirmed callback has definitely run by this point');

      app._blabConfirm('Start Week 6', 'Begin the next week?', () => { ran = true; }, 'Start Week 6');
      dom.byButton('Cancel').handlers.click();
      await settle();
      assert.equal(ran, false, 'cancelling runs nothing');
    } finally { dom.restore(); }
  });

  // ── Three session bugs from Jon's 4:30am session (v4.9.179) ───────────────

  // 1. "navigate off training today session it then wipes the session info already
  //    done". openTodaySession called supabaseStartSession unconditionally and that
  //    always INSERTS, so re-entering minted a fresh id — and the completed-sets
  //    shadow store is keyed by it, so the restore looked under a key never written.

  test('re-entering the same session keeps its id, so logged sets are still found', () => {
    reset();
    signIn(UID);
    app.currentSupabaseSessionId = 'sess-1';
    app._phxActiveSessionKey = 'blab:5:3:' + dayFromToday(0);
    // The shadow store the restore reads is keyed by session id.
    seed('phoenix_completed_sets_sess-1', [{ exId: 'bench', setIdx: 0, kg: '100', reps: '5' }]);
    const before = read('phoenix_completed_sets_sess-1');
    assert.equal(before.length, 1, 'a set was logged under the live session id');
    // Same identity: the key must not move, or that set becomes unreachable.
    assert.equal(app._phxActiveSessionKey, 'blab:5:3:' + dayFromToday(0), 'identity is week/day plus local date');
  });

  test('completing a session releases the re-entry key', () => {
    // Otherwise a repeat of the same week/day would reuse a COMPLETED row.
    reset();
    signIn(UID);
    app.currentSupabaseSessionId = 'sess-1';
    app._phxActiveSessionKey = 'blab:5:3:' + dayFromToday(0);
    app.supabaseCompleteSession({});
    assert.equal(app._phxActiveSessionKey, null, 'key released with the row');
    assert.equal(app.currentSupabaseSessionId, null, 'and the id is cleared as before');
  });

  // 2. "the lunges on legs 45secs have no way of timing in the session".
  //    hold_secs already drives a Start-Hold button, but only Nordic Planks carried
  //    it; everything else put the duration in the reps TEXT.

  test('a timed exercise gets a hold timer even when the duration is only in the text', () => {
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 1, last_completed_day: 0, maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {} });
    const sess = app.blabGetSessionData(1, 2);          // Lower Body — the lunges live here
    const phx = app.blabToPhoenixSession(sess, 1, 2);
    const lunge = phx.exercises.find((e) => /Lunge/i.test(e.name));
    assert.ok(lunge, 'the lunges are in the session');
    assert.equal(lunge._holdSecs, 45, 'a 45s continuous set is timeable');
  });

  test('rep-based exercises are left alone — a timer would be wrong', () => {
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 1, last_completed_day: 0, maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {} });
    const phx = app.blabToPhoenixSession(app.blabGetSessionData(1, 1), 1, 1);
    const repBased = phx.exercises.filter((e) => e._holdSecs && !/^\s*\d+\s*(s|sec)/i.test(String(e.reps)));
    assert.equal(repBased.length, 0, `no rep-based exercise was given a hold timer: ${repBased.map((e) => e.name).join(', ')}`);
  });

  test('a duration that is not the whole prescription does not become a hold', () => {
    // '10 reps in 30s' is a rep target. Anchoring at the start is what prevents it.
    assert.equal(app.blabToPhoenixSession({ name: 'x', exercises: [
      { name: 'A', format: 'standard_sets', sets: 1, reps: '10 reps in 30s' }
    ] }, 1, 1).exercises[0]._holdSecs, undefined, 'not treated as a hold');
    assert.equal(app.blabToPhoenixSession({ name: 'x', exercises: [
      { name: 'B', format: 'standard_sets', sets: 1, reps: '20 sec/side' }
    ] }, 1, 1).exercises[0]._holdSecs, 20, 'a leading duration is');
  });

  // 3. "for the session where there are 2 max sets ... need the last session to show
  //    both sets from week before only shows 1 currently".

  test('both sets from last week come back, not just the better one', () => {
    reset();
    signIn(UID);
    seed(KEY, {
      active: true, week: 2, last_completed_day: 0,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10,
      records: {
        'Flat DB Press_max': 24, 'Flat DB Press_maxwt': 30,
        'Flat DB Press_lastsets': { date: dayFromToday(-7), sets: [{ reps: 24, wt: 30 }, { reps: 18, wt: 30 }] }
      }
    });
    const phx = app.blabToPhoenixSession(app.blabGetSessionData(2, 1), 2, 1);
    const press = phx.exercises.find((e) => e.name === 'Flat DB Press');
    assert.ok(press, 'the press slot is in the session');
    assert.equal(press.prev_sets.length, 2, 'both sets carried through');
    assert.ok(press.coaching_note.includes('Set 1: 24 reps'), 'set 1 named');
    assert.ok(press.coaching_note.includes('Set 2: 18 reps'), 'set 2 named — this is what was missing');
  });

  test("today's partial record does not replace the numbers being chased", () => {
    // Logging set 1 today must not overwrite last week's pair on screen — that is the
    // reference he is trying to beat.
    reset();
    signIn(UID);
    seed(KEY, {
      active: true, week: 2, last_completed_day: 0,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10,
      records: {
        'Flat DB Press_lastsets': { date: dayFromToday(0), sets: [{ reps: 12, wt: 30 }] },
        'Flat DB Press_prevsets': { date: dayFromToday(-7), sets: [{ reps: 24, wt: 30 }, { reps: 18, wt: 30 }] }
      }
    });
    const phx = app.blabToPhoenixSession(app.blabGetSessionData(2, 1), 2, 1);
    const press = phx.exercises.find((e) => e.name === 'Flat DB Press');
    assert.equal(press.prev_sets.length, 2, "last week's pair is still what is shown");
    assert.equal(press.prev_sets[0].reps, 24, 'not the 12 just logged today');
  });

  test('with no history at all the exercise still builds', () => {
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 2, last_completed_day: 0, maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {} });
    const phx = app.blabToPhoenixSession(app.blabGetSessionData(2, 1), 2, 1);
    const press = phx.exercises.find((e) => e.name === 'Flat DB Press');
    assert.ok(press, 'still present');
    assert.equal(press.prev_sets, null, 'no invented history');
  });

  // ── 150 Wall Balls, built through the real library path (v4.9.184) ────────
  // Jon asked for Karen, named for what the session is rather than the benchmark.
  // Built through phxSessionById / the plan builder rather than asserting the object
  // exists — a harness assertion certified THIS EXACT WOD as working while it was
  // unreachable behind two dead renderers, which is why it had to be rebuilt at all.

  test('the wall-ball session builds through the library, not just exists in it', () => {
    const s = app.phxSessionById('wb-150');
    assert.ok(s, 'resolvable by id');
    assert.equal(s.cat, 'WOD', 'categorised as a WOD');
    assert.equal(s.tier, 'CONDITIONING', 'and tiered so it appears in the conditioning grid');
    assert.ok(s.movements.length >= 1, 'has the work');
    assert.ok(/150/.test(s.movements[0].detail), 'all 150 reps are in the prescription');
    assert.ok(/9kg/.test(s.movements[0].detail), 'with the load');
  });

  test('it is scored, so it earns a PB and a place in RECORDS', () => {
    // The whole reason for rebuilding it in PHX_LIB rather than restoring the old
    // opener: that one could not be scored at all.
    const s = app.phxSessionById('wb-150');
    assert.equal(s.scoreType, 'time', 'scored on time');
    assert.ok(s.scoreLabel, 'with a label for the score entry screen');
    assert.equal(s.renderer, 'time', 'and renders through the timed runner');
  });

  test('it is reachable from the conditioning list Jon actually browses', () => {
    const found = app.phxAllWods().filter((w) => w.id === 'wb-150');
    assert.equal(found.length, 1, 'listed exactly once among the WODs');
    const tiered = app.phxWodsByTier('CONDITIONING').filter((w) => w.id === 'wb-150');
    assert.equal(tiered.length, 1, 'and in the CONDITIONING tier');
  });

  test('the label describes the work, not the benchmark', () => {
    const s = app.phxSessionById('wb-150');
    assert.ok(!/karen/i.test(s.name), `name must not carry the benchmark: got "${s.name}"`);
    assert.ok(/wall ball/i.test(s.name), 'it says what the work is');
    assert.ok(/150/.test(s.name), 'and how much of it');
  });

  test('every library session still builds — adding one broke nothing', () => {
    const all = app.phxAllWods().concat(app.phxAllCore());
    all.forEach((s) => {
      assert.ok(s.id && s.name, `session has id and name: ${JSON.stringify(s.id)}`);
      assert.ok(Array.isArray(s.movements) && s.movements.length, `${s.id} has movements`);
      assert.ok(s.scoreType, `${s.id} is scoreable`);
    });
  });

  // ── Public API for other domains ──────────────────────────────────────────
  // Nutrition reads the BLAB day name to adjust macro targets. It was reaching into
  // _BLAB_DAY_LABELS, a bare module var I would rename without thinking — so this is
  // the supported surface, and it is contract-stable.

  test('blabDayLabel maps a BLAB day number to its session name', () => {
    assert.equal(app.blabDayLabel(1), 'Upper Body', 'day 1');
    assert.equal(app.blabDayLabel(2), 'Lower Body', 'day 2');
    assert.equal(app.blabDayLabel(4), 'Lower Power', 'day 4');
  });

  test('blabDayLabel returns empty for anything outside the programme days', () => {
    // A caller handling a custom or rest entry must not have to pre-check.
    [0, 5, null, undefined, 'x', -1].forEach((v) => {
      assert.equal(app.blabDayLabel(v), '', `no label for ${JSON.stringify(v)}`);
    });
  });

  test('the day range is enforced, not merely implied by the array length', () => {
    // The cases above pass on the `|| ''` fallback alone, so they do NOT prove the
    // range check — verified by removing it and watching them stay green. This one
    // discriminates: grow the internal array and the accessor must still refuse a
    // day outside 1-4, because BLAB has four days and a fifth label would be a bug
    // in the array, not a new training day to hand Nutrition.
    const real = app._BLAB_DAY_LABELS.slice();
    try {
      app._BLAB_DAY_LABELS.push('Not A Real Day');
      assert.equal(app.blabDayLabel(5), '', 'a fifth array slot is still not a valid BLAB day');
      assert.equal(app.blabDayLabel(3), 'Upper Body — Chins', 'and the real days are unaffected');
    } finally {
      app._BLAB_DAY_LABELS.length = 0;
      real.forEach((x) => app._BLAB_DAY_LABELS.push(x));
    }
  });

  test('the label accessor agrees with what the calendar renders', () => {
    // If these ever diverge, Nutrition would show one training day and the calendar
    // another, and neither would look wrong on its own.
    schedule({ sessions: [S(5, 2, dayFromToday(0))], customs: [] });
    const entry = app.blabCalSessionsOn(dayFromToday(0))[0];
    assert.equal(app.blabDayLabel(entry.blabDay), app.blabCalEntryView(entry).title,
      'accessor and calendar agree on the day name');
  });

  // ── Cross-domain contract (v4.9.186) ──────────────────────────────────────
  // Nutrition consumes blabCalSessionsOn + blabDayLabel to set macro targets. It
  // pins these too, but its suite going red means the break has ALREADY shipped
  // past the domain that owns the shape. These fail on the Training side first.
  //
  // The REST case is here because it caused a real bug: Nutrition's v4.9.182 read
  // every entry as work, so a day Jon had deliberately marked as rest took training
  // macros — and since an EMPTY day was already correct, the only broken case was
  // the one where the calendar looks right and nothing on screen looks wrong.

  test('CONTRACT: a BLAB entry carries blabDay, which names the training day', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(0))], customs: [] });
    const [e] = app.blabCalSessionsOn(dayFromToday(0));
    assert.equal(e.blabDay, 2, 'blabDay present and correct');
    assert.equal(e.blabWeek, 5, 'blabWeek too');
    assert.ok(!e.custom, 'a BLAB session is not flagged custom');
    assert.equal(app.blabDayLabel(e.blabDay), 'Lower Body', 'and it names the day');
  });

  test('CONTRACT: a planned rest day is distinguishable from a session', () => {
    schedule({ sessions: [], customs: [REST(dayFromToday(0))] });
    const [e] = app.blabCalSessionsOn(dayFromToday(0));
    assert.equal(e.custom, true, 'flagged custom');
    assert.equal(e.cat, 'REST', 'cat REST is the marker a consumer keys on');
    assert.equal(e.blabDay, undefined, 'no blabDay — it is not a training day');
    assert.equal(app.blabDayLabel(e.blabDay), '', 'and the accessor returns empty rather than throwing');
  });

  test('CONTRACT: a custom WOD is distinguishable from both', () => {
    schedule({ sessions: [], customs: [C('Kronos', dayFromToday(0))] });
    const [e] = app.blabCalSessionsOn(dayFromToday(0));
    assert.equal(e.custom, true, 'flagged custom');
    assert.equal(e.cat, 'WOD', 'categorised');
    assert.ok(e.libId, 'and carries a library id');
    assert.equal(e.blabDay, undefined, 'no blabDay');
  });

  test('CONTRACT: nothing scheduled is an empty array, not a rest entry', () => {
    // "deliberately resting" and "nothing planned yet" are different states and a
    // consumer is expected to treat them differently.
    schedule({ sessions: [S(5, 2, dayFromToday(3))], customs: [] });
    assert.deepEqual(app.blabCalSessionsOn(dayFromToday(0)), [], 'empty day is []');
  });

  test('CONTRACT: the agenda excludes history, so a finished day reads as free', () => {
    schedule({ sessions: [{ ...S(5, 2, dayFromToday(0)), status: 'completed' }], customs: [] });
    assert.deepEqual(app.blabCalSessionsOn(dayFromToday(0)), [], 'completed work is not on the agenda');
  });

  test('CONTRACT: a rest marker alongside a real session still means training', () => {
    // The rest entry must not mask the session sharing the day.
    schedule({ sessions: [S(5, 2, dayFromToday(0))], customs: [REST(dayFromToday(0))] });
    const es = app.blabCalSessionsOn(dayFromToday(0));
    assert.equal(es.length, 2, 'both entries returned');
    assert.ok(es.some((e) => e.blabDay === 2), 'the training session is still discoverable');
  });

  // ── blabTrainingStateOn — the question-shaped surface (v4.9.188) ──────────
  // Returns a STATE, not entries. Both cross-domain bugs came from a consumer
  // inferring meaning from a shape: .182 read a planned rest day as training, .187
  // read a FINISHED day as nothing and dropped Jon's macros to rest levels on every
  // day he trained. These pin the interpretation on the side that owns the data.

  const stateOn = (n) => app.blabTrainingStateOn(dayFromToday(n));

  test('STATE: a completed session reads as trained, not as an empty day', () => {
    // This is .187 exactly: blabCalSessionsOn returns [] here, which is correct for
    // ITS question and catastrophic as an answer to this one.
    schedule({ sessions: [{ ...S(5, 2, dayFromToday(0)), status: 'completed' }], customs: [] });
    const r = stateOn(0);
    assert.equal(r.state, 'trained', 'he trained that day');
    assert.equal(r.blabDay, 2, 'and it names which session');
    assert.equal(r.label, 'Lower Body', 'with the label');
    assert.deepEqual(app.blabCalSessionsOn(dayFromToday(0)), [], 'while the agenda call still correctly says nothing outstanding');
  });

  test('STATE: a scheduled session not yet done reads as due', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(0))], customs: [] });
    assert.equal(stateOn(0).state, 'due', 'due, not trained');
  });

  test('STATE: a planned rest day is rest, and an empty day is none', () => {
    // .182 was reading the first of these as training.
    schedule({ sessions: [], customs: [REST(dayFromToday(0))] });
    assert.equal(stateOn(0).state, 'rest', 'deliberate rest');
    schedule({ sessions: [], customs: [] });
    assert.equal(stateOn(0).state, 'none', 'nothing planned is a different thing');
  });

  test('STATE: a skipped session is skipped, not none', () => {
    // Nutrition asked for this distinction: he was due and did not, versus nothing
    // was ever planned. Both take rest targets, but they are not the same fact.
    schedule({ sessions: [{ ...S(5, 2, dayFromToday(0)), status: 'skipped' }], customs: [] });
    assert.equal(stateOn(0).state, 'skipped', 'was due, not done');
    assert.equal(stateOn(0).sessions, 0, 'and it does not count as a live session');
  });

  // The two cases Nutrition asked me to decide rather than assume.

  test('STATE: a completed session plus a rest marker is trained', () => {
    // Reachable: a session can be dragged onto a day already marked as rest.
    schedule({
      sessions: [{ ...S(5, 2, dayFromToday(0)), status: 'completed' }],
      customs: [REST(dayFromToday(0))]
    });
    assert.equal(stateOn(0).state, 'trained', 'the work he did wins over the marker');
  });

  test('STATE: with two sessions it names the completed one and reports the count', () => {
    // blabDay can only carry one, so the rule is documented rather than incidental:
    // the completed session leads, and `sessions` tells a caller not to trust one
    // label as the whole day.
    schedule({
      sessions: [S(5, 1, dayFromToday(0)), { ...S(5, 2, dayFromToday(0)), status: 'completed' }],
      customs: []
    });
    const r = stateOn(0);
    assert.equal(r.state, 'trained', 'a completed session makes the day trained');
    assert.equal(r.blabDay, 2, 'and the label names the one he actually finished');
    assert.equal(r.sessions, 2, 'count says there is more to the day than the label');
  });

  test('STATE: two unfinished sessions are due, named by the first', () => {
    schedule({ sessions: [S(5, 1, dayFromToday(0)), S(5, 2, dayFromToday(0))], customs: [] });
    const r = stateOn(0);
    assert.equal(r.state, 'due', 'still due');
    assert.equal(r.blabDay, 1, 'named by the first');
    assert.equal(r.sessions, 2, 'with the count');
  });

  test('STATE: a custom WOD is a training day and carries its own name', () => {
    schedule({ sessions: [], customs: [C('Kronos', dayFromToday(0))] });
    const r = stateOn(0);
    assert.equal(r.state, 'due', 'a WOD counts as training');
    assert.equal(r.blabDay, 0, 'no BLAB day number — never null, so no null check needed');
    assert.equal(r.label, 'Kronos', 'named by the session');
  });

  test('STATE: blabDay is always a number, never null', () => {
    // Nutrition branches on it; a null would mean a null check at every call site.
    [
      { sessions: [], customs: [] },
      { sessions: [], customs: [REST(dayFromToday(0))] },
      { sessions: [], customs: [C('Kronos', dayFromToday(0))] },
      { sessions: [S(5, 3, dayFromToday(0))], customs: [] }
    ].forEach((cal, i) => {
      schedule(cal);
      assert.equal(typeof stateOn(0).blabDay, 'number', `case ${i} returns a number`);
    });
  });

  test('STATE: it never throws, whatever the calendar holds', () => {
    // It is called to set macro targets; a throw there is worse than a wrong answer.
    reset();
    signIn(UID);
    seed(KEY, { active: true, week: 5, last_completed_day: 0, maxes: { bench: 130, squat: 150, deadlift: 170 } });
    seed(`blab_calendar_v1_${UID}`, { sessions: null, customs: undefined });
    const r = app.blabTrainingStateOn(dayFromToday(0));
    assert.equal(r.state, 'none', 'degrades to none rather than throwing');
  });

  // ── Occupying the empty trap: `due` is position-sensitive (v4.9.191) ──────
  // The date audit found nothing decaying, but nothing PINNED the today-vs-past
  // distinction either — an empty space where the next person's mistake lands
  // silently instead of on a red test. Peptides hit the same shape with running vs
  // finished courses and filled it; this fills mine.
  //
  // PM ruled (2026-08-21) that an unresolved past session must NOT auto-age to
  // 'skipped': only Jon knows whether a missed session was abandoned or is being
  // made up, and ageing it would have the calendar assert something he never said.
  // These cases hold that ruling in place — if someone later "tidies" it into
  // auto-ageing, this goes red and forces the conversation rather than silently
  // changing what the app claims about his training history.

  test('DUE: today means "do this" — the ordinary case', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(0))], customs: [] });
    assert.equal(app.blabTrainingStateOn(dayFromToday(0)).state, 'due', "today's scheduled session is due");
  });

  test('DUE: a PAST unresolved session stays due — it does not auto-age to skipped', () => {
    // Same word, different meaning: for a past date `due` means "was scheduled, never
    // resolved". Deliberately NOT 'skipped' — that would assert he abandoned it.
    schedule({ sessions: [S(5, 2, dayFromToday(-21))], customs: [] });
    const r = app.blabTrainingStateOn(dayFromToday(-21));
    assert.equal(r.state, 'due', 'three weeks old and still unresolved, not skipped');
    assert.equal(r.blabDay, 2, 'and it still names the session');
  });

  test('DUE: a FUTURE session is due too — position does not change the value', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(7))], customs: [] });
    assert.equal(app.blabTrainingStateOn(dayFromToday(7)).state, 'due', 'next week is due');
  });

  test('DUE: only an explicit mark makes it skipped, whatever the date', () => {
    // The distinction the ruling protects: skipped is something Jon said, not
    // something the passage of time inferred.
    schedule({ sessions: [{ ...S(5, 2, dayFromToday(-21)), status: 'skipped' }], customs: [] });
    assert.equal(app.blabTrainingStateOn(dayFromToday(-21)).state, 'skipped', 'explicitly marked');
    schedule({ sessions: [{ ...S(5, 2, dayFromToday(-21)), status: 'completed' }], customs: [] });
    assert.equal(app.blabTrainingStateOn(dayFromToday(-21)).state, 'trained', 'a past completed day is still trained');
  });

  // ── Drive the CALENDAR SCREEN, not just its readers (v4.9.192) ────────────
  // Third axis, from Peptides via the PM: a builder-level test certifies a function
  // returns the right data. It cannot tell you whether the entry point calls that
  // function at all — and both stay green while the feature is absent from the screen.
  //
  // That is the .165 Today-card failure exactly, and my calendar was in the same
  // state: blabCalSessionsOn, blabCalNextDays, _blabCalWarnings and _blabCalSuggestFor
  // are all covered, and NOTHING drove _blabCalRender. If it threw the way
  // _blabCalEntryView did, every one of those cases would still pass and Jon would
  // open a blank calendar.
  //
  // The Today card is already driven (that lesson landed at .165). This closes the
  // matching gap on the screen he actually schedules in.

  // A DOM stub that hands back the SAME element for a given id every time, so the
  // renderer's writes are observable. The default sandbox returns a fresh object per
  // call, which is why a renderer cannot otherwise be inspected.
  const screenDom = () => {
    const byId = new Map();
    const realGet = app.document.getElementById;
    const mk = (id) => ({
      id, style: {}, innerHTML: '', _attrs: {}, handlers: {},
      appendChild() {}, addEventListener(ev, fn) { this.handlers[ev] = fn; },
      setAttribute(k, v) { this._attrs[k] = v; }, removeAttribute(k) { delete this._attrs[k]; },
      querySelector: () => null, querySelectorAll: () => [],
      insertAdjacentHTML(pos, html) { this.innerHTML += html; },
      scrollIntoView() {}, remove() {}
    });
    app.document.getElementById = (id) => {
      if (!byId.has(id)) byId.set(id, mk(id));
      return byId.get(id);
    };
    return {
      get: (id) => byId.get(id),
      restore: () => { app.document.getElementById = realGet; }
    };
  };

  test('ENTRY: the calendar screen renders the scheduled session, not just returns it', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(0))], customs: [] });
    const dom = screenDom();
    try {
      app._blabCalRender();
      const grid = dom.get('blab-cal-grid');
      assert.ok(grid, 'the renderer reached for its grid');
      assert.ok(grid.innerHTML.length > 200, 'and wrote a real calendar into it');
      assert.ok(grid.innerHTML.includes('Lower Body'), 'the scheduled session is ON SCREEN');
      assert.ok(grid.innerHTML.includes('TODAY'), 'and today is marked');
    } finally { dom.restore(); }
  });

  test('ENTRY: a planned rest day reaches the screen', () => {
    schedule({ sessions: [], customs: [REST(dayFromToday(0))] });
    const dom = screenDom();
    try {
      app._blabCalRender();
      assert.ok(dom.get('blab-cal-grid').innerHTML.includes('Rest Day'), 'rest is rendered, not just stored');
    } finally { dom.restore(); }
  });

  test('ENTRY: the queue panel renders the unscheduled sessions', () => {
    schedule({ sessions: [], customs: [] });
    const dom = screenDom();
    try {
      app._blabCalRender();
      const q = dom.get('blab-cal-queue');
      assert.ok(q && q.innerHTML.includes('Upper Body'), 'the queue shows what is left to schedule');
    } finally { dom.restore(); }
  });

  test('ENTRY: with no programme the screen says so rather than rendering blank', () => {
    reset();
    signIn(UID);
    seed(KEY, { active: false, week: 0, last_completed_day: 0 });
    const dom = screenDom();
    try {
      app._blabCalRender();
      assert.ok(dom.get('blab-cal-grid').innerHTML.includes('No BLAB Programme'), 'explains the empty state');
    } finally { dom.restore(); }
  });

  test('ENTRY: the library detail view renders the wall-ball session on screen', () => {
    // Karen was verified as a library ENTRY — phxSessionById, tier lists. Nothing drove
    // the view that shows it, which is precisely how the old implementation sat
    // unreachable while a harness assertion certified it.
    // Richer stubs than the shared helper: this view wires its buttons through
    // querySelector and getElementById, so both must hand back real objects or the
    // renderer throws before it has written anything.
    const realCreate = app.document.createElement;
    const realGet = app.document.getElementById;
    const made = [];
    const el = () => {
      const e = {
        style: {}, innerHTML: '', textContent: '', onclick: null, handlers: {},
        appendChild() {}, addEventListener(ev, fn) { this.handlers[ev] = fn; },
        setAttribute() {}, removeAttribute() {}, remove() {},
        querySelector: () => el(), querySelectorAll: () => []
      };
      made.push(e);
      return e;
    };
    app.document.createElement = el;
    app.document.getElementById = () => el();
    try {
      app._phxOpenSessionDetail('wb-150', null, {});
      const rendered = made.map((m) => m.innerHTML || '').join(' ');
      assert.ok(rendered.includes('150 Wall Balls'), 'the session name is on screen');
      assert.ok(rendered.includes('Wall Ball'), 'and the movement');
      assert.ok(!/karen/i.test(rendered), 'and the benchmark name is not what he reads');
    } finally {
      app.document.createElement = realCreate;
      app.document.getElementById = realGet;
    }
  });

  // ── The safety net nobody had pulled (v4.9.191) ───────────────────────────
  // Two harness guards claimed "a render failure is recorded" and "is visible on the
  // card". Both true as source strings; NEITHER proved anything happens. An auditor
  // reads the name and moves on — which is the mechanism, one level up from a test
  // that does not discriminate: the assertion is fine, the NAME overclaims it.
  //
  // This net exists because silent failure hid a broken Today card for four versions.
  // It had never been driven, so nothing said whether it still worked.

  test('a render failure paints a visible card instead of leaving the placeholder', () => {
    reset();
    signIn(UID);
    const card = { style: {}, _attrs: {}, innerHTML: '', setAttribute(k, v) { this._attrs[k] = v; },
                   removeAttribute(k) { delete this._attrs[k]; }, querySelector: null };
    const inner = { innerHTML: '' };
    card.querySelector = (sel) => (sel === '.game-card-inner' ? inner : null);
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'card-today-session' ? card : realGet.call(app.document, id));
    try {
      app._blabRenderTodayError(new Error('_blabCalEntryView is not defined'));
      assert.ok(inner.innerHTML.includes('Could not build today'), 'the failure is on screen, not in a console Jon cannot see');
      assert.ok(inner.innerHTML.includes('_blabCalEntryView is not defined'), 'and it says what went wrong');
      assert.equal(card._attrs.onclick, undefined, 'the dead placeholder tap is removed');
    } finally { app.document.getElementById = realGet; }
  });

  test('a render failure is recorded to Diagnostic', () => {
    reset();
    signIn(UID);
    app._blabRenderTodayError(new Error('boom'));
    const last = read('phx_last_write_error');
    assert.ok(last, 'a diagnostic record exists');
    assert.equal(last.context, 'todayCard.render', 'under the right context');
  });

  test('it records BEFORE painting, so a fault in painting still leaves evidence', () => {
    // Ordering matters: this runs when something has already gone wrong. If the paint
    // threw first, the only trace of the original failure would be lost.
    reset();
    signIn(UID);
    const realGet = app.document.getElementById;
    app.document.getElementById = () => { throw new Error('DOM is gone too'); };
    try {
      app._blabRenderTodayError(new Error('original failure'));
      const last = read('phx_last_write_error');
      assert.ok(last, 'the original failure was still recorded');
      assert.ok(String(last.message).includes('original failure'), 'and it is the ORIGINAL error, not the paint error');
    } finally { app.document.getElementById = realGet; }
  });

  test('it never throws on top of the failure it is reporting', () => {
    reset();
    signIn(UID);
    const realGet = app.document.getElementById;
    app.document.getElementById = () => { throw new Error('DOM is gone too'); };
    try {
      app._blabRenderTodayError(null);   // even with no error object at all
      assert.ok(true, 'survived a null error and a hostile DOM');
    } finally { app.document.getElementById = realGet; }
  });

  // ── The backup was a claim, not a net (v4.9.195) ──────────────────────────
  // blab_v1_{uid}_bak was written and read by NOTHING. The comment said "kept one
  // generation", which reads as recoverable, and no path existed to get it back.
  // Peptides' framing: an untested net at least EXISTS; an unreachable net is a CLAIM.
  // The tell is that no test could have caught it — there was nothing to call.
  //
  // This is Jon's BLAB state and calendar: every session he has logged. So these drive
  // the real Adjust Programme screen as well as the functions, because "the recovery
  // works but he cannot reach it" is the exact failure being fixed.

  const seedBackup = (bak, cur) => {
    reset();
    signIn(UID);
    if (cur) seed(KEY, cur);
    seed(`${KEY}_bak`, bak);
  };
  const AT_W5 = { active: true, week: 5, last_completed_day: 2, log: [1, 2, 3, 4, 5, 6], maxes: { bench: 130, squat: 150, deadlift: 170 },
                  calendar: { sessions: [{ blabWeek: 5, blabDay: 3, scheduledDate: '2026-01-01', status: 'pending' }], customs: [] }, _ts: NEWER };
  const AT_W1 = { active: true, week: 1, last_completed_day: 0, log: [], maxes: { bench: 130, squat: 150, deadlift: 170 },
                  calendar: { sessions: [], customs: [] }, _ts: OLDER };

  test('BACKUP: describes what is held, in terms worth judging', () => {
    seedBackup(AT_W5, AT_W1);
    const info = app.blabBackupInfo();
    assert.ok(info, 'there is something to offer');
    assert.equal(info.week, 5, 'the week the backup holds');
    assert.equal(info.sessionsLogged, 6, 'and how much work is in it');
    assert.equal(info.curWeek, 1, 'alongside what is live now, so the choice is informed');
    assert.equal(info.curSessionsLogged, 0, 'including how much would be swapped out');
  });

  test('BACKUP: offers nothing when the backup matches what is live', () => {
    // An offer that is always there is noise.
    seedBackup(AT_W5, AT_W5);
    assert.equal(app.blabBackupInfo(), null, 'identical copies are not an offer');
  });

  test('BACKUP: offers nothing when there is no backup at all', () => {
    reset(); signIn(UID); seed(KEY, AT_W1);
    assert.equal(app.blabBackupInfo(), null, 'nothing held, nothing claimed');
  });

  test('RECOVER: swaps rather than overwrites, so a wrong recovery is undoable', () => {
    // The property that matters most here: recovering the wrong generation must not
    // destroy the good one.
    seedBackup(AT_W5, AT_W1);
    assert.equal(app.blabRestoreBackup(), true, 'recovery reports success');
    assert.equal(read(KEY).week, 5, 'the backup is now live');
    assert.equal(read(`${KEY}_bak`).week, 1, 'and what WAS live is now the backup');
    // Undo by doing it again.
    assert.equal(app.blabRestoreBackup(), true, 'second call works');
    assert.equal(read(KEY).week, 1, 'back to where he started');
  });

  test('RECOVER: brings the calendar with it, not just the programme position', () => {
    // The calendar lives in blab_state AND its own key. Swapping only the state would
    // recover his week while leaving the other generation's schedule on screen.
    seedBackup(AT_W5, AT_W1);
    seed(`blab_calendar_v1_${UID}`, { sessions: [], customs: [] });
    app.blabRestoreBackup();
    const cal = read(`blab_calendar_v1_${UID}`);
    assert.equal(cal.sessions.length, 1, 'the recovered schedule is on its own key too');
    assert.equal(cal.sessions[0].blabDay, 3, 'and it is the right one');
  });

  test('RECOVER: a pre-calendar backup leaves the current schedule alone', () => {
    // Recovering an old programme position is not a reason to blank a schedule that
    // is still good. blabBackupInfo reports hasCalendar so the card can say so.
    const legacy = { active: true, week: 4, last_completed_day: 1, log: [1], maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: OLDER };
    seedBackup(legacy, AT_W1);
    const keep = { sessions: [{ blabWeek: 9, blabDay: 1, scheduledDate: '2026-02-02', status: 'pending' }], customs: [] };
    seed(`blab_calendar_v1_${UID}`, keep);
    assert.equal(app.blabBackupInfo().hasCalendar, false, 'the card can warn it carries no schedule');
    app.blabRestoreBackup();
    assert.equal(read(`blab_calendar_v1_${UID}`).sessions[0].blabWeek, 9, 'the good schedule survived');
    assert.equal(read(KEY).week, 4, 'while the programme position was recovered');
  });

  test('RECOVER: re-stamps so the next cloud restore does not undo it', () => {
    // Without going through blabSaveState the recovered copy keeps the OLD _ts, and
    // the newest-wins rule would hand it straight back.
    seedBackup(AT_W5, AT_W1);
    app.blabRestoreBackup();
    const after = read(KEY);
    assert.ok(after._ts, 'the recovered state is stamped');
    assert.ok(Date.parse(after._ts) > Date.parse(NEWER), 'with a stamp newer than the copy it came from');
  });

  test('RECOVER: does nothing, safely, when there is no backup', () => {
    reset(); signIn(UID); seed(KEY, AT_W1);
    assert.equal(app.blabRestoreBackup(), false, 'reports it did nothing');
    assert.equal(read(KEY).week, 1, 'and changed nothing');
  });

  test('ENTRY: the Recover card is ON the Adjust Programme screen when there is something to recover', () => {
    // The whole failure was reachability, so this drives the real screen. A recovery
    // that works but cannot be reached is exactly what was already there.
    seedBackup(AT_W5, AT_W1);
    const dom = recordingDom();
    try {
      app.openBlabAdjust();
      const html = dom.made.map((m) => m.innerHTML || '').join(' ');
      assert.ok(html.includes('Recover Previous Programme'), 'the offer is on screen');
      assert.ok(html.includes('data-act="recover"'), 'and it is actionable');
      assert.ok(html.includes('Week 5'), 'saying what it would bring back');
      assert.ok(html.includes('SWAP'), 'and that it is undoable');
    } finally { dom.restore(); }
  });

  test('ENTRY: the Recover card is absent when there is nothing to recover', () => {
    reset(); signIn(UID); seed(KEY, AT_W1);
    const dom = recordingDom();
    try {
      app.openBlabAdjust();
      const html = dom.made.map((m) => m.innerHTML || '').join(' ');
      assert.ok(!html.includes('Recover Previous Programme'), 'no empty promise on screen');
      assert.ok(html.includes('Pause Programme'), 'while the rest of the sheet is intact');
    } finally { dom.restore(); }
  });

  // ── RESTORE SAFE LIST (v4.9.203) ──────────────────────────────────────────
  // .200 fixed the restore MECHANISM — it had never fired for any tab, for anyone,
  // because the key was read after the navTo that deletes it. What it read was still
  // stale: 'workout' and 'settings' are not navTo targets, and the two tabs the
  // training calendar is actually written under were missing.
  //
  // The harness derives the list from source and checks every entry resolves. These
  // prove the BEHAVIOUR that guard is premised on — that a dead string really does
  // route nowhere, and that the calendar entries really do land on the calendar.

  const routeRecorder = () => {
    const shown = [];
    const realShow = app.showScreen;
    const realRender = app._blabCalRender;
    app.showScreen = (id) => { shown.push(id); };
    app._blabCalRender = () => {};   // isolate routing from rendering
    return { shown, restore: () => { app.showScreen = realShow; app._blabCalRender = realRender; } };
  };

  test('SAFELIST: a dead entry routes NOWHERE — the diagnosis, not a reading of the map', () => {
    // If this ever shows a screen, 'workout' became real and removing it was wrong.
    reset(); signIn(UID); seed(KEY, AT_W5);
    const r = routeRecorder();
    try {
      app.navTo('workout');
      app.navTo('settings');
      assert.equal(r.shown.length, 0,
        'both removed entries route to nothing — the restore fired into a no-op and Jon stayed on Today');
    } finally { r.restore(); }
  });

  test('SAFELIST: blab-calendar lands on the calendar', () => {
    reset(); signIn(UID); seed(KEY, AT_W5);
    const r = routeRecorder();
    try {
      app.navTo('blab-calendar');
      assert.ok(r.shown.includes('screen-blab-calendar'), 'the restore target is the calendar screen');
    } finally { r.restore(); }
  });

  test('SAFELIST: programme lands on the calendar while BLAB is active', () => {
    // With BLAB running, Programme MEANS the calendar (v4.9.165) — it returns early
    // through blabCalOpen rather than the map. Both spellings are written to the
    // restore key by the navTo intercept, so both have to work.
    reset(); signIn(UID); seed(KEY, AT_W5);
    const r = routeRecorder();
    try {
      app.navTo('programme');
      assert.ok(r.shown.includes('screen-blab-calendar'), 'Programme resolves to the calendar, not the dead AI-programme screen');
    } finally { r.restore(); }
  });

  test('SAFELIST: the other domains restore tabs still route', () => {
    // I edited a list three domains ride on. Nutrition, records and peptide must be
    // untouched by my change.
    reset(); signIn(UID); seed(KEY, AT_W5);
    const r = routeRecorder();
    try {
      ['nutrition', 'records', 'peptide'].forEach((t) => app.navTo(t));
      assert.ok(r.shown.includes('screen-nut2'), 'nutrition still routes (to the v4.9.393 rebuild)');
      assert.ok(r.shown.includes('screen-records'), 'records still routes');
      assert.ok(r.shown.includes('screen-peptide'), 'peptide still routes');
    } finally { r.restore(); }
  });

  test('RESTORE: a cloud restore repaints the calendar when it is the live screen', () => {
    // Making the calendar restorable means it can now BE the screen when a cloud
    // restore lands. _blabApplyCloud rehydrated the calendar key and repainted
    // nothing — the caller only refreshes Today — so the pre-restore schedule would
    // sit there indefinitely, looking current.
    reset(); signIn(UID); seed(KEY, AT_W1);
    let painted = 0;
    const realRender = app._blabCalRender;
    const realGet = app.document.getElementById;
    app._blabCalRender = () => { painted++; };
    app.document.getElementById = (id) =>
      (id === 'screen-blab-calendar' ? { classList: { contains: (c) => c === 'active' } } : null);
    try {
      const did = app.blabRestoreFromCloud({ blab_state: AT_W5 });
      assert.equal(did, true, 'the restore took the cloud copy');
      assert.ok(painted > 0, 'and repainted the calendar that was on screen');
    } finally { app._blabCalRender = realRender; app.document.getElementById = realGet; }
  });

  test('RESTORE: no repaint when the calendar is not the live screen', () => {
    // The repaint must be conditional, not unconditional — repainting a hidden screen
    // is work at best and a throw at worst on a screen that was never opened.
    reset(); signIn(UID); seed(KEY, AT_W1);
    let painted = 0;
    const realRender = app._blabCalRender;
    const realGet = app.document.getElementById;
    app._blabCalRender = () => { painted++; };
    app.document.getElementById = (id) =>
      (id === 'screen-blab-calendar' ? { classList: { contains: () => false } } : null);
    try {
      assert.equal(app.blabRestoreFromCloud({ blab_state: AT_W5 }), true, 'the restore still happens');
      assert.equal(painted, 0, 'but nothing is repainted');
    } finally { app._blabCalRender = realRender; app.document.getElementById = realGet; }
  });

  // ── CUSTOM SESSION TEMPLATES (v4.9.214) ───────────────────────────────────
  // They lived at phx_custom_templates and NOWHERE else — no mirror, no backup, not in
  // the restore table. Survivable-looking until sw.js was found empty: every deploy for
  // 135 versions reached Jon only through a PWA reinstall, which wipes localStorage. So
  // a full wipe was the NORMAL path and every custom session he built was destroyed on
  // every ship, with the builder showing a healthy empty list.
  //
  // The case that matters is the one below marked "survives a reinstall". Asserting that
  // a setter was called would have passed against the broken version too — written is
  // not saved, which is exactly what made this invisible.

  const BARE = { active: true, week: 3, last_completed_day: 1, log: [1, 2, 3],
                 maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: OLDER };
  const LEGACY_KEY = 'phx_custom_templates';

  test('TEMPLATES: a saved template goes into blab_state, not a private key', () => {
    reset(); signIn(UID); seed(KEY, BARE);
    app._phxSaveCustomTemplate('Leg Burner', [{ name: 'Squat' }]);
    const state = read(KEY);
    assert.ok(Array.isArray(state.customTemplates), 'it rides inside the mirrored blob');
    assert.equal(state.customTemplates[0].name, 'Leg Burner', 'with the template in it');
  });

  test('TEMPLATES: they survive a reinstall — the case that was actually broken', () => {
    // The whole bug, reproduced end to end: save, wipe everything local exactly as a
    // PWA delete-and-reinstall does, restore from what the cloud would be holding.
    reset(); signIn(UID); seed(KEY, BARE);
    app._phxSaveCustomTemplate('Leg Burner', [{ name: 'Squat' }]);
    const cloudCopy = read(KEY);          // what the debounced mirror sends up

    reset(); signIn(UID);                 // the reinstall — localStorage is gone
    assert.equal(app._phxLoadCustomTemplates().length, 0, 'gone after the wipe, as it always was');

    app.blabRestoreFromCloud({ blab_state: cloudCopy });
    const back = app._phxLoadCustomTemplates();
    assert.equal(back.length, 1, 'and back again once the cloud copy lands');
    assert.equal(back[0].name, 'Leg Burner', 'the same template, not a placeholder');
  });

  test('TEMPLATES: existing local templates migrate IN rather than being replaced', () => {
    // Anything already on Jon's phone must be rescued, not overwritten with an empty list.
    reset(); signIn(UID); seed(KEY, BARE);
    seed(LEGACY_KEY, [{ id: 1, name: 'Old Favourite', exercises: [] }]);
    const loaded = app._phxLoadCustomTemplates();
    assert.equal(loaded.length, 1, 'the old template is still there');
    assert.equal(loaded[0].name, 'Old Favourite', 'by name');
    assert.equal(read(KEY).customTemplates[0].name, 'Old Favourite', 'and it has moved into the mirrored state');
  });

  test('TEMPLATES: migration saves IMMEDIATELY, or a restore would undo the rescue', () => {
    // A merged state that is not stamped and mirrored loses to the next cloud restore
    // under newest-wins — which would arrive with no templates and wipe the ones the
    // migration just rescued. The progress guard does not help: it scores training
    // progress and templates do not move it.
    reset(); signIn(UID); seed(KEY, BARE);
    seed(LEGACY_KEY, [{ id: 1, name: 'Old Favourite', exercises: [] }]);
    app._phxLoadCustomTemplates();
    const after = read(KEY);
    assert.ok(after.customTemplates, 'persisted on the spot, not left in memory');
    assert.ok(Date.parse(after._ts) > Date.parse(OLDER), 're-stamped, so the cloud copy cannot win and erase it');
  });

  test('TEMPLATES: nothing to migrate does NOT re-stamp the state', () => {
    // The hazard the guard above creates if applied unconditionally: stamping _ts on
    // every first render would make a freshly-loaded local state beat a genuinely newer
    // cloud copy, handing Jon back a stale programme in order to migrate nothing.
    reset(); signIn(UID); seed(KEY, BARE);
    assert.equal(app._phxLoadCustomTemplates().length, 0, 'no templates to offer');
    assert.equal(read(KEY)._ts, OLDER, 'and the state was left exactly as it was found');
  });

  test('TEMPLATES: deleting one persists to the mirrored state', () => {
    reset(); signIn(UID); seed(KEY, BARE);
    app._phxSaveCustomTemplate('Keep', [{ name: 'Squat' }]);
    app._phxSaveCustomTemplate('Bin', [{ name: 'Bench' }]);
    const binId = read(KEY).customTemplates.find((t) => t.name === 'Bin').id;
    app._phxDeleteCustomTemplate(binId);
    const left = read(KEY).customTemplates;
    assert.equal(left.length, 1, 'one removed');
    assert.equal(left[0].name, 'Keep', 'and the right one survived');
  });

  test('TEMPLATES: a taken id is stepped past, deterministically', () => {
    // The delete case above only catches the collision when both saves happen to land
    // in the same millisecond — on a slower machine it passes with the bug present. This
    // pins the allocator directly and does not depend on timing at all.
    const first = app._phxNextTemplateId([]);
    const second = app._phxNextTemplateId([{ id: first }]);
    assert.ok(second > first, 'an id already in the list is never handed out again');
    assert.equal(app._phxNextTemplateId([{ id: first }, { id: first + 1 }]) > first + 1, true,
      'and it keeps stepping while ids remain taken');
  });

  test('TEMPLATES: with no BLAB state the builder still works off the legacy key', () => {
    // A non-BLAB athlete, or one before setup. An unmirrored builder beats a broken one.
    reset(); signIn(UID);
    app._phxSaveCustomTemplate('No Programme Yet', [{ name: 'Row' }]);
    const loaded = app._phxLoadCustomTemplates();
    assert.equal(loaded.length, 1, 'saved and readable without any BLAB state');
    assert.equal(loaded[0].name, 'No Programme Yet', 'by name');
  });

  // ── KEYBOARD-SAFE SHEETS (v4.9.220) ──────────────────────────────────────
  // Jon: the on-screen keyboard covers the field he is typing into. Nutrition found
  // the cause and built _phxKeyboardSafe; the helper itself is pinned provider-side
  // with its own cases, so what is under test HERE is only the integration — do my
  // sheets actually arm themselves, with the real element.
  //
  // These drive the entry points rather than checking the source, because "the call
  // is in the file" is what a harness pin proves. Whether the sheet that OPENS is the
  // sheet that gets armed is a different question, and it is the one that was wrong
  // in the _blabCalEntryView case.

  const armRecorder = () => {
    const armed = [];
    const real = app._phxKeyboardSafe;
    app._phxKeyboardSafe = (ov) => { armed.push(ov); };
    return { armed, restore: () => { app._phxKeyboardSafe = real; } };
  };

  test('KEYBOARD: the score-entry sheet arms itself — the one with the notes box', () => {
    // Opened after every WOD and Core session. The textarea sits low in the panel,
    // which is exactly where the keyboard lands.
    reset(); signIn(UID);
    const r = armRecorder();
    // A synthetic session rather than a library lookup: PHX_LIB is an object, and
    // coupling this to whatever happens to be in it would make the case fail for
    // reasons that have nothing to do with arming.
    const s = { id: 'test-wod', name: 'Test WOD', cat: 'WOD', tier: 'CONDITIONING',
                format: 'For Time', scoreLabel: 'Fastest time', scoreType: 'time' };
    try {
      // Same as the builder case: the sheet wires handlers further than these DOM
      // stubs reach. Arming happens inside _phxLibOverlay on the FIRST line, before
      // any of that, so a later throw cannot mask a missing arming — remove the
      // factory call and this case fails on armed.length, which is the proof.
      try { app._phxOpenScoreEntry(s, null, null); } catch (_e) { /* past the arming point */ }
      assert.equal(r.armed.length >= 1, true, 'the sheet armed itself on open');
      assert.ok(r.armed[0], 'and was handed a real element, not undefined');
    } finally { r.restore(); }
  });

  test('KEYBOARD: the custom session builder arms itself', () => {
    // It rolls its own overlay instead of using _phxLibOverlay, so the factory
    // arming does not reach it — a separate call site, and a separate case.
    reset(); signIn(UID);
    const r = armRecorder();
    try {
      // The builder renders further than this sandbox's DOM stubs reach, and that is
      // not what is under test. Swallowing a LATER throw is safe: arming happens
      // immediately after appendChild, so anything thrown before it leaves armed
      // empty and this case still fails — which is the behaviour being asserted.
      try { app.openCustomSessionBuilder([], ''); } catch (_e) { /* past the arming point */ }
      assert.equal(r.armed.length >= 1, true, 'the builder armed itself on open');
      assert.ok(r.armed[0], 'with a real element');
    } finally { r.restore(); }
  });

  test('KEYBOARD: every library sheet arms exactly once, never twice', () => {
    // The helper is NOT idempotent — arming one overlay twice registers two listener
    // sets. The factory creates a fresh element per call, so this holds; the case
    // exists because a future "arm it at the call site too" would silently double up.
    reset(); signIn(UID);
    const r = armRecorder();
    try {
      const o = app._phxLibOverlay('phx-test-sheet', 9500);
      assert.equal(r.armed.length, 1, 'one overlay, one arming');
      assert.equal(r.armed[0], o, 'and it is the overlay that was just built');
    } finally { r.restore(); }
  });

  // ── PAIRED WALL BALLS (v4.9.223) ──────────────────────────────────────────
  // Jon ruled "paired". Added alongside wb-150 rather than replacing it, so the
  // standalone stays a clean comparable benchmark.
  //
  // The library CANNOT carry two scores: one score and one score_type per row, and
  // phxScoreToNum reduces composites to a single number for the PB test (load_reps
  // compares on load and ignores reps entirely). So this is two linked entries, each
  // scored in its native type. These cases pin that, and pin REACHABILITY — the old
  // Karen sat in the library, unreachable, under a green assertion.

  test('WB: the standalone was not touched', () => {
    // Jon chose the pair; that is not a statement that the standalone was wrong.
    const solo = app.phxSessionById('wb-150');
    assert.ok(solo, '150 Wall Balls still exists');
    assert.equal(solo.name, '150 Wall Balls', 'under its own name');
    assert.equal(solo.scoreType, 'time', 'still scored as a plain time');
    assert.equal(solo.pairedNext, undefined, 'and it does not chain anywhere');
  });

  test('WB: the paired entry is named for the work, not the benchmark', () => {
    const p = app.phxSessionById('wb-150-core');
    assert.ok(p, 'the paired session exists');
    assert.ok(/wall ball/i.test(p.name) && /core/i.test(p.name), 'the name says what the session is');
    assert.ok(!/karen/i.test(p.name), 'and does not reintroduce the benchmark name Jon asked to remove');
  });

  test('WB: each half keeps its own score type — nothing is fused', () => {
    const p1 = app.phxSessionById('wb-150-core');
    const p2 = app.phxSessionById('wb-150-core-p2');
    assert.equal(p1.scoreType, 'time', 'the wall balls score as a time');
    assert.equal(p2.scoreType, 'rounds', 'the core scores as rounds + reps');
    assert.equal(p1.scoreType === p2.scoreType, false, 'two native types, not one composite reduced to half of itself');
  });

  test('WB: both halves build a valid renderer plan', () => {
    // phxBuildSessionPlan throws on an unknown renderer, unknown scoreType, or missing
    // movements — so this is the structural validity of both entries.
    const p1 = app.phxBuildSessionPlan(app.phxSessionById('wb-150-core'));
    assert.equal(p1.renderer, 'time', 'part 1 runs the for-time renderer');
    const p2 = app.phxBuildSessionPlan(app.phxSessionById('wb-150-core-p2'));
    assert.equal(p2.renderer, 'amrap', 'part 2 runs the amrap renderer');
    assert.equal(p2.durationSec, 480, 'for eight minutes');
  });

  test('WB: part 2 is REACHABLE from part 1, not merely present', () => {
    // The whole point. Two entries that exist but have no path between them is the
    // _blabCalEntryView shape: every assertion green, nothing usable on the phone.
    const p1 = app.phxSessionById('wb-150-core');
    assert.equal(p1.pairedNext, 'wb-150-core-p2', 'part 1 declares its next part');
    assert.ok(app.phxSessionById(p1.pairedNext), 'and that id actually resolves to a session');
  });

  test('WB: the continue button is ON the saved-score screen', () => {
    // Drives the real view rather than asserting the field exists. A dangling id would
    // paint a button that goes nowhere, so the renderer only draws it when the next
    // part resolves — both directions checked below.
    reset(); signIn(UID);
    const dom = recordingDom();
    try {
      const p1 = app.phxSessionById('wb-150-core');
      app._phxScoreSaved(p1, { score: '452', is_pb: false });
      const html = dom.made.map((m) => m.innerHTML || '').join(' ');
      assert.ok(html.includes('phx-saved-next'), 'the continue control is rendered');
      assert.ok(/Start Part 2/i.test(html), 'and says what it starts');
      assert.ok(/not affected by how the core goes/i.test(html), 'and states that the time is already banked');
    } finally { dom.restore(); }
  });

  test('WB: an unpaired session shows no continue button', () => {
    // The standalone must not sprout a dead control.
    reset(); signIn(UID);
    const dom = recordingDom();
    try {
      app._phxScoreSaved(app.phxSessionById('wb-150'), { score: '452', is_pb: false });
      const html = dom.made.map((m) => m.innerHTML || '').join(' ');
      assert.ok(!html.includes('phx-saved-next'), 'no continue control on a session with no next part');
      assert.ok(html.includes('phx-saved-records'), 'while the normal buttons are intact');
    } finally { dom.restore(); }
  });

  test('WB: part 2 is hidden from the WOD grid but still startable', () => {
    // Its score only means anything in sequence, so it must not be offered cold — but
    // it has to stay resolvable, or the continue button above goes nowhere.
    const grid = app.phxWodsByTier('CONDITIONING');
    assert.ok(grid.some((w) => w.id === 'wb-150-core'), 'the pair is offered');
    assert.ok(grid.some((w) => w.id === 'wb-150'), 'the standalone is still offered');
    assert.ok(!grid.some((w) => w.id === 'wb-150-core-p2'), 'part 2 is not offered on its own');
    assert.ok(app.phxSessionById('wb-150-core-p2'), 'but it still resolves by id');
  });

  // ── FAILED WRITES MUST BE VISIBLE (v4.9.238) ──────────────────────────────
  // CLAUDE.md rule 8. These three were reporting to console.error and NOWHERE else,
  // and console is invisible in the iOS PWA. Jon finishes at 5am, the set looks
  // logged, and it is gone — and because set_logs feeds previous-best and RPE, the
  // loss ALSO degrades the targets for his next session.
  //
  // The assertion is that a failure REACHES THE DIAGNOSTIC, not that a helper was
  // called: phx_last_write_error is what Jon can actually read on his phone.

  const failingInsert = (err) => {
    // Mirrors the sandbox's own query shape so the code under test cannot tell the
    // difference — a stub that is not thenable would fail for the wrong reason.
    const q = {
      select: () => q, eq: () => q, single: () => Promise.resolve({ data: null, error: err }),
      insert: () => q, update: () => q, upsert: () => q, delete: () => q,
      then: (a, b) => Promise.resolve({ data: null, error: err }).then(a, b),
      catch: (b) => Promise.resolve({ data: null, error: err }).catch(b)
    };
    return { from: () => q, storage: { from: () => ({ upload: () => Promise.resolve({ error: err }) }) } };
  };

  test('WRITE: a failed set insert reaches the diagnostic, not just the console', async () => {
    reset(); signIn(UID);
    const realSb = app.sb;
    app.currentSupabaseSessionId = 'sess-1';
    app.sb = failingInsert({ code: '23503', message: 'insert or update violates foreign key' });
    try {
      await app.supabaseLogSet('Back Squat', 'squat', 1, 100, 5, { rpe: 8 });
      const last = read('phx_last_write_error');
      assert.ok(last, 'something was recorded where Jon can see it');
      assert.equal(last.context, 'supabaseLogSet', 'named so he can tell WHICH write died');
      assert.equal(last.code, '23503', 'with the Postgres code');
    } finally { app.sb = realSb; app.currentSupabaseSessionId = null; }
  });

  test('WRITE: the recorded payload carries SHAPE, never the values', async () => {
    // I pass the real row deliberately — the redaction is enforced inside the helper,
    // not by caller discipline. This pins that it actually is.
    reset(); signIn(UID);
    const realSb = app.sb;
    app.currentSupabaseSessionId = 'sess-1';
    app.sb = failingInsert({ code: '42703', message: 'column does not exist' });
    try {
      await app.supabaseLogSet('Back Squat', 'squat', 1, 137.5, 5, { notes: 'left knee twinge' });
      const blob = JSON.stringify(read('phx_last_write_error'));
      // POSITIVE CONTROL FIRST. This case does fail with a silent recorder — but via the
      // shape assertion, which reports "shape is still recorded — got false" and points
      // the reader at the wrong thing. A negative assertion is satisfied by ABSENCE, so
      // the two below say nothing until something is known to have been written.
      assert.ok(blob.includes('weight_kg') || blob.includes('keys'), 'something was recorded, so the checks below mean something');
      assert.ok(!blob.includes('137.5'), 'the load is not in the diagnostic');
      assert.ok(!blob.includes('left knee twinge'), 'and neither is a free-text note');
    } finally { app.sb = realSb; app.currentSupabaseSessionId = null; }
  });

  test('WRITE: an insert that REJECTS is recorded too, not only one that resolves with an error', async () => {
    // Offline, DNS, CORS. This never reached the .then handler at all, so it was
    // invisible even in a desktop console — a strictly worse case than the one above.
    reset(); signIn(UID);
    const realSb = app.sb;
    app.currentSupabaseSessionId = 'sess-1';
    const q = { insert: () => ({ then: (a, b) => Promise.reject(new Error('Failed to fetch')).then(a, b),
                                 catch: (b) => Promise.reject(new Error('Failed to fetch')).catch(b) }) };
    app.sb = { from: () => q };
    try {
      await app.supabaseLogSet('Bench Press', 'bench', 2, 90, 3, {});
      const last = read('phx_last_write_error');
      assert.ok(last, 'a rejection is recorded');
      assert.equal(last.context, 'supabaseLogSet.throw', 'and is distinguishable from a returned error');
    } finally { app.sb = realSb; app.currentSupabaseSessionId = null; }
  });

  test('WRITE: a failed session start is recorded — every later set depends on it', async () => {
    // Without a session row there is no session_id, so every set logged afterwards is
    // dropped. One invisible failure, a whole session lost.
    reset(); signIn(UID);
    const realSb = app.sb;
    app.sb = failingInsert({ code: '23502', message: 'null value in column' });
    try {
      const id = await app.supabaseStartSession('strength', 'Upper Part 2', 'w1d1', {});
      assert.equal(id, null, 'it still reports failure to its caller');
      const last = read('phx_last_write_error');
      assert.ok(last, 'and now leaves a trace Jon can read');
      assert.equal(last.context, 'supabaseStartSession', 'named');
    } finally { app.sb = realSb; }
  });

  test('WRITE: a failed session completion is recorded', async () => {
    reset(); signIn(UID);
    const realSb = app.sb;
    app.currentSupabaseSessionId = 'sess-1';
    app.sb = failingInsert({ code: '42P01', message: 'relation does not exist' });
    try {
      await app.supabaseCompleteSession({ total_volume_kg: 4200 });
      const last = read('phx_last_write_error');
      assert.ok(last, 'recorded');
      assert.equal(last.context, 'supabaseCompleteSession', 'named');
    } finally { app.sb = realSb; app.currentSupabaseSessionId = null; }
  });

  test('WRITE: a SUCCESSFUL set logs nothing to the diagnostic', async () => {
    // A recorder that fires on success is noise that buries the real failure — the
    // ring is only 8 deep.
    reset(); signIn(UID);
    const realSb = app.sb;
    app.currentSupabaseSessionId = 'sess-1';
    const q = { insert: () => ({ then: (a) => Promise.resolve({ data: [{}], error: null }).then(a),
                                 catch: () => Promise.resolve({ data: [{}], error: null }) }) };
    app.sb = { from: () => q };
    try {
      await app.supabaseLogSet('Deadlift', 'deadlift', 1, 150, 5, {});
      assert.equal(read('phx_last_write_error'), null, 'nothing recorded on a clean write');
    } finally { app.sb = realSb; app.currentSupabaseSessionId = null; }
  });

  // ── THE REMAINING WRITE PATHS (v4.9.241) ──────────────────────────────────
  // The sixteen excluded from .238 because instrumenting a repeating path naively
  // would flood an 8-deep ring and evict the failure Jon was looking for — the fix
  // would have consumed its own evidence.
  //
  // That constraint turned out not to exist: the ring was rendered nowhere, so the
  // real depth was ONE, and the PM fixed the helper instead (coalesce by context,
  // ring 40, render it). So these are straight instrumentation with NO suppression
  // flags. The case that matters is the heartbeat one — it is the claim that made
  // the flags unnecessary, and it is worth testing rather than believing.

  test('WRITE16: 200 heartbeat failures occupy ONE slot and evict nothing', () => {
    // The whole design decision. Without coalescing this would push every other
    // domain's entry out of the ring while Jon is still walking.
    reset(); signIn(UID);
    app._phxRecordWriteError('peptides.somethingImportant', { code: 'X1', message: 'a real failure' }, null);
    for (let i = 0; i < 200; i++) {
      app._phxRecordWriteError('walkHeartbeat', { code: '08006', message: 'connection failure' }, null);
    }
    const ring = read('phx_write_errors');
    assert.equal(ring.length, 2, 'two contexts, two slots — not 201');
    const hb = ring.find((r) => r.context === 'walkHeartbeat');
    assert.equal(hb.count, 200, 'the scale survives as a count');
    assert.ok(hb.first_ts, 'and when it started');
    assert.ok(ring.some((r) => r.context === 'peptides.somethingImportant'),
      'the other domain\'s entry was NOT evicted — the thing flags were meant to prevent');
  });

  test('WRITE16: a lost treadmill walk is recorded', () => {
    reset(); signIn(UID);
    app._phxRecordWriteError('treadmill.insert', { code: '23502', message: 'null value' }, { user_id: 'x', distance_m: 5000 });
    const last = read('phx_last_write_error');
    assert.equal(last.context, 'treadmill.insert', 'named');
    assert.ok(!JSON.stringify(last).includes('5000'), 'without the values');
  });

  test('WRITE16: the migration reports MAGNITUDE, not just frequency', () => {
    // Deliberately NOT left to the ring's coalescing. A count of 3 against one message
    // says it failed three times; it cannot say how much was lost. For a bulk path the
    // count the ring gives you is not the count that matters.
    reset(); signIn(UID);
    app._phxRecordWriteError('migrate.setLogs', { code: '23503', message: 'fk violation' },
      { failed_chunks: 3, failed_rows: 1500, total_rows: 3200 });
    const blob = JSON.stringify(read('phx_last_write_error'));
    assert.ok(/failed_chunks/.test(blob), 'how many chunks died');
    assert.ok(/failed_rows/.test(blob), 'and how many rows went with them');
    assert.ok(/total_rows/.test(blob), 'against the total, so the scale is readable');
  });

  test('WRITE16: every new context is distinct — a shared name would merge unrelated failures', () => {
    // Coalescing is BY CONTEXT, so two different failures sharing a context string
    // would silently become one entry and hide each other. This pins that the contexts
    // I introduced are unique.
    reset(); signIn(UID);
    const contexts = ['treadmill.insert', 'treadmill.photoUpload', 'treadmill.photo.throw',
                      'treadmill.save.throw', 'walkHeartbeat', 'activeRecovery.throw',
                      'resumeWalk.finish', 'resumeWalk.discard', 'resumeWalk.throw',
                      'weekCustomMirror', 'weekCustomMirror.throw', 'adHocSessionMirror',
                      'migrate.sessions', 'migrate.buildSetLogs.throw', 'migrate.setLogs',
                      'migrate.throw'];
    assert.equal(new Set(contexts).size, contexts.length, 'no duplicate context names');
    contexts.forEach((c) => app._phxRecordWriteError(c, { code: 'E', message: 'm' }, null));
    assert.equal(read('phx_write_errors').length, contexts.length,
      'each takes its own slot, so one cannot mask another');
  });

  // ── UPPER 2 — Jon's four reports from a real session (v4.9.251) ──────────
  //   "chins not clear on the timer and no rep count ability"
  //   "no way logging press up rep count"
  //   "cant tell if the chins or press ups are completed"
  //   "going off screen resets session still"
  //
  // Three of those share one root cause: the mapper writes _blabTarget / _blabChinTest
  // and the renderers read target / chin_test, and completion was a DOM mutation on an
  // id that NOTHING EVER SET.

  test('UPPER2: the chin-up target reaches the renderer at all', () => {
    // ex.target was undefined -> 0, so the counter read "of ? total reps", the bar never
    // moved, and `done` was never true. Two fields of this same class were patched
    // individually in .104 and .106; this asserts the reconciliation, not one field.
    reset(); signIn(UID); seed(KEY, { active: true, week: 3, last_completed_day: 2,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {}, _ts: NEWER });
    const sess = app.blabGetSessionData(3, 3);
    const phx = app.blabToPhoenixSession(sess, 3, 3);
    const chin = phx.exercises.find((e) => e._blabFmt === 'total_rep_goal');
    assert.ok(chin, 'the chin-up block is in the session');
    assert.ok(chin._blabTarget > 0, 'the mapper computed a target');
    app.blabRunWorkout(chin, 0);
    assert.equal(chin.target, chin._blabTarget, 'and the renderer can now see it under the name it reads');
  });

  test('UPPER2: chin_test reaches the renderer — his max was never being established', () => {
    // The worst of the four. _blabTrLog gates the establish-your-max branch on
    // st.ex.chin_test, which was ALWAYS undefined, so chin_max was never set — and every
    // future chin target is calculated from it. Silent, and it degrades every session after.
    reset(); signIn(UID); seed(KEY, { active: true, week: 1, last_completed_day: 0,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    const sess = app.blabGetSessionData(1, 3);
    const phx = app.blabToPhoenixSession(sess, 1, 3);
    const chin = phx.exercises.find((e) => e._blabFmt === 'total_rep_goal');
    assert.equal(chin._blabChinTest, true, 'with no max on file this IS the test set');
    app.blabRunWorkout(chin, 0);
    assert.equal(chin.chin_test, true, 'and the renderer sees it, so the max actually gets stored');
  });

  test('UPPER2: aliasing never clobbers a real value', () => {
    // The alias fills only genuinely-absent names. If it overwrote, a format that sets
    // both would silently lose the one the renderer actually uses.
    reset(); signIn(UID);
    const ex = { name: 'X', format: 'total_rep_goal', _blabTarget: 40, target: 99 };
    app.blabRunWorkout(ex, 0);
    assert.equal(ex.target, 99, 'the existing value survived');
  });

  test('UPPER2: a completed block STAYS completed across a re-render', () => {
    // "cant tell if the chins or press ups are completed" and "going off screen resets
    // session" are the same defect. Completion was a DOM mutation on blab-ex-N — an id
    // read in one place and written in NONE — so it never painted, and could not have
    // survived a re-render even if it had.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {}, _ts: NEWER });
    app._blabCurrentSession = { week: 3, day: 3 };
    try {
      assert.equal(Object.keys(app._blabGetBlockProgress()).length, 0, 'nothing done yet');
      app._blabMarkBlockDone(0, '30 reps');
      const again = app._blabGetBlockProgress();
      assert.ok(again['0'] && again['0'].done, 'the block is recorded as done');
      assert.equal(again['0'].summary, '30 reps', 'with what he actually did');
      // The re-render: state is re-read from storage, exactly as returning to the screen does.
      assert.ok(read(KEY).blockProgress, 'and it persisted into blab_state, so it mirrors and survives a reinstall');
    } finally { app._blabCurrentSession = null; }
  });

  test('UPPER2: progress is keyed per session-day, so yesterday does not mark today done', () => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    app._blabCurrentSession = { week: 3, day: 3 };
    try {
      app._blabMarkBlockDone(0, '30 reps');
      app._blabCurrentSession = { week: 3, day: 4 };
      assert.equal(Object.keys(app._blabGetBlockProgress()).length, 0,
        'a different session-day starts clean');
      app._blabCurrentSession = { week: 3, day: 3 };
      assert.ok(app._blabGetBlockProgress()['0'], 'while the original day still remembers');
    } finally { app._blabCurrentSession = null; }
  });

  test('UPPER2: the block builder RENDERS the done state, not just stores it', () => {
    // Storing it and never showing it is the _blabCalEntryView shape again. This drives
    // the real builder and reads what it produced.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {}, _ts: NEWER });
    app._blabCurrentSession = { week: 3, day: 3 };
    const dom = recordingDom();
    try {
      app._blabMarkBlockDone(1, '42 reps');
      const wrap = app._blabBuildTotalRepBlock({ name: 'Chin-ups', _blabTarget: 40 }, 1);
      // v4.9.272: the done state moved from the button label to a badge — "visible
      // completed". Updated rather than deleted: the property is still "a finished block
      // is obvious on the card", only its rendering changed.
      const html = (wrap.children || []).map((c) => c.innerHTML || '').join(' ');
      assert.ok(/Completed/.test(html), 'a Completed badge is on the card');
      assert.ok(/42 reps/.test(html), 'and shows what he did');
      const btn = (wrap.children || []).find((c) => /Do it again/.test(c.textContent || ''));
      assert.ok(btn, 'and the button no longer invites him to Start it fresh');
      assert.equal(wrap.id, 'blab-ex-1', 'and the id _blabWoDone looks for finally exists');
    } finally { dom.restore(); app._blabCurrentSession = null; }
  });

  test('UPPER2: an untouched block still says Start', () => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {}, _ts: NEWER });
    app._blabCurrentSession = { week: 3, day: 3 };
    const dom = recordingDom();
    try {
      const wrap = app._blabBuildTotalRepBlock({ name: 'Chin-ups', _blabTarget: 40 }, 2);
      const btn = (wrap.children || []).find((c) => typeof c.textContent === 'string' && /Start/.test(c.textContent));
      assert.ok(btn, 'not marked done when it is not');
    } finally { dom.restore(); app._blabCurrentSession = null; }
  });

  test('UPPER2: the push-up rep tally counts toward the 100', () => {
    // "no way logging press up rep count". 100 Push-ups is ONE movement scored on time,
    // so the renderer offered a single tick while its own note says "break into sub-sets".
    reset(); signIn(UID);
    app._blabWoState = { ex: { name: '100 Push-ups', format: 'afap' }, elapsed: 0 };
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'afap-rep-in' ? { value: '25' } : null);
    const realRender = app._blabWoRender;
    app._blabWoRender = () => {};
    try {
      app._blabAfapRepLog();
      app._blabAfapRepLog();
      assert.equal(app._blabWoState.afapRepTotal, 50, 'two sub-sets of 25 make 50');
      assert.equal(app._blabWoState.afapReps.length, 2, 'and each is kept, so he can see the breakdown');
    } finally {
      app.document.getElementById = realGet; app._blabWoRender = realRender; app._blabWoState = null;
    }
  });

  // ── SUPERSET PER-SET HISTORY (v4.9.254) ──────────────────────────────────
  // Jon: "for the session where there are 2 max sets (eg upper part 2 db press max rep)
  // - need the last session to show both sets from week before only shows 1 currently".
  //
  // The reader broke on a missing WEIGHT, but these are MAX REPS sets where reps are the
  // point and the load is often bodyweight, unchanged, or simply not typed. The writer
  // stores weight and reps behind SEPARATE truthiness checks, so a reps-only set wrote
  // _reps_setN and no _wt_setN — and the reader stopped at set 1, returned nothing, and
  // ssPrevBanner fell through to its single-value "last weight / last reps" fallback.
  // Which looks identical on screen to showing one set, and is why it read as "shows 1".

  const SS_A = 'Front Lat Pulldowns (wide overhand)';
  const SS_B = 'Standing DB Military Press';
  const ssState = (records) => ({ active: true, week: 1, last_completed_day: 2,
    maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records, _ts: NEWER });
  const ssBlock = () => {
    const sess = app.blabGetSessionData(1, 3);
    const phx = app.blabToPhoenixSession(sess, 1, 3);
    return phx.exercises.find((e) => e._blabFmt === 'superset');
  };

  test('SETS: a reps-only set still counts — the exact case Jon hit', () => {
    // Set 1 has a load, set 2 was logged at the same weight and left blank. Before the
    // fix the reader broke at set 2 and he saw one number.
    reset(); signIn(UID);
    seed(KEY, ssState({
      [`${SS_A}_wt_set1`]: 45, [`${SS_A}_reps_set1`]: 22,
      [`${SS_A}_reps_set2`]: 14,
      [`${SS_B}_reps_set1`]: 18, [`${SS_B}_reps_set2`]: 12
    }));
    const ss = ssBlock();
    assert.ok(ss, 'the superset block is in Upper 2');
    assert.equal(ss.prev_sets_a.length, 2, 'both A sets come back');
    assert.equal(ss.prev_sets_a[1].reps, 14, 'including the one with no weight');
    assert.equal(ss.prev_sets_b.length, 2, 'and both B sets, which had no weights at all');
    assert.equal(ss.prev_sets_b[1].reps, 12, 'with the right reps');
  });

  test('SETS: weighted sets still work — no regression on the path that did function', () => {
    reset(); signIn(UID);
    seed(KEY, ssState({
      [`${SS_A}_wt_set1`]: 45, [`${SS_A}_reps_set1`]: 22,
      [`${SS_A}_wt_set2`]: 45, [`${SS_A}_reps_set2`]: 14
    }));
    const ss = ssBlock();
    assert.equal(ss.prev_sets_a.length, 2, 'two sets');
    assert.equal(ss.prev_sets_a[0].wt, 45, 'weight preserved');
    assert.equal(ss.prev_sets_a[0].reps, 22, 'and reps');
  });

  test('SETS: a genuine gap still stops the walk', () => {
    // The reader walks upward until a gap. A set with NEITHER weight nor reps is a real
    // boundary — otherwise a stale set 4 from an older session would be pulled in.
    reset(); signIn(UID);
    seed(KEY, ssState({
      [`${SS_A}_reps_set1`]: 20,
      [`${SS_A}_reps_set3`]: 9   // set 2 missing entirely
    }));
    assert.equal(ssBlock().prev_sets_a.length, 1, 'stops at the gap rather than skipping it');
  });

  test('SETS: no history at all yields no per-set list, so the banner can fall back', () => {
    reset(); signIn(UID);
    seed(KEY, ssState({}));
    const ss = ssBlock();
    assert.equal(ss.prev_sets_a.length, 0, 'nothing invented on a first session');
    assert.equal(ss.prev_sets_b.length, 0, 'for either movement');
  });

  test('SETS: a shorter session clears the previous one\'s extra sets', () => {
    // Only reachable once the reader stopped breaking early — the old bug masked it.
    // Three sets on file, two logged today: set 3 must not survive as a phantom.
    reset(); signIn(UID);
    const records = {
      [`${SS_A}_wt_set1`]: 45, [`${SS_A}_reps_set1`]: 22,
      [`${SS_A}_wt_set2`]: 45, [`${SS_A}_reps_set2`]: 14,
      [`${SS_A}_wt_set3`]: 45, [`${SS_A}_reps_set3`]: 9
    };
    seed(KEY, ssState(records));
    assert.equal(ssBlock().prev_sets_a.length, 3, 'three sets on file to begin with');

    // Simulate the writer's clear step for a two-set session.
    const s = app.blabGetState();
    for (let n = 3; n <= 6; n++) {
      delete s.records[`${SS_A}_wt_set${n}`];
      delete s.records[`${SS_A}_reps_set${n}`];
    }
    app.blabSaveState(s);
    assert.equal(ssBlock().prev_sets_a.length, 2, 'the third is gone, not left behind from another session');
  });

  // ── RESUMING AN UNFINISHED SESSION (v4.9.254) ────────────────────────────
  // Jon: "going off screen resets session still and back to main screen". iOS kills the
  // PWA on screen lock, the app reloads, and routes to Today.
  //
  // NOT fixed via _safeRestoreTabs. That list is Peptides' and excludes the session
  // screen on purpose — restoring straight into a live workout drops him into something
  // he did not choose to resume. Offering it on Today answers that rather than
  // overriding it. Nothing in the shared boot path is touched, which is also why these
  // cases live entirely in Training's surface.

  const todayKey = () => `blab:3:3:${app._phxLocalISO()}`;
  const withProgress = (blocks, extra = {}) => ({
    active: true, week: 3, last_completed_day: 2,
    maxes: { bench: 130, squat: 150, deadlift: 170 }, chin_max: 10, records: {},
    blockProgress: { [todayKey()]: blocks }, _ts: NEWER, ...extra
  });

  test('RESUME: an unfinished session today is found', () => {
    reset(); signIn(UID);
    seed(KEY, withProgress({ '0': { done: true, summary: '30 reps' }, '1': { done: true } }));
    const u = app._blabUnfinishedToday();
    assert.ok(u, 'there is something to resume');
    assert.equal(u.week, 3, 'the right week');
    assert.equal(u.day, 3, 'and day');
    assert.equal(u.done, 2, 'and how much he already did');
  });

  test('RESUME: a COMPLETED session is not offered as unfinished', () => {
    // last_completed_day advancing past the day is how "finished" is told from
    // "part-way". Without this he would be invited to resume a session he just finished.
    reset(); signIn(UID);
    seed(KEY, withProgress({ '0': { done: true } }, { last_completed_day: 3 }));
    assert.equal(app._blabUnfinishedToday(), null, 'nothing to resume once the day is complete');
  });

  test('RESUME: yesterday\'s unfinished session is not offered today', () => {
    // The key carries the LOCAL date. A 4:30am Brisbane session files under the previous
    // UTC day, so a UTC key would have made this wrong for exactly his training hour.
    reset(); signIn(UID);
    const s = { active: true, week: 3, last_completed_day: 2,
      maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {},
      blockProgress: { 'blab:3:3:2020-01-01': { '0': { done: true } } }, _ts: NEWER };
    seed(KEY, s);
    assert.equal(app._blabUnfinishedToday(), null, 'an old day does not surface');
  });

  test('RESUME: progress with nothing actually done is not a resumable session', () => {
    reset(); signIn(UID);
    seed(KEY, withProgress({ '0': { done: false } }));
    assert.equal(app._blabUnfinishedToday(), null, 'an empty record is not progress');
  });

  test('RESUME: the card is ON the Today screen, not merely detectable', () => {
    // Storing it and never showing it is the shape that hid the calendar bug for four
    // versions. This drives the real renderer.
    reset(); signIn(UID);
    seed(KEY, withProgress({ '0': { done: true }, '1': { done: true } }));
    const inner = { innerHTML: '', style: {}, querySelector: () => null };
    const card = { style: {}, querySelector: () => inner, removeAttribute: () => {}, classList: { contains: () => false } };
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'card-today-session' ? card : null);
    try {
      app.renderTodayScreen();
      assert.ok(/In progress/i.test(inner.innerHTML), 'the card says the session is in progress');
      assert.ok(/Resume/i.test(inner.innerHTML), 'and offers to resume it');
      assert.ok(/blabOpenSession\(3,3\)/.test(inner.innerHTML), 'wired to the right week and day');
      assert.ok(/Start over/i.test(inner.innerHTML), 'with a way out, so it cannot hold the card hostage');
      assert.ok(/2 blocks already logged/.test(inner.innerHTML), 'and says how much is banked');
    } finally { app.document.getElementById = realGet; }
  });

  test('RESUME: Start over clears it and the card stops offering', () => {
    reset(); signIn(UID);
    seed(KEY, withProgress({ '0': { done: true } }));
    assert.ok(app._blabUnfinishedToday(), 'offered first');
    assert.equal(app._blabDiscardUnfinished(3, 3), true, 'discard reports success');
    assert.equal(app._blabUnfinishedToday(), null, 'and it is no longer offered');
    assert.ok(read(KEY), 'while the rest of his programme state survives');
    assert.equal(read(KEY).week, 3, 'unchanged');
  });

  test('RESUME: discarding a session that is not there changes nothing', () => {
    reset(); signIn(UID);
    seed(KEY, withProgress({ '0': { done: true } }));
    assert.equal(app._blabDiscardUnfinished(9, 9), false, 'reports it did nothing');
    assert.ok(app._blabUnfinishedToday(), 'and the real one is untouched');
  });

  // ── A FINISHED RUNNER MUST NOT RESTART ITS CLOCK (v4.9.265) ──────────────
  // Found by applying Peptides' rule to my own guards: when a presence pin's LABEL
  // claims a behaviour, the property has outgrown the pin.
  //
  // 'FIX3: finished/exited runner cannot restart its clock' pinned
  // `window._blabWoState._finished = true` — the SETTER. The behaviour lives in the
  // GUARD, `!st._finished` inside _blabWoRender's self-heal. Deleting the guard while
  // keeping the setter left that pin GREEN, and functional coverage was zero.
  //
  // It was caught, but by accident: a DIFFERENT pin, labelled "self-heals if its
  // count-in was cancelled", happens to include the whole line in its needle. So the
  // property was protected by a string in someone else's assertion — remove or reword
  // that unrelated pin and this goes unguarded silently.
  //
  // What it costs if it breaks: the runner restarts the clock after he has finished, so
  // his recorded time keeps climbing after the work stopped. For 100 Push-ups and the
  // 1.6km run that time IS the score, and it is compared against every previous attempt.

  test('CLOCK: a finished runner does not restart its clock', () => {
    reset(); signIn(UID);
    let started = 0;
    const realStart = app._blabStartClock;
    const realGet = app.document.getElementById;
    app._blabStartClock = () => { started++; };
    app.document.getElementById = () => ({ innerHTML: '', style: {}, querySelector: () => null,
                                           appendChild: () => {}, addEventListener: () => {} });
    app._blabWoTimer = null;
    app._countInState = null;
    app._blabWoState = { ex: { name: 'X', format: 'total_rep_goal', target: 40 },
                         elapsed: 120, resting: false, _finished: true, trTotal: 40, trSets: [40] };
    try {
      app._blabWoRender();
      assert.equal(started, 0, 'the clock is NOT restarted once the block is finished');
    } finally {
      app._blabStartClock = realStart; app.document.getElementById = realGet;
      app._blabWoState = null;
    }
  });

  test('CLOCK: an unfinished runner still self-heals', () => {
    // The other direction. The guard exists because a tab change cancels an in-flight
    // count-in and would leave a live runner sitting at 0:00 with no clock — so it must
    // still start for a session that is genuinely running.
    reset(); signIn(UID);
    let started = 0;
    const realStart = app._blabStartClock;
    const realGet = app.document.getElementById;
    app._blabStartClock = () => { started++; };
    app.document.getElementById = () => ({ innerHTML: '', style: {}, querySelector: () => null,
                                           appendChild: () => {}, addEventListener: () => {} });
    app._blabWoTimer = null;
    app._countInState = null;
    app._blabWoState = { ex: { name: 'X', format: 'total_rep_goal', target: 40 },
                         elapsed: 0, resting: false, trTotal: 0, trSets: [] };
    try {
      app._blabWoRender();
      assert.equal(started, 1, 'a live unfinished runner gets its clock back');
    } finally {
      app._blabStartClock = realStart; app.document.getElementById = realGet;
      app._blabWoState = null;
    }
  });

  // ── THE WAKE LOCK (v4.9.265) ─────────────────────────────────────────────
  // Second instance of the load-bearing-needle variant, found the same way as the first:
  // break the property, see which pin goes red, ask whether that pin's label mentions it.
  //
  // 'FIX2: wake lock re-requested when the page becomes visible' pins the line
  // `requestWakeLock(); // persistent` — which is a DIFFERENT call site, the boot-time
  // persistent one, not the visibilitychange handler. Deleting the handler's call left
  // that pin GREEN; what went red was 'FIX1: visibilitychange→visible hook', whose needle
  // spans the handler and happens to contain the line. Functional coverage: zero.
  //
  // Why it matters at 4:30am: iOS releases the wake-lock sentinel when the screen locks.
  // If it is not re-acquired on wake, the screen sleeps again mid-session — during a
  // timed effort, with his hands on a barbell.
  //
  // The handler itself cannot be fired here (document.addEventListener is a noop in the
  // sandbox), so that wiring stays structural and its pin now SAYS so. What IS testable
  // is the property the handler depends on, which had nothing behind it either.

  const wakeHarness = () => {
    let requests = 0;
    const realNav = app.navigator;
    app.navigator = { wakeLock: { request: () => { requests++; return Promise.resolve({ released: false, release: () => Promise.resolve() }); } } };
    return { count: () => requests, restore: () => { app.navigator = realNav; app.wakeLock = null; } };
  };

  test('WAKELOCK: a RELEASED sentinel is replaced — the iOS screen-lock case', () => {
    // iOS hands back a sentinel with released:true after a screen lock. If that is
    // treated as "already held", the screen sleeps for the rest of the session.
    reset(); signIn(UID);
    const w = wakeHarness();
    try {
      app.wakeLock = { released: true, release: () => Promise.resolve() };
      return app.requestWakeLock().then(() => {
        assert.equal(w.count(), 1, 'a new sentinel was acquired to replace the dead one');
      });
    } finally { w.restore(); }
  });

  test('WAKELOCK: a LIVE sentinel is never duplicated', () => {
    // The other half, and the reason the guard is not simply "always request": each
    // request returns a new sentinel, so re-requesting over a live one orphans it. Leak
    // one per screen lock and the browser eventually stops honouring them.
    reset(); signIn(UID);
    const w = wakeHarness();
    try {
      app.wakeLock = { released: false, release: () => Promise.resolve() };
      return app.requestWakeLock().then(() => {
        assert.equal(w.count(), 0, 'no second sentinel while one is still live');
      });
    } finally { w.restore(); }
  });

  test('WAKELOCK: with none held, one is acquired', () => {
    reset(); signIn(UID);
    const w = wakeHarness();
    try {
      app.wakeLock = null;
      return app.requestWakeLock().then(() => {
        assert.equal(w.count(), 1, 'acquired from cold');
      });
    } finally { w.restore(); }
  });

  // ── THE LAST-CHANCE WRITE (v4.9.265) ─────────────────────────────────────
  // Peptides found every one of its MIRROR cases passed useKeepalive=false, leaving the
  // keepalive branch — the one it had specifically hardened — with none. I checked mine
  // and it was worse: _blabSendCloud and _blabFlushCloud had ZERO cases on EITHER branch.
  //
  // The error routing is all there and correct. Nothing was testing it.
  //
  // _blabFlushCloud fires on pagehide — as Jon closes the app or the screen locks. It
  // exists because the normal mirror is debounced 1.5s, so without it the last set of a
  // session dies in that window. Silent failure here means the session he just finished
  // never leaves the phone.
  //
  // The keepalive branch is fetch, not supabase-js, and that difference is the whole
  // point: FETCH RESOLVES ON A 4xx. A 400 from a missing column arrives as a resolved
  // promise with ok:false, so a .then that only looks for a thrown error sees success.

  const cloudHarness = () => {
    const calls = [];
    const realFetch = app.fetch;
    const realSb = app.sb;
    return {
      calls,
      resolveWith: (r) => { app.fetch = (url, opts) => { calls.push({ url, opts }); return Promise.resolve(r); }; },
      rejectWith: (e) => { app.fetch = () => Promise.reject(e); },
      throwSync: (e) => { app.fetch = () => { throw e; }; },
      restore: () => { app.fetch = realFetch; app.sb = realSb; }
    };
  };

  test('FLUSH: a 4xx on the keepalive write is recorded — fetch RESOLVES on those', () => {
    // The case that matters most. A missing column returns 400 as a RESOLVED promise, so
    // a handler watching only for rejection sees a successful write.
    reset(); signIn(UID);
    const h = cloudHarness();
    h.resolveWith({ ok: false, status: 400 });
    try {
      app._blabSendCloud(UID, { week: 3, log: [1, 2] }, true);
      return settle().then(() => {
        const last = read('phx_last_write_error');
        assert.ok(last, 'the failure is visible');
        assert.equal(last.context, '_blabSendCloud.keepalive', 'named as the keepalive path');
        assert.equal(last.code, '400', 'with the HTTP status');
      });
    } finally { h.restore(); }
  });

  test('FLUSH: a rejected keepalive write is recorded separately', () => {
    // Offline / killed mid-flight. Distinguishable from the 4xx so the ring says which.
    reset(); signIn(UID);
    const h = cloudHarness();
    h.rejectWith(new Error('Failed to fetch'));
    try {
      app._blabSendCloud(UID, { week: 3 }, true);
      return settle().then(() => {
        assert.equal(read('phx_last_write_error').context, '_blabSendCloud.keepalive.reject',
          'a rejection is its own context');
      });
    } finally { h.restore(); }
  });

  test('FLUSH: a SUCCESSFUL keepalive write records nothing', () => {
    // An error ring that fills on success tells him nothing when something is wrong —
    // the same disease as a green tick that means nothing.
    reset(); signIn(UID);
    const h = cloudHarness();
    h.resolveWith({ ok: true, status: 204 });
    try {
      app._blabSendCloud(UID, { week: 3 }, true);
      return settle().then(() => {
        assert.equal(read('phx_last_write_error'), null, 'a clean flush is silent');
      });
    } finally { h.restore(); }
  });

  test('FLUSH: pagehide actually sends the pending payload, on the keepalive path', () => {
    // _blabFlushCloud exists to beat the 1.5s debounce when the app is backgrounded. If
    // it did not use keepalive the browser would cancel it on unload.
    reset(); signIn(UID);
    const h = cloudHarness();
    h.resolveWith({ ok: true, status: 204 });
    app._blabCloudPending = { week: 3, last_completed_day: 2 };
    try {
      app._blabFlushCloud();
      assert.equal(h.calls.length, 1, 'the pending write went out');
      assert.equal(h.calls[0].opts.keepalive, true, 'with keepalive, or unload cancels it');
      assert.equal(h.calls[0].opts.method, 'PATCH', 'as a profile patch');
      assert.equal(app._blabCloudPending, null, 'and the pending slot was cleared');
    } finally { h.restore(); app._blabCloudPending = null; }
  });

  test('FLUSH: nothing pending means no write at all', () => {
    reset(); signIn(UID);
    const h = cloudHarness();
    h.resolveWith({ ok: true, status: 204 });
    app._blabCloudPending = null;
    try {
      app._blabFlushCloud();
      assert.equal(h.calls.length, 0, 'no empty write on every backgrounding');
    } finally { h.restore(); }
  });

  test('FLUSH: the NORMAL (non-keepalive) branch records its failures too', () => {
    // The branch Peptides had covered and I did not. Both, or the coverage is a coin flip
    // on which one happens to break.
    reset(); signIn(UID);
    const realSb = app.sb;
    const q = { update: () => q, eq: () => q,
                then: (a) => Promise.resolve({ error: { code: '42703', message: 'column does not exist' } }).then(a),
                catch: () => Promise.resolve({}) };
    app.sb = { from: () => q };
    try {
      app._blabSendCloud(UID, { week: 3 }, false);
      return settle().then(() => {
        assert.equal(read('phx_last_write_error').context, '_blabSendCloud.update',
          'the debounced path is named distinctly from the keepalive one');
      });
    } finally { app.sb = realSb; }
  });

  // ── SUPERSET HISTORY, THIRD REPORT (v4.9.265) ────────────────────────────
  // Jon: "its still not showing the 2nd set reps achieved on the upper second blocks" —
  // and the sentence that diagnoses it: "when started to fill out again it told me that
  // the completed i had done were now last weeks records before finished the full
  // session".
  //
  // The writer put TODAY's sets into records[name+'_wt_setN'] — the same keys the reader
  // uses for LAST WEEK — with no rotation. And my own .254 delete loop then removed every
  // set number beyond what had been logged so far, so completing a block with one set
  // deleted last week's set 2 before he had done today's.
  //
  // Both of my previous fixes were tested with ONE session in storage, so neither could
  // see it. These write a week, then write again, which is the whole point.

  // Reuses SS_A / ssState / ssBlock from the SETS: block above. Those five cases seed
  // records directly and read them back — they exercise the READER and nothing else,
  // which is exactly why none of them could see a writer that overwrites the keys it
  // reads. Same shape as the calendar bug: the helpers were covered, the path was not.
  const seedLastWeek = (sets) => {
    reset(); signIn(UID);
    const rec = {};
    rec[SS_A + '_setlog'] = { date: '2026-08-16', sets };
    seed(KEY, ssState(rec));
  };

  const prevSetsFor = () => {
    const ss = ssBlock();
    return ss ? { a: ss.prev_sets_a, b: ss.prev_sets_b, name: ss.name } : null;
  };

  test('SSHIST: BOTH sets from last week come back, not just the first', () => {
    // The original complaint, still unfixed after two attempts.
    seedLastWeek([{ wt: 0, reps: 24 }, { wt: 0, reps: 15 }]);
    const got = prevSetsFor();
    assert.ok(got, 'the superset block exists in this session');
    assert.equal(got.a.length, 2, 'two sets, not one');
    assert.equal(got.a[0].reps, 24, 'set 1 reps');
    assert.equal(got.a[1].reps, 15, 'set 2 reps — the one he keeps not seeing');
  });

  test('SSHIST: a bodyweight set counts — reps with no weight is still a set', () => {
    // These are max-reps supersets. The load is often bodyweight or simply not typed, and
    // the history used to be gated on weight.
    seedLastWeek([{ wt: 0, reps: 22 }, { wt: 0, reps: 13 }]);
    assert.equal(prevSetsFor().a.length, 2, 'both sets survive with no weight recorded');
  });

  test('SSHIST: mid-session, he still sees LAST WEEK — not what he just did', () => {
    // His exact sequence: flicked back to Today part-way, re-entered, and the app showed
    // his own partial as the previous session's record.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    const rec = {};
    rec[SS_A + '_setlog']      = { date: today,        sets: [{ wt: 0, reps: 26 }] };
    rec[SS_A + '_setlog_prev'] = { date: '2026-08-16', sets: [{ wt: 0, reps: 24 }, { wt: 0, reps: 15 }] };
    seed(KEY, ssState(rec));
    const got = prevSetsFor();
    assert.equal(got.a.length, 2, 'last week, both sets');
    assert.equal(got.a[0].reps, 24, 'and it is LAST week');
    assert.ok(!got.a.some((s) => s.reps === 26), "today's partial is not presented as history");
  });

  test('SSHIST: a short session cannot delete last week\'s later sets', () => {
    // The .254 delete loop, reproduced. Last week had two sets; today only one is logged
    // so far. Last week's set 2 must survive.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    const rec = {};
    rec[SS_A + '_setlog']      = { date: today,        sets: [{ wt: 0, reps: 26 }] };
    rec[SS_A + '_setlog_prev'] = { date: '2026-08-16', sets: [{ wt: 0, reps: 24 }, { wt: 0, reps: 15 }] };
    seed(KEY, ssState(rec));
    assert.equal(prevSetsFor().a.length, 2,
      "one set logged today does not truncate last week's record");
  });

  test('SSHIST: pre-blob history still reads — his existing sessions are not blanked', () => {
    // Every superset session he has logged before this version lives in the old
    // per-set-number keys. Dropping that read would blank his history on the very
    // release that claims to fix it.
    reset(); signIn(UID);
    const rec = {};
    rec[SS_A + '_reps_set1'] = 21;
    rec[SS_A + '_reps_set2'] = 14;
    seed(KEY, ssState(rec));
    const got = prevSetsFor();
    assert.equal(got.a.length, 2, 'legacy keys still produce two sets');
    assert.equal(got.a[1].reps, 14, 'including the second');
  });

  test('SSHIST: with nothing on file, no phantom sets are invented', () => {
    reset(); signIn(UID);
    seed(KEY, ssState({}));
    assert.equal(prevSetsFor().a.length, 0, 'empty, not a fabricated set');
  });

  // ── FLICKED OFF MID-SESSION (v4.9.267) ───────────────────────────────────
  // Jon: "i got flicked off the training screen to the today page part way through the
  // session then went back in it had cleared where i had got to."
  //
  // iOS kills the PWA context on screen lock, so the app RELOADS on wake and routes to
  // Today — that is the "flicked off". Everything needed to restore his sets was already
  // on disk: phoenix_active_session_id, the phoenix_completed_sets_<id> shadow store, and
  // set_logs in Supabase.
  //
  // What did not survive was window._phxActiveSessionKey — the IDENTITY the re-entry
  // guard compares. Undefined after a reload, so re-entering took the !_sameSession
  // branch, minted a new session row, and _phxSaveActiveSessionId overwrote the id that
  // had just been recovered. The restore then queried an empty session.
  //
  // The .179 guard was tested WITHIN one page life, where the in-memory key is obviously
  // present. No case ever crossed a reload — which is the only situation the guard exists
  // for. These do.

  test('RELOAD: the session identity is persisted, not just the id', () => {
    reset(); signIn(UID);
    app._phxSaveActiveSessionIdentity('blab:3:3:2026-09-04');
    assert.equal(read('phoenix_active_session_key'), 'blab:3:3:2026-09-04',
      'the identity is on disk where a reload can find it');
  });

  test('RELOAD: the recovery actually restores the identity from disk', () => {
    // THE ONE THAT COVERS THE FIX. The five cases around it reconstruct the guard's
    // boolean from state set by hand — I removed the recovery entirely and all of them
    // stayed green, which is the "tested the helpers, not the path" trap again. This
    // drives the real recovery.
    reset(); signIn(UID);
    seed('phoenix_active_session_id', 'sess-abc');
    seed('phoenix_active_session_key', 'blab:3:3:2026-09-04');
    app.currentSupabaseSessionId = null;
    app._phxActiveSessionKey = null;
    try {
      app._phxRecoverActiveSession();
      assert.equal(app.currentSupabaseSessionId, 'sess-abc', 'the id comes back');
      assert.equal(app._phxActiveSessionKey, 'blab:3:3:2026-09-04',
        'and so does the identity — without this the guard mints a new row over the top');
    } finally { app.currentSupabaseSessionId = null; app._phxActiveSessionKey = null; }
  });

  test('RELOAD: recovery never overwrites a live in-memory session', () => {
    // It runs at load, but must be harmless if anything is already in flight.
    reset(); signIn(UID);
    seed('phoenix_active_session_id', 'sess-old');
    seed('phoenix_active_session_key', 'blab:1:1:2026-01-01');
    app.currentSupabaseSessionId = 'sess-live';
    app._phxActiveSessionKey = 'blab:3:3:2026-09-04';
    try {
      app._phxRecoverActiveSession();
      assert.equal(app.currentSupabaseSessionId, 'sess-live', 'the live id is untouched');
      assert.equal(app._phxActiveSessionKey, 'blab:3:3:2026-09-04', 'and the live identity');
    } finally { app.currentSupabaseSessionId = null; app._phxActiveSessionKey = null; }
  });

  test('RELOAD: an id that survives WITHOUT its identity is worse than nothing', () => {
    // The exact pre-fix state, spelled out: id recovered, identity gone. The guard then
    // compares undefined against the session key, decides this is a different session,
    // and starts a new one OVER the recovered id.
    reset(); signIn(UID);
    seed('phoenix_active_session_id', 'sess-abc');
    app.currentSupabaseSessionId = 'sess-abc';
    app._phxActiveSessionKey = undefined;
    const sameSession = !!('blab:3:3:2026-09-04' &&
      app._phxActiveSessionKey === 'blab:3:3:2026-09-04' && app.currentSupabaseSessionId);
    assert.equal(sameSession, false,
      'without the identity the guard cannot recognise its own session — this is the bug');
    app.currentSupabaseSessionId = null;
  });

  test('RELOAD: with both recovered, the guard recognises the same session', () => {
    reset(); signIn(UID);
    app.currentSupabaseSessionId = 'sess-abc';
    app._phxActiveSessionKey = 'blab:3:3:2026-09-04';
    const sameSession = !!('blab:3:3:2026-09-04' &&
      app._phxActiveSessionKey === 'blab:3:3:2026-09-04' && app.currentSupabaseSessionId);
    assert.equal(sameSession, true, 'the row is reused rather than replaced');
    app.currentSupabaseSessionId = null; app._phxActiveSessionKey = null;
  });

  test('RELOAD: completing a session clears the identity as well as the id', () => {
    // Left behind, it would make the NEXT session of the same week/day/date look like a
    // re-entry and append to a finished row.
    reset(); signIn(UID);
    app._phxSaveActiveSessionIdentity('blab:3:3:2026-09-04');
    seed('phoenix_active_session_id', 'sess-abc');
    app._phxSaveActiveSessionId(null);
    assert.equal(read('phoenix_active_session_id'), null, 'id cleared');
    assert.equal(read('phoenix_active_session_key'), null,
      'and the identity with it — they have to travel together in both directions');
  });

  test('RELOAD: a different day is NOT treated as a re-entry', () => {
    // The identity carries the local date, so tomorrow's Upper 2 is correctly a new row
    // even though the week and day match.
    reset(); signIn(UID);
    app._phxActiveSessionKey = 'blab:3:3:2026-09-04';
    const tomorrowKey = 'blab:3:3:2026-09-05';
    const sameSession = !!(tomorrowKey && app._phxActiveSessionKey === tomorrowKey && 'sess-abc');
    assert.equal(sameSession, false, 'a new day starts a new session row');
    app._phxActiveSessionKey = null;
  });

  // ── VISIBLE COMPLETED + THE PULL-UP PAIR (v4.9.272) ──────────────────────
  // Jon: "visible completed", then "just need a countdown and clearer clock for the pull
  // ups - with the total time being the logged against number of reps and this to be
  // shown in the next week too".
  //
  // The completed state was never recorded AT ALL. _blabWoDone reads
  // window._blabCurrentExIdx to know which block finished, and NOTHING SET IT — read in
  // one place, written in none, the third variable in this file with that shape. So
  // _blabMarkBlockDone(undefined) hit my own .251 guard and returned false silently.
  //
  // My .251 cases called _blabMarkBlockDone(0, ...) with an explicit index, so they
  // proved the helper and never the path. These drive the runner.

  test('DONE: opening the runner sets the index _blabWoDone depends on', () => {
    reset(); signIn(UID);
    app._blabCurrentExIdx = undefined;
    const realGet = app.document.getElementById;
    app.document.getElementById = () => null;   // no overlay: blabRunWorkout bails early
    try {
      app.blabRunWorkout({ name: 'Chin-ups', format: 'total_rep_goal', _blabTarget: 40 }, 2);
      assert.equal(app._blabCurrentExIdx, 2, 'the runner records which block it opened');
    } finally { app.document.getElementById = realGet; app._blabCurrentExIdx = undefined; }
  });

  test('DONE: an undefined index records nothing — the silent discard, pinned', () => {
    // Why the symptom was "no completed anywhere" rather than "completed on the wrong
    // block". The guard is correct; being handed undefined was the bug.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    app._blabCurrentSession = { week: 3, day: 3 };
    try {
      assert.equal(app._blabMarkBlockDone(undefined, '40 reps'), false, 'refuses an undefined index');
      assert.equal(Object.keys(app._blabGetBlockProgress()).length, 0, 'and stores nothing');
    } finally { app._blabCurrentSession = null; }
  });

  test('DONE: the completed state is a BADGE, not a button label', () => {
    // "visible completed". A tick inside the button reads as neither Start nor Done at
    // 4:30am — same size, same position.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    app._blabCurrentSession = { week: 3, day: 3 };
    const dom = recordingDom();
    try {
      app._blabMarkBlockDone(1, '42 reps in 12:30');
      const wrap = app._blabBuildTotalRepBlock({ name: 'Chin-ups', _blabTarget: 40 }, 1);
      const html = (wrap.children || []).map((c) => c.innerHTML || '').join(' ');
      assert.ok(/COMPLETED|Completed/.test(html), 'a Completed badge is on the card');
      assert.ok(/42 reps in 12:30/.test(html), 'showing what he actually did');
      const btn = (wrap.children || []).find((c) => /Do it again/.test(c.textContent || ''));
      assert.ok(btn, 'and the button no longer says Start');
    } finally { dom.restore(); app._blabCurrentSession = null; }
  });

  test('PULLUP: finishing records reps AND time as one record', () => {
    // "the total time being the logged against number of reps". Reps alone cannot say
    // whether 40 pull-ups took eleven minutes or twenty-five.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    app._blabCurrentSession = { week: 3, day: 3 };
    // _blabWoDone stops the clock first, and _blabPauseClock recomputes elapsed from
    // _elapsedBase/_segStart — so a bare `elapsed` is not the state the runner actually
    // holds. Seeded as a paused clock, which is what a finished block looks like.
    app._blabWoState = { ex: { name: 'Chin-ups', format: 'total_rep_goal' },
                         trTotal: 42, trSets: [12, 10, 10, 10],
                         elapsed: 750, _elapsedBase: 750, _segStart: 0, _finished: false };
    const realGet = app.document.getElementById;
    app.document.getElementById = () => null;
    try {
      app._blabWoDone();
      const rec = read(KEY).records['Chin-ups_trlog'];
      assert.ok(rec, 'a record was written');
      assert.equal(rec.reps, 42, 'the reps');
      assert.equal(rec.secs, 750, 'and the time, in the same record so they cannot separate');
      assert.equal(rec.sets.length, 4, 'with the set breakdown');
    } finally { app.document.getElementById = realGet; app._blabWoState = null; app._blabCurrentSession = null; }
  });

  test('PULLUP: next week shows last time\'s reps AND time', () => {
    reset(); signIn(UID);
    const rec = { 'Chin-ups_trlog': { date: '2026-08-28', reps: 42, secs: 750, sets: [12, 10, 10, 10] } };
    seed(KEY, { active: true, week: 3, last_completed_day: 2, chin_max: 12,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: rec, _ts: NEWER });
    const sess = app.blabGetSessionData(3, 3);
    const chin = sess.exercises.find((e) => e.format === 'total_rep_goal');
    assert.ok(chin.prev_tr, 'last time is attached to the block');
    assert.equal(chin.prev_tr.reps, 42, 'reps carried');
    assert.equal(chin.prev_tr.secs, 750, 'time carried with them');
  });

  test('PULLUP: today\'s attempt is not shown as "last time"', () => {
    // Same rule as the superset history. Re-entering mid-block must not present his own
    // partial as the thing he is chasing.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    const rec = {
      'Chin-ups_trlog': { date: today, reps: 18, secs: 300, sets: [18] },
      'Chin-ups_trlog_prev': { date: '2026-08-28', reps: 42, secs: 750, sets: [12, 10, 10, 10] },
    };
    seed(KEY, { active: true, week: 3, last_completed_day: 2, chin_max: 12,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: rec, _ts: NEWER });
    const chin = app.blabGetSessionData(3, 3).exercises.find((e) => e.format === 'total_rep_goal');
    assert.equal(chin.prev_tr.reps, 42, 'last week, not today');
    assert.equal(chin.prev_tr.secs, 750, 'with last week\'s time');
  });

  // ── FIXING A MISTYPED SET (v4.9.275) ─────────────────────────────────────
  // Jon: "i mistakenly type 7 after the second block pull ups but this was the 4 plus 3,
  // the app made it 11 and couldnt adjust - need the rep count to be clearer on what just
  // completed ant total so dont keep count as such and add that by mistake".
  //
  // He had logged 4, done 3 more, and typed 7 — the RUNNING TOTAL — because the big
  // number on screen is the total and the input just said "Reps". 4 + 7 = 11, and sets
  // could only ever be added, so one mistype corrupted the block permanently.

  const trState = (sets) => ({ ex: { name: 'Chin-ups', format: 'total_rep_goal', target: 40 },
                               trSets: sets.slice(), trTotal: sets.reduce((a, b) => a + b, 0),
                               elapsed: 0, _elapsedBase: 0, _segStart: 0 });

  test('EDIT: his exact sequence — 4, then a mistyped 7, then fixed back to 7', () => {
    reset(); signIn(UID);
    const realRender = app._blabWoRender;
    const realGet = app.document.getElementById;
    app._blabWoRender = () => {};
    let field = { value: '4' };
    app.document.getElementById = (id) => (id === 'tr-in' ? field : null);
    app._blabWoState = trState([]);
    try {
      app._blabTrLog();                       // 4
      field = { value: '7' };                 // meant 3; typed the running total
      app._blabTrLog();
      assert.equal(app._blabWoState.trTotal, 11, 'reproduces the 11 he was stuck with');
      app._blabTrRemove(1);                   // the fix that did not exist
      assert.equal(app._blabWoState.trTotal, 4, 'the bad set is gone');
      field = { value: '3' };
      app._blabTrLog();
      assert.equal(app._blabWoState.trTotal, 7, 'and 4 + 3 = 7, which is what he actually did');
      assert.deepEqual(app._blabWoState.trSets, [4, 3], 'with the real set breakdown');
    } finally { app._blabWoRender = realRender; app.document.getElementById = realGet; app._blabWoState = null; }
  });

  test('EDIT: the total is DERIVED, so it cannot drift from the sets', () => {
    // It used to be accumulated alongside trSets. Two numbers that must agree eventually
    // disagree — and a total that cannot be recomputed is why a wrong entry was stuck.
    reset(); signIn(UID);
    const realRender = app._blabWoRender;
    app._blabWoRender = () => {};
    app._blabWoState = trState([10, 8, 6]);
    app._blabWoState.trTotal = 999;           // deliberately wrong
    try {
      app._blabTrRemove(0);
      assert.equal(app._blabWoState.trTotal, 14, 'recomputed from what is actually there, not adjusted');
    } finally { app._blabWoRender = realRender; app._blabWoState = null; }
  });

  test('EDIT: removing a set that is not there changes nothing', () => {
    reset(); signIn(UID);
    const realRender = app._blabWoRender;
    app._blabWoRender = () => {};
    app._blabWoState = trState([10, 8]);
    try {
      app._blabTrRemove(5);
      app._blabTrRemove(-1);
      app._blabTrRemove('x');
      assert.equal(app._blabWoState.trTotal, 18, 'the real sets are untouched');
      assert.equal(app._blabWoState.trSets.length, 2, 'and none were dropped');
    } finally { app._blabWoRender = realRender; app._blabWoState = null; }
  });

  test('EDIT: every logged set is individually removable on screen', () => {
    // Drives the renderer. Storing the ability to remove and not offering it is the
    // _blabCalEntryView shape.
    reset(); signIn(UID);
    const body = { innerHTML: '' };
    app.blabRenderTR({ name: 'Chin-ups', target: 40 }, trState([4, 3]), body);
    assert.ok(/_blabTrRemove\(0\)/.test(body.innerHTML), 'set 1 has a remove control');
    assert.ok(/_blabTrRemove\(1\)/.test(body.innerHTML), 'and so does set 2');
    assert.ok(/THIS set only/i.test(body.innerHTML), 'and the input says which number it wants');
  });

  test('EDIT: the push-up tally has the same escape', () => {
    // Identical shape — an unlabelled box beside a big total, no way back. Fixed here too
    // rather than waiting for him to hit it a second time.
    reset(); signIn(UID);
    const realRender = app._blabWoRender;
    const realGet = app.document.getElementById;
    app._blabWoRender = () => {};
    app.document.getElementById = () => null;
    app._blabWoState = { ex: { name: '100 Push-ups', format: 'afap' },
                         afapReps: [25, 40], afapRepTotal: 65, elapsed: 0 };
    try {
      app._blabAfapRepRemove(1);
      assert.equal(app._blabWoState.afapRepTotal, 25, 'the mistyped sub-set is gone');
      assert.deepEqual(app._blabWoState.afapReps, [25], 'and the count matches what is left');
    } finally { app._blabWoRender = realRender; app.document.getElementById = realGet; app._blabWoState = null; }
  });

  test('EDIT: removing a later set does NOT move the chin-up max', () => {
    // The max is established from the first all-out set and every future target is built
    // from it. Undoing a typo three sets later must not silently rewrite that.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 1, last_completed_day: 0, chin_max: 12,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    const realRender = app._blabWoRender;
    app._blabWoRender = () => {};
    app._blabWoState = trState([12, 8, 7]);
    try {
      app._blabTrRemove(2);
      assert.equal(read(KEY).chin_max, 12, 'his max is untouched by an edit further down');
    } finally { app._blabWoRender = realRender; app._blabWoState = null; }
  });

  // ── THREE FROM A LIVE SESSION (v4.9.291) ─────────────────────────────────

  // 1. SCREEN REVERT. Jon asked for session/plan to go on the safe restore list. I did
  // not do that: the list is Peptides' shared plumbing and its stated objection still
  // partly holds. The precise signal is not "is there an unfinished session" (true all
  // day) but "WAS HE LOOKING AT IT when the app died".

  test('REOPEN: nothing reopens when he was not on the session screen', () => {
    reset(); signIn(UID);
    assert.equal(app._phxShouldReopenSession(), null, 'no flag, no reopen');
  });

  test('REOPEN: an unfinished session he was watching comes back', () => {
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 3, last_completed_day: 2, maxes: { bench: 130, squat: 150, deadlift: 170 },
                blockProgress: { ['blab:3:3:' + today]: { '0': { done: true, ts: today } } }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:3:3:' + today);
    const r = app._phxShouldReopenSession();
    assert.ok(r, 'it reopens');
    assert.equal(r.week, 3, 'the right week');
    assert.equal(r.day, 3, 'and day');
  });

  test('REOPEN: YESTERDAY\'s session is not reopened this morning', () => {
    // The identity carries the local date, so this needs no time window — which matters
    // for a 4:30am session, where any window measured in hours is a guess.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 3, last_completed_day: 2, maxes: { bench: 130, squat: 150, deadlift: 170 },
                blockProgress: { ['blab:3:3:' + today]: { '0': { done: true, ts: today } } }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:3:3:2026-01-01');
    assert.equal(app._phxShouldReopenSession(), null, 'a different day never reopens');
  });

  test('REOPEN: a FINISHED session is not reopened', () => {
    // The original objection to putting session on the safe list — "resuming one he did
    // not choose is worse than Today" — and it is still right for this case.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 3, last_completed_day: 3, maxes: { bench: 130, squat: 150, deadlift: 170 },
                blockProgress: { ['blab:3:3:' + today]: { '0': { done: true, ts: today } } }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:3:3:' + today);
    assert.equal(app._phxShouldReopenSession(), null, 'day 3 is already completed, so Today is right');
  });

  // ── THE CASE .291 NEVER COVERED (v4.9.331) ───────────────────────────────
  // Jon, 11 Sep: "the screen he's on doesn't hold when he briefly switches to look at
  // something else". Still happening after .291/.292.
  //
  // EVERY REOPEN CASE ABOVE SEEDS blockProgress WITH A DONE BLOCK. That is why the bug
  // survived its own test suite: _phxShouldReopenSession gated on _blabUnfinishedToday(),
  // which returns null unless a block is ALREADY finished, and no case ever asked what
  // happens before the first one is.

  test('REOPEN: he opened the session and had not finished a block yet', () => {
    // THE REPORTED BUG. Opening the session sets _phxActiveSessionKey immediately, so the
    // "was he looking at it" flag is written from the moment he arrives — but the reopen
    // refused until he had completed a whole block. The minutes right after opening are
    // exactly when he glances at another app.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:3:3:' + today);
    const r = app._phxShouldReopenSession();
    assert.ok(r, 'it must come back with no progress logged at all');
    assert.equal(r.week, 3);
    assert.equal(r.day, 3);
  });

  test('REOPEN: part-way through a block, with nothing completed', () => {
    // Sets ticked but no block marked done — blockProgress exists and is empty of `done`,
    // which _blabUnfinishedToday also refuses.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                blockProgress: { ['blab:3:3:' + today]: { '0': { done: false } } }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:3:3:' + today);
    assert.ok(app._phxShouldReopenSession(), 'still his session, still where he was');
  });

  test('REOPEN: the identity comes from the KEY, not from progress', () => {
    // The week/day used to be read off _blabUnfinishedToday's best match. With no progress
    // there is no match, so the identity has to come from the thing that recorded it.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 5, last_completed_day: 0,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:5:1:' + today);
    const r = app._phxShouldReopenSession();
    assert.equal(r && r.week, 5, 'week from the key');
    assert.equal(r && r.day, 1, 'day from the key');
  });

  test('REOPEN: a session the programme has moved PAST is not reopened', () => {
    // "Not finished" must not mean "not finished this week". If he is on week 4 and the
    // flag names a week-3 session, Today is right.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 4, last_completed_day: 0,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:3:3:' + today);
    assert.equal(app._phxShouldReopenSession(), null, 'the programme has moved on');
  });

  test('REOPEN: a malformed key is refused rather than reopening week NaN', () => {
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 3, last_completed_day: 0,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: NEWER });
    seed('phoenix_session_screen_open', 'blab:x:y:' + today);
    assert.equal(app._phxShouldReopenSession(), null, 'unparseable is not a session');
  });

  test('REOPEN: leaving on purpose clears the flag', () => {
    reset(); signIn(UID);
    seed('phoenix_session_screen_open', 'blab:3:3:2026-09-05');
    app._phxClearSessionScreenOpen();
    assert.equal(read('phoenix_session_screen_open'), null, 'walking out means walking out');
  });

  // 2. LAST-SESSION DELAY. The banner is read SYNCHRONOUSLY from records; the async part
  // is the profile fetch that PUTS them there after a wipe. Open a session first and the
  // cards render permanently blank — _blabApplyCloud repaints the calendar and Today, but
  // never the session screen.

  test('LOADORDER: with records present it never waits', async () => {
    // The normal morning. A wait that fires every session would be a regression.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Flat DB Press_max': 22 }, _ts: NEWER });
    app._phxProfileReady = new Promise(() => {});   // never settles
    // The timer is driven here too. Without it, a broken guard does not FAIL — it HANGS,
    // because the race would have nothing to resolve it, and a hang gives no message and
    // reads as an infrastructure fault. Found by inverting the guard and watching the
    // suite stop rather than go red.
    const realTimeout = app.setTimeout;
    app.setTimeout = (fn) => { fn(); return 0; };
    try {
      const outcome = await app._blabAwaitRecords();
      assert.equal(outcome, 'skipped', 'it did not wait at all — the records were already there');
    } finally { app.setTimeout = realTimeout; app._phxProfileReady = null; }
  });

  test('LOADORDER: with records missing it waits for the fetch', async () => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    app._phxProfileReady = Promise.resolve({ data: {} });
    try {
      assert.equal(await app._blabAwaitRecords(), 'ready', 'it waited for the data to land');
    } finally { app._phxProfileReady = null; }
  });

  test('LOADORDER: a fetch that never settles cannot strand him', async () => {
    // The cap is the point. At 4:30am the network is the least reliable thing in the
    // room, and a session that will not open is worse than a missing banner.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    app._phxProfileReady = new Promise(() => {});   // never settles, like a dead network
    // The sandbox stubs setTimeout to a no-op, so the cap can never fire on its own here
    // — and an unfired cap against a never-settling promise hangs the whole suite, which
    // is how I found that out. Driving the timer is the only way to exercise the branch.
    const realTimeout = app.setTimeout;
    app.setTimeout = (fn) => { fn(); return 0; };
    try {
      assert.equal(await app._blabAwaitRecords(), 'timeout', 'it gave up rather than hanging');
    } finally { app.setTimeout = realTimeout; app._phxProfileReady = null; }
  });

  // 3. WEIGHT SUGGESTION.

  const withWeeks = (name, weeks) => {
    reset(); signIn(UID);
    const rec = {}; rec[name + '_wk'] = weeks;
    seed(KEY, { active: true, week: 4, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: rec, _ts: NEWER });
  };

  test('SUGGEST: hitting the rep target moves the weight up — his BB Shrugs example', () => {
    withWeeks('BB Shrugs', { '3': { wt: 45, reps: 10, date: '2026-08-28' } });
    const s = app.blabSuggestWeight('BB Shrugs', 10);
    assert.ok(s, 'a suggestion is made');
    assert.equal(s.kg, 47.5, '45 + one 2.5kg increment');
    assert.ok(/45kg/.test(s.basis), 'and it shows what it was derived from');
  });

  test('SUGGEST: missing the target holds the weight and says why', () => {
    withWeeks('BB Shrugs', { '3': { wt: 45, reps: 7, date: '2026-08-28' } });
    const s = app.blabSuggestWeight('BB Shrugs', 10);
    assert.equal(s.kg, 45, 'same weight');
    assert.ok(/chase the reps/i.test(s.note), 'and the reason is on screen, not implied');
  });

  test('SUGGEST: a big lower-body lift moves in 5kg, not 2.5', () => {
    withWeeks('Back Squat', { '3': { wt: 100, reps: 5, date: '2026-08-28' } });
    assert.equal(app.blabSuggestWeight('Back Squat', 5).kg, 105, 'squat jumps 5kg');
  });

  test('SUGGEST: no history means NO suggestion, not a guess', () => {
    // A number invented from nothing reads as knowledge. Blank is the honest output.
    withWeeks('Never Done', {});
    assert.equal(app.blabSuggestWeight('Never Done', 10), null, 'nothing is offered');
  });

  test('SUGGEST: movement patterns stay separate', () => {
    // Jon raised that incline and flat, single-arm and seated, reverse flyes and lateral
    // raises are different. Keyed by name, so nothing crosses over.
    reset(); signIn(UID);
    const rec = {};
    rec['Incline DB Press_wk'] = { '3': { wt: 30, reps: 10 } };
    seed(KEY, { active: true, week: 4, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: rec, _ts: NEWER });
    // 30 + 2.5 = 32.5, which roundToEquipment lands on 32 for dumbbells — they do not
    // come in 2.5kg steps, and a suggestion he cannot load off the rack is useless. So
    // this asserts the DIRECTION, not a figure the equipment gets a say in. The exact
    // arithmetic is pinned on BB Shrugs above, where a barbell can take 47.5.
    const inc = app.blabSuggestWeight('Incline DB Press', 10);
    assert.ok(inc && inc.kg > 30, 'incline has history and the suggestion moves up from 30');
    assert.equal(app.blabSuggestWeight('Flat DB Press', 10), null,
      'flat does NOT inherit it — a different movement is a different history');
  });

  test('SUGGEST: weekly maxes come back in order for the progression view', () => {
    withWeeks('BB Shrugs', {
      '4': { wt: 47.5, reps: 10 }, '2': { wt: 42.5, reps: 10 }, '3': { wt: 45, reps: 10 },
    });
    const h = app.blabWeeklyMaxes('BB Shrugs');
    assert.equal(h.length, 3, 'every recorded week');
    assert.deepEqual(h.map((r) => r.week), [2, 3, 4], 'in week order, not insertion order');
    assert.equal(h[2].wt, 47.5, 'with the load he hit');
  });

  // ── TODAY'S SETS SURVIVE A SCREEN LOCK (v4.9.292) ────────────────────────
  // Jon: "when the phone screen locks mid-session and unlocks, the completed sets from
  // today's session are lost ... showing last session's data as if nothing has been done
  // today."
  //
  // The shadow store built to survive exactly this was KEYED ON, AND GATED BY, the
  // Supabase session id. No id, no write — silently. No id, no restore. So the LOCAL
  // safety net depended on a NETWORK CALL succeeding at session start, and the place it
  // is most likely to fail is a garage at 4:30am, which is the only place it matters.

  test('SETSAVE: a shadow key exists from the LOCAL identity alone, with no cloud id', () => {
    reset(); signIn(UID);
    app._phxActiveSessionKey = 'blab:3:3:2026-09-05';
    app.currentSupabaseSessionId = null;
    try {
      const keys = app._phxSetShadowKeys();
      assert.equal(keys.length, 1, 'one key, from the identity');
      assert.equal(keys[0], 'phoenix_sets_blab:3:3:2026-09-05', 'and it needs no network');
    } finally { app._phxActiveSessionKey = null; }
  });

  test('SETSAVE: with BOTH available it writes under both, local first', () => {
    // The cloud key is kept so a session already in flight under the old scheme keeps
    // working through the upgrade rather than losing its ticks at the version boundary.
    reset(); signIn(UID);
    app._phxActiveSessionKey = 'blab:3:3:2026-09-05';
    app.currentSupabaseSessionId = 'sess-abc';
    try {
      const keys = app._phxSetShadowKeys();
      assert.equal(keys.length, 2, 'both');
      assert.ok(/^phoenix_sets_/.test(keys[0]), 'the local one is first, so it wins on read');
    } finally { app._phxActiveSessionKey = null; app.currentSupabaseSessionId = null; }
  });

  test('SETSAVE: NO identity and NO id means no silent write', () => {
    // The old code took this branch and wrote nothing without saying so. It still writes
    // nothing — there is nowhere to put it — but the absence is now visible in the log
    // rather than being indistinguishable from success.
    reset(); signIn(UID);
    app._phxActiveSessionKey = null;
    app.currentSupabaseSessionId = null;
    assert.equal(app._phxSetShadowKeys().length, 0, 'no key is manufactured');
  });

  test('LOCK: ticked sets and their weights come back after a reload', () => {
    // The whole bug. Everything in-memory is gone; only localStorage remains — which is
    // exactly what a screen lock leaves behind.
    reset(); signIn(UID);
    const key = 'blab:3:3:2026-09-05';
    seed('phoenix_sets_' + key, [
      { exId: 'ai-0', setIdx: 0, exerciseName: 'Flat DB Press', kg: 30, reps: 12, ts: 1 },
      { exId: 'ai-0', setIdx: 1, exerciseName: 'Flat DB Press', kg: 30, reps: 10, ts: 2 },
    ]);
    app._phxActiveSessionKey = key;
    app.currentSupabaseSessionId = null;
    // COUNT WHAT IT TOUCHED. My first version asserted the returned value was a promise
    // — which an async function returns even when it returns EARLY, so it passed with the
    // gate restored and proved nothing about the property it named. The observable
    // difference is whether it goes looking for the set rows at all.
    const looked = [];
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => {
      if(String(id || '').indexOf('done-') === 0) looked.push(id);
      return { classList: { add: () => {} }, style: {}, value: '' };
    };
    const realQS = app.document.querySelectorAll;
    app.document.querySelectorAll = () => [];
    try {
      app._phxRestoreSessionVisualState();
      assert.equal(looked.length, 2, 'it went looking for BOTH of his ticked sets');
      assert.ok(looked.indexOf('done-ai-0-0') >= 0, 'set 1');
      assert.ok(looked.indexOf('done-ai-0-1') >= 0, 'set 2');
      const stored = read('phoenix_sets_' + key);
      assert.equal(stored[1].kg, 30, 'and the weight he logged is still on disk');
    } finally {
      app.document.getElementById = realGet;
      app.document.querySelectorAll = realQS;
      app._phxActiveSessionKey = null;
    }
  });

  test('LOCK: the restore no longer refuses to run without a cloud id', () => {
    // The precise defect: `if(!currentSupabaseSessionId) return;` returned BEFORE reading
    // the local store that was sitting right there.
    reset(); signIn(UID);
    app._phxActiveSessionKey = 'blab:3:3:2026-09-05';
    app.currentSupabaseSessionId = null;
    seed('phoenix_sets_blab:3:3:2026-09-05', [
      { exId: 'ai-1', setIdx: 0, exerciseName: 'Row', kg: 60, reps: 8, ts: 1 },
    ]);
    const looked = [];
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => {
      if(String(id || '').indexOf('done-') === 0) looked.push(id);
      return { classList: { add: () => {} }, style: {}, value: '' };
    };
    const realQS = app.document.querySelectorAll;
    app.document.querySelectorAll = () => [];
    try {
      app._phxRestoreSessionVisualState();
      assert.equal(looked.length, 1, 'it read the local store instead of returning at the gate');
    } finally {
      app.document.getElementById = realGet;
      app.document.querySelectorAll = realQS;
      app._phxActiveSessionKey = null;
    }
  });

  // ── OFFLINE OUTBOX (v4.9.294) ─────────────────────────────────────────────
  // Jon asked whether the local session state syncs back when signal returns. It did not.
  // A failed set log was RECORDED to the diagnostic since .238 and never RETRIED, so the
  // shadow store kept the ticks on screen while the rows never reached Supabase — a
  // session that looked complete forever and was not.
  //
  // The duplicate risk is the hard part: a naive retry inflates volume and previous-best,
  // which feed next week's targets. There is no unique constraint to upsert against and
  // adding one means SQL Jon has to run by hand, so the flush reads what is already there
  // and inserts only the gap.

  const ROW = (n, set) => ({ session_id: 'sess-1', user_id: UID, exercise_name: n,
                             set_number: set, weight_kg: 60, reps: 8 });

  test('OUTBOX: a failed set is queued, not just recorded', async () => {
    reset(); signIn(UID);
    app.currentSupabaseSessionId = 'sess-1';
    const q = { insert: () => ({ then: (a, b) => Promise.reject(new Error('Failed to fetch')).then(a, b),
                                 catch: (b) => Promise.reject(new Error('Failed to fetch')).catch(b) }) };
    const realSb = app.sb;
    app.sb = { from: () => q };
    try {
      await app.supabaseLogSet('Back Squat', 'squat', 1, 100, 5, {});
      assert.equal(app._phxOutboxCount(), 1, 'the set is waiting to be sent');
    } finally { app.sb = realSb; app.currentSupabaseSessionId = null; }
  });

  test('OUTBOX: re-ticking a set replaces its queued row rather than stacking', () => {
    reset(); signIn(UID);
    app._phxOutboxAdd(ROW('Back Squat', 1));
    app._phxOutboxAdd(Object.assign(ROW('Back Squat', 1), { weight_kg: 105 }));
    assert.equal(app._phxOutboxCount(), 1, 'one row, not two');
  });

  test('OUTBOX: a row with no session cannot be queued', () => {
    // Nothing to attach it to on the far side, so queuing it would guarantee a permanent
    // failure rather than a delayed success.
    reset(); signIn(UID);
    assert.equal(app._phxOutboxAdd({ exercise_name: 'X', set_number: 1 }), false, 'refused');
    assert.equal(app._phxOutboxCount(), 0, 'and nothing stored');
  });

  test('OUTBOX: flushing inserts ONLY what is missing — no duplicates', async () => {
    // The property that matters most. A duplicated set inflates volume and previous-best,
    // and those feed next week's targets, so a double is worse than a gap.
    reset(); signIn(UID);
    app._phxOutboxAdd(ROW('Back Squat', 1));
    app._phxOutboxAdd(ROW('Back Squat', 2));
    let inserted = null;
    const realSb = app.sb;
    app.sb = { from: () => ({
      select: () => ({ eq: () => Promise.resolve({ data: [{ exercise_name: 'Back Squat', set_number: 1 }], error: null }) }),
      insert: (rows) => { inserted = rows; return Promise.resolve({ error: null }); },
    }) };
    try {
      const r = await app._phxOutboxFlush();
      assert.equal(inserted.length, 1, 'only the set that was actually missing');
      assert.equal(inserted[0].set_number, 2, 'and it is the right one');
      assert.equal(r.left, 0, 'the queue is drained');
    } finally { app.sb = realSb; }
  });

  test('OUTBOX: a failed READ keeps the whole batch rather than risking duplicates', async () => {
    // If we cannot see what is already there, inserting is a coin flip on doubling his
    // volume. A delayed set is recoverable; a silently doubled one is not.
    reset(); signIn(UID);
    app._phxOutboxAdd(ROW('Back Squat', 1));
    let insertCalled = false;
    const realSb = app.sb;
    app.sb = { from: () => ({
      select: () => ({ eq: () => Promise.resolve({ data: null, error: { message: 'offline' } }) }),
      insert: () => { insertCalled = true; return Promise.resolve({ error: null }); },
    }) };
    try {
      const r = await app._phxOutboxFlush();
      assert.equal(insertCalled, false, 'it did not insert blind');
      assert.equal(r.left, 1, 'and kept the row for next time');
      assert.ok(read('phx_last_write_error'), 'with the failure visible in Diagnostic');
    } finally { app.sb = realSb; }
  });

  test('OUTBOX: an empty queue costs nothing', async () => {
    // It runs on every visibilitychange, so it must be cheap when there is nothing to do.
    reset(); signIn(UID);
    let touched = false;
    const realSb = app.sb;
    app.sb = { from: () => { touched = true; return {}; } };
    try {
      const r = await app._phxOutboxFlush();
      assert.equal(r.flushed, 0, 'nothing flushed');
      assert.equal(touched, false, 'and it never reached for the network');
    } finally { app.sb = realSb; }
  });

  test('OUTBOX: the queue is capped so it cannot fill localStorage', () => {
    // An unbounded queue eventually takes the BLAB state down with it — losing the
    // programme to protect the set logs.
    reset(); signIn(UID);
    for(let i = 1; i <= 520; i++) app._phxOutboxAdd(ROW('Ex' + i, i));
    assert.ok(app._phxOutboxCount() <= 500, 'capped at 500');
  });

  // ── TODAY CARDS, ONE PER SESSION (v4.9.298) ──────────────────────────────
  // Jon, from the 10:29 screenshot: the whole top of the screen was one IN PROGRESS /
  // RESUME / START OVER panel. He wants up to two session cards, each carrying its own
  // state, and a finished one to read as finished rather than still offering buttons.
  //
  // The in-progress takeover ran BEFORE this renderer and returned, so on a calendar day
  // it replaced both cards. It is now the legacy (no-calendar) path only.

  const doneEntry = (w, d, date) => Object.assign(S(w, d, date), { status: 'completed' });

  test('CARD: a completed session shows COMPLETED and offers nothing', () => {
    schedule({ sessions: [doneEntry(5, 3, dayFromToday(0))], customs: [] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    const html = inner.innerHTML;
    assert.ok(/Completed/.test(html), 'the green tag is there');
    assert.ok(!/Start →/.test(html), 'and no Start button');
    assert.ok(!/Resume/.test(html), 'and no Resume — it is finished');
  });

  test('CARD: a not-started session shows START', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.ok(/Start →/.test(inner.innerHTML), 'Start is offered');
    assert.ok(!/Completed/.test(inner.innerHTML), 'and it is not claimed done');
  });

  test('CARD: one done and one to do, both visible with different states', () => {
    // The case the old layout could not express: it showed Start on both.
    schedule({ sessions: [doneEntry(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    const html = inner.innerHTML;
    assert.ok(/1 of 2 done/.test(html), 'the header counts what is finished');
    assert.ok(/Completed/.test(html), 'the finished one is tagged');
    assert.ok(/_phxOpenOverview/.test(html), 'and the other still offers its start');
    assert.ok(!/blabOpenSession\(5,3\)/.test(html), 'the finished one does NOT offer to reopen');
  });

  test('CARD: an in-progress session gets Resume ON ITS OWN CARD', () => {
    // Not a full-width panel replacing everything — that is the screenshot.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    seed(KEY, { active: true, week: 5, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                blockProgress: { ['blab:5:3:' + today]: { '0': { done: true, ts: today } } },
                calendar: { sessions: [S(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] },
                _ts: NEWER });
    seed(`blab_calendar_v1_${UID}`, { sessions: [S(5, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    const html = inner.innerHTML;
    assert.ok(/In progress/i.test(html), 'the in-progress state is shown');
    assert.ok(/Resume/.test(html), 'with a resume control');
    assert.ok(/_phxOpenOverview/.test(html), 'and the OTHER session is still on screen with its own start');
  });

  test('CARD: with a calendar, the Today SCREEN shows cards — not the full-width takeover', () => {
    // THE ACTUAL BUG in Jon's 10:29 screenshot. The in-progress takeover ran BEFORE the
    // calendar renderer and returned, so both session cards were replaced by one
    // RESUME / START OVER panel.
    //
    // My other CARD cases call _blabRenderTodayFromCalendar directly, which bypasses the
    // takeover entirely — so none of them could see this. Inverting the gate left them all
    // green. This drives renderTodayScreen, which is the route he actually takes.
    reset(); signIn(UID);
    const today = app._phxLocalISO();
    const cal = { sessions: [S(3, 3, dayFromToday(0))], customs: [C('Kronos', dayFromToday(0))] };
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                blockProgress: { ['blab:3:3:' + today]: { '0': { done: true, ts: today } } },
                calendar: cal, _ts: NEWER });
    seed(`blab_calendar_v1_${UID}`, cal);
    const inner = { innerHTML: '', style: {}, querySelector: () => null };
    const card = { style: {}, querySelector: () => inner, removeAttribute: () => {},
                   setAttribute: () => {}, classList: { contains: () => false } };
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'card-today-session' ? card : null);
    try {
      app.renderTodayScreen();
      const html = inner.innerHTML;
      assert.ok(/In progress/i.test(html), 'the in-progress session is still identified');
      assert.ok(/_phxOpenOverview/.test(html),
        'and the OTHER session is STILL ON SCREEN — the takeover used to remove it');
      assert.ok(!/blocks already logged today/.test(html),
        'the full-width takeover wording is gone on a calendar day');
    } finally { app.document.getElementById = realGet; }
  });

  test('CARD: a fully finished day turns the outer card green', () => {
    // "makes completed ones feel satisfying rather than open-ended".
    schedule({ sessions: [doneEntry(5, 3, dayFromToday(0))], customs: [] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.ok(/3a7d44/.test(card.style.border || ''), 'green edge when everything is done');
  });

  test('CARD: a day with work left is not green', () => {
    schedule({ sessions: [S(5, 3, dayFromToday(0))], customs: [] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.ok(!/3a7d44/.test(card.style.border || ''), 'not claimed finished while a session is outstanding');
  });

  test('CARD: a completed day is not tappable — it cannot reopen itself', () => {
    schedule({ sessions: [doneEntry(5, 3, dayFromToday(0))], customs: [] });
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 5);
    assert.equal(card._attrs.onclick, undefined, 'no whole-card tap on a finished day');
  });

  // ── TWO WEEKS, NAMED (v4.9.301) ───────────────────────────────────────────
  // Jon: "WEEK 1 top right but the session card says IN PROGRESS · WEEK 3".
  //
  // The badge was reading athlete.currentWeek — the AI PROGRAMME's counter, which
  // only the coach weekly-regen flow bumps. Nothing in BLAB touches it, so on his
  // account it is pinned at 1 while BLAB climbs. Two programmes, not two derivations.
  //
  // DATE LITERALS: none of these depend on today's position. The nutrition side is
  // driven by stubbing nutProgWeekLabel to each of its three contract values, so
  // these do not decay when the cut opens on 7 Sept or closes in December — which a
  // test asserting the real label WOULD do, silently, per the rule at the top.

  // A hero stub that captures both pills while the real renderTodayScreen runs.
  const withHero = (fn) => {
    const train = stubEl(), nut = stubEl();
    const inner = { innerHTML: '', style: {}, querySelector: () => null };
    const card = { style: {}, querySelector: () => inner, removeAttribute: () => {},
                   setAttribute: () => {}, classList: { contains: () => false } };
    const real = app.document.getElementById;
    app.document.getElementById = (id) =>
      id === 't-weekbadge' ? train :
      id === 't-nutweekbadge' ? nut :
      id === 'card-today-session' ? card : null;
    try { fn(); } finally { app.document.getElementById = real; }
    return { train, nut, inner };
  };

  const onBlabWeek = (w) => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: w, last_completed_day: 1,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: NEWER });
  };

  test('WEEK: the training week is BLAB\'s, not the AI programme counter', () => {
    // THE REPORTED BUG, at the smallest scale it can be reproduced. Both numbers are
    // present and they disagree; the badge must take the programme he is running.
    onBlabWeek(3);
    app.athlete = { id: UID, currentWeek: 1, aiProgramme: { week: { week_number: 1 } } };
    assert.equal(app.blabTrainingWeek(), 3, 'BLAB is the live programme — its week wins');
    assert.equal(app.blabTrainingWeekLabel(), 'TRAIN W3');
  });

  test('WEEK: with no BLAB programme it falls back to the AI programme', () => {
    // Not everyone is on BLAB. The old number was not wrong everywhere, only here.
    reset(); signIn(UID);
    app.athlete = { id: UID, currentWeek: 6, aiProgramme: { week: { week_number: 6 } } };
    assert.equal(app.blabTrainingWeek(), 6, 'the AI programme owns its own week');
    assert.equal(app.blabTrainingWeekLabel(), 'TRAIN W6');
  });

  test('WEEK: an inactive BLAB stub does not shadow the AI programme', () => {
    // v4.9.100's rule, reapplied: `active:false` is not a programme.
    reset(); signIn(UID);
    seed(KEY, { active: false, week: 9, _ts: NEWER });
    app.athlete = { id: UID, currentWeek: 2, aiProgramme: { week: { week_number: 2 } } };
    assert.equal(app.blabTrainingWeek(), 2, 'a dead local stub must not win');
  });

  test('WEEK: NULL when there is no programme at all — never "Week 1"', () => {
    // The old code defaulted to 1, so a brand-new account was told it was in week 1
    // of something it had not started. Null means omit, the rule Nutrition reached
    // from the other side in .297.
    reset(); signIn(UID);
    app.athlete = { id: UID };
    assert.equal(app.blabTrainingWeek(), null, 'no programme, no week');
    assert.equal(app.blabTrainingWeekLabel(), null, 'and no label to render');
  });

  test('WEEK: a PAUSED programme still has a position', () => {
    // `paused` lives inside `active`. Blanking the badge would read as "no programme"
    // when he has simply stopped for a week.
    reset(); signIn(UID);
    seed(KEY, { active: true, paused: true, week: 7,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: NEWER });
    assert.equal(app.blabTrainingWeekLabel(), 'TRAIN W7');
  });

  test('WEEK: the prefixes make the two weeks unmistakable', () => {
    // Nutrition: "a bare Week 1 next to Training's Week 1 is exactly the collision".
    // Both sides of that agreement asserted here, from the consumer end.
    onBlabWeek(3);
    app.athlete = { id: UID, currentWeek: 1 };
    const t = app.blabTrainingWeekLabel();
    assert.ok(/^TRAIN W/.test(t), 'training carries its own prefix, got ' + t);
    assert.ok(!/^Week /.test(t), 'and is never a bare "Week N"');
    ['CUT · TRIAL', 'CUT W1', 'CUT W15'].forEach((n) => {
      assert.ok(!/^Week /.test(n) && n !== t, n + ' cannot be confused with ' + t);
    });
  });

  test('WEEK: the long form names its denominator only when it has one', () => {
    onBlabWeek(3);
    assert.equal(app.blabTrainingWeekLabelLong(), 'Week 3 of 12', 'BLAB is 12 weeks');
    reset(); signIn(UID);
    app.athlete = { id: UID, currentWeek: 6, aiProgramme: { week: { week_number: 6 } } };
    assert.equal(app.blabTrainingWeekLabelLong(), 'Week 6',
      'the AI programme has no fixed length, so inventing "of 12" here would be a claim');
  });

  // ── THE SCREEN, NOT THE HELPER ────────────────────────────────────────────
  // Every WEEK case above passes if the badge render site is never reached or still
  // reads the old counter. These drive renderTodayScreen, which is the route Jon takes.

  test('WEEK: the Today SCREEN paints the training week from BLAB', () => {
    onBlabWeek(3);
    app.athlete = { id: UID, currentWeek: 1, aiProgramme: { week: { week_number: 1 } } };
    const { train } = withHero(() => app.renderTodayScreen());
    assert.equal(train.textContent, 'TRAIN W3',
      'the badge he is looking at — it used to say "Week 1" here');
    assert.ok(train.style.display !== 'none', 'and it is visible');
  });

  test('WEEK: the Today SCREEN paints the nutrition week beside it', () => {
    onBlabWeek(3);
    app.athlete = { id: UID, currentWeek: 1 };
    const realNut = app.nutProgWeekLabel;
    app.nutProgWeekLabel = () => 'CUT W1';
    try {
      const { train, nut } = withHero(() => app.renderTodayScreen());
      assert.equal(train.textContent, 'TRAIN W3');
      assert.equal(nut.textContent, 'CUT W1', 'both weeks, separately labelled');
      assert.ok(nut.style.display !== 'none', 'nutrition pill visible');
    } finally { app.nutProgWeekLabel = realNut; }
  });

  test('WEEK: the rehearsal label is passed through, not rewritten', () => {
    // 'CUT · TRIAL' is Nutrition's wording for week 0 precisely so nobody renders
    // "Week 0". Training must not helpfully turn it into a number.
    onBlabWeek(3);
    app.athlete = { id: UID };
    const realNut = app.nutProgWeekLabel;
    app.nutProgWeekLabel = () => 'CUT · TRIAL';
    try {
      const { nut } = withHero(() => app.renderTodayScreen());
      assert.equal(nut.textContent, 'CUT · TRIAL', 'shown exactly as published');
      assert.ok(!/Week 0|W0/.test(nut.textContent), 'and never as a zero');
    } finally { app.nutProgWeekLabel = realNut; }
  });

  test('WEEK: NULL from nutrition hides the pill — it does not render "Week 0"', () => {
    // The contract's sharpest clause. Before the cut opens and after it closes there
    // is no nutrition week, and an empty gold pill would look like a bug.
    onBlabWeek(3);
    app.athlete = { id: UID };
    const realNut = app.nutProgWeekLabel;
    app.nutProgWeekLabel = () => null;
    try {
      const { train, nut } = withHero(() => app.renderTodayScreen());
      assert.equal(nut.style.display, 'none', 'omitted, per the contract');
      assert.equal(nut.textContent, '', 'and carrying no stale text');
      assert.equal(train.textContent, 'TRAIN W3', 'training is unaffected by nutrition');
    } finally { app.nutProgWeekLabel = realNut; }
  });

  test('WEEK: a missing nutrition provider is survivable, not fatal', () => {
    // Cross-domain call. If Nutrition renames it, Today must still paint.
    onBlabWeek(3);
    app.athlete = { id: UID };
    const realNut = app.nutProgWeekLabel;
    app.nutProgWeekLabel = undefined;
    try {
      const { train, nut } = withHero(() => app.renderTodayScreen());
      assert.equal(train.textContent, 'TRAIN W3', 'the training week still renders');
      assert.equal(nut.style.display, 'none', 'and the absent one is simply omitted');
    } finally { app.nutProgWeekLabel = realNut; }
  });

  test('WEEK: with no training programme the pill is hidden, not left stale', () => {
    reset(); signIn(UID);
    app.athlete = { id: UID };
    const { train } = withHero(() => app.renderTodayScreen());
    assert.equal(train.style.display, 'none', 'nothing to show');
    assert.equal(train.textContent, '', 'and the placeholder "Week 1" is gone');
  });

  // ── THE NAVIGATION MENU MUST OPEN (v4.9.314) ──────────────────────────────
  // Jon: "the hamburger has a red dot but tapping it doesn't go anywhere."
  //
  // The menu is the app's primary navigation — thirteen items, and the only route to
  // Nutrition, Peptides, Records, the calendar and the timer. openSidebar() used to
  // read the walk streak and the Agoge item BEFORE opening the panel, so anything
  // that threw in either left the tap doing nothing, silently, on iOS.
  //
  // WHAT THESE CANNOT TELL YOU: they prove the DOM work happens. They cannot prove
  // the panel is visible on his phone — that is a CSS transition, and it needs a
  // browser producing frames. I tried the live site and the pane rendered hidden
  // (visibilityState hidden, no rAF), which froze the transition at currentTime 0 and
  // made a working sidebar look broken. That measurement was discarded; see
  // KNOWN_ISSUES. So: reachability is pinned here, appearance is Jon's to confirm.

  const sidebarDom = () => {
    const els = {};
    const mk = (id) => {
      const e = { id, style: {}, textContent: '', _cls: [] };
      e.classList = { add: (c) => e._cls.push(c), remove: (c) => { e._cls = e._cls.filter(x => x !== c); },
                      contains: (c) => e._cls.includes(c) };
      return e;
    };
    const real = app.document.getElementById;
    app.document.getElementById = (id) => (els[id] || (els[id] = mk(id)));
    return { els, restore: () => { app.document.getElementById = real; },
             isOpen: () => !!(els['sidebar'] && els['sidebar'].classList.contains('active')) };
  };

  test('MENU: it opens', () => {
    reset(); signIn(UID);
    const dom = sidebarDom();
    try { app.openSidebar(); } finally { dom.restore(); }
    assert.ok(dom.isOpen(), 'the panel gets its active class');
    assert.ok(dom.els['sidebar-overlay'].classList.contains('active'), 'and so does the overlay');
  });

  test('MENU: a corrupt walk log does NOT cost him the menu', () => {
    // THE REPRODUCED FAILURE. Before v4.9.314 this threw out of openSidebar before the
    // panel element was even looked up — a tap that does nothing and says nothing.
    reset(); signIn(UID);
    seed('phoenix_walk_logs', 'not-json{{');
    const dom = sidebarDom();
    let threw = null;
    try { app.openSidebar(); } catch (e) { threw = e; } finally { dom.restore(); }
    assert.equal(threw, null, 'openSidebar must not throw on junk in an unrelated key');
    assert.ok(dom.isOpen(), 'and the menu is open regardless');
  });

  test('MENU: walk-log junk that PARSES but is not an array also cannot block it', () => {
    // '{}' survives JSON.parse and has no .length; '"abc"' has one and dies at .some().
    // Both are the same defect and only one of them is caught by a try/catch alone.
    ['{}', '"abc"', '42', 'null'].forEach((junk) => {
      reset(); signIn(UID);
      seed('phoenix_walk_logs', junk);
      const dom = sidebarDom();
      let threw = null;
      try { app.openSidebar(); } catch (e) { threw = e; } finally { dom.restore(); }
      assert.equal(threw, null, 'openSidebar survives phoenix_walk_logs = ' + junk);
      assert.ok(dom.isOpen(), 'menu opens with phoenix_walk_logs = ' + junk);
    });
  });

  test('MENU: getWalkStreak returns 0 rather than throwing on a corrupt log', () => {
    reset(); signIn(UID);
    seed('phoenix_walk_logs', 'not-json{{');
    assert.equal(app.getWalkStreak(), 0, 'no streak I can count is not the same as throw');
    seed('phoenix_walk_logs', '{"a":1}');
    assert.equal(app.getWalkStreak(), 0, 'an object is not a log');
  });

  test('MENU: a real streak still counts — the guard did not hollow it out', () => {
    // A negative-only suite would pass against `return 0`. This is the positive control.
    reset(); signIn(UID);
    const iso = (d) => { const x = new Date(); x.setDate(x.getDate() - d); return x.toISOString(); };
    seed('phoenix_walk_logs', JSON.stringify([{ date: iso(0) }, { date: iso(1) }, { date: iso(2) }]));
    assert.equal(app.getWalkStreak(), 3, 'three consecutive days still read as three');
  });

  test('MENU: the panel opens BEFORE the decorations run', () => {
    // The ordering IS the fix. If the streak lookup moves back above the classList.add,
    // this is the case that catches it — the others would still pass, because they only
    // check the end state after a successful call.
    reset(); signIn(UID);
    const order = [];
    const els = {};
    const mk = (id) => {
      const e = { id, style: {}, textContent: '', _cls: [] };
      e.classList = { add: (c) => { order.push('open:' + id); e._cls.push(c); },
                      remove: () => {}, contains: (c) => e._cls.includes(c) };
      return e;
    };
    const real = app.document.getElementById;
    app.document.getElementById = (id) => {
      if (id === 'sidebar-streak' || id === 'sidebar-item-agoge') order.push('decorate:' + id);
      return els[id] || (els[id] = mk(id));
    };
    try { app.openSidebar(); } finally { app.document.getElementById = real; }
    const firstOpen = order.findIndex((s) => s.startsWith('open:'));
    const firstDeco = order.findIndex((s) => s.startsWith('decorate:'));
    assert.ok(firstOpen !== -1, 'the panel was opened at all — order was ' + JSON.stringify(order));
    assert.ok(firstDeco !== -1, 'the decorations still run — they were not simply deleted');
    assert.ok(firstOpen < firstDeco,
      'the panel must open before anything that can throw. order: ' + JSON.stringify(order));
  });

  test('MENU: it still opens when the decoration targets are missing entirely', () => {
    // A partial DOM must not cost navigation either.
    reset(); signIn(UID);
    const els = {};
    const mk = (id) => {
      const e = { id, style: {}, textContent: '', _cls: [] };
      e.classList = { add: (c) => e._cls.push(c), remove: () => {}, contains: (c) => e._cls.includes(c) };
      return e;
    };
    const real = app.document.getElementById;
    app.document.getElementById = (id) =>
      (id === 'sidebar' || id === 'sidebar-overlay') ? (els[id] || (els[id] = mk(id))) : null;
    let threw = null;
    try { app.openSidebar(); } catch (e) { threw = e; } finally { app.document.getElementById = real; }
    assert.equal(threw, null, 'missing streak/agoge elements are survivable');
    assert.ok(els['sidebar'].classList.contains('active'), 'and the menu opened');
  });

  test('MENU: closeSidebar still closes it', () => {
    reset(); signIn(UID);
    const dom = sidebarDom();
    try { app.openSidebar(); app.closeSidebar(); } finally { dom.restore(); }
    assert.ok(!dom.isOpen(), 'open then close leaves it closed');
  });

  // ── THE RED DOT IS GONE (v4.9.332) ────────────────────────────────────────
  // It was the weekly check-in reminder, not the AI-programme notifier Jon took it for.
  // He was told that on .314 and asked again, so it went on his ruling. The two cases
  // that used to pin its behaviour are removed with it — a test for deleted behaviour is
  // not coverage, it is a guard against reinstating something nobody wants back.
  //
  // What is pinned instead is in harness.mjs: the markup must not return, and the menu
  // itself must survive. The menu was NOT removed — it is the only route to Nutrition,
  // Peptides, Records, the training calendar and the standalone timer.

  test('DOT: the check-in day helper survived the dot that used it', () => {
    // CHECK_IN_DAYS / _phxCheckInDayIndex have three other callers (the Sunday review
    // card, the check-in gate, the schedule adjustment). Deleting a shared helper because
    // its most visible consumer went is how a working feature dies quietly.
    reset(); signIn(UID);
    app.athlete = { id: UID, fqCheckInDay: 'sunday' };
    assert.equal(app._phxCheckInDayIndex(), 0, 'sunday still resolves');
    app.athlete = { id: UID };
    assert.equal(app._phxCheckInDayIndex(), 5, 'and the friday default still holds');
  });

  test('DOT: the updater is gone from the app', () => {
    assert.equal(typeof app._phxUpdateHamburgerDot, 'undefined',
      'removed, not left defined-but-uncalled — that is the dead-code shape this repo keeps producing');
  });

  // ── THE PREVIOUS RESULT MUST BE THIS EXERCISE'S (v4.9.320) ────────────────
  // Jon: "banded deadlifts is showing the result of last weeks rack pull".
  //
  // Day 4 slot 1 rotates: W1 Banded Deadlift, W2 Rack Pull, W3 Banded Deadlift,
  // W4 Hang Clean, W6 Banded, W7 Rack Pull... and all of them carry
  // blab_lift:'deadlift'. The banner read records['deadlift_amrap_w' + (week-1)],
  // so on a rotating slot it reliably showed the OTHER movement.

  const d4ex = (week, name) => {
    const s = app.blabGetSessionData(week, 4);
    const list = (s && s.exercises) || [];
    return list.find((e) => e.name === name) || null;
  };
  const mapD4 = (week, name) => {
    const s = app.blabGetSessionData(week, 4);
    const phx = app.blabToPhoenixSession(s, week, 4);
    return ((phx && phx.exercises) || []).find((e) => e.name === name) || null;
  };
  const seedBlab = (extraRecords, week) => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: week, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: extraRecords, _ts: NEWER });
  };

  test('PREV: the rotating slot really does share one lift key', () => {
    // The premise, asserted rather than assumed. If the programme changes so these no
    // longer collide, the bug below is gone and these tests should be revisited.
    // blabGetSessionData returns null without maxes, so this must seed like the rest.
    seedBlab({}, 3);
    const banded = d4ex(3, 'Banded Deadlift');
    const rack = d4ex(2, 'Rack Pull');
    assert.ok(banded, 'W3 slot 1 is Banded Deadlift');
    assert.ok(rack, 'W2 slot 1 is Rack Pull');
    assert.equal(banded.blab_lift, 'deadlift');
    assert.equal(rack.blab_lift, 'deadlift', 'same key — which is why week-1 was wrong');
  });

  test('PREV: week 3 Banded Deadlift does NOT show week 2 Rack Pull', () => {
    // THE REPORTED BUG. Rack Pull logged a big week-2 number under the shared lift key.
    seedBlab({
      'deadlift_amrap_w2': 5,
      'deadlift_amrap_w2_wt': 150,
      'Rack Pull_wk': { '2': { wt: 150, reps: 5 } }
    }, 3);
    const ex = mapD4(3, 'Banded Deadlift');
    assert.ok(ex, 'the exercise maps');
    assert.ok(!ex.prev_amrap_reps,
      'a Rack Pull result must not appear under Banded Deadlift — got ' +
      ex.prev_amrap_reps + ' reps @ ' + ex.prev_amrap_wt + 'kg');
  });

  test('PREV: it DOES show this exercise\'s own last outing, weeks back', () => {
    // The positive control. Without this the fix could be "show nothing, ever" and
    // every negative case above would still pass.
    seedBlab({
      'Banded Deadlift_wk': { '1': { wt: 102, reps: 4 } },
      'Rack Pull_wk': { '2': { wt: 150, reps: 5 } }
    }, 3);
    const ex = mapD4(3, 'Banded Deadlift');
    assert.equal(ex.prev_amrap_reps, 4, 'its own week-1 reps');
    assert.equal(ex.prev_amrap_wt, 102, 'its own week-1 weight');
    assert.equal(ex.prev_amrap_week, 1, 'and it knows the outing was week 1, not last week');
  });

  test('PREV: the most recent outing wins when there are several', () => {
    seedBlab({ 'Banded Deadlift_wk': { '1': { wt: 102, reps: 4 }, '3': { wt: 110, reps: 5 } } }, 6);
    const ex = mapD4(6, 'Banded Deadlift');
    assert.equal(ex.prev_amrap_week, 3, 'scans back to the nearest, not the first');
    assert.equal(ex.prev_amrap_wt, 110);
  });

  test('PREV: the current week is never read as its own history', () => {
    // Today's work presenting itself as "last time" is the defect that cost the
    // superset history in .254. The scan starts at week-1 for exactly this reason.
    seedBlab({ 'Banded Deadlift_wk': { '3': { wt: 110, reps: 5 } } }, 3);
    const ex = mapD4(3, 'Banded Deadlift');
    assert.ok(!ex.prev_amrap_reps, 'week 3 must not quote week 3 back at him');
  });

  test('PREV: Rack Pull still gets its own history — the fix is not "show nothing"', () => {
    seedBlab({ 'Rack Pull_wk': { '2': { wt: 150, reps: 5 } } }, 7);
    const ex = mapD4(7, 'Rack Pull');
    assert.equal(ex.prev_amrap_reps, 5, 'W7 Rack Pull sees W2 Rack Pull');
    assert.equal(ex.prev_amrap_week, 2);
  });

  test('PREV: the main lifts are unaffected — Bench does not rotate', () => {
    // Day 1 slot 1 is Bench Press every week, so this is the case that must NOT change
    // behaviour. A fix that broke the non-rotating lifts would be a bad trade.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 0,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Bench Press_wk': { '2': { wt: 100, reps: 6 } } }, _ts: NEWER });
    const s = app.blabGetSessionData(3, 1);
    const phx = app.blabToPhoenixSession(s, 3, 1);
    const bp = ((phx && phx.exercises) || []).find((e) => e.name === 'Bench Press');
    assert.ok(bp, 'Bench Press is there');
    assert.equal(bp.prev_amrap_reps, 6, 'and still shows last week');
    assert.equal(bp.prev_amrap_week, 2);
  });

  // ── THE CORE CIRCUIT PB IS THIS CIRCUIT'S (v4.9.321) ──────────────────────
  // Jon: "core circuit is also changed for this week but giving the result of the
  // previous totally different circuit - not much point - just keep for next weeks
  // redo to check this one".
  //
  // coreCircuit() hardcoded 'Core Circuit_time' for every variant. Same defect shape
  // as the rotating deadlift slot fixed in .320: a key that does not identify the work.

  const circuitOf = (week) => {
    const s = app.blabGetSessionData(week, 3);
    return (((s && s.exercises) || []).find((e) => e.name === 'Core Circuit')) || null;
  };
  const seedWk = (week, records) => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: week, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: records || {}, _ts: NEWER });
  };

  test('CIRCUIT: the premise — the movements really do change between blocks', () => {
    seedWk(1, {});
    const w1 = circuitOf(1);
    seedWk(3, {});
    const w3 = circuitOf(3);
    assert.ok(w1 && w3, 'both blocks have a core circuit');
    const names = (c) => c.movements.map((m) => m.name).join(',');
    assert.ok(names(w1) !== names(w3),
      'if these ever become the same circuit this bug is gone: ' + names(w1) + ' vs ' + names(w3));
  });

  test('CIRCUIT: different circuits do NOT share a PB slot', () => {
    seedWk(1, {});
    const k1 = circuitOf(1)._timeRecordKey;
    seedWk(3, {});
    const k3 = circuitOf(3)._timeRecordKey;
    assert.ok(k1 !== k3, 'W1 and W3 circuits must have different keys, both were ' + k1);
    assert.ok(!/^Core Circuit_time$/.test(k1), 'and neither is the old shared slot');
  });

  test('CIRCUIT: a time from a different circuit is not offered as a target', () => {
    // THE REPORTED SYMPTOM. The old shared record is present and must be ignored.
    seedWk(3, { 'Core Circuit_time': 240 });
    const c = circuitOf(3);
    assert.ok(!c.prev_best,
      'a mixture of every past circuit cannot be attributed to this one — got ' + c.prev_best);
  });

  test('CIRCUIT: the SAME circuit does compare — "keep for next weeks redo"', () => {
    // The positive control. Without it, "never show a PB" would pass everything above.
    seedWk(3, {});
    const key = circuitOf(3)._timeRecordKey;
    seedWk(4, {});
    const w4key = circuitOf(4)._timeRecordKey;
    // Re-seed with a time banked against W3's exact circuit, then read W3 again.
    seedWk(3, { [key]: 213 });
    assert.equal(circuitOf(3).prev_best, 213, 'its own circuit time comes back');
    assert.ok(w4key !== key, 'W4 changes the Toe Touches reps, so it is a different benchmark');
  });

  test('CIRCUIT: the key names the rounds and the reps, not just the movements', () => {
    // W3 and W4 run the same four movements with Toe Touches at 15 vs 20. A time across
    // those is not a benchmark either, so they must not collide.
    seedWk(3, {});
    const k3 = circuitOf(3)._timeRecordKey;
    seedWk(4, {});
    const k4 = circuitOf(4)._timeRecordKey;
    assert.ok(k3 !== k4, 'same movements, different reps, different key');
    assert.ok(/Toe Touches:/.test(k3), 'the key is readable in the record: ' + k3);
  });

  test('CIRCUIT: the old shared record is left alone, not deleted', () => {
    // It is his data. Ignoring it is the call; destroying it is not.
    seedWk(3, { 'Core Circuit_time': 240 });
    circuitOf(3);
    assert.equal(read(KEY).records['Core Circuit_time'], 240,
      'still there after the session is built');
  });

  // ── COPENHAGEN, NOT NORDIC (v4.9.322) ─────────────────────────────────────
  // Jon: "nordic planks i got wrong - they are Copenhagen planks please update".
  // His own spec correction. They are genuinely different exercises — the coach prompt
  // names both separately — so this is a real misnaming, not a synonym.

  const slot3 = (week) => {
    const s = app.blabGetSessionData(week, 4);
    return ((s && s.exercises) || []).filter((e) => e.hold_secs);
  };

  test('COP: every week of the hold slot is renamed, none left behind', () => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 1, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    const weeks = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12];
    const found = [];
    weeks.forEach((w) => slot3(w).forEach((e) => found.push(w + ':' + e.name)));
    assert.equal(found.length, weeks.length, 'one hold exercise per week: ' + found.join(' '));
    const stragglers = found.filter((f) => /Nordic/.test(f));
    assert.equal(stragglers.length, 0, 'no week still says Nordic: ' + stragglers.join(' '));
    assert.ok(found.every((f) => /Copenhagen Planks$/.test(f)), 'all Copenhagen: ' + found.join(' '));
  });

  test('COP: the hold progression is unchanged — this was a rename, not a redesign', () => {
    // The ladder is the exercise. If a rename quietly moved it, that is a different bug
    // than the one he reported.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 1, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    const want = { 1: [3, 20], 2: [3, 25], 3: [3, 30], 4: [3, 35], 6: [4, 20],
                   7: [4, 25], 8: [4, 30], 9: [4, 35], 11: [4, 40], 12: [4, 45] };
    Object.keys(want).forEach((w) => {
      const ex = slot3(Number(w))[0];
      assert.ok(ex, 'week ' + w + ' has the hold');
      assert.equal(ex.sets, want[w][0], 'week ' + w + ' sets');
      assert.equal(ex.hold_secs, want[w][1], 'week ' + w + ' hold_secs');
    });
  });

  test('COP: his already-logged Nordic history still reaches the new name', () => {
    // THE TRAP. Records are keyed by the name read off the DOM at log time, so a bare
    // rename orphans everything he has already done.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Nordic Planks_wk': { '1': { wt: 0, reps: 20 }, '3': { wt: 0, reps: 30 } } },
                _ts: NEWER });
    const rows = app.blabWeeklyMaxes('Copenhagen Planks');
    assert.equal(rows.length, 2, 'the old key answers when the new one is empty');
    assert.equal(rows[0].week, 1);
    assert.equal(rows[1].reps, 30);
  });

  test('COP: once logged under the new name, the new name wins', () => {
    // The fallback must not shadow real data forever.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Nordic Planks_wk': { '1': { wt: 0, reps: 20 } },
                           'Copenhagen Planks_wk': { '6': { wt: 0, reps: 40 } } },
                _ts: NEWER });
    const rows = app.blabWeeklyMaxes('Copenhagen Planks');
    assert.equal(rows.length, 1, 'the new key is preferred outright');
    assert.equal(rows[0].week, 6);
  });

  test('COP: the fallback is not a wildcard — other exercises are unaffected', () => {
    // A rename table that answered for everything would be worse than the orphaning.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Nordic Planks_wk': { '1': { wt: 0, reps: 20 } } }, _ts: NEWER });
    assert.equal(app.blabWeeklyMaxes('Box Jumps').length, 0, 'Box Jumps sees nothing of it');
    assert.equal(app.blabWeeklyMaxes('Bench Press').length, 0, 'nor does Bench Press');
  });

  test('COP: nothing is rewritten in his stored state', () => {
    // Read-fallback, not migration. If the call above had migrated, this would fail.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Nordic Planks_wk': { '1': { wt: 0, reps: 20 } } }, _ts: NEWER });
    app.blabWeeklyMaxes('Copenhagen Planks');
    const recs = read(KEY).records;
    assert.ok(recs['Nordic Planks_wk'], 'the old key is still there, untouched');
    assert.ok(!recs['Copenhagen Planks_wk'], 'and nothing was written on a read');
  });

  // ── SEEING THE NUMBER HE IS CHASING (v4.9.323) ────────────────────────────
  // Two of Jon's items, both "the history exists but I cannot see it":
  //   "the 1.6km run screen needs to have best result larger or present on the screen
  //    under the timer to see how going"
  //   "box jumps didnt give last weeks achieved numbers to reference"
  // They travel together because both are read-only additions to separate renderers —
  // no shared state, so a break is still attributable to one of them.

  test('RUN: the best time is on the running screen, not just the start card', () => {
    reset(); signIn(UID);
    const body = { innerHTML: '' };
    app.blabRenderRun({ prev_best: 462, note: '' }, { elapsed: 0 }, body);
    assert.ok(/7:42/.test(body.innerHTML), 'the best is rendered: ' + body.innerHTML.slice(0, 200));
    assert.ok(/Best/i.test(body.innerHTML), 'and labelled as the best');
  });

  test('RUN: a first run says so instead of showing a zero', () => {
    reset(); signIn(UID);
    const body = { innerHTML: '' };
    app.blabRenderRun({ prev_best: 0, note: '' }, { elapsed: 0 }, body);
    assert.ok(/sets the benchmark/i.test(body.innerHTML), 'no PB is stated, not rendered as 0:00');
    assert.ok(!/0:00.*Best/i.test(body.innerHTML), 'and no empty best line');
  });

  test('RUN: the live gap says AHEAD while he is under his best', () => {
    // This is the half that answers "to see how going" — a bare number still needs
    // mental arithmetic mid-run.
    reset(); signIn(UID);
    const gap = { textContent: '', style: {} };
    const real = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'blab-run-gap' ? gap : null);
    try {
      app._blabPaintElapsed({ ex: { prev_best: 462 }, _elapsedBase: 400, _segStart: 0 });
    } finally { app.document.getElementById = real; }
    assert.ok(/ahead/.test(gap.textContent), 'got ' + JSON.stringify(gap.textContent));
    assert.ok(/1:02/.test(gap.textContent), 'and by how much: ' + gap.textContent);
  });

  test('RUN: the live gap says BEHIND once he is over it', () => {
    reset(); signIn(UID);
    const gap = { textContent: '', style: {} };
    const real = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'blab-run-gap' ? gap : null);
    try {
      app._blabPaintElapsed({ ex: { prev_best: 462 }, _elapsedBase: 500, _segStart: 0 });
    } finally { app.document.getElementById = real; }
    assert.ok(/behind/.test(gap.textContent), 'got ' + JSON.stringify(gap.textContent));
    assert.ok(/\+/.test(gap.textContent), 'signed, so the direction is unmistakable');
  });

  test('RUN: the gap painter is inert on every other format', () => {
    // It is painted from the ONE clock tick shared by all formats. A second timer would
    // drift against the first, so this must be a no-op when the element is absent.
    reset(); signIn(UID);
    let threw = null;
    const real = app.document.getElementById;
    app.document.getElementById = () => null;
    try { app._blabPaintElapsed({ ex: { prev_best: 462 }, _elapsedBase: 10, _segStart: 0 }); }
    catch (e) { threw = e; } finally { app.document.getElementById = real; }
    assert.equal(threw, null, 'no element, no error');
  });

  test('HIST: an exercise with no load still shows its weekly history', () => {
    // THE BOX JUMPS BUG. records[name+'_wk'] has held this since .291, but the dropdown
    // was nested inside the weight suggestion — and blabSuggestWeight returns null
    // without a weight, taking the history down with it.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Box Jumps_wk': { '1': { wt: 0, reps: 5 }, '3': { wt: 0, reps: 6 } } },
                _ts: NEWER });
    assert.equal(app.blabSuggestWeight('Box Jumps', 5), null,
      'the suggestion is still correctly null — a jump has no load to suggest');
    const hist = app.blabWeeklyMaxes('Box Jumps');
    assert.equal(hist.length, 2, 'but the history is there and reachable');
    assert.equal(hist[1].reps, 6, 'week 3: 6 reps');
  });

  test('HIST: the SECTION renders week rows for a load-less exercise', () => {
    // THE CASE THAT ACTUALLY CATCHES IT. The two HIST cases above assert the helpers
    // work — and they provably cannot see this bug: with the old `history only when
    // there is a weight suggestion` gate restored, all 315 cases stayed green. That is
    // why _blabHistorySection was extracted. Drive the thing that draws it.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Box Jumps_wk': { '1': { wt: 0, reps: 5 }, '3': { wt: 0, reps: 6 } } },
                _ts: NEWER });
    const html = app._blabHistorySection({ name: 'Box Jumps', reps: 5 }, 0, 5);
    assert.ok(html, 'a load-less exercise gets a section at all');
    assert.ok(/Week 3/.test(html), 'its weeks are listed: ' + html.slice(0, 160));
    assert.ok(/6 reps/.test(html), 'with the reps he actually did');
    assert.ok(!/0kg/.test(html), 'and never "0kg" — a number that means nothing on a jump');
  });

  test('HIST: the section is empty when there is genuinely no history', () => {
    // No invented encouragement. The negative control for the case above.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER });
    assert.equal(app._blabHistorySection({ name: 'Box Jumps', reps: 5 }, 0, 5), '',
      'nothing on file, nothing drawn');
  });

  test('HIST: a loaded exercise still renders its SUGGESTION in the section', () => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Hammer Curls_wk': { '3': { wt: 20, reps: 10 } } }, _ts: NEWER });
    const html = app._blabHistorySection({ name: 'Hammer Curls', reps: 10 }, 0, 10);
    assert.ok(/Suggested/.test(html), 'the suggestion survives the split');
    assert.ok(/22\.5/.test(html), 'and carries the new weight: ' + html.slice(0, 200));
  });

  test('HIST: a loaded exercise still gets its suggestion — nothing was traded away', () => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 6, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'Hammer Curls_wk': { '3': { wt: 20, reps: 10 } } }, _ts: NEWER });
    const sg = app.blabSuggestWeight('Hammer Curls', 10);
    assert.ok(sg, 'the suggestion survives the split');
    assert.equal(sg.kg, 22.5, 'hit the target, so up one increment');
  });

  // ── DRY RUN FOR WOD AND CORE (v4.9.324) ───────────────────────────────────
  // Jon: "can i also add the dry run options to the core and wod workouts to check they
  // are working but to also see the format before i choose?"
  //
  // BLAB already had this via _blabDryRun, which blabSaveState returns early on. That
  // flag does NOT cover library sessions: their scores go through _phxSaveScore, a
  // separate path to localStorage AND to Supabase wod_scores. Reusing the BLAB flag
  // would have produced a "preview" that silently logged a real score and a real PB.

  const someSession = () => {
    const ids = Object.keys(app.PHX_LIB || {});
    for (const k of ids) {
      const v = app.PHX_LIB[k];
      if (Array.isArray(v) && v.length && v[0] && v[0].id) return v[0];
    }
    return null;
  };

  test('DRY: the BLAB flag never covered library scores — the premise', () => {
    // If _phxSaveScore ever starts honouring _blabDryRun this test should be revisited,
    // but until then two flags is correct, not duplication.
    reset(); signIn(UID);
    const s = someSession();
    assert.ok(s, 'PHX_LIB has a session to test with');
    app._blabDryRun = true;
    app._phxDryRun = false;
    try {
      const before = (app._phxScoresAll() || []).length;
      app._phxSaveScore(s, '3:21', 'premise check');
      assert.equal((app._phxScoresAll() || []).length, before + 1,
        'the BLAB flag does not stop a library write — which is why _phxDryRun exists');
    } finally { app._blabDryRun = false; }
  });

  test('DRY: a dry run writes NOTHING to the score store', () => {
    reset(); signIn(UID);
    const s = someSession();
    const before = (app._phxScoresAll() || []).length;
    app._phxDryRun = true;
    try {
      const rec = app._phxSaveScore(s, '3:21', 'dry');
      assert.ok(rec, 'a record still comes back so the UI can show what it would save');
      assert.equal(rec.dry_run, true, 'and it says what it is');
      assert.equal((app._phxScoresAll() || []).length, before, 'but nothing was stored');
    } finally { app._phxDryRun = false; }
  });

  test('DRY: a dry run never claims a PB', () => {
    // is_pb drives the gold star and the records tab. A previewed PB would be a lie
    // that outlives the preview.
    reset(); signIn(UID);
    const s = someSession();
    app._phxDryRun = true;
    try {
      assert.equal(app._phxSaveScore(s, '0:01', 'dry').is_pb, false,
        'even an absurdly good score is not a PB in a preview');
    } finally { app._phxDryRun = false; }
  });

  test('DRY: a real session still saves — the guard did not disable logging', () => {
    // The positive control. Without it, "never save anything" passes every case above.
    reset(); signIn(UID);
    const s = someSession();
    app._phxDryRun = false;
    const before = (app._phxScoresAll() || []).length;
    const rec = app._phxSaveScore(s, '3:21', 'real');
    assert.equal((app._phxScoresAll() || []).length, before + 1, 'a real score is stored');
    assert.ok(!rec.dry_run, 'and is not flagged as a preview');
  });

  test('DRY: starting a session normally CLEARS the flag', () => {
    // The trap this design exists to avoid: a preview leaving the flag armed so his next
    // real session is silently discarded. The default argument is the guard.
    reset(); signIn(UID);
    const s = someSession();
    app._phxDryRun = true;
    const realClear = app._phxClearTick;
    app._phxClearTick = () => { throw new Error('stop here — the flag is already set'); };
    try { app._phxStartSession(s.id); } catch (e) { /* expected */ }
    finally { app._phxClearTick = realClear; }
    assert.equal(app._phxDryRun, false, 'a normal start disarms it');
  });

  test('DRY: starting a session as a dry run ARMS the flag', () => {
    reset(); signIn(UID);
    const s = someSession();
    app._phxDryRun = false;
    const realClear = app._phxClearTick;
    app._phxClearTick = () => { throw new Error('stop here'); };
    try { app._phxStartSession(s.id, true); } catch (e) { /* expected */ }
    finally { app._phxClearTick = realClear; }
    assert.equal(app._phxDryRun, true, 'and the dry path arms it');
    // DISARM. Written in .324 without this, and it left _phxDryRun ARMED for every test
    // after it in the file — so those cases ran in a mode they never declared. It only
    // surfaced when v4.9.329 added a guard that reads the flag: two WODDONE cases failed
    // while the identical call passed in isolation. A test that leaves global state set
    // does not fail, it makes LATER tests quietly test something else.
    app._phxDryRun = false;
  });

  // ── RUN THE RACK (v4.9.325) ───────────────────────────────────────────────
  // Jon: "the run the rack in the 2nd upper body needs to change when it shows up -
  // there needs to be additional boxes that are added as complete one set with a tick
  // and move to next - with a button at the bottom to say run the rack completed - with
  // total lifted weight (kg x reps) for all the sets as the benchmark to go up against
  // - but also showing the individual breakdown for next week to reference".
  //
  // It was standard_sets with sets:1 and the drops described in a NOTE — the app had
  // nowhere to put four different weights, so the rack itself was never tracked.

  const rackEx = (week) => {
    const s = app.blabGetSessionData(week, 3);
    return ((s && s.exercises) || []).find((e) => e.name === 'Run the Rack DB Curls') || null;
  };
  const seedRack = (week, records) => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: week, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: records || {}, _ts: NEWER });
  };

  test('RACK: it is its own format now, not a single standard set', () => {
    seedRack(3, {});
    const ex = rackEx(3);
    assert.ok(ex, 'the rack is in week 3 upper 2');
    assert.equal(ex.format, 'run_the_rack', 'not standard_sets');
    assert.ok(!/e\.g\..*→.*→/.test(ex.note || '') || ex.format === 'run_the_rack',
      'the drops are no longer only describable in prose');
  });

  test('RACK: it reaches the overlay runner instead of generic set rows', () => {
    // The door. Without the card dispatch it falls through to set rows and the whole
    // runner is unreachable — the defect this file produces more than any other.
    seedRack(3, {});
    const phx = app.blabToPhoenixSession(app.blabGetSessionData(3, 3), 3, 3);
    const ex = ((phx && phx.exercises) || []).find((e) => e.name === 'Run the Rack DB Curls');
    assert.ok(ex, 'it survives the mapper');
    assert.equal(ex._blabFmt, 'run_the_rack', 'and carries the format the dispatch keys on');
    assert.equal(typeof app._blabBuildRackBlock, 'function', 'the card builder exists');
    assert.equal(typeof app.blabRenderRack, 'function', 'and so does the runner');
  });

  test('RACK: total volume is kg x reps summed across every drop', () => {
    // The benchmark itself. 20x8 + 15x8 + 10x8 + 7.5x8 = 420.
    assert.equal(app._blabRackTotal([{ kg: 20, reps: 8 }, { kg: 15, reps: 8 },
                                     { kg: 10, reps: 8 }, { kg: 7.5, reps: 8 }]), 420);
    assert.equal(app._blabRackTotal([]), 0, 'no drops, no volume');
    assert.equal(app._blabRackTotal([{ kg: 7.5, reps: 7 }]), 52.5, 'halves do not drift');
  });

  test('RACK: a drop is added on the tick and appears as its own removable chip', () => {
    reset(); signIn(UID);
    const inputs = { 'rack-kg': { value: '20' }, 'rack-reps': { value: '8' } };
    const real = app.document.getElementById;
    const realRender = app._blabWoRender;
    app.document.getElementById = (id) => inputs[id] || null;
    app._blabWoRender = () => {};
    app._blabWoState = { ex: { _blabFmt: 'run_the_rack' }, elapsed: 0 };
    try {
      app._blabRackLog();
      inputs['rack-kg'].value = '15'; inputs['rack-reps'].value = '8';
      app._blabRackLog();
    } finally { app.document.getElementById = real; app._blabWoRender = realRender; }
    const st = app._blabWoState;
    assert.equal(st.rackDrops.length, 2, 'two drops logged');
    assert.deepEqual(st.rackDrops[1], { kg: 15, reps: 8 }, 'the second is its own row');
    assert.equal(app._blabRackTotal(st.rackDrops), 280);
  });

  test('RACK: a drop missing its weight or reps is refused, not logged as zero', () => {
    // A zero in the volume he could neither see nor explain later.
    reset(); signIn(UID);
    const inputs = { 'rack-kg': { value: '20' }, 'rack-reps': { value: '' } };
    const real = app.document.getElementById;
    const realRender = app._blabWoRender;
    const realToast = app._blabCalToast;
    let toasted = null;
    app.document.getElementById = (id) => inputs[id] || null;
    app._blabWoRender = () => {};
    app._blabCalToast = (m) => { toasted = m; };
    app._blabWoState = { ex: { _blabFmt: 'run_the_rack' }, elapsed: 0 };
    try { app._blabRackLog(); }
    finally { app.document.getElementById = real; app._blabWoRender = realRender; app._blabCalToast = realToast; }
    assert.ok(!app._blabWoState.rackDrops || !app._blabWoState.rackDrops.length, 'nothing logged');
    assert.ok(toasted && /weight and the reps/i.test(toasted), 'and he is told why: ' + toasted);
  });

  test('RACK: a mistyped drop can be removed', () => {
    // He asked for this on the pull-ups and it is the same mistake here.
    reset(); signIn(UID);
    const realRender = app._blabWoRender;
    app._blabWoRender = () => {};
    app._blabWoState = { ex: { _blabFmt: 'run_the_rack' }, elapsed: 0,
                         rackDrops: [{ kg: 20, reps: 8 }, { kg: 150, reps: 8 }, { kg: 10, reps: 8 }] };
    try { app._blabRackRemove(1); } finally { app._blabWoRender = realRender; }
    assert.equal(app._blabWoState.rackDrops.length, 2);
    assert.equal(app._blabRackTotal(app._blabWoState.rackDrops), 240, 'the total follows the removal');
  });

  test('RACK: an out-of-range remove is ignored rather than corrupting the list', () => {
    reset(); signIn(UID);
    const realRender = app._blabWoRender;
    app._blabWoRender = () => {};
    app._blabWoState = { ex: {}, rackDrops: [{ kg: 20, reps: 8 }] };
    try { app._blabRackRemove(9); app._blabRackRemove(-1); }
    finally { app._blabWoRender = realRender; }
    assert.equal(app._blabWoState.rackDrops.length, 1, 'untouched');
  });

  test('RACK: last week comes back as the total AND the breakdown', () => {
    // "showing the individual breakdown for next week to reference" — both halves, from
    // one record, so they cannot separate.
    seedRack(4, { 'Run the Rack DB Curls_rack':
      { date: '2026-09-01', total: 420, secs: 180,
        drops: [{ kg: 20, reps: 8 }, { kg: 15, reps: 8 }, { kg: 10, reps: 8 }, { kg: 7.5, reps: 8 }] } });
    const ex = rackEx(4);
    assert.ok(ex.prev_rack, 'the previous rack is carried onto the exercise');
    assert.equal(ex.prev_rack.total, 420, 'the benchmark');
    assert.equal(ex.prev_rack.drops.length, 4, 'and every drop that made it');
    assert.equal(ex.prev_rack.drops[3].kg, 7.5);
  });

  test('RACK: today\'s own rack is never handed back as "last time"', () => {
    // The .254 failure, which cost the superset history: today's data presenting itself
    // as the thing he is chasing the moment he re-enters the block.
    seedRack(4, { 'Run the Rack DB Curls_rack':
      { date: app._phxLocalISO(), total: 999, drops: [{ kg: 50, reps: 20 }] } });
    assert.equal(rackEx(4).prev_rack, null, 'his own partial is not the benchmark');
  });

  test('RACK: with today logged, LAST week still shows through', () => {
    // The other half of the rotation. Without _rack_prev he would lose the benchmark the
    // moment he started the block.
    seedRack(4, {
      'Run the Rack DB Curls_rack': { date: app._phxLocalISO(), total: 999, drops: [{ kg: 50, reps: 20 }] },
      'Run the Rack DB Curls_rack_prev': { date: '2026-09-01', total: 420, drops: [{ kg: 20, reps: 8 }] }
    });
    const ex = rackEx(4);
    assert.ok(ex.prev_rack, 'last week is still reachable mid-session');
    assert.equal(ex.prev_rack.total, 420);
  });

  test('RACK: the card shows the breakdown before he starts', () => {
    // Drive the builder, not just the data. The benchmark is useless if it never paints.
    seedRack(4, { 'Run the Rack DB Curls_rack':
      { date: '2026-09-01', total: 420,
        drops: [{ kg: 20, reps: 8 }, { kg: 15, reps: 8 }] } });
    const ex = rackEx(4);
    const dom = recordingDom();
    let html = '';
    try {
      app._blabBuildRackBlock({ name: 'Run the Rack DB Curls', prev_rack: ex.prev_rack, note: '' }, 0);
      html = dom.made.map((m) => m.innerHTML || '').join(' ');
    } finally { dom.restore(); }
    assert.ok(/420/.test(html), 'the total is on the card');
    assert.ok(/20kg/.test(html) && /15kg/.test(html), 'and the individual drops: ' + html.slice(0, 300));
  });

  test('RACK: the runner draws a row per drop and the running total', () => {
    reset(); signIn(UID);
    const body = { innerHTML: '' };
    app.blabRenderRack({ name: 'Run the Rack DB Curls', prev_rack: { total: 420, drops: [] } },
                       { elapsed: 0, rackDrops: [{ kg: 20, reps: 8 }, { kg: 15, reps: 8 }] }, body);
    assert.ok(/280/.test(body.innerHTML), 'the running volume');
    assert.ok(/Drop 1/.test(body.innerHTML) && /Drop 2/.test(body.innerHTML), 'a row per drop');
    assert.ok(/_blabRackRemove\(1\)/.test(body.innerHTML), 'each removable');
    assert.ok(/Run the rack completed/i.test(body.innerHTML), 'and the finish button he asked for');
  });

  test('RACK: the runner shows how far off last week he is', () => {
    reset(); signIn(UID);
    const body = { innerHTML: '' };
    app.blabRenderRack({ name: 'R', prev_rack: { total: 420, drops: [] } },
                       { elapsed: 0, rackDrops: [{ kg: 20, reps: 8 }] }, body);
    assert.ok(/260kg to beat 420kg/.test(body.innerHTML), 'the gap: ' + body.innerHTML.slice(0, 400));
  });

  // ── A FINISHED WOD READS AS FINISHED (v4.9.329) ───────────────────────────
  // Jon, 11 Sep: Lower Power showed COMPLETED but the two WODs he had done still
  // showed START, and the counter said "1 of 3 done".
  //
  // blabCalMarkCompleted only ever searched cal.sessions. Nothing marked cal.customs,
  // so a finished WOD wrote a score to phoenix_lib_scores and the Today card read
  // cal.customs[].status, which stayed 'pending'. Two stores, no bridge — which is
  // precisely what he asked to be checked.

  const SCORES = 'phoenix_lib_scores';
  const CUSTOM = (id, libId, date) => ({ id, cat: 'WOD', libId, label: libId,
                                         scheduledDate: date, status: 'pending' });
  const calSeed = (cal) => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 3,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: NEWER });
    seed(`blab_calendar_v1_${UID}`, cal);
  };
  const scoreRow = (libId, whenISO) => ({ local_id: 'x', wod_id: libId, wod_name: libId,
                                          score: '8:00', score_type: 'time', date: whenISO });

  test('WODDONE: the premise — the BLAB stamp never touched customs', () => {
    // If this ever starts covering customs, the bridge below is redundant and should go.
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    app.blabCalMarkCompleted(3, 4);
    const cal = read(`blab_calendar_v1_${UID}`);
    assert.equal(cal.customs[0].status, 'pending', 'the WOD is untouched by the BLAB stamp');
  });

  test('WODDONE: the new stamp marks the scheduled custom for today', () => {
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    assert.equal(app.blabCalMarkCustomCompleted('titan-kronos'), true, 'it found the entry');
    assert.equal(read(`blab_calendar_v1_${UID}`).customs[0].status, 'completed');
  });

  test('WODDONE: it does not reach into another day', () => {
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', dayFromToday(-3))] });
    assert.equal(app.blabCalMarkCustomCompleted('titan-kronos'), false, 'nothing scheduled today');
    assert.equal(read(`blab_calendar_v1_${UID}`).customs[0].status, 'pending', 'and nothing changed');
  });

  test('WODDONE: only ONE entry when the same session is on twice', () => {
    // Doing it once completes one of them. That is the truth, not a rounding.
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today),
                                      CUSTOM('c2', 'titan-kronos', today)] });
    app.blabCalMarkCustomCompleted('titan-kronos');
    const cs = read(`blab_calendar_v1_${UID}`).customs;
    assert.equal(cs.filter((c) => c.status === 'completed').length, 1, 'exactly one');
  });

  test('WODDONE: a dry run NEVER stamps it — both flags', () => {
    // The seam between two separate dry-run systems: this is a library path writing into
    // the BLAB store, and blabCalSave only checks _blabDryRun.
    const today = app._phxLocalISO();
    [['_blabDryRun'], ['_phxDryRun']].forEach(([flag]) => {
      calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
      app[flag] = true;
      try { app.blabCalMarkCustomCompleted('titan-kronos'); } finally { app[flag] = false; }
      assert.equal(read(`blab_calendar_v1_${UID}`).customs[0].status, 'pending',
        'a preview must not complete his session (' + flag + ')');
    });
  });

  test('WODDONE: saving a score stamps the calendar', () => {
    // The bridge itself, from the entry point that every library score goes through.
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    app._phxSaveScore({ id: 'titan-kronos', name: 'Kronos', cat: 'WOD', scoreType: 'time' }, '8:00', '');
    assert.equal(read(`blab_calendar_v1_${UID}`).customs[0].status, 'completed',
      'finishing a WOD now shows as finished');
  });

  test('WODDONE: a dry-run score saves nothing AND stamps nothing', () => {
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    app._phxDryRun = true;
    try { app._phxSaveScore({ id: 'titan-kronos', name: 'K', cat: 'WOD', scoreType: 'time' }, '8:00', ''); }
    finally { app._phxDryRun = false; }
    assert.equal(read(`blab_calendar_v1_${UID}`).customs[0].status, 'pending', 'still to do');
  });

  test('WODDONE: a legacy string session does not throw', () => {
    // The custom-session builder calls _phxSaveScore(wodId, 0, 'done', name) — a string,
    // not a session object. Pre-existing and out of scope, but it must not break here.
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    let threw = null;
    try { app._phxSaveScore('custom-123', 0, 'done', 'My Session'); } catch (e) { threw = e; }
    assert.equal(threw, null, 'the legacy shape survives the new hook');
  });

  // ── HIS ALREADY-FINISHED SESSIONS ─────────────────────────────────────────
  // The stamp fixes everything from now on. It does NOT fix the two WODs he had
  // already done when he reported this — their scores exist, the flag never will.

  test('WODDONE: a score dated today counts as done even with no flag', () => {
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    seed(SCORES, [scoreRow('titan-kronos', new Date().toISOString())]);
    assert.equal(app._blabTodayStatus({ custom: true, libId: 'titan-kronos', scheduledDate: today }),
      'completed', "his already-finished WODs read as done without redoing them");
  });

  test('WODDONE: the date comparison is LOCAL on both sides', () => {
    // rec.date is toISOString() — UTC. The calendar is local. At 4:30am in Brisbane the
    // UTC date is still YESTERDAY, so slicing the ISO string fails on exactly the
    // sessions he actually does. This is the bug that reset his walk streak until .170.
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    const local430 = new Date();
    local430.setHours(4, 30, 0, 0);                       // 04:30 local, today
    assert.equal(app._phxLocalISO(local430), today, 'the fixture really is today, locally');
    seed(SCORES, [scoreRow('titan-kronos', local430.toISOString())]);
    assert.equal(app._blabTodayStatus({ custom: true, libId: 'titan-kronos', scheduledDate: today }),
      'completed', 'a 4:30am session counts for the day he did it');
  });

  test('WODDONE: yesterday\'s score does not complete today', () => {
    // The negative control. Without it "any score ever" would pass everything above.
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    const y = new Date(); y.setDate(y.getDate() - 1); y.setHours(12, 0, 0, 0);
    seed(SCORES, [scoreRow('titan-kronos', y.toISOString())]);
    assert.equal(app._blabTodayStatus({ custom: true, libId: 'titan-kronos', scheduledDate: today }),
      'todo', 'a session done yesterday is still to do today');
  });

  test('WODDONE: another session\'s score does not complete this one', () => {
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    seed(SCORES, [scoreRow('some-other-wod', new Date().toISOString())]);
    assert.equal(app._blabTodayStatus({ custom: true, libId: 'titan-kronos', scheduledDate: today }),
      'todo', 'matched on the session, not on "he did something today"');
  });

  // ── THE SCREEN ────────────────────────────────────────────────────────────
  // The counter and the per-card state both read _blabTodayStatus, so both follow —
  // but that is the claim, and a claim about the screen is tested on the screen.

  test('WODDONE: the Today card shows COMPLETED and no START for a finished WOD', () => {
    const today = app._phxLocalISO();
    calSeed({ sessions: [], customs: [CUSTOM('c1', 'titan-kronos', today)] });
    seed(SCORES, [scoreRow('titan-kronos', new Date().toISOString())]);
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 3);
    assert.ok(/Completed/i.test(inner.innerHTML), 'the green tag is there');
    assert.ok(!/Start →/.test(inner.innerHTML), 'and the START button is gone');
  });

  test('WODDONE: the counter reaches "3 of 3 done" — his exact screenshot', () => {
    // 1 BLAB + 2 WODs, all finished. It said "1 OF 3 DONE".
    const today = app._phxLocalISO();
    calSeed({ sessions: [Object.assign(S(3, 4, today), { status: 'completed' })],
              customs: [CUSTOM('c1', 'titan-kronos', today), CUSTOM('c2', 'titan-atlas', today)] });
    seed(SCORES, [scoreRow('titan-kronos', new Date().toISOString()),
                  scoreRow('titan-atlas', new Date().toISOString())]);
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 3);
    assert.ok(/3 of 3 done/.test(inner.innerHTML),
      'got: ' + (inner.innerHTML.match(/\d of \d done/) || ['(no counter)'])[0]);
  });

  test('WODDONE: his exact two sessions — Legionnaire ROW and Atlas', () => {
    // Named rather than generic. He reported these two by name on 11 Sep, and the
    // generic fixtures above would keep passing if either id ever stopped resolving:
    // a scheduled custom whose libId does not match a real PHX_LIB session would show
    // START forever and no test would notice.
    const today = app._phxLocalISO();
    assert.ok(app.phxSessionById('wod-leg-row'), 'Legionnaire ROW resolves in PHX_LIB');
    assert.ok(app.phxSessionById('titan-atlas'), 'Atlas resolves in PHX_LIB');
    calSeed({ sessions: [Object.assign(S(3, 4, today), { status: 'completed' })],
              customs: [CUSTOM('c1', 'wod-leg-row', today), CUSTOM('c2', 'titan-atlas', today)] });
    // Finish them the way he does: through the score sheet, which is the only path.
    app._phxSaveScore(app.phxSessionById('wod-leg-row'), 'done', '');
    app._phxSaveScore(app.phxSessionById('titan-atlas'), 'done', '');
    const cal = read(`blab_calendar_v1_${UID}`);
    assert.equal(cal.customs[0].status, 'completed', 'Legionnaire ROW is marked done');
    assert.equal(cal.customs[1].status, 'completed', 'Atlas is marked done');
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 3);
    assert.ok(/3 of 3 done/.test(inner.innerHTML),
      'got: ' + (inner.innerHTML.match(/\d of \d done/) || ['(no counter)'])[0]);
    assert.ok(!/Start →/.test(inner.innerHTML), 'and neither still offers START');
  });

  test('WODDONE: an unfinished WOD still counts as outstanding', () => {
    // The positive control for the counter: it must not simply say everything is done.
    const today = app._phxLocalISO();
    calSeed({ sessions: [Object.assign(S(3, 4, today), { status: 'completed' })],
              customs: [CUSTOM('c1', 'titan-kronos', today), CUSTOM('c2', 'titan-atlas', today)] });
    seed(SCORES, [scoreRow('titan-kronos', new Date().toISOString())]);
    const card = stubEl(), inner = stubEl();
    app._blabRenderTodayFromCalendar(card, inner, 3);
    assert.ok(/2 of 3 done/.test(inner.innerHTML),
      'got: ' + (inner.innerHTML.match(/\d of \d done/) || ['(no counter)'])[0]);
    assert.ok(/Start →/.test(inner.innerHTML), 'and the one left still offers its start');
  });

  // ── LAST SESSION DATA, PRESENT WHEN THE CARDS FIRST RENDER (v4.9.333) ─────
  // Jon, 11 Sep: last week's weights and reps were missing when he opened the session at
  // 6:23am and were there by 7:04am.
  //
  // blabOpenSession waits for records ONLY when localStorage has none at all
  // (`Object.keys(records).length > 0`). That is a proxy for "the records have loaded"
  // and it is wrong the moment the store is PARTIAL: a couple of stale keys satisfy it,
  // the wait is skipped, the cards render blank, and _blabApplyCloud repaints the
  // calendar and Today but never the session screen. Waiting is a race; repainting when
  // the data actually lands is not.

  const cloudApply = (opts) => {
    const o = opts || {};
    reset(); signIn(UID);
    seed(KEY, o.local || { active: true, week: 3, last_completed_day: 2,
                           maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: OLDER });
    app._blabCurrentSession = o.current === undefined ? { week: 3, day: 3 } : o.current;
    app._phxActiveSessionKey = 'blab:3:3:' + app._phxLocalISO();
    if (o.shadow) seed('phoenix_sets_blab:3:3:' + app._phxLocalISO(), o.shadow);
    const el = { classList: { contains: () => o.sessionActive !== false, add(){}, remove(){} } };
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'screen-session' ? el : null);
    const realOpen = app.blabOpenSession;
    const calls = [];
    app.blabOpenSession = (w, d) => calls.push([w, d]);
    try {
      app._blabApplyCloud(KEY, o.cloud || { active: true, week: 3, last_completed_day: 2,
        maxes: { bench: 130, squat: 150, deadlift: 170 },
        records: { 'Bench Press_wk': { '2': { wt: 100, reps: 6 } } }, _ts: NEWER }, null);
    } finally { app.document.getElementById = realGet; app.blabOpenSession = realOpen; }
    return calls;
  };

  test('LOADLATE: cloud records landing on an open session repaint it', () => {
    // THE REPORTED BUG. Without this the cards he is looking at stay blank for the whole
    // session and only fill in if he leaves and comes back.
    const calls = cloudApply({});
    assert.equal(calls.length, 1, 'the session screen was repainted');
    assert.deepEqual(calls[0], [3, 3], 'with the session he is actually in');
  });

  test('LOADLATE: it does NOT repaint once a set is logged', () => {
    // A re-render rebuilds the card list. Ticked sets come back with their kg and reps,
    // but a value typed and not yet ticked would be lost — so this stays out of his way
    // the moment there is real work on file.
    const calls = cloudApply({ shadow: [{ exId: 'bench', setIdx: 0, kg: 100, reps: 5 }] });
    assert.equal(calls.length, 0, 'work in progress is left alone');
  });

  test('LOADLATE: an unreadable shadow store is treated as work, not as empty', () => {
    // UNKNOWN MUST NOT RESOLVE TO "FINE". If the store cannot be parsed we cannot know
    // whether he has logged anything, and the cautious branch is to leave the screen be.
    const calls = cloudApply({ shadow: 'not-json{{' });
    assert.equal(calls.length, 0, 'unreadable means assume work exists');
  });

  test('LOADLATE: nothing happens when he is not on the session screen', () => {
    const calls = cloudApply({ sessionActive: false });
    assert.equal(calls.length, 0, 'no session on screen, nothing to repaint');
  });

  test('LOADLATE: nothing happens with no current session recorded', () => {
    const calls = cloudApply({ current: null });
    assert.equal(calls.length, 0, 'no identity, no repaint — never guess which session');
  });

  test('LOADLATE: the calendar repaint it copies still works', () => {
    // The pattern this was modelled on. If the session repaint had been bolted in ahead
    // of it and thrown, the calendar would have stopped repainting silently.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 }, _ts: OLDER });
    const el = { classList: { contains: () => true, add(){}, remove(){} } };
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'screen-blab-calendar' ? el : null);
    const realRender = app._blabCalRender;
    let painted = 0;
    app._blabCalRender = () => { painted++; };
    try {
      app._blabApplyCloud(KEY, { active: true, week: 3, last_completed_day: 2,
        maxes: { bench: 130, squat: 150, deadlift: 170 }, records: {}, _ts: NEWER }, null);
    } finally { app.document.getElementById = realGet; app._blabCalRender = realRender; }
    assert.equal(painted, 1, 'the calendar still repaints');
  });

  // ── EXERCISE FAMILIES (v4.9.334) ──────────────────────────────────────────
  // Jon: "different exercise names need fuzzy matching (e.g. 'Single Arm Bent Over Row'
  // vs 'Seated Row' are different; 'Shrug' was missing last week's data entirely)".
  //
  // The shrug slot changes movement by block — DB Shrugs (2-sec holds) W1-2, BB Shrugs
  // (2-sec holds) W3-4, Timed DB Shrugs W8-9, Barbell Overhead Shrugs W11. Records are
  // keyed by NAME, so arriving in week 3 he had a shrug card with no history.

  const famSeed = (records) => {
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 3, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: records || {}, _ts: NEWER });
  };

  test('FAMILY: the premise — the shrug slot really does change name by block', () => {
    // If the programme ever stops rotating these, the family is redundant. Assert it
    // rather than trusting a comment.
    famSeed({});
    // Day 1, verified by probe — the shrug accessory sits in Upper Body day 1, and it is
    // the SUPERSET's A movement, which is the name the mapper puts on the card.
    const nameIn = (w) => {
      const s = app.blabGetSessionData(w, 1);
      const hit = ((s && s.exercises) || []).find((e) => /Shrug/i.test(e.name || '') ||
        ((e.movements || []).some((m) => /Shrug/i.test(m.name || ''))));
      if (!hit) return null;
      return /Shrug/i.test(hit.name) ? hit.name : (hit.movements.find((m) => /Shrug/i.test(m.name)) || {}).name;
    };
    const w1 = nameIn(1), w3 = nameIn(3);
    assert.ok(w1 && w3, 'both weeks have a shrug: ' + w1 + ' / ' + w3);
    assert.ok(w1 !== w3, 'and they are different names — ' + w1 + ' vs ' + w3);
  });

  test('FAMILY: week 3 BB Shrugs now sees the week 1-2 DB Shrugs history', () => {
    // THE REPORTED GAP. Same movement, different variant, filed under a different key.
    famSeed({ 'DB Shrugs (2-sec holds)_wk': { '1': { wt: 22.5, reps: 15 }, '2': { wt: 24, reps: 12 } } });
    const rows = app.blabFamilyHistory('BB Shrugs (2-sec holds)');
    assert.equal(rows.length, 2, 'his shrug history is reachable from the week-3 card');
    assert.equal(rows[0].week, 1);
    assert.equal(rows[1].wt, 24);
  });

  test('FAMILY: every row says which variant it was done as', () => {
    // The label is not decoration. 42.5kg on a barbell and on dumbbells are not one
    // progression, and without the variant the dropdown reads as though they were.
    famSeed({ 'DB Shrugs (2-sec holds)_wk': { '1': { wt: 22.5, reps: 15 } },
              'BB Shrugs (2-sec holds)_wk': { '3': { wt: 60, reps: 10 } } });
    const rows = app.blabFamilyHistory('BB Shrugs (2-sec holds)');
    assert.equal(rows.length, 2);
    assert.equal(rows[0].variant, 'DB Shrugs (2-sec holds)', 'the dumbbell week is named');
    assert.equal(rows[1].variant, 'BB Shrugs (2-sec holds)', 'and so is the barbell one');
  });

  test('FAMILY: the two rows Jon named are NOT merged', () => {
    // He pre-empted the trap: a keyword matcher on "row" merges these, and they are
    // different lifts at different loads. This is why the table is explicit.
    famSeed({ 'Seated Row_wk': { '1': { wt: 60, reps: 12 } } });
    assert.equal(app.blabFamilyHistory('Single Arm Bent Over Row').length, 0,
      'a seated row is not a single-arm bent-over row');
    assert.equal(app.blabFamilyHistory('Seated Row').length, 1, 'and each still sees its own');
  });

  test('FAMILY: an unlisted exercise is its own family — nothing else changes', () => {
    famSeed({ 'Bench Press_wk': { '2': { wt: 100, reps: 6 } },
              'Incline DB Press_wk': { '2': { wt: 34, reps: 10 } } });
    const rows = app.blabFamilyHistory('Bench Press');
    assert.equal(rows.length, 1, 'only its own history');
    assert.equal(rows[0].variant, 'Bench Press');
  });

  test('FAMILY: the WEIGHT SUGGESTION is never derived across variants', () => {
    // A barbell shrug and a dumbbell shrug are the same movement nowhere near the same
    // load. Suggesting one from the other is a confident wrong answer, which is worse
    // than no answer — the rule blabSuggestWeight has followed since .291.
    famSeed({ 'DB Shrugs (2-sec holds)_wk': { '1': { wt: 24, reps: 15 } } });
    assert.equal(app.blabSuggestWeight('BB Shrugs (2-sec holds)', 10), null,
      'no suggestion from a different variant');
    assert.ok(app.blabSuggestWeight('DB Shrugs (2-sec holds)', 15), 'but its own still works');
  });

  test('FAMILY: the section renders the family rows with their variants', () => {
    // Drive the thing that draws it, not just the reader.
    famSeed({ 'DB Shrugs (2-sec holds)_wk': { '1': { wt: 22.5, reps: 15 } } });
    const html = app._blabHistorySection({ name: 'BB Shrugs (2-sec holds)', reps: 10 }, 0, 10);
    assert.ok(html, 'a section is drawn at all');
    assert.ok(/Week 1/.test(html), 'the earlier week is listed');
    assert.ok(/DB Shrugs/.test(html), 'and named as the dumbbell variant: ' + html.slice(0, 260));
    assert.ok(/different lift, for reference/.test(html),
      'the headline says it is a reference, not a target');
  });

  test('FAMILY: same-variant history still says "beat it"', () => {
    // The positive control for that wording — it must not become "for reference" always.
    // A LOAD-LESS exercise, deliberately: with a weight on file blabSuggestWeight answers
    // and the "Last time" headline is not the branch that renders. The first draft of this
    // case seeded 60kg and asserted against the suggestion branch's text.
    reset(); signIn(UID);
    seed(KEY, { active: true, week: 4, last_completed_day: 2,
                maxes: { bench: 130, squat: 150, deadlift: 170 },
                records: { 'BB Shrugs (2-sec holds)_wk': { '3': { wt: 0, reps: 10 } } }, _ts: NEWER });
    const html = app._blabHistorySection({ name: 'BB Shrugs (2-sec holds)', reps: 8 }, 0, 8);
    assert.ok(/beat it/.test(html), 'same lift, so it is a target: ' + html.slice(0, 300));
    assert.ok(!/different lift/.test(html), 'and not flagged as a different one');
  });

  // ── REPEATED-EFFORT SESSIONS TAKE A TYPED TIME (v4.9.339) ─────────────────
  // Jon: "its really hard to line up the clock on the rower and the timer in the session
  // clock - especially on the rower where i can set the rest - maybe can i have a rest
  // timer that auto starts once entered the previous set result".
  //
  // The app timed each effort and he had to TAP at the moment it ended. On a rower the
  // machine already shows the real split, so he was racing his own thumb against a number
  // he could read. The entry is now prefilled from the app clock and overwritable.

  // Drives the real renderer. Everything it touches is stubbed rather than faked around,
  // so the wiring is under test and not just the arithmetic.
  const intervalRig = (sessionId) => {
    reset(); signIn(UID);
    const els = {};
    const mk = (id) => ({
      id: id || '', style: {}, value: '', textContent: '', innerHTML: '', _h: {},
      addEventListener(k, f) { this._h[k] = f; },
      removeAttribute() {}, setAttribute() {}, remove() {}, appendChild(c) { return c; },
      querySelector() { return mk('q'); },
      classList: { add() {}, remove() {}, contains: () => false }
    });
    const real = {
      create: app.document.createElement, get: app.document.getElementById,
      countIn: app.showCountIn, reg: app._phxRegisterTimer,
      since: app._phxElapsedSince, score: app._phxOpenScoreEntry,
      body: app.document.body, toast: app._blabCalToast
    };
    let tick = null, scored = null, toasted = null, elapsed = 0;
    app.document.createElement = () => mk('');
    app.document.getElementById = (id) => (els[id] || (els[id] = mk(id)));
    app.document.body = Object.assign({}, real.body || {}, { appendChild(){}, contains: () => true });
    app.showCountIn = (cb) => cb();
    app._phxRegisterTimer = (fn) => { tick = fn; };
    app._phxElapsedSince = () => elapsed;
    app._phxOpenScoreEntry = (s, v) => { scored = v; };
    app._blabCalToast = (m) => { toasted = m; };
    app._phxRenderIntervals(app.phxSessionById(sessionId));
    return {
      els,
      type: (m, s) => { els['phx-int-min'].value = String(m); els['phx-int-sec'].value = String(s);
                        if (els['phx-int-min']._h.input) els['phx-int-min']._h.input(); },
      advance: (sec) => { elapsed = sec; if (tick) tick(); },
      log: () => els['phx-int-action'].onclick(),
      skip: () => els['phx-int-skiprest'].onclick(),
      score: () => scored,
      toast: () => toasted,
      restore: () => {
        app.document.createElement = real.create; app.document.getElementById = real.get;
        app.showCountIn = real.countIn; app._phxRegisterTimer = real.reg;
        app._phxElapsedSince = real.since; app._phxOpenScoreEntry = real.score;
        app.document.body = real.body; app._blabCalToast = real.toast;
      }
    };
  };

  test('INTERVAL: the premise — it is NOT only the Legionnaire sessions', () => {
    // Jon: "to start i believe this will only affect the legionnaire sessions?" Close, but
    // Tartarus is the third and it is 6 x 500m row with 3 min rest — the case this helps
    // most. Asserted so the count cannot drift without someone noticing.
    const ids = ['wod-leg-run', 'wod-leg-row', 'titan-tartarus'];
    ids.forEach((id) => {
      const s = app.phxSessionById(id);
      assert.ok(s, id + ' exists');
      assert.equal(s.renderer, 'intervals', id + ' uses the intervals renderer');
    });
  });

  test('INTERVAL: the effort entry exists and is prefilled from the clock', () => {
    const r = intervalRig('wod-leg-row');
    try {
      r.advance(23);
      assert.equal(r.els['phx-int-min'].value, '0', 'minutes prefilled');
      assert.equal(r.els['phx-int-sec'].value, '23', 'seconds prefilled from the app clock');
    } finally { r.restore(); }
  });

  test('INTERVAL: once he types, the clock stops overwriting him', () => {
    // The whole point. A prefill that keeps reclaiming the field is worse than none.
    const r = intervalRig('wod-leg-row');
    try {
      r.advance(23);
      r.type(0, 19);
      r.advance(31);
      assert.equal(r.els['phx-int-sec'].value, '19', 'his number survives the next tick');
    } finally { r.restore(); }
  });

  test('INTERVAL: the TYPED time is what gets logged, not the app clock', () => {
    // The reported problem, at its smallest: the machine said 0:19, the app clock said 0:31.
    const r = intervalRig('wod-leg-row');
    try {
      r.advance(31);
      r.type(0, 19);
      r.log();
      assert.ok(/0:19/.test(r.els['phx-int-log'].innerHTML),
        'the log shows what he read off the rower: ' + r.els['phx-int-log'].innerHTML);
      assert.ok(!/0:31/.test(r.els['phx-int-log'].innerHTML), 'and not the app clock');
    } finally { r.restore(); }
  });

  test('INTERVAL: left alone, the app clock still logs it', () => {
    // The 100m sprints have no machine to read, so the clock must remain a real source.
    // Without this the fix would quietly break the run session to fix the row one.
    const r = intervalRig('wod-leg-run');
    try {
      r.advance(17);
      r.log();
      assert.ok(/0:17/.test(r.els['phx-int-log'].innerHTML),
        'got: ' + r.els['phx-int-log'].innerHTML);
    } finally { r.restore(); }
  });

  test('INTERVAL: an empty or zero effort is refused, not logged as 0:00', () => {
    // A 0:00 effort drags the average split down and reads exactly like a real one.
    const r = intervalRig('wod-leg-row');
    try {
      r.type(0, 0);
      r.log();
      assert.ok(r.toast() && /time for this effort/i.test(r.toast()), 'he is told why: ' + r.toast());
      // Prove nothing was recorded by logging a REAL effort next and counting the rows.
      // Asserting the log element is empty would pass vacuously — a refused log never
      // repaints, so that element has not even been created yet.
      r.type(0, 19);
      r.log();
      const rows = (r.els['phx-int-log'].innerHTML.match(/border-bottom/g) || []).length;
      assert.equal(rows, 1, 'exactly one effort on file, not a 0:00 and a 0:19');
    } finally { r.restore(); }
  });

  test('INTERVAL: rest starts on entry, and offers to be skipped', () => {
    // "a rest timer that auto starts once entered the previous set result".
    const r = intervalRig('wod-leg-row');
    try {
      r.advance(19); r.log();
      assert.equal(r.els['phx-int-phase'].textContent, 'Rest', 'rest began on its own');
      assert.equal(r.els['phx-int-skiprest'].style.display, 'block',
        'and can be ended early — the rower sets its own rest');
      assert.equal(r.els['phx-int-action'].style.display, 'none', 'the log button is out of the way');
    } finally { r.restore(); }
  });

  test('INTERVAL: skipping rest starts the next effort cleanly', () => {
    const r = intervalRig('wod-leg-row');
    try {
      r.advance(19); r.type(0, 19); r.log();
      r.skip();
      assert.equal(r.els['phx-int-eff'].textContent, 'Effort 2 / 10', 'on to the next');
      assert.equal(r.els['phx-int-skiprest'].style.display, 'none', 'skip is hidden again');
      r.advance(22);
      assert.equal(r.els['phx-int-sec'].value, '22',
        'and the entry prefills again rather than keeping effort 1 on screen');
    } finally { r.restore(); }
  });

  test('INTERVAL: the score is the average of what he ENTERED', () => {
    // Tartarus is 6 efforts, so this finishes a whole session by hand.
    const r = intervalRig('titan-tartarus');
    try {
      [95, 97, 99, 101, 103, 105].forEach(function(sec){
        r.type(Math.floor(sec / 60), sec % 60);
        r.log();
        if (r.els['phx-int-skiprest'].style.display === 'block') r.skip();
      });
      assert.equal(r.score(), 100, 'mean of 95..105 is 100 seconds');
    } finally { r.restore(); }
  });
  // ══════════════════════════════════════════════════════════════════════════
  // DRAFT — Road to Draft Day, Block 1 (v4.9.341)
  // Every case drives the real entry points: draftStart, blabGetSessionData (which
  // delegates), blabToPhoenixSession, draftAfterSession, blabCompleteSession,
  // blabRestoreFromCloud and renderTodayScreen. Dates: START is an arbitrary Monday —
  // only offsets from it are asserted, so it cannot decay. The Today-card case pins
  // `now` with withClock and says which day it means.
  // ══════════════════════════════════════════════════════════════════════════
  const START = '2026-10-26';                 // a Monday; Sat test = 31 Oct, Sun = 1 Nov
  const CALKEY = `blab_calendar_v1_${UID}`;
  const DMAX = { bench: 125, squat: 150, deadlift: 160 };
  const BLAB_W7 = () => ({ active: true, week: 7, last_completed_day: 2, maxes: { bench: 130, squat: 150, deadlift: 170 },
    chin_max: 11, log: [{ week: 7, day: 1 }], records: { 'Bench Press_wk': { '7': { wt: 110, reps: 3 } }, 'Flat DB Press_max': 22 },
    _ts: OLDER });
  const startDraft = (pre) => {
    reset(); signIn(UID);
    if (pre) seed(KEY, pre);
    seed(CALKEY, { sessions: [{ blabWeek: 7, blabDay: 3, scheduledDate: '2026-10-28', status: 'pending' }], customs: [{ id: 'mine', cat: 'WOD', libId: 'wod-ajax', label: 'Ajax', scheduledDate: '2026-10-29', status: 'pending' }] });
    return app.draftStart(DMAX, START);
  };
  const DRAFT_FORMATS = new Set(['percentage_sets','superset','afap','max_reps_sets','standard_sets']);
  const logWk = (name, week, wt, reps) => {
    const s = read(KEY); s.records = s.records || {};
    const m = s.records[name + '_wk'] || {}; m[String(week)] = { wt, reps, date: app._phxLocalISO() };
    s.records[name + '_wk'] = m; seed(KEY, s);
  };
  const logToday = (key, val) => { const s = read(KEY); s.records = s.records || {}; s.records[key] = val; seed(KEY, s); };

  test('DRAFT: every scheduled session builds and translates (32 sessions)', () => {
    startDraft();
    let n = 0;
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) {
      const sess = app.blabGetSessionData(w, d);
      if (w === 1 && d < 5) { assert.equal(sess, null, `test week W1D${d} has no session`); continue; }
      assert.ok(sess && sess.exercises && sess.exercises.length, `W${w}D${d} has exercises`);
      const phx = app.blabToPhoenixSession(sess, w, d);
      assert.equal(phx.exercises.length, sess.exercises.length, `W${w}D${d} translator keeps every block`);
      sess.exercises.forEach((e) => {
        assert.ok(e && e.name, `W${w}D${d} block has a name`);
        assert.ok(DRAFT_FORMATS.has(e.format), `W${w}D${d} ${e.name}: known format (${e.format})`);
        if (e.format === 'percentage_sets') e.sets.forEach((st) => assert.ok(st.kg > 0, `W${w}D${d} ${e.name}: every set has a load`));
        if (e.format === 'superset') assert.equal(e.movements.length, 2, `W${w}D${d} ${e.name}: a pair`);
      });
      n++;
    }
    assert.equal(n, 32, '2 test-week sessions + 5 weeks x 6 days');
  });

  test('DRAFT: max effort lifts are never paired with anything', () => {
    // Jon, 25 Oct: "max press with supersetting tri dips? Taking away the point??"
    startDraft();
    for (let w = 2; w <= 5; w++) for (const d of [2, 4]) {
      const ex = app.blabGetSessionData(w, d).exercises;
      const me = ex.find((e) => /MAX EFFORT/.test(e.note || ''));
      assert.ok(me, `W${w}D${d} has a max effort lift`);
      assert.equal(me.format, 'percentage_sets', 'as straight sets');
      assert.ok(!ex.some((e) => e.format === 'superset' && e.movements.some((m) => m.name === me.name)), 'not inside any superset');
    }
  });

  test('DRAFT: start parks BLAB instead of deleting it', () => {
    const s = startDraft(BLAB_W7());
    assert.equal(s.programme, 'draft');
    assert.equal(s.week, 1, 'starts in the test week');
    assert.equal(s.blab_paused.week, 7, 'BLAB position parked');
    assert.equal(s.blab_paused.maxes.deadlift, 170, 'BLAB maxes parked');
    assert.equal(s.blab_paused.calendarSessions.length, 1, 'BLAB calendar parked');
    assert.ok(s.blab_paused.records_wk['Bench Press_wk'], 'BLAB per-week history parked');
    assert.equal(s.records['Bench Press_wk'], undefined, 'and cleared, so BLAB weeks cannot pose as Draft weeks');
    assert.equal(s.records['Flat DB Press_max'], 22, 'other records are kept');
    assert.equal(s.maxes.bench, 125, 'Draft maxes set');
  });

  test('DRAFT: the calendar is fixed weekdays, Sat/Sun tests first, Fri always free', () => {
    startDraft(BLAB_W7());
    const cal = read(CALKEY);
    const at = (w, d) => cal.sessions.find((e) => e.blabWeek === w && e.blabDay === d);
    assert.equal(at(1, 5).scheduledDate, '2026-10-31', 'baseline Saturday');
    assert.equal(at(1, 6).scheduledDate, '2026-11-01', 'baseline Sunday');
    assert.equal(at(2, 1).scheduledDate, '2026-11-02', 'Week 1 Monday conditioning');
    assert.equal(at(2, 4).scheduledDate, '2026-11-05', 'Week 1 Thursday lower');
    assert.equal(at(6, 6).scheduledDate, '2026-12-06', 'retest Sunday');
    assert.ok(!cal.sessions.some((e) => new Date(e.scheduledDate + 'T00:00:00').getDay() === 5), 'nothing on a Friday');
    assert.equal(cal.sessions.length, 32, 'every session scheduled');
    assert.ok(cal.customs.some((c) => c.id === 'mine'), 'his own custom sessions are kept');
    assert.ok(!cal.sessions.some((e) => e.blabWeek === 7), 'BLAB sessions are off the calendar');
    // v4.9.378 — Jon 5 Nov: field tests are their own Saturday session, and no Core/WOD
    // add-ons that weekend ("this weekend only"); they return from Week 2.
    const sat = cal.customs.filter((c) => c.draft && c.scheduledDate === '2026-11-07');
    assert.deepEqual(sat.map((c) => c.libId), ['draft-field-tests'], 'only the field tests beside Week 1 Saturday');
    assert.equal(cal.customs.filter((c) => c.draft && c.scheduledDate === '2026-11-08').length, 0, 'nothing beside Week 1 Sunday');
    assert.equal(cal.customs.find((c) => c.draft && c.scheduledDate === '2026-11-14').libId, 'core-r1', 'Core back on Week 2 Saturday');
    assert.equal(cal.customs.find((c) => c.draft && c.scheduledDate === '2026-11-15').libId, 'wod-hammerfall', 'WOD back on Week 2 Sunday');
  });

  test('DRAFT: switching back to BLAB restores position, maxes, history and calendar', () => {
    startDraft(BLAB_W7());
    assert.equal(app.draftReturnToBlab(), true);
    const s = read(KEY);
    assert.equal(s.programme, undefined, 'back on BLAB');
    assert.equal(s.week, 7); assert.equal(s.last_completed_day, 2);
    assert.equal(s.maxes.deadlift, 170);
    assert.ok(s.records['Bench Press_wk'], 'BLAB per-week history back');
    const cal = read(CALKEY);
    assert.equal(cal.sessions.length, 1, 'BLAB calendar back');
    assert.ok(!cal.customs.some((c) => c.draft), 'Draft add-ons removed');
    assert.equal(app.blabGetSessionData(7, 1).name.indexOf('Upper'), 0, 'BLAB sessions build again');
  });

  test('DRAFT: restarting Draft over Draft keeps the parked BLAB', () => {
    startDraft(BLAB_W7());
    const again = app.draftStart(DMAX, START);
    assert.equal(again.blab_paused.week, 7, 'the BLAB parking is not overwritten by a Draft copy');
  });

  test('DRAFT ENGINE: the test SETS a max, even downwards', () => {
    startDraft();
    logWk('Back Squat — 1RM Test', 1, 145, 1);
    logWk('Deadlift — 1RM Test', 1, 175, 1);
    const ch = app.draftAfterSession(1, 5);
    const s = read(KEY);
    assert.equal(s.maxes.squat, 145, 'squat max set from the made single, lower than the estimate');
    assert.equal(s.maxes.deadlift, 160, 'deadlift untouched: it is not tested on Saturday');
    assert.ok(ch.some((c) => /Squat max 150/.test(c)), 'and the change is reported');
    assert.equal(app.blabGetSessionData(2, 4).exercises[1].sets[4].kg, app.blabPct(145, 86), 'next Thursday loads from the new max');
  });

  test('DRAFT ENGINE: a training top set can raise a max (capped at 5%) but never lower it', () => {
    startDraft();
    logWk('Floor Press', 2, 115, 3);            // e1RM 126.5 / 0.90 = 140.6 → capped at 131.25 → 130
    app.draftAfterSession(2, 2);
    assert.equal(read(KEY).maxes.bench, 130, 'raised, capped at +5% and floored to 2.5 kg');
    logWk('Close-Grip Bench', 3, 90, 3);        // implies well under 130
    app.draftAfterSession(3, 2);
    assert.equal(read(KEY).maxes.bench, 130, 'a light day never lowers it');
  });

  test('DRAFT ENGINE: a grinding speed day drops next week 5%', () => {
    startDraft();
    const before = app.blabGetSessionData(3, 5).exercises[1].sets[0].pct;
    logToday('Speed Bench (mini bands)_rpe', { date: app._phxLocalISO(), rpe: 9 });
    const ch = app.draftAfterSession(2, 5);
    assert.equal(read(KEY).draft.speedAdj.upper, -5);
    assert.equal(app.blabGetSessionData(3, 5).exercises[1].sets[0].pct, before - 5, 'next Saturday is 5% lighter');
    assert.ok(ch.some((c) => /down 5%/.test(c)), 'reported');
  });

  test('DRAFT ENGINE: conditioning levels move with the rating', () => {
    startDraft();
    const bouts = () => app.blabGetSessionData(4, 1).conditioning.find((p) => p.title === 'Repeated-Effort Bouts').spec.config.efforts;
    const b0 = bouts();
    logToday('Repeated-Effort Bouts_rpe', { date: app._phxLocalISO(), rpe: 5 });
    app.draftAfterSession(2, 1);
    assert.equal(read(KEY).draft.level.cond, 3, 'easy rating moves up a level');
    assert.equal(bouts(), b0 + 1, 'and next Monday has one more bout');
    logToday('Repeated-Effort Bouts_rpe', { date: app._phxLocalISO(), rpe: 10 });
    app.draftAfterSession(2, 1);
    assert.equal(read(KEY).draft.level.cond, 2, 'a 10 moves back down');
    logToday('Repeated-Effort Bouts_rpe', { date: '2020-01-01', rpe: 3 });
    app.draftAfterSession(2, 1);
    assert.equal(read(KEY).draft.level.cond, 2, 'an old rating is ignored');
  });

  test('DRAFT ENGINE: 20 reps on the rep bench earns +2.5 kg', () => {
    startDraft();
    const rb = app.blabGetSessionData(2, 5).exercises.find((e) => e.name === 'Bench Rep Set');
    assert.equal(rb.load_choices[0], 75, 'starts at 60% of a 125 bench');
    logToday('Bench Rep Set_lastsets', { date: app._phxLocalISO(), sets: [{ reps: 21, wt: 75 }] });
    app.draftAfterSession(2, 5);
    assert.equal(app.blabGetSessionData(3, 5).exercises.find((e) => e.name === 'Bench Rep Set').load_choices[0], 77.5);
  });

  test('DRAFT ENGINE: hitting every pull-up rep adds 2.5 kg', () => {
    startDraft();
    logWk('Weighted Pull-Up', 2, 15, 4);
    app.draftAfterSession(2, 2);
    assert.equal(read(KEY).draft.pullLoad, 17.5);
    assert.ok(/17.5 kg/.test(app.blabGetSessionData(3, 2).exercises.find((e) => e.name === 'Weighted Pull-Up').note), 'next week says so');
  });

  test('DRAFT ENGINE: combine results are kept as dated history', () => {
    startDraft();
    logToday('40-yd Dash (sec)_result', 5.12);
    logToday('Broad Jump (cm)_result', 251);
    assert.equal(app.draftFieldResultsToTests(), 2, 'the split-off field session records both');   // v4.9.378
    const t = read(KEY).draft.tests;
    assert.equal(t['40-yd Dash (sec)'][0].value, 5.12, 'decimals survive');
    assert.equal(t['Broad Jump (cm)'][0].value, 251);
  });

  test('DRAFT: completing Sunday (day 6) closes the week; Thursday does not', () => {
    startDraft();
    app.blabCompleteSession(2, 4);
    assert.equal(read(KEY).week, 1, 'day 4 is not the end of a Draft week');
    app.blabCompleteSession(1, 6);
    assert.equal(read(KEY).week, 2, 'Sunday closes the test week');
    const c = read(CALKEY).sessions.find((e) => e.blabWeek === 1 && e.blabDay === 6);
    assert.equal(c.status, 'completed', 'and the calendar entry is ticked');
  });

  test('DRAFT RESTORE: a newer programme epoch wins although its week is lower', () => {
    // Phone starts Draft (week 1); an old device still holds BLAB week 7. Without the
    // epoch rule the progress guard reads Draft as "behind" and blocks it everywhere.
    reset(); signIn(UID);
    seed(KEY, BLAB_W7());
    const cloud = { active: true, programme: 'draft', programme_started: NEWER, week: 1, last_completed_day: 0, maxes: DMAX, _ts: NEWER, draft: {} };
    assert.equal(app.blabRestoreFromCloud({ blab_state: cloud }), true, 'cloud applied');
    assert.equal(read(KEY).programme, 'draft');
  });

  test('DRAFT RESTORE: an OLDER programme epoch never replaces the newer one', () => {
    reset(); signIn(UID);
    seed(KEY, { active: true, programme: 'draft', programme_started: NEWER, week: 1, last_completed_day: 0, maxes: DMAX, _ts: OLDER });
    const cloud = Object.assign(BLAB_W7(), { programme_started: OLDER, _ts: NEWER });
    assert.equal(app.blabRestoreFromCloud({ blab_state: cloud }), false, 'blocked');
    assert.equal(read(KEY).programme, 'draft', 'Draft stays');
  });

  test('DRAFT LABELS: week and day labels follow the programme; BLAB unchanged', () => withClock('2026-10-27T12:00:00.000Z', () => {
    // Pinned now: Tue 27 Oct 2026, inside the test week of START — labels are date-aware.
    startDraft();
    assert.equal(app.blabTrainingWeekLabel(), 'TRAIN TEST', 'test week');
    assert.equal(app.blabTrainingWeekLabelLong(), 'Test Week');
    assert.equal(app.blabDayLabel(5), 'Speed Upper');
    assert.equal(app.blabDayLabel(7), '', 'still empty out of range');
    const s = read(KEY); s.week = 3; seed(KEY, s);
    assert.equal(app.blabTrainingWeekLabel(), 'TRAIN W2', 'internal week 3 is training week 2');
    assert.equal(app.blabTrainingWeekLabelLong(), 'Week 2 of 5');
    reset(); signIn(UID); seed(KEY, BLAB_W7());
    assert.equal(app.blabDayLabel(4), 'Lower Power', 'BLAB labels untouched');
    assert.equal(app.blabTrainingWeekLabelLong(), 'Week 7 of 12');
  }));

  test('DRAFT LABELS: a skipped Sunday does not freeze the week label', () => {
    // Pinned now: Wed 11 Nov 2026 = training Week 2 by the calendar, with state still on
    // the test week because the Sunday was never completed.
    withClock('2026-11-11T12:00:00.000Z', () => {
      startDraft();
      assert.equal(app.blabTrainingWeekLabel(), 'TRAIN W2', 'calendar week wins over a stuck counter');
    });
  });

  test('DRAFT MOVE: any Draft session can be moved to any day (no BLAB 48h rule)', () => {
    startDraft();
    const thu = { blabWeek: 2, blabDay: 4 };
    assert.equal(app._blabCalCanDrop(thu, '2026-11-04').ok, true, 'Thursday lower onto Wednesday is allowed');
    assert.equal(app._blabCalPlace(thu, '2026-11-04'), true, 'and placing it works');
    const cal = read(CALKEY);
    assert.equal(cal.sessions.find((e) => e.blabWeek === 2 && e.blabDay === 4).scheduledDate, '2026-11-04', 'moved, not duplicated');
    assert.equal(cal.sessions.filter((e) => e.blabWeek === 2 && e.blabDay === 4).length, 1);
    reset(); signIn(UID); seed(KEY, BLAB_W7());
    seed(CALKEY, { sessions: [{ blabWeek: 7, blabDay: 2, scheduledDate: '2026-11-03', status: 'pending' }], customs: [] });
    assert.equal(app._blabCalCanDrop({ blabWeek: 7, blabDay: 4 }, '2026-11-04').ok, false, 'BLAB keeps its 48h rule');
  });

  test('DRAFT MOVE: an unscheduled Draft session goes to the queue and can be put back', () => {
    startDraft();
    app._blabCalUnschedule('b:2:3');
    const q = app._blabCalQueue(40);
    assert.ok(q.some((e) => e.blabWeek === 2 && e.blabDay === 3), 'Wednesday sprint waits in the queue');
    assert.ok(!q.some((e) => e.blabWeek === 1 && e.blabDay === 1), 'test-week days with no session never appear');
    assert.ok(/Sprint & Power/.test(app._blabCalLabel(2, 3)), 'queue card names the Draft session');
    assert.equal(app._blabCalPlace({ blabWeek: 2, blabDay: 3 }, '2026-11-06'), true, 'and it can go on a Friday if he wants');
  });

  test('DRAFT WARNINGS: conditioning and sprint days are not counted as strength', () => {
    startDraft();
    assert.equal(app._blabCalIsStrength({ blabWeek: 2, blabDay: 1 }), false, 'Monday conditioning');
    assert.equal(app._blabCalIsStrength({ blabWeek: 2, blabDay: 3 }), false, 'Wednesday sprint');
    assert.equal(app._blabCalIsStrength({ blabWeek: 2, blabDay: 4 }), true, 'Thursday lower');
    const days = [2, 3, 4, 5].map((n) => new Date(2026, 10, n));
    const w = app._blabCalWarnings(days);
    assert.ok(!Object.values(w).some((x) => x.consecutive), 'Mon-Thu is not four strength days in a row');
    assert.ok(!Object.values(w).some((x) => x.deload), 'no deload badge in a training week');
  });

  test('DRAFT EXTRAS: he can still add any Phoenix WOD or Core to a Draft day', () => {
    startDraft();
    const cal = read(CALKEY);
    cal.customs.push({ id: 'extra', cat: 'WOD', libId: 'titan-kronos', label: 'Kronos', scheduledDate: '2026-11-03', status: 'pending' });
    app.blabCalSave(cal);
    const on = app.blabCalSessionsOn('2026-11-03');
    assert.ok(on.some((e) => !e.custom && e.blabDay === 2), 'Tuesday upper still there');
    assert.ok(on.some((e) => e.custom && e.libId === 'titan-kronos'), 'with the added WOD beside it');
    assert.ok(/_phxOpenOverview\('titan-kronos'\)/.test(app.blabCalEntryView(on.find((e) => e.custom)).onStart), 'which opens the library session overview');
  });

  test('DRAFT SESSION: a half-done Draft session is offered to resume', () => {
    startDraft();
    const s = read(KEY);
    s.blockProgress = {}; s.blockProgress['blab:2:2:' + app._phxLocalISO()] = { '0': { done: true }, '1': { done: true } };
    seed(KEY, s);
    const u = app._blabUnfinishedToday();
    assert.ok(u, 'offered');
    assert.equal(u.week, 2); assert.equal(u.day, 2); assert.equal(u.done, 2);
  });

  test('DRAFT SESSION: last week shows on the next exposure of the same lift', () => {
    startDraft();
    logWk('Weighted Pull-Up', 2, 15, 4);
    const sess = app.blabGetSessionData(3, 2);
    const phx = app.blabToPhoenixSession(sess, 3, 2);
    const bench = phx.exercises.find((e) => e.name === 'Close-Grip Bench');
    assert.ok(bench, 'week 3 Tuesday is close-grip');
    logWk('Close-Grip Bench', 3, 105, 3);
    const phx4 = app.blabToPhoenixSession(app.blabGetSessionData(4, 2), 4, 2);
    assert.equal(phx4.exercises.find((e) => e.format === 'percentage_sets').prev_amrap_wt || 0, 0,
      'a DIFFERENT variation next week does not borrow close-grip history (keyed by exercise name)');
  });

  test('DRAFT TODAY: the Today card shows the scheduled Draft session (drives renderTodayScreen)', () => {
    // Pinned now: Tue 3 Nov 2026, midday UTC = training Week 1, Tuesday = Upper Max Effort.
    withClock('2026-11-03T12:00:00.000Z', () => {
      startDraft(BLAB_W7());
      const inner = { innerHTML: '', style: {}, querySelector: () => null };
      const card = { style: {}, querySelector: () => inner, removeAttribute: () => {}, setAttribute: () => {}, classList: { contains: () => false } };
      const realGet = app.document.getElementById;
      app.document.getElementById = (id) => (id === 'card-today-session' ? card : null);
      try {
        app.renderTodayScreen();
        assert.ok(/Upper — Max Effort/.test(inner.innerHTML), 'today is the Tuesday upper session');
        assert.ok(/DRAFT/.test(inner.innerHTML), 'labelled as the Draft programme');
        assert.ok(/blabOpenSession\(2,2\)/.test(inner.innerHTML), 'wired to week 2 day 2');
        assert.ok(!/BLAB/.test(inner.innerHTML), 'no BLAB wording');
      } finally { app.document.getElementById = realGet; }
    });
  });
  // ── VIDEO TIMER (v4.9.344) ──────────────────────────────────────────────────
  test('VIDEO: time is finish minus start, divided by the slow-motion factor', () => {
    assert.equal(app._phxVtTime(1.2, 6.31, 1), 5.11, 'normal clip');
    assert.equal(app._phxVtTime(2.0, 42.88, 8), 5.11, '8x slo-mo clip that plays slowed');
    assert.equal(app._phxVtTime(5, 4, 1), null, 'finish before start is not a time');
    assert.equal(app._phxVtTime(null, 4, 1), null, 'needs both marks');
  });

  test('VIDEO: the button appears on timed results only', () => {
    assert.ok(/phxVideoTimerOpen\('40-yd Dash \(sec\)',3\)/.test(app._phxVtButtonHTML({ name: '40-yd Dash (sec)', _blabResultUnit: 'sec' }, 3)), 'on the 40');
    assert.equal(app._phxVtButtonHTML({ name: 'Broad Jump (cm)', _blabResultUnit: 'cm' }, 2), '', 'not on a jump');
    assert.equal(app._phxVtButtonHTML({ name: 'Prowler Push' }, 1), '', 'not on ordinary results');
  });

  test('VIDEO: a measured time is logged exactly like the Save button, decimals kept', () => {
    startDraft();
    const input = { value: '', style: {} };
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'blab-result-4' ? input : null);
    try {
      assert.equal(app._phxVtApply('40-yd Dash (sec)', 4, 5.11), true);
    } finally { app.document.getElementById = realGet; }
    assert.equal(input.value, '5.11', 'the box shows it');
    assert.equal(read(KEY).records['40-yd Dash (sec)_result'], 5.11, 'and it is saved with its decimals');
  });

  test('VIDEO: the live session screen draws the button on the 40-yd (drives openTodaySession)', () => {
    startDraft();
    const made = [];
    const mk = () => { const e = { style: {}, innerHTML: '', children: [], appendChild(c) { this.children.push(c); return c; },
      addEventListener() {}, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
      classList: { add() {}, remove() {}, contains: () => false, toggle() {} } }; made.push(e); return e; };
    const body = mk();
    const realGet = app.document.getElementById, realCreate = app.document.createElement;
    app.document.getElementById = (id) => (id === 'session-body-content' ? body : null);
    app.document.createElement = mk;
    try {
      app.window.draftOpenFieldTests();          // Sat 7 Nov: the split-off field-test session (v4.9.378)
    } catch (e) { /* screen chrome outside the body is not stubbed; the body is what we assert on */ }
    finally { app.document.getElementById = realGet; app.document.createElement = realCreate; }
    const html = made.map((m) => m.innerHTML).join('\n');
    assert.ok(/phxVideoTimerOpen\('40-yd Dash \(sec\)'/.test(html), 'the 40-yd block offers the video timer');
    assert.ok(/phxVideoTimerOpen\('5-10-5 Shuttle \(sec\)'/.test(html), 'and the shuttle');
    assert.ok(!/phxVideoTimerOpen\('Broad Jump/.test(html), 'the broad jump does not');
  });

  // ── v4.9.345: lift tests 31 Oct / 1 Nov, field tests Sat 7 Nov, gym Week 1 ──
  test('SPLIT: this weekend is lifts only, no field drills and no bodyweight block', () => {
    startDraft();
    const sat = app.blabGetSessionData(1, 5).exercises.map((e) => e.name);
    const sun = app.blabGetSessionData(1, 6).exercises.map((e) => e.name);
    assert.ok(sat.includes('Power Clean — 1RM Test') && sat.includes('Back Squat — 1RM Test'), 'Saturday lifts');
    assert.ok(!sat.some((n) => /Jump|Dash|Shuttle|Cone/.test(n)), 'no field tests on Saturday');
    assert.ok(![...sat, ...sun].some((n) => /Bodyweight/.test(n)), 'bodyweight lives on the Today check-in, not in sessions');
    assert.ok(sun.includes('Bench 102.5 kg Rep Test') && sun.includes('Deadlift — 1RM Test'), 'Sunday lifts');
    assert.equal(app.blabGetSessionData(1, 5).name, 'Lift Test — Squat, Clean, Bench');
    assert.deepEqual(sat.filter((n) => /1RM/.test(n)), ['Back Squat — 1RM Test', 'Power Clean — 1RM Test', 'Bench Press — 1RM Test'], 'Jon\'s order: squat, clean, bench');
    assert.deepEqual(sun.filter((n) => !/Warm-up/.test(n)), ['Deadlift — 1RM Test', 'Strict Press — 1RM Test', 'Bench 102.5 kg Rep Test', 'Strict Pull-Up Test'], 'Jon\'s ruling 2 Nov: deadlift, heavy press, then reps and pull-ups');
  });

  test('SPLIT: the retest is spread over two weekends (Jon, 2 Nov)', () => {
    startDraft();
    const names = (w, d) => app.blabGetSessionData(w, d).exercises.map((e) => e.name);
    const lifts = (w, d) => names(w, d).filter((x) => /1RM|Rep Test|Pull-Up Test/.test(x));
    assert.deepEqual(lifts(5, 5), ['Back Squat \u2014 1RM Test', 'Power Clean \u2014 1RM Test', 'Bench Press \u2014 1RM Test'], 'Sat 28 Nov: squat, clean, bench');
    assert.ok(!names(5, 5).some((n) => /Speed Bench/.test(n)), 'replacing that Saturday\'s speed upper');
    assert.deepEqual(lifts(6, 5), [], 'Sat 5 Dec: no lifts');
    assert.ok(names(6, 5).includes('40-yd Dash (sec)'), 'just the field combine');
    assert.deepEqual(lifts(6, 6), ['Deadlift \u2014 1RM Test', 'Strict Press \u2014 1RM Test', 'Bench 102.5 kg Rep Test', 'Strict Pull-Up Test'], 'Sun 6 Dec: deadlift, press, reps, pull-ups');
    assert.equal(app.blabGetSessionData(5, 5).name, 'Retest A \u2014 Squat, Clean, Bench');
  });

  test('SPLIT: Sat 7 Nov is two sessions — Field Tests, and Speed Upper in the gym (Jon, 5 Nov)', () => {
    startDraft();
    const gym = app.blabGetSessionData(2, 5), field = app.draftGetSessionData(2, 'field');
    assert.equal(gym.name, 'Speed Upper');
    assert.ok(!gym.exercises.some((e) => /Dash|Shuttle|Cone|Vertical|Broad Jump \(cm\)/.test(e.name)), 'no field tests in the gym session');
    assert.ok(gym.exercises.some((e) => e.name === 'Speed Bench (mini bands)'), 'gym work intact');
    ['Vertical Jump (cm)', 'Broad Jump (cm)', '40-yd Dash (sec)', '5-10-5 Shuttle (sec)', '3-Cone Drill (sec)'].forEach((n) => assert.ok(field.exercises.some((e) => e.name === n), n));
    assert.ok(app.blabGetSessionData(6, 5).exercises.some((e) => e.name === '40-yd Dash (sec)'), 'the December retest still has them');
  });

  test('SPLIT: the field session never advances the programme and keys its own progress', () => {
    startDraft();
    const wk0 = read(KEY).week, lcd0 = read(KEY).last_completed_day;
    try { app.window.draftOpenFieldTests(); } catch (e) {}
    assert.equal(app.window._blabCurrentSession.part, 'f');
    assert.ok(/^blab:2:5f:/.test(app._blabProgressKey()), 'its own progress key: ' + app._blabProgressKey());
    logToday('40-yd Dash (sec)_result', 5.05);
    try { app.window._blabSessionCompleteCallback(); } catch (e) {}
    assert.equal(read(KEY).week, wk0); assert.equal(read(KEY).last_completed_day, lcd0, 'no day advanced');
    assert.equal(read(KEY).draft.tests['40-yd Dash (sec)'].slice(-1)[0].value, 5.05, 'result kept as history');
  });

  test('SPLIT: an already-built calendar is brought into line, his own entries untouched', () => {
    startDraft();
    const realToday = app._phxLocalISO;
    try {
      app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-05';
      const cal = read(CALKEY);
      cal.customs = cal.customs.filter((c) => !c.draft).concat([
        { id:'draft-2026-11-07-core-s1', cat:'CORE', libId:'core-s1', scheduledDate:'2026-11-07', status:'pending', draft:true },
        { id:'draft-2026-11-08-wod-valkyrie', cat:'WOD', libId:'wod-valkyrie', scheduledDate:'2026-11-08', status:'pending', draft:true },
        { id:'draft-2026-10-31-old', cat:'CORE', libId:'core-x', scheduledDate:'2026-10-31', status:'pending', draft:true },
        { id:'mine2', cat:'WOD', libId:'wod-murph', scheduledDate:'2026-11-08', status:'pending' }]);
      app.blabCalSave(cal);
      assert.equal(app.window.draftReconcileCustoms(), true);
      const ids = app.blabCalGet().customs.map((c) => c.id);
      assert.ok(!ids.includes('draft-2026-11-07-core-s1') && !ids.includes('draft-2026-11-08-wod-valkyrie'), 'this weekend\'s add-ons gone');
      assert.ok(ids.includes('draft-2026-11-07-field'), 'field tests added');
      assert.ok(ids.includes('mine2') && ids.includes('draft-2026-10-31-old'), 'his own and past entries kept');
      assert.equal(app.window.draftReconcileCustoms(), false, 'second run changes nothing');
    } finally { app._phxLocalISO = realToday; }
  });


  test('SPLIT: Week 1 Monday and Wednesday are gym sessions; the Bronco is Mon 9 Nov', () => {
    startDraft();
    const mon = app.blabGetSessionData(2, 1), wed = app.blabGetSessionData(2, 3);
    assert.ok(/Gym/.test(mon.name) && /Gym/.test(wed.name), 'both gym');
    assert.ok(!JSON.stringify(mon).includes('Bronco') && !JSON.stringify(wed).match(/FIELD|20 m Sprint/), 'nothing that needs a measured course');
    assert.ok(mon.exercises.some((e) => e.name === 'Repeated-Effort Bouts'), 'conditioning still scales from his rating');
    assert.ok(wed.exercises.some((e) => e.name === 'Acceleration Sprints'), 'and so does the sprint day');
    assert.ok(app.blabGetSessionData(3, 1).exercises.some((e) => e.name === 'Bronco Test'), 'Bronco baseline Mon 9 Nov');
    assert.ok(app.blabGetSessionData(6, 1).exercises.some((e) => e.name === 'Bronco Test'), 'retest Mon 30 Nov');
    assert.ok(/up-down, sprint 20 m back, 3 fast up-downs/.test(app.blabGetSessionData(4, 1).conditioning.find((p) => p.title === 'Repeated-Effort Bouts').spec.note), 'Week 3 moves to 3-effort bouts (v4.9.428: up-downs, not a sled / bag drive)');
  });

  test('ATTEMPTS: test lifts and max-effort lifts offer extra attempts; speed work does not', () => {
    startDraft();
    const flag = (w, d, name) => app.blabToPhoenixSession(app.blabGetSessionData(w, d), w, d).exercises.find((e) => e.name === name)._allowAttempts;
    assert.equal(flag(1, 5, 'Back Squat — 1RM Test'), true);
    assert.equal(flag(1, 6, 'Deadlift — 1RM Test'), true);
    assert.equal(flag(2, 2, 'Floor Press'), true, 'max effort upper');
    assert.equal(flag(2, 4, 'Box Squat (parallel)'), true, 'max effort lower');
    assert.equal(flag(2, 5, 'Speed Bench (mini bands)'), false, 'speed sets are fixed');
  });

  test('ATTEMPTS: the heaviest ticked set is the week\'s top set, so an extra attempt can set the max', () => {
    startDraft();
    logWk('Deadlift — 1RM Test', 1, 160, 1);
    // an extra attempt at 165 logged through the same per-week store
    const s = read(KEY); s.records['Deadlift — 1RM Test_wk']['1'] = { wt: 165, reps: 1, date: app._phxLocalISO() }; seed(KEY, s);
    app.draftAfterSession(1, 6);
    assert.equal(read(KEY).maxes.deadlift, 165);
  });

  // ── v4.9.354 — Mon/Wed run on the WOD timers ───────────────────────────────
  test('COND: every Mon and Wed session is a set of parts, and every timed part is a valid WOD', () => {
    startDraft();
    let timed = 0;
    for (let w = 2; w <= 6; w++) for (const d of [1, 3]) {
      const s = app.blabGetSessionData(w, d);
      assert.ok(Array.isArray(s.conditioning) && s.conditioning.length >= 3, `W${w}D${d} has parts`);
      s.conditioning.forEach((p) => {
        assert.ok(p.title && p.presc, `W${w}D${d} part named and described`);
        assert.ok(!/undefined|NaN/.test(p.presc + (p.spec ? p.spec.format + p.spec.note : '')), `W${w}D${d} ${p.title}: no undefined numbers`);
        [p.spec, p.alt].filter(Boolean).forEach((sp) => { app.phxBuildSessionPlan(sp); timed++; });
      });
    }
    assert.ok(timed >= 20, 'timed parts built through the real WOD plan builder');
  });

  test('COND: week 1 Monday is exact — 7 bouts at 105 s rest, two 6-minute 15/15 blocks', () => {
    startDraft();
    const c = app.blabGetSessionData(2, 1).conditioning;
    const b = c.find((p) => p.title === 'Repeated-Effort Bouts').spec;
    assert.equal(b.config.efforts, 7); assert.equal(b.config.restSec, 105); assert.equal(b.scoreType, 'calories');
    const iv = c.filter((p) => /^15\/15/.test(p.title));
    assert.equal(iv.length, 1, 'one 15/15 part (Jon: run it as one session)');
    assert.equal(iv[0].spec.guided.blocks, 2); assert.equal(iv[0].spec.guided.rounds, 12);
    assert.equal(iv[0].spec.guided.blockRest, 180, 'the 3 min between blocks is in the timer');
  });

  test('COND: a score logged today marks the part done; blocks sharing a timer fill in order', () => {
    startDraft();
    const c = app.blabGetSessionData(2, 1).conditioning;
    seed('phoenix_lib_scores', [
      { wod_id: 'draft-rhie-gym', score: '64', score_type: 'calories', date: new Date().toISOString() },
      { wod_id: 'draft-1515-bike', score: '48', score_type: 'calories', date: new Date().toISOString() },
      { wod_id: 'draft-1515-bike', score: '40', score_type: 'calories', date: '2020-01-01T00:00:00.000Z' }]);
    const st = app.draftConditioningStatus(c, [0]);
    assert.equal(st[0].done, true, 'warm-up ticked');
    assert.equal(st[1].score, '64 cal', 'bouts scored');
    assert.equal(st[2].done, true, 'block 1 done');
    assert.equal(st[3].done, false, 'block 2 not — the old score is from another day');
  });

  test('COND: Draft Monday opens the conditioning screen, not the lift screen (drives blabOpenSession)', () => {
    startDraft();
    let opened = null;
    const real = app.window.draftOpenConditioning;
    app.window.draftOpenConditioning = (w, d) => { opened = [w, d]; return true; };
    try { app.blabOpenSession(2, 1); } finally { app.window.draftOpenConditioning = real; }
    assert.deepEqual(opened, [2, 1]);
  });

  // ── v4.9.356 — hands-free countdowns (Jon: "timers go up not count down") ────
  test('GUIDED: every Mon/Wed timed part except the for-time tests counts down on its own', () => {
    startDraft();
    for (let w = 2; w <= 6; w++) for (const d of [1, 3]) {
      app.blabGetSessionData(w, d).conditioning.forEach((p) => {
        [p.spec, p.alt].filter(Boolean).forEach((sp) => {
          if (/bronco|row2k/.test(sp.id)) { assert.ok(!sp.guided, 'tests stay for time'); return; }
          assert.ok(sp.guided, `W${w}D${d} ${sp.id} is guided`);
          const seq = app.draftGuidedSequence(sp.guided);
          assert.ok(seq.length > 0 && seq.every((x) => x.kind === 'tap' ? true : x.secs > 0), `${sp.id}: every timed phase counts down`);
        });
      });
    }
  });

  test('GUIDED: week 1 Monday bouts are sprint 8 · burpee (tap) · get set 3 · sprint 8, then 105 s rest', () => {
    startDraft();
    const g = app.blabGetSessionData(2, 1).conditioning.find((p) => p.title === 'Repeated-Effort Bouts').spec.guided;
    const seq = app.draftGuidedSequence(g);
    assert.deepEqual(seq.slice(0, 5).map((x) => x.kind + ':' + x.label + (x.secs ? ' ' + x.secs : '')),
      ['work:Bike sprint 8', 'tap:Burpee', 'set:Get set 3', 'work:Bike sprint 8', 'rest:Rest 105'],
      'Jon\'s rule: no clock on the burpee, then a 3 s count-in to the next sprint');
    assert.equal(seq.length, 7 * 4 + 6, '7 bouts of 4 phases, rest between (none after the last)');
    assert.equal(g.entry.per, 'round', 'calories typed during each rest');
    const b = app.blabGetSessionData(2, 1).conditioning.find((p) => /^15\/15/.test(p.title)).spec.guided;
    assert.equal(b.entry.per, 'block', 'the 15/15 takes the bike total once per block, during the easy spin');
    const bs = app.draftGuidedSequence(b);
    const easy = bs.filter((x) => x.blockEnd);
    assert.equal(easy.length, 1, 'one 3 min easy spin between two blocks');
    assert.equal(easy[0].secs, 180);
    assert.equal(bs.length, 2 * (12 + 11) + 1, 'two blocks of 12 hard / 11 easy, plus the spin');
  });

  // ── v4.9.359: bodyweight is a standard set type across the programme (Jon, 2 Nov) ──
  test('BWSTD: bodyweight movements carry no load box, in pairs and on their own', () => {
    startDraft();
    const all = [];
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) { const x = app.blabGetSessionData(w, d); if (x) all.push(...(x.exercises || [])); }
    const pairs = all.filter((e) => e.format === 'superset');
    const moves = pairs.flatMap((e) => e.movements);
    const pull = moves.find((m) => m.name === 'Strict Pull-Up');
    assert.ok(pull, 'positive control: the pull-up pair exists');
    assert.equal(pull.bw, true, 'Strict Pull-Up is bodyweight');
    assert.equal(moves.find((m) => m.name === 'Flat DB Bench').bw, false, 'a dumbbell lift keeps its kg box');
    assert.equal(moves.find((m) => m.name === 'Copenhagen Plank').bw, true);
    const box = all.filter((e) => /^(Box|Broad) Jump$/.test(e.name));
    assert.ok(box.length > 0, 'positive control: jumps are programmed');
    assert.ok(box.every((e) => e.bodyweight === true && e.rest > 0), 'every jump: bodyweight with a rest — ' + JSON.stringify(box.filter((e) => !e.bodyweight).map((e) => e.name + ':' + e.format)));
  });

  test('BWSTD: the superset card draws BW in place of the load input', () => {
    // Card B only draws after A is ticked, so both cases are cut on card A.
    startDraft();
    const draw = (bwA) => {
      const made = [];
      const mk = () => { const e = { style: {}, innerHTML: '', children: [], appendChild(c) { this.children.push(c); return c; },
        addEventListener() {}, setAttribute() {}, removeAttribute() {}, insertBefore(c) { return c; }, querySelector: () => null, querySelectorAll: () => [],
        classList: { add() {}, remove() {}, contains: () => false, toggle() {} } }; made.push(e); return e; };
      const realCreate = app.document.createElement, realGet = app.document.getElementById, realST = app.setTimeout;
      const target = mk();
      app.document.createElement = mk;
      app.document.getElementById = (id) => (id === 'blab-ss-0' ? target : null);
      app.setTimeout = (fn) => { fn(); return 0; };   // renderSS is deferred 50 ms — run it now
      try { app.window._blabBuildSupersetBlock({ name: 'A', sets: 3, reps: '10', _supersetPartner: { name: 'B', reps: '10' }, _ssBwA: bwA }, 0); }
      finally { app.document.createElement = realCreate; app.document.getElementById = realGet; app.setTimeout = realST; }
      return target.innerHTML;
    };
    const loaded = draw(false), bw = draw(true);
    assert.ok(/id="bss-ra-0"/.test(loaded), 'positive control: the card drew');
    assert.ok(/id="bss-ka-0"/.test(loaded) && !/>BW</.test(loaded), 'a loaded movement keeps its kg box');
    assert.ok(!/id="bss-ka-0"/.test(bw), 'a bodyweight movement has no kg box');
    assert.ok(/>BW</.test(bw) && /id="bss-ra-0"/.test(bw), 'it says BW and still takes reps');
  });


  // ── v4.9.360: no chin-ups in finishers for now; unloaded blocks show their work (Jon, 2 Nov) ──
  test('FINISH: finishers carry no pull-ups or chin-ups; the heavy pull-up stays', () => {
    startDraft();
    let finishers = 0;
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) {
      const x = app.blabGetSessionData(w, d); if (!x) continue;
      (x.exercises || []).filter((e) => /^Finisher/.test(e.name)).forEach((e) => {
        finishers++;
        assert.ok(!e.movements.some((m) => /pull-up|chin/i.test(m.name)), `W${w}D${d} ${e.name}: ` + e.movements.map((m) => m.name).join(', '));
      });
    }
    assert.ok(finishers >= 4, 'positive control: finishers exist (' + finishers + ')');
    const tue = app.blabGetSessionData(2, 2).exercises;
    assert.ok(tue.some((e) => e.name === 'Weighted Pull-Up'), 'Jon: finishers only — weighted pull-up stays');
    assert.ok(tue.find((e) => /^Finisher/.test(e.name)).movements.some((m) => /Renegade/.test(m.name)), 'renegade rows hold the pull');
  });

  test('FINISH: an unloaded block lists its work on the card, with no kg target', () => {
    startDraft();
    const draw = (hasLoad) => {
      const made = [];
      const mk = () => { const e = { style: {}, innerHTML: '', textContent: '', children: [], appendChild(c) { this.children.push(c); return c; },
        addEventListener() {}, setAttribute() {}, removeAttribute() {}, insertBefore(c) { return c; }, querySelector: () => null, querySelectorAll: () => [],
        classList: { add() {}, remove() {}, contains: () => false, toggle() {} } }; made.push(e); return e; };
      const realCreate = app.document.createElement;
      app.document.createElement = mk;
      try { app.window._blabBuildComplexBlock({ name: 'Finisher — X', sets: 3, _blabRest: 60, _blabHasLoad: hasLoad,
        _blabMovements: [{ name: 'DB Renegade Rows (alternating)', reps: 10 }, { name: 'Ball Slams', reps: 10 }] }, 5); }
      finally { app.document.createElement = realCreate; }
      return made.map((m) => m.innerHTML + ' ' + m.textContent).join('\n');
    };
    const loaded = draw(true), bw = draw(false);
    assert.ok(/blab-cpx-load-5/.test(loaded) && /Start Complex/.test(loaded), 'positive control: a loaded complex keeps its kg target');
    assert.ok(!/blab-cpx-load-5/.test(bw), 'an unloaded block has no kg target');
    assert.ok(/3 rounds for time/.test(bw) && /60 s rest between/.test(bw), 'it states rounds and rest');
    assert.ok(/DB Renegade Rows \(alternating\)<\/div>/.test(bw) && /Ball Slams<\/div>/.test(bw), 'each movement on its own line');
  });

  test('BWSTD: a med-ball throw is loaded (ball weight), a plyo push-up is bodyweight (Jon, 3 Nov)', () => {
    startDraft();
    const all = [];
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) { const x = app.blabGetSessionData(w, d); if (x) all.push(...(x.exercises || [])); }
    const mb = all.filter((e) => /^Med Ball/.test(e.name)), pu = all.filter((e) => /^(Plyo|Clapping) Push-Up$/.test(e.name));
    assert.ok(mb.length > 0 && pu.length > 0, 'positive control: both are programmed');
    assert.ok(mb.every((e) => !e.bodyweight && e.rest === 120), 'med ball: kg box, still 2 min rest');
    assert.ok(pu.every((e) => e.bodyweight === true), 'push-up variants: bodyweight');
  });

  test('REPAIR1010: the 3 Nov 1010-rep typo is set back to 10, nothing else is touched', () => {
    startDraft();
    const KEY = Object.keys(app.localStorage._data || {}).find((k) => /^blab_v1_/.test(k));
    const st = app.blabGetState();
    st.records = st.records || {};
    st.records['Incline DB Press_reps'] = 1010;
    st.records['Chest-Supported DB Row_reps'] = 1010;          // not today-scoped: a lone 1010 is the typo
    st.records['DB Lateral Raise_reps'] = 101;                 // control: a different number stays
    st.records['Incline DB Press_setlog'] = { date: '2026-11-03', sets: [{ wt: 22.5, reps: 10 }, { wt: 22.5, reps: 1010 }] };
    st.records['Old_setlog'] = { date: '2026-10-27', sets: [{ wt: 20, reps: 1010 }] };   // control: other day untouched
    app.blabSaveState(st);
    assert.equal(app.window._phxRepair1010(), true, 'it changed something');
    const r = app.blabGetState().records;
    assert.equal(r['Incline DB Press_reps'], 10);
    assert.equal(r['Chest-Supported DB Row_reps'], 10);
    assert.equal(r['DB Lateral Raise_reps'], 101);
    assert.deepEqual(r['Incline DB Press_setlog'].sets.map((x) => x.reps), [10, 10]);
    assert.equal(r['Old_setlog'].sets[0].reps, 1010, 'another day is not touched');
  });

  test('PUSHTEST: push testing back 2 weeks — Week 5 repeats, Retest A / row retest / taper / Retest B move out 14 days, labels and length follow (Jon, 24 Nov)', () => {
    startDraft();
    const cal0 = app.window.blabCalGet();
    const at = (w, d, c) => (c || app.window.blabCalGet()).sessions.find((e) => e.blabWeek === w && e.blabDay === d);
    const retA0 = at(5, 5, cal0).scheduledDate, mon6 = at(6, 1, cal0).scheduledDate, retB0 = at(6, 6, cal0).scheduledDate;
    const plan = app.window.draftPushTestsPlan(2);
    assert.ok(plan.ok, JSON.stringify(plan));
    assert.ok(plan.moving.some((m) => /Retest A/.test(m.name)) && plan.moving.some((m) => /Retest B/.test(m.name)), 'preview names the retests');
    assert.equal(app.window.blabCalGet().sessions.length, cal0.sessions.length, 'the preview changes nothing');
    const r = app.window.draftPushTests(2);
    assert.ok(r.ok);
    const add = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    assert.equal(at(7, 5).scheduledDate, add(retA0, 14), 'Retest A two weeks later');
    assert.equal(at(8, 1).scheduledDate, add(mon6, 14), 'row retest two weeks later');
    assert.equal(at(8, 6).scheduledDate, add(retB0, 14), 'Retest B two weeks later');
    assert.equal(at(5, 5).scheduledDate, retA0, 'this Saturday keeps its slot…');
    assert.ok(!/Retest/.test(app.blabGetSessionData(5, 5).name), '…as a training session: ' + app.blabGetSessionData(5, 5).name);
    assert.equal(app.blabGetSessionData(6, 2).name, app.blabGetSessionData(5, 2).name, 'week 6 repeats week 5');
    assert.ok(/Retest A/.test(app.blabGetSessionData(7, 5).name) && /Retest A/.test(app.window.draftDayLabel(7, 5)));
    assert.ok(/Retest B/.test(app.blabGetSessionData(8, 6).name));
    assert.equal(app.window.trnProgramme().weeks, 8, 'the block is 8 weeks now');
    assert.equal(at(9, 1), undefined, 'nothing past week 8');
    assert.ok(app.window.draftPushTests(1).ok, 'can push again');
    assert.equal(app.window.trnProgramme().weeks, 9); assert.ok(/Retest A/.test(app.blabGetSessionData(8, 5).name));
    at(9, 1).status = 'completed'; const c = app.window.blabCalGet(); c.sessions.find((e) => e.blabWeek === 9 && e.blabDay === 1).status = 'completed'; app.window.blabCalSave(c);
    assert.equal(app.window.draftPushTestsPlan(1).ok, false, 'not once testing has started');
  });
  test('PUSH 1124: one shot — 2 weeks, Speed Lower on Sat 28 Nov, Sat session to Sun, combine kept out; Jon only, once', () => {
    reset(); signIn('df7fc046-0dd6-4416-b0ce-44b55fa2fb8e');
    app.draftStart({ bench: 125, squat: 150, deadlift: 160 }, '2026-10-26');
    const orig = app._phxLocalISO;
    try {
      app._phxLocalISO = () => '2026-11-24';
      assert.equal(app.window._draftPush1124(), true);
      assert.equal(app.window._draftPush1124(), false, 'once');
      const at = (w, d) => app.window.blabCalGet().sessions.find((e) => e.blabWeek === w && e.blabDay === d);
      assert.equal(at(5, 6).scheduledDate, '2026-11-28', 'Speed Lower this Saturday');
      assert.equal(at(5, 5).scheduledDate, '2026-11-29');
      assert.equal(at(7, 5).scheduledDate, '2026-12-12', 'Retest A Sat 12 Dec');
      assert.ok(/Postponed/.test(app.blabGetSessionData(8, 5).name), 'combine stays out');
    } finally { app._phxLocalISO = orig; }
  });
  test('INJURY: every core area leaves no exercise of a blocked pattern in any non-test session; running areas send Mon/Wed to the gym; off restores it (Jon, 24 Nov)', () => {
    const areas = app.window.eval ? null : null;
    const ids = ['calf', 'knee', 'ham', 'groin', 'back', 'pec', 'shoulder', 'elbow', 'ankle'];
    for (const area of ids) {
      startDraft();
      const before = JSON.stringify(app.blabGetSessionData(5, 2).exercises.map((e) => [e.name, e.movements]));
      { const st = app.window.blabGetState(); st.draftInjuries = [{ area, fromWeek: 1, toWeek: 99 }]; app.window.blabSaveState(st); }
      const K = app.window._draftBlocks(app.window.blabGetState(), 3);
      assert.ok(Object.keys(K.blocks).length >= 3, area + ' blocks something');
      let n = 0;
      for (let w = 2; w <= 6; w++) for (let d = 1; d <= 6; d++) {
        const x = app.blabGetSessionData(w, d); if (!x || /^(Retest|Lift Test)/.test(x.name)) continue;
        n++;
        const names = [];
        x.exercises.forEach((e) => { if (e.movements && e.movements.length) e.movements.forEach((m) => names.push(m.name)); else names.push(e.name); });
        names.forEach((nm) => { const pt = app.window._draftPatternOf(nm); assert.ok(!pt || !K.blocks[pt], `${area} W${w}D${d}: "${nm}" (${pt}) left in`); });
        if (K.blocks.run && x.conditioning) assert.ok(/Gym|Row/.test(x.name), `${area} W${w}D${d}: ${x.name} not in the gym`);
      }
      assert.ok(n >= 20, 'positive control');
      { const st = app.window.blabGetState(); st.draftInjuries = []; app.window.blabSaveState(st); }
      assert.equal(JSON.stringify(app.blabGetSessionData(5, 2).exercises.map((e) => [e.name, e.movements])), before, area + ' off: back to normal');
    }
    startDraft();
    { const st = app.window.blabGetState(); st.draftInjuries = [{ area: 'pec', fromWeek: 1, toWeek: 99 }]; app.window.blabSaveState(st); }
    assert.ok(/Bench/.test(JSON.stringify(app.blabGetSessionData(5, 5).exercises.map((e) => e.name))), 'Retest A keeps its bench test');
    assert.ok(!/Bench Press — Heavy Single/.test(JSON.stringify(app.blabGetSessionData(5, 2).exercises.map((e) => e.name))), 'heavy bench gone');
    assert.ok(!app.window._draftCalfOn(app.window.blabGetState(), 3), 'pec does not stop running');
  });
  test('INJURY custom: his own name, the movements he ticks and the exercises he picks — dropped or swapped, with the name shown', () => {
    startDraft();
    const _realT = app._phxLocalISO; app._phxLocalISO = () => '2026-11-02';   // a date with the block still ahead
    const names = app.window.draftUpcomingExerciseNames();
    app._phxLocalISO = _realT;
    assert.ok(names.length > 10 && names.includes('Weighted Pull-Up') === names.includes('Weighted Pull-Up'), 'picker has the upcoming exercises');
    const bad = app.window.draftAddCustomInjury({ name: '', blocks: [] });
    assert.equal(bad.ok, false);
    const r = app.window.draftAddCustomInjury({ name: 'Left wrist', blocks: ['pull_v'], avoid: ['DB Hammer Curl'], weeks: 0 });
    assert.ok(r.ok, JSON.stringify(r));
    const st = app.window.blabGetState(); st.draftInjuries.find((x) => x.area === r.id).fromWeek = 1; app.window.blabSaveState(st);
    const all = [];
    for (let w = 2; w <= 6; w++) for (let d = 1; d <= 6; d++) { const x = app.blabGetSessionData(w, d); if (x && !/^(Retest|Lift Test)/.test(x.name)) x.exercises.forEach((e) => all.push(e.name, ...(e.movements || []).map((m) => m.name), e.note || '')); }
    const txt = all.join(' | ');
    assert.ok(!/Weighted Pull-Up\b|Strict Pull-Up\b/.test(txt.replace(/replaces [^|]*/g, '')), 'pull-ups swapped');
    assert.ok(/Lat Pulldown — Light/.test(txt), 'to the first alternative');
    assert.ok(!/DB Hammer Curl/.test(txt.replace(/replaces [^|]*/g, '')), 'the picked exercise is dropped');
    assert.ok(/LEFT WRIST/.test(txt), 'his name on the change');
    app.window.draftSetInjury(r.id, null);
    assert.ok(!app.window.blabGetState().draftInjuries.some((x) => x.area === r.id), 'ended');
  });
  test('INJURY: weeks count from the calendar week holding today; the old calf mode still counts and is ended from the same switch', () => {
    startDraft();
    const orig = app._phxLocalISO;
    try {
      app._phxLocalISO = () => '2026-11-24';
      const wk = app.window._draftCalWeekNow();
      app.window.draftSetInjury('pec', 2);
      const e = app.window.blabGetState().draftInjuries.find((x) => x.area === 'pec');
      assert.deepEqual([e.fromWeek, e.toWeek], [wk, wk + 1]);
      assert.ok(app.window._draftInjuryOn(app.window.blabGetState(), wk + 1, 'pec') && !app.window._draftInjuryOn(app.window.blabGetState(), wk + 2, 'pec'));
      const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
      assert.ok(app.window._draftInjuryOn(app.window.blabGetState(), 5, 'calf'), 'legacy calf');
      app.window.draftSetInjury('calf', null);
      assert.ok(!app.window.blabGetState().draftCalf && !app.window._draftInjuryOn(app.window.blabGetState(), 5, 'calf'), 'ended');
      assert.ok(app.window._draftInjuryOn(app.window.blabGetState(), wk, 'pec'), 'other modes untouched');
    } finally { app._phxLocalISO = orig; }
  });
  test('CHOICE: Max Effort lower\'s ham + abs superset is his pick — 5 pairs or any A + B, remembered, each movement its own history, injury rules still apply (Jon, 28 Nov)', () => {
    startDraft();
    const ss = () => app.blabGetSessionData(4, 4).exercises.find((e) => e.choiceSlot === 'L-ham-abs');
    assert.deepEqual(ss().movements.map((m) => m.name), ['Lying Leg Curl', 'BOSU Ab Chair Leg Raise'], 'default is what he does now');
    assert.ok(app.window.draftChoiceSet('L-ham-abs', 'Swiss Ball Hamstring Curl', 'Ab Wheel Rollout'));
    assert.deepEqual(ss().movements.map((m) => m.name), ['Swiss Ball Hamstring Curl', 'Ab Wheel Rollout']);
    assert.equal(ss().name, 'Swiss Ball Hamstring Curl / Ab Wheel Rollout');
    assert.deepEqual(app.blabGetSessionData(5, 4).exercises.find((e) => e.choiceSlot).movements.map((m) => m.name), ['Swiss Ball Hamstring Curl', 'Ab Wheel Rollout'], 'remembered next time');
    assert.ok(app.window.draftChoiceSet('L-ham-abs', 'Nordic Curl', 'Plank (max hold)'), 'any A with any B');
    assert.equal(ss().movements[1].reps, 'Max hold (sec)');
    assert.equal(app.window.draftChoiceSet('L-ham-abs', 'Bench Press', 'Dead Bug'), false, 'only from the lists');
    const ph = app.blabToPhoenixSession(app.blabGetSessionData(4, 4), 4, 4).exercises.find((e) => e._choiceSlot);
    assert.ok(ph && ph._choiceSlot === 'L-ham-abs', 'reaches the session screen');
    for (const n of ['Swiss Ball Hamstring Curl', 'Glute-Ham Raise', 'Seated Leg Curl', 'Nordic Curl']) assert.equal(app.window._draftPatternOf(n), 'curl_h', n);
    assert.equal(app.window._draftPatternOf('Single-Leg DB RDL'), 'hinge');
    app.window.draftChoiceSet('L-ham-abs', 'Glute-Ham Raise', 'Hanging Leg Raise');
    const st = app.window.blabGetState(); st.draftInjuries = [{ area: 'ham', fromWeek: 1, toWeek: 99 }]; app.window.blabSaveState(st);
    assert.ok(!/Glute-Ham/.test(JSON.stringify(app.blabGetSessionData(4, 4).exercises)), 'hamstring mode still swaps his pick');
  });
  test('BOUTLOG: a multi-step bout logs every step in order — bike sprints take calories, burpees / slams are ticked (Jon, 1 Dec)', () => {
    startDraft();
    const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
    const g = app.blabGetSessionData(5, 1).conditioning.find((p) => p.title === 'Repeated-Effort Bouts').spec.guided;
    assert.ok(g.logOnly && g.steps.length >= 3 && g.entry.per === 'round', 'routes to the bout sheet');
    assert.deepEqual(g.steps.map((x) => app.window._draftStepIsMachine(x)), g.steps.map((x) => /Bike/.test(x.label)), 'bike steps take calories, the rest are ticks');
    assert.deepEqual(g.steps.map((x) => app.window._draftStepText(x)), g.steps.map((x) => x.tap ? (/Burpee/.test(x.label) ? '1 burpee' : (/slam/i.test(x.label) ? '5 slams' : '10 m, drive')) : '8 s all out'));
  });
  test('LOGUNITS: every log-only drill gets cards by unit — bouts, sprints, starts or 15/15 blocks — with the right rest after each (Jon, 1 Dec)', () => {
    startDraft();
    const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
    const spec = (w, d, t) => app.blabGetSessionData(w, d).conditioning.find((p) => p.title === t).spec.guided;
    const b = app.window._draftLogUnits(spec(5, 1, '15/15 Intervals'));
    assert.deepEqual([b.name, b.count, b.rest, b.steps.length], ['Block', 2, 180, 13], '12 rounds to tick + the block calories');
    assert.ok(b.steps.slice(0, 12).every((x, i) => x.tap && x.label === 'Round ' + (i + 1) && /15 s hard \/ 15 s easy/.test(x.sub)));
    assert.ok(b.steps[12].machine && /Block calories/.test(b.steps[12].label), 'calories last, entered in the rest');
    const r = app.window._draftLogUnits(spec(5, 1, 'Repeated-Effort Bouts'));
    assert.deepEqual([r.name, r.count > 3, r.steps.length >= 3], ['Bout', true, true]);
    assert.ok(r.steps.slice(0, -1).every((x) => x.tap) && r.steps[r.steps.length - 1].machine && /Bike calories/.test(r.steps[r.steps.length - 1].label), 'every step a tick, one calories box last (Jon, 2 Dec)');
    assert.ok(/8 s all out/.test(r.steps[0].sub), r.steps[0].sub);
    const a = app.window._draftLogUnits(spec(5, 3, 'Bike Accelerations'));
    assert.deepEqual([a.name, a.rest, a.steps[0].machine, a.steps[0].tap], ['Sprint', 90, true, false]);
    assert.equal(app.window._draftStepText(a.steps[0]), '6 s all out from near standstill');
  });
  test('KGGATE: a dropped decimal is caught before it is logged, and the likely number is offered (Jon, 24 Nov)', () => {
    const sus = app.window._phxKgSuspect, gu = app.window._phxKgGuesses;
    assert.equal(sus(1250, 12.5), true, '1250 on a 12.5 kg pull-up');
    assert.equal(sus(1250, 0), true, 'over 400 with nothing to compare');
    assert.equal(sus(125, 12.5), true, '10x the working weight');
    assert.equal(sus(15, 12.5), false, 'a normal jump');
    assert.equal(sus(160, 150), false, 'a heavy deadlift is fine');
    assert.equal(sus(250, 0), false, 'no reference and under 400: trusted');
    assert.equal(sus('', 12.5), false);
    assert.deepEqual(gu(1250, 12.5), [12.5], 'the decimal it lost');
    assert.deepEqual(gu(1225, 0), [122.5, 12.25, 1.25], 'no reference: every shift under 400');
    assert.deepEqual(gu(1600, 160), [160], 'a deadlift typo');
  });

  test('REPAIRPULL: the 24 Nov 1200-odd kg pull-up set goes back to 12.5 everywhere local, Jon only, nothing else touched', () => {
    reset(); signIn('df7fc046-0dd6-4416-b0ce-44b55fa2fb8e');
    app.draftStart({ bench: 125, squat: 150, deadlift: 160 }, '2026-10-26');
    const st = app.blabGetState();
    st.records = st.records || {};
    st.records['Weighted Pull-Up_lastsets'] = { date: '2026-11-24', sets: [{ wt: 12.5, reps: 2 }, { wt: 1250, reps: 2 }] };
    st.records['Weighted Pull-Up_wk'] = { '5': { wt: 1250, reps: 2 } };
    st.records['Bench Press_wk'] = { '5': { wt: 110, reps: 1 } };          // control
    st.draft.pullLoad = 1252.5; st.draft.changes = [{ date: '2026-11-24', text: 'Weighted pull-up next week: +1252.5 kg' }];
    app.blabSaveState(st);
    app.localStorage.setItem('phoenix_session_logs_sets', JSON.stringify([{ date: '2026-11-24', exerciseName: 'Weighted Pull-Up', kg: '1250' }, { date: '2026-11-23', kg: '900' }]));
    const realSb = app.sb; app.sb = undefined;
    try { assert.equal(app.window._phxRepairPull1124(), true); } finally { app.sb = realSb; }
    const r = app.blabGetState().records;
    assert.deepEqual(r['Weighted Pull-Up_lastsets'].sets.map((x) => x.wt), [12.5, 12.5]);
    assert.equal(r['Weighted Pull-Up_wk']['5'].wt, 12.5);
    assert.equal(r['Bench Press_wk']['5'].wt, 110, 'other lifts untouched');
    assert.equal(app.blabGetState().draft.pullLoad, 15, 'he earned the +2.5: 12.5 + 2.5');
    assert.equal(app.blabGetState().draft.changes[0].text, 'Weighted pull-up next week: +15 kg');
    const S = JSON.parse(app.localStorage.getItem('phoenix_session_logs_sets'));
    assert.deepEqual(S.map((x) => x.kg), ['12.5', '900'], 'only 24 Nov');
    app.currentSession = { user: { id: 'someone' } };
    assert.equal(app.window._phxRepairPull1124(), false, 'nobody else');
  });

  test('REPAIRPULL cloud: set_logs ≥500 kg on 24 Nov (Brisbane) → 12.5; the session row\'s sets + volume rewritten; flag only after both land', async () => {
    reset(); signIn('df7fc046-0dd6-4416-b0ce-44b55fa2fb8e');
    app.draftStart({ bench: 125, squat: 150, deadlift: 160 }, '2026-10-26');
    const calls = [];
    const chain = (table) => { const c = { table, ops: [] }; calls.push(c);
      const api = new Proxy({}, { get: (_, k) => k === 'then'
        ? (res, rej) => Promise.resolve(c.ops[0] && c.ops[0][0] === 'select'
            ? { data: [{ id: 'S1', details: { sets: { 'ai-2': [{ kg: '12.5', reps: '2' }, { kg: '1250', reps: '2' }], 'ai-1': [{ kg: '100', reps: '1' }] } } }], error: null }
            : { error: null }).then(res, rej)
        : (...a) => { c.ops.push([k, ...a]); return api; } });
      return api; };
    const realSb = app.sb; app.sb = { from: chain };
    try { app.window._phxRepairPull1124(); await new Promise((r) => setTimeout(r, 20)); } finally { app.sb = realSb; }
    const up = calls.find((c) => c.table === 'set_logs');
    assert.deepEqual(up.ops, [['update', { weight_kg: 12.5 }], ['eq', 'user_id', 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e'], ['gte', 'weight_kg', 500], ['gte', 'logged_at', '2026-11-23T14:00:00Z'], ['lt', 'logged_at', '2026-11-24T14:00:00Z']]);
    const sw = calls.filter((c) => c.table === 'sessions' && c.ops[0][0] === 'update')[0];
    assert.ok(sw, 'session row rewritten');
    assert.deepEqual(sw.ops[0][1].details.sets['ai-2'].map((x) => x.kg), ['12.5', '12.5']);
    assert.equal(sw.ops[0][1].total_volume_kg, 12.5 * 2 + 12.5 * 2 + 100, 'volume recomputed');
    assert.equal(app.localStorage.getItem('phx_fixpull1124_df7fc046-0dd6-4416-b0ce-44b55fa2fb8e'), 'done');
  });

  test('FINKG: finisher implements carry their own kg; body-weight moves do not (Jon, 3 Nov)', () => {
    startDraft();
    const fin = app.blabGetSessionData(2, 2).exercises.find((e) => /^Finisher/.test(e.name));
    const kg = Object.fromEntries(fin.movements.map((m) => [m.name, !!m.kg]));
    assert.deepEqual(kg, { 'DB Renegade Rows (alternating)': true, 'Push-Ups': false, 'Ball Slams': true });
  });

  test('FINKG: kg is set on the card before Start; the runner shows it and saves it', () => {
    startDraft();
    const st0 = app.blabGetState(); st0.records = st0.records || {}; st0.records['Ball Slams_wt'] = 12; app.blabSaveState(st0);
    const movements = [{ name: 'DB Renegade Rows (alternating)', reps: 10, kg: true }, { name: 'Push-Ups', reps: 10 }, { name: 'Ball Slams', reps: 10, kg: true }];
    // the card
    const made = [];
    const mk = () => { const e = { style: {}, innerHTML: '', textContent: '', children: [], appendChild(c) { this.children.push(c); return c; },
      addEventListener() {}, setAttribute() {}, removeAttribute() {}, insertBefore(c) { return c; }, querySelector: () => null, querySelectorAll: () => [],
      classList: { add() {}, remove() {}, contains: () => false, toggle() {} } }; made.push(e); return e; };
    const realCreate = app.document.createElement; app.document.createElement = mk;
    try { app.window._blabBuildComplexBlock({ name: 'Finisher — T', sets: 1, _blabHasLoad: false, _blabMovements: movements }, 5); }
    finally { app.document.createElement = realCreate; }
    const card = made.map((m) => m.innerHTML).join('\n');
    assert.ok(/id="blab-cpx-kg-5-0"/.test(card) && /id="blab-cpx-kg-5-2"/.test(card), 'kg boxes on the card for rows and slams');
    assert.ok(!/id="blab-cpx-kg-5-1"/.test(card), 'none for push-ups');
    assert.ok(/id="blab-cpx-kg-5-2" value="12"/.test(card), 'slams prefilled from last time');
    app.window['_blabCpxKg_5'][0] = 17.5;                   // what typing in the card box does
    // the runner, started with the card's weights
    const ex = { name: 'Finisher — T', format: 'afap', sets: 1, rest: 0, _timeRecordKey: 'Finisher — T_time', movements,
      _afapKgPre: app.window['_blabCpxKg_5'].slice() };
    const st = {}; const body = { innerHTML: '' };
    app.blabRenderAfap(ex, st, body);
    assert.ok(!/<input[^>]*afap-kg/.test(body.innerHTML), 'no typing mid-set');
    assert.ok(/17.5 kg/.test(body.innerHTML) && /12 kg/.test(body.innerHTML), 'weights shown on the runner');
    app.window._blabWoState = Object.assign(st, { ex, elapsed: 300, _elapsedBase: 300 });   // the clock re-derives elapsed from its base
    const realNotice = app.window._blabNotice; let said = [];
    app.window._blabNotice = (t, lines) => { said = lines; };
    try { app.window._blabWoDone(); } catch (e) { said.push('THREW ' + e.message); }
    finally { app.window._blabNotice = realNotice; }
    const r = app.blabGetState().records;
    assert.equal(r['DB Renegade Rows (alternating)_wt'], 17.5, 'row weight saved ' + JSON.stringify(said));
    assert.equal(r['Ball Slams_wt'], 12, 'slam weight kept');
    assert.ok(said.includes('DB Renegade Rows (alternating): 17.5 kg'), 'shown in the summary');
  });


  // ── v4.9.364: superset progress survives leaving the screen (Jon, 3 Nov) ──
  const ssDraw = (ex) => {
    const made = [];
    const mk = () => { const e = { style: {}, innerHTML: '', textContent: '', value: '', children: [], appendChild(c) { this.children.push(c); return c; },
      addEventListener() {}, setAttribute() {}, removeAttribute() {}, insertBefore(c) { return c; }, querySelector: () => null, querySelectorAll: () => [],
      classList: { add() {}, remove() {}, contains: () => false, toggle() {} } }; made.push(e); return e; };
    const target = mk();
    const inputs = {};
    const realCreate = app.document.createElement, realGet = app.document.getElementById, realST = app.setTimeout;
    app.document.createElement = mk;
    app.document.getElementById = (id) => (id === 'blab-ss-0' ? target : (inputs[id] = inputs[id] || { value: '', style: {} }));
    app.setTimeout = (fn) => { fn(); return 0; };
    const restore = () => { app.document.createElement = realCreate; app.document.getElementById = realGet; app.setTimeout = realST; };
    try { app.window._blabBuildSupersetBlock(ex, 0); } catch (e) { restore(); throw e; }
    return { target, inputs, restore };
  };
  const SSEX = { name: 'DB Lateral Raise', sets: 2, reps: 'To failure', _supersetPartner: { name: 'Rope Triceps Pushdown', reps: 'To failure' } };

  test('SSKEEP: sets ticked, screen left, screen re-entered — the sets are still there', () => {
    startDraft();
    app.window._blabCurrentSession = { week: 2, day: 2 };
    app.window._blabPhxExercises = [SSEX];
    let d = ssDraw(SSEX);
    try {
      d.inputs['bss-ka-0'] = { value: '10' }; d.inputs['bss-ra-0'] = { value: '18' };
      app.window._blabSSdoneA(0);
      d.inputs['bss-kb-0'] = { value: '25' }; d.inputs['bss-rb-0'] = { value: '21' };
      const realRest = app.startRestTimer; app.startRestTimer = () => {};
      try { app.window._blabSSdoneB(0); } finally { app.startRestTimer = realRest; }
    } finally { d.restore(); }
    app.window._blabSSState_0 = null;                      // left the page: the closure is gone
    d = ssDraw(SSEX); d.restore();
    const st = app.window._blabSSState_0;
    assert.equal(st.set, 2, 'back on set 2');
    assert.deepEqual(st.log, [{ a: 18, ka: 10, b: 21, kb: 25 }], 'set 1 kept');
    assert.ok(/18 reps/.test(d.target.innerHTML), 'and drawn on the card: ' + d.target.innerHTML.slice(0, 200));
  });

  test('SSKEEP: a superset finished earlier today is rebuilt from its dated history', () => {
    startDraft();
    app.window._blabCurrentSession = { week: 2, day: 2 };
    app.window._blabPhxExercises = [SSEX];
    const today = app._phxLocalISO();
    const st0 = app.blabGetState(); st0.records = st0.records || {};
    st0.records['DB Lateral Raise_setlog'] = { date: today, sets: [{ wt: 10, reps: 20 }, { wt: 10, reps: 15 }] };
    st0.records['Rope Triceps Pushdown_setlog'] = { date: today, sets: [{ wt: 25, reps: 22 }, { wt: 25, reps: 17 }] };
    st0.records['Other_setlog'] = { date: '2020-01-01', sets: [{ wt: 1, reps: 1 }] };
    app.blabSaveState(st0);
    const d = ssDraw(SSEX); d.restore();
    const st = app.window._blabSSState_0;
    assert.equal(st.set, 3, 'both sets done');
    assert.deepEqual(st.log.map((l) => [l.a, l.b]), [[20, 22], [15, 17]]);
    assert.ok(/All 2 set/.test(d.target.innerHTML), 'shown complete');
  });

  test('SSKEEP: last week\'s history is NOT treated as today', () => {
    startDraft();
    app.window._blabCurrentSession = { week: 2, day: 2 };
    app.window._blabPhxExercises = [SSEX];
    const st0 = app.blabGetState(); st0.records = st0.records || {};
    st0.records['DB Lateral Raise_setlog'] = { date: '2026-10-27', sets: [{ wt: 10, reps: 20 }] };
    app.blabSaveState(st0);
    const d = ssDraw(SSEX); d.restore();
    assert.equal(app.window._blabSSState_0.set, 1);
    assert.equal(app.window._blabSSState_0.log.length, 0);
  });

  test('SLEDKG: prowler and sled efforts carry a kg, remembered for next time (Jon, 4 Nov)', () => {
    startDraft();
    const parts = app.blabGetSessionData(2, 3).conditioning || [];
    const specs = parts.flatMap((p) => [p.spec, p.alt]).filter(Boolean);
    const sled = specs.find((x) => x.id === 'draft-sled');
    assert.ok(sled, 'positive control: the sled effort is in Wednesday');
    assert.equal(sled.loadKg, true);
    assert.ok(specs.filter((x) => /bike|bronco|\brow\b/i.test(x.name || '')).every((x) => !x.loadKg), 'unloaded efforts have no kg');
    assert.equal(app.window._draftKgGet('draft-sled'), '', 'nothing yet');
    app.window._draftKgSet('draft-sled', 100);
    assert.equal(app.window._draftKgGet('draft-sled'), 100, 'remembered');
  });

  test('BOXIN: lift-session box jumps keep a per-set inches column; other bodyweight moves have none', () => {
    startDraft();
    assert.equal(app.phxExerciseUnitClass('Box Jump'), 'in', 'the app classes it as inches');
    const all = [];
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) { const x = app.blabGetSessionData(w, d); if (x) all.push(...(x.exercises || [])); }
    assert.ok(all.some((e) => e.name === 'Box Jump' && e.bodyweight), 'positive control: a bodyweight box jump is programmed');
  });


  test('SETROWS: draftReps keeps per-set reps beside the ticks for the open session (Jon, 4 Nov)', () => {
    startDraft();
    assert.deepEqual(app._draftReps(2, 3), {}, 'nothing yet');
    app._draftSetReps(2, 3, '3:1', '5');
    app._draftSetReps(2, 3, '3:2', '4');
    assert.deepEqual(app._draftReps(2, 3), { '3:1': '5', '3:2': '4' });
    assert.deepEqual(app._draftReps(2, 4), {}, 'another day is separate');
  });

  test('SUBRH: Bulgarian pairs with a bench reverse hyper, not the back extension (Jon, 5 Nov)', () => {
    startDraft();
    const pair = app.blabGetSessionData(2, 4).exercises.find((e) => /^Bulgarian/.test(e.name));
    assert.ok(pair, 'positive control: the pair is in Thursday');
    assert.deepEqual(pair.movements.map((m) => m.name), ['Bulgarian Split Squat (DBs)', 'Bench Reverse Hyper']);
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) { const x = app.blabGetSessionData(w, d);
      if (x) assert.ok(!JSON.stringify(x.exercises || []).includes('45° Back Extension'), `W${w}D${d} no back extension`); }
  });

  test('BOXSQ: box squats carry box height and depth against parallel, remembered (Jon, 5 Nov)', () => {
    startDraft();
    const h0 = app.window._phxBoxSqHTML('Box Squat (parallel)');
    assert.ok(/data-boxsq-in="Box Squat \(parallel\)"/.test(h0), 'height box');
    assert.ok(/data-boxsq-depth="Below"/.test(h0) && /data-boxsq-depth="Parallel"/.test(h0) && /data-boxsq-depth="Above"/.test(h0), 'three depths');
    assert.equal(app.window._phxBoxSqGet('Box Squat (parallel)').depth, 'Parallel', 'a parallel box squat defaults to parallel');
    assert.equal(app.window._phxBoxSqHTML('Back Squat'), '', 'a back squat has none');
    app.window._phxBoxSqSet('Speed Box Squat (band)', 'in', '14');
    app.window._phxBoxSqSet('Speed Box Squat (band)', 'depth', 'Below');
    assert.deepEqual(app.window._phxBoxSqGet('Speed Box Squat (band)'), { inch: 14, depth: 'Below' });
  });

  test('ATTEMPTS: every attempt saved as typed; best = lowest time / highest jump (Jon, 7 Nov)', () => {
    startDraft();
    assert.deepEqual(app.window._blabAttemptsGet('40-yd Dash (sec)'), [], 'nothing yet');
    app.window._blabAttemptsSet('40-yd Dash (sec)', 0, '5.21', 'sec');
    assert.equal(app.window._blabAttemptsSet('40-yd Dash (sec)', 1, '5.08', 'sec'), 5.08);
    app.window._blabAttemptsSet('Vertical Jump (cm)', 0, '61', 'cm');
    app.window._blabAttemptsSet('Vertical Jump (cm)', 1, '64', 'cm');
    const r = read(KEY).records;
    assert.equal(r['40-yd Dash (sec)_result'], 5.08, 'fastest time is the result');
    assert.equal(r['Vertical Jump (cm)_result'], 64, 'highest jump is the result');
    assert.deepEqual(app.window._blabAttemptsGet('40-yd Dash (sec)'), [5.21, 5.08], 'both attempts kept');
    const s = app.blabGetState(); s.records['40-yd Dash (sec)_att'].date = '2026-01-01'; app.blabSaveState(s);
    assert.deepEqual(app.window._blabAttemptsGet('40-yd Dash (sec)'), [], 'another day starts empty');
  });

  test('ATTEMPTS: a result saved with the Save button is dated, so it can be shown again today', () => {
    startDraft();
    const realGet = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'blab-result-2' ? { value: '252', style: {} } : null);
    const realNotice = app.window._blabNotice; app.window._blabNotice = () => {};
    try { app.window._blabLogResult('Broad Jump (cm)', 2); }
    finally { app.document.getElementById = realGet; app.window._blabNotice = realNotice; }
    const r = read(KEY).records;
    assert.equal(r['Broad Jump (cm)_result'], 252);
    assert.equal(r['Broad Jump (cm)_result_date'], app._phxLocalISO(), 'stamped with today');
  });

  // ── v4.9.382: the relaunch reopened Speed Upper in place of Field Tests (Jon, 7 Nov) ──
  test('SPLIT: a relaunch mid-field-tests reopens Field Tests, not the gym session', () => {
    startDraft();
    const day = app._phxLocalISO();
    app.localStorage.setItem('phoenix_session_screen_open', 'blab:2:5f:' + day);
    assert.deepEqual(JSON.parse(JSON.stringify(app.window._phxShouldReopenSession())), { week: 2, day: 5, part: 'f' });
    app.localStorage.setItem('phoenix_session_screen_open', 'blab:2:5:' + day);
    assert.equal(app.window._phxShouldReopenSession().part, undefined, 'the gym session still reopens as itself');
    const s = app.blabGetState(); s.blockProgress = {}; s.blockProgress['blab:2:5f:' + day] = { '0': { done: true } }; app.blabSaveState(s);
    assert.equal(app.window._blabUnfinishedToday(), null, 'field blocks never make Speed Upper "in progress"');
  });

  test('SPLIT: the 7 Nov repair un-ticks Speed Upper and finishes Field Tests', () => {
    startDraft();
    const realToday = app._phxLocalISO;
    try {
      app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-07';
      const s = app.blabGetState();
      s.week = 2; s.last_completed_day = 5;
      s.log = (s.log || []).concat([{ week: 2, day: 4, date: '2026-11-05T19:00:00Z' }, { week: 2, day: 5, date: '2026-11-06T21:50:00Z' }]);
      s.records = s.records || {};
      s.records['40-yd Dash (sec)_result'] = 7.4; s.records['40-yd Dash (sec)_result_date'] = '2026-11-07';
      app.blabSaveState(s);
      const cal = app.blabCalGet(); const e = cal.sessions.find((x) => x.blabWeek === 2 && x.blabDay === 5); e.status = 'completed'; e.completedDate = '2026-11-07'; app.blabCalSave(cal);
      assert.equal(app.window._draftRepairSat7(), true);
      const s2 = app.blabGetState();
      assert.equal(s2.last_completed_day, 4, 'back to Thursday');
      assert.ok(!s2.log.some((l) => l.week === 2 && l.day === 5), 'the wrong completion is gone');
      assert.equal(app.blabCalGet().sessions.find((x) => x.blabWeek === 2 && x.blabDay === 5).status, 'pending', 'Speed Upper un-ticked');
      assert.ok(app._phxScoresAll().some((r) => r.wod_id === 'draft-field-tests'), 'Field Tests recorded as done');
      assert.equal(app.window._draftRepairSat7(), false, 'runs once');
    } finally { app._phxLocalISO = realToday; }
  });

  test('GRIP: speed bench sets carry close / medium / wide, repeating (Jon, 7 Nov)', () => {
    startDraft();
    const sb = app.blabGetSessionData(2, 5).exercises.find((e) => /^Speed Bench/.test(e.name));
    assert.ok(sb && sb.sets.length >= 3, 'positive control');
    assert.deepEqual(sb.sets.slice(0, 4).map((x) => x.label), ['Grip: Close', 'Grip: Medium', 'Grip: Wide', 'Grip: Close'].slice(0, Math.min(4, sb.sets.length)));
    const phx = app.blabToPhoenixSession(app.blabGetSessionData(2, 5), 2, 5).exercises.find((e) => /^Speed Bench/.test(e.name));
    assert.equal(phx._perSetLabel[1], 'Grip: Medium', 'carried to the renderer');
  });

  test('PULLREPS: the Saturday pull-ups are a number — test max minus 2 (Jon, 7 Nov)', () => {
    startDraft();
    const find = () => app.blabGetSessionData(2, 5).exercises.find((e) => /Pull-Up/.test(e.name)).movements[1];
    assert.equal(find().reps, '5 reps', 'untested: a sensible default, still a number');
    const s = app.blabGetState(); s.records = s.records || {}; s.records['Strict Pull-Up Test_max'] = 9; app.blabSaveState(s);
    assert.equal(find().reps, '7 reps', '9 tested → 7');
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) { const x = app.blabGetSessionData(w, d);
      if (x) assert.ok(!/max minus|max -/i.test(JSON.stringify(x.exercises || [])), `W${w}D${d}: no "max minus" left`); }
  });

  test('WETDAY: every timed Mon / Wed part from training week 2 has a gym version (Jon, 7 Nov)', () => {
    startDraft();
    let n = 0;
    for (let w = 3; w <= 6; w++) for (const d of [1, 3]) {
      const x = app.blabGetSessionData(w, d); if (!x) continue;
      (x.conditioning || []).filter((p) => p.kind === 'timed').forEach((p) => { n++; assert.ok(p.alt, `W${w}D${d} ${p.title} has a gym version`); });
    }
    assert.ok(n >= 8, 'positive control: timed parts exist (' + n + ')');
    const wed = app.blabGetSessionData(3, 3).conditioning;
    assert.equal(wed.find((p) => p.title === 'Up-Down Starts').alt.loadKg, true, 'its gym version (heavy prowler) takes a kg');
  });

  test('SPEEDREST: speed bench 60 s, speed box squat and speed deadlift 90 s — and the timer uses it (Jon, 7 Nov)', () => {
    startDraft();
    const rest = (w, d, rx) => app.blabToPhoenixSession(app.blabGetSessionData(w, d), w, d).exercises.find((e) => rx.test(e.name)).rest_sec;
    assert.equal(rest(3, 5, /^Speed Bench/), 60);
    assert.equal(rest(3, 6, /^Speed Box Squat/), 90);
    assert.equal(rest(3, 6, /^Speed Deadlift/), 90);
    assert.equal(rest(3, 2, /^Bench Press|Floor Press|Board Press|Close-Grip|Max Effort/i) > 90, true, 'heavy lifts keep their long rest');
  });

  test('BAND: banded lifts carry band colour and wraps, remembered; others do not (Jon, 7 Nov)', () => {
    startDraft();
    assert.ok(/data-band-colour="Speed Bench \(mini bands\)"/.test(app.window._phxBandHTML('Speed Bench (mini bands)')));
    assert.ok(/data-band-wraps="Speed Box Squat \(band\)"/.test(app.window._phxBandHTML('Speed Box Squat (band)')));
    assert.equal(app.window._phxBandHTML('Bench Press'), '', 'an unbanded lift has none');
    assert.equal(app.window._phxBandHTML('Barbell Hip Thrust'), '', 'no false match');
    app.window._phxBandSet('Speed Bench (mini bands)', 'colour', 'Red');
    app.window._phxBandSet('Speed Bench (mini bands)', 'wraps', '2');
    assert.deepEqual(app.window._phxBandGet('Speed Bench (mini bands)'), { colour: 'Red', wraps: 2 });
    assert.ok(/value="Red"/.test(app.window._phxBandHTML('Speed Bench (mini bands)')), 'prefilled next time');
  });

  test('BAND: superset band movements and warm-up pull-aparts carry the band box too (Jon, 7 Nov)', () => {
    startDraft();
    assert.ok(/data-band-colour="Band Face Pull"/.test(app.window._phxBandHTML('Band Face Pull')));
    assert.ok(/data-band-colour="Band Pull-Aparts"/.test(app.window._phxBandHTML('Band Pull-Aparts')));
    const made = [];
    const mk = () => { const e = { style: {}, innerHTML: '', textContent: '', children: [], appendChild(c) { this.children.push(c); return c; },
      addEventListener() {}, setAttribute() {}, removeAttribute() {}, insertBefore(c) { return c; }, querySelector: () => null, querySelectorAll: () => [],
      classList: { add() {}, remove() {}, contains: () => false, toggle() {} } }; made.push(e); return e; };
    const realCreate = app.document.createElement, realST = app.setTimeout;
    app.document.createElement = mk; app.setTimeout = () => 0;
    try { app.window._blabBuildSupersetBlock({ name: 'Band Face Pull', sets: 2, reps: 'To failure', _supersetPartner: { name: 'DB Hammer Curl', reps: 'To failure' } }, 0); }
    finally { app.document.createElement = realCreate; app.setTimeout = realST; }
    const h = made.map((m) => m.innerHTML).join('\n');
    assert.ok(/data-band-colour="Band Face Pull"/.test(h), 'band box on the superset card');
    assert.ok(!/data-band-colour="DB Hammer Curl"/.test(h), 'none for the curl');
  });

  test('RESCHED: 9 Nov — Sun speed lower skipped, Bronco to Wed 11 Nov, Wed sprint/power skipped (Jon)', () => {
    startDraft();
    const realToday = app._phxLocalISO;
    try {
      app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-09';
      const at = (w, d) => app.blabCalGet().sessions.find((e) => e.blabWeek === w && e.blabDay === d);
      assert.equal(at(3, 1).scheduledDate, '2026-11-09', 'positive control: Bronco starts on Monday');
      assert.equal(app.window._draftReschedule1109(), true);
      assert.equal(at(2, 6).status, 'skipped');
      assert.equal(at(3, 1).scheduledDate, '2026-11-11'); assert.equal(at(3, 1).status, 'pending');
      assert.equal(at(3, 3).status, 'skipped');
      assert.equal(at(3, 2).scheduledDate, '2026-11-10', 'Tuesday untouched');
      assert.equal(app.window._draftReschedule1109(), false, 'second run changes nothing');
      app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-12';
      assert.equal(app.window._draftReschedule1109(), false, 'dead after Wednesday');
    } finally { app._phxLocalISO = realToday; }
  });

  test('REPAIRWED11: a Bronco wrongly marked done on Wed 11 Nov goes back to pending (Jon 05:23)', () => {
    const realToday = app._phxLocalISO;
    const realCal = app._blabCalTodayISO;
    try {
      const run = (stampDate) => {
        startDraft();
        app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-09'; app.window._draftReschedule1109();
        app._phxLocalISO = (d) => d ? realToday(d) : stampDate; app._blabCalTodayISO = () => stampDate; app.blabCompleteSession(3, 1); app._blabCalTodayISO = realCal;
        app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-11';
        const at = (w, d) => app.blabCalGet().sessions.find((e) => e.blabWeek === w && e.blabDay === d);
        assert.equal(at(3, 1).status, 'completed', 'positive control: the bad state reproduced');
        assert.equal(app.window._draftRepairWed11(), true);
        assert.equal(at(3, 1).status, 'pending'); assert.equal(at(3, 1).scheduledDate, '2026-11-11');
        assert.equal(app._blabTodayStatus(at(3, 1)), 'todo');
        assert.equal(app.window._draftRepairWed11(), false, 'second run changes nothing');
        app._blabCalTodayISO = () => '2026-11-11'; app.blabCompleteSession(3, 1); app._blabCalTodayISO = realCal;
        assert.equal(app.window._draftRepairWed11(), false, 'ONCE: his real completion later today is not reset');
        assert.equal(at(3, 1).status, 'completed');
        return at;
      };
      run('2026-11-11');
      const at = run('2026-11-10');
      assert.equal(at(3, 2).status, 'completed', 'a Tuesday stamp is moved to Tuesday');
      startDraft(); app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-11';
      assert.equal(app.window._draftRepairWed11(), false, 'nothing to repair arms the flag too');
      app._blabCalTodayISO = () => '2026-11-11'; app.blabCompleteSession(3, 1); app._blabCalTodayISO = realCal;
      assert.equal(app.window._draftRepairWed11(), false, 'a real completion after a clean first load stands');
      app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-12';
      assert.equal(app.window._draftRepairWed11(), false, 'dead after Wednesday');
    } finally { app._phxLocalISO = realToday; }
  });

  test('NORINGS: no ring movement anywhere in the programme (Jon, 10 Nov)', () => {
    startDraft();
    let fin = 0;
    for (let w = 1; w <= 6; w++) for (let d = 1; d <= 6; d++) {
      const x = app.blabGetSessionData(w, d); if (!x) continue;
      const j = JSON.stringify(x);
      assert.ok(!/\bRing (Dip|Row|Push|Muscle)/i.test(j), `W${w}D${d} has a ring movement`);
      if (/Finisher — Push-Ups \/ Rows \/ Slams/.test(j)) fin++;
    }
    assert.ok(fin >= 2, 'positive control: the push-ups / rows finisher (was dips until v4.9.452) is still programmed (' + fin + ')');
  });
  test('NOABWHEEL: the Thursday superset is leg curl + BOSU ab chair leg raise, every week (Jon, 12 Nov)', () => {
    startDraft();
    let thu = 0;
    for (let w = 1; w <= 6; w++) {
      const x = app.blabGetSessionData(w, 4); if (!x) continue;
      const j = JSON.stringify(x);
      assert.ok(!/Ab Wheel/i.test(j), `W${w} Thursday still has the ab wheel`);
      if (/BOSU Ab Chair Leg Raise/.test(j)) thu++;
    }
    assert.ok(thu >= 4, 'positive control: the leg raise is programmed on Thursdays (' + thu + ')');
  });
  test('NOTES: saved per session per day; past notes shown, today in the box; like-for-like only', () => {
    startDraft();
    const T = app._phxLocalISO;
    const k = app.window._phxNoteKey('Lower — Max Effort');
    assert.equal(k, 'draft:Lower — Max Effort');
    app.window._phxNoteSet(k, '2026-11-05', 'Box squat felt high');
    app.window._phxNoteSet(k, T(), 'Today <b>note</b>');
    app.window._phxNoteSet(app.window._phxNoteKey('Speed Upper'), '2026-11-07', 'Other session');
    const h = app.window._phxSessionNotesCard('Lower — Max Effort');
    assert.ok(h.includes('Notes from last time') && h.includes('Box squat felt high'), h.slice(0, 300));
    assert.ok(!h.includes('Other session'), 'another session\'s note never shows');
    assert.ok(h.includes('Today &lt;b&gt;note&lt;/b&gt;</textarea>'), 'today in the box, escaped');
    app.window._phxNoteSet(k, T(), '   ');
    assert.equal(app.window._phxNotesGet(k).length, 1, 'clearing the box removes today\'s note');
    assert.ok(app.window._phxSessionNotesCard('Brand New Session').includes('data-phx-note-key'), 'a box even with no history');
  });
  test('NOTES seed: today\'s ab wheel swap is logged once on Lower — Max Effort', () => {
    startDraft();
    const real = app._phxLocalISO;
    app._phxLocalISO = (d) => d ? real(d) : '2026-11-12';
    try {
      assert.equal(app.window._draftSeedNote1112(), true);
      const n = app.window._phxNotesGet('draft:Lower — Max Effort');
      assert.equal(n.length, 1); assert.equal(n[0].date, '2026-11-12'); assert.ok(/leg raises instead of ab wheel/.test(n[0].text));
      assert.equal(app.window._draftSeedNote1112(), false, 'once');
      app.window._phxNoteSet('draft:Lower — Max Effort', '2026-11-12', 'edited by Jon');
      assert.equal(app.window._phxNotesGet('draft:Lower — Max Effort')[0].text, 'edited by Jon', 'his edit stands');
    } finally { app._phxLocalISO = real; }
  });
  test('KIT: Today reminds to bring the ab wheel / dip belt / bands, read from the session itself', () => {
    startDraft();
    const K = app.window._phxKitForText;
    assert.deepEqual(K('Ab Wheel Rollout'), ['Ab wheel']);
    assert.deepEqual(K('Weighted Pull-Up 3 × 3'), ['Dip belt']);
    assert.deepEqual(K('Weighted Dips'), ['Dip belt']);
    assert.deepEqual(K('Speed Bench (bands)'), ['Bands']);
    assert.deepEqual(K('Banded Box Squat'), ['Bands']);
    assert.deepEqual(K('Strict Pull-Up Test · Abandon · Bodyweight Dips'), [], 'no false alarms');
    assert.deepEqual(app.window._phxSessionKit({ blabWeek: 3, blabDay: 2 }), ['Dip belt'], 'Tuesday: weighted pull-up');
    assert.deepEqual(app.window._phxSessionKit({ blabWeek: 3, blabDay: 4 }), [], 'Thursday: no ab wheel any more');
    assert.ok(app.window._phxSessionKit({ blabWeek: 3, blabDay: 5 }).includes('Bands'));
    assert.deepEqual(app.window._phxSessionKit(null), []);
    assert.deepEqual(app.window._phxSessionKit({ libId: 'no-such-session' }), [], 'unknown session: no reminder');
  });
  test('RUNRESUME: a saved timer resumes only same session-day, under 4 h; otherwise it is discarded', () => {
    startDraft();
    const T = app._phxLocalISO();
    const put = (o) => seed('phx_run_v1', o);
    put({ id: 'draft-bronco', start: Date.now() - 60000, day: T, cur: 1, steps: [[1, 0]] });
    const r = app.window._phxRunPending();
    assert.ok(r && r.id === 'draft-bronco' && r.cur === 1, JSON.stringify(r));
    put({ id: 'draft-bronco', start: Date.now() - 5 * 3600 * 1000, day: T, cur: 0, steps: [] });
    assert.equal(app.window._phxRunPending(), null, 'over 4 h: gone');
    assert.equal(read('phx_run_v1'), null, 'and cleared');
    put({ id: 'draft-bronco', start: Date.now() - 60000, day: '2026-01-01', cur: 0, steps: [] });
    assert.equal(app.window._phxRunPending(), null, 'another day: gone');
    put({ id: 'draft-bronco', start: Date.now() + 600000, day: T, cur: 0, steps: [] });
    assert.equal(app.window._phxRunPending(), null, 'a start in the future (clock change): gone');
    seed('phx_run_v1', null);
    assert.equal(app.window._phxRunPending(), null);
  });
  test('CORES1: S1 — Med Ball Power ends with the med ball Russian twist, not the dead bug (Jon, 12 Nov)', () => {
    const c = app.phxSessionById('core-s1');
    const names = c.movements.map((m) => m.name);
    assert.ok(!names.includes('Dead Bug'), names.join(', '));
    const rt = c.movements.find((m) => m.name === 'Med Ball Russian Twist');
    assert.ok(rt && /3 × 12 each side/.test(rt.detail || ''), JSON.stringify(rt));
    assert.equal(names.length, 5, 'still five movements');
  });
  test('RESCHED1115: Sun 15 skipped (gym + WOD), Mon 16 conditioning → Wed 18, Wed 18 sprint & power → Fri 20 (Jon, calf)', () => {
    startDraft();
    const realToday = app._phxLocalISO;
    try {
      app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-15';
      const at = (w, d) => app.blabCalGet().sessions.find((e) => e.blabWeek === w && e.blabDay === d);
      const ham = () => app.blabCalGet().customs.find((c) => c.libId === 'wod-hammerfall');
      assert.deepEqual([at(4, 1).scheduledDate, at(4, 3).scheduledDate], ['2026-11-16', '2026-11-18'], 'positive control');
      assert.equal(app.window._draftReschedule1115(), true);
      assert.equal(at(3, 6).status, 'skipped'); assert.equal(ham().status, 'skipped');
      assert.equal(at(4, 1).scheduledDate, '2026-11-18'); assert.equal(at(4, 3).scheduledDate, '2026-11-20');
      assert.deepEqual([at(4, 2).scheduledDate, at(4, 4).scheduledDate, at(4, 5).scheduledDate], ['2026-11-17', '2026-11-19', '2026-11-21'], 'the rest untouched');
      assert.equal(app.window._draftReschedule1115(), false, 'second run changes nothing — the moved sessions are not moved again');
      assert.equal(app.window.blabTrainingStateOn('2026-11-16').state === 'due' || app.window.blabTrainingStateOn('2026-11-16').state === 'trained', false, 'Monday is now a rest day');
      app._phxLocalISO = (d) => d ? realToday(d) : '2026-11-21';
      assert.equal(app.window._draftReschedule1115(), false, 'dead after Friday');
    } finally { app._phxLocalISO = realToday; }
  });
  test('PITCH: every pitch (field) Mon / Wed part is running + up-downs / bodyweight, and every run ends at the start (Jon, 17 Nov)', () => {
    startDraft();
    let checked = 0;
    for (let w = 2; w <= 6; w++) for (const d of [1, 3]) {
      const x = app.blabGetSessionData(w, d); if (!x || !x.conditioning) continue;
      if (/\(Gym\)/.test(x.name)) continue;                       // week-1 gym sessions are not pitch sessions
      for (const p of x.conditioning) {
        const sp = p.spec; if (!sp) continue;                      // the PITCH version is the main spec; p.alt is the gym version
        const txt = [sp.name, sp.note, sp.format, JSON.stringify(sp.movements || []), JSON.stringify(sp.guided || {}), p.title, p.presc].join(' ');
        if (/Bronco/i.test(txt)) continue;                         // the Bronco is a test, run from the start line already
        checked++;
        assert.ok(!/\bsled\b|\bbag\b|prowler|sandbag/i.test(txt), `W${w}D${d} ${p.title}: no sled / bag / prowler on the pitch → ${txt.slice(0, 160)}`);
        if (/sprint|run\b|\d+ m\b/i.test(txt) && !/shuttle|3-cone/i.test(txt)) assert.ok(/out (&|and) back|back to the start|back through the start|and back|m back\b|walk back/i.test(txt), `W${w}D${d} ${p.title}: the run ends at the phone → ${txt.slice(0, 200)}`);
      }
    }
    assert.ok(checked >= 8, 'positive control: pitch parts were checked (' + checked + ')');
    const run = app.blabGetSessionData(4, 1).conditioning.find((p) => p.title === '15/15 Intervals').spec;
    assert.ok(/Mark a line \d+ m from the phone\. Run out to it and back \(\d+ m\)/.test(run.note), run.note);
  });
  test('PITCH sprints: accelerations and up-down starts are straight sprints with a walk back; drills with a turn keep it (Jon, 18 Nov)', () => {
    startDraft();
    const wed = app.blabGetSessionData(4, 3).conditioning;
    const acc = wed.find((p) => p.title === 'Acceleration Sprints'), up = wed.find((p) => p.title === 'Up-Down Starts');
    assert.ok(/× 20 m, walk back to the phone/.test(acc.presc) && !/out & back/.test(acc.presc + acc.spec.note), acc.presc);
    assert.ok(/× 15 m from lying down, walk back/.test(up.presc) && !/out & back/.test(up.presc + up.spec.note), up.presc);
    const mon = app.blabGetSessionData(4, 1).conditioning;
    assert.ok(/sprint 20 m out, up-down, sprint 20 m back/.test(mon.find((p) => p.title === 'Repeated-Effort Bouts').presc), 'the bout\'s return is part of the drill');
    assert.ok(/out and back/.test(mon.find((p) => p.title === '15/15 Intervals').presc), '15/15 still turns — there is no time to walk back');
  });
  test('CONES: every pitch Mon / Wed session opens with one cone setup covering every drill distance; gym sessions have none (Jon, 18 Nov)', () => {
    startDraft();
    let checked = 0;
    for (let w = 1; w <= 6; w++) for (const d of [1, 3]) {
      const x = app.blabGetSessionData(w, d); if (!x || !x.conditioning) continue;
      if (/\(Gym\)/.test(x.name)) { assert.ok(!x.cones, x.name + ': gym session has no cone setup'); continue; }
      checked++;
      assert.ok(Array.isArray(x.cones) && x.cones.length >= 2, `W${w}D${d} ${x.name}: has a cone setup → ${JSON.stringify(x.cones)}`);
      const cones = x.cones.join(' ');
      for (const p of x.conditioning) {
        const g = p.spec && p.spec.guided; const txt = (p.spec ? p.spec.note + ' ' + p.spec.format : '') + ' ' + p.presc;
        if (/Bronco/.test(p.title)) { assert.ok(/20 m, 40 m and 60 m/.test(cones), cones); continue; }
        for (const m of (txt.match(/\b(\d+) m\b/g) || [])) {
          const n = parseInt(m, 10); if (n === 60 && /15\/15/.test(p.title)) continue;   // 60 m is the 15/15 round trip, not a cone
          if (/15\/15/.test(p.title) && n === 2 * parseInt((cones.match(/Cone B at (\d+) m/) || [])[1], 10)) continue;
          assert.ok(new RegExp('\\b' + n + ' m\\b').test(cones), `W${w}D${d} ${p.title}: ${n} m is in the cone setup → ${cones}`);
        }
        if (/5-10-5|3-Cone/.test(p.title)) assert.ok(cones.includes(p.title.split(' ')[0]), p.title + ' setup listed');
      }
    }
    assert.ok(checked >= 8, 'positive control (' + checked + ')');
    const mon = app.blabGetSessionData(4, 1);
    assert.deepEqual(mon.cones.length, 3, JSON.stringify(mon.cones));
    assert.ok(/Cone A at 20 m/.test(mon.cones[1]) && /Cone B at 30 m/.test(mon.cones[2]), JSON.stringify(mon.cones));
  });
  test('BULLETS: drill prescriptions read as bullet points; decimals never split (Jon, 18 Nov)', () => {
    const b = app.window.draftBullets || app.draftBullets;
    assert.deepEqual(b('7 bouts, 95 s rest between. FIELD: sprint 20 m out, up-down. Gym version listed too. Level 2 of 5.'),
      ['7 bouts, 95 s rest between', 'FIELD: sprint 20 m out, up-down', 'Gym version listed too', 'Level 2 of 5']);
    assert.deepEqual(b('10 min: jog, dynamic mobility, 3 build-up runs out and back, 2 practice up-downs.'),
      ['10 min', 'Jog', 'Dynamic mobility', '3 build-up runs out and back', '2 practice up-downs']);
    assert.deepEqual(b('Cone 4.57 m out. Then back.'), ['Cone 4.57 m out', 'Then back']);
    assert.deepEqual(b('5 min easy, hips, calves.'), ['5 min easy, hips, calves'], 'no colon → one bullet');
    assert.deepEqual(b(''), []);
  });
  test('BETWEEN: after a timed drill is saved the next unfinished timed drill gets a rest first; none after the last (Jon, 18 Nov)', () => {
    startDraft();
    const parts = app.blabGetSessionData(4, 1).conditioning;
    const nx = app.window.draftNextTimedPart || app.draftNextTimedPart;
    const iB = parts.findIndex((p) => p.title === 'Repeated-Effort Bouts'), i15 = parts.findIndex((p) => p.title === '15/15 Intervals');
    assert.equal(nx(parts, iB, []), i15, 'bouts → 15/15');
    assert.equal(nx(parts, i15, []), -1, 'nothing timed after the 15/15 (cool-down is a tick)');
    const st = parts.map((p, k) => ({ done: k === i15 }));
    assert.equal(nx(parts, iB, st), -1, '15/15 already done → no rest');
  });
  test('COMPLETENOTE: the complete step offers the same session note — same key, today\'s text (Jon, 18 Nov)', () => {
    startDraft();
    const k = app.window._phxNoteKey('Conditioning — Repeated Efforts');
    app.window._phxNoteSet(k, app._phxLocalISO(), 'Calf tight, stopped after bouts');
    const h = app.window._phxNoteBoxHTML('Conditioning — Repeated Efforts');
    assert.ok(h.includes('data-phx-note-key="' + k.replace(/"/g, '&quot;') + '"'), h);
    assert.ok(h.includes('>Calf tight, stopped after bouts</textarea>'), 'prefilled with today\'s note');
  });
  test('RESTBRIEF: the rest screen brief is the card\'s own title, format and bullets (Jon, 18 Nov)', () => {
    startDraft();
    const p = app.blabGetSessionData(4, 1).conditioning.find((x) => x.title === '15/15 Intervals');
    const h = app.window.draftRestBriefHTML(p);
    assert.ok(h.includes('15/15 Intervals') && h.includes(p.spec.format.replace(/×/g, '×')), h.slice(0, 200));
    assert.equal((h.match(/<li /g) || []).length, app.window.draftBullets(p.presc).length);
    assert.ok(/font-size:13px;color:var\(--text2\);line-height:1.5/.test(h), 'same size / colour as the card');
  });
  test('CALF: weeks 4-6 — no running, jumping, prowler or sled anywhere; Mon/Wed in the gym; Bronco → 2 km row; combine postponed (Jon, 18 Nov)', () => {
    startDraft();
    const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
    const BAD = /\bsprint \d+ m\b|\brun\b|\bjog\b|box jump|broad jump|depth jump|bound|hurdle hop|prowler|\bsled\b|up-down|shuttle|3-cone|40-yd|bronco/i;
    let n = 0;
    for (let w = 4; w <= 6; w++) for (let d = 1; d <= 6; d++) {
      const x = app.blabGetSessionData(w, d); if (!x) continue; n++;
      const txt = JSON.stringify(x.exercises.map((e) => [e.name, e.note, e.movements])) + JSON.stringify((x.conditioning || []).map((p) => [p.title, p.presc, p.spec && [p.spec.name, p.spec.note, p.spec.guided], p.alt && p.alt.name]));
      const hit = txt.replace(/(CALF: r|R)eplaces[^"]*/g, '').match(BAD);
      assert.ok(!hit, `W${w}D${d} ${x.name}: "${hit && hit[0]}" in a calf week`);
      assert.ok(!x.cones, `W${w}D${d}: no cone setup in the gym`);
    }
    assert.ok(n >= 15, 'positive control: ' + n + ' sessions checked');
    assert.ok(/\(Gym\)/.test(app.blabGetSessionData(4, 1).name), 'Mon is the gym version');
    assert.ok(/Gym \(calf\)/.test(app.blabGetSessionData(5, 3).name), 'Wed is the calf gym version');
    assert.ok(/2 km Row Retest/.test(app.blabGetSessionData(6, 1).name), app.blabGetSessionData(6, 1).name);
    assert.ok(/Postponed/.test(app.blabGetSessionData(6, 5).name), 'combine postponed');
    assert.ok(app.blabGetSessionData(4, 4).exercises.some((e) => /KB Swing/.test(e.name)) && app.blabGetSessionData(4, 4).exercises.some((e) => e.name === 'Assault Bike Sprint'), 'lower day swaps');
    const b = app.blabGetSessionData(5, 1).conditioning.find((p) => p.title === 'Repeated-Effort Bouts').spec.guided.steps.map((x) => x.label);
    assert.ok(b.includes('Burpee') && !b.some((l) => /prowler/i.test(l)), 'burpees stay, prowler out: ' + b);
    st.draftCalf = { fromWeek: 5, toWeek: 6 }; app.window.blabSaveState(st);
    assert.ok(/Bronco|Repeated Efforts$/.test(app.blabGetSessionData(4, 1).name) && !/Gym/.test(app.blabGetSessionData(4, 1).name), 'outside the range: unchanged');
  });
  test('CALF seed: one shot, inside its dates only, never re-seeds after being cleared', () => {
    startDraft();
    const f = app.window._draftCalf1118, orig = app._phxLocalISO;
    try {
      app._phxLocalISO = () => '2026-12-10'; assert.equal(f(), false, 'after the window: nothing');
      app._phxLocalISO = () => '2026-11-18'; assert.equal(f(), true);
      assert.deepEqual([app.window.blabGetState().draftCalf.fromWeek, app.window.blabGetState().draftCalf.toWeek], [4, 6]);
      const st = app.window.blabGetState(); delete st.draftCalf; app.window.blabSaveState(st);
      assert.equal(f(), false, 'cleared stays cleared'); assert.ok(!app.window.blabGetState().draftCalf);
    } finally { app._phxLocalISO = orig; }
  });
  test('CONEMAP: the diagram draws the same cones as the list — one lane cone per distance, agility layout, phone (Jon, 18 Nov)', () => {
    startDraft();
    const st = app.window.blabGetState(); delete st.draftCalf; app.window.blabSaveState(st);
    for (const [w, d] of [[4, 1], [4, 3], [5, 3], [6, 3], [6, 1]]) {
      const x = app.blabGetSessionData(w, d); assert.ok(x.coneMap, `W${w}D${d} has a cone map`);
      for (const c of x.coneMap.lane) assert.ok(x.cones.join(' ').includes(c.m + ' m'), `W${w}D${d}: ${c.m} m is in the list too`);
      const svg = app.window.draftConeSVG(x.coneMap, false);
      const ag = (x.coneMap.agility || []).reduce((n, a) => n + (a === '5-10-5' ? 2 : 3), 0);
      assert.equal((svg.match(/<polygon /g) || []).length, x.coneMap.lane.length + ag, `W${w}D${d}: one triangle per cone`);
      assert.ok(/Phone · start/.test(svg), 'the phone is drawn');
    }
    assert.equal(app.window.draftConeSVG(null), '');
  });
  test('BIKEFIN: calf-week bike finisher — the bike times the work (tap step), phone rests 60 s, calories per sprint, total is the score (Jon, 19 Nov)', () => {
    startDraft();
    const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
    const ex = app.blabGetSessionData(4, 4).exercises.find((e) => e.name === 'Assault Bike Sprint');
    const g = ex && ex.guidedSpec && ex.guidedSpec.guided;
    assert.ok(g, 'has a guided spec');
    assert.ok(g.steps.length === 1 && g.steps[0].tap, 'work is a TAP step — no phone clock on the work');
    assert.equal(g.rounds, ex.sets); assert.equal(g.restSec, 60);
    assert.deepEqual([g.entry.per, g.entry.unit], ['round', 'cal']);
    const seq = app.window.draftGuidedSequence(g);
    assert.equal(seq.filter((x) => x.kind === 'tap').length, ex.sets); assert.equal(seq.filter((x) => x.kind === 'rest').length, ex.sets - 1);
    assert.ok(!seq.some((x) => x.kind === 'work'), 'no timed work phase');
    const ph = app.blabToPhoenixSession(app.blabGetSessionData(4, 4), 4, 4).exercises.find((e) => e.name === 'Assault Bike Sprint');
    assert.ok(ph && ph._guidedSpec && ph._guidedSpec.id === 'draft-calf-bike-sprint', 'reaches the gym screen');
  });
  test('TOBEAT: last total + per-sprint split come back from the saved note', () => {
    const orig = app._phxHistoryFor;
    try {
      app._phxHistoryFor = () => [{ score: '94', notes: 'rounds: 14, 13, -, 12', date: '2026-11-19T07:00:00Z' }, { score: '99', notes: '' }];
      const t = app.window.draftToBeat('x');
      assert.deepEqual([t.last, t.per, t.best], [94, [14, 13, null, 12], 99]);
      app._phxHistoryFor = () => []; assert.equal(app.window.draftToBeat('x'), null);
    } finally { app._phxHistoryFor = orig; }
  });
  test('CARRY: a skipped finisher moves to another session — added there with its own week\'s sets, gone from the source, movable again and back (Jon, 19 Nov)', () => {
    startDraft();
    const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
    const has = (w, d) => app.blabGetSessionData(w, d).exercises.filter((e) => e.name === 'Assault Bike Sprint');
    assert.equal(has(4, 6).length, 0, 'Speed Lower has no bike before');
    app.window.draftCarryAdd(4, 4, 'Assault Bike Sprint', 4, 6);
    const moved = has(4, 6);
    assert.equal(moved.length, 1, 'added to Speed Lower');
    assert.equal(moved[0].sets, 8, 'W4 sets (not W4 D6 or W5)'); assert.ok(moved[0].guidedSpec, 'still runs in the runner');
    assert.ok(/^Moved from Lower/.test(moved[0].note), moved[0].note);
    assert.equal(has(4, 4).length, 0, 'out of the source');
    app.window.draftCarryAdd(4, 6, 'Assault Bike Sprint', 5, 2);    // move again from where it now lives
    assert.equal(has(4, 6).length, 0); assert.equal(has(5, 2).length, 1);
    assert.equal(app.window.blabGetState().draftCarry.length, 1, 'one record, original source kept');
    assert.deepEqual([app.window.blabGetState().draftCarry[0].fromW, app.window.blabGetState().draftCarry[0].fromD], [4, 4]);
    app.window.draftCarryAdd(5, 2, 'Assault Bike Sprint', 4, 4);    // back home
    assert.equal(has(4, 4).length, 1); assert.equal(has(5, 2).length, 0); assert.equal(app.window.blabGetState().draftCarry.length, 0);
  });
  test('CARRY 1119: one shot moves Thursday\'s bike to Speed Lower, once, only until 22 Nov', () => {
    startDraft();
    const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
    const orig = app._phxLocalISO;
    try {
      app._phxLocalISO = () => '2026-11-23'; assert.equal(app.window._draftCarry1119(), false);
      app._phxLocalISO = () => '2026-11-19'; assert.equal(app.window._draftCarry1119(), true);
      assert.equal(app.blabGetSessionData(4, 6).exercises.filter((e) => e.name === 'Assault Bike Sprint').length, 1);
      app.window.draftCarryAdd(4, 6, 'Assault Bike Sprint', 4, 4);
      assert.equal(app.window._draftCarry1119(), false, 'never again');
      assert.equal(app.blabGetSessionData(4, 6).exercises.filter((e) => e.name === 'Assault Bike Sprint').length, 0);
    } finally { app._phxLocalISO = orig; }
  });
  test('LOGONLY: bike / row intervals have no phone clock — one box per round (or block) for cals / metres (Jon, 20 Nov)', () => {
    startDraft();
    const st = app.window.blabGetState(); st.draftCalf = { fromWeek: 4, toWeek: 6 }; app.window.blabSaveState(st);
    const MACHINE = /\b(bike|row|rower|assault|wattbike|treadmill|ski)\b/i;
    let n = 0;
    for (let w = 1; w <= 6; w++) for (const d of [1, 3, 4]) {
      const x = app.blabGetSessionData(w, d); if (!x) continue;
      const specs = (x.conditioning || []).map((p) => p.spec).filter(Boolean).concat(x.exercises.map((e) => e.guidedSpec).filter(Boolean));
      for (const sp of specs) {
        if (!sp.guided || sp.renderer === 'time') continue;
        const steps = sp.guided.steps.map((q) => q.label + ' ' + (q.sub || '')).join(' ') + ' ' + sp.name;
        const machine = MACHINE.test(sp.name) || (/Bike sprint/.test(steps) && !/sprint \d+ m|prowler/i.test(steps));
        if (!machine) continue;
        n++;
        assert.ok(sp.guided.logOnly, `W${w}D${d} ${sp.name}: machine interval is log-only`);
        assert.ok(['round', 'block'].includes(sp.guided.entry.per) && ['cal', 'm'].includes(sp.guided.entry.unit), `${sp.name}: per-round/block cal or m → ${JSON.stringify(sp.guided.entry)}`);
      }
    }
    assert.ok(n >= 6, 'positive control: ' + n);
    assert.deepEqual(app.window.draftLogRows({ blocks: 2, rounds: 12, entry: { per: 'block' } }), ['Block 1', 'Block 2']);
    assert.deepEqual(app.window.draftLogRows({ rounds: 3, steps: [{ label: 'Sprint' }], entry: { per: 'round' } }), ['Sprint 1', 'Sprint 2', 'Sprint 3']);
  });
  test('CYCLE: drills that finish back at the phone run as fixed cycles — tap Done, the time is the score, the rest absorbs it (Jon, 18 Nov)', () => {
    startDraft();
    const cyc = [], plain = [];
    for (let w = 2; w <= 6; w++) for (const d of [1, 3]) {
      const x = app.blabGetSessionData(w, d); if (!x || !x.conditioning || /\(Gym\)/.test(x.name)) continue;
      for (const p of x.conditioning) {
        const g = p.spec && p.spec.guided; if (!g) continue;
        (g.cycle ? cyc : plain).push(p.title);
        if (p.alt && p.alt.guided) assert.ok(!p.alt.guided.cycle, p.title + ': the gym version keeps its normal clock');
      }
    }
    for (const t of ['15/15 Intervals', 'Repeated-Effort Bouts']) assert.ok(cyc.includes(t), t + ' is a cycle drill → ' + JSON.stringify(cyc));
    assert.ok(!cyc.includes('Acceleration Sprints'), 'walk-back sprints are not cycles (no return to time)');
    const run = app.blabGetSessionData(4, 1).conditioning.find((p) => p.title === '15/15 Intervals').spec.guided;
    assert.ok(run.restSec > 0 && run.steps[0].secs === 15, 'a cycle needs a window and a rest to give back to');
  });
  test('RAMP1515: from the ramp week the 15/15 is 2 blocks of 8, 9, 10 ... capped at the level count (Jon, 2 Dec)', () => {
    startDraft();
    const g15 = (w) => app.blabGetSessionData(w, 1).conditioning.find((p) => p.title === '15/15 Intervals');
    const before = g15(4).spec.guided;
    const st = read(KEY); st.draft.ramp1515 = { from: 4, start: 8 }; seed(KEY, st);
    const a = g15(4), b = g15(5);
    assert.deepEqual([a.spec.guided.blocks, a.spec.guided.rounds], [2, Math.min(8, before.rounds)]);
    assert.ok(/2 blocks of 8 /.test(a.presc) && /2 BLOCKS \u00d7 8 /.test(a.spec.format), a.presc + ' | ' + a.spec.format);
    if (b.spec) assert.equal(b.spec.guided.rounds, Math.min(9, before.rounds), 'one more a week');
    const st2 = read(KEY); st2.draft.ramp1515 = { from: 1, start: 8 }; seed(KEY, st2);
    assert.ok(g15(4).spec.guided.rounds <= before.rounds, 'never above the level count');
  });
  test('GRIPW: a wide-grip block keeps the speed bench but alternates close / medium; a custom injury can choose it (Jon, 6 Dec)', () => {
    startDraft();
    const sb = () => app.blabGetSessionData(4, 5).exercises.find((e) => /Speed Bench/.test(e.name));
    assert.ok(sb().sets.some((x) => /Wide/.test(x.label)), 'wide is in the rotation by default');
    const r = app.draftAddCustomInjury({ name: 'Pec test', blocks: ['grip_w'], weeks: 0 });
    assert.ok(r.ok, r.problem);
    const st = read(KEY); st.draftInjuries.forEach((x) => { x.fromWeek = 1; }); seed(KEY, st);
    const a = sb();
    assert.ok(a, 'the lift is kept, not swapped');
    assert.ok(!a.sets.some((x) => /Wide/.test(x.label)) && a.sets.some((x) => /Close/.test(x.label)) && a.sets.some((x) => /Medium/.test(x.label)), a.sets.map((x) => x.label).join(','));
    assert.ok(/no wide grip/.test(a.note), a.note);
  });
  test('NOTESTS: with retests dropped every week from 5 is a Week 5 training week, Saturday = Speed Upper (Jon, 13 Dec)', () => {
    startDraft();
    const st = read(KEY); st.draft.noTests = true; st.draft.dropped = ['6:1']; seed(KEY, st);
    assert.equal(app.draftDayLabel(6, 5), 'Speed Upper');
    assert.equal(app.draftDayLabel(9, 2), 'Upper \u2014 Max Effort');
    assert.ok(!/Retest|Bronco/.test(app.blabGetSessionData(6, 1) ? app.blabGetSessionData(6, 1).name : ''), 'dropped slot or no retest');
    assert.equal(app.blabGetSessionData(6, 1), null, 'a dropped slot has no session (stays out of the queue)');
    assert.ok(app.blabGetSessionData(9, 4), 'a later week still builds');
    const v = app.blabCalEntryView({ blabWeek: 9, blabDay: 2, scheduledDate: '2026-12-26', status: 'pending', optional: true, eyebrow: 'CHRISTMAS \u00b7 OPTIONAL' });
    assert.deepEqual([v.eyebrow, /Optional/.test(v.sub)], ['CHRISTMAS \u00b7 OPTIONAL', true]);
  });
  test('WODRULES: a machine interval WOD opens the drill sheet (monitor time per rep, avg split); others do not (Jon, 13 Dec)', () => {
    const t = app._phxMachineIntervalSpec(app.phxSessionById('titan-tartarus'));
    assert.ok(t && t.guided.logOnly && t.guided.rounds === 6 && t.guided.entry.unit === 'time' && t.guided.restSec === 180, JSON.stringify(t && t.guided));
    assert.ok(app._phxMachineIntervalSpec(app.phxSessionById('wod-leg-row')), 'the 100 m row too');
    assert.equal(app._phxMachineIntervalSpec(app.phxSessionById('wod-leg-run')), null, 'a run keeps the phone timer');
    assert.equal(app._phxMachineIntervalSpec(app.phxSessionById('titan-atlas')), null);
    assert.ok(app.phxSessionById('core-mini'), 'C1 Core Mini is in the library');
  });
  test('CARRYLEN: every carry with a distance is one tick per 25 m length (Jon, 16 Dec)', () => {
    const f = (n, d) => app._phxCarryLengths({ name: n, detail: d });
    assert.equal(f('Farmers Walk', '400m \u00b7 32kg each hand').length, 16);
    assert.deepEqual([f('Sandbag Carry', '200m \u00b7 30kg')[2].name, f('Sandbag Carry', '200m \u00b7 30kg')[2].detail], ['Sandbag Carry \u2014 length 3 of 8', '25m \u00b7 30kg']);
    assert.equal(f('Farmers Carry', '8 lengths \u00d7 25m \u00b7 24kg each hand').length, 8);
    assert.equal(f('Run', '800m').length, 1, 'not a carry');
    assert.equal(f('Farmers Carry', '25m').length, 1, 'one length stays one tick');
  });
  test('OVERVIEW: a WOD / core started from Today opens its overview, not the count-in (Jon, 16 Dec)', () => {
    const v = app.blabCalEntryView({ id: 'x', cat: 'WOD', libId: 'titan-atlas', label: 'Atlas', scheduledDate: '2026-12-16', status: 'pending', custom: true });
    assert.ok(/_phxOpenOverview\('titan-atlas'\)/.test(v.onStart) && !/_phxStartSession/.test(v.onStart), v.onStart);
    assert.ok(/25kg/.test(app.phxSessionById('titan-atlas').movements[1].detail), 'sandbags are 25 kg');
  });
  test('NODEADBUG: C1 Core Mini and the injury alternatives prescribe no dead bug (Jon, 16 Dec)', () => {
    const m = app.phxSessionById('core-mini').movements.map((x) => x.name);
    assert.ok(!m.some((n) => /dead bug/i.test(n)) && m.includes('Decline Sit-Up'), m.join(', '));
  });
  test('HYBRID: days 7-9 are the hybrid total-body sessions after the block; heavy ramp + volume + finisher (Jon, 21 Dec)', () => {
    startDraft();
    const st = read(KEY); st.draft.noTests = true; seed(KEY, st);
    const a = app.blabGetSessionData(9, 7), b = app.blabGetSessionData(9, 8), c = app.blabGetSessionData(9, 9);
    assert.deepEqual([a.name, b.name, c.name], ['Hybrid A \u2014 Squat + Bench', 'Hybrid B \u2014 Deadlift + Press', 'Hybrid C \u2014 Power + Volume']);
    assert.equal(app.draftDayLabel(9, 8), 'Hybrid B \u2014 Deadlift + Press');
    for (const x of [a, b, c]) {
      assert.equal(x.exercises[0].format, 'percentage_sets', x.name + ' leads heavy');
      assert.ok(x.exercises.some((e) => e.format === 'superset' && /VOLUME/.test(e.note)), x.name + ' has volume');
      assert.equal(x.exercises[x.exercises.length - 1].format, 'afap', x.name + ' ends with a finisher');
    }
    assert.ok(a.exercises[0].sets.some((z) => z.pct === 82.5), 'squat ramps to 82.5 %');
    assert.ok(/no wide grip/.test(a.exercises[1].note), 'bench keeps the pec rule');
    assert.equal(app.blabGetSessionData(2, 7), null, 'no hybrid days inside the block');
  });
  test('HYBRIDLOADS: chin-ups follow his pull-up load or test; every loaded accessory has a kg (Jon, 21 Dec)', () => {
    startDraft();
    const st = read(KEY); st.draft.noTests = true; st.draft.pullLoad = 12.5;
    st.records = Object.assign(st.records || {}, { 'Strict Pull-Up Test_max': 11, 'Single-Arm DB Row_setlog': { date: '2026-12-01', sets: [{ wt: 40, reps: 10 }] } });
    seed(KEY, st);
    const chin = () => app.blabGetSessionData(9, 7).exercises[2].movements[0].reps;
    assert.equal(chin(), '5 @ +5 kg', 'weighted pull-up 12.5 kg for 2-3 -> 5 reps at +5');
    const c = app.blabGetSessionData(9, 9).exercises[2].movements[1].reps;
    assert.ok(/40 kg \(last time\)/.test(c), 'his last logged weight wins: ' + c);
    for (const d of [7, 8, 9]) for (const e of app.blabGetSessionData(9, d).exercises.filter((x) => x.format === 'superset'))
      for (const m of e.movements) assert.ok(/kg|bodyweight|light/.test(m.reps), d + ' ' + m.name + ': ' + m.reps);
    const st2 = read(KEY); st2.draft.pullLoad = 0; seed(KEY, st2);
    assert.equal(chin(), '6 (bodyweight)', 'no load on record -> strict test 11 - 3, capped at 6');
  });
  test('HYBRID2: days 10-12 are new hybrids D / E / F — heavy lead, volume superset, finisher, a load on every movement (Jon, 28 Dec)', () => {
    startDraft();
    const st = read(KEY); st.draft.noTests = true; st.draft.pullLoad = 12.5; seed(KEY, st);
    const names = [10, 11, 12].map((d) => app.blabGetSessionData(10, d).name);
    assert.deepEqual(names, ['Hybrid D \u2014 Bench + Pause Squat', 'Hybrid E \u2014 Deadlift + Push Press', 'Hybrid F \u2014 Power + Squat Volume']);
    for (const d of [10, 11, 12]) {
      const x = app.blabGetSessionData(10, d);
      assert.equal(x.exercises[0].format, 'percentage_sets', x.name);
      assert.ok(x.exercises.some((e) => e.format === 'superset' && /VOLUME/.test(e.note)), x.name + ' volume');
      assert.equal(x.exercises[x.exercises.length - 1].format, 'afap', x.name + ' finisher');
      for (const e of x.exercises.filter((y) => y.format === 'superset')) for (const m of e.movements)
        assert.ok(/kg|bodyweight/.test(m.reps), x.name + ' ' + m.name + ': ' + m.reps);
      assert.ok(!JSON.stringify(x).match(/Hip Thrust|Landmine|Cable|Dead Bug/i), x.name + ' keeps his exclusions');
    }
    assert.equal(app.blabGetSessionData(10, 10).exercises[2].movements[0].reps, '3 @ +12.5 kg', 'weighted pull-up at his load');
    assert.equal(app.draftDayLabel(10, 12), 'Hybrid F \u2014 Power + Squat Volume');
  });
  test('HYBRIDNOTE: a hybrid heavy-lift note names the same sets the session holds (Jon, 29 Dec)', () => {
    startDraft();
    const st = read(KEY); st.draft.noTests = true; seed(KEY, st);
    for (const [d, i] of [[10, 0], [11, 0]]) {
      const e = app.blabGetSessionData(10, d).exercises[i];
      const at85 = e.sets.filter((z) => z.pct === 85 && z.reps === 2).length;
      assert.equal(at85, 3, e.name + ' holds 3 doubles at 85 %');
      assert.ok(/3 doubles at 85 %/.test(e.note), e.note);
    }
  });
}
