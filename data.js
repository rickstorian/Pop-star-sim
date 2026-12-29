const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WEEKS_PER_YEAR = 24; // 2 wks/month -> Globes Wk 12, Neon Oscars Wk 24

const HQ_TIERS = [
  { tier: 1, name: 'Busted Garage', desks: 1, upgradeCost: 0, reqRep: 0, mult: 1.0, perk: 'Where legends start broke.' },
  { tier: 2, name: 'Indie Strip-Mall', desks: 2, upgradeCost: 48000, reqRep: 18, mult: 1.25, perk: '2 Staff desks + poster wall + buzz boost.' },
  { tier: 3, name: 'Soundstage Backlot', desks: 3, upgradeCost: 340000, reqRep: 42, mult: 1.65, perk: '3 Staff desks + rigging lights + huge reach.' },
  { tier: 4, name: 'Hollywood Compound', desks: 4, upgradeCost: 2200000, reqRep: 70, mult: 2.25, perk: '4 Staff desks + gold trophy case + A-list aura.' }
];

// Hidden ideal sliders per phase (p1: Story/Dialogue/Pacing, p2: Acting/Visuals/FX, p3: Edit/Score/Marketing)
const GENRES = {
  Horror:   { cost: 5500,  p1: [25, 25, 50], p2: [30, 35, 35], p3: [40, 35, 25], poster: ['#2d0a1f','#ff2a6d'], mult: 1.15 },
  'Rom-Com':{ cost: 6500,  p1: [30, 50, 20], p2: [55, 25, 20], p3: [30, 35, 35], poster: ['#4a1040','#f5c451'], mult: 1.10 },
  Comedy:   { cost: 5000,  p1: [25, 55, 20], p2: [55, 20, 25], p3: [45, 20, 35], poster: ['#113040','#05d9e8'], mult: 1.05 },
  Drama:    { cost: 7000,  p1: [50, 35, 15], p2: [60, 25, 15], p3: [40, 40, 20], poster: ['#1c182e','#d4af37'], mult: 0.95 },
  Thriller: { cost: 7500,  p1: [40, 25, 35], p2: [40, 35, 25], p3: [45, 35, 20], poster: ['#0e1a2b','#ff5e62'], mult: 1.12 },
  Action:   { cost: 14000, p1: [20, 20, 60], p2: [20, 40, 40], p3: [35, 30, 35], poster: ['#3d1308','#ff8c00'], mult: 1.45 },
  'Sci-Fi': { cost: 16000, p1: [40, 20, 40], p2: [25, 45, 30], p3: [30, 40, 30], poster: ['#061b33','#00e5ff'], mult: 1.50 },
  Indie:    { cost: 4000,  p1: [45, 40, 15], p2: [55, 30, 15], p3: [45, 35, 20], poster: ['#262335','#a78bfa'], mult: 0.78 }
};

// Hidden synergy (+2 banger, +1 good, 0 ok, -1 clash)
const TOPICS = ['Summer Camp','Fake Dating','True Crime','Space Heist','High School','Haunted House','Revenge','Showbiz Satire','Holiday','Apocalypse'];
const COMBOS = {
  Horror:   { 'Summer Camp': 2, 'Haunted House': 2, 'True Crime': 1, 'Apocalypse': 1, 'High School': 1, 'Holiday': -1, 'Fake Dating': -1 },
  'Rom-Com':{ 'Fake Dating': 2, 'Holiday': 2, 'High School': 1, 'Showbiz Satire': 1, 'Haunted House': -1, 'True Crime': -1 },
  Comedy:   { 'High School': 2, 'Showbiz Satire': 2, 'Fake Dating': 1, 'Summer Camp': 1, 'Holiday': 1, 'True Crime': -1 },
  Drama:    { 'True Crime': 2, 'Showbiz Satire': 2, 'Revenge': 1, 'Holiday': 0, 'Summer Camp': -1, 'Space Heist': -1 },
  Thriller: { 'True Crime': 2, 'Revenge': 2, 'Haunted House': 1, 'Showbiz Satire': 1, 'Fake Dating': -1, 'Holiday': -1 },
  Action:   { 'Revenge': 2, 'Apocalypse': 2, 'Space Heist': 1, 'True Crime': 1, 'Fake Dating': -1, 'Holiday': -1 },
  'Sci-Fi': { 'Space Heist': 2, 'Apocalypse': 2, 'Revenge': 1, 'Haunted House': 1, 'Fake Dating': -1, 'Holiday': -1 },
  Indie:    { 'Showbiz Satire': 2, 'Summer Camp': 1, 'High School': 1, 'True Crime': 1, 'Space Heist': -1, 'Apocalypse': -1 }
};

const WINDOWS = [
  { id: 'feb', label: 'Feb Dump (Easy #1, Low Cash)', rev: 0.82, rival: 0.72, oscar: 0.9 },
  { id: 'sum', label: 'Summer (Huge Cash, Tough Rivals)', rev: 1.48, rival: 1.38, oscar: 0.9 },
  { id: 'oct', label: 'Spooky Oct (Horror/Thriller +35%)', rev: 1.15, rival: 1.0, oscar: 1.05 },
  { id: 'dec', label: 'Dec Awards (Oscar Bait + Prestige)', rev: 1.12, rival: 1.25, oscar: 1.45 }
];

// Freelance Movie Crew hired PER SHOOT
const FREELANCE_DP = [
  { id: 'dp0', name: 'Film Student', cost: 0, vis: 0, buzz: 0 },
  { id: 'dp1', name: 'Indie DP ($3.5k)', cost: 3500, vis: 12, buzz: 3 },
  { id: 'dp2', name: 'Pro Shooter ($14k)', cost: 14000, vis: 24, buzz: 8 },
  { id: 'dp3', name: 'Roger-Tier ($42k)', cost: 42000, vis: 38, buzz: 16 }
];
const FREELANCE_SCORE = [
  { id: 'sc0', name: 'Royalty-Free Loop', cost: 0, mood: 0 },
  { id: 'sc1', name: 'Bedroom Synth ($2k)', cost: 2000, mood: 10 },
  { id: 'sc2', name: 'Film Composer ($10k)', cost: 10000, mood: 22 },
  { id: 'sc3', name: 'Iconic Maestro ($32k)', cost: 32000, mood: 34 }
];
const FREELANCE_FX = [
  { id: 'fx0', name: 'Dollar Store Blood', cost: 0, fx: 0, risk: 0 },
  { id: 'fx1', name: 'Practical Crew ($3k)', cost: 3000, fx: 14, risk: 0 },
  { id: 'fx2', name: 'Stunt Unit ($16k)', cost: 16000, fx: 28, risk: 5 },
  { id: 'fx3', name: 'IMAX Pyro ($48k)', cost: 48000, fx: 44, risk: 12 }
];

// Permanent Studio Staff (live in the studio room!)
const STAFF_POOL = [
  { id: 'st_maya', name: 'Maya Chen', role: 'Staff Writer', hire: 5500, wage: 600, s: 12, p: 4, v: 2, color: '#ff4b84' },
  { id: 'st_diego', name: 'Diego Cruz', role: 'Head Editor', hire: 7500, wage: 800, s: 5, p: 6, v: 11, color: '#05d9e8' },
  { id: 'st_sasha', name: 'Sasha Vale', role: 'PR Shark', hire: 11000, wage: 1100, s: 3, p: 10, v: 6, buzz: 8, color: '#f5c451' },
  { id: 'st_otis', name: 'Otis Grant', role: 'Line Producer', hire: 14000, wage: 1300, s: 6, p: 9, v: 9, costCut: 0.08, color: '#a78bfa' },
  { id: 'st_nina', name: 'Nina Park', role: 'Script Doctor', hire: 26000, wage: 2200, s: 20, p: 7, v: 6, color: '#fb7185' },
  { id: 'st_cole', name: 'Cole Mercer', role: 'VFX Director', hire: 38000, wage: 3000, s: 4, p: 6, v: 22, color: '#38bdf8' }
];

// Casting Pool (Actors)
const ACTORS = [
  { id: 'a_jules', name: 'Jules Lane', tier: 'Rookie', fee: 1500, draw: 8, cred: 12, ego: 20, vibe: 'indie', reqRep: 0 },
  { id: 'a_trey', name: 'Trey Brooks', tier: 'Rookie', fee: 1800, draw: 14, cred: 8, ego: 35, vibe: 'hype', reqRep: 0 },
  { id: 'a_chloe', name: 'Chloe Voss', tier: 'Breakout', fee: 6500, draw: 24, cred: 18, ego: 50, vibe: 'hype', reqRep: 10 },
  { id: 'a_marcus', name: 'Marcus Hale', tier: 'Breakout', fee: 7500, draw: 18, cred: 26, ego: 30, vibe: 'prestige', reqRep: 12 },
  { id: 'a_scarlett', name: 'Valerie Noir', tier: 'Hot Shot', fee: 22000, draw: 36, cred: 24, ego: 82, vibe: 'drama', reqRep: 24 },
  { id: 'a_mateo', name: 'Mateo Sol', tier: 'Hot Shot', fee: 20000, draw: 32, cred: 28, ego: 55, vibe: 'hype', reqRep: 22 },
  { id: 'a_lena', name: 'Lena Sterling', tier: 'A-List', fee: 58000, draw: 48, cred: 42, ego: 65, vibe: 'prestige', reqRep: 42 },
  { id: 'a_dante', name: 'Dante Fox', tier: 'A-List', fee: 64000, draw: 54, cred: 32, ego: 90, vibe: 'drama', reqRep: 44 },
  { id: 'a_grace', name: 'Grace Monroe', tier: 'Icon', fee: 135000, draw: 62, cred: 62, ego: 50, vibe: 'prestige', reqRep: 68 },
  { id: 'a_jax', name: 'Jax Rylan', tier: 'Icon', fee: 150000, draw: 74, cred: 38, ego: 92, vibe: 'hype', reqRep: 70 }
];

// Tech Tree (unlocked with floating 💡 Idea points!)
const TECH_TREE = [
  { id: 'sequels', name: 'Sequels & Franchises', cost: 12, desc: 'Unlock Part 2/3 sequels of Hit movies.' },
  { id: 'gore', name: 'Practical Gore Lab', cost: 14, desc: '+12 Quality on Horror & Thriller R-rated shoots.' },
  { id: 'viral', name: 'Viral Stunt PR', cost: 18, desc: '+20% Opening Weekend buzz on every drop.' },
  { id: 'imax', name: 'IMAX Camera Rig', cost: 24, desc: '+18% Gross on Action & Sci-Fi releases.' },
  { id: 'oscar_pr', name: 'Oscar Campaigning', cost: 26, desc: '+20% Award win odds on Red Carpet nights.' },
  { id: 'universe', name: 'Shared Universe', cost: 36, desc: '+25% Box Office boost on all sequels.' }
];

const ON_SET_EVENTS = [
  {
    title: 'Trailer Hookup Leak!',
    desc: 'TMZ caught your Lead sneaking out of your Co-Star’s trailer at 3AM. Crew is distracted, Twitter is losing its mind.',
    choices: [
      { text: 'Lean into the PR mess (+16 Buzz, -6 Performance)', fn: p => { p.buzz += 16; p.perf -= 6; return 'Tabloids ate it up (+16 Buzz, -6 Performance).'; } },
      { text: 'Shut set down & lecture them (+8 Perf, -4 Buzz)', fn: p => { p.perf += 8; p.buzz = Math.max(0, p.buzz - 4); return 'Awkward energy, killer takes (+8 Performance).'; } }
    ]
  },
  {
    title: 'Exec Wants It PG-13',
    desc: 'Distributors are sweating over the wild ending and beg you to trim the sharpest scenes.',
    choices: [
      { text: 'Keep it unhinged (+12 Quality, +6 Ideas)', fn: p => { p.script += 10; p.ideas += 6; return 'Fans are gonna obsess over that ending (+10 Script, +6 💡).'; } },
      { text: 'Trim it for broader cash (+12% Gross, -7 Script)', fn: p => { p.grossMult *= 1.12; p.script = Math.max(0, p.script - 7); return 'Safer cut, wider crowds (+12% Gross, -7 Script).'; } }
    ]
  },
  {
    title: 'Improvised Scene Goes Feral',
    desc: 'Your Lead went totally off-script mid-take and the whole crew gasped dead silent.',
    choices: [
      { text: 'Keep it in the movie! (+14 Perf, +4 Ideas)', fn: p => { p.perf += 14; p.ideas += 4; return 'Pure lightning in a bottle (+14 Performance, +4 💡).'; } },
      { text: 'Play it safe by the book (+6 Visuals)', fn: p => { p.vis += 6; return 'Clean continuity locked (+6 Visuals).'; } }
    ]
  },
  {
    title: 'Storm Flooded the Set',
    desc: 'Rain wiped out an outdoor shoot day right as lighting crew waited on overtime.',
    choices: [
      { text: 'Pay $3k overtime to shoot in the rain (+14 Vis)', fn: (p, s) => { s.cash = Math.max(0, s.cash - 3000); p.vis += 14; return 'Iconic soaked cinematography (-$3k, +14 Visuals).'; } },
      { text: 'Rewrite as tense indoor bottle scene (+8 Script)', fn: p => { p.script += 8; return 'Scrappy indie pivot worked (+8 Script).'; } }
    ]
  }
];

const RIVALS = [
  { name: 'Crimson Pictures', title: 'BLOOD BEACH', base: 420000 },
  { name: 'Goldline Studios', title: 'SOLAR DRIFT', base: 680000 },
  { name: 'Apex Cinema', title: 'LAST VOW', base: 290000 },
  { name: 'Verve Pictures', title: 'MIDTOWN JINX', base: 195000 }
];
