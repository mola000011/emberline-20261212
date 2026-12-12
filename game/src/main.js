// EMBERLINE — a roguelike deckbuilder about the last ember-train crossing a frozen world.
// You are the conductor. Your deck is coal, steam and crew; the cold itself rides against you.
// Original game: every card, enemy, station and line of art below was written for this entry.

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';

// ---------- deterministic seed (same seed = same run, shareable in the HUD) ----------
function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
let rngState = hashSeed(params.get('seed') || 'emberline-1');
function rnd() { rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0; return rngState / 4294967296; }
function ri(n) { return Math.floor(rnd() * n); }
function pick(list) { return list[ri(list.length)]; }
function shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- cards: the deck is the train ----------
const CARDS = {
  stoke:    { name:'Stoke the Boiler', kind:'attack', cost:1, art:'♨', text:'Deal 7 damage. Gain 1 Heat.', dmg:7, heat:1 },
  rivet:    { name:'Rivet Gun', kind:'attack', cost:1, art:'✦', text:'Deal 5 damage twice.', dmg:5, hits:2 },
  plow:     { name:'Snowplow Charge', kind:'attack', cost:2, art:'➤', text:'Deal 14 damage. Apply 1 Weak.', dmg:14, weak:1 },
  cinder:   { name:'Cinder Volley', kind:'attack', cost:1, art:'✹', text:'Deal 4 damage to ALL enemies.', dmg:4, all:true },
  lance:    { name:'Ember Lance', kind:'attack', cost:2, art:'†', text:'Deal 11 damage. +2 per Heat.', dmg:11, heatScale:2 },
  coal:     { name:'Black Coal', kind:'skill', cost:0, art:'⬢', text:'Gain 2 Heat. Exhaust.', heat:2, exhaust:true },
  plate:    { name:'Iron Plating', kind:'skill', cost:1, art:'▣', text:'Gain 9 Block.', block:9 },
  steam:    { name:'Steam Veil', kind:'skill', cost:1, art:'☁', text:'Gain 6 Block. Draw 1 card.', block:6, draw:1 },
  brake:    { name:'Emergency Brake', kind:'skill', cost:1, art:'◎', text:'Gain 13 Block. Lose 1 Heat.', block:13, heat:-1 },
  crew:     { name:'Crew Shift', kind:'skill', cost:1, art:'⚑', text:'Draw 2 cards. Gain 1 energy.', draw:2, energy:1 },
  thaw:     { name:'Thaw the Rails', kind:'skill', cost:1, art:'☀', text:'Apply 2 Vulnerable. Draw 1.', vuln:2, draw:1 },
  whistle:  { name:'Dawn Whistle', kind:'skill', cost:0, art:'♪', text:'Gain 1 energy. Exhaust.', energy:1, exhaust:true },
  furnace:  { name:'Second Furnace', kind:'power', cost:2, art:'♜', text:'Power: at turn start, gain 1 Heat.', power:'furnace' },
  conductor:{ name:"Conductor's Coat", kind:'power', cost:1, art:'♞', text:'Power: gain 3 Block each turn.', power:'coat' },
  overdrive:{ name:'Overdrive', kind:'power', cost:2, art:'⚙', text:'Power: attacks deal +2 damage.', power:'overdrive' },
  avalanche:{ name:'Controlled Slide', kind:'attack', cost:2, art:'▼', text:'Deal 9 to ALL. Gain 8 Block.', dmg:9, all:true, block:8 },
  heart:    { name:'Heart of the Engine', kind:'attack', cost:3, art:'♥', text:'Deal 24 damage. Exhaust.', dmg:24, exhaust:true },
  lantern:  { name:'Signal Lantern', kind:'skill', cost:1, art:'✧', text:'Heal 4. Gain 5 Block. Exhaust.', heal:4, block:5, exhaust:true },
};
const REWARD_POOL = Object.keys(CARDS).filter((k) => !['stoke','plate'].includes(k));

// ---------- enemies: the cold has a crew too ----------
const ENEMIES = [
  { name:'Frost Hound', hp:34, art:'hound', moves:[['bite',8],['bite',8],['howl',0]] },
  { name:'Icicle Revenant', hp:42, art:'revenant', moves:[['shard',9],['veil',0],['shard',11]] },
  { name:'Tunnel Wraith', hp:38, art:'wraith', moves:[['chill',7],['chill',7],['scream',12]] },
  { name:'Glacier Brute', hp:58, art:'brute', moves:[['slam',13],['brace',0],['slam',15]] },
  { name:'Whiteout Twins', hp:30, art:'twins', pair:true, moves:[['gust',6],['gust',8],['whiteout',0]] },
  { name:'The Frozen Signalman', hp:66, art:'signalman', elite:true, moves:[['redsignal',12],['switch',0],['derail',16]] },
  { name:'THE BLIZZARD WARDEN', hp:118, art:'warden', boss:true, moves:[['avalanche',16],['deepfreeze',0],['avalanche',19],['heartstop',22]] },
];
const RELICS = [
  { id:'kettle', name:'☕ Brass Kettle', text:'Heal 3 after each fight.' },
  { id:'bell', name:'🔔 Station Bell', text:'Draw 1 extra card on turn 1.' },
  { id:'coalcart', name:'⬢ Extra Coal Car', text:'Start each fight with 2 Heat.' },
  { id:'plowblade', name:'➤ Plow Blade', text:'First attack each turn deals +4.' },
  { id:'wool', name:'🧣 Wool Lining', text:'Gain 4 Block at fight start.' },
  { id:'map', name:'🗺 Torn Timetable', text:'Earn 12 extra gold per fight.' },
];
const STATION_NAMES = ['Ashford','Low Siding','Pine Hollow','The Cut','Vesper Junction','Halfway House','Gale Viaduct','Stillwater','Emberfall','Last Signal','The White Mile','DAWN TERMINUS'];

// ---------- run state ----------
const S = {
  screen:'title', seed:params.get('seed') || 'emberline-1', hp:72, maxHp:72, gold:60,
  deck:[], relics:[], station:0, route:[], log:[], combat:null, reward:null, sound:true, turn:0,
};
function starterDeck() {
  return ['stoke','stoke','stoke','stoke','rivet','plate','plate','plate','steam','coal'].map((id) => ({ id, up:false }));
}
function makeRoute() {
  const kinds = ['fight','fight','event','fight','elite','rest','fight','shop','fight','elite','rest','boss'];
  return kinds.map((kind, i) => ({ kind, name:STATION_NAMES[i], done:false }));
}
function logLine(text) { S.log.unshift(text); S.log = S.log.slice(0, 4); }
function hasRelic(id) { return S.relics.some((r) => r.id === id); }

// ---------- tiny WebAudio: whistle, clank, crackle (no audio files) ----------
let audioCtx = null;
function beep(freq, dur = 0.12, type = 'sine', gain = 0.05) {
  if (!S.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
const sfx = {
  play: () => beep(520, 0.09, 'triangle'),
  hit: () => { beep(140, 0.16, 'sawtooth', 0.07); beep(880, 0.06, 'square', 0.03); },
  block: () => beep(240, 0.12, 'triangle'),
  whistle: () => { beep(740, 0.35, 'sine', 0.06); setTimeout(() => beep(988, 0.4, 'sine', 0.06), 140); },
  hurt: () => beep(110, 0.25, 'sawtooth', 0.08),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'triangle', 0.06), i * 150)),
};

// ---------- scene art: diagonal rail, ember-train, frozen world (pure SVG, no images) ----------
function sceneSVG() {
  let stars = ''; let snow = ''; let pines = '';
  for (let i = 0; i < 90; i++) stars += `<circle cx="${(i * 149) % 1280}" cy="${(i * 67) % 300}" r="${1 + (i % 3) * 0.6}" fill="#dff2ff" opacity="${0.35 + (i % 5) * 0.12}"/>`;
  for (let i = 0; i < 70; i++) snow += `<circle cx="${(i * 211) % 1280}" cy="${(i * 97) % 800}" r="${1.5 + (i % 4)}" fill="#fff" opacity="0.5"/>`;
  for (let i = 0; i < 14; i++) { const x = 30 + i * 96; const h = 90 + (i % 4) * 26; const y = 520 - i * 13;
    pines += `<path d="M${x} ${y} L${x + 26} ${y - h} L${x + 52} ${y} Z" fill="#0d2c3d" opacity="0.85"/><rect x="${x + 22}" y="${y}" width="8" height="18" fill="#081c28"/>`; }
  return `${stars}
  <circle cx="620" cy="178" r="40" fill="#ffe9bd" opacity="0.9"/><circle cx="620" cy="178" r="62" fill="#ffd98a" opacity="0.18"/>
  <path d="M0 470 L240 300 L430 430 L660 270 L900 420 L1120 300 L1280 400 L1280 800 L0 800 Z" fill="#16344d"/>
  <path d="M0 560 L300 420 L560 530 L860 400 L1280 540 L1280 800 L0 800 Z" fill="#1d4763"/>
  ${pines}
  <path d="M-40 800 L760 430 L1320 470 L1320 800 Z" fill="#e8f4ff" opacity="0.92"/>
  <path d="M-40 800 L760 430" stroke="#5b3a1e" stroke-width="10"/>
  <path d="M60 800 L830 442" stroke="#5b3a1e" stroke-width="10"/>
  ${Array.from({ length: 16 }, (_, i) => { const t = i / 15; const x = 10 + t * 760; const y = 790 - t * 350;
    return `<line x1="${x - 34}" y1="${y + 14}" x2="${x + 58}" y2="${y - 8}" stroke="#7a4a24" stroke-width="9"/>`; }).join('')}
  <g transform="translate(70 392) rotate(-7) scale(1.12)">
    <rect x="300" y="18" width="150" height="86" rx="14" fill="#274b6e" stroke="#ffd98a" stroke-width="3"/>
    <rect x="322" y="36" width="34" height="34" rx="5" fill="#ffd98a"/><rect x="368" y="36" width="34" height="34" rx="5" fill="#ffd98a"/>
    <rect x="118" y="6" width="196" height="98" rx="16" fill="#8f3410" stroke="#ffd98a" stroke-width="3"/>
    <rect x="140" y="24" width="52" height="44" rx="6" fill="#ffe9bd"/><rect x="206" y="24" width="52" height="44" rx="6" fill="#ffb347"/>
    <rect x="0" y="34" width="132" height="70" rx="18" fill="#1c1c22" stroke="#ffd98a" stroke-width="3"/>
    <rect x="18" y="-26" width="34" height="66" rx="8" fill="#2b2b33" stroke="#aee6ff" stroke-width="2"/>
    <circle cx="16" cy="70" r="17" fill="#ffd98a"/><circle cx="16" cy="70" r="34" fill="#ffb347" opacity="0.35"/>
    <path d="M-6 104 L-58 138 L18 138 Z" fill="#c9571d" stroke="#ffd98a" stroke-width="3"/>
    <circle cx="52" cy="118" r="24" fill="#111" stroke="#ffd98a" stroke-width="4"/><circle cx="150" cy="118" r="24" fill="#111" stroke="#ffd98a" stroke-width="4"/>
    <circle cx="252" cy="118" r="24" fill="#111" stroke="#ffd98a" stroke-width="4"/><circle cx="376" cy="118" r="24" fill="#111" stroke="#ffd98a" stroke-width="4"/>
    <text x="216" y="96" font-size="21" font-weight="900" fill="#ffe9bd" text-anchor="middle" letter-spacing="3">EMBERLINE</text>
    <path d="M35 -34 q-26 -34 6 -52 q30 -18 18 -46" fill="none" stroke="#eaf7ff" stroke-width="13" stroke-linecap="round" opacity="0.75"/>
    <path d="M70 -30 q-18 -28 8 -44" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="0.6"/>
  </g>${snow}`;
}
function enemyArt(kind) {
  const ice = '#b8ecff'; const deep = '#2b7fb8'; const dark = '#123a56';
  const shapes = {
    hound: `<ellipse cx="150" cy="180" rx="105" ry="58" fill="${dark}"/><circle cx="248" cy="132" r="46" fill="${deep}"/>
      <path d="M282 118 L338 140 L282 162 Z" fill="${ice}"/><path d="M228 92 L244 40 L264 94 Z" fill="${ice}"/>
      <circle cx="258" cy="126" r="8" fill="#ff5f36"/><path d="M70 150 L8 96 L44 178 Z" fill="${ice}"/>
      <rect x="92" y="218" width="20" height="58" fill="${dark}"/><rect x="196" y="218" width="20" height="58" fill="${dark}"/>`,
    revenant: `<path d="M150 18 L196 120 L178 278 L122 278 L104 120 Z" fill="${deep}"/><circle cx="150" cy="76" r="38" fill="${ice}"/>
      <circle cx="136" cy="72" r="7" fill="#0a1c33"/><circle cx="164" cy="72" r="7" fill="#0a1c33"/>
      <path d="M104 140 L30 210 M196 140 L272 204" stroke="${ice}" stroke-width="17" stroke-linecap="round"/>
      <path d="M150 120 L172 196 L150 252 L128 196 Z" fill="#eaf7ff" opacity="0.85"/>`,
    wraith: `<path d="M150 24 q74 10 70 104 q-2 70 26 128 l-42 -26 l-26 40 l-28 -40 l-28 40 l-26 -40 l-42 26 q28 -58 26 -128 q-4 -94 70 -104Z" fill="#dcefff" opacity="0.92"/>
      <circle cx="124" cy="104" r="11" fill="#0a1c33"/><circle cx="176" cy="104" r="11" fill="#0a1c33"/>
      <ellipse cx="150" cy="150" rx="17" ry="26" fill="#0a1c33"/>`,
    brute: `<rect x="72" y="86" width="156" height="150" rx="42" fill="${deep}"/><circle cx="150" cy="66" r="44" fill="${ice}"/>
      <path d="M112 34 L96 -6 L138 24 M188 34 L204 -6 L162 24" stroke="${ice}" stroke-width="15" fill="none"/>
      <circle cx="134" cy="62" r="7" fill="#ff5f36"/><circle cx="166" cy="62" r="7" fill="#ff5f36"/>
      <rect x="18" y="104" width="54" height="132" rx="24" fill="${dark}"/><rect x="228" y="104" width="54" height="132" rx="24" fill="${dark}"/>`,
    twins: `<circle cx="104" cy="118" r="62" fill="${ice}"/><circle cx="212" cy="96" r="50" fill="#eaf7ff"/>
      <circle cx="88" cy="108" r="8" fill="#0a1c33"/><circle cx="122" cy="108" r="8" fill="#0a1c33"/>
      <circle cx="198" cy="88" r="7" fill="#0a1c33"/><circle cx="226" cy="88" r="7" fill="#0a1c33"/>
      <path d="M40 210 q70 -44 130 0 q64 -40 112 4 l0 62 l-242 0Z" fill="${deep}"/>`,
    signalman: `<rect x="112" y="92" width="76" height="158" rx="20" fill="#1c1c22"/><circle cx="150" cy="62" r="36" fill="#e8dcc4"/>
      <rect x="102" y="14" width="96" height="20" rx="8" fill="#111"/><rect x="122" y="-22" width="56" height="42" rx="8" fill="#111"/>
      <circle cx="136" cy="60" r="6" fill="#ff2e2e"/><circle cx="164" cy="60" r="6" fill="#ff2e2e"/>
      <path d="M112 130 L36 196 M188 130 L258 92" stroke="#1c1c22" stroke-width="22" stroke-linecap="round"/>
      <circle cx="272" cy="82" r="30" fill="#ff2e2e"/><circle cx="272" cy="82" r="52" fill="#ff2e2e" opacity="0.25"/>
      <circle cx="30" cy="206" r="20" fill="#39d353"/>`,
    warden: `<path d="M150 6 L212 92 L196 282 L104 282 L88 92 Z" fill="#0d2c46" stroke="${ice}" stroke-width="4"/>
      <circle cx="150" cy="72" r="42" fill="${ice}"/>
      <path d="M116 40 L84 -18 L132 26 M184 40 L216 -18 L168 26" stroke="${ice}" stroke-width="16" fill="none"/>
      <circle cx="134" cy="68" r="8" fill="#ff2e2e"/><circle cx="166" cy="68" r="8" fill="#ff2e2e"/>
      <path d="M92 150 L6 232 M208 150 L296 220" stroke="${deep}" stroke-width="26" stroke-linecap="round"/>
      <path d="M150 122 L182 210 L150 268 L118 210 Z" fill="#ff8a3d"/>
      <circle cx="150" cy="196" r="17" fill="#ffd98a"/>`,
  };
  return `<svg viewBox="0 0 300 290" width="300" height="252" aria-hidden="true">${shapes[kind] || shapes.hound}</svg>`;
}
const INTENT_TEXT = {
  bite:'Bite', howl:'Howl — gains Strength', shard:'Ice Shard', veil:'Veil — gains Block', chill:'Chill', scream:'Scream',
  slam:'Glacier Slam', brace:'Brace — gains Block', gust:'Gust', whiteout:'Whiteout — you are Weak',
  redsignal:'Red Signal', switch:'Switch — gains Strength', derail:'DERAIL', avalanche:'Avalanche',
  deepfreeze:'Deep Freeze — Block + Weak', heartstop:'HEARTSTOP',
};
function intentLabel(enemy) {
  const [move, amount] = enemy.moves[enemy.moveIdx % enemy.moves.length];
  const dmg = amount ? amount + enemy.strength : 0;
  return `⚔ ${INTENT_TEXT[move] || move}${dmg ? ` · ${dmg}` : ''}`;
}

// ---------- combat ----------
function startRun() {
  rngState = hashSeed(S.seed);
  S.hp = S.maxHp = 72; S.gold = 60; S.deck = starterDeck(); S.relics = [];
  S.station = 0; S.route = makeRoute(); S.log = [];
  logLine('The last train leaves Ashford. Dawn is twelve stations away.');
  sfx.whistle();
  showRoute();
}
function spawnEnemies(kind) {
  let defs;
  if (kind === 'boss') defs = [ENEMIES.find((e) => e.boss)];
  else if (kind === 'elite') defs = [ENEMIES.find((e) => e.elite)];
  else if (S.station >= 6 && rnd() < 0.45) defs = [pick(ENEMIES.slice(0, 5)), pick(ENEMIES.slice(0, 3))];
  else defs = [pick(ENEMIES.slice(0, S.station >= 4 ? 5 : 3))];
  return defs.map((d, i) => ({
    ...d, id:i, maxHp:d.hp + S.station * 2, hp:d.hp + S.station * 2,
    block:0, strength:0, vuln:0, weak:0, moveIdx:ri(d.moves.length),
  }));
}
function startCombat(kind) {
  S.screen = 'combat'; S.turn = 1;
  S.combat = {
    kind, enemies:spawnEnemies(kind), draw:shuffle(S.deck), hand:[], discard:[], exhaust:[],
    energy:3, block:hasRelic('wool') ? 4 : 0, heat:hasRelic('coalcart') ? 2 : 0,
    powers:[], firstAttack:true, over:false,
  };
  drawCards(5 + (hasRelic('bell') ? 1 : 0));
  logLine(kind === 'boss' ? 'THE BLIZZARD WARDEN bars the Dawn Terminus.' : `${S.combat.enemies.map((e) => e.name).join(' & ')} blocks the rails!`);
  render();
}
function drawCards(n) {
  const c = S.combat;
  for (let i = 0; i < n; i++) {
    if (!c.draw.length) { c.draw = shuffle(c.discard); c.discard = []; }
    if (c.draw.length && c.hand.length < 10) c.hand.push(c.draw.pop());
  }
}
function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.up) return base;
  return { ...base, name:base.name + '+', dmg:base.dmg ? base.dmg + 3 : base.dmg, block:base.block ? base.block + 3 : base.block };
}
function damageEnemy(enemy, amount) {
  const c = S.combat;
  let dmg = amount + (c.powers.includes('overdrive') ? 2 : 0) + (c.firstAttack && hasRelic('plowblade') ? 4 : 0);
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked; enemy.hp -= (dmg - blocked);
  floatText(`${dmg - blocked}`, 78, 34);
  sfx.hit();
}
function playCard(index) {
  const c = S.combat; if (!c || c.over) return;
  const card = c.hand[index]; if (!card) return;
  const def = cardDef(card);
  if (def.cost > c.energy) { logLine('Not enough steam (energy) for that card.'); render(); return; }
  c.energy -= def.cost;
  c.hand.splice(index, 1);
  const targets = def.all ? c.enemies.filter((e) => e.hp > 0) : [c.enemies.find((e) => e.hp > 0)];
  if (def.dmg) { targets.forEach((e) => e && damageEnemy(e, def.dmg + (def.heatScale ? def.heatScale * c.heat : 0))); c.firstAttack = false; }
  if (def.block) { c.block += def.block; sfx.block(); }
  if (def.heat) c.heat = Math.max(0, Math.min(6, c.heat + def.heat));
  if (def.energy) c.energy += def.energy;
  if (def.draw) drawCards(def.draw);
  if (def.heal) S.hp = Math.min(S.maxHp, S.hp + def.heal);
  if (def.vuln) targets.forEach((e) => { if (e) e.vuln += def.vuln; });
  if (def.weak) targets.forEach((e) => { if (e) e.weak += def.weak; });
  if (def.power) c.powers.push(def.power);
  (def.exhaust || def.power ? c.exhaust : c.discard).push(card);
  logLine(`Played ${def.name}.`);
  sfx.play();
  checkCombatEnd();
  render();
}
function hurtPlayer(amount, source) {
  const c = S.combat;
  const blocked = Math.min(c.block, amount);
  c.block -= blocked;
  const dealt = amount - blocked;
  S.hp -= dealt;
  if (dealt > 0) { sfx.hurt(); document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); }
  logLine(`${source} hits for ${amount}${blocked ? ` (${blocked} blocked)` : ''}.`);
}
function endTurn() {
  const c = S.combat; if (!c || c.over) return;
  c.discard.push(...c.hand); c.hand = [];
  for (const enemy of c.enemies) {
    if (enemy.hp <= 0) continue;
    const [move, amount] = enemy.moves[enemy.moveIdx % enemy.moves.length];
    enemy.moveIdx++;
    if (amount) hurtPlayer(Math.max(0, amount + enemy.strength - (enemy.weak > 0 ? 3 : 0)), enemy.name);
    if (['howl','switch'].includes(move)) { enemy.strength += 2; logLine(`${enemy.name} gathers strength (+2).`); }
    if (['veil','brace'].includes(move)) { enemy.block += 12; logLine(`${enemy.name} raises a wall of ice (12 Block).`); }
    if (move === 'whiteout' || move === 'deepfreeze') { c.weak = (c.weak || 0) + 1; if (move === 'deepfreeze') enemy.block += 14; logLine('The cold saps the crew: Weak next turn.'); }
    if (S.hp <= 0) break;
  }
  if (S.hp <= 0) { S.screen = 'lose'; render(); return; }
  S.turn++;
  c.energy = 3 - (c.weak ? 1 : 0); c.weak = 0;
  c.block = c.powers.includes('coat') ? 3 : 0;
  if (c.powers.includes('furnace')) c.heat = Math.min(6, c.heat + 1);
  c.firstAttack = true;
  c.enemies.forEach((e) => { e.vuln = Math.max(0, e.vuln - 1); e.weak = Math.max(0, e.weak - 1); });
  drawCards(5);
  logLine(`Turn ${S.turn}. The boiler roars back to life.`);
  render();
}
function checkCombatEnd() {
  const c = S.combat;
  if (!c.enemies.every((e) => e.hp <= 0)) return;
  c.over = true;
  const gold = (c.kind === 'boss' ? 0 : 18 + ri(16) + (c.kind === 'elite' ? 30 : 0)) + (hasRelic('map') ? 12 : 0);
  S.gold += gold;
  if (hasRelic('kettle')) S.hp = Math.min(S.maxHp, S.hp + 3);
  if (c.kind === 'boss') { S.screen = 'win'; sfx.win(); return; }
  const choices = shuffle(REWARD_POOL).slice(0, 3);
  const relic = (c.kind === 'elite' || rnd() < 0.3) ? pick(RELICS.filter((r) => !hasRelic(r.id))) : null;
  S.reward = { gold, choices, relic:relic || null };
  S.screen = 'reward';
  logLine(`Rails cleared! +${gold} gold.`);
  sfx.whistle();
}
function advanceStation() {
  if (S.route[S.station]) S.route[S.station].done = true;
  S.station++;
  if (S.station >= S.route.length) { S.screen = 'win'; render(); return; }
  showRoute();
}
function showRoute() { S.screen = 'route'; render(); }
function enterStation() {
  const node = S.route[S.station];
  if (!node) return;
  if (['fight','elite','boss'].includes(node.kind)) startCombat(node.kind);
  else { S.screen = node.kind; render(); }
}

// ---------- rendering ----------
function floatText(text, xPct, yPct) {
  const el = document.createElement('div');
  el.className = 'float'; el.textContent = text;
  el.style.left = `${xPct}%`; el.style.top = `${yPct}%`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}
const NODE_ICON = { fight:'⚔', elite:'★', boss:'♛', rest:'☕', shop:'⚖', event:'?' };
function renderHud() {
  $('#hud').innerHTML = `
    <div class="logo">EMBERLINE<small>THE LAST TRAIN · SEED ${S.seed}</small></div>
    <div class="pill hp">♥ <b>${Math.max(0, S.hp)}/${S.maxHp}</b></div>
    <div class="pill gold">⬢ <b>${S.gold} gold</b></div>
    <div class="pill">🂠 Deck <b>${S.deck.length}</b></div>
    <div class="pill">Station <b>${Math.min(S.station + 1, 12)}/12</b></div>
    <div class="spacer"></div>
    ${S.relics.map((r) => `<div class="pill" title="${r.text}">${r.name}</div>`).join('')}
    <button class="hbtn" id="soundBtn">${S.sound ? '♪ Sound on' : '♪ Muted'}</button>
    <button class="hbtn" id="helpBtn">? How to play</button>`;
  $('#soundBtn').onclick = () => { S.sound = !S.sound; render(); };
  $('#helpBtn').onclick = () => { S.screen = 'help'; render(); };
}
function renderMap() {
  $('#mapstrip').innerHTML = S.route.map((n, i) => `
    <div class="station ${n.done ? 'done' : ''} ${i === S.station ? 'now' : ''} ${n.kind === 'boss' ? 'boss' : ''}">
      <i>${n.done ? '✓' : NODE_ICON[n.kind]}</i>${n.name}</div>`).join('');
}
function cardHTML(card, index, clickable) {
  const def = cardDef(card);
  const tilt = clickable ? (index - 2) * 3 : 0;
  return `<button class="card ${def.kind === 'attack' ? 'atk' : def.kind === 'power' ? 'pow' : 'skl'}"
    style="--tilt:${tilt}deg" data-card="${index}" ${clickable && def.cost > S.combat.energy ? 'disabled' : ''}>
    <span class="cost">${def.cost}</span><h3>${def.name}</h3>
    <div class="kind">${def.kind}${def.exhaust ? ' · exhaust' : ''}</div>
    <div class="art">${def.art}</div><p>${def.text}</p>
    ${clickable ? `<span class="key">[${index + 1}]</span>` : ''}</button>`;
}
function renderCombat() {
  const c = S.combat;
  const alive = c.enemies.filter((e) => e.hp > 0);
  $('#arena').innerHTML = `
    <div class="trainCard">
      <div class="trainName">🚂 THE EMBERLINE · CONDUCTOR</div>
      <div class="bar"><div style="width:${Math.max(0, S.hp / S.maxHp * 100)}%"></div><span>♥ ${Math.max(0, S.hp)} / ${S.maxHp}</span></div>
      <div class="statusRow">
        <span class="chip ice">▣ Block ${c.block}</span>
        <span class="chip fire">♨ Heat ${c.heat}/6</span>
        ${c.powers.map((p) => `<span class="chip fire">Power: ${p}</span>`).join('')}
        <span class="chip">Turn ${S.turn}</span>
      </div>
    </div>
    ${alive.map((e, i) => `
    <div class="enemy" style="right:${56 + i * 330}px;${i ? 'transform:scale(.82);bottom:64px' : ''}">
      <div class="intent"><small>INTENT — NEXT MOVE</small>${intentLabel(e)}</div>
      <div class="enemyArt">${enemyArt(e.art)}</div>
      <div class="enemyName">${e.name}</div>
      <div class="bar"><div style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></div><span>♥ ${Math.max(0, e.hp)} / ${e.maxHp}${e.block ? ` · ▣ ${e.block}` : ''}</span></div>
      <div class="statusRow" style="justify-content:center">
        ${e.vuln ? `<span class="chip fire">Vulnerable ${e.vuln}</span>` : ''}
        ${e.weak ? `<span class="chip ice">Weak ${e.weak}</span>` : ''}
        ${e.strength ? `<span class="chip fire">Strength +${e.strength}</span>` : ''}
      </div>
    </div>`).join('')}`;
  $('#hand').innerHTML = `
    <div class="energyOrb"><b>${c.energy}/3</b><span>STEAM</span></div>
    ${c.hand.map((card, i) => cardHTML(card, i, true)).join('')}
    <button class="pile" id="drawPile">DRAW<b>${c.draw.length}</b>cards</button>
    <button class="pile" id="discardPile">DISCARD<b>${c.discard.length}</b>cards</button>
    <button id="endTurn">END TURN ➤<br><small>[E] enemies act</small></button>`;
  document.querySelectorAll('[data-card]').forEach((el) => { el.onclick = () => playCard(Number(el.dataset.card)); });
  $('#endTurn').onclick = endTurn;
}
function overlay(html) { const o = $('#overlay'); o.innerHTML = html; o.classList.add('show'); }
function hideOverlay() { const o = $('#overlay'); o.innerHTML = ''; o.classList.remove('show'); }
function renderOverlay() {
  if (S.screen === 'combat') { hideOverlay(); return; }
  if (S.screen === 'title') {
    overlay(`<div class="panel"><div class="sub">A roguelike deckbuilder</div><h1>EMBERLINE</h1>
      <p>The world froze. One ember-train still runs — yours. Build your deck of coal, steam and crew,
      fight the cold at twelve stations, and reach the <b>Dawn Terminus</b> before the Blizzard Warden stops your heart.</p>
      <p>Every run is seeded (<b>${S.seed}</b>): same seed, same rails. Cards cost <b>steam ⚡</b>, enemies telegraph their <b>intent</b>,
      and Heat makes your lances burn brighter.</p>
      <button class="bigbtn" id="startBtn">🚂 DEPART ASHFORD</button>
      <button class="bigbtn alt" id="titleHelp">How to play</button></div>`);
    $('#startBtn').onclick = startRun;
    $('#titleHelp').onclick = () => { S.screen = 'help'; render(); };
    return;
  }
  if (S.screen === 'help') {
    overlay(`<div class="panel"><h2>Conductor's Handbook</h2>
      <p><b>Goal:</b> clear 12 stations and defeat the Blizzard Warden. If the train's ♥ reaches 0, the run ends.</p>
      <p><b>Combat:</b> each turn draw 5 cards and gain 3 steam. Click a card (or press <span class="kbd">1</span>–<span class="kbd">9</span>) to play it.
      The sign above each enemy is its <b>intent</b> — block before big hits. Press <span class="kbd">E</span> to end your turn.</p>
      <p><b>Deckbuilding:</b> after fights, draft 1 of 3 cards (or skip — a lean deck is a fast train). Rest to heal or upgrade,
      spend gold in shops, and collect carriage relics from elites. <b>Heat ♨</b> fuels Ember Lance; <b>Vulnerable</b> enemies take +50% damage.</p>
      <button class="bigbtn" id="backBtn">Back to the rails</button></div>`);
    $('#backBtn').onclick = () => { S.screen = S.combat && !S.combat.over ? 'combat' : (S.route.length ? 'route' : 'title'); render(); };
    return;
  }
  if (S.screen === 'route') {
    const node = S.route[S.station];
    overlay(`<div class="panel"><div class="sub">Station ${S.station + 1} of 12 · ${node.name}</div>
      <h2>${{ fight:'⚔ Something blocks the rails', elite:'★ An elite of the cold', boss:'♛ THE BLIZZARD WARDEN', rest:'☕ A warm siding', shop:'⚖ The travelling pedlar', event:'? A signal in the snow' }[node.kind]}</h2>
      <p>${{ fight:'Fight it, draft a new card, keep the boiler lit.', elite:'Harder fight, richer reward: gold and a carriage relic.', boss:'The final station. Dawn — or the deep freeze.', rest:'Heal 22 ♥, or upgrade a card in your deck.', shop:'Spend gold on cards, a relic, or repairs.', event:'The frozen world offers a bargain. Choose carefully.' }[node.kind]}</p>
      <div class="relics">${S.relics.map((r) => `<span class="relic">${r.name} — ${r.text}</span>`).join('') || '<span class="relic">No relics yet — elites carry them</span>'}</div>
      <button class="bigbtn" id="enterBtn">➤ ROLL INTO ${node.name.toUpperCase()}</button></div>`);
    $('#enterBtn').onclick = enterStation;
    return;
  }
  if (S.screen === 'reward') {
    const r = S.reward;
    overlay(`<div class="panel"><div class="sub">Rails cleared · +${r.gold} gold</div><h2>Draft a card for the deck</h2>
      ${r.relic ? `<p>Relic found: <b>${r.relic.name}</b> — ${r.relic.text}</p>` : ''}
      <div class="choices">${r.choices.map((id, i) => cardHTML({ id, up:false }, i, false)).join('')}</div>
      <button class="bigbtn alt" id="skipBtn">Skip — keep the deck lean</button></div>`);
    document.querySelectorAll('[data-card]').forEach((el) => {
      el.onclick = () => {
        S.deck.push({ id:r.choices[Number(el.dataset.card)], up:false });
        if (r.relic) S.relics.push(r.relic);
        logLine(`Drafted ${CARDS[r.choices[Number(el.dataset.card)]].name}. Deck now ${S.deck.length} cards.`);
        advanceStation();
      };
    });
    $('#skipBtn').onclick = () => { if (r.relic) S.relics.push(r.relic); advanceStation(); };
    return;
  }
  if (S.screen === 'rest') {
    overlay(`<div class="panel"><h2>☕ A warm siding</h2><p>The crew thaws their gloves. The boiler ticks as it cools.</p>
      <div class="choices">
        <button class="choiceBtn" id="healBtn"><h3>♥ Rest &amp; repair</h3><p>Heal 22 ♥ (now ${S.hp}/${S.maxHp}).</p></button>
        <button class="choiceBtn" id="upBtn"><h3>⚒ Forge a card</h3><p>Upgrade a random card: +3 damage / +3 Block, forever.</p></button>
      </div></div>`);
    $('#healBtn').onclick = () => { S.hp = Math.min(S.maxHp, S.hp + 22); advanceStation(); };
    $('#upBtn').onclick = () => {
      const plain = S.deck.filter((c) => !c.up);
      if (plain.length) { const c = pick(plain); c.up = true; logLine(`Forged ${CARDS[c.id].name}+.`); }
      advanceStation();
    };
    return;
  }
  if (S.screen === 'shop') {
    const offers = shuffle(REWARD_POOL).slice(0, 3);
    const relic = pick(RELICS.filter((r) => !hasRelic(r.id)));
    overlay(`<div class="panel"><h2>⚖ The travelling pedlar</h2><p>“Gold for warmth, conductor. Gold for warmth.” You carry <b>${S.gold} gold</b>.</p>
      <div class="choices">${offers.map((id, i) => cardHTML({ id, up:false }, i, false)).join('')}</div>
      <p>Cards cost 55 gold each — click to buy (one purchase, then we roll on).</p>
      ${relic ? `<button class="bigbtn alt" id="relicBtn">Buy ${relic.name} — 110 gold</button>` : ''}
      <button class="bigbtn alt" id="healShop">Repair 18 ♥ — 45 gold</button>
      <button class="bigbtn" id="leaveShop">Roll on ➤</button></div>`);
    document.querySelectorAll('[data-card]').forEach((el) => {
      el.onclick = () => {
        if (S.gold < 55) { logLine('Not enough gold.'); render(); return; }
        S.gold -= 55; S.deck.push({ id:offers[Number(el.dataset.card)], up:false }); advanceStation();
      };
    });
    if (relic) $('#relicBtn').onclick = () => { if (S.gold >= 110) { S.gold -= 110; S.relics.push(relic); advanceStation(); } };
    $('#healShop').onclick = () => { if (S.gold >= 45) { S.gold -= 45; S.hp = Math.min(S.maxHp, S.hp + 18); advanceStation(); } };
    $('#leaveShop').onclick = advanceStation;
    return;
  }
  if (S.screen === 'event') {
    overlay(`<div class="panel"><h2>? A signal in the snow</h2>
      <p>A frozen pointsman waves a green lantern. “Shortcut through the old tunnel, conductor —
      if your boiler can take the grade. Or pay my toll and ride the safe loop.”</p>
      <div class="choices">
        <button class="choiceBtn" id="riskBtn"><h3>➤ Take the tunnel</h3><p>Lose 9 ♥ to the grade, gain a rare card and 40 gold.</p></button>
        <button class="choiceBtn" id="tollBtn"><h3>⬢ Pay the toll</h3><p>Pay 35 gold. Heal 8 ♥ on the safe loop.</p></button>
        <button class="choiceBtn" id="waveBtn"><h3>♪ Whistle past</h3><p>Nothing happens. The snow keeps its secrets.</p></button>
      </div></div>`);
    $('#riskBtn').onclick = () => { S.hp -= 9; S.gold += 40; S.deck.push({ id:pick(['heart','avalanche','overdrive','furnace']), up:false }); if (S.hp <= 0) { S.screen = 'lose'; render(); } else advanceStation(); };
    $('#tollBtn').onclick = () => { S.gold = Math.max(0, S.gold - 35); S.hp = Math.min(S.maxHp, S.hp + 8); advanceStation(); };
    $('#waveBtn').onclick = advanceStation;
    return;
  }
  if (S.screen === 'win' || S.screen === 'lose') {
    const win = S.screen === 'win';
    overlay(`<div class="panel"><div class="sub">${win ? 'Dawn Terminus reached' : 'The boiler goes cold'}</div>
      <h1>${win ? '☀ DAWN' : '❄ FROZEN'}</h1>
      <p>${win ? 'The Blizzard Warden shatters. Sunlight pours over the platform and the Emberline rolls in, steaming, alive. The frozen world has a morning again.'
               : `The train stops at ${STATION_NAMES[Math.min(S.station, 11)]} and the snow begins its slow work. But every conductor knows: stoke, draft leaner, and run the rails again.`}</p>
      <p>Stations cleared: <b>${S.route.filter((n) => n.done).length + (win ? 1 : 0)}/12</b> · Deck: <b>${S.deck.length} cards</b> · Relics: <b>${S.relics.length}</b> · Seed <b>${S.seed}</b></p>
      <button class="bigbtn" id="againBtn">🚂 RUN THE RAILS AGAIN</button></div>`);
    $('#againBtn').onclick = startRun;
  }
}
function render() {
  $('#scene').innerHTML = sceneSVG();
  renderHud(); renderMap();
  $('#log').innerHTML = S.log.map((l) => `<div>${l}</div>`).join('');
  $('#log').style.display = S.log.length ? 'block' : 'none';
  if (S.screen === 'combat' && S.combat) renderCombat();
  else { $('#arena').innerHTML = ''; $('#hand').innerHTML = ''; }
  renderOverlay();
}
document.addEventListener('keydown', (ev) => {
  if (S.screen !== 'combat') { if (ev.key === 'Enter') { const b = document.querySelector('.bigbtn'); if (b) b.click(); } return; }
  if (ev.key >= '1' && ev.key <= '9') playCard(Number(ev.key) - 1);
  if (ev.key.toLowerCase() === 'e') endTurn();
});

// ---------- deterministic screenshot states (real game states, staged for the cover) ----------
function stageShot() {
  S.route = makeRoute(); S.deck = starterDeck();
  if (SHOT === 'cover') {
    S.station = 4; S.route.forEach((n, i) => { n.done = i < 4; });
    S.hp = 58; S.gold = 132; S.relics = [RELICS[2], RELICS[3]];
    S.deck.push({ id:'lance', up:true }, { id:'avalanche', up:false }, { id:'furnace', up:false }, { id:'thaw', up:false });
    startCombat('elite');
    S.combat.heat = 4; S.combat.block = 9; S.combat.powers = ['furnace'];
    S.combat.enemies[0].hp = 41; S.combat.enemies[0].vuln = 2; S.combat.enemies[0].moveIdx = 0;
    S.combat.hand = [{ id:'lance', up:true }, { id:'avalanche', up:false }, { id:'steam', up:false }, { id:'rivet', up:false }, { id:'crew', up:false }];
    S.combat.draw = S.deck.slice(0, 7); S.combat.discard = S.deck.slice(0, 4);
    S.turn = 3;
    S.log = ['Ember Lance+ burns with 4 Heat — 19 damage, ×1.5 Vulnerable!', 'The Frozen Signalman raises a RED SIGNAL: 12 incoming. Block up!', 'Turn 3. The boiler roars back to life.'];
    render();
  } else if (SHOT === 'map') {
    S.station = 5; S.route.forEach((n, i) => { n.done = i < 5; });
    S.hp = 49; S.gold = 96; S.relics = [RELICS[0], RELICS[5]];
    S.deck.push({ id:'lance', up:false }, { id:'crew', up:false }, { id:'overdrive', up:false });
    S.log = ['Halfway House ahead: heal, or forge a card stronger.'];
    S.screen = 'route'; render();
  } else if (SHOT === 'reward') {
    S.station = 4; S.route.forEach((n, i) => { n.done = i < 4; });
    S.hp = 54; S.gold = 171; S.relics = [RELICS[2]];
    S.reward = { gold:58, choices:['heart','furnace','avalanche'], relic:RELICS[3] };
    S.log = ['Elite defeated! Rails cleared, relic in the coal car.'];
    S.screen = 'reward'; render();
  } else if (SHOT === 'boss') {
    S.station = 11; S.route.forEach((n, i) => { n.done = i < 11; });
    S.hp = 63; S.gold = 210; S.relics = [RELICS[1], RELICS[2], RELICS[3], RELICS[4]];
    S.deck.push({ id:'heart', up:true }, { id:'lance', up:true }, { id:'overdrive', up:false }, { id:'lantern', up:false }, { id:'avalanche', up:true });
    startCombat('boss');
    S.combat.heat = 5; S.combat.block = 13; S.combat.powers = ['overdrive', 'coat'];
    S.combat.enemies[0].moveIdx = 0; S.combat.enemies[0].hp = 87; S.combat.enemies[0].vuln = 1; S.combat.enemies[0].strength = 2;
    S.combat.hand = [{ id:'heart', up:true }, { id:'lance', up:true }, { id:'brake', up:false }, { id:'thaw', up:false }, { id:'whistle', up:false }];
    S.combat.draw = S.deck.slice(0, 9); S.combat.discard = S.deck.slice(0, 6);
    S.turn = 6;
    S.log = ['AVALANCHE incoming: 18 damage. Emergency Brake is in hand.', 'Heart of the Engine+ is loaded. Five Heat. One dawn.'];
    render();
  } else {
    S.screen = 'title'; render();
  }
}
stageShot();
