const SAVE_KEY = 'neonlot_v1_save';
let state = null;
let speed = 1;
let animFrame = null;
let shootTimer = null;
let bubbles = [];
let cameraFlash = 0;
let shootActive = null; // live production state
let peopleMode = 'staff';
let moviesMode = 'box';
let tris = { p1: [34,33,33], p2: [34,33,33], p3: [34,33,33] };

// ---------- HELPERS ----------
const clamp = (v, lo=0, hi=100) => Math.max(lo, Math.min(hi, v));
const uid = (p='m') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,6)}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fmt(n) {
  n = Math.round(n || 0);
  if (Math.abs(n) >= 1e9) return (n/1e9).toFixed(2)+'B';
  if (Math.abs(n) >= 1e6) return (n/1e6).toFixed(1)+'M';
  if (Math.abs(n) >= 1e3) return (n/1e3).toFixed(0)+'k';
  return String(n);
}
const fmt$ = n => '$' + fmt(n);
const getYear = w => Math.floor((w-1)/WEEKS_PER_YEAR)+1;
const getWy = w => ((w-1)%WEEKS_PER_YEAR)+1;
const getDateStr = w => `Y${getYear(w)} • ${MONTHS[Math.floor((getWy(w)-1)/2)]} (W${w})`;
const getHQ = () => HQ_TIERS.find(t => t.tier === state.tier) || HQ_TIERS[0];

function toast(msg, tone='pink') {
  const box = document.getElementById('toast-box');
  const el = document.createElement('div');
  const c = tone==='green' ? 'bg-emerald-600/95 border-emerald-300'
    : tone==='gold' ? 'bg-amber-500/95 text-[#161020] border-amber-200'
    : tone==='cyan' ? 'bg-cyan-600/95 border-cyan-200'
    : 'bg-[#d91452]/95 border-pink-200';
  el.className = `toast-anim px-3.5 py-1.5 rounded-full text-[11px] font-bold border shadow-lg ${c}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}
function addFeed(txt) { state.feed.unshift(`[W${state.week}] ${txt}`); if (state.feed.length > 30) state.feed.pop(); }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch(e){} }
function openModal(html) { document.getElementById('modal-box').innerHTML = html; document.getElementById('modal-overlay').classList.remove('hidden'); }
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }

// ---------- INIT ----------
function initApp() {
  populateStaticSelects();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.studioName && p.staff) { state = p; showApp(); return; }
    }
  } catch(e) { localStorage.removeItem(SAVE_KEY); }
}

function populateStaticSelects() {
  document.getElementById('mv-genre').innerHTML = Object.keys(GENRES).map(g => `<option value="${g}">${g}</option>`).join('');
  document.getElementById('mv-topic').innerHTML = TOPICS.map(t => `<option value="${t}">${t}</option>`).join('');
  document.getElementById('mv-dp').innerHTML = FREELANCE_DP.map(x => `<option value="${x.id}">${x.name}</option>`).join('');
  document.getElementById('mv-score').innerHTML = FREELANCE_SCORE.map(x => `<option value="${x.id}">${x.name}</option>`).join('');
  document.getElementById('mv-fx').innerHTML = FREELANCE_FX.map(x => `<option value="${x.id}">${x.name}</option>`).join('');
}

function startNewGame() {
  const studioName = (document.getElementById('setup-studio').value || '').trim().slice(0,20) || 'Neon Pictures';
  const founder = (document.getElementById('setup-founder').value || '').trim().slice(0,16) || 'Ricky';
  state = {
    studioName, founder,
    tier: 1, week: 1, cash: 28000, ideas: 12, rep: 12,
    staff: [],
    movies: [],
    activeBox: [],
    rivals: RIVALS.map(r => ({ ...r, weekGross: r.base })),
    tech: [],
    discoveredCombos: {},
    discoveredSliders: {},
    trophies: ['Garage Opened'],
    feed: [`@variety: ${esc(studioName)} opened its doors in a busted garage. Good luck, ${esc(founder)}.`]
  };
  save(); showApp();
}

function showApp() {
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');
  setupCanvas();
  renderAll();
  startCanvasLoop();
}

// ---------- LINKED 100% SLIDERS ----------
function syncTri(prefix, key, val) {
  val = clamp(parseInt(val,10)||10, 10, 80);
  const idx = { a:0, b:1, c:2 }[key];
  const others = [0,1,2].filter(i => i !== idx);
  const arr = [...tris[prefix]];
  const rem = 100 - val;
  const oldSum = arr[others[0]] + arr[others[1]];
  let x = oldSum > 0 ? Math.round((arr[others[0]] / oldSum) * rem) : Math.floor(rem / 2);
  x = clamp(x, 10, rem - 10);
  arr[idx] = val; arr[others[0]] = x; arr[others[1]] = rem - x;
  tris[prefix] = arr;
  ['a','b','c'].forEach((k, i) => {
    const el = document.getElementById(`${prefix}-${k}`);
    const lbl = document.getElementById(`${prefix}-${k}-v`);
    if (el) el.value = arr[i];
    if (lbl) lbl.textContent = arr[i] + '%';
  });
}

// ---------- TABS ----------
function switchTab(t) {
  ['studio','people','movies','tech'].forEach(k => {
    document.getElementById('tab-'+k).classList.toggle('hidden', k !== t);
    document.getElementById('nav-'+k).className = k === t ? 'nav-active' : 'nav-idle';
  });
  renderAll();
}
function setPeopleMode(m) {
  peopleMode = m;
  document.getElementById('people-staff').classList.toggle('hidden', m !== 'staff');
  document.getElementById('people-actors').classList.toggle('hidden', m !== 'actors');
  document.getElementById('pm-staff').className = m==='staff' ? 'sub-active' : 'sub-idle';
  document.getElementById('pm-actors').className = m==='actors' ? 'sub-active' : 'sub-idle';
  renderPeople();
}
function setMoviesMode(m) {
  moviesMode = m;
  ['box','vault','notes'].forEach(k => {
    document.getElementById('movies-'+k).classList.toggle('hidden', k !== m);
    document.getElementById('mm-'+k).className = k===m ? 'sub-active' : 'sub-idle';
  });
  renderMovies();
}
function toggleSpeed() {
  speed = speed === 1 ? 2 : 1;
  document.getElementById('btn-speed').textContent = speed + 'x';
}

// ---------- GREENLIGHT & BUDGET ----------
function getCastFee(actor, isSequel) {
  return Math.round(actor.fee * (isSequel ? 1.8 : 1.0));
}

function calcGreenlightCost() {
  const g = GENRES[document.getElementById('mv-genre').value || 'Horror'];
  const seqId = document.getElementById('mv-sequel').value;
  const isSeq = Boolean(seqId);
  const lead = ACTORS.find(a => a.id === document.getElementById('mv-lead').value) || ACTORS[0];
  const co = ACTORS.find(a => a.id === document.getElementById('mv-costar').value);
  const dp = FREELANCE_DP.find(x => x.id === document.getElementById('mv-dp').value) || FREELANCE_DP[0];
  const sc = FREELANCE_SCORE.find(x => x.id === document.getElementById('mv-score').value) || FREELANCE_SCORE[0];
  const fx = FREELANCE_FX.find(x => x.id === document.getElementById('mv-fx').value) || FREELANCE_FX[0];
  const prodDiscount = state.staff.some(s => s.costCut) ? 0.92 : 1.0;
  const total = Math.round((g.cost + getCastFee(lead, isSeq) + (co ? getCastFee(co, isSeq) : 0) + dp.cost + sc.cost + fx.cost) * prodDiscount);
  return { total, g, lead, co, dp, sc, fx, seqId, isSeq };
}

function refreshGreenlight() {
  if (!state) return;
  const seqSel = document.getElementById('mv-sequel');
  const prevSeq = seqSel.value;
  const canSeq = state.tech.includes('sequels');
  const hitMovies = canSeq ? state.movies.filter(m => m.tierLabel === 'HIT' || m.tierLabel === 'BLOCKBUSTER' || m.tierLabel === 'PHENOMENON') : [];
  seqSel.innerHTML = `<option value="">${canSeq ? 'Original IP' : 'Original IP (Unlock Sequels in Lab)'}</option>` +
    hitMovies.map(m => `<option value="${m.id}">Sequel to ${esc(m.title)}</option>`).join('');
  if (prevSeq && [...seqSel.options].some(o => o.value === prevSeq)) seqSel.value = prevSeq;

  const leadSel = document.getElementById('mv-lead');
  const coSel = document.getElementById('mv-costar');
  const pLead = leadSel.value, pCo = coSel.value;
  const avail = ACTORS.filter(a => a.reqRep <= state.rep);
  const isSeq = Boolean(seqSel.value);
  leadSel.innerHTML = avail.map(a => `<option value="${a.id}">${a.name} (${fmt$(getCastFee(a,isSeq))})</option>`).join('');
  coSel.innerHTML = `<option value="">No Co-Star</option>` + avail.map(a => `<option value="${a.id}">${a.name} (${fmt$(getCastFee(a,isSeq))})</option>`).join('');
  if (pLead && avail.some(a => a.id === pLead)) leadSel.value = pLead;
  if (pCo && avail.some(a => a.id === pCo)) coSel.value = pCo;

  const calc = calcGreenlightCost();
  document.getElementById('gl-cost-pill').textContent = `Budget: ${fmt$(calc.total)}`;
  let chem = 'Solo lead focus';
  if (calc.co && calc.co.id === calc.lead.id) chem = 'Pick a different Co-Star!';
  else if (calc.co) {
    if (calc.lead.ego >= 75 && calc.co.ego >= 75) chem = '🔥 High Ego Clash (+Buzz & Drama!)';
    else if (calc.lead.vibe === calc.co.vibe) chem = '✨ Great Chemistry!';
    else chem = 'Solid pairing';
  }
  document.getElementById('gl-chem-hint').textContent = chem;
}

// ---------- 3-PHASE GAME DEV TYCOON SHOOT ----------
function sliderScore(actual, ideal) {
  const diff = Math.abs(actual[0]-ideal[0]) + Math.abs(actual[1]-ideal[1]) + Math.abs(actual[2]-ideal[2]);
  return clamp(100 - diff * 1.4, 25, 100);
}

function beginMovieShoot() {
  if (shootActive) return toast('A shoot is already rolling!', 'gold');
  const title = (document.getElementById('mv-title').value || '').trim().slice(0,32);
  if (!title) return toast('Name your movie first!', 'pink');
  const c = calcGreenlightCost();
  if (c.co && c.co.id === c.lead.id) return toast('Lead & Co-Star must be different actors!', 'pink');
  if (state.cash < c.total) return toast(`Need ${fmt$(c.total)}! Run a Side Hustle first.`, 'pink');

  state.cash -= c.total;
  const genre = document.getElementById('mv-genre').value;
  const topic = document.getElementById('mv-topic').value;
  const rating = document.getElementById('mv-rating').value;
  const seqParent = c.seqId ? state.movies.find(m => m.id === c.seqId) : null;

  shootActive = {
    title, genre, topic, rating,
    budget: c.total, lead: c.lead, co: c.co, dp: c.dp, sc: c.sc, fx: c.fx,
    seqParent,
    p1: [...tris.p1], p2: [34,33,33], p3: [34,33,33],
    script: 10, perf: 10, vis: 10, buzz: 10, ideas: 2,
    grossMult: 1.0, phase: 1, progress: 0, eventFired: false,
    releaseWindow: 'sum', premiere: false
  };

  document.getElementById('btn-roll').disabled = true;
  document.getElementById('btn-next-wk').disabled = true;
  document.getElementById('shoot-hud').classList.remove('hidden');
  document.getElementById('shoot-hud-title').textContent = `PHASE 1 // ${title.toUpperCase()}`;
  renderHUD();
  runPhaseInterval();
}

function runPhaseInterval() {
  clearInterval(shootTimer);
  const sBonus = state.staff.reduce((a,x)=>a+x.s,0);
  const pBonus = state.staff.reduce((a,x)=>a+x.p,0);
  const vBonus = state.staff.reduce((a,x)=>a+x.v,0);

  shootTimer = setInterval(() => {
    if (!shootActive) return clearInterval(shootTimer);
    shootActive.progress += 4.5 * speed;

    // Pop floating GDT bubbles on the studio canvas!
    if (Math.random() < 0.42) {
      const p = shootActive;
      const roll = Math.random();
      if (roll < 0.22) {
        p.ideas += 1; spawnBubble('💡 +1 Idea', '#05d9e8');
      } else if (p.phase === 1) {
        const g = 2 + Math.floor((sBonus * 0.12) + Math.random()*3);
        p.script += g; spawnBubble(`+${g} Script`, '#f5c451');
      } else if (p.phase === 2) {
        if (Math.random() < 0.5) {
          const g = 2 + Math.floor((pBonus * 0.12) + (p.lead.cred/25) + Math.random()*3);
          p.perf += g; spawnBubble(`+${g} Act`, '#ff79a5');
        } else {
          const g = 2 + Math.floor((vBonus * 0.12) + (p.dp.vis/12) + Math.random()*3);
          p.vis += g; spawnBubble(`+${g} Vis`, '#05d9e8');
        }
      } else {
        const g = 2 + Math.floor(Math.random()*4);
        p.buzz += g; spawnBubble(`+${g} Buzz`, '#ff4b84');
      }
    }

    // Trigger juicy mid-shoot drama halfway through Phase 2
    if (shootActive.phase === 2 && !shootActive.eventFired && shootActive.progress >= 50) {
      shootActive.eventFired = true;
      clearInterval(shootTimer);
      triggerOnSetEvent();
      return;
    }

    updateShootHUD();
    if (shootActive.progress >= 100) {
      clearInterval(shootTimer);
      shootActive.progress = 100;
      updateShootHUD();
      if (shootActive.phase === 1) openPhase2Modal();
      else if (shootActive.phase === 2) openPhase3Modal();
      else finishAndRevealMovie();
    }
  }, 110);
}

function updateShootHUD() {
  if (!shootActive) return;
  document.getElementById('shoot-hud-bar').style.width = Math.min(100, shootActive.progress) + '%';
  document.getElementById('shoot-hud-stats').textContent = `S:${shootActive.script} P:${shootActive.perf} V:${shootActive.vis} 💡:${shootActive.ideas}`;
}

function triggerOnSetEvent() {
  const highEgo = shootActive.lead.ego >= 75 || (shootActive.co && shootActive.co.ego >= 75);
  const ev = highEgo && Math.random() < 0.65 ? ON_SET_EVENTS[0] : ON_SET_EVENTS[Math.floor(Math.random()*ON_SET_EVENTS.length)];
  openModal(`
    <span class="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-[#ff2a6d]/20 text-[#ff79a5] border border-[#ff2a6d]/40 mb-1">On-Set Chaos</span>
    <h3 class="font-marquee text-2xl tracking-wider text-[#f5c451] mb-1">${ev.title}</h3>
    <p class="text-xs text-slate-300 mb-3">${ev.desc}</p>
    <div class="space-y-2">
      ${ev.choices.map((c,i) => `<button onclick="resolveSetEvent(${ON_SET_EVENTS.indexOf(ev)},${i})" class="w-full p-2.5 rounded-xl bg-white/5 border border-white/20 text-left text-xs font-bold hover:border-[#f5c451]">${c.text}</button>`).join('')}
    </div>
  `);
}
function resolveSetEvent(evIdx, cIdx) {
  const msg = ON_SET_EVENTS[evIdx].choices[cIdx].fn(shootActive, state);
  toast(msg, 'gold');
  addFeed(`@tmz: On "${esc(shootActive.title)}" — ${msg}`);
  closeModal(); renderHUD(); runPhaseInterval();
}

function openPhase2Modal() {
  tris.p2 = [34,33,33];
  openModal(`
    <span class="text-[10px] font-bold uppercase text-[#05d9e8]">Phase 2 of 3</span>
    <h3 class="font-marquee text-2xl tracking-wider text-white mb-2">ON-SET PRODUCTION</h3>
    <div class="space-y-2 mb-4">
      <div class="slider-row"><span>Acting</span><input id="p2-a" type="range" min="10" max="80" value="34" oninput="syncTri('p2','a',this.value)" class="neon-range" /><b id="p2-a-v">34%</b></div>
      <div class="slider-row"><span>Visuals</span><input id="p2-b" type="range" min="10" max="80" value="33" oninput="syncTri('p2','b',this.value)" class="neon-range" /><b id="p2-b-v">33%</b></div>
      <div class="slider-row"><span>FX / Stunts</span><input id="p2-c" type="range" min="10" max="80" value="33" oninput="syncTri('p2','c',this.value)" class="neon-range" /><b id="p2-c-v">33%</b></div>
    </div>
    <button onclick="startPhase2()" class="w-full py-2.5 rounded-xl font-marquee text-xl tracking-widest neon-btn-red">SHOOT SCENE 2</button>
  `);
}
function startPhase2() {
  shootActive.p2 = [...tris.p2];
  shootActive.phase = 2; shootActive.progress = 0;
  document.getElementById('shoot-hud-title').textContent = `PHASE 2 // ${shootActive.title.toUpperCase()}`;
  closeModal(); runPhaseInterval();
}

function openPhase3Modal() {
  tris.p3 = [34,33,33];
  openModal(`
    <span class="text-[10px] font-bold uppercase text-[#f5c451]">Phase 3 of 3</span>
    <h3 class="font-marquee text-2xl tracking-wider text-white mb-2">EDIT &amp; ROLLOUT</h3>
    <div class="space-y-2 mb-3">
      <div class="slider-row"><span>Editing</span><input id="p3-a" type="range" min="10" max="80" value="34" oninput="syncTri('p3','a',this.value)" class="neon-range" /><b id="p3-a-v">34%</b></div>
      <div class="slider-row"><span>Score</span><input id="p3-b" type="range" min="10" max="80" value="33" oninput="syncTri('p3','b',this.value)" class="neon-range" /><b id="p3-b-v">33%</b></div>
      <div class="slider-row"><span>Marketing</span><input id="p3-c" type="range" min="10" max="80" value="33" oninput="syncTri('p3','c',this.value)" class="neon-range" /><b id="p3-c-v">33%</b></div>
    </div>
    <label class="micro-lbl">Release Window</label>
    <select id="p3-win" class="neon-select w-full mb-2.5">
      ${WINDOWS.map(w => `<option value="${w.id}">${w.label}</option>`).join('')}
    </select>
    <label class="flex items-center gap-2 text-xs font-bold bg-[#f5c451]/10 border border-[#f5c451]/30 rounded-xl px-2.5 py-2 mb-3">
      <input id="p3-prem" type="checkbox" class="accent-[#ff2a6d]" />
      Red Carpet Premiere (+$4k for +16 Buzz)
    </label>
    <button onclick="startPhase3()" class="w-full py-2.5 rounded-xl font-marquee text-xl tracking-widest neon-btn-gold">LOCK EDIT &amp; DROP</button>
  `);
}
function startPhase3() {
  const prem = document.getElementById('p3-prem').checked;
  if (prem && state.cash >= 4000) { state.cash -= 4000; shootActive.premiere = true; shootActive.buzz += 16; }
  shootActive.releaseWindow = document.getElementById('p3-win').value;
  shootActive.p3 = [...tris.p3];
  shootActive.phase = 3; shootActive.progress = 0;
  document.getElementById('shoot-hud-title').textContent = `POST & HYPE // ${shootActive.title.toUpperCase()}`;
  closeModal(); renderHUD(); runPhaseInterval();
}

// ---------- CRITIC REVEAL & BOX OFFICE ----------
function finishAndRevealMovie() {
  const p = shootActive;
  shootActive = null;
  document.getElementById('shoot-hud').classList.add('hidden');
  document.getElementById('btn-roll').disabled = false;
  document.getElementById('btn-next-wk').disabled = false;
  cameraFlash = 1.0;

  const g = GENRES[p.genre];
  const win = WINDOWS.find(w => w.id === p.releaseWindow) || WINDOWS[0];
  const combo = (COMBOS[p.genre] && COMBOS[p.genre][p.topic]) ?? 0;
  const s1 = sliderScore(p.p1, g.p1), s2 = sliderScore(p.p2, g.p2), s3 = sliderScore(p.p3, g.p3);
  const avgSlider = (s1 + s2 + s3) / 3;
  const techBonus = (state.tech.includes('gore') && (p.genre==='Horror'||p.genre==='Thriller') && p.rating==='R') ? 12 : 0;
  const hqBonus = (getHQ().mult - 1) * 14;
  const rawBase = 24 + (avgSlider - 55) * 0.65 + (combo * 9) + (p.lead.cred * 0.25) + (p.sc.mood * 0.25) + (p.fx.fx * 0.16) + (p.dp.vis * 0.16) + techBonus + hqBonus;
  const qual = clamp(Math.round(rawBase + (Math.random()*10 - 5)), 15, 98);

  // 4 Distinct Critics (1-10)
  const mkC = bias => clamp(Math.round(((qual + bias + (Math.random()*16 - 8)) / 10)), 1, 10);
  const cArt = mkC((p.genre==='Drama'||p.genre==='Indie'?8:-4) + (p.rating==='R'?3:0));
  const cPop = mkC((p.buzz > 22 ? 6 : 0) + (p.lead.draw > 35 ? 4 : 0));
  const cNerd = mkC(combo * 6 + (p.fx.fx > 15 ? 4 : 0));
  const cAud = mkC((p.rating==='PG-13'?5:0) + (p.p3[2] > 35 ? 3 : -1));
  const rtPct = clamp(Math.round(((cArt + cPop + cNerd + cAud) / 40) * 100), 10, 99);

  // Opening Weekend Box Office math (realistic scale!)
  const viralBonus = state.tech.includes('viral') ? 1.2 : 1.0;
  const imaxBonus = (state.tech.includes('imax') && (p.genre==='Action'||p.genre==='Sci-Fi')) ? 1.18 : 1.0;
  const seqBoost = p.seqParent ? (state.tech.includes('universe') ? 1.48 : 1.25) : 1.0;
  const octBonus = (win.id === 'oct' && (p.genre==='Horror'||p.genre==='Thriller')) ? 1.35 : 1.0;
  const drawPow = p.lead.draw + (p.co ? p.co.draw * 0.55 : 0);
  const opening = Math.round(
    (8000 + Math.pow(drawPow + state.rep * 0.9, 1.85) * 42) *
    g.mult * win.rev * octBonus * viralBonus * imaxBonus * seqBoost * p.grossMult *
    getHQ().mult * (0.48 + rtPct / 95) * (0.85 + p.buzz / 75)
  );

  // Award points & save Notebook discoveries!
  state.ideas += p.ideas;
  state.discoveredCombos[`${p.genre}|${p.topic}`] = combo;
  state.discoveredSliders[p.genre] = {
    p1: s1 >= 80 ? 'Spot on!' : (p.p1[0] > g.p1[0] ? 'Less Story' : 'More Story'),
    p2: s2 >= 80 ? 'Spot on!' : (p.p2[0] > g.p2[0] ? 'Less Acting' : 'More Acting'),
    p3: s3 >= 80 ? 'Spot on!' : (p.p3[2] > g.p3[2] ? 'Less Promo' : 'More Promo'),
    best: Math.max(state.discoveredSliders[p.genre]?.best || 0, Math.round(avgSlider))
  };

  // Initial payout & live theatrical run (4 wks)
  const estTotal = Math.round(opening * (rtPct >= 75 ? 2.8 : rtPct >= 55 ? 2.1 : 1.55));
  const tierLabel = estTotal >= p.budget * 4 ? 'PHENOMENON'
    : estTotal >= p.budget * 2.4 ? 'BLOCKBUSTER'
    : estTotal >= p.budget * 1.4 ? 'HIT'
    : estTotal >= p.budget * 0.95 ? 'BREAK EVEN' : 'FLOP';

  const mv = {
    id: uid('mv'),
    title: p.title, genre: p.genre, topic: p.topic, rating: p.rating,
    lead: p.lead.name, budget: p.budget,
    opening, totalGross: opening, lastWeek: opening,
    rt: rtPct, critics: [cArt, cPop, cNerd, cAud],
    weeksLeft: 4, tierLabel, poster: g.poster,
    winMult: win.oscar, year: getYear(state.week),
    isSequel: Boolean(p.seqParent)
  };
  state.movies.unshift(mv);
  state.activeBox.unshift(mv.id);
  state.cash += opening;
  state.rep = clamp(state.rep + (rtPct >= 75 ? 6 : rtPct >= 55 ? 3 : -1) + (tierLabel==='BLOCKBUSTER'?5:tierLabel==='HIT'?3:0));
  state.week += 2; // 2 wks elapsed shooting!
  document.getElementById('mv-title').value = '';

  const comboMsg = combo === 2 ? '🔥 Banger Combo!' : combo === 1 ? '👍 Solid Fit' : combo === 0 ? 'Neutral Combo' : '⚠️ Weird Clash';
  addFeed(`@boxoffice: "${esc(mv.title)}" opened to ${fmt$(opening)} (${rtPct}% Fresh) — ${tierLabel}!`);

  showCriticFlipModal(mv, comboMsg);
  save(); renderAll();
}

function showCriticFlipModal(mv, comboMsg) {
  const pubs = ['Arthouse Snob', 'Neon Pop Mag', 'Genre Freaks', 'Crowd Score'];
  openModal(`
    <div class="text-center">
      <span class="text-[10px] font-bold uppercase tracking-widest text-[#f5c451]">Premiere Reviews</span>
      <h3 class="font-marquee text-3xl tracking-wider text-white mt-0.5">${esc(mv.title)}</h3>
      <div class="text-[11px] text-slate-400 mb-3">${mv.genre} × ${mv.topic} • ${comboMsg}</div>
      <div id="flip-grid" class="grid grid-cols-2 gap-2 mb-3"></div>
      <div id="flip-summary" class="hidden space-y-2">
        <div class="p-3 rounded-xl bg-black/40 border border-white/10">
          <div class="font-marquee text-4xl ${mv.rt>=60?'text-emerald-400':'text-rose-400'}">${mv.rt}% ${mv.rt>=60?'FRESH':'ROTTEN'}</div>
          <div class="text-xs font-bold text-[#f5c451]">Opening: ${fmt$(mv.opening)} • Budget: ${fmt$(mv.budget)}</div>
          <div class="text-[10px] font-extrabold mt-0.5 text-cyan-300">${mv.tierLabel} • Hints saved to Notebook</div>
        </div>
        <button onclick="closeModal();switchTab('movies')" class="w-full py-2.5 rounded-xl font-marquee text-xl tracking-widest neon-btn-gold">CHECK BOX OFFICE</button>
      </div>
    </div>
  `);
  const grid = document.getElementById('flip-grid');
  mv.critics.forEach((sc, i) => {
    setTimeout(() => {
      if (!grid) return;
      const el = document.createElement('div');
      el.className = 'flip-in p-2.5 rounded-xl bg-white/5 border border-white/15';
      el.innerHTML = `<div class="text-[9px] font-bold uppercase text-slate-400">${pubs[i]}</div><div class="font-marquee text-3xl ${sc>=7?'text-emerald-400':sc>=5?'text-[#f5c451]':'text-rose-400'}">${sc}/10</div>`;
      grid.appendChild(el);
      if (i === 3) setTimeout(() => { const s = document.getElementById('flip-summary'); if (s) s.classList.remove('hidden'); }, 350);
    }, (i + 1) * 380);
  });
}

// ---------- WEEK PROGRESSION, STAFF, AWARDS ----------
function advanceWeek() {
  if (shootActive) return;
  state.week++;

  // Staff wages every 2 weeks
  if (state.week % 2 === 0 && state.staff.length) {
    const payroll = state.staff.reduce((a,x) => a + x.wage, 0);
    state.cash -= payroll;
    toast(`Staff payroll: -${fmt$(payroll)}`, 'pink');
  }

  // Rivals fluctuate
  state.rivals.forEach(r => { r.weekGross = Math.round(r.base * (0.75 + Math.random()*0.6)); });

  // Active movies in theaters keep earning!
  let boxEarn = 0;
  state.activeBox = state.activeBox.filter(id => {
    const mv = state.movies.find(m => m.id === id);
    if (!mv || mv.weeksLeft <= 0) return false;
    mv.weeksLeft--;
    const decay = mv.rt >= 75 ? 0.68 : mv.rt >= 55 ? 0.52 : 0.38;
    mv.lastWeek = Math.round(mv.lastWeek * decay);
    mv.totalGross += mv.lastWeek;
    boxEarn += mv.lastWeek;
    return mv.weeksLeft > 0;
  });
  if (boxEarn > 0) { state.cash += boxEarn; toast(`Box Office holdover: +${fmt$(boxEarn)}`, 'green'); }

  const wy = getWy(state.week);
  if (wy === 12) openRedCarpetModal('Critics Globes');
  else if (wy === 24) openRedCarpetModal('The Neon Oscars');
  save(); renderAll();
}

function openRedCarpetModal(showName) {
  const elig = state.movies.filter(m => m.year === getYear(state.week) || m.weeksLeft > 0);
  const best = elig.sort((a,b) => (b.rt * b.winMult) - (a.rt * a.winMult))[0];
  if (!best || best.rt < 55) {
    addFeed(`@awards: No nominations at ${showName} this cycle. Bring stronger heat next season!`);
    toast(`${showName}: Snubbed this year.`, 'pink');
    return;
  }
  openModal(`
    <span class="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-[#f5c451]/20 text-[#f5c451] border border-[#f5c451]/40 mb-1">Red Carpet Night</span>
    <h3 class="font-marquee text-3xl tracking-wider text-white">${showName}</h3>
    <p class="text-xs text-slate-300 mb-3">"${esc(best.title)}" (${best.rt}% Fresh) is nominated! Set your carpet play:</p>
    <div class="space-y-2 text-xs mb-3">
      <select id="rc-look" class="neon-select w-full">
        <option value="classic">Look: Classic Velvet Tux / Gown (+Cred)</option>
        <option value="sheer">Look: Sheer Neon Avant-Garde (+Buzz/Rep)</option>
        <option value="chaos">Look: Unbuttoned Chaos (+Viral Risk)</option>
      </select>
      <select id="rc-speech" class="neon-select w-full">
        <option value="humble">Press Answer: Humble Auteur</option>
        <option value="cocky">Press Answer: Cocky Flex</option>
      </select>
    </div>
    <button onclick="resolveRedCarpet('${showName}','${best.id}')" class="w-full py-2.5 rounded-xl font-marquee text-xl tracking-widest neon-btn-gold">OPEN ENVELOPE ✦</button>
  `);
}

function resolveRedCarpet(showName, mvId) {
  const mv = state.movies.find(m => m.id === mvId);
  const look = document.getElementById('rc-look').value;
  const prBonus = state.tech.includes('oscar_pr') ? 0.2 : 0;
  const odds = (mv.rt / 140) * mv.winMult + prBonus + (look==='classic'?0.08:0);
  const won = Math.random() < odds;
  if (won) {
    const label = `${showName} Winner`;
    if (!state.trophies.includes(label)) state.trophies.push(label);
    state.cash += 85000; state.rep = clamp(state.rep + 12); state.ideas += 10;
    cameraFlash = 1.0;
    addFeed(`@oscars: 🏆 "${esc(mv.title)}" WON ${showName}! (+$85k bonus, +12 Rep, +10 💡)`);
    openModal(`
      <div class="text-center space-y-2">
        <div class="text-5xl">🏆</div>
        <h3 class="font-marquee text-3xl text-[#f5c451]">AND THE WINNER IS...</h3>
        <div class="text-sm font-bold text-white">${esc(mv.title)}!</div>
        <div class="text-xs text-emerald-300">+$85k Prestige Bonus • +12 Rep • +10 💡</div>
        <button onclick="closeModal()" class="w-full py-2.5 rounded-xl neon-btn-red font-marquee text-xl mt-2">POP CHAMPAGNE</button>
      </div>
    `);
  } else {
    state.rep = clamp(state.rep + 3);
    addFeed(`@awards: "${esc(mv.title)}" was robbed at ${showName}! Still trending (+3 Rep).`);
    toast(`Robbed at ${showName}! (+3 Rep)`, 'pink');
    closeModal();
  }
  save(); renderAll();
}

// ---------- SIDE HUSTLES & HQ UPGRADES ----------
function openHustleModal() {
  openModal(`
    <h3 class="font-marquee text-2xl text-[#05d9e8] mb-2">QUICK SIDE HUSTLES</h3>
    <p class="text-[11px] text-slate-400 mb-3">Fast cash when your budget is running on fumes.</p>
    <div class="space-y-2">
      <button onclick="doHustle('Car Dealer Commercial',3800,1)" class="w-full p-2.5 rounded-xl bg-white/5 border border-white/15 flex justify-between text-xs font-bold"><span>Car Dealer Commercial</span><span class="text-emerald-300">+$3.8k (1 wk)</span></button>
      <button onclick="doHustle('Pop Star Music Video',9500,2)" class="w-full p-2.5 rounded-xl bg-white/5 border border-white/15 flex justify-between text-xs font-bold"><span>Pop Star Music Video</span><span class="text-emerald-300">+$9.5k (2 wks)</span></button>
      <button onclick="doHustle('Cheesy B-Movie Polish',18000,3)" class="w-full p-2.5 rounded-xl bg-white/5 border border-white/15 flex justify-between text-xs font-bold"><span>B-Movie Script Punch-Up</span><span class="text-emerald-300">+$18k (3 wks)</span></button>
    </div>
    <button onclick="closeModal()" class="w-full mt-3 py-2 rounded-xl bg-white/10 text-xs font-bold">Close</button>
  `);
}
function doHustle(name, pay, wks) {
  state.cash += pay; state.week += wks; state.ideas += 2;
  toast(`+${fmt$(pay)} & +2 💡 from ${name}!`, 'green');
  addFeed(`@hustle: ${esc(state.studioName)} knocked out a ${name} (+${fmt$(pay)}).`);
  closeModal(); save(); renderAll();
}

function openUpgradeHQModal() {
  const next = HQ_TIERS.find(t => t.tier === state.tier + 1);
  if (!next) return openModal(`<h3 class="font-marquee text-2xl text-[#f5c451]">MAX HQ REACHED</h3><p class="text-xs text-slate-300 my-2">You already rule the Hollywood Compound!</p><button onclick="closeModal()" class="w-full py-2 rounded-xl neon-btn-gold font-bold text-xs">Sick</button>`);
  const ok = state.cash >= next.upgradeCost && state.rep >= next.reqRep;
  openModal(`
    <span class="text-[10px] font-bold uppercase text-[#f5c451]">Next Studio Tier</span>
    <h3 class="font-marquee text-3xl text-white">${next.name}</h3>
    <p class="text-xs text-slate-300 mb-3">${next.perk}</p>
    <div class="text-xs space-y-1 mb-4">
      <div>Cost: <b class="${state.cash>=next.upgradeCost?'text-emerald-300':'text-rose-400'}">${fmt$(next.upgradeCost)}</b></div>
      <div>Required Rep: <b class="${state.rep>=next.reqRep?'text-emerald-300':'text-rose-400'}">★ ${next.reqRep}</b></div>
    </div>
    <div class="flex gap-2">
      <button onclick="closeModal()" class="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-bold">Later</button>
      <button onclick="buyHQUpgrade(${next.tier})" class="flex-1 py-2.5 rounded-xl font-marquee text-xl ${ok?'neon-btn-gold':'bg-white/10 text-slate-500'}">MOVE IN</button>
    </div>
  `);
}
function buyHQUpgrade(tier) {
  const next = HQ_TIERS.find(t => t.tier === tier);
  if (!next || state.cash < next.upgradeCost || state.rep < next.reqRep) return toast('Meet cash & rep requirements first!', 'pink');
  state.cash -= next.upgradeCost; state.tier = next.tier; cameraFlash = 1.0;
  toast(`Moved into ${next.name}! 🎉`, 'gold');
  addFeed(`@variety: ${esc(state.studioName)} upgraded to ${next.name}!`);
  closeModal(); save(); renderAll();
}

// ---------- STAFF & TECH ----------
function hireStaff(id) {
  const s = STAFF_POOL.find(x => x.id === id);
  if (!s) return;
  if (state.staff.length >= getHQ().desks) return toast(`Upgrade HQ for more desks (${getHQ().desks} max)!`, 'pink');
  if (state.cash < s.hire) return toast(`Need ${fmt$(s.hire)} signing fee.`, 'pink');
  state.cash -= s.hire; state.staff.push({ ...s });
  toast(`Hired ${s.name} (${s.role})!`, 'cyan');
  addFeed(`@deadline: ${s.name} joined ${esc(state.studioName)} as ${s.role}.`);
  save(); renderAll();
}
function fireStaff(id) {
  state.staff = state.staff.filter(s => s.id !== id);
  toast('Staff member released.', 'pink');
  save(); renderAll();
}
function buyTech(id) {
  const t = TECH_TREE.find(x => x.id === id);
  if (!t || state.tech.includes(id)) return;
  if (state.ideas < t.cost) return toast(`Need 💡 ${t.cost} Ideas!`, 'pink');
  state.ideas -= t.cost; state.tech.push(id);
  toast(`Unlocked: ${t.name}!`, 'gold');
  addFeed(`@studio: Unlocked "${t.name}" in the Lab!`);
  save(); renderAll();
}
function confirmReset() {
  openModal(`
    <h3 class="font-marquee text-2xl text-rose-400">RESET STUDIO?</h3>
    <p class="text-xs text-slate-300 my-2">Deletes your save permanently.</p>
    <div class="flex gap-2">
      <button onclick="closeModal()" class="flex-1 py-2 rounded-xl bg-white/10 text-xs font-bold">Cancel</button>
      <button onclick="localStorage.removeItem(SAVE_KEY);location.reload()" class="flex-1 py-2 rounded-xl bg-rose-600 text-xs font-bold">Reset</button>
    </div>
  `);
}

// ---------- LIVING HOLLYWOOD NEON STUDIO CANVAS ----------
let ctx, cW = 360, cH = 188, tTick = 0;
function setupCanvas() {
  const cv = document.getElementById('studio-canvas');
  const dpr = window.devicePixelRatio || 1;
  cW = cv.clientWidth || 360; cH = 188;
  cv.width = cW * dpr; cv.height = cH * dpr;
  ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', () => { if (state && document.getElementById('studio-canvas')) setupCanvas(); });

function spawnBubble(text, color) {
  const desks = getDeskPositions(state.tier);
  const idx = Math.floor(Math.random() * Math.max(1, 1 + state.staff.length));
  const pos = desks[idx] || desks[0];
  bubbles.push({ x: pos.x + (Math.random()*24-12), y: pos.y - 26, text, color, life: 1.0 });
}

function getDeskPositions(tier) {
  if (tier === 1) return [{ x: cW*0.5, y: cH*0.72 }];
  if (tier === 2) return [{ x: cW*0.33, y: cH*0.72 }, { x: cW*0.67, y: cH*0.72 }];
  if (tier === 3) return [{ x: cW*0.24, y: cH*0.73 }, { x: cW*0.5, y: cH*0.73 }, { x: cW*0.76, y: cH*0.73 }];
  return [{ x: cW*0.18, y: cH*0.74 }, { x: cW*0.39, y: cH*0.74 }, { x: cW*0.61, y: cH*0.74 }, { x: cW*0.82, y: cH*0.74 }];
}

function drawPerson(x, y, shirt, bob, isShooting) {
  const dy = Math.sin(bob) * (isShooting ? 3.2 : 1.4);
  // Chair
  ctx.fillStyle = '#241b35';
  ctx.fillRect(x - 10, y - 6, 20, 12);
  // Body
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.roundRect(x - 9, y - 16 + dy, 18, 16, 6); ctx.fill();
  // Head
  ctx.fillStyle = '#f2c8a8';
  ctx.beginPath(); ctx.arc(x, y - 24 + dy, 8, 0, Math.PI * 2); ctx.fill();
  // Hair cap
  ctx.fillStyle = '#1d1329';
  ctx.beginPath(); ctx.arc(x, y - 26 + dy, 8, Math.PI, Math.PI * 2); ctx.fill();
}

function startCanvasLoop() {
  if (animFrame) cancelAnimationFrame(animFrame);
  function loop() {
    tTick += 0.06;
    drawStudioScene();
    animFrame = requestAnimationFrame(loop);
  }
  loop();
}

function drawStudioScene() {
  if (!ctx || !state) return;
  const tier = state.tier;

  // Background walls per tier
  const wallGrad = ctx.createLinearGradient(0, 0, 0, cH);
  if (tier === 1) { wallGrad.addColorStop(0,'#1b1424'); wallGrad.addColorStop(1,'#100b16'); }
  else if (tier === 2) { wallGrad.addColorStop(0,'#221933'); wallGrad.addColorStop(1,'#130e20'); }
  else if (tier === 3) { wallGrad.addColorStop(0,'#1a1530'); wallGrad.addColorStop(1,'#0d0a1a'); }
  else { wallGrad.addColorStop(0,'#241438'); wallGrad.addColorStop(0.55,'#151026'); wallGrad.addColorStop(1,'#0a0814'); }
  ctx.fillStyle = wallGrad; ctx.fillRect(0, 0, cW, cH);

  // Subtle wall texture / windows
  if (tier === 1) {
    // Brick hints + bare bulb
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y=18; y<120; y+=16) for (let x=(y%32?0:16); x<cW; x+=36) ctx.fillRect(x, y, 30, 10);
    // Warm flickering bulb
    const flick = 0.85 + Math.sin(tTick * 5) * 0.08;
    const lg = ctx.createRadialGradient(cW/2, 22, 4, cW/2, 60, 110);
    lg.addColorStop(0, `rgba(245,196,81,${0.28*flick})`); lg.addColorStop(1, 'transparent');
    ctx.fillStyle = lg; ctx.fillRect(0,0,cW,cH);
    ctx.strokeStyle='#555'; ctx.beginPath(); ctx.moveTo(cW/2,0); ctx.lineTo(cW/2,20); ctx.stroke();
    ctx.fillStyle='#ffe28a'; ctx.beginPath(); ctx.arc(cW/2,22,5,0,Math.PI*2); ctx.fill();
  } else if (tier === 4) {
    // Giant Hollywood panoramic night window + sweeping spotlight!
    ctx.fillStyle = '#0f0b29';
    ctx.fillRect(cW*0.14, 18, cW*0.72, 76);
    ctx.strokeStyle = 'rgba(245,196,81,0.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(cW*0.14, 18, cW*0.72, 76);
    // City glow
    const beamX = cW*0.5 + Math.sin(tTick * 0.5) * 70;
    const bg = ctx.createLinearGradient(beamX, 94, beamX + 20, 18);
    bg.addColorStop(0,'rgba(245,196,81,0.22)'); bg.addColorStop(1,'transparent');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(beamX-16,94); ctx.lineTo(beamX+30,18); ctx.lineTo(beamX-10,18); ctx.closePath(); ctx.fill();
    // Glowing stars
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i=0;i<14;i++) ctx.fillRect(cW*0.18 + ((i*37)%Math.round(cW*0.64)), 26 + ((i*23)%42), 2, 2);
  } else {
    // Overhead Neon Strip + Rafters for Tier 2 & 3
    ctx.strokeStyle = tier===3 ? '#ff2a6d' : '#05d9e8';
    ctx.lineWidth = 3;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(28, 18); ctx.lineTo(cW-28, 18); ctx.stroke();
    ctx.shadowBlur = 0;
    if (tier === 3) {
      // Backlot rigging lights
      [cW*0.25, cW*0.5, cW*0.75].forEach(lx => {
        const g = ctx.createRadialGradient(lx, 20, 2, lx, 80, 75);
        g.addColorStop(0, shootActive ? 'rgba(255,42,109,0.26)' : 'rgba(245,196,81,0.16)');
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g; ctx.fillRect(lx-80, 18, 160, 120);
      });
    }
  }

  // Hanging Released Movie Posters on the Studio Wall!
  const wallPosters = state.movies.slice(0, tier === 1 ? 2 : tier === 2 ? 4 : 6);
  wallPosters.forEach((mv, i) => {
    const px = 20 + i * 32;
    const py = tier === 4 ? 102 : 42;
    const pg = ctx.createLinearGradient(px, py, px, py+34);
    pg.addColorStop(0, mv.poster[0]); pg.addColorStop(1, mv.poster[1]);
    ctx.fillStyle = pg;
    ctx.fillRect(px, py, 24, 34);
    ctx.strokeStyle = 'rgba(245,196,81,0.75)'; ctx.lineWidth = 1;
    ctx.strokeRect(px, py, 24, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(px+4, py+24, 16, 3);
  });

  // Trophy icons on shelf (Tier 2+)
  const wins = state.trophies.filter(t => t.includes('Winner')).length;
  if (wins > 0 && tier >= 2) {
    for (let i = 0; i < Math.min(wins, 5); i++) {
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(cW - 26 - i * 14, 70, 6, 12);
      ctx.beginPath(); ctx.arc(cW - 23 - i * 14, 67, 3.5, 0, Math.PI*2); ctx.fill();
    }
  }

  // Floor (with Red Carpet strip in Tier 4!)
  ctx.fillStyle = tier === 1 ? '#1a1622' : '#161124';
  ctx.fillRect(0, cH*0.74, cW, cH*0.26);
  if (tier === 4) {
    ctx.fillStyle = '#a81240';
    ctx.fillRect(0, cH*0.80, cW, 18);
    ctx.fillStyle = '#f5c451';
    ctx.fillRect(0, cH*0.79, cW, 2);
  }
  // Baseboard neon trim
  ctx.fillStyle = tier === 1 ? 'rgba(255,255,255,0.08)' : 'rgba(255,42,109,0.45)';
  ctx.fillRect(0, cH*0.74, cW, 2);

  // Desks + Characters (Founder + Hired Staff!)
  const desks = getDeskPositions(tier);
  desks.forEach((d, i) => {
    const isOccupied = i === 0 || Boolean(state.staff[i - 1]);
    // Desk
    ctx.fillStyle = tier === 1 ? '#3b2c25' : '#261e3a';
    ctx.fillRect(d.x - 24, d.y - 2, 48, 20);
    ctx.fillStyle = tier >= 3 ? '#f5c451' : 'rgba(255,255,255,0.2)';
    ctx.fillRect(d.x - 24, d.y - 2, 48, 2);

    // Monitor glow
    ctx.fillStyle = '#05d9e8';
    ctx.fillRect(d.x - 9, d.y - 11, 18, 9);
    if (shootActive && isOccupied) {
      ctx.fillStyle = 'rgba(5,217,232,0.18)';
      ctx.beginPath(); ctx.arc(d.x, d.y - 8, 18, 0, Math.PI*2); ctx.fill();
    }

    if (isOccupied) {
      const shirt = i === 0 ? '#ff2a6d' : state.staff[i - 1].color;
      drawPerson(d.x, d.y - 2, shirt, tTick + i * 1.4, Boolean(shootActive));
    }
  });

  // Floating tiny GDT marquee badge top-right
  ctx.font = 'bold 9px "Space Grotesk"';
  ctx.fillStyle = 'rgba(245,196,81,0.85)';
  ctx.textAlign = 'right';
  ctx.fillText(getHQ().name.toUpperCase(), cW - 10, 14);
  ctx.textAlign = 'left';

  // Floating Production Bubbles
  bubbles.forEach(b => {
    b.y -= 0.7;
    b.life -= 0.018;
    ctx.save();
    ctx.globalAlpha = Math.max(0, b.life);
    ctx.fillStyle = 'rgba(14,11,22,0.88)';
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1.5;
    const tw = ctx.measureText(b.text).width + 12;
    ctx.beginPath(); ctx.roundRect(b.x - tw/2, b.y - 10, tw, 17, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = b.color;
    ctx.textAlign = 'center';
    ctx.font = 'bold 9px "Space Grotesk"';
    ctx.fillText(b.text, b.x, b.y + 2);
    ctx.restore();
  });
  bubbles = bubbles.filter(b => b.life > 0);

  // Camera Flash on Premiere / Upgrade!
  if (cameraFlash > 0.02) {
    ctx.fillStyle = `rgba(255,255,255,${cameraFlash * 0.65})`;
    ctx.fillRect(0, 0, cW, cH);
    cameraFlash *= 0.88;
  }
}

// ---------- UI RENDERERS ----------
function renderAll() {
  if (!state) return;
  renderHUD();
  renderStudioTab();
  renderPeople();
  renderMovies();
  renderTech();
}
function renderHUD() {
  document.getElementById('hud-studio').textContent = state.studioName.toUpperCase();
  document.getElementById('hud-tier-pill').textContent = `T${state.tier}`;
  document.getElementById('hud-date').textContent = getDateStr(state.week);
  document.getElementById('hud-ideas').textContent = `💡 ${state.ideas}`;
  document.getElementById('hud-rep').textContent = `★ ${Math.round(state.rep)}`;
  document.getElementById('hud-cash').textContent = fmt$(state.cash);
  const wy = getWy(state.week);
  document.getElementById('hub-awards-cd').textContent = wy <= 12 ? `Critics Globes in ${12 - wy} wks` : `Neon Oscars in ${24 - wy} wks`;
}
function renderStudioTab() {
  refreshGreenlight();
  document.getElementById('feed-list').innerHTML = state.feed.map(f =>
    `<div class="text-[11px] p-2 rounded-xl bg-black/30 border border-white/10 text-slate-200 leading-snug">${f}</div>`
  ).join('');
}
function renderPeople() {
  const cap = getHQ().desks;
  document.getElementById('staff-cap').textContent = `${state.staff.length}/${cap} Desks`;
  document.getElementById('my-staff-list').innerHTML = state.staff.length ? state.staff.map(s => `
    <div class="p-2.5 rounded-xl bg-black/35 border border-white/10 flex justify-between items-center text-xs">
      <div>
        <div class="font-bold flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:${s.color}"></span>${s.name}</div>
        <div class="text-[10px] text-slate-400">${s.role} • Wage ${fmt$(s.wage)}/2 wks</div>
      </div>
      <button onclick="fireStaff('${s.id}')" class="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-bold">Release</button>
    </div>`).join('') : `<div class="text-xs text-slate-500">No permanent staff hired yet. You're flying solo!</div>`;

  const avail = STAFF_POOL.filter(s => !state.staff.some(h => h.id === s.id));
  document.getElementById('hire-staff-list').innerHTML = avail.map(s => `
    <div class="p-2.5 rounded-xl bg-black/30 border border-white/10 flex justify-between items-center text-xs">
      <div>
        <div class="font-bold">${s.name} <span class="text-[#05d9e8] text-[10px]">${s.role}</span></div>
        <div class="text-[10px] text-slate-400">Sign: ${fmt$(s.hire)} • Wage: ${fmt$(s.wage)}/2w</div>
      </div>
      <button onclick="hireStaff('${s.id}')" class="px-3 py-1.5 rounded-xl text-[10px] font-bold neon-btn-gold">Hire</button>
    </div>`).join('');

  document.getElementById('actors-catalog').innerHTML = ACTORS.map(a => {
    const locked = a.reqRep > state.rep;
    return `
      <div class="p-2.5 rounded-xl bg-black/30 border ${locked?'border-white/5 opacity-50':'border-white/15'} flex justify-between items-center text-xs">
        <div>
          <div class="font-bold">${a.name} <span class="text-[9px] px-1.5 py-0.5 rounded bg-[#ff2a6d]/20 text-[#ff79a5]">${a.tier}</span></div>
          <div class="text-[10px] text-slate-400">Draw ${a.draw} • Cred ${a.cred} • Ego ${a.ego}% • ${a.vibe}</div>
        </div>
        <div class="text-right font-bold text-[11px] ${locked?'text-slate-500':'text-emerald-300'}">${locked?`★ ${a.reqRep}+`:fmt$(a.fee)}</div>
      </div>`;
  }).join('');
}
function renderMovies() {
  const rows = [
    ...state.rivals.map(r => ({ title: r.title, sub: r.name, gross: r.weekGross, isMe: false })),
    ...state.activeBox.map(id => state.movies.find(m => m.id === id)).filter(Boolean).map(m => ({ title: m.title, sub: `${state.studioName} (${m.rt}%)`, gross: m.lastWeek, isMe: true }))
  ].sort((a,b) => b.gross - a.gross).slice(0,5);

  document.getElementById('box-office-list').innerHTML = rows.map((r,i) => `
    <div class="flex justify-between items-center px-2.5 py-2 rounded-xl border ${r.isMe?'bg-[#ff2a6d]/15 border-[#ff2a6d]/60':'bg-black/30 border-white/10'}">
      <div class="flex items-center gap-2 min-w-0">
        <span class="font-marquee text-xl w-4 ${i===0?'text-[#f5c451]':'text-slate-500'}">${i+1}</span>
        <div class="min-w-0">
          <div class="text-xs font-bold truncate">${esc(r.title)} ${r.isMe?'★':''}</div>
          <div class="text-[9px] text-slate-400 truncate">${esc(r.sub)}</div>
        </div>
      </div>
      <span class="text-xs font-bold text-emerald-300 shrink-0">${fmt$(r.gross)}</span>
    </div>`).join('');

  document.getElementById('poster-grid').innerHTML = state.movies.length ? state.movies.map(m => `
    <div class="rounded-2xl overflow-hidden border border-[#f5c451]/40 shadow-lg flex flex-col">
      <div class="h-28 p-2.5 flex flex-col justify-between" style="background:linear-gradient(160deg,${m.poster[0]},${m.poster[1]})">
        <span class="text-[9px] font-bold uppercase tracking-wider text-white/80">${m.genre} • ${m.rating}</span>
        <div class="font-marquee text-xl leading-none text-white drop-shadow">${esc(m.title)}</div>
      </div>
      <div class="p-2 bg-black/60 text-[10px] space-y-0.5">
        <div class="flex justify-between font-bold"><span class="${m.rt>=60?'text-emerald-400':'text-rose-400'}">${m.rt}%</span><span class="text-[#f5c451]">${m.tierLabel}</span></div>
        <div class="text-slate-400">Gross: ${fmt$(m.totalGross)} / ${fmt$(m.budget)}</div>
      </div>
    </div>`).join('') : '<div class="col-span-2 text-xs text-slate-500">Shoot your first movie to fill the poster wall!</div>';

  const cKeys = Object.entries(state.discoveredCombos);
  const sKeys = Object.entries(state.discoveredSliders);
  document.getElementById('notebook-list').innerHTML = (cKeys.length || sKeys.length) ? `
    ${sKeys.map(([g, d]) => `<div class="p-2.5 rounded-xl bg-black/35 border border-[#05d9e8]/30 text-[11px]"><b class="text-[#05d9e8]">${g} Mix (${d.best}/100)</b><div class="text-slate-300 text-[10px]">P1: ${d.p1} • P2: ${d.p2} • P3: ${d.p3}</div></div>`).join('')}
    <div class="grid grid-cols-2 gap-1.5">
      ${cKeys.map(([k,v]) => { const [g,t] = k.split('|'); return `<div class="p-2 rounded-xl bg-black/30 border border-white/10 text-[10px]"><b>${g} × ${t}</b><div class="text-[#f5c451]">${v===2?'🔥 Banger':v===1?'👍 Good':v===0?'Neutral':'⚠️ Clash'}</div></div>`; }).join('')}
    </div>
  ` : '<div class="text-xs text-slate-500">No discoveries yet — release your first film!</div>';
}
function renderTech() {
  document.getElementById('tech-ideas').textContent = `💡 ${state.ideas}`;
  document.getElementById('tech-list').innerHTML = TECH_TREE.map(t => {
    const owned = state.tech.includes(t.id);
    return `
      <div class="p-2.5 rounded-xl bg-black/30 border ${owned?'border-emerald-400/50 bg-emerald-500/10':'border-white/10'} flex justify-between items-center gap-2">
        <div>
          <div class="text-xs font-bold">${t.name}</div>
          <div class="text-[10px] text-slate-400">${t.desc}</div>
        </div>
        ${owned
          ? `<span class="text-[10px] font-bold text-emerald-300 shrink-0">OWNED</span>`
          : `<button onclick="buyTech('${t.id}')" class="px-2.5 py-1.5 rounded-xl text-[10px] font-bold ${state.ideas>=t.cost?'neon-btn-gold':'bg-white/10 text-slate-500'} shrink-0">💡 ${t.cost}</button>`}
      </div>`;
  }).join('');

  document.getElementById('trophies-list').innerHTML = state.trophies.map(t =>
    `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#f5c451]/15 border border-[#f5c451]/40 text-[#f5c451]">🏆 ${esc(t)}</span>`
  ).join('');
}

initApp();
