// BLAB ARCHIVE — dead code removed from index.html
// Reference only — not loaded by the app.
//
// v4.9.108 removals:
//   blabBuildExCard         — old overlay card builder (dead path)
//   blabLaunchExercise      — old exercise launcher (dead path)
//   blabRenderPct           — old percentage sets renderer
//   _blabPctDone            — completion handler for blabRenderPct
//   blabRenderSuper         — old superset renderer
//   _blabSuperA / _blabSuperB — superset A/B handlers
//   blabRenderMaxReps       — old max reps renderer
//   _blabMrDone             — completion handler for blabRenderMaxReps
//   blabRenderStd           — old standard sets renderer
//
// v4.9.119 removals:
//   ?debug=1 panel          — in-browser debug overlay (guarded IIFE, head of index.html)
//
// Live code that looks similar but IS still in use:
//   blabRunWorkout          — timer engine for complex/afap/total_rep/run blocks
//   _blabWoState            — runner state object
//   blab-workout-overlay    — HTML overlay element
//   blabRenderAfap          — AFAP/complex renderer (live)
//   blabRenderTR            — total rep goal renderer (live)
//   blabRenderRun           — 1.6km run renderer (live)

// v4.9.146 removals:
//   _phxRenderWeekScheduleTile — Today screen "This Week's Schedule" tile body.
//     DEAD since the tile was dropped from screen-today: its target element
//     #card-this-week-body does not exist in the DOM and nothing called the function.
//     Superseded by the BLAB Training Calendar (screen-blab-calendar) plus the
//     existing _renderTodayRemainingRow, which are the live Today surfaces.
//     Full body preserved below in case the tile is ever reinstated — note it had
//     been wired to read the BLAB calendar (blabCalUpcoming) before removal.
//
// Live code that looks similar but IS still in use:
//   _phxRenderWeekPlan      — screen-week-plan renderer (live)
//   openWeekPlan            — opens screen-week-plan (live, called from Today tiles)
//   _renderTodayRemainingRow — Today screen remaining-sessions row (live)

/* ── _phxRenderWeekScheduleTile (removed v4.9.146) ──────────────────────────
// v4.7.59 — Today screen "This Week's Schedule" tile body. Shows the next 2 upcoming
// sessions (today onward), merging programme + athlete-added customs. Tapping the tile
// itself opens the full week plan.
window._phxRenderWeekScheduleTile = function(){
  var bodyEl = document.getElementById('card-this-week-body');
  if(!bodyEl) return;
  // v4.9.141: when BLAB is active its training calendar owns the week — render the
  // scheduled BLAB sessions ahead of (and instead of) the AI programme week.
  var _calUp = (typeof window.blabCalUpcoming === 'function' && typeof blabIsActive === 'function' && blabIsActive())
    ? window.blabCalUpcoming(2) : [];
  if(_calUp.length){
    bodyEl.innerHTML = _calUp.map(function(e, i){
      var _d = _blabCalParse(e.scheduledDate);
      var _dayShort = _d ? _BLAB_CAL_DAYS[(_d.getDay()+6)%7].substring(0,3).toUpperCase() : '';
      var _rule = (i === _calUp.length-1) ? '' : 'border-bottom:1px solid rgba(255,255,255,0.08);';
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;'+_rule+'">'+
        '<div style="font-family:var(--font-d);font-size:12px;letter-spacing:1.5px;color:rgba(255,255,255,0.95);text-transform:uppercase;">'+
          _dayShort+' · '+(_BLAB_DAY_LABELS[e.blabDay]||('Day '+e.blabDay))+'</div>'+
        '<div style="font-family:var(--font-d);font-size:11px;letter-spacing:2px;color:var(--gold);">W'+e.blabWeek+' D'+e.blabDay+'</div>'+
      '</div>';
    }).join('');
    return;
  }
  // v4.8.3: show a clear CTA when no programme exists instead of leaving "Loading..."
  var prog = athlete && athlete.aiProgramme;
  if(!prog){
    bodyEl.innerHTML = '<div style="font-size:13px;color:var(--text2);line-height:1.5;">No programme yet — complete the questionnaire to get started.</div>';
    return;
  }
  // v4.8.4: check if today is before the week start (i.e. we're in the gap between
  // check-in day and the new week kicking off). Show a "starts [day]" message.
  var start = _phxWeekStartDate();
  var todayMidnight = new Date(); todayMidnight.setHours(0,0,0,0);
  if(start > todayMidnight){
    var daysUntil = Math.round((start - todayMidnight) / 86400000);
    var startDayName = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][start.getDay()];
    var untilStr = daysUntil === 1 ? 'tomorrow' : 'in ' + daysUntil + ' days';
    bodyEl.innerHTML =
      '<div style="font-family:var(--font-d);font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);margin-bottom:6px;">Week ' +
      ((athlete && athlete.currentWeek) || 1) + ' starts ' + untilStr + '</div>' +
      '<div style="font-size:12px;color:var(--text2);line-height:1.5;">Your ' + startDayName + ' session is ready. Rest up.</div>';
    return;
  }
  var weekStartISO = start.getFullYear()+'-'+String(start.getMonth()+1).padStart(2,'0')+'-'+String(start.getDate()).padStart(2,'0');
  var byDay = {Monday:[],Tuesday:[],Wednesday:[],Thursday:[],Friday:[],Saturday:[],Sunday:[]};
  if(prog && prog.week && Array.isArray(prog.week.sessions)){
    prog.week.sessions.forEach(function(s){
      var dayKey = String(s.day||'').replace(/\s+(am|pm).*$/i,'').trim();
      var canon = dayKey.charAt(0).toUpperCase() + dayKey.slice(1).toLowerCase();
      if(!byDay[canon]) return;
      if(s.am_session || s.pm_session){
        if(s.am_session) byDay[canon].push(Object.assign({}, s.am_session, {_slot:'am'}));
        if(s.pm_session) byDay[canon].push(Object.assign({}, s.pm_session, {_slot:'pm'}));
      } else {
        byDay[canon].push(s);
      }
    });
  }
  var customByDay = _phxLoadWeekCustomSessions(weekStartISO);
  Object.keys(customByDay).forEach(function(dayName){
    if(!byDay[dayName]) return;
    (customByDay[dayName]||[]).forEach(function(c){
      byDay[dayName].push({session_type: c.sessionType, _slot: c.slot});
    });
  });
  var orderedDays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  var todayName = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()];
  var startIdx = orderedDays.indexOf(todayName);
  if(startIdx < 0) startIdx = 0;
  var upcoming = [];
  for(var i=0; i<orderedDays.length && upcoming.length<2; i++){
    var d = orderedDays[(startIdx + i) % orderedDays.length];
    var amList = byDay[d].filter(function(s){ return (String(s._slot||'').toLowerCase() !== 'pm'); });
    var pmList = byDay[d].filter(function(s){ return (String(s._slot||'').toLowerCase() === 'pm'); });
    amList.concat(pmList).forEach(function(s){
      if(upcoming.length<2) upcoming.push({day:d, sess:s, slot:(String(s._slot||'').toLowerCase()==='pm'?'pm':'am')});
    });
  }
  if(!upcoming.length){
    bodyEl.innerHTML = '<div style="font-size:13px;color:rgba(255,255,255,0.7);line-height:1.5;">No sessions scheduled this week — tap to plan your week.</div>';
    return;
  }
  // v4.7.60: figure out current programme week so we can flag customised sessions.
  var weekN = (athlete && athlete.currentWeek) || (typeof progWeek==='function' ? progWeek() : 1);
  bodyEl.innerHTML = upcoming.map(function(u, idx){
    var dayShort = u.day.substring(0,3).toUpperCase();
    var slot = u.slot.toUpperCase();
    var type = String(u.sess.session_type || 'Training');
    var borderRule = (idx === upcoming.length-1) ? '' : 'border-bottom:1px solid rgba(255,255,255,0.08);';
    // v4.7.60: "Customised" badge when this session has stored swaps/supersets.
    var sidForBadge = (typeof _phxSessionId === 'function') ? _phxSessionId(u.sess) : '';
    var hasCust = sidForBadge && (typeof _phxHasCustomisations === 'function') && _phxHasCustomisations(sidForBadge, weekN);
    var customBadge = hasCust
      ? '<span style="display:inline-block;margin-left:6px;font-family:var(--font-d);font-size:8px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);border:1px solid var(--gold);padding:1px 5px;border-radius:3px;">Customised</span>'
      : '';
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;'+borderRule+'">'+
             '<div style="font-family:var(--font-d);font-size:12px;letter-spacing:1.5px;color:rgba(255,255,255,0.95);text-transform:uppercase;">'+dayShort+' · '+type+customBadge+'</div>'+
             '<div style="font-family:var(--font-d);font-size:11px;letter-spacing:2px;color:var(--gold);">'+slot+'</div>'+
           '</div>';
  }).join('');
};
*/

// ==========================================================================
// v4.9.178 removals — legacy session-opening chain, unreachable.
//
// Verified dead before removal: renderToday and renderWeekSched are each referenced
// ONLY by their own definition (never called), and every opener below is reached only
// through them. openCoreSession's single call site at index.html:31377 sits behind
// generateDailyCore(), which exists and returns first. Between them these carried NINE
// native confirm() dialogs — dead branches on iOS (a suppressed confirm returns false),
// so 'Mark session as complete?' could never have worked from these paths anyway.
//
//   renderToday           — legacy Today renderer — never called; renderTodayScreen is live. Contained makeTile.
//   renderWeekSched       — legacy week-schedule renderer — never called. Contained renderSlot.
//   openSession           — legacy generic session opener, reached only from renderToday/makeTile.
//   openLowerSqSession    — legacy lower-squat opener, reached only from renderWeekSched/renderSlot.
//   openCoreSession       — legacy core opener; its one call site (:31377) is shadowed by generateDailyCore, which returns first.
//   openKarenSession      — legacy Karen WOD opener, reached only from the legacy tiles.
//
// NOTE ON KAREN: openKarenSession was the app's ONLY implementation of the Karen
// benchmark WOD — it is not in PHX_LIB. Its two dispatch sites (index.html karen-core
// branches) lived inside makeTile and renderSlot, i.e. inside the dead renderers above,
// so the WOD has been unreachable for some time. A harness assertion pinning its
// count-in gate was passing the whole while — green, but certifying dead code. That
// assertion is removed with this change. If Karen is wanted again it should be added to
// PHX_LIB as a proper library session rather than restored from here.
// ==========================================================================

// ---- renderToday -------------------------------------------------------
/*
function renderToday(){
  if(!athlete) return;
  var w=progWeek();
  currentProgWeek=w;
  var now=new Date();
  var dayIdx=(now.getDay()+6)%7;
  var sched=buildWeek(w);
  var day=sched[dayIdx];
  document.getElementById('t-dayname').textContent=DAYS[dayIdx];
  document.getElementById('t-datestr').textContent=now.toLocaleDateString('en-AU',{weekday:'long',day:'numeric',month:'long'});
  document.getElementById('t-weekbadge').textContent='Week '+w+(isDeload(w)?' - Deload':'');
  personaliseToday();
  var container=document.getElementById('t-tiles');
  container.innerHTML='';
  var allRest=day.am.category==='rest'&&day.pm.category==='rest';
  [{label:'AM',s:day.am},{label:'PM',s:day.pm}].forEach(function(slot){
    container.appendChild(makeTile(slot.label,slot.s));
  });
  // Rest day nudge card
  if(allRest){
    var nudge=document.createElement('div');
    nudge.style.cssText='background:var(--bg3);border:1px solid var(--border2);border-left:3px solid var(--blue);border-radius:var(--radius);padding:16px;margin-top:4px;';
    nudge.innerHTML=
      '<div style="font-family:var(--font-d);font-size:10px;letter-spacing:3px;color:var(--blue);text-transform:uppercase;margin-bottom:6px;">Rest day</div>'+
      '<div style="font-family:var(--font-d);font-size:18px;font-weight:700;text-transform:uppercase;color:var(--text);margin-bottom:8px;">Fancy a walk?</div>'+
      '<div style="font-size:12px;color:var(--text2);line-height:1.6;margin-bottom:12px;">Recovery is part of the programme. A walk, some core work, or full rest — your call.</div>'+
      '<div style="display:flex;gap:8px;">'+
        '<div onclick="openWalkLog()" style="flex:1;background:var(--bg);border:1px solid var(--border2);border-radius:var(--radius);padding:10px;text-align:center;cursor:pointer;font-family:var(--font-d);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--text2);">Walk / Run</div>'+
        '<div onclick="openCoreModal()" style="flex:1;background:var(--bg);border:1px solid var(--border2);border-radius:var(--radius);padding:10px;text-align:center;cursor:pointer;font-family:var(--font-d);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--text2);">Core</div>'+
        '<div style="flex:1;background:var(--bg);border:1px solid var(--border2);border-radius:var(--radius);padding:10px;text-align:center;font-family:var(--font-d);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--text3);">Full Rest</div>'+
      '</div>';
    container.appendChild(nudge);
  }
}
*/

// ---- renderWeekSched ---------------------------------------------------
/*
function renderWeekSched(w){
  var dl=isDeload(w);
  document.getElementById('wk-num').innerHTML='Week '+w+(dl?' <span class="deload-badge">Deload</span>':'');
  document.getElementById('wk-phase').textContent=getPhase(w);
  var sched=buildWeek(w);
  var container=document.getElementById('week-sched');
  container.innerHTML='';
  sched.forEach(function(day,i){
    var block=document.createElement('div');
    block.className='day-block';
    var header=document.createElement('div');
    header.className='day-header';
    header.innerHTML='<div class="day-name">'+DAYS[i]+'</div>';
    var slots=document.createElement('div');
    slots.className='day-slots';
    slots.appendChild(renderSlot('AM',day.am));
    slots.appendChild(renderSlot('PM',day.pm));
    block.appendChild(header);
    block.appendChild(slots);
    container.appendChild(block);
  });
}
*/

// ---- openSession -------------------------------------------------------
/*
function openSession(sessionId){
  // Reset warm-up state
  clearInterval(wuTimerInterval);
  wuTimerSecs=0;wuTimerRunning=false;wuSelectedCardio='row';
  if(sessionId==='me-lower-sq'){openLowerSqSession();return;}
  var body=document.getElementById('session-body-content');body.innerHTML='';
  var hero=document.createElement('div');hero.className='session-hero';
  hero.innerHTML='<div class="sh-tag">Monday AM &middot; Lifting</div><div class="sh-name">ME Upper Pull</div><div class="sh-detail">Wide Grip Chins &middot; Dips &middot; Rows &middot; Shoulders &middot; Arms</div>'+(athlete&&athlete.notes?'<div class="sh-notes">Note: '+athlete.notes+'</div>':'');
  body.appendChild(hero);
  buildWarmupBlocks('upper-pull',body);
  ME_PULL_STRUCTURE.forEach(function(ex,i){
    body.appendChild(renderExBlock(ex));
    if(i<ME_PULL_STRUCTURE.length-1){
      var nextEx=ME_PULL_STRUCTURE[i+1];
      var upNext=document.createElement('div');
      upNext.style.cssText='padding:6px 20px;font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--text3);background:var(--bg2);border-bottom:1px solid var(--border);';
      upNext.innerHTML='Up next: <span style="color:var(--text2);">'+(nextEx.name||'Select exercise')+'</span>';
      body.appendChild(upNext);
    }
  });
  setTimeout(populatePullLoads,50);
  var notesBlock=document.createElement('div');notesBlock.className='session-notes-block';
  notesBlock.innerHTML='<div class="section-hdr">Session Notes</div><textarea class="session-notes-input" id="session-notes-field" rows="3" placeholder="How did it feel? Any modifications..."></textarea>';
  body.appendChild(notesBlock);
  var finBtn=document.createElement('button');finBtn.className='finish-btn';finBtn.textContent='Complete Session \u2713';
  finBtn.addEventListener('click',function(){
    if(confirm('Mark session as complete?')){
      logLiftSession('me-pull');
      navTo('today');
    }
  });
  body.appendChild(finBtn);
  document.getElementById('session-back-btn').onclick=function(){navTo('today');};
  supabaseStartSession('strength','ME Upper Pull','me-pull');
  showScreen('screen-session');
}
*/

// ---- openLowerSqSession ------------------------------------------------
/*
function openLowerSqSession() {
  clearInterval(wuTimerInterval);wuTimerSecs=0;wuTimerRunning=false;wuSelectedCardio='row';
  var body=document.getElementById('session-body-content');body.innerHTML='';
  var hero=document.createElement('div');hero.className='session-hero';
  hero.innerHTML='<div class="sh-tag">Tuesday AM - Lifting</div><div class="sh-name">ME Lower</div><div class="sh-detail">Back Squat / Pause Squat / Unilateral / Hamstrings / DE</div>'+(athlete&&athlete.notes?'<div class="sh-notes">Note: '+athlete.notes+'</div>':'');
  body.appendChild(hero);
  buildWarmupBlocks('lower-sq',body);
  ME_LOWER_SQ_STRUCTURE.forEach(function(ex){body.appendChild(renderExBlock(ex));});
  setTimeout(populateSqLoads,50);
  var notesBlock=document.createElement('div');notesBlock.className='session-notes-block';
  notesBlock.innerHTML='<div class="section-hdr">Session Notes</div><textarea class="session-notes-input" id="session-notes-field" rows="3" placeholder="How did it feel? PBs? Modifications..."></textarea>';
  body.appendChild(notesBlock);
  var finBtn=document.createElement('button');finBtn.className='finish-btn';finBtn.textContent='Complete Session';
  finBtn.addEventListener('click',function(){
    if(confirm('Mark session as complete?')){
      logLiftSession(sessionId);
      navTo('today');
    }
  });
  body.appendChild(finBtn);
  document.getElementById('session-back-btn').onclick=function(){navTo('today');};
  supabaseStartSession('strength','ME Lower','me-lower-sq');
  showScreen('screen-session');
}
*/

// ---- openCoreSession ---------------------------------------------------
/*
function openCoreSession(coreNum) {
  clearInterval(wuTimerInterval);wuTimerSecs=0;wuTimerRunning=false;wuSelectedCardio='row';
  coreNum = coreNum || 1;
  var coreData = CORE_SESSIONS[coreNum-1];
  var body = document.getElementById('session-body-content');
  body.innerHTML = '';

  // Hero
  var hero = document.createElement('div');
  hero.className = 'session-hero';
  hero.innerHTML = '<div class="sh-tag">Core Session - 20 min AMRAP</div>' +
    '<div class="sh-name">Core ' + coreNum + '</div>' +
    '<div class="sh-detail">Complete as many rounds as possible</div>';
  body.appendChild(hero);
  buildWarmupBlocks('core',body);

  // Timer block
  var timerBlock = document.createElement('div');
  timerBlock.style.cssText = 'padding:24px 20px;text-align:center;border-bottom:1px solid var(--border)';
  timerBlock.innerHTML =
    '<div style="font-family:var(--font-d);font-size:11px;letter-spacing:4px;color:var(--gold);text-transform:uppercase;margin-bottom:8px">AMRAP Timer</div>' +
    '<div id="core-timer-display" style="font-family:var(--font-d);font-size:80px;font-weight:900;color:var(--text);line-height:1">20:00</div>' +
    '<div style="display:flex;gap:10px;margin-top:16px;">' +
    '<button onclick="startCoreTimer()" style="flex:1;background:var(--gold);color:#000;font-family:var(--font-d);font-size:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:14px;border:none;border-radius:4px;cursor:pointer;">Start</button>' +
    '<button onclick="stopCoreTimer()" style="flex:1;background:var(--bg3);color:var(--text2);font-family:var(--font-d);font-size:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:14px;border:1px solid var(--border2);border-radius:4px;cursor:pointer;">Reset</button>' +
    '</div>';
  body.appendChild(timerBlock);

  // Core picker button
  var pickerBtn = document.createElement('div');
  pickerBtn.style.cssText = 'padding:12px 20px;border-bottom:1px solid var(--border)';
  pickerBtn.innerHTML = '<button onclick="openCoreModal()" style="width:100%;background:var(--bg3);border:1px dashed var(--border2);color:var(--text2);font-family:var(--font-d);font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;padding:12px;border-radius:4px;cursor:pointer;">Switch Core Session</button>';
  body.appendChild(pickerBtn);

  // Exercise cards
  var exSection = document.createElement('div');
  exSection.style.cssText = 'padding:20px';
  exSection.innerHTML = '<div style="font-family:var(--font-d);font-size:11px;font-weight:600;letter-spacing:4px;color:var(--gold);text-transform:uppercase;margin-bottom:14px;display:flex;align-items:center;gap:12px;">Exercises<span style="flex:1;height:1px;background:var(--border);display:block"></span></div>';

  coreData.exercises.forEach(function(ex, i) {
    var card = document.createElement('div');
    card.style.cssText = 'background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:16px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;';
    card.innerHTML =
      '<div>' +
        '<div style="font-family:var(--font-d);font-size:11px;letter-spacing:2px;color:var(--text3);text-transform:uppercase;margin-bottom:3px">Exercise ' + (i+1) + '</div>' +
        '<div style="font-family:var(--font-d);font-size:20px;font-weight:700;color:var(--text);text-transform:uppercase">' + ex.name + '</div>' +
      '</div>' +
      '<div style="text-align:right">' +
        '<div style="font-family:var(--font-d);font-size:22px;font-weight:900;color:var(--gold)">' + ex.reps + '</div>' +
        '<div style="font-family:var(--font-d);font-size:12px;color:var(--text2)">' + ex.load + '</div>' +
      '</div>';
    exSection.appendChild(card);
  });
  body.appendChild(exSection);

  // Round counter
  var roundBlock = document.createElement('div');
  roundBlock.style.cssText = 'padding:0 20px 20px';
  roundBlock.innerHTML =
    '<div style="font-family:var(--font-d);font-size:11px;font-weight:600;letter-spacing:4px;color:var(--gold);text-transform:uppercase;margin-bottom:14px;display:flex;align-items:center;gap:12px;">Rounds<span style="flex:1;height:1px;background:var(--border);display:block"></span></div>' +
    '<div style="display:flex;align-items:center;justify-content:center;gap:20px">' +
    '<button onclick="adjustRounds(-1)" style="width:52px;height:52px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text);font-size:24px;cursor:pointer;">-</button>' +
    '<div id="round-count" style="font-family:var(--font-d);font-size:64px;font-weight:900;color:var(--text);min-width:80px;text-align:center">0</div>' +
    '<button onclick="adjustRounds(1)" style="width:52px;height:52px;background:var(--gold);border:none;border-radius:4px;color:#000;font-size:24px;cursor:pointer;">+</button>' +
    '</div>';
  body.appendChild(roundBlock);

  // Notes + finish
  var notesBlock = document.createElement('div');
  notesBlock.className = 'session-notes-block';
  notesBlock.innerHTML = '<div class="section-hdr">Session Notes</div><textarea class="session-notes-input" rows="3" placeholder="Rounds completed, how it felt..."></textarea>';
  body.appendChild(notesBlock);

  var finBtn = document.createElement('button');
  finBtn.className = 'finish-btn';
  finBtn.textContent = 'Complete Session';
  finBtn.addEventListener('click', function(){
    if(confirm('Mark session as complete?')){
      stopCoreTimer();
      var roundEl=document.getElementById('round-count');
      var rounds=roundEl?parseInt(roundEl.textContent)||0:0;
      supabaseCompleteSession({total_reps:rounds,details:{session_id:'core',coreNum:coreNum,fullRounds:rounds}});
      navTo('today');
    }
  });
  body.appendChild(finBtn);

  document.getElementById('session-back-btn').onclick = function(){stopCoreTimer();navTo('today');};
  supabaseStartSession('core','Core '+coreNum,'core',{coreNum:coreNum});
  showScreen('screen-session');
}
*/

// ---- openKarenSession --------------------------------------------------
/*
function openKarenSession(){
  clearInterval(wuTimerInterval);wuTimerSecs=0;wuTimerRunning=false;wuSelectedCardio='row';
  var body=document.getElementById('session-body-content');body.innerHTML='';
  var hero=document.createElement('div');hero.className='session-hero';
  hero.innerHTML='<div class="sh-tag">Friday AM - Conditioning</div><div class="sh-name">Karen + Core</div><div class="sh-detail">150 Wall Balls @ 9kg AFAP, then Core AMRAP</div>';
  body.appendChild(hero);
  buildWarmupBlocks('crossfit',body);

  // Karen timer block
  var karenBlock=document.createElement('div');
  karenBlock.style.cssText='padding:24px 20px;border-bottom:1px solid var(--border);text-align:center';
  karenBlock.innerHTML=
    '<div style="font-family:var(--font-d);font-size:11px;letter-spacing:4px;color:var(--orange);text-transform:uppercase;margin-bottom:4px">Karen - AFAP</div>'+
    '<div style="font-family:var(--font-d);font-size:48px;font-weight:900;color:var(--text);line-height:1;margin-bottom:4px">150</div>'+
    '<div style="font-family:var(--font-d);font-size:18px;color:var(--text2);margin-bottom:16px">Wall Balls @ 9kg</div>'+
    '<div style="display:flex;gap:8px;margin-bottom:12px">'+
      '<button id="karen-start-btn" style="flex:1;background:var(--orange);color:#fff;font-family:var(--font-d);font-size:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:14px;border:none;border-radius:4px;cursor:pointer;">Start Timer</button>'+
      '<button id="karen-reset-btn" style="flex:0 0 80px;background:var(--bg3);color:var(--text2);font-family:var(--font-d);font-size:13px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:14px;border:1px solid var(--border2);border-radius:4px;cursor:pointer;">Reset</button>'+
    '</div>'+
    '<div id="karen-timer-display" style="font-family:var(--font-d);font-size:72px;font-weight:900;color:var(--gold);line-height:1">0:00</div>'+
    '<div style="margin-top:12px">'+
      '<div style="font-family:var(--font-d);font-size:11px;letter-spacing:3px;color:var(--text3);text-transform:uppercase;margin-bottom:6px">Reps completed</div>'+
      '<input type="number" id="karen-reps-input" class="field-input" placeholder="150" inputmode="numeric" style="text-align:center;font-size:28px;font-weight:700;">'+
    '</div>'+
    '<div id="karen-pb-note" style="font-size:13px;color:var(--text3);margin-top:8px"></div>';
  body.appendChild(karenBlock);

  // Show previous Karen time if logged
  var logs=JSON.parse(localStorage.getItem('phoenix_session_logs')||'[]');
  var karenLogs=logs.filter(function(l){return l.sessionId==='karen-core';});
  if(karenLogs.length){
    var lastKaren=karenLogs[karenLogs.length-1];
    if(lastKaren.karenTime){
      var pbNote=document.getElementById('karen-pb-note');
      if(pbNote) pbNote.textContent='Last time: '+lastKaren.karenTime;
    }
  }

  // Karen timer logic
  var karenInterval=null,karenStart=0,karenRunning=false;
  setTimeout(function(){
    var startBtn=document.getElementById('karen-start-btn');
    var resetBtn=document.getElementById('karen-reset-btn');
    var display=document.getElementById('karen-timer-display');
    if(startBtn) startBtn.addEventListener('click',function(){
      if(!karenRunning){
        karenRunning=true;
        startBtn.textContent='Stop';
        startBtn.style.background='var(--red)';
        requestWakeLock();
        // v4.9.118 FIX 3: count-in first, clock starts at 0:00 after GO!. FIX 1 + FIX 2: the
        // clock is derived from karenStart and repaints on unlock via the resync registry.
        showCountIn(function(){
          if(!karenRunning) return; // stopped / left during the count-in
          display=document.getElementById('karen-timer-display');
          if(!display) return;
          requestWakeLock();
          karenStart=_phxStampTimerStart();
          var paint=function(){
            var elapsed=_phxElapsedSince(karenStart);
            var m=Math.floor(elapsed/60),s=elapsed%60;
            if(display) display.textContent=m+':'+(s<10?'0':'')+s;
          };
          karenInterval=setInterval(paint,500);
          _phxRegisterTimer(paint);
          paint();
        });
      } else {
        _phxCancelCountIn();
        clearInterval(karenInterval);karenRunning=false;
        _phxUnregisterTimer();
        startBtn.textContent='Start Timer';
        startBtn.style.background='var(--orange)';
        releaseWakeLock();
      }
    });
    if(resetBtn) resetBtn.addEventListener('click',function(){
      _phxCancelCountIn();
      clearInterval(karenInterval);karenRunning=false;karenStart=0;
      _phxUnregisterTimer();
      releaseWakeLock();
      if(display) display.textContent='0:00';
      if(startBtn){startBtn.textContent='Start Timer';startBtn.style.background='var(--orange)';}
    });
  },0);

  // Core section
  var coreSection=document.createElement('div');
  coreSection.style.cssText='padding:20px';
  coreSection.innerHTML=
    '<div style="font-family:var(--font-d);font-size:11px;font-weight:600;letter-spacing:4px;color:var(--blue);text-transform:uppercase;margin-bottom:14px;display:flex;align-items:center;gap:12px;">Core Session<span style="flex:1;height:1px;background:var(--border);display:block"></span></div>'+
    '<button onclick="openCoreModal()" style="width:100%;background:var(--bg3);border:1px dashed var(--border2);color:var(--text2);font-family:var(--font-d);font-size:13px;font-weight:600;letter-spacing:2px;text-transform:uppercase;padding:14px;border-radius:4px;cursor:pointer;">Select + Start Core Session</button>';
  body.appendChild(coreSection);

  var notesBlock=document.createElement('div');notesBlock.className='session-notes-block';
  notesBlock.innerHTML='<div class="section-hdr">Session Notes</div><textarea class="session-notes-input" id="session-notes-field" rows="3" placeholder="Karen time, rounds on core, how it felt..."></textarea>';
  body.appendChild(notesBlock);

  var finBtn=document.createElement('button');finBtn.className='finish-btn';finBtn.textContent='Complete Session';
  finBtn.addEventListener('click',function(){
    if(confirm('Mark session as complete?')){
      var timerEl=document.getElementById('karen-timer-display');
      var repsEl=document.getElementById('karen-reps-input');
      var notesEl=document.getElementById('session-notes-field');
      var logs2=JSON.parse(localStorage.getItem('phoenix_session_logs')||'[]');
      logs2.push({
        date:new Date().toISOString(),sessionId:'karen-core',week:currentProgWeek||1,
        karenTime:timerEl?timerEl.textContent:'',
        karenReps:repsEl?repsEl.value:'150',
        notes:notesEl?notesEl.value:''
      });
      localStorage.setItem('phoenix_session_logs',JSON.stringify(logs2));
      var _karenReps=parseInt(repsEl?repsEl.value:0)||0;
      supabaseCompleteSession({total_reps:_karenReps,notes:notesEl?notesEl.value:'',details:{session_id:'karen-core',week:currentProgWeek||1,karenTime:timerEl?timerEl.textContent:'',karenReps:repsEl?repsEl.value:'150'}});
      _phxCancelCountIn();clearInterval(karenInterval);_phxUnregisterTimer();releaseWakeLock();
      navTo('today');
    }
  });
  body.appendChild(finBtn);
  document.getElementById('session-back-btn').onclick=function(){_phxCancelCountIn();clearInterval(karenInterval);_phxUnregisterTimer();releaseWakeLock();navTo('today');};
  supabaseStartSession('wod','Karen + Core','karen-core');
  showScreen('screen-session');
}
*/



/* ══════════════════════════════════════════════════════════════════════════
   NUTRITION CHECK-IN TAB — archived v4.9.221 (2026-08-22), CLAUDE.md rule 9.

   Unreachable, not broken. `_nutTabCheckin` had no caller: the nutrition tab
   router routes today / recipes / week / meals and never had a 'checkin' branch.
   Everything below is the transitive closure of that one orphan —
   `_nutWeeklyAssessment` was called ONLY by the renderer, and the two handler
   functions were bound ONLY by wiring inside the live `nutRenderScreen`, which
   ran on every nutrition render and found nothing, every time.

   NOT a capability loss. Weight and feeling logging live in the morning
   check-in card (`_phxOpenMorningCheckin`) and the weekly flow
   (`openWeeklyCheckin`), both live and both writing `weekly_checkins` /
   `_wciState`. Nothing outside this cluster ever read `ns.daily[date].feeling`,
   which is the only store this code wrote — verified before removal.
   ══════════════════════════════════════════════════════════════════════════ */

// ---- check-in wiring inside nutRenderScreen ----
  var saveCI = body.querySelector('#nut-save-checkin');
  if(saveCI) saveCI.addEventListener('click', nutSaveCheckin);
  _nutWireFeelingBtns();
  // Reset feeling selection to what was already saved today
  var _todayData = (nutGetState() && nutGetState().daily && nutGetState().daily[_nutToday()]) || {};
  _nutFeelingVal = _todayData.feeling || 0;
// ---- _nutTabCheckin + _nutFeelingVal + _nutWireFeelingBtns + nutSaveCheckin ----
function _nutTabCheckin(ns){
  var today   = _nutToday();
  var dayData = (ns.daily && ns.daily[today]) || {};
  var feeling = dayData.feeling || 0;
  var weight  = dayData.weight_kg || '';
  var feelingBtns = '';
  for(var i=1;i<=10;i++){
    var active = (feeling === i);
    feelingBtns += '<button data-feeling="' + i + '" style="width:32px;height:32px;border-radius:50%;border:1px solid ' + (active ? 'var(--gold)' : 'var(--border2)') + ';background:' + (active ? 'var(--gold)' : 'var(--bg2)') + ';color:' + (active ? '#000' : 'var(--text2)') + ';font-family:var(--font-d);font-size:12px;font-weight:700;cursor:pointer;touch-action:manipulation;">' + i + '</button>';
  }
  var h = '<div style="margin-bottom:20px;">';
  h += '<div style="font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--text3);margin-bottom:10px;">How are you feeling today?</div>';
  h += '<div id="nut-feeling-btns" style="display:flex;gap:6px;flex-wrap:wrap;">' + feelingBtns + '</div>';
  h += '<div style="font-size:10px;color:var(--text3);margin-top:6px;display:flex;justify-content:space-between;"><span>Low energy</span><span>Peak</span></div>';
  h += '</div>';
  h += '<div style="margin-bottom:20px;">';
  h += '<div style="font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--text3);margin-bottom:8px;">Weight</div>';
  h += '<div style="display:flex;align-items:center;gap:10px;">';
  h += '<input type="number" id="nut-weight-input" inputmode="decimal" step="0.1" placeholder="kg" value="' + weight + '" style="flex:1;padding:12px;background:var(--bg2);border:1px solid var(--border2);border-radius:var(--radius);color:var(--text);font-family:var(--font-d);font-size:18px;font-weight:700;text-align:center;outline:none;">';
  h += '<div style="font-size:13px;color:var(--text3);">kg</div>';
  h += '</div></div>';
  h += '<button id="nut-save-checkin" style="width:100%;padding:14px;background:var(--gold);border:none;border-radius:var(--radius);font-family:var(--font-d);font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:2px;color:#000;cursor:pointer;touch-action:manipulation;margin-bottom:20px;">Save Check-in</button>';
  if(dayData.feeling){ h += '<div style="text-align:center;margin-bottom:20px;font-size:11px;color:var(--text3);">Checked in ✔ Feeling: ' + dayData.feeling + '/10' + (dayData.weight_kg ? ' · ' + dayData.weight_kg + 'kg' : '') + '</div>'; }
  h += _nutWeeklyAssessment(ns);
  return h;
}

// Wires up feeling button taps in check-in tab
var _nutFeelingVal = 0;
function _nutWireFeelingBtns(){
  var container = document.getElementById('nut-feeling-btns');
  if(!container) return;
  container.querySelectorAll('[data-feeling]').forEach(function(btn){
    btn.addEventListener('click', function(){
      _nutFeelingVal = parseInt(btn.getAttribute('data-feeling'));
      container.querySelectorAll('[data-feeling]').forEach(function(b){
        var active = parseInt(b.getAttribute('data-feeling')) === _nutFeelingVal;
        b.style.background = active ? 'var(--gold)' : 'var(--bg2)';
        b.style.borderColor = active ? 'var(--gold)' : 'var(--border2)';
        b.style.color = active ? '#000' : 'var(--text2)';
      });
    });
  });
}

function nutSaveCheckin(){
  var ns = nutGetState();
  if(!ns) return;
  var today = _nutToday();
  if(!ns.daily) ns.daily = {};
  if(!ns.daily[today]) ns.daily[today] = { meals: [] };
  var feelingEl = document.getElementById('nut-feeling-btns');
  var weightEl  = document.getElementById('nut-weight-input');
  var feeling = _nutFeelingVal || (ns.daily[today].feeling || 0);
  var weight  = weightEl ? parseFloat(weightEl.value) || 0 : 0;
  if(feeling > 0) ns.daily[today].feeling = feeling;
  if(weight > 0)  ns.daily[today].weight_kg = weight;
  nutSaveState(ns);
  nutRenderScreen();
  if(typeof nutRenderTile === 'function') nutRenderTile();
}

// ---- _nutWeeklyAssessment ----
function _nutWeeklyAssessment(ns){
  if(!ns || !ns.daily) return '';
  var days = [];
  for(var i = 0; i < 14; i++){
    var d = new Date();
    d.setDate(d.getDate() - i);
    var dk = _phxLocalISO(d);
    var dd  = ns.daily[dk] || {};
    var tot = _nutDayTotals(dd);
    days.push({date:dk, weight:dd.weight_kg||null, kcal:tot.kcal, p:tot.protein_g, hasLog:tot.kcal>0});
  }
  var withWeight = days.filter(function(d){ return d.weight; });
  var withFood   = days.filter(function(d){ return d.hasLog; });
  if(withWeight.length < 2){
    return '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius);padding:16px;">' +
      '<div style="font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--text3);margin-bottom:8px;">Weekly Assessment</div>' +
      '<div style="font-size:12px;color:var(--text3);line-height:1.5;">Log your weight on at least 2 separate days to see your trend assessment.</div></div>';
  }
  var newest   = withWeight[0];
  var oldest   = withWeight[withWeight.length-1];
  var wDelta   = Math.round((newest.weight - oldest.weight) * 10) / 10;
  var daysSpan = withWeight.length;
  var avgKcal  = withFood.length ? Math.round(withFood.reduce(function(a,d){ return a+d.kcal; },0) / withFood.length) : 0;
  var tgtKcal  = (ns.targets && ns.targets.kcal) || 0;
  var tgtProt  = (ns.targets && ns.targets.protein_g) || 0;
  var daysHitP = withFood.filter(function(d){ return d.p >= tgtProt * 0.9; }).length;
  var goal     = ns.goal || 'maintenance';
  var verdict  = '', vColor = 'var(--text3)';
  if(goal === 'fat_loss'){
    if(wDelta <= -0.2 && wDelta >= -1.5){ verdict = 'On track — steady weight loss'; vColor = '#4CAF50'; }
    else if(wDelta > 0.2){               verdict = 'Weight trending up — review daily intake'; vColor = 'var(--gold)'; }
    else if(wDelta < -1.5){              verdict = 'Dropping fast — slight increase helps muscle retention'; vColor = 'var(--gold)'; }
    else {                               verdict = 'Weight stable — small deficit may be needed'; vColor = 'var(--text3)'; }
  } else if(goal === 'hypertrophy'){
    if(wDelta >= 0.1 && wDelta <= 1.0){ verdict = 'On track — healthy gaining rate'; vColor = '#4CAF50'; }
    else if(wDelta < 0){                verdict = 'Weight dropping — eat more to support growth'; vColor = 'var(--gold)'; }
    else if(wDelta > 1.0){              verdict = 'Gaining fast — watch the rate for lean gains'; vColor = 'var(--gold)'; }
    else {                              verdict = 'Weight stable — slight calorie increase may help'; vColor = 'var(--text3)'; }
  } else if(goal === 'strength'){
    if(Math.abs(wDelta) <= 0.5){ verdict = 'Weight stable — good for strength phase'; vColor = '#4CAF50'; }
    else if(wDelta > 0.5){       verdict = 'Gaining — keep an eye on the rate'; vColor = 'var(--text3)'; }
    else {                       verdict = 'Losing — ensure enough calories for recovery'; vColor = 'var(--gold)'; }
  } else {
    if(Math.abs(wDelta) <= 0.3){ verdict = 'Maintaining well'; vColor = '#4CAF50'; }
    else {                       verdict = 'Weight moving — adjust intake to maintain'; vColor = 'var(--gold)'; }
  }
  var wArrow = wDelta > 0.1 ? '↑' : wDelta < -0.1 ? '↓' : '→';
  var wColor = goal === 'fat_loss' ? (wDelta < 0 ? '#4CAF50' : 'var(--gold)') :
               goal === 'hypertrophy' ? (wDelta > 0 ? '#4CAF50' : 'var(--gold)') : 'var(--text)';
  var kcalDiff = avgKcal - tgtKcal;
  // Mini weight sparkline
  var chartDays = days.slice(0,7).reverse();
  var wVals  = chartDays.map(function(d){ return d.weight; }).filter(Boolean);
  var minW   = wVals.length ? Math.min.apply(null,wVals) - 0.3 : 0;
  var maxW   = wVals.length ? Math.max.apply(null,wVals) + 0.3 : 1;
  var chartH = 36;
  var chartBars = chartDays.map(function(d){
    var dayLbl = new Date(d.date + 'T12:00:00').toLocaleDateString('en-AU',{weekday:'narrow'});
    if(!d.weight) return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;height:' + (chartH+18) + 'px;"><div style="height:' + chartH + 'px;"></div><div style="font-size:8px;color:var(--border2);">' + dayLbl + '</div></div>';
    var pct = maxW > minW ? (d.weight - minW) / (maxW - minW) : 0.5;
    var bH  = Math.max(4, Math.round(pct * chartH));
    return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;height:' + (chartH+18) + 'px;">' +
      '<div style="font-size:7px;color:var(--text3);">' + d.weight + '</div>' +
      '<div style="width:80%;max-width:18px;height:' + bH + 'px;background:var(--gold);border-radius:2px 2px 0 0;"></div>' +
      '<div style="font-size:8px;color:var(--text3);">' + dayLbl + '</div>' +
      '</div>';
  }).join('');
  var h = '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius);padding:16px;">';
  h += '<div style="font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--text3);margin-bottom:14px;">Weekly Assessment</div>';
  h += '<div style="display:flex;gap:8px;margin-bottom:14px;">';
  h += '<div style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:10px;text-align:center;">' +
    '<div style="font-family:var(--font-d);font-size:18px;font-weight:900;color:' + wColor + ';">' + wArrow + ' ' + Math.abs(wDelta) + 'kg</div>' +
    '<div style="font-size:10px;color:var(--text3);margin-top:2px;">' + daysSpan + '-day weight</div></div>';
  h += '<div style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:10px;text-align:center;">' +
    '<div style="font-family:var(--font-d);font-size:18px;font-weight:900;color:' + (Math.abs(kcalDiff)<100 ? '#4CAF50' : 'var(--gold)') + ';">' + (avgKcal||'—') + '</div>' +
    '<div style="font-size:10px;color:var(--text3);margin-top:2px;">avg kcal &middot; tgt ' + tgtKcal + '</div></div>';
  h += '<div style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:10px;text-align:center;">' +
    '<div style="font-family:var(--font-d);font-size:18px;font-weight:900;color:' + (daysHitP>=5 ? '#4CAF50' : 'var(--gold)') + ';">' + daysHitP + '/' + (withFood.length||7) + '</div>' +
    '<div style="font-size:10px;color:var(--text3);margin-top:2px;">days hit protein</div></div>';
  h += '</div>';
  if(wVals.length >= 3) h += '<div style="display:flex;align-items:flex-end;gap:3px;margin-bottom:14px;padding:8px;background:var(--bg3);border-radius:var(--radius);">' + chartBars + '</div>';
  h += '<div style="background:var(--bg3);border-left:3px solid ' + vColor + ';border-radius:0 var(--radius) var(--radius) 0;padding:10px 12px;">';
  h += '<div style="font-size:12px;color:' + vColor + ';font-weight:600;">' + verdict + '</div>';
  if(kcalDiff !== 0 && avgKcal > 0) h += '<div style="font-size:11px;color:var(--text3);margin-top:4px;">Avg intake ' + Math.abs(kcalDiff) + ' kcal ' + (kcalDiff > 0 ? 'above' : 'below') + ' target</div>';
  h += '</div></div>';
  return h;
}



// ═══════════════════════════════════════════════════════════════════════════
// ARCHIVED v4.9.310 — the two week-level nutrition cards the restructure retired
//
// Jon: "Remove 'Evening Meals' as a week-level picker (the per-day dinner
// selector is redundant now that he's editing at day/meal level)" and "Remove
// everything else that isn't those three sections."
//
// _nutProgWeekPickerCard was a WEEK-level control for ONE meal, built when
// dinner was the only choosable thing. Every meal is now editable per day from
// _nutProgDayPlanCard, so keeping it would have been a second control for one
// setting — which is how two controls drift apart.
//
// _nutProgWeekAheadCard was the seven-row kcal/blocks table at the top of the
// review scroll. The day plan shows the same figures per day, on the rows he
// taps to edit, so the table repeated them a screen earlier.
//
// Kept here rather than deleted because both are complete, working renderers: if
// the day plan turns out to be worse for planning a week at a glance, the week
// table is a paste away.
// ═══════════════════════════════════════════════════════════════════════════


// The week ahead, day by day. On setup day there is no plan to EAT yet, so
// "what am I eating this week" has to be answerable somewhere other than Today.
function _nutProgWeekAheadCard(week){
  var days = _nutProgWeekDates(week);
  if(!days) return '';
  var h = '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:14px 15px;margin-bottom:14px;">' +
    '<div style="font-family:var(--font-d);font-size:12px;font-weight:900;letter-spacing:2px;text-transform:uppercase;color:var(--gold);">The week ahead</div>';
  days.forEach(function(d){
    var t = nutProgTargetsOn(d);
    if(!t) return;
    var dt = _nutProgDate(d);
    var nm = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dt.getDay()];
    h += '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:7px 0;border-bottom:1px solid var(--border);font-size:12px;">' +
      '<div style="min-width:0;"><span style="font-weight:700;">' + nm + '</span>' +
        '<span style="color:var(--text3);"> ' + d.slice(8) + '/' + d.slice(5,7) + '</span>' +
        '<span style="font-size:10px;color:var(--text3);"> &middot; ' + (t.sessions.length ? t.sessions.join(' + ') : 'rest') + '</span></div>' +
      '<div style="white-space:nowrap;color:var(--text3);font-size:11px;">' +
        t.total.kcal + ' kcal &middot; <span style="color:var(--gold);">' + t.blocks + ' blk</span></div></div>';
  });
  h += '<div style="font-size:10px;color:var(--text3);margin-top:8px;line-height:1.5;">Lift days eat one block less &mdash; the intra drink carries it.</div></div>';
  return h;
}



function _nutProgWeekPickerCard(week){
  var days = _nutProgWeekDates(week);
  if(!days) return '';
  var h = '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:14px 15px;margin-bottom:14px;">' +
    '<div style="font-family:var(--font-d);font-size:12px;font-weight:900;letter-spacing:2px;text-transform:uppercase;color:var(--gold);">Evening meals</div>' +
    '<div style="font-size:10px;color:var(--text3);margin-top:2px;">Set each night before you shop &mdash; the list follows these</div>';
  days.forEach(function(d){
    var t = nutProgTargetsOn(d);
    if(!t) return;
    var pick = nutProgNightlyOn(d);
    var pr = _nutProgNightlyOpt('dinner_protein', pick.dinner_protein) || _nutProgNightlyBase('dinner_protein');
    var vg = _nutProgNightlyOpt('dinner_veg', pick.dinner_veg) || _nutProgNightlyBase('dinner_veg');
    var dt = _nutProgDate(d);
    var nm = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dt.getDay()];
    h += '<div data-prog-night-day="' + d + '" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--border);cursor:pointer;touch-action:manipulation;">' +
      '<div style="min-width:0;">' +
        '<div style="font-size:12px;font-weight:700;">' + nm + ' <span style="color:var(--text3);font-weight:400;">' + d.slice(8) + '/' + d.slice(5,7) + '</span></div>' +
        '<div style="font-size:11px;color:var(--gold);margin-top:1px;">' + pr.n + ' ' + pr.g + ' g' +
          '<span style="color:var(--text3);"> &middot; ' + vg.n + '</span></div>' +
        '<div style="font-size:10px;color:var(--text3);margin-top:2px;">' + _nutProgGrainLine(d) + '</div>' +
      '</div>' +
      '<div style="font-size:16px;color:var(--text3);flex-shrink:0;">&rsaquo;</div></div>';
  });
  h += '<div style="font-size:10px;color:var(--text3);margin-top:9px;line-height:1.5;">Each serve is sized to land the same protein, so the weight changes with the choice. The oil moves to hold the fat.</div></div>';
  return h;
}



// ─────────────────────────────────────────────────────────────────────────────
// REMOVED v4.9.332 — the hamburger notification dot.
//
// Jon asked for it gone twice. The first time (v4.9.314) it was left in place because
// his stated reason was false: he called it "leftover from the old AI programme" and it
// was actually the WEEKLY CHECK-IN reminder — shown only on athlete.fqCheckInDay when
// that week's check-in had not been submitted. He was told that, and asked again, so it
// went. The menu itself stayed: it is the only route to Nutrition, Peptides, Records,
// the training calendar and the standalone timer.
//
// The markup removed with it: `#hamburger-dot` (Today header), `#hamburger-dot-records`
// (Records header, which nothing ever updated — only the Today one was written), and the
// CSS rule. CHECK_IN_DAYS and _phxCheckInDayIndex were NOT removed; three other callers
// use them.
window._phxUpdateHamburgerDot = function(){
  try {
    var b = _phxBrisbaneNow();
    var isCheckInDay = b.date.getDay() === _phxCheckInDayIndex();
    var weekStart = _phxBrisbaneMondayISO();
    var checkinDone = localStorage.getItem('phoenix_weekly_checkin_done_' + weekStart);
    var dot = document.getElementById('hamburger-dot');
    if(dot) dot.style.display = (isCheckInDay && !checkinDone) ? 'block' : 'none';
  } catch(_e){}
};


// ── Archived v4.9.374 — single box-height box per exercise (v4.9.371/.372). Replaced by a
// per-set inches column: Jon builds the height set to set.
// v4.9.371 — Jon 4 Nov: "always have in measure on all box jumps". Any exercise or
// conditioning part whose name says Box Jump gets a box-height box, prefilled
// v4.9.372 — in INCHES, not cm: "the boxes are measured that way". Key is _box_in;
// any _box_cm value from the 20 minutes .371 was live is deliberately not carried.
// from the last height used. Matched by NAME so it holds for every programme,
// present and future. Kept in blab records[name+'_box_in'], so it mirrors.
window._phxBoxInGet = function(name){
  try { var r = ((window.blabGetState && window.blabGetState()) || {}).records || {}; return r[name + '_box_in'] || ''; } catch(_e){ return ''; }
};
window._phxBoxInSet = function(name, cm){
  try { var s = window.blabGetState(); if(!s) return false; if(!s.records) s.records = {};
        var v = parseFloat(cm); if(v > 0) s.records[name + '_box_in'] = v; else delete s.records[name + '_box_in'];
        window.blabSaveState(s); return true; } catch(_e){ return false; }
};
window._phxBoxInHTML = function(name){
  if(!/box jump/i.test(String(name || ''))) return '';
  var v = window._phxBoxInGet(name);
  var safe = String(name).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return '<div style="display:flex;align-items:center;gap:8px;margin-top:10px;">' +
    '<div style="flex:1;font-size:12px;color:var(--text3);">Box height</div>' +
    '<input data-box-in="' + safe + '" type="number" inputmode="decimal" value="' + v + '" placeholder="&ndash;" ' +
      'style="width:76px;padding:10px 6px;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:var(--font-d);font-size:17px;font-weight:700;text-align:center;outline:none;">' +
    '<span style="font-size:11px;color:var(--text3);">in</span></div>';
};
if(typeof document !== 'undefined' && document.addEventListener){
  document.addEventListener('input', function(e){
    var t = e && e.target;
    if(t && t.getAttribute && t.getAttribute('data-box-in') !== null) window._phxBoxInSet(t.getAttribute('data-box-in'), t.value);
  });
}

// ── archived v4.9.399 — Nutrition v2 'coming next' placeholder; every tab (plan/library/recipes/shop) is now built ──
function _nut2ComingCard(tab){
  var what = { plan: ['Stage 3', 'Days built to your feeds and times, meals from foods and recipes, the macro counter against your cut targets.'],
               recipes: ['Stage 2', 'Recipes from the library — "makes N serves" (pancakes) or "batch by weight" (a 400 g sauce, grams per meal).'],
               shop: ['Stage 5', 'Tick the days, get the raw quantities to buy.'] }[tab] || ['', ''];
  return '<div style="padding:18px;border:1px solid var(--border);border-radius:12px;background:var(--bg2);">' +
    '<div style="font-family:var(--font-d);font-size:11px;letter-spacing:2px;color:var(--gold);text-transform:uppercase;margin-bottom:6px;">Coming next &middot; ' + what[0] + '</div>' +
    '<div style="font-size:14px;color:var(--text2);line-height:1.5;">' + what[1] + '</div></div>';
}


// ═══ v4.9.477 — one-off seeds and repairs of the 2026 Draft block (Jon, 31 Dec: remove the old plans' code) ═══
// One-shot, Jon 24 Nov: what he asked for, done with the feature above — testing pushed back 2 weeks,
// this week's Speed Lower on Saturday (28 Nov) and the Saturday session (now Speed Upper) on Sunday,
// and the Field Combine kept out of the block (his 18 Nov choice; calf mode no longer covers its new
// date). His account only, once. Archive after 13 Dec.
window._draftPush1124 = function(){
  try {
    var uid = currentSession && currentSession.user && currentSession.user.id;
    if(uid !== 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e') return false;
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || !s.draft || s.draft.push1124) return false;
    if(_phxLocalISO() > '2026-11-28') return false;
    s.draft.push1124 = true; s.draft.combineOff = true; window.blabSaveState(s);
    var r = window.draftPushTests(2);
    var cal = window.blabCalGet();
    var e5 = cal.sessions.filter(function(e){ return e && e.blabWeek === 5 && e.blabDay === 5 && e.status !== 'completed'; })[0];
    var e6 = cal.sessions.filter(function(e){ return e && e.blabWeek === 5 && e.blabDay === 6 && e.status !== 'completed'; })[0];
    if(e5 && e6 && e5.scheduledDate === '2026-11-28' && e6.scheduledDate === '2026-11-29'){
      e5.scheduledDate = '2026-11-29'; e6.scheduledDate = '2026-11-28'; window.blabCalSave(cal);
    }
    if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return !!(r && r.ok);
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.push1124', _e, {}); return false; }
};

// v4.9.460 — Jon only, once. The 15/15 ramp starts the calendar week holding Mon 7 Dec at 2 x 8.
window._draftRamp1202 = function(){
  try {
    var uid = currentSession && currentSession.user && currentSession.user.id;
    if(uid !== 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e') return false;
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || !s.draft || s.draft.ramp1515 || s.draft.ramp1202) return false;
    var cal = window.blabCalGet(), w = 0;
    ((cal && cal.sessions) || []).forEach(function(e){ if(e && e.blabWeek && e.scheduledDate <= '2026-12-07' && e.blabWeek > w) w = e.blabWeek; });
    if(!w) return false;
    s.draft.ramp1202 = true; s.draft.ramp1515 = { from: w, start: 8 }; window.blabSaveState(s);
    return true;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.ramp1202', _e, {}); return false; }
};

// v4.9.461 — Jon only, once, today (6 Dec): a custom injury doing just that, for this calendar week. He
// can extend it, end it, or make his own the same way: Programme > Adjust Plan > + Custom injury.
window._draftGrip1206 = function(){
  try {
    var uid = currentSession && currentSession.user && currentSession.user.id;
    if(uid !== 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e') return false;
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || !s.draft || s.draft.grip1206) return false;
    if(_phxLocalISO() > '2026-12-06') return false;
    s.draft.grip1206 = true; window.blabSaveState(s);
    var r = window.draftAddCustomInjury({ name: 'Pec / shoulder (wide grip)', blocks: ['grip_w'], weeks: 1 });
    if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return !!(r && r.ok);
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.grip1206', _e, {}); return false; }
};

// v4.9.462 — Jon only, once (13 Dec, flies Sat 19, new block from 3 Jan). His words: "carry session
// tomorrow maybe with something small added for core ... the Tuesday upper max, Wednesday another wod/core,
// Thursday lower max, Friday upper speed then fly Saturday ... maybe 3-5 optional lift days that can do
// between Xmas and new year". He chose: Atlas, retests DROPPED, full gym over Christmas.
// Every unfinished Draft session from Mon 14 Dec on is replaced by exactly that plan.
window._draftWeek1214 = function(){
  try {
    var uid = currentSession && currentSession.user && currentSession.user.id;
    if(uid !== 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e') return false;
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || !s.draft || s.draft.week1214) return false;
    if(_phxLocalISO() > '2026-12-14') return false;
    var cal = window.blabCalGet(); if(!cal || !Array.isArray(cal.sessions)) return false;
    var FROM = '2026-12-14', wk = 0;
    cal.sessions.forEach(function(e){ if(e && e.blabWeek && e.scheduledDate >= FROM && e.scheduledDate <= '2026-12-20' && !wk) wk = e.blabWeek; });
    if(!wk) wk = 8;
    var used = {}; cal.sessions.forEach(function(e){ if(e && e.status === 'completed') used[e.blabWeek + ':' + e.blabDay] = true; });
    var dropped = [];
    cal.sessions = cal.sessions.filter(function(e){
      var keep = !e || e.custom || e.status === 'completed' || !(e.scheduledDate >= FROM);
      if(!keep) dropped.push(e.blabWeek + ':' + e.blabDay);
      return keep;
    });
    var add = function(w, d, date, extra){ if(used[w + ':' + d]) return; cal.sessions.push(Object.assign({ blabWeek: w, blabDay: d, scheduledDate: date, status: 'pending' }, extra || {})); };
    add(wk, 2, '2026-12-15'); add(wk, 4, '2026-12-17'); add(wk, 5, '2026-12-18');
    var X = { optional: true, eyebrow: 'CHRISTMAS \u00b7 OPTIONAL' };
    add(wk + 1, 2, '2026-12-26', X); add(wk + 2, 4, '2026-12-28', X); add(wk + 2, 5, '2026-12-29', X); add(wk + 2, 6, '2026-12-31', X);
    cal.customs = (cal.customs || []).filter(function(c){ return !c || !c.draft || c.status === 'completed' || !(c.scheduledDate >= FROM); });
    [['2026-12-14', 'WOD', 'titan-atlas', 'Atlas'], ['2026-12-14', 'CORE', 'core-mini', 'C1 \u2014 Core Mini (10 min)'],
     ['2026-12-16', 'WOD', 'wod-ragnar', 'Ragnar'], ['2026-12-16', 'CORE', 'core-mini', 'C1 \u2014 Core Mini (10 min)']].forEach(function(c){
      var id = 'jon1214-' + c[0] + '-' + c[2];
      if(!cal.customs.some(function(x){ return x && x.id === id; })) cal.customs.push({ id: id, cat: c[1], libId: c[2], label: c[3], scheduledDate: c[0], status: 'pending' });
    });
    s.draft.week1214 = true; s.draft.noTests = true;
    // the plan's own slots it does not use stay out of the "to schedule" queue (draftGetSessionData -> null)
    s.draft.dropped = dropped.filter(function(k){ return !cal.sessions.some(function(e){ return e && !e.custom && (e.blabWeek + ':' + e.blabDay) === k; }); });
    if(!Array.isArray(s.draft.changes)) s.draft.changes = [];
    s.draft.changes.push({ date: _phxLocalISO(), text: 'Retests dropped; last week set (Atlas, Upper Max, Ragnar, Lower Max, Speed Upper); 4 optional Christmas lift days' });
    window.blabSaveState(s);
    window.blabCalSave(cal);
    if(typeof window._blabCalRender === 'function') try { window._blabCalRender(); } catch(_c){}
    if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return true;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.week1214', _e, {}); return false; }
};

// v4.9.469 — Jon only, once. Hybrid A Tue 22, B Thu 24, C Sun 27 Dec. The optional Sat 26 Upper Max is
// replaced (Sunday's session takes its place); the optional 28 / 29 / 31 days stay.
window._draftHybrid1222 = function(){
  try {
    var uid = currentSession && currentSession.user && currentSession.user.id;
    if(uid !== 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e') return false;
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || !s.draft || s.draft.hybrid1222) return false;
    if(_phxLocalISO() > '2026-12-27') return false;
    var cal = window.blabCalGet(); if(!cal || !Array.isArray(cal.sessions)) return false;
    var wk = 0;
    cal.sessions.forEach(function(e){ if(e && e.scheduledDate === '2026-12-26' && e.optional) wk = e.blabWeek; });
    if(!wk) cal.sessions.forEach(function(e){ if(e && e.blabWeek && e.scheduledDate <= '2026-12-20' && e.blabWeek >= wk) wk = e.blabWeek + 1; });
    if(!wk) return false;
    cal.sessions = cal.sessions.filter(function(e){ return !(e && !e.custom && e.optional && e.scheduledDate === '2026-12-26' && e.status !== 'completed'); });
    [[7, '2026-12-22'], [8, '2026-12-24'], [9, '2026-12-27']].forEach(function(x){
      if(!cal.sessions.some(function(e){ return e && e.blabWeek === wk && e.blabDay === x[0]; }))
        cal.sessions.push({ blabWeek: wk, blabDay: x[0], scheduledDate: x[1], status: 'pending', eyebrow: 'CHRISTMAS \u00b7 HYBRID' });
    });
    s.draft.hybrid1222 = true;
    if(!Array.isArray(s.draft.changes)) s.draft.changes = [];
    s.draft.changes.push({ date: _phxLocalISO(), text: 'Hybrid total body: A Tue 22, B Thu 24, C Sun 27 Dec' });
    window.blabSaveState(s);
    window.blabCalSave(cal);
    if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return true;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.hybrid1222', _e, {}); return false; }
};

// v4.9.474 — Jon only, once. New hybrids D Tue 29, E Thu 31, F Sat 2 Jan replace the optional Christmas days
// still pending from 28 Dec on (he chose "New hybrid sessions" and "Tue 29, Thu 31, Sat 2").
window._draftHybrid1229 = function(){
  try {
    var uid = currentSession && currentSession.user && currentSession.user.id;
    if(uid !== 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e') return false;
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || !s.draft || s.draft.hybrid1229) return false;
    if(_phxLocalISO() > '2027-01-02') return false;
    var cal = window.blabCalGet(); if(!cal || !Array.isArray(cal.sessions)) return false;
    var wk = 0;
    cal.sessions.forEach(function(e){ if(e && e.blabWeek && e.scheduledDate <= '2026-12-27' && e.blabWeek > wk) wk = e.blabWeek; });
    if(!wk) return false;
    wk = wk + 1;
    cal.sessions = cal.sessions.filter(function(e){ return !(e && !e.custom && e.optional && e.status !== 'completed' && e.scheduledDate >= '2026-12-28'); });
    [[10, '2026-12-29'], [11, '2026-12-31'], [12, '2027-01-02']].forEach(function(x){
      if(!cal.sessions.some(function(e){ return e && e.blabWeek === wk && e.blabDay === x[0]; }))
        cal.sessions.push({ blabWeek: wk, blabDay: x[0], scheduledDate: x[1], status: 'pending', eyebrow: 'NEW YEAR \u00b7 HYBRID' });
    });
    s.draft.hybrid1229 = true;
    if(!Array.isArray(s.draft.changes)) s.draft.changes = [];
    s.draft.changes.push({ date: _phxLocalISO(), text: 'New hybrids: D Tue 29, E Thu 31, F Sat 2 Jan' });
    window.blabSaveState(s);
    window.blabCalSave(cal);
    if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return true;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.hybrid1229', _e, {}); return false; }
};

// One-shot: the bike he skipped today (W4 D4, Thu 19 Nov) onto Speed Lower (W4 D6). Archive after 22 Nov.
window._draftCarry1119 = function(){
  try {
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || s.draftCarry1119) return false;
    if(_phxLocalISO() > '2026-11-22') return false;
    s.draftCarry1119 = true; window.blabSaveState(s);
    window.draftCarryAdd(4, 4, 'Assault Bike Sprint', 4, 6);
    return true;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.carry1119', _e, {}); return false; }
};

// v4.9.382 — ONE-OFF REPAIR, Jon 7 Nov: "It's marked wrong session as complete". The
// relaunch reopened Speed Upper in place of Field Tests and he completed it. Undo exactly
// that completion — the 7 Nov log entry for week 2 day 5, last_completed_day back to the
// previous day, the calendar tick — and, if today's field results are saved, finish the
// field-test session properly. Runs once; only on 7 Nov's data.
window._draftRepairSat7 = function(){
  try {
    var s = window.blabGetState(); if(!s || s.programme !== 'draft') return false;
    var flag = 'phx_fix_sat7_' + ((typeof currentSession !== 'undefined' && currentSession && currentSession.user && currentSession.user.id) || 'x');
    if(localStorage.getItem(flag) === 'done') return false;
    var changed = false;
    var isSat7 = function(iso){ try { return _phxLocalISO(new Date(iso)) === '2026-11-07'; } catch(_e){ return false; } };
    var log = Array.isArray(s.log) ? s.log : [];
    var hit = -1;
    for(var i = log.length - 1; i >= 0; i--){ if(log[i] && log[i].week === 2 && log[i].day === 5 && isSat7(log[i].date)){ hit = i; break; } }
    if(hit >= 0 && s.week === 2 && s.last_completed_day === 5){
      log.splice(hit, 1);
      var prev = 0;
      for(var j = log.length - 1; j >= 0; j--){ if(log[j] && log[j].week === 2){ prev = log[j].day; break; } }
      s.last_completed_day = prev;
      window.blabSaveState(s);
      changed = true;
      var cal = window.blabCalGet();
      if(cal && Array.isArray(cal.sessions)){
        cal.sessions.forEach(function(e){ if(e && e.blabWeek === 2 && e.blabDay === 5 && e.status === 'completed'){ e.status = 'pending'; delete e.completedDate; delete e.completedAt; } });
        window.blabCalSave(cal);
      }
    }
    var R = (window.blabGetState() || {}).records || {};
    var anyField = _DRAFT_FIELD_NAMES.some(function(nm){ return R[nm + '_result'] && R[nm + '_result_date'] === '2026-11-07'; });
    if(anyField && _phxLocalISO() === '2026-11-07' && !(typeof _blabCustomDoneToday === 'function' && _blabCustomDoneToday('draft-field-tests'))){
      var n = window.draftFieldResultsToTests();
      var note = _DRAFT_FIELD_NAMES.map(function(nm){ var v = R[nm + '_result']; return (v && R[nm + '_result_date'] === '2026-11-07') ? nm.replace(/ \(.*\)/, '') + ' ' + v : null; }).filter(Boolean).join(' \u00b7 ');
      if(typeof _phxSaveScore === 'function') _phxSaveScore({ id:'draft-field-tests', name:'Field Tests', cat:'TEST', scoreType:'done' }, n, note);
      changed = true;
    }
    localStorage.setItem(flag, 'done');
    if(changed && typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return changed;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.repairSat7', _e, {}); return false; }
};

// v4.9.390 — ONE-OFF RESCHEDULE, Jon 9 Nov: "I didn't do Sunday or Monday sessions need
// to move the bronco to Wednesday morning and miss that lower speed to just start week 2".
//   Sun 8 Nov  Speed Lower (W2 D6)       -> skipped
//   Mon 9 Nov  Bronco (W3 D1)            -> moved to Wed 11 Nov
//   Wed 11 Nov Sprint / Power (W3 D3)    -> skipped (the Bronco takes Wednesday)
// Only touches those three entries, only while still pending, only up to 11 Nov.
// Progression is unaffected: the programme week is date-driven (draftCurrentWeek).
window._draftReschedule1109 = function(){
  try {
    var s = window.blabGetState(); if(!s || s.programme !== 'draft') return false;
    var today = _phxLocalISO(); if(today > '2026-11-11') return false;
    var cal = window.blabCalGet(); if(!cal || !Array.isArray(cal.sessions)) return false;
    var changed = false;
    var find = function(w, d, iso){ return cal.sessions.filter(function(e){ return e && e.blabWeek === w && e.blabDay === d && e.scheduledDate === iso && e.status !== 'completed'; })[0]; };
    var sun = find(2, 6, '2026-11-08'); if(sun && sun.status !== 'skipped'){ sun.status = 'skipped'; changed = true; }
    var wed = find(3, 3, '2026-11-11'); if(wed && wed.status !== 'skipped'){ wed.status = 'skipped'; changed = true; }
    var mon = find(3, 1, '2026-11-09'); if(mon){ mon.scheduledDate = '2026-11-11'; if(mon.status === 'skipped') mon.status = 'pending'; changed = true; }
    if(changed){ window.blabCalSave(cal); if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){} }
    return changed;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.reschedule1109', _e, {}); return false; }
};

// v4.9.436 — ONE-SHOT, Jon 18 Nov (calf): weeks 4-6 of the Draft block run calf-safe (see _draftCalfOn).
// Seeds the flag once; it lives in blab state (cloud-mirrored), so a reinstall keeps it. Never re-seeds
// after it has run, so clearing s.draftCalf later turns calf mode off for good. Archive after 9 Dec.
window._draftCalf1118 = function(){
  try {
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || s.draftCalfSeeded) return false;
    var d = _phxLocalISO(); if(d < '2026-11-18' || d > '2026-12-09') return false;
    s.draftCalf = { fromWeek: 4, toWeek: 6, set: d };
    s.draftCalfSeeded = true;
    window.blabSaveState(s);
    if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return true;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.calf1118', _e, {}); return false; }
};

// v4.9.426 — ONE-OFF RESCHEDULE, Jon 15 Nov: "missed Sunday and Monday due to calf and resting -
// want to push Monday to Wednesday and Wednesday to Friday this week".
//   Sun 15 Nov  Speed Lower (W3 D6) + Hammerfall WOD   -> skipped
//   Mon 16 Nov  Conditioning (W4 D1)                    -> Wed 18 Nov
//   Wed 18 Nov  Sprint & Power (W4 D3)                  -> Fri 20 Nov
// Only entries still pending on their original date; nothing after 20 Nov. Archive after 20 Nov.
window._draftReschedule1115 = function(){
  try {
    var s = window.blabGetState(); if(!s || s.programme !== 'draft') return false;
    if(_phxLocalISO() > '2026-11-20') return false;
    var cal = window.blabCalGet(); if(!cal || !Array.isArray(cal.sessions)) return false;
    var changed = false;
    var find = function(w, d, iso){ return cal.sessions.filter(function(e){ return e && e.blabWeek === w && e.blabDay === d && e.scheduledDate === iso && e.status !== 'completed'; })[0]; };
    var sun = find(3, 6, '2026-11-15'); if(sun && sun.status !== 'skipped'){ sun.status = 'skipped'; changed = true; }
    (cal.customs || []).forEach(function(c){ if(c && c.scheduledDate === '2026-11-15' && c.libId === 'wod-hammerfall' && c.status !== 'completed' && c.status !== 'skipped'){ c.status = 'skipped'; changed = true; } });
    // Wednesday first, so Monday's session never shares the day with it.
    var wed = find(4, 3, '2026-11-18'); if(wed){ wed.scheduledDate = '2026-11-20'; if(wed.status === 'skipped') wed.status = 'pending'; changed = true; }
    var mon = find(4, 1, '2026-11-16'); if(mon){ mon.scheduledDate = '2026-11-18'; if(mon.status === 'skipped') mon.status = 'pending'; changed = true; }
    if(changed){ window.blabCalSave(cal); if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){} }
    return changed;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.reschedule1115', _e, {}); return false; }
};

// v4.9.400 — ONE-OFF REPAIR, Wed 11 Nov only. Jon 05:23: "I never completed today's session and
// says completed". The Bronco (W3 D1, moved to today) is put back to pending and its completion
// is taken out of the log. Root cause ??? — recorded in HANDOFF_TRAINING.md. If the stamp is
// dated Tuesday and Tuesday (W3 D2) is not marked done, the stamp belonged to Tuesday's session
// and is moved there. Archive after 11 Nov.
window._draftRepairWed11 = function(){
  try {
    var s = window.blabGetState(); if(!s || s.programme !== 'draft') return false;
    if(_phxLocalISO() !== '2026-11-11') return false;
    // v4.9.401 — ONCE. v4.9.400 ran on every load today, so his REAL Bronco completion later
    // this morning would have been reset too. The first load of this build clears the false
    // stamp (05:28, timer test) and arms the flag; after that a completion stands.
    if(s._repairWed11Done) return false;
    var cal = window.blabCalGet(); if(!cal || !Array.isArray(cal.sessions)) return false;
    var b = cal.sessions.filter(function(e){ return e && e.blabWeek === 3 && e.blabDay === 1 && e.scheduledDate === '2026-11-11' && e.status === 'completed'; })[0];
    if(!b){ s._repairWed11Done = true; window.blabSaveState(s); return false; }
    var when = b.completedDate || '';
    b.status = 'pending'; delete b.completedDate;
    if(when === '2026-11-10'){
      var tue = cal.sessions.filter(function(e){ return e && e.blabWeek === 3 && e.blabDay === 2; })[0];
      if(tue && tue.status !== 'completed'){ tue.status = 'completed'; tue.completedDate = '2026-11-10'; }
    }
    if(Array.isArray(s.log)) s.log = s.log.filter(function(r){ return !(r && r.week === 3 && r.day === 1 && r.date && _phxLocalISO(new Date(r.date)) === when); });
    var d3 = (s.log || []).filter(function(r){ return r && r.week === 3; }).map(function(r){ return r.day; });
    if(s.last_completed_day === 1) s.last_completed_day = d3.length ? Math.max.apply(null, d3) : 0;
    s._repairWed11Done = true;
    window.blabSaveState(s);
    window.blabCalSave(cal);
    if(typeof renderTodayScreen === 'function') try { renderTodayScreen(); } catch(_r){}
    return true;
  } catch(_e){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('draft.repairWed11', _e, {}); return false; }
};

// One-off (archive after 12 Nov): today's swap, as Jon asked it logged.
window._draftSeedNote1112 = function(){
  try {
    var s = window.blabGetState(); if(!s || s.programme !== 'draft' || s._seedNote1112) return false;
    if(_phxLocalISO() < '2026-11-12') return false;
    var key = 'draft:Lower — Max Effort';
    var have = (s.sessionNotes && s.sessionNotes[key]) || [];
    if(!have.some(function(n){ return n.date === '2026-11-12'; }))
      window._phxNoteSet(key, '2026-11-12', 'Forgot the ab wheel: did leg raises instead of ab wheel roll-outs in the leg curl superset.');
    s = window.blabGetState(); s._seedNote1112 = true; window.blabSaveState(s);
    return true;
  } catch(_e){ return false; }
};

// v4.9.447 — ONE-OFF REPAIR, Jon 24 Nov 2026: "one of my chin ups was at 1200 odd kg ... change to
// 12.5kg". Scope: HIS account, sets logged 24 Nov (Brisbane), weight of 500 kg or more (his heaviest
// lift is a 160 kg deadlift, so nothing real is touched) → 12.5. Fixed in every place the number
// went: set_logs, the session row's details + total volume, the local session logs, his Weighted
// Pull-Up records, and next week's suggested pull-up load. Once per device; a failed cloud write is
// recorded and retried next open. Archive after 8 Dec.
window._phxRepairPull1124 = function(){
  try {
    if(!currentSession || !currentSession.user) return false;
    var uid = currentSession.user.id;
    if(uid !== 'df7fc046-0dd6-4416-b0ce-44b55fa2fb8e') return false;
    var flag = 'phx_fixpull1124_' + uid;
    if(localStorage.getItem(flag) === 'done') return false;
    var DAY = '2026-11-24', GOOD = 12.5, BAD = 500;
    var bad = function(v){ return parseFloat(v) >= BAD; };
    var changed = false, maxBad = 0;
    // 1. records (Weighted Pull-Up keys) and next week's load
    var bs = window.blabGetState && window.blabGetState();
    if(bs && bs.records){
      var fixObj = function(o){
        if(!o || typeof o !== 'object') return;
        Object.keys(o).forEach(function(k){
          var v = o[k];
          if(v && typeof v === 'object'){ fixObj(v); return; }
          if(/^(wt|kg|weight|weight_kg|load)$/i.test(k) && bad(v)){ maxBad = Math.max(maxBad, parseFloat(v)); o[k] = typeof v === 'string' ? String(GOOD) : GOOD; changed = true; }
        });
      };
      Object.keys(bs.records).forEach(function(k){
        if(!/^Weighted Pull-Up/.test(k)) return;
        var v = bs.records[k];
        if(v && typeof v === 'object') fixObj(v);
        else if(/_(wt|maxwt|kg|load)$/.test(k) && bad(v)){ maxBad = Math.max(maxBad, parseFloat(v)); bs.records[k] = GOOD; changed = true; }
      });
      var D = bs.draft;
      if(D && bad(D.pullLoad)){
        var nl = (maxBad && Math.abs(D.pullLoad - (maxBad + 2.5)) < 0.01) ? GOOD + 2.5 : GOOD;
        D.pullLoad = nl; changed = true;
        (D.changes || []).forEach(function(c){
          if(c && /Weighted pull-up next week/.test(c.text || '') && /\+\s*\d{3,}/.test(c.text)) c.text = 'Weighted pull-up next week: +' + nl + ' kg';
        });
      }
      if(changed) window.blabSaveState(bs);
    }
    // 2. local session logs
    try {
      var L = JSON.parse(localStorage.getItem('phoenix_session_logs') || '[]'), lc = false;
      L.forEach(function(e){
        if(!e || !e.sets || !String(e.date || '').length) return;
        var d = (typeof e.date === 'string' && e.date.length > 10) ? new Date(e.date) : null;
        var local = d ? (d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')) : e.date;
        if(local !== DAY) return;
        Object.keys(e.sets).forEach(function(k){ (e.sets[k] || []).forEach(function(x){ if(x && bad(x.kg)){ x.kg = String(GOOD); lc = true; } }); });
      });
      if(lc){ localStorage.setItem('phoenix_session_logs', JSON.stringify(L)); changed = true; }
      var S = JSON.parse(localStorage.getItem('phoenix_session_logs_sets') || '[]'), sc = false;
      S.forEach(function(e){ if(e && e.date === DAY && bad(e.kg)){ e.kg = String(GOOD); sc = true; } });
      if(sc){ localStorage.setItem('phoenix_session_logs_sets', JSON.stringify(S)); changed = true; }
    } catch(_l){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repairPull1124_local', _l, {}); }
    // 3. cloud: set_logs, then the session row
    if(typeof sb === 'undefined' || !sb || !sb.from) return changed;
    var FROM = '2026-11-23T14:00:00Z', TO = '2026-11-24T14:00:00Z';   // 24 Nov, Brisbane
    var q1 = sb.from('set_logs').update({ weight_kg: GOOD }).eq('user_id', uid).gte('weight_kg', BAD)
      .gte('logged_at', FROM).lt('logged_at', TO);
    Promise.resolve(q1).then(function(res){
      if(res && res.error){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repairPull1124_setlogs', res.error, { weight_kg: GOOD }); return null; }
      return sb.from('sessions').select('id,details').eq('user_id', uid).gte('completed_at', FROM).lt('completed_at', TO);
    }).then(function(res){
      if(!res) return;
      if(res.error){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repairPull1124_sessread', res.error, {}); return; }
      var jobs = (res.data || []).map(function(row){
        var det = row.details, hit = false;
        if(!det || !det.sets) return null;
        Object.keys(det.sets).forEach(function(k){ (det.sets[k] || []).forEach(function(x){ if(x && bad(x.kg)){ x.kg = String(GOOD); hit = true; } }); });
        if(!hit) return null;
        var m = computeSessionMetrics(det.sets), patch = { details: det, total_volume_kg: m.total_volume_kg };
        return Promise.resolve(sb.from('sessions').update(patch).eq('id', row.id)).then(function(r2){
          if(r2 && r2.error){ if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repairPull1124_session', r2.error, patch); throw r2.error; }
        });
      }).filter(Boolean);
      return Promise.all(jobs).then(function(){ localStorage.setItem(flag, 'done'); });
    }).catch(function(e){
      if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repairPull1124_reject', e, {});
    });
    return changed;
  } catch(e){
    if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repairPull1124', e, {});
    return false;
  }
};
(function(){
  var tries = 0;
  function tick(){
    tries++;
    try { if(currentSession && currentSession.user && window.blabGetState && window.blabGetState()){ window._phxRepairPull1124(); return; } } catch(_e){}
    if(tries < 40) setTimeout(tick, 3000);
  }
  if(typeof setTimeout === 'function') setTimeout(tick, 4500);
})();

// v4.9.363 — ONE-OFF REPAIR, Jon 3 Nov 2026: "I just typed 1010 reps for 10 reps when
// couldn't see the auto fill and now I pressed complete I can't edit". The prefilled 10
// was black on black (fixed .362); his typed 10 appended to it. The block was a superset
// (the only reps box with no text colour), logged 3 Nov. Scope is deliberately that
// narrow: reps === 1010, logged on 2026-11-03, his rows only, set back to 10 — both the
// local superset history (records[*_reps], records[*_setlog]) and set_logs. Runs once
// per device; a failed cloud write is recorded and retried next open.
window._phxRepair1010 = function(){
  try {
    if(!currentSession || !currentSession.user) return false;
    var uid = currentSession.user.id;
    var flag = 'phx_fix1010_' + uid;
    if(localStorage.getItem(flag) === 'done') return false;
    var bs = window.blabGetState && window.blabGetState();
    var changed = false;
    if(bs && bs.records){
      Object.keys(bs.records).forEach(function(k){
        var v = bs.records[k];
        if(/_reps$/.test(k) && Number(v) === 1010){ bs.records[k] = 10; changed = true; }
        if(/_setlog$/.test(k) && v && typeof v === 'object' && v.date === '2026-11-03' && Array.isArray(v.sets)){
          v.sets.forEach(function(x){ if(x && Number(x.reps) === 1010){ x.reps = 10; changed = true; } });
        }
      });
      if(changed) window.blabSaveState(bs);
    }
    if(typeof sb === 'undefined' || !sb || !sb.from) return changed;
    var q = sb.from('set_logs').update({ reps: 10 }).eq('user_id', uid).eq('reps', 1010)
      .gte('logged_at', '2026-11-02T14:00:00Z').lt('logged_at', '2026-11-03T14:00:00Z');   // 3 Nov, Brisbane
    Promise.resolve(q).then(function(res){
      if(res && res.error){
        if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repair1010_setlogs', res.error, { reps: 10 });
        return;   // flag stays unset — retried on the next open
      }
      localStorage.setItem(flag, 'done');
    }, function(e){
      if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repair1010_setlogs_reject', e, { reps: 10 });
    });
    return changed;
  } catch(e){
    if(typeof _phxRecordWriteError === 'function') _phxRecordWriteError('repair1010_local', e, {});
    return false;
  }
};
(function(){
  var tries = 0;
  function tick(){
    tries++;
    try { if(currentSession && currentSession.user && window.blabGetState && window.blabGetState()){ window._phxRepair1010(); return; } } catch(_e){}
    if(tries < 40) setTimeout(tick, 3000);
  }
  if(typeof setTimeout === 'function') setTimeout(tick, 4000);
})();


// ═══ v4.9.477 — calf mode and push-testing-back (2026 Draft block features) ═══
// True when an active injury stops running or jumping that week (the old calf flag).
window._draftCalfOn = function(s, week){
  var b = window._draftBlocks(s, week).blocks;
  return !!(b.run || b.jump);
};

window._draftCalfSwap = function(o){
  if(!o || !Array.isArray(o.exercises)) return o;
  o.exercises = o.exercises.map(function(ex){
    if(!ex || !ex.name) return ex;
    if(_DRAFT_CALF_JUMP.test(ex.name)){
      return { name:'KB Swing \u2014 Explosive', format:'standard_sets', sets:ex.sets || 3, reps:8, rest:90,
               note:'CALF: replaces ' + ex.name + '. Feet flat, snap the hips, every rep fast. 90 s rest.' };
    }
    if(_DRAFT_CALF_PUSH.test(ex.name)){
      // v4.9.438 — Jon 19 Nov: "hard to manage work load on the phone and bike - can I time the work on
      // the bike then the phone does the rest but also need to add the cals ... each rep plus total to
      // beat next time". The BIKE times the 10 s; he taps Done, the phone runs the 60 s rest and takes
      // that sprint's calories; the total is the score, and last time's total + per-sprint are shown.
      var _n = ex.sets || 5;
      return { name:'Assault Bike Sprint', format:'standard_sets', sets:_n, reps:'10 s', rest:60, bodyweight:true,
               note:'CALF: replaces the ' + ex.name.toLowerCase() + '. All out for 10 s, 60 s easy spin.',
               guidedSpec: { id:'draft-calf-bike-sprint', name:'Assault Bike Sprints', cat:'WOD', tier:'DRAFT', hidden:true,
                 renderer:'guided', scoreType:'reps', scoreLabel:'Total calories', format:_n + ' \u00d7 10 s \u00b7 REST 60 s',
                 note:'Run it on the bike\u2019s own interval timer: 10 s all out, 60 s easy. Log each sprint\u2019s calories.',
                 config:{ efforts:_n, work:'Bike sprint 10 s', restSec:60 }, movements:[{ name:'Assault bike sprint', detail:'10 s' }],
                 guided:{ logOnly:true, rounds:_n, steps:[{ label:'Sprint', tap:true, secs:10, sub:'All out on the bike' }], restSec:60,
                   entry:{ per:'round', label:'Calories this sprint', unit:'cal', endLabel:'Total calories' } } } };
    }
    return ex;
  });
  o.calf = true;
  return o;
};

// The plan for pushing testing back `n` weeks, without changing anything (the sheet previews it).
window.draftPushTestsPlan = function(n){
  var s = window.blabGetState();
  if(!s || s.programme !== 'draft') return { ok: false, problem: 'Only the Draft programme has a test week.' };
  n = parseInt(n, 10);
  if(!(n >= 1 && n <= 4)) return { ok: false, problem: 'Push it back 1 to 4 weeks.' };
  var D = s.draft || {}, N0 = D.extend ? (parseInt(D.extend.weeks, 10) || 0) : 0, A = 5;
  var cal = window.blabCalGet();
  if(!cal || !Array.isArray(cal.sessions)) return { ok: false, problem: 'No calendar yet.' };
  var lastTrain = A + N0;                                      // calendar week holding Retest A now
  var isTest = function(e){ var c = window._draftContentWeek(e.blabWeek, e.blabDay, s); return (c.w === 5 && c.d === 5) || c.w === 6; };
  var tests = cal.sessions.filter(function(e){ return e && e.blabWeek >= lastTrain && isTest(e); });
  if(tests.some(function(e){ return e.status === 'completed'; })) return { ok: false, problem: 'Testing has already started — finish it or move single sessions instead.' };
  var moving = tests.map(function(e){ return { w: e.blabWeek, d: e.blabDay, from: e.scheduledDate, to: _draftAddDays(e.scheduledDate, 7 * n), name: window.draftDayLabel(e.blabWeek, e.blabDay) }; })
    .sort(function(a, b){ return a.from.localeCompare(b.from); });
  return { ok: true, weeks: n, moving: moving, firstTest: moving.length ? moving[0].to : null };
};

window.draftPushTests = function(n){
  var plan = window.draftPushTestsPlan(n); if(!plan.ok) return plan;
  n = plan.weeks;
  var s = window.blabGetState(), D = s.draft = s.draft || {};
  var N0 = D.extend ? (parseInt(D.extend.weeks, 10) || 0) : 0, A = 5, lastTrain = A + N0;
  var cal = window.blabCalGet();
  var byWD = {}; cal.sessions.forEach(function(e){ if(e && e.blabWeek) byWD[e.blabWeek + ':' + e.blabDay] = e; });
  var firstMoved = null;
  // 1. everything after the current last training week moves out n weeks (renumbered + re-dated)
  cal.sessions.forEach(function(e){
    if(!e || e.custom || !(e.blabWeek > lastTrain)) return;
    e.blabWeek += n; e.scheduledDate = _draftAddDays(e.scheduledDate, 7 * n);
    if(!firstMoved || e.scheduledDate < firstMoved) firstMoved = e.scheduledDate;
  });
  // 2. the Retest A Saturday stays where it is and becomes a training Saturday (via the mapping);
  //    n new weeks follow it, each day a week after the same day of the week before.
  for(var k = 1; k <= n; k++){
    for(var d = 1; d <= 6; d++){
      var prev = byWD[(lastTrain) + ':' + d];
      var date = prev ? _draftAddDays(prev.scheduledDate, 7 * k) : window.draftDateFor(D.startMonday, lastTrain + k, d);
      cal.sessions.push({ blabWeek: lastTrain + k, blabDay: d, scheduledDate: date, status: 'pending', pushed: true });
    }
  }
  // 3. the Draft add-ons (core / WOD / field) dated in the moved weeks go with them
  var cut = plan.moving.length ? plan.moving[0].from : null;
  if(cut && Array.isArray(cal.customs)) cal.customs.forEach(function(c){
    if(c && c.draft && c.status !== 'completed' && c.scheduledDate > cut) c.scheduledDate = _draftAddDays(c.scheduledDate, 7 * n);
  });
  D.extend = { after: A, weeks: N0 + n };
  if(!Array.isArray(D.changes)) D.changes = [];
  D.changes.push({ date: _phxLocalISO(), text: 'Testing pushed back ' + n + ' week' + (n === 1 ? '' : 's') + ' — Week 5 repeats' });
  window.blabCalSave(cal);
  window.blabSaveState(s);
  return { ok: true, weeks: n, moving: plan.moving };
};


// ═══ v4.9.478 — the Built Like a Badass 12-week programme (Jon, 31 Dec: remove the old plans' code) ═══
// blabGetSessionData — the BLAB 12-week content (body after the Draft dispatch)
  var B = s.maxes.bench, S = s.maxes.squat, D = s.maxes.deadlift;
  var C = s.chin_max || 0;
  var p = window.blabPct;
  function rec(k){ return (s.records && s.records[k]) || 0; }
  // v4.9.179: the per-set history for a max-reps exercise, as [{reps,wt},...] for the
  // most recently COMPLETED session. While today's session is being logged, _lastsets
  // is today's partial record, so fall back a generation — otherwise the numbers he is
  // trying to beat would be replaced by the ones he just did.
  // v4.9.325 — last completed rack. Same dated-blob-with-rotation rule as recSets: while
  // today's rack is on file it is NOT "last time", so re-entering the block mid-session
  // cannot present his own partial as the benchmark he is chasing. That exact bug cost
  // the superset history in .254 and the pull-up pair in .272.
  function recRack(name){
    if(!s.records) return null;
    var today = (typeof _phxLocalISO === 'function') ? _phxLocalISO() : '';
    var last = s.records[name+'_rack'];
    var prev = s.records[name+'_rack_prev'];
    var pick = (last && typeof last === 'object' && last.date === today) ? prev : last;
    return (pick && typeof pick === 'object' && pick.total > 0) ? pick : null;
  }
  function recSets(name){
    if(!s.records) return null;
    var today = (typeof _phxLocalISO === 'function') ? _phxLocalISO() : '';
    var last = s.records[name+'_lastsets'];
    var prev = s.records[name+'_prevsets'];
    var pick = (last && typeof last === 'object' && last.date === today) ? prev : last;
    return (pick && Array.isArray(pick.sets) && pick.sets.length) ? pick.sets : null;
  }
  // v4.9.272 — last session's REPS AND TIME as one pair, for total_rep_goal blocks.
  // Same date rule as recSets: while today's attempt is on file it is not "last time",
  // so re-entering the block mid-session cannot present his own partial as history.
  function recTR(name){
    if(!s.records) return null;
    var today = (typeof _phxLocalISO === 'function') ? _phxLocalISO() : '';
    var cur = s.records[name+'_trlog'];
    var prv = s.records[name+'_trlog_prev'];
    var pick = (cur && typeof cur === 'object' && cur.date === today) ? prv : cur;
    return (pick && pick.reps) ? {reps: pick.reps, secs: pick.secs || 0, sets: pick.sets || []} : null;
  }

  // ── Main-lift % schemes — faithful to the "Built Like A Badass" PDF ──────────
  var benchSchemes = {
    1:[[72.5,8,false],[77.5,6,false],[82.5,4,true]],
    2:[[75,7,false],[80,5,false],[85,3,true]],
    3:[[77.5,6,false],[82.5,4,false],[90,2,true]],
    4:[[80,5,false],[85,3,false],[95,1,true]],
    5:[[50,5,false],[60,5,false]],
    6:[[72.5,8,false],[77.5,6,false],[82.5,4,true]],
    7:[[75,7,false],[80,5,false],[85,3,true]],
    8:[[77.5,6,false],[82.5,4,false],[90,2,true]],
    9:[[80,5,false],[85,3,false],[95,1,true]],
    10:[[50,5,false],[60,5,false]],
    11:[[80,4,false],[87.5,2,false],[92.5,1,false],[97.5,1,false],[102,1,true]]
  };
  var lowerSchemes = {
    1:[[72.5,8,false],[77.5,6,false],[82.5,4,false]],
    2:[[75,7,false],[80,5,false],[85,3,false]],
    3:[[77.5,6,false],[82.5,4,false],[90,2,false]],
    4:[[80,5,false],[85,3,false],[95,1,false]],
    5:[[50,5,false],[60,5,false]],
    6:[[72.5,8,false],[77.5,6,false],[82.5,4,true]],
    7:[[75,7,false],[80,5,false],[85,3,true]],
    8:[[77.5,6,false],[82.5,4,false],[90,2,true]],
    9:[[80,5,false],[85,3,false],[95,1,true]],
    10:[[50,5,false],[60,5,false]],
    11:[[80,4,false],[87.5,2,false],[92.5,1,false],[97.5,1,false],[102,1,true]]
  };
  function mkSets(scheme, maxKg){
    if(!scheme) return [];
    return scheme.map(function(x){ return {pct:x[0], kg:p(maxKg,x[0]), reps:x[1], amrap:x[2]}; });
  }
  function chinTarget(pct){ return C > 0 ? C + Math.round(C * pct / 100) : 0; }

  var isDeload = (week === 5 || week === 10);
  var w = week, d = day;

  // ── Shared builders ──────────────────────────────────────────────────────────
  function SS(name, sets, rest, an, ar, bn, br){
    return {name:name, format:'superset', sets:sets, rest:rest, movements:[{name:an,reps:ar},{name:bn,reps:br}]};
  }
  // v4.9.321 — Jon: "core circuit is also changed for this week but giving the result of
  // the previous totally different circuit - not much point - just keep for next weeks
  // redo to check this one".
  //
  // ONE PB SLOT FOR EVERY CIRCUIT. 'Core Circuit_time' was hardcoded here, but the
  // movements change by block: W1-2 is Toe Touches / Bicycle / Side Plank, W3-4 is
  // Sprinter Sit-ups / V-ups / Toe Touches / Hip-ups. A time carried across those is not
  // a comparison, and he is right that it is worse than nothing — it reads as a target
  // he failed to beat when it was never the same work.
  //
  // Same shape as the Banded Deadlift / Rack Pull bug fixed in .320: a key that does not
  // identify the thing it is keyed to.
  //
  // THE SIGNATURE INCLUDES REPS, NOT JUST MOVEMENT NAMES. W3 and W4 run the same four
  // movements with Toe Touches at 15 and 20 — a time across those is not a benchmark
  // either, so they are deliberately different keys.
  //
  // THE OLD 'Core Circuit_time' IS NOT READ AS A FALLBACK. It is an unknown mixture of
  // every circuit he has ever done, so it cannot honestly be attributed to any one of
  // them. It is left in records rather than deleted — it is his data, and deleting it
  // would be a worse call than ignoring it.
  function _coreCircuitKey(sets, movs){
    return 'Core Circuit [' + sets + 'x' +
      movs.map(function(m){ return m.name + ':' + m.reps; }).join('+') + ']_time';
  }
  function coreCircuit(sets, movs){
    var _k = _coreCircuitKey(sets, movs);
    return {name:'Core Circuit', format:'afap', sets:sets, rest:60, has_load:false, suggested_load:0,
      prev_best:rec(_k), _timeRecordKey:_k, movements:movs,
      note:'Move through continuously — the clock keeps running. Rest 60s between rounds.'};
  }
  function pushups100(){
    return {name:'100 Push-ups', format:'afap', sets:1, rest:0, has_load:false, suggested_load:0,
      movements:[{name:'Push-ups',reps:100}], prev_best:rec('100_pushups_time'), _timeRecordKey:'100_pushups_time',
      note:'As fast as possible. Break into sub-sets as needed — the clock never stops. Beat your best time.'};
  }
  function bwComplex(rounds){
    return {name:'Bodyweight Complex', format:'afap', sets:rounds, rest:60, has_load:false, suggested_load:0,
      movements:[{name:'Mountain Climbers',reps:30},{name:'Push-ups',reps:20},{name:'Groiners',reps:10},{name:'Burpees',reps:5}],
      prev_best:rec('bw_complex_time'), _timeRecordKey:'bw_complex_time',
      note:'Move through all four continuously. Rest 60s between rounds. Total time is your score.'};
  }
  function bbPushupsDescending(top){
    return {name:'Barbell Push-ups — Descending '+top+' to 1', format:'standard_sets', sets:1, reps:'From '+top+' to 1',
      note:top+' reps, then '+(top-1)+', '+(top-2)+' … down to 1. Minimal rest between sets. Record your total time.'};
  }

  // ── Complex config (v4.9.108 spec override) ──────────────────────────────────
  // W1-3: 2 sets / 90s · W4: 4 sets / 60s · W5: 1×8 empty bar · W6-8: 3 sets / 60s
  // W6: 3 asc (7/8/9) · W7-8: 3 asc (8/9/10) / 60s
  // W9: 3 desc (10/9/8) / 60s · W10: 1×8 empty bar · W11: 4 desc (10/9/8/7) · W12: 5 desc (10/9/8/7/6)
  var complexName = w <= 5 ? 'Barbell Complex' : w <= 8 ? 'DB Complex' : 'BeZercher Complex';
  var complexMovs = w <= 5
    ? [{name:'Deadlifts',reps:10},{name:'Bent Rows',reps:10},{name:'Hang Cleans',reps:10},{name:'Push Press',reps:10},{name:'Back Squats',reps:10}]
    : w <= 8
    ? [{name:'DB Front Squats',reps:10},{name:'DB Swings',reps:10},{name:'Unilateral Curl to Press',reps:10},{name:'DB Squat Jumps',reps:10}]
    : [{name:'Zercher Squats',reps:10},{name:'Zercher Reverse Lunges',reps:10},{name:'Curl to Press',reps:10},{name:'RDLs',reps:10},{name:'Bent Rows',reps:10}];
  var complexSets = ({1:2,2:2,3:2,4:4,5:1,6:3,7:3,8:3,9:3,10:1,11:4,12:5})[w] || 2;
  var complexRest = (w <= 3) ? 90 : 60;
  var complexReps = ({5:[8],6:[7,8,9],7:[8,9,10],8:[8,9,10],9:[10,9,8],10:[8],11:[10,9,8,7],12:[10,9,8,7,6]})[w] || null;
  function mkComplex(){
    var sload = isDeload ? 0 : Math.round((p(B,40))/5)*5;
    return {name:complexName, format:'afap', sets:complexSets, rest:complexRest, movements:complexMovs,
      reps_per_set:complexReps, has_load:true, suggested_load:sload, prev_best:rec(complexName+'_time'),
      _timeRecordKey:complexName+'_time',
      note: isDeload
        ? 'Deload — empty bar only. 1 set × 8 reps each movement. Move continuously.'
        : 'Move continuously through all movements — no rest within a set. Adjust load with the +/- chips. Your combined set time is your score to beat.'};
  }

  // ── DAY 1: UPPER BODY (BENCH) ─────────────────────────────────────────────────
  if(d === 1){
    var exs = [];
    if(w === 12){
      exs.push({name:'Bench Press Max Rep Test', format:'max_reps_sets', sets:1, reps:'Max reps', bench_test:true,
        load_choices:[84,102], prev_best:rec('bench_test_reps'), prev_best_wt:rec('bench_test_load'),
        note:'Choose 84kg or 102kg. One all-out set — warm up fully first. Log the load, then the reps.'});
      exs.push({name:'BW Inverted Row (feet elevated)', format:'standard_sets', sets:2, reps:'Max reps', note:'Stop when your chest no longer touches the bar.'});
      exs.push({name:'Barbell Overhead Shrugs', format:'standard_sets', sets:3, reps:15});
      exs.push({name:'Rest-Pause Incline DB Curls (palms up)', format:'standard_sets', sets:3, reps:'Max — 20s rest', note:'3 mini-sets to failure, 20 sec rest between. 1 round.'});
      exs.push(mkComplex());
      return {name:'Upper Body — Bench Test', week:w, day:d, exercises:exs};
    }

    var bSets = mkSets(benchSchemes[w], B);
    exs.push({name:'Bench Press', format:'percentage_sets', sets:bSets, blab_lift:'bench'});

    if(isDeload){
      if(w === 5){
        exs.push({name:'Flat DB Press', format:'standard_sets', sets:2, reps:15, note:'Deload — light. Same weight both sets.'});
        exs.push({name:'Seated Cable Rows', format:'standard_sets', sets:2, reps:15});
        exs.push({name:'DB Shrugs', format:'standard_sets', sets:2, reps:10});
      } else {
        exs.push(SS('Push-Ups / Seated Cable Rows (neutral grip)', 2, 90, 'Push-Ups', '20 reps', 'Seated Cable Neutral Grip Rows', '20 reps'));
        exs.push({name:"Bicep '21s' (version 2.0)", format:'standard_sets', sets:1, reps:'21 (7+7+7)', note:'7 bottom-half + 7 top-half + 7 full-range reps. No rest.'});
      }
      exs.push(mkComplex());
      return {name:'Upper Body', week:w, day:d, exercises:exs};
    }

    // DB / horizontal-press slot
    if(w <= 2) exs.push({name:'Flat DB Press', format:'max_reps_sets', sets:2, reps:'Max reps', prev_best:rec('Flat DB Press_max'), prev_best_wt:rec('Flat DB Press_maxwt'), prev_sets:recSets('Flat DB Press'), note:'Choose a weight you can get 20-25 reps on set 1. Same weight both sets.'});
    else if(w <= 4) exs.push({name:'Incline DB Press', format:'max_reps_sets', sets:2, reps:'Max reps', prev_best:rec('Incline DB Press_max'), prev_best_wt:rec('Incline DB Press_maxwt'), prev_sets:recSets('Incline DB Press'), note:'Choose a weight you can get 20-25 reps on set 1. Same weight both sets.'});
    else if(w === 6 || w === 7) exs.push({name:'Offset Med Ball Push-ups', format:'max_reps_sets', sets:2, reps:'Max reps', prev_best:rec('Offset Med Ball Push-ups_max'), prev_best_wt:rec('Offset Med Ball Push-ups_maxwt'), prev_sets:recSets('Offset Med Ball Push-ups'), note:'One hand on a med ball, alternate each rep.'});
    else if(w === 8) exs.push({name:'Alternate DB Bench (flat)', format:'standard_sets', sets:2, reps:'10 each arm', note:'Flat bench — one DB stays locked out while the other presses.'});
    else if(w === 9) exs.push({name:'Alternate DB Bench (flat)', format:'standard_sets', sets:2, reps:'12 each arm', note:'Same weight as Week 8.'});
    else if(w === 11) exs.push({name:'DB Floor Press (palms in)', format:'max_reps_sets', sets:2, reps:'Max reps', prev_best:rec('DB Floor Press (palms in)_max'), prev_best_wt:rec('DB Floor Press (palms in)_maxwt'), prev_sets:recSets('DB Floor Press (palms in)'), note:'Palms facing in. Choose a weight for ~20-25 reps on set 1.'});

    // Accessories
    if(w <= 2){
      var a12 = (w === 1) ? 15 : 12;
      exs.push(SS('Seated Cable Rows / Cable Tricep Pushdowns', 4, 90, 'Seated Cable Rows (overhand grip)', a12+' reps', 'Cable Tricep Pushdowns (straight bar)', a12+' reps'));
      exs.push(SS('DB Shrugs / DB Lateral Raises', 3, 90, 'DB Shrugs (2-sec holds)', a12+' reps', 'DB Lateral Raises', a12+' reps'));
    } else if(w <= 4){
      var a34 = (w === 3) ? 10 : 8;
      exs.push(SS('1-Arm DB Rows / Tricep Rope Pushdowns', 4, 90, 'Bent-over 1-Arm DB Rows', a34+' each arm', 'Tricep Rope Pushdowns', a34+' reps'));
      var sh34 = (w === 3) ? 10 : 8, fl34 = (w === 3) ? 12 : 10;
      exs.push(SS('BB Shrugs / Incline Rear Delt Flyes', 3, 90, 'BB Shrugs (2-sec holds)', sh34+' reps', 'Incline Rear Delt Flyes (pinkies up)', fl34+' reps'));
    } else if(w === 6 || w === 7){
      var a67 = (w === 6) ? 12 : 10;
      exs.push(SS('Cable Rows (Double-D) / Lying DB Tricep Extensions', 3, 90, 'Seated Cable Rows (Double-D handle)', a67+' reps', 'Lying DB Tricep Extensions', a67+' reps'));
      exs.push(SS('Cable Face Pull / Zottman Curls', 3, 90, 'Cable Face Pull (2-sec hold)', a67+' reps', 'Zottman Curls', a67+' reps'));
    } else if(w === 8){
      exs.push({name:"Standing Rope 'J' Pulldowns", format:'standard_sets', sets:4, reps:12});
      exs.push({name:"3-Way 'Shoulder Shocker'", format:'standard_sets', sets:2, reps:'10 each way', note:'Front raise / lateral raise / rear flye — 10 reps each, no rest between the three.'});
      exs.push({name:'Timed DB Shrugs', format:'standard_sets', sets:2, reps:'30s'});
      exs.push({name:'Alternating Hammer Curls', format:'standard_sets', sets:2, reps:'10 each arm'});
    } else if(w === 9){
      exs.push({name:"Standing Rope 'J' Pulldowns", format:'standard_sets', sets:4, reps:10});
      exs.push({name:"3-Way 'Shoulder Shocker'", format:'standard_sets', sets:2, reps:'10 each way', note:'Front raise / lateral raise / rear flye — 10 reps each, no rest between the three.'});
      exs.push({name:'Timed DB Shrugs', format:'standard_sets', sets:3, reps:'30s'});
      exs.push({name:'Alternating Hammer Curls', format:'standard_sets', sets:3, reps:'8 each arm'});
    } else if(w === 11){
      exs.push({name:'BW Inverted Row (feet elevated)', format:'standard_sets', sets:2, reps:'Max reps', note:'Stop when your chest no longer touches the bar.'});
      exs.push({name:'Barbell Overhead Shrugs', format:'standard_sets', sets:3, reps:15});
      exs.push({name:'Rest-Pause Incline DB Curls (palms up)', format:'standard_sets', sets:3, reps:'Max — 20s rest', note:'3 mini-sets to failure, 20 sec rest between. 1 round.'});
    }
    exs.push(mkComplex());
    return {name:'Upper Body', week:w, day:d, exercises:exs};
  }

  // ── DAY 2: LOWER BODY (main lift by block) ────────────────────────────────────
  if(d === 2){
    // W1-4 (+W5 deload): Free Back Squat · W6-9 (+W10 deload): Conventional Deadlift · W11-12: athlete choice
    var liftName = w <= 5 ? 'Free Back Squat' : w <= 10 ? 'Conventional Deadlift' : 'Squat or Deadlift (your choice)';
    var liftBasis = w <= 5 ? S : w <= 10 ? D : S;
    var liftKey = w <= 5 ? 'squat' : w <= 10 ? 'deadlift' : 'squat';
    var liftNote = isDeload ? 'Deload — 50/60% only. Smooth, powerful reps. Save the legs.'
      : w <= 4 ? 'No max effort — power work follows on Day 4. Save the legs.'
      : w <= 9 ? 'Reset each rep. Brace hard before every pull. No touch-and-go.'
      : 'Weeks 11-12: your choice — squat or deadlift. Peak intent on every rep.';
    var mSets = w < 12 ? mkSets(lowerSchemes[w], liftBasis) : [];
    var exs2 = [];

    // ex1 — explosive / jump
    if(isDeload){
      exs2.push(w === 5
        ? {name:'DB Squat Jumps', format:'standard_sets', sets:2, reps:6, note:'Hold 5kg DBs. Explosive jump, soft landing.'}
        : {name:'Kneeling Jumps', format:'standard_sets', sets:2, reps:6, note:'BW only. Drop to knees, explode up.'});
    } else if(w <= 2){
      exs2.push({name:'DB Squat Jumps', format:'standard_sets', sets:4, reps:6, note:'Hold '+(w === 2 ? '7kg' : '5kg')+' DBs. Explosive jump, soft landing.'});
    } else if(w <= 4){
      exs2.push({name:'Bulgarian Split Squat Jumps', format:'standard_sets', sets:(w === 3 ? 4 : 5), reps:'5 each leg'+(w === 4 ? ' holding 2.5kg DBs' : ''), note:'Control the landing.'});
    } else if(w === 6){
      exs2.push({name:'Kneeling Jumps', format:'standard_sets', sets:4, reps:5, note:'Drop to knees, explode up. CNS primer before the main lift.'});
    } else if(w === 7){
      exs2.push({name:'Kneeling Jumps', format:'standard_sets', sets:5, reps:5, note:'Drop to knees, explode up.'});
    } else if(w === 8){
      exs2.push({name:'Split Squat Jumps (BW)', format:'standard_sets', sets:3, reps:'20s', note:'Bodyweight. Continuous switching jumps for the full time.'});
    } else if(w === 9){
      exs2.push({name:'Split Squat Jumps (BW)', format:'standard_sets', sets:3, reps:'30s', note:'Bodyweight. Continuous switching jumps for the full time.'});
    } else if(w === 11){
      exs2.push({name:'DB Squat Jumps', format:'standard_sets', sets:3, reps:5, note:'Hold 5kg DBs. Explosive.'});
    } else if(w === 12){
      exs2.push({name:'DB Squat Jumps', format:'standard_sets', sets:5, reps:5, note:'Hold 5kg DBs. Explosive.'});
    }

    // ex2 — main lift (W12 is a lower test/accessory day: no barbell main lift)
    if(w !== 12){
      exs2.push({name:liftName, format:'percentage_sets', sets:mSets, blab_lift:liftKey, note:liftNote});
    } else {
      exs2.push({name:'Low Box Heel Touches', format:'standard_sets', sets:3, reps:'12 each leg'});
    }

    // ex3+ — posterior chain accessory (+ 4th movement on build weeks)
    if(isDeload){
      exs2.push(w === 5
        ? SS('45° Back Raises / Seated MB Twists', 2, 90, '45° Back Raises (BW only)', '10 reps', 'Seated MB Twists', '10 each side')
        : SS('Stability Ball Hamstring Curls / Stability Ball Plank', 2, 90, 'Stability Ball Hamstring Curls (hips up)', '10 reps', 'Stability Ball Plank (ball under arms, feet on bench)', '30s'));
    } else if(w <= 2){
      exs2.push(SS('45° Back Raises / Seated MB Twists', 3, 90, '45° Back Raises (hold plate over chest)', '15 reps', 'Seated MB Twists (feet off floor)', '20 each side'));
      exs2.push({name:'Alternating Forward Lunge (DBs)', format:'standard_sets', sets:2, reps:'45s continuous', note:'Keep moving for the full time.'});
    } else if(w <= 4){
      exs2.push(SS('Stability Ball Hamstring Curls / Spread Eagle Sit-ups', 3, 90, 'Stability Ball Hamstring Curls (hips up)', '15 reps', 'Weighted Spread Eagle Sit-ups', '15 reps'));
      exs2.push({name:'Alternating Forward Lunge (DBs)', format:'standard_sets', sets:2, reps:(w === 3 ? '45s' : '60s')+' continuous', note:'Keep moving for the full time.'});
    } else if(w === 6){
      exs2.push(SS('Supine Hip Thrust / Stability Ball Plank', 3, 90, 'Supine Hip Thrust (shoulders + feet elevated)', '12 reps', 'Stability Ball Plank (ball under arms, feet on bench)', '30s'));
      exs2.push({name:'DB Reverse Lunge (front foot elevated)', format:'standard_sets', sets:2, reps:'10 each leg'});
    } else if(w === 7){
      exs2.push(SS('Supine Hip Thrust / Stability Ball Plank', 3, 90, 'Supine Hip Thrust (shoulders + feet elevated)', '15 reps', 'Stability Ball Plank (ball under arms, feet on bench)', '45s'));
      exs2.push({name:'DB Reverse Lunge (front foot elevated)', format:'standard_sets', sets:2, reps:'12 each leg'});
    } else if(w === 8){
      exs2.push(SS('DB RDL / Plank Shoulder Touches', 3, 90, 'DB RDL', '12 reps', 'Plank Shoulder Touches', '12 each shoulder'));
      exs2.push({name:"Single Leg 'Speed Skater' Squats", format:'standard_sets', sets:2, reps:'8 each leg'});
    } else if(w === 9){
      exs2.push(SS('DB RDL / Plank Shoulder Touches', 3, 90, 'DB RDL', '10 reps', 'Plank Shoulder Touches', '12 each shoulder'));
      exs2.push({name:"Single Leg 'Speed Skater' Squats", format:'standard_sets', sets:2, reps:'10 each leg'});
    } else if(w === 11){
      exs2.push(SS('Single Leg Hip Thrust / DB Side Bends', 3, 90, 'Single Leg Supine Hip Thrust (foot elevated)', '10 each leg', 'DB Side Bends', '15 each side'));
      exs2.push({name:'Low Box Heel Touches', format:'standard_sets', sets:2, reps:'12 each leg'});
    } else if(w === 12){
      exs2.push(SS('Single Leg Hip Thrust / DB Side Bends', 3, 90, 'Single Leg Supine Hip Thrust (foot elevated)', '12 each leg', 'DB Side Bends', '15 each side'));
    }

    // last — conditioning / cardio
    if(isDeload){
      exs2.push({name:'Steady State Cardio', format:'steady_state', prev_best:rec('steady_state'), note:'20-30 min walk, bike or elliptical at 60-70% max HR.'});
    } else if(w <= 5){
      exs2.push({name:'1.6km Run', format:'interval', prev_best:rec('1.6km'), note:'Record your time. Beat your previous best.'});
    } else if(w >= 6 && w <= 9){
      var tr2 = ({6:'8-10',7:'10-12',8:'12-14',9:'14-16'})[w];
      exs2.push({name:'Tabata Jump Rope', format:'tabata', target_rounds:tr2, prev_best:rec('tabata_rounds'), note:'20s all-out / 10s rest × '+tr2+' rounds. Push hard.'});
    } else if(w === 12){
      exs2.push({name:'Tabata Jump Rope', format:'tabata', target_rounds:'Max', prev_best:rec('tabata_rounds'), note:'20s all-out / 10s rest — as many rounds as you can handle.'});
    }
    // W11 has no conditioning finisher (peak week).
    return {name:'Lower Body — '+liftName, week:w, day:d, exercises:exs2};
  }

  // ── DAY 3: UPPER BODY (CHINS) ─────────────────────────────────────────────────
  if(d === 3){
    var exs3 = [];

    // Chin-ups (deload = 50% OF max; build = max + pct%; W12 = fresh max test)
    if(w === 12){
      exs3.push({name:'Chin-Up Max Test', format:'total_rep_goal', target:0, chin_test:true, prev_tr:recTR('Chin-Up Max Test'), note:'Fresh max retest — 1 all-out set. This updates your chin-up max and every future target.'});
    } else if(isDeload){
      var dTgt = C > 0 ? Math.round(C * 0.5) : 0;
      exs3.push({name:'Chin-ups', format:'total_rep_goal', target:dTgt, chin_test:(C === 0), prev_tr:recTR('Chin-ups'),
        note:C === 0 ? 'Establish your max first — 1 all-out set.' : 'Deload — '+dTgt+' total reps (50% of your '+C+'-rep max). Break into easy sets.'});
    } else {
      var cPct = ({1:50,2:50,3:60,4:70,6:60,7:60,8:70,9:70,11:80})[w] || 50;
      var bTgt = chinTarget(cPct);
      exs3.push({name:'Chin-ups', format:'total_rep_goal', target:bTgt, chin_test:(C === 0), prev_tr:recTR('Chin-ups'),
        note:C === 0 ? 'Establish your max today — 1 all-out set. The app calculates all future targets from this.' : 'Target: '+bTgt+' total reps (max '+C+' + '+cPct+'%). Break into sets, rest as needed.'});
    }

    if(isDeload){
      if(w === 5){
        exs3.push({name:'Standing DB Military Press', format:'standard_sets', sets:2, reps:15});
        exs3.push({name:'Incline DB Rear Delt Flyes (pinkies up)', format:'standard_sets', sets:2, reps:10});
        exs3.push({name:'Empty Barbell Curls', format:'total_rep_goal', target:100, note:'100 total reps, empty bar — no added weight. Break into sets as needed.'});
        exs3.push(coreCircuit(1, [{name:'Toe Touches',reps:20},{name:'Bicycle',reps:'20 total'},{name:'Side Plank',reps:'30s each side'}]));
      } else {
        exs3.push(SS('Front Lat Pulldowns / Seated DB Lateral Raises', 2, 90, 'Front Lat Pulldowns (wide grip)', '10 reps', 'Seated DB Lateral Raises', '10 reps'));
        exs3.push({name:'Blackburns', format:'standard_sets', sets:1, reps:'4 positions × 15s each', note:'Prone on a bench. Hold 15s in each of 4 arm positions.'});
        exs3.push({name:'Cable Curls', format:'standard_sets', sets:2, reps:12});
        exs3.push(coreCircuit(2, [{name:'V-ups',reps:15},{name:'Hip-ups',reps:15},{name:'Alt Toe Touches',reps:'15 each side'}]));
      }
      return {name:'Upper Body — Chins', week:w, day:d, exercises:exs3};
    }

    if(w <= 2){
      exs3.push(SS('Front Lat Pulldowns / Standing DB Military Press', 2, 90, 'Front Lat Pulldowns (wide overhand)', 'Max reps (20-25 set 1, 10-20 set 2)', 'Standing DB Military Press', 'Max reps (15-20 set 1, 10-15 set 2)'));
      exs3.push(SS('Rolling Tricep Extensions / Hammer Curls', (w === 1 ? 4 : 5), 90, 'Rolling Tricep Extensions', '8 reps', 'Hammer Curls (both arms)', '8 reps'));
      exs3.push(coreCircuit(2, [{name:'Toe Touches',reps:20},{name:'Bicycle',reps:'30 total'},{name:'Side Plank',reps:'30s each side'}]));
      exs3.push(pushups100());
    } else if(w <= 4){
      exs3.push(SS('Front Lat Pulldowns (neutral) / DB Military Press (neutral)', 2, 90, 'Front Lat Pulldowns (neutral grip)', 'Max reps', 'Standing DB Military Press (neutral grip)', 'Max reps'));
      exs3.push({name:'1-Arm Cable Rear Delt Flyes', format:'standard_sets', sets:4, reps:'10 each arm'});
      // v4.9.325 — Jon: "there needs to be additional boxes that are added as complete
      // one set with a tick and move to next - with a button at the bottom to say run the
      // rack completed - with total lifted weight (kg x reps) for all the sets as the
      // benchmark to go up against - but also showing the individual breakdown for next
      // week to reference".
      //
      // It was standard_sets with sets:1 and the drops described in a NOTE — the app had
      // nowhere to put four different weights, so it asked for one set and left the rack
      // itself untracked. A run-the-rack has a variable number of drops decided as he
      // goes, which is a different shape to every other format here.
      exs3.push({name:'Run the Rack DB Curls', format:'run_the_rack',
        prev_rack:recRack('Run the Rack DB Curls'),
        note:'Start heavy, strip the weight, keep going. No rest between drops. e.g. 20kg\u00d78 \u2192 15kg\u00d78 \u2192 10kg\u00d78 \u2192 7.5kg\u00d78.'});
      exs3.push(coreCircuit(2, [{name:'Sprinter Sit-ups',reps:20},{name:'V-ups',reps:15},{name:'Toe Touches',reps:(w === 3 ? 15 : 20)},{name:'Hip-ups',reps:15}]));
      exs3.push(w === 4 ? bwComplex(3) : pushups100());
    } else if(w === 6){
      exs3.push({name:'Rest-Pause 3-Sec Eccentric Lat Pulldowns', format:'standard_sets', sets:1, reps:'Extended set', note:'Wide overhand. 3-sec eccentric. Rest-pause — go until you can no longer control the descent.'});
      exs3.push({name:'Standing DB Modified Arnold Press', format:'standard_sets', sets:3, reps:10});
      exs3.push({name:'Blackburns', format:'standard_sets', sets:2, reps:'4 positions × 15s each', note:'Prone on a bench. Hold 15s in each of 4 arm positions, both sets.'});
      exs3.push({name:'Cable Curls', format:'standard_sets', sets:3, reps:15});
      exs3.push(coreCircuit(2, [{name:'V-ups',reps:20},{name:'Hip-ups',reps:20},{name:'Alt Toe Touches',reps:'15 each side'}]));
      exs3.push(bwComplex(4));
    } else if(w === 7){
      exs3.push({name:'Rest-Pause 3-Sec Eccentric Lat Pulldowns', format:'standard_sets', sets:1, reps:'Extended set', note:'Wide overhand. 3-sec eccentric. Rest-pause — go until you can no longer control the descent.'});
      exs3.push({name:'Standing DB Modified Arnold Press', format:'standard_sets', sets:3, reps:8});
      exs3.push({name:'Blackburns', format:'standard_sets', sets:2, reps:'4 positions × 20s each', note:'Prone on a bench. Hold 20s in each of 4 arm positions, both sets.'});
      exs3.push({name:'Cable Curls', format:'standard_sets', sets:3, reps:12});
      exs3.push(coreCircuit(2, [{name:'V-ups',reps:20},{name:'Hip-ups',reps:20},{name:'Alt Toe Touches',reps:'15 each side'}]));
      exs3.push(bwComplex(5));
    } else if(w === 8){
      exs3.push({name:'Drop-Set Front Lat Pulldowns (wide overhand)', format:'standard_sets', sets:2, reps:'8, drop, 6, drop, 6', note:'2 sets: 8 reps, drop 20kg → 6, drop 10kg → 6. Wide overhand.'});
      exs3.push(SS('Modified Arnold Press / Incline DB Cleans', 3, 90, 'Seated DB Modified Arnold Press', '8 reps', 'Incline DB Cleans', '10 reps'));
      exs3.push({name:'Barbell Curls', format:'standard_sets', sets:4, reps:8});
      exs3.push(coreCircuit(2, [{name:'Spread Eagle Sit-ups (med ball)',reps:15},{name:'Seated Twists (med ball)',reps:'20 each side'},{name:'Toe Touches',reps:20}]));
      exs3.push(bbPushupsDescending(18));
    } else if(w === 9){
      exs3.push({name:'Drop-Set Front Lat Pulldowns (wide overhand)', format:'standard_sets', sets:2, reps:'8, drop, 6, drop, 6', note:'2 sets: 8 reps, drop 20kg → 6, drop 10kg → 6. Wide overhand.'});
      exs3.push(SS('Modified Arnold Press / Incline DB Cleans', 3, 90, 'Seated DB Modified Arnold Press', '8 reps', 'Incline DB Cleans', '10 reps'));
      exs3.push({name:'Barbell Curls', format:'standard_sets', sets:5, reps:6});
      exs3.push(coreCircuit(2, [{name:'Spread Eagle Sit-ups (med ball)',reps:20},{name:'Seated Twists (med ball)',reps:'20 each side'},{name:'Toe Touches',reps:25}]));
      exs3.push(bbPushupsDescending(19));
    } else if(w === 11){
      exs3.push(SS('1-Arm Eccentric Pulldowns / DB Side Press', 2, 90, '1-Arm 3-Sec Eccentric Front Lat Pulldowns', '12 each arm', 'Standing DB Side Press', '12 each arm'));
      exs3.push({name:'Incline DB Rear Delt Flyes (thumbs up)', format:'standard_sets', sets:3, reps:15});
      exs3.push({name:'Eccentric BB Curls', format:'standard_sets', sets:2, reps:5, note:'Cheat the weight up, lower as slowly as possible.'});
      exs3.push(coreCircuit(2, [{name:'Standing Russian Twists (45lb plate)',reps:15},{name:'Side Bends',reps:15},{name:'Crunches (feet on floor)',reps:15},{name:'Crunches (legs at 90°)',reps:15},{name:'Toe Touches',reps:15}]));
      exs3.push(bbPushupsDescending(20));
    }

    // W12 accessories + push-up test
    if(w === 12){
      exs3.push(SS('1-Arm Eccentric Pulldowns / DB Side Press', 2, 90, '1-Arm 3-Sec Eccentric Front Lat Pulldowns', '10 each arm', 'Standing DB Side Press', '10 each arm'));
      exs3.push({name:'Incline DB Rear Delt Flyes (thumbs up)', format:'standard_sets', sets:3, reps:15});
      exs3.push({name:'Eccentric BB Curls', format:'standard_sets', sets:3, reps:5, note:'Cheat the weight up, lower as slowly as possible.'});
      exs3.push(coreCircuit(2, [{name:'Standing Russian Twists (45lb plate)',reps:15},{name:'Side Bends',reps:15},{name:'Crunches (feet on floor)',reps:15},{name:'Crunches (legs at 90°)',reps:15},{name:'Toe Touches',reps:15}]));
      exs3.push({name:'Push-Up Max Test', format:'standard_sets', sets:1, reps:'Max reps', note:'One all-out set of regular push-ups. Record your number.'});
    }
    return {name:'Upper Body — Chins', week:w, day:d, exercises:exs3};
  }

  // ── DAY 4: POWER + CONDITIONING (not in the PDF — Vision addition) ─────────────
  if(d === 4){
    var exs4 = [];
    // Helper: build N identical sets at pct% of maxKg for reps
    function d4pct(maxKg, pct, reps, count){
      var a = [];
      for(var i = 0; i < count; i++) a.push({pct:pct, kg:p(maxKg,pct), reps:reps, amrap:false});
      return a;
    }

    // ── DELOAD W5: Push Press + Box Jumps + Banded KB Swing ──────────────────────
    if(w === 5){
      var pp5kg = p(B,50);
      exs4.push({name:'Push Press', format:'percentage_sets', blab_lift:'bench', rest:120,
        sets:[{pct:50,kg:pp5kg,reps:5,amrap:false},{pct:50,kg:pp5kg,reps:5,amrap:false},{pct:50,kg:pp5kg,reps:5,amrap:false}],
        note:'Dip and drive. Use leg drive to initiate, press to lockout. Technical focus — deload week.'});
      exs4.push({name:'Box Jumps', format:'standard_sets', sets:2, reps:5, rest:120,
        note:'24". Submaximal — no max effort. Maintain the pattern. Step down between reps.',
        prev_best:rec('Box Jumps_height'), record_key:'Box Jumps_height'});
      exs4.push({name:'Banded KB Swing', format:'standard_sets', sets:2, reps:10, rest:90,
        note:'16kg KB + light band. Easy effort — deload week.',
        prev_best:rec('Banded KB Swing_load'), record_key:'Banded KB Swing_load'});
      return {name:'Lower Power — Deload', week:w, day:d, exercises:exs4};
    }

    // ── DELOAD W10: Banded Deadlift + Box Jumps + Banded KB Swing ────────────────
    if(w === 10){
      exs4.push({name:'Banded Deadlift', format:'percentage_sets', blab_lift:'deadlift', rest:120,
        sets:d4pct(D,50,3,3),
        note:'Deload means easy. Light band. Bar speed focus — reinforce the pattern, not the load.'});
      exs4.push({name:'Box Jumps', format:'standard_sets', sets:2, reps:5, rest:120,
        note:'24". Submaximal — maintain reactive capacity. Step down between reps.',
        prev_best:rec('Box Jumps_height'), record_key:'Box Jumps_height'});
      exs4.push({name:'Banded KB Swing', format:'standard_sets', sets:2, reps:10, rest:90,
        note:'16kg KB + light band. Easy effort.',
        prev_best:rec('Banded KB Swing_load'), record_key:'Banded KB Swing_load'});
      return {name:'Lower Power — Deload', week:w, day:d, exercises:exs4};
    }

    // ── SLOT 1: MAIN LIFT ─────────────────────────────────────────────────────────
    if(w === 1) exs4.push({name:'Banded Deadlift', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,60,3,4), note:'Drive through the floor. Bar speed is the goal — not max load. Keep band tension consistent.'});
    else if(w === 2) exs4.push({name:'Rack Pull', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,70,4,4), note:'Bar set just below knee. Pull the slack out before driving. Think: push the floor away. Handle more than your floor pull.'});
    else if(w === 3) exs4.push({name:'Banded Deadlift', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,65,3,5), note:'Same bar speed focus. If it slows down — that\'s too heavy. Reduce load, keep speed.'});
    else if(w === 4) exs4.push({name:'Hang Clean', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,65,3,4), note:'Start from mid-thigh hang. Violent hip extension, high pull, fast elbows. Rate of force development.'});
    else if(w === 6) exs4.push({name:'Banded Deadlift', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,65,3,4), note:'Speed is everything. Contrast session to heavy Day 2 DL. Light bands, fast bar.'});
    else if(w === 7) exs4.push({name:'Rack Pull', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,75,4,4), note:'Heavier than W2. Overload without full floor-pull fatigue. Squeeze the bar before you pull.'});
    else if(w === 8) exs4.push({name:'Hang Clean', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,70,3,4), note:'You\'re stronger now. More aggressive hip snap. Catch should feel automatic.'});
    else if(w === 9) exs4.push({name:'Push Press', format:'percentage_sets', blab_lift:'bench', rest:180,
      sets:d4pct(B,65,4,4), note:'Aggressive dip and drive. Most athletic lift in the programme — full body power chain.'});
    else if(w === 11) exs4.push({name:'Rack Pull', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,80,3,5), note:'Peak load of the programme. Set up perfectly. Pull the slack out, brace hard, drive. PR territory.'});
    else if(w === 12) exs4.push({name:'Hang Clean', format:'percentage_sets', blab_lift:'deadlift', rest:180,
      sets:d4pct(D,75,3,5), note:'12 weeks of power work pays off here. Go heavier than you think. Fast hips, fast elbows.'});

    // ── SLOT 2: JUMP / PLYOMETRIC ─────────────────────────────────────────────────
    if(w <= 4){
      var bjSets4 = (w === 4) ? 5 : 4;
      var bjNote4 = w === 1 ? '24". Step down — never jump down. Full hip extension at top. Log height (inches).'
        : w === 2 ? '24". Same as W1. Step down between reps. Log height (inches).'
        : w === 3 ? 'Attempt 30" if 24" felt comfortable W1-2. Log height achieved (inches).'
        : '5 sets — accumulation peak. Full reset between reps. Log height (inches).';
      exs4.push({name:'Box Jumps', format:'standard_sets', sets:bjSets4, reps:5, rest:120,
        note:bjNote4, prev_best:rec('Box Jumps_height'), record_key:'Box Jumps_height'});
    } else if(w === 6 || w === 7){
      exs4.push({name:'Depth Drops into Box Jump', format:'standard_sets', sets:4, reps:5, rest:120,
        note:'Step off 30cm box, land, immediately jump onto target box (24"+). Minimal ground contact — reactive.',
        prev_best:rec('Depth Drops into Box Jump_height'), record_key:'Depth Drops into Box Jump_height'});
    } else if(w === 8 || w === 9){
      exs4.push({name:'Broad Jumps', format:'standard_sets', sets:4, reps:5, rest:120,
        note:w === 8 ? 'Max horizontal distance. Stick the landing. Drive arms hard. Log distance (m).'
          : 'Match or beat W8 distance. Log distance (m).',
        prev_best:rec('Broad Jumps_dist'), record_key:'Broad Jumps_dist'});
    } else if(w === 11 || w === 12){
      exs4.push({name:'Max Height Box Jumps', format:'standard_sets', sets:5, reps:3, rest:120,
        note:w === 11 ? 'True max height each set. Full rest between reps. Log height (inches) — Block 3 baseline.'
          : 'Match or beat W11. Log final height (inches) — your 12-week power benchmark.',
        prev_best:rec('Max Height Box Jumps_height'), record_key:'Max Height Box Jumps_height'});
    }

    // ── SLOT 3: COPENHAGEN PLANKS (timed holds) ──────────────────────────────────
    if(w === 1) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:3, hold_secs:20, rest:120,
      note:'Kneel with feet anchored. Lean forward and hold isometrically. Brace glutes and hamstrings hard. Use the timer.'});
    else if(w === 2) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:3, hold_secs:25, rest:120,
      note:'5 more seconds than W1. Stay rigid — no hip drop. Fight for every second.'});
    else if(w === 3) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:3, hold_secs:30, rest:120,
      note:'30 seconds. Full tension throughout. Brace core, squeeze glutes, fire hamstrings.'});
    else if(w === 4) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:3, hold_secs:35, rest:120,
      note:'Block 1 peak hold. 35 seconds — this is where hamstring armour is built.'});
    else if(w === 6) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:4, hold_secs:20, rest:120,
      note:'Block 2 resets duration — but adds a 4th set. Build the base again.'});
    else if(w === 7) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:4, hold_secs:25, rest:120,
      note:'4 sets × 25s. Stay locked — no hip sag, no relaxing between reps.'});
    else if(w === 8) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:4, hold_secs:30, rest:120,
      note:'4 sets × 30s. Matching Block 1 peak but with an extra set. Strong.'});
    else if(w === 9) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:4, hold_secs:35, rest:120,
      note:'Block 2 peak. 4 × 35s. Hold the position like your hamstrings depend on it — they do.'});
    else if(w === 11) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:4, hold_secs:40, rest:120,
      note:'Block 3. 40 seconds. This is the top of the strength curve — full tension, no compromise.'});
    else if(w === 12) exs4.push({name:'Copenhagen Planks', format:'standard_sets', sets:4, hold_secs:45, rest:120,
      note:'Final week. 45 seconds. Leave everything in it. This is your benchmark hold.'});

    // ── SLOT 4: KB ACCESSORY ──────────────────────────────────────────────────────
    if(w === 1) exs4.push({name:'Banded KB Swing', format:'standard_sets', sets:4, reps:10, rest:90,
      note:'24kg KB + light band. Hinge hard, drive hips through. Band adds resistance at the top.',
      prev_best:rec('Banded KB Swing_load'), record_key:'Banded KB Swing_load'});
    else if(w === 2) exs4.push({name:'Banded KB Swing', format:'standard_sets', sets:4, reps:12, rest:90,
      note:'24kg + band. 2 more reps than W1. Drive hips through.',
      prev_best:rec('Banded KB Swing_load'), record_key:'Banded KB Swing_load'});
    else if(w === 3) exs4.push({name:'Banded KB Romanian Deadlift', format:'standard_sets', sets:4, reps:'10 each side', rest:90,
      note:'24kg + band. Slow eccentric. Feel the hamstring load. Drive hips back not down.',
      prev_best:rec('Banded KB Romanian Deadlift_load'), record_key:'Banded KB Romanian Deadlift_load'});
    else if(w === 4) exs4.push({name:'Banded KB Good Morning', format:'standard_sets', sets:4, reps:12, rest:90,
      note:'16kg KB + band. Soft knees, hinge from hips, feel the hamstring stretch at bottom.',
      prev_best:rec('Banded KB Good Morning_load'), record_key:'Banded KB Good Morning_load'});
    else if(w === 6) exs4.push({name:'Banded KB Swing', format:'standard_sets', sets:4, reps:10, rest:90,
      note:'24kg + medium band. Back to swings for Block 2. Hinge hard, drive hips.',
      prev_best:rec('Banded KB Swing_load'), record_key:'Banded KB Swing_load'});
    else if(w === 7) exs4.push({name:'Banded KB Romanian Deadlift', format:'standard_sets', sets:4, reps:'12 each side', rest:90,
      note:'28kg if available, otherwise 24kg + heavier band. Slow eccentric.',
      prev_best:rec('Banded KB Romanian Deadlift_load'), record_key:'Banded KB Romanian Deadlift_load'});
    else if(w === 8) exs4.push({name:'Banded KB Good Morning', format:'standard_sets', sets:4, reps:12, rest:90,
      note:'20kg + band. Hinge from hips, feel the hamstring stretch at bottom.',
      prev_best:rec('Banded KB Good Morning_load'), record_key:'Banded KB Good Morning_load'});
    else if(w === 9) exs4.push({name:'Banded KB Swing', format:'standard_sets', sets:5, reps:10, rest:90,
      note:'More sets pre-deload. 24kg + medium band. Hinge hard, drive hips.',
      prev_best:rec('Banded KB Swing_load'), record_key:'Banded KB Swing_load'});
    else if(w === 11) exs4.push({name:'Banded KB Good Morning', format:'standard_sets', sets:4, reps:15, rest:90,
      note:'Higher reps Block 3. 20kg + medium band. Hinge from hips, feel the hamstring stretch.',
      prev_best:rec('Banded KB Good Morning_load'), record_key:'Banded KB Good Morning_load'});
    else if(w === 12) exs4.push({name:'Banded KB Swing', format:'standard_sets', sets:5, reps:10, rest:90,
      note:'24kg + medium band. All-out effort on last set. Final benchmark.',
      prev_best:rec('Banded KB Swing_load'), record_key:'Banded KB Swing_load'});

    // ── SLOT 5: CONDITIONING FINISHER ─────────────────────────────────────────────
    if(w === 1) exs4.push({name:'Prowler Push', format:'standard_sets', sets:4, reps:'20m', rest:120,
      note:'Low handles, forward lean, short fast steps. Record load — sets your baseline.',
      prev_best:rec('Prowler Push_load'), record_key:'Prowler Push_load'});
    else if(w === 2) exs4.push({name:'Prowler Push', format:'standard_sets', sets:4, reps:'20m', rest:120,
      note:'Increase load from W1 if W1 felt manageable. Log load.',
      prev_best:rec('Prowler Push_load'), record_key:'Prowler Push_load'});
    else if(w === 3) exs4.push({name:'Prowler Push', format:'standard_sets', sets:4, reps:'20m', rest:120,
      note:'Match or beat W2 load. Log load.',
      prev_best:rec('Prowler Push_load'), record_key:'Prowler Push_load'});
    else if(w === 4) exs4.push({name:'Prowler Push + Pull', format:'superset', sets:3, rest:120,
      movements:[{name:'Prowler Push',reps:'20m'},{name:'Prowler Pull',reps:'20m'}],
      note:'Push first, turn around, pull back. One length each = one set. Log load.',
      prev_best:rec('Prowler Push + Pull_load'), record_key:'Prowler Push + Pull_load'});
    else if(w === 6) exs4.push({name:'Prowler Pull', format:'standard_sets', sets:4, reps:'20m', rest:120,
      note:'Face away from sled, pull by rope hand-over-hand. Posterior chain dominant. Log load.',
      prev_best:rec('Prowler Pull_load'), record_key:'Prowler Pull_load'});
    else if(w === 7) exs4.push({name:'Prowler Pull', format:'standard_sets', sets:4, reps:'20m', rest:120,
      note:'Match or beat W6 load. Log load.',
      prev_best:rec('Prowler Pull_load'), record_key:'Prowler Pull_load'});
    else if(w === 8) exs4.push({name:'Prowler Push + Pull', format:'superset', sets:4, rest:120,
      movements:[{name:'Prowler Push',reps:'20m'},{name:'Prowler Pull',reps:'20m'}],
      note:'Increase sets from W4. Push first, pull back. Log load.',
      prev_best:rec('Prowler Push + Pull_load'), record_key:'Prowler Push + Pull_load'});
    else if(w === 9) exs4.push({name:'Prowler Push', format:'standard_sets', sets:4, reps:'20m', rest:120,
      note:'Max load you can move with good mechanics. Log load.',
      prev_best:rec('Prowler Push_load'), record_key:'Prowler Push_load'});
    else if(w === 11) exs4.push({name:'Prowler Push + Pull', format:'superset', sets:3, rest:120,
      movements:[{name:'Prowler Push',reps:'20m'},{name:'Prowler Pull',reps:'20m'}],
      note:'Heavy. Log load — this is your prowler benchmark.',
      prev_best:rec('Prowler Push + Pull_load'), record_key:'Prowler Push + Pull_load'});
    else if(w === 12) exs4.push({name:'Prowler Push', format:'standard_sets', sets:5, reps:'20m', rest:120,
      note:'Max load. Final benchmark. Record this load — Block 2 starts here.',
      prev_best:rec('Prowler Push_load'), record_key:'Prowler Push_load'});

    return {name:'Lower Power', week:w, day:d, exercises:exs4};
  }

  return null;
// draftStart — BLAB parking
  // Park BLAB, once. Starting Draft again over Draft must not overwrite the parked BLAB.
  if(s.programme !== 'draft' && (s.active || s.week || (s.log && s.log.length))){
    var wk = {};
    Object.keys(s.records || {}).forEach(function(k){ if(_draftIsWkKey(k)) wk[k] = s.records[k]; });
    s.blab_paused = {
      active: !!s.active, paused: !!s.paused, week: s.week || 1,
      last_completed_day: s.last_completed_day || 0, last_completed_date: s.last_completed_date || null,
      maxes: s.maxes || null, chin_max: s.chin_max || 0, chin_established: !!s.chin_established,
      squat_var: s.squat_var, dl_var: s.dl_var, log: s.log || [],
      calendarSessions: (cal && cal.sessions) || [], records_wk: wk, parkedAt: nowISO
    };
  }

    (isDraft && s.blab_paused ? '<button id="draft-setup-blab" style="width:100%;margin-top:12px;padding:14px;background:transparent;border:1px solid var(--border2);border-radius:var(--radius);font-family:var(--font-d);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:var(--text2);">Switch back to BLAB (Week ' + (s.blab_paused.week || 1) + ')</button>' : '') +

  var bb = document.getElementById('draft-setup-blab');
  if(bb) bb.onclick = function(){
    window.draftReturnToBlab();
    close();
    if(typeof renderTodayScreen === 'function') renderTodayScreen();
    if(typeof navTo === 'function') navTo('today');
  };

  <button onclick="window.blabOpenSetup()" style="width:100%;padding:14px;margin-bottom:12px;background:rgba(200,150,62,0.1);border:1px solid var(--gold);border-radius:var(--radius);font-family:var(--font-d);font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:var(--gold);cursor:pointer;">⚡ Built Like A Badass Setup</button>


// ═══ v4.9.478 — BLAB setup and return flows ═══
// ── Setup (called from diagnostic or settings) ───────────────
window.blabOpenSetup = function(){
  var existing = window.blabGetState() || {};
  var m = existing.maxes || {};

  var overlay = document.createElement('div');
  overlay.id = 'blab-setup-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:var(--bg);z-index:99999;overflow-y:auto;';

  var wrap = document.createElement('div');
  wrap.style.cssText = 'padding:24px 20px 60px;';

  // Header
  var header = document.createElement('div');
  header.innerHTML = '<div style="font-family:var(--font-d);font-size:10px;letter-spacing:4px;text-transform:uppercase;color:var(--gold);margin-bottom:6px;">Programme Setup</div>' +
    '<div style="font-family:var(--font-d);font-size:30px;font-weight:900;text-transform:uppercase;color:var(--text);line-height:1;margin-bottom:8px;">Built Like<br>A Badass</div>' +
    '<div style="font-size:13px;color:var(--text2);line-height:1.6;margin-bottom:28px;">Enter your TRUE 1-rep maxes. Every working set is calculated from these.</div>';
  wrap.appendChild(header);

  // Back button
  var back = document.createElement('button');
  back.textContent = '← Back';
  back.style.cssText = 'background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius);padding:10px 16px;font-family:var(--font-d);font-size:12px;color:var(--text2);cursor:pointer;margin-bottom:24px;display:block;';
  back.onclick = function(){ document.getElementById('blab-setup-overlay').remove(); };
  wrap.insertBefore(back, header);

  // Input helper
  function makeInput(id, label, hint, val){
    var d = document.createElement('div');
    d.style.marginBottom = '16px';
    var l = document.createElement('div');
    l.style.cssText = 'font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--text3);margin-bottom:' + (hint?'4':'8') + 'px;';
    l.textContent = label;
    d.appendChild(l);
    if(hint){ var h=document.createElement('div'); h.style.cssText='font-size:11px;color:var(--text3);margin-bottom:6px;'; h.textContent=hint; d.appendChild(h); }
    var inp = document.createElement('input');
    inp.id = id; inp.type = 'number'; inp.value = val || '';
    inp.style.cssText = 'width:100%;padding:14px;background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);font-family:var(--font-d);font-size:26px;font-weight:700;box-sizing:border-box;outline:none;';
    d.appendChild(inp);
    return d;
  }
  wrap.appendChild(makeInput('blab-bench', 'Bench Press 1RM (kg)', null, m.bench || 130));
  wrap.appendChild(makeInput('blab-squat', 'Back Squat 1RM (kg)', null, m.squat || 150));
  wrap.appendChild(makeInput('blab-dead',  'Deadlift 1RM (kg)', null, m.deadlift || 170));
  wrap.appendChild(makeInput('blab-chin',  'Chin-up Max Reps', 'Enter 0 — establish on Week 1 Day 3', existing.chin_max || 0));

  // Variation selector helper
  var sqVar = existing.squat_var || 'free';
  var dlVar = existing.dl_var || 'conventional';

  function makeVarGroup(label, opts, cur, onChange){
    var d = document.createElement('div');
    d.style.marginBottom = '20px';
    var l = document.createElement('div');
    l.style.cssText = 'font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--text3);margin-bottom:8px;';
    l.textContent = label;
    d.appendChild(l);
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;';
    opts.forEach(function(opt){
      var btn = document.createElement('button');
      btn.textContent = opt.label;
      btn.style.cssText = 'flex:1;padding:12px 6px;background:' + (cur===opt.val?'var(--gold)':'var(--bg2)') + ';border:1px solid var(--border);border-radius:var(--radius);font-family:var(--font-d);font-size:11px;font-weight:700;text-transform:uppercase;color:' + (cur===opt.val?'#000':'var(--text2)') + ';cursor:pointer;';
      btn.onclick = function(){
        onChange(opt.val);
        row.querySelectorAll('button').forEach(function(b){ b.style.background='var(--bg2)'; b.style.color='var(--text2)'; });
        btn.style.background='var(--gold)'; btn.style.color='#000';
      };
      row.appendChild(btn);
    });
    d.appendChild(row);
    return d;
  }

  wrap.appendChild(makeVarGroup('Day 2 Squat Variation',
    [{val:'free',label:'Free Squat'},{val:'box',label:'Box Squat'}],
    sqVar, function(v){ sqVar = v; }
  ));
  wrap.appendChild(makeVarGroup('Day 4 Deadlift Variation',
    [{val:'conventional',label:'Conventional'},{val:'trap',label:'Trap Bar'},{val:'sumo',label:'Sumo'}],
    dlVar, function(v){ dlVar = v; }
  ));

  // Preview
  var preview = document.createElement('div');
  preview.id = 'blab-preview';
  preview.style.cssText = 'background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius);padding:14px 16px;margin-bottom:24px;display:none;';
  wrap.appendChild(preview);

  function updatePreview(){
    var b = parseFloat(document.getElementById('blab-bench').value)||0;
    var s = parseFloat(document.getElementById('blab-squat').value)||0;
    var d = parseFloat(document.getElementById('blab-dead').value)||0;
    if(!b && !s && !d){ preview.style.display='none'; return; }
    preview.style.display='block';
    var html = '<div style="font-family:var(--font-d);font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);margin-bottom:8px;">Week 1 Working Weights</div>';
    if(b) html += '<div style="font-size:12px;color:var(--text2);margin-bottom:4px;">Bench: ' + blabPct(b,72.5) + ' / ' + blabPct(b,77.5) + ' / ' + blabPct(b,82.5) + 'kg</div>';
    if(s) html += '<div style="font-size:12px;color:var(--text2);margin-bottom:4px;">Squat: ' + blabPct(s,72.5) + ' / ' + blabPct(s,77.5) + ' / ' + blabPct(s,82.5) + 'kg</div>';
    if(d) html += '<div style="font-size:12px;color:var(--text2);">Deadlift: ' + blabPct(d,72.5) + ' / ' + blabPct(d,77.5) + ' / ' + blabPct(d,82.5) + 'kg</div>';
    preview.innerHTML = html;
  }

  ['blab-bench','blab-squat','blab-dead','blab-chin'].forEach(function(id){
    setTimeout(function(){
      var el = document.getElementById(id);
      if(el) el.addEventListener('input', updatePreview);
    }, 100);
  });
  setTimeout(updatePreview, 200);

  // Confirm button
  var confirm = document.createElement('button');
  confirm.textContent = 'Start BLAB — Week 1 →';
  confirm.style.cssText = 'width:100%;padding:20px;background:var(--gold);border:none;border-radius:var(--radius);font-family:var(--font-d);font-size:15px;font-weight:900;text-transform:uppercase;letter-spacing:2px;color:#000;cursor:pointer;';
  confirm.onclick = function(){
    var b = parseFloat(document.getElementById('blab-bench').value);
    var s = parseFloat(document.getElementById('blab-squat').value);
    var d = parseFloat(document.getElementById('blab-dead').value);
    var c = parseInt(document.getElementById('blab-chin').value) || 0;
    if(!b || !s || !d){ alert('Please enter all three 1-rep maxes.'); return; }
    var state = {
      active: true, week: 1,
      last_completed_day: 0, last_completed_date: null,
      chin_max: c, chin_established: c > 0,
      squat_var: sqVar, dl_var: dlVar,
      maxes: {bench:b, squat:s, deadlift:d},
      records: {}, log: []
    };
    window.blabSaveState(state);
    document.getElementById('blab-setup-overlay').remove();
    if(typeof renderTodayScreen === 'function') renderTodayScreen();
    if(typeof navTo === 'function') navTo('today');
    alert('BLAB is live. Week 1 Day 1 is ready on your Today screen.');
  };
  wrap.appendChild(confirm);

  overlay.appendChild(wrap);
  document.body.appendChild(overlay);
};

window.draftReturnToBlab = function(){
  var s = window.blabGetState();
  if(!s || s.programme !== 'draft' || !s.blab_paused) return false;
  var b = s.blab_paused, cal = window.blabCalGet();
  s.draft_parked = { draft: s.draft, maxes: s.maxes, week: s.week, last_completed_day: s.last_completed_day,
                     log: s.log, programme_started: s.programme_started, parkedAt: new Date().toISOString() };
  if(s.records) Object.keys(s.records).forEach(function(k){ if(_draftIsWkKey(k)) delete s.records[k]; });
  Object.keys(b.records_wk || {}).forEach(function(k){ s.records[k] = b.records_wk[k]; });
  delete s.programme; delete s.draft;
  s.programme_started = new Date().toISOString();
  s.active = b.active; s.paused = b.paused; s.week = b.week;
  s.last_completed_day = b.last_completed_day; s.last_completed_date = b.last_completed_date;
  s.maxes = b.maxes; s.chin_max = b.chin_max; s.chin_established = b.chin_established;
  s.squat_var = b.squat_var; s.dl_var = b.dl_var; s.log = b.log || [];
  delete s.blab_paused;
  window.blabSaveState(s);
  window.blabCalSave({ sessions: b.calendarSessions || [], customs: ((cal && cal.customs) || []).filter(function(c){ return !c.draft; }) });
  return true;
};

// ── Diagnostic shortcut ──────────────────────────────────────
window._phxDevBlabSetup = function(){ window.blabOpenSetup(); };

// trnProgramme fallback
var _TRN_BLAB_DESC = {
  id:'blab', short:'BLAB', name:'Built Like A Badass', sub:'Built Like A Badass · DeFranco Protocol',
  days:4, weeks:12, gate48:true,
  labels:['','Upper Body','Lower Body','Upper Body — Chins','Lower Power']
};


// ═══ v4.9.479 — Friday recovery session (Friday is now a rest day) — was inside _yearSession ═══
  if(d === 5) return partsSess('Recovery \u2014 Zone 2 + Mobility', 40, [zone2, part('Mobility \u2014 10 min', 'Hips, ankles, t-spine, pecs. Slow, nothing forced.'), gtg]);


// ═══ v4.9.480 — Monday conditioning + Wednesday Speed & Power, replaced (Mon = recovery, Wed = conditioning library) ═══
  // ── MONDAY — CONDITIONING (library A / B / C by week in block; deload = Zone 2) ──
  if(d === 1){
    // v4.9.478: the holding week passed the raw spec as a part (no title, no prescription: a blank card).
    if(P.ph === 0){ var h15 = f1515(2, 8); return partsSess('Conditioning \u2014 15/15 Bike', 30, clean([
      part('Warm-up', '8 min easy bike or row, building the last 2 minutes.'),
      part('15/15 Bike', h15.note, h15), gtg])); }
    if(deload || P.singles || P.taper) return partsSess('Conditioning \u2014 Zone 2', 35, [zone2, gtg]);
    var L = [null,
      [machine('titan-tartarus'), f1515(2, 8 + P.b), lib('aerobic-bikerow')],
      [bikeSprints(10), machine('wod-leg-row'), rhie(6)],
      [rhie(8), machine('titan-tartarus'), lib('aerobic-grind')],
      [machine('titan-tartarus', 4), f1515(1, 10), bikeSprints(6)]][P.ph][wib - 1];
    var nm = L ? (L.name || 'Conditioning') : 'Conditioning';
    return partsSess('Conditioning \u2014 ' + nm, 40, clean([
      part('Warm-up', '8 min easy bike or row, building the last 2 minutes.'),
      L ? part(nm, [(L.movements || []).map(function(m){ return m.name + (m.detail ? ' \u2014 ' + m.detail : ''); }).join('. '),
                    L.guided && L.guided.logOnly && L.guided.entry && L.guided.entry.unit === 'time' ? 'Enter the monitor time for each rep (1:38, 1.38 or 138). The rest starts when you enter it.' : '',
                    L.note || '', L.id === 'aerobic-grind' ? 'The runs are on the treadmill.' : ''].filter(Boolean).join('. ').replace(/\.\s*\./g, '.'), L) : null,
      gtg
    ]));
  }

  // ── FRIDAY — RECOVERY (optional) ──

  // ── WEDNESDAY — SPEED & POWER (Power A odd weeks, Power B even), then core ──
  if(d === 3){
    var powA = (w % 2 === 1);
    var hc = std('Hang Clean (technique)', 5, 2, 'Light and crisp, from just above the knee. ' + (M('clean') ? 'About ' + PC(M('clean'), 65) + ' kg.' : ''), { rest: 90 });
    var ex3 = powA ? [
      std('Box Jump', 5, 3, 'Log the box height (inches) every set; build it up. Step down, never jump down.', { rest: 90 }),
      std('Med Ball Scoop Toss', 4, 3, 'Ball weight in the kg box. Hips first, throw it high and far.', { rest: 60 }),
      std('Bike Sprints \u2014 6 s', 1, 'For score', 'Six 6-second sprints, 60 s easy between.', { guidedSpec: (function(){ var b = bikeSprints(6); b.id = 'yr-bike-6s'; b.name = 'Bike Sprints \u2014 6 s'; b.guided.steps[0].secs = 6; b.format = '6 \u00d7 6 s \u00b7 60 s EASY'; return b; })() }),
      hc
    ] : [
      std('Broad Jump', 5, 2, 'Two-foot take-off, stick the landing. Log your best in the notes.', { rest: 90 }),
      std('Med Ball Slam', 4, 5, 'Ball weight in the kg box. Full extension, slam through the floor.', { rest: 60 }),
      std('KB Swing', 5, 10, '24 kg. Hips snap, bell floats to chest height.', { rest: 60 }),
      hc
    ];
    if(P.ph !== 0) ex3.push(coreBlock());
    if(P.ph === 5 || P.singles || P.taper) ex3 = ex3.slice(0, 2);
    return sess((P.ph === 0 ? 'Speed & Power (optional)' : 'Speed & Power \u2014 ' + (powA ? 'A' : 'B')), 40, clean(ex3));
  }

