// v4.9.478 — functional tests of the archived BLAB programme content. NOT RUN (functional_check reads tests/*.mjs only).
// Kept so the behaviour they pinned can be re-pinned if any of it comes back.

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


  test('the 48h gate still blocks a Day 4 scheduled too close to Day 2', () => {
    schedule({ sessions: [S(5, 2, dayFromToday(0)), S(5, 4, dayFromToday(1))], customs: [] });
    const v = app.blabCalEntryView(app.blabCalNextDays(3)[0].entries[0]);
    assert.equal(v.blocked, true, 'Day 4 one day after Day 2 is blocked');
    assert.ok(v.blockNote.includes('48hrs'), 'and says why');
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

  test('blabDayLabel maps a BLAB day number to its session name', () => {
    assert.equal(app.blabDayLabel(1), 'Conditioning', 'day 1');
    assert.equal(app.blabDayLabel(2), 'Upper — Heavy', 'day 2');
    assert.equal(app.blabDayLabel(7), 'Lower — Power', 'day 7');
  });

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
