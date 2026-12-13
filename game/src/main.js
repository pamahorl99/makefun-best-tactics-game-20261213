// Thornbanner Tactics — input, turn flow, abilities, animation and screens.
import { COLS, ROWS, TILE, CLASSES, ABILITIES, TERRAIN } from './config.js';
import { createBattle, reachableTiles, pathTo, attackTilesFrom, targetsInRange, forecast,
         applyHit, checkEnd, beginPhase, unitAt, terrainAt, dist, stats, inBounds } from './state.js';
import { planEnemyTurn, aiThreatTiles } from './ai.js';
import { drawBoard } from './render.js';
import { initAudio, toggleMute, isMuted, sfx } from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

let battle = createBattle(0, seed);
let mode = 'title';            // title | idle | moved | attack | ability
let selected = null, reach = null, origin = null, busy = false, actingId = null;
const view = { cursor: null, selectedId: null, moveTiles: null, attackTiles: null, aoeTiles: null,
               path: null, targetIds: null, threat: null, showThreat: true, effects: [], floaters: [] };

const sleep = ms => new Promise(r => setTimeout(r, ms));
const heroes = () => battle.units.filter(u => u.alive && u.team === 'player');
const foes = () => battle.units.filter(u => u.alive && u.team === 'enemy');
function log(msg, cls = '') {
  const el = document.createElement('div'); if (cls) el.className = cls; el.innerHTML = msg;
  $('log').prepend(el); $('status').textContent = el.textContent;
}

// ---------- screens ----------
function showOverlay(html) { $('overlay').innerHTML = html; $('overlay').classList.remove('hidden'); }
function hideOverlay() { $('overlay').classList.add('hidden'); }
function rosterHtml() {
  return '<div class="roster">' + heroes().map(u => { const c = stats(u);
    return `<div><div class="g" style="color:${c.dark}">${c.glyph}</div><b>${u.name}</b>
      <span>${c.title}<br>${c.weapon}<br>${ABILITIES[c.ability].name}</span></div>`; }).join('') + '</div>';
}
function titleScreen() {
  mode = 'title'; clearSelection(); refresh();
  showOverlay(`<div class="panel"><h3>⚑ A TURN-BASED TACTICS GAME ⚑</h3><h2>THORNBANNER</h2>
    <p>Five heroes. Three maps. One banner that must not fall. Move on the blue tiles,
    strike into the red, read the damage forecast before you commit — and mind the pinewood:
    terrain is the sixth hero.</p>${rosterHtml()}
    <div class="row"><button class="bigbtn" id="ov-campaign">▶ &nbsp;CAMPAIGN — CHAPTER I</button>
    <button class="bigbtn alt" id="ov-skirmish">⚔ &nbsp;SKIRMISH</button>
    <button class="bigbtn alt" id="ov-help">? &nbsp;HOW TO PLAY</button></div>
    <p style="font-size:13px;color:#6e6248">Mouse + keyboard · sound on first click · progress is kept between chapters</p></div>`);
  $('ov-campaign').onclick = () => { initAudio(); startBattle(0); };
  $('ov-skirmish').onclick = () => { initAudio(); startBattle(-1); };
  $('ov-help').onclick = helpScreen;
}
function helpScreen() {
  showOverlay(`<div class="panel"><h3>FIELD MANUAL</h3><h2 style="font-size:30px">HOW TO PLAY</h2>
    <div class="helpgrid">
    <p><b>Your turn.</b> Click a hero: <b style="color:#2a6fd6">blue tiles</b> are where they can move,
    <b style="color:#c0392b">red tiles</b> where they can strike. Click a tile to move, then Attack, use their
    Ability, or Wait. Clicking a foe directly moves into range and attacks.</p>
    <p><b>Forecast.</b> Hover any foe to see damage, hit %, crit %, doubling and the counterattack —
    plus <i>why</i>: pinewood gives +20 avoid, highlands +10 hit for ranged units, shrines heal.</p>
    <p><b>Abilities.</b> Bram's Shield Wall taunts; Sera charges; Wren volleys a 3×3; Isolde's Ember Nova
    ignores terrain; Miren mends. One action per hero per turn.</p>
    <p><b>Enemy turn.</b> Foes hunt your wounded and your back line, and flee bad counters.
    Press <b>T</b> to see their threat range before you end your turn with <b>E</b>.</p>
    <p><b>Keys.</b> Arrows move the cursor, Enter selects, Tab cycles heroes, Esc cancels, H help, M mute.</p>
    <p><b>Win</b> by routing every foe on the map. <b>Lose</b> if all five heroes fall. Faster, cleaner
    victories earn more stars.</p></div>
    <div class="row"><button class="bigbtn" id="ov-back">← BACK</button></div></div>`);
  $('ov-back').onclick = () => (mode === 'title' ? titleScreen() : hideOverlay());
}
function startBattle(mapIndex) {
  battle = createBattle(mapIndex, seed + mapIndex * 13 + Math.floor(Math.random() * 0));
  mode = 'idle'; hideOverlay(); $('log').innerHTML = '';
  log(`<b>${battle.def.chapter}: ${battle.def.name}</b> — ${battle.def.objective}.`, 'gold');
  log(battle.def.intro);
  banner(battle.def.chapter.toUpperCase(), false);
  clearSelection(); refresh();
}
async function banner(text, enemy) {
  const el = $('banner-msg'); el.textContent = text;
  el.className = enemy ? 'enemy' : ''; el.classList.remove('hidden');
  await sleep(1050); el.classList.add('hidden');
}

// ---------- selection & panels ----------
function clearSelection() {
  selected = null; reach = null; origin = null;
  view.selectedId = null; view.moveTiles = null; view.attackTiles = null;
  view.aoeTiles = null; view.path = null; view.targetIds = null;
  $('forecast').classList.add('hidden');
  if (mode !== 'title') mode = 'idle';
  renderActions();
}
function select(unit) {
  selected = unit; origin = { x: unit.x, y: unit.y };
  reach = reachableTiles(battle, unit);
  view.selectedId = unit.id; view.moveTiles = reach.tiles;
  view.attackTiles = attackTilesFrom(battle, unit, reach.tiles);
  view.aoeTiles = null; view.path = null;
  view.targetIds = new Set(targetsInRange(battle, unit).map(u => u.id));
  mode = 'idle'; sfx.select(); refresh();
}
function unitCard(u) {
  if (!u) { $('unitcard').innerHTML = `<div class="head"><div class="portrait" style="background:#46543f">⚑</div>
    <div><h2>Your move, commander</h2><div class="sub">${heroes().filter(h => !h.acted).length} hero(es) ready ·
    ${foes().length} foe(s) remain · Turn ${battle.turn}</div></div></div>
    <p class="ability">Click a blue-ringed hero. Blue = move, red = strike range, ⚠ = enemy threat.</p>`; return; }
  const c = stats(u), t = terrainAt(battle, u.x, u.y);
  $('unitcard').innerHTML = `<div class="head">
    <div class="portrait" style="background:linear-gradient(${c.color},${c.dark})">${c.glyph}</div>
    <div><h2>${u.name}</h2><div class="sub">${c.title} · ${c.weapon} · on ${t.name}</div></div>
    <div class="hpwrap"><div class="hpnum">${u.hp} / ${u.maxHp} HP</div>
    <div class="hpbar-big"><i style="width:${100 * u.hp / u.maxHp}%"></i></div></div></div>
    <div class="stats">
      <div><b>${c.atk}</b><span>ATK</span></div><div><b>${c.def + u.guard}</b><span>DEF</span></div>
      <div><b>${c.spd}</b><span>SPD</span></div><div><b>${c.move}</b><span>MOVE</span></div>
      <div><b>${c.range[0]}–${c.range[1]}</b><span>RANGE</span></div><div><b>${c.hit}%</b><span>HIT</span></div>
    </div>
    ${c.ability ? `<p class="ability">${ABILITIES[c.ability].icon} <b>${ABILITIES[c.ability].name}</b> — ${ABILITIES[c.ability].desc}</p>` : ''}`;
}
function renderActions() {
  const box = $('actions'); box.innerHTML = '';
  if (!selected || busy || battle.phase !== 'player' || mode === 'title') return;
  const c = stats(selected), targets = targetsInRange(battle, selected);
  const mk = (label, fn, cls = '', dis = false) => {
    const b = document.createElement('button'); b.className = 'abtn ' + cls;
    b.innerHTML = label; b.disabled = dis; b.onclick = fn; box.appendChild(b); return b; };
  if (mode === 'moved' || mode === 'attack' || mode === 'ability') {
    mk(`⚔ Attack${targets.length ? ` (${targets.length})` : ''}`, () => {
      mode = 'attack'; view.targetIds = new Set(targets.map(u => u.id));
      view.moveTiles = null; view.attackTiles = null; log('Choose a highlighted foe.'); renderActions(); },
      mode === 'attack' ? 'armed' : '', !targets.length);
    if (c.ability) mk(`${ABILITIES[c.ability].icon} ${ABILITIES[c.ability].name}`, startAbility,
      'special' + (mode === 'ability' ? ' armed' : ''));
    mk('⏳ Wait', () => finishUnit(selected));
    if (origin && (selected.x !== origin.x || selected.y !== origin.y))
      mk('↩ Undo move', () => { selected.x = origin.x; selected.y = origin.y;
        selected.px = origin.x; selected.py = origin.y; select(selected); });
  } else {
    mk('⚔ Attack now', () => { mode = 'attack'; view.moveTiles = null; view.attackTiles = null; renderActions(); },
      '', !targets.length);
    if (c.ability) mk(`${ABILITIES[c.ability].icon} ${ABILITIES[c.ability].name}`, startAbility, 'special');
    mk('⏳ Wait', () => finishUnit(selected));
  }
}
function showForecast(atk, def, opts = {}) {
  const f = forecast(battle, atk, def, opts), a = stats(atk), d = stats(def);
  const why = [];
  if (f.avo) why.push(`${def.name} in ${f.terrainName}: +${f.avo} avoid${f.terrainDef ? `, +${f.terrainDef} DEF` : ''}`);
  if (f.highBonus) why.push(`${atk.name} on highland: +10 hit`);
  if (def.guard) why.push(`${def.name} is guarding: +${def.guard} DEF`);
  if (f.doubles) why.push(`${atk.name} is much faster: strikes twice`);
  $('forecast').innerHTML = `<h3>⚔ DAMAGE FORECAST</h3>
    <div class="vs"><span>${a.glyph} <b>${atk.name}</b> ${atk.hp} HP</span><span class="arrow">➜</span>
    <span>${d.glyph} <b>${def.name}</b> ${def.hp} HP</span></div>
    <table>
      <tr><td>Damage</td><td>${f.dmg}${f.doubles ? ' ×2' : ''}${f.dmg * (f.doubles ? 2 : 1) >= def.hp ? ' — LETHAL' : ''}</td></tr>
      <tr><td>Hit / Crit</td><td>${f.hit}% / ${f.crit}% (crit = double)</td></tr>
      <tr><td>Counterattack</td><td>${f.counter ? `${f.counter.dmg} dmg at ${f.counter.hit}%` : 'none — out of their range'}</td></tr>
    </table>${why.length ? `<p class="why">${why.join(' · ')}</p>` : ''}`;
  $('forecast').classList.remove('hidden');
}
function refresh() {
  $('chapter').textContent = `${battle.def.chapter} — ${battle.def.name}`;
  $('objective').textContent = '🎯 ' + battle.def.objective;
  const tl = $('turnlabel');
  tl.textContent = battle.phase === 'player' ? `◆ YOUR TURN ${battle.turn}` : `◆ ENEMY TURN ${battle.turn}`;
  tl.className = battle.phase === 'enemy' ? 'enemy' : '';
  view.threat = aiThreatTiles(battle);
  // Turn-order strip: heroes then foes, fastest first, acted units dimmed.
  const order = [...battle.units].filter(u => u.alive)
    .sort((a, b) => (a.team === b.team ? stats(b).spd - stats(a).spd : a.team === 'player' ? -1 : 1));
  $('turnorder').innerHTML = '<span class="lbl">TURN<br>ORDER</span>' + order.map(u => {
    const c = stats(u), now = u.id === (actingId ?? view.selectedId);
    return `<div class="chip ${u.team} ${u.acted ? 'done' : ''} ${now ? 'now' : ''}" title="${u.name} — ${c.title}">
      <div class="g" style="color:${c.color}">${c.glyph}</div><div class="n">${u.name.split(' ')[0]}</div>
      <div class="hpbar"><i style="width:${100 * u.hp / u.maxHp}%"></i></div></div>`; }).join('');
  unitCard(selected || hoveredUnit);
  $('btn-endturn').disabled = busy || battle.phase !== 'player' || mode === 'title' || !!battle.over;
  renderActions();
}

// ---------- animation & combat ----------
async function animateMove(unit, path) {
  if (path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i], t0 = performance.now();
    while (performance.now() - t0 < 150) {
      const k = (performance.now() - t0) / 150;
      unit.px = from.x + (to.x - from.x) * k; unit.py = from.y + (to.y - from.y) * k;
      await sleep(16);
    }
    unit.px = to.x; unit.py = to.y;
  }
  unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
}
function floater(u, text, color, big = false) {
  view.floaters.push({ x: u.x, y: u.y, text, color, big, born: performance.now() });
}
async function strike(atk, def, opts = {}) {
  const ranged = dist(atk, def) > 1, magic = ['mage', 'hexer', 'cleric'].includes(atk.cls);
  if (ranged || magic) {
    view.effects.push({ kind: 'projectile', x1: atk.x, y1: atk.y, x2: def.x, y2: def.y,
      color: magic ? '#ffb35e' : '#f5f0dc', born: performance.now(), dur: 300 });
    magic ? sfx.fire() : sfx.arrow(); await sleep(310);
  } else { sfx.sword(); await sleep(160); }
  const r = applyHit(battle, atk, def, opts);
  if (r.result === 'miss') { floater(def, 'MISS', '#cfd8bd'); sfx.miss();
    log(`${atk.name} attacks ${def.name} — <b>miss!</b> ${r.avo ? `The ${r.terrainName} cover (+${r.avo} avoid) saved them.` : `Rolled over ${r.hit}% hit.`}`, 'bad'); }
  else {
    floater(def, (r.result === 'crit' ? 'CRIT ' : '') + '-' + r.dealt, r.result === 'crit' ? '#ffd166' : '#ff6b5e', r.result === 'crit');
    r.result === 'crit' ? sfx.crit() : sfx.hit();
    log(`${atk.name} hits ${def.name} for <b>${r.dealt}</b>${r.result === 'crit' ? ' (critical!)' : ''}. ${def.name}: ${def.hp} HP.`,
      atk.team === 'player' ? 'good' : 'bad');
  }
  await sleep(430);
  if (r.killed) { def.deathT = 1; sfx.death();
    log(`💀 <b>${def.name}</b> falls!`, atk.team === 'player' ? 'gold' : 'bad');
    if (def.team === 'enemy') battle.kills++; else battle.losses++;
    await sleep(380); }
  refresh();
  return r;
}
async function combat(atk, def, opts = {}) {
  actingId = atk.id; refresh();
  const r = await strike(atk, def, opts);
  if (def.alive && r.counter && !opts.noCounter) {
    log(`${def.name} counterattacks!`);
    await strike(def, atk);
  }
  if (atk.alive && def.alive && r.doubles && !opts.noDouble) {
    log(`${atk.name} strikes again (speed)!`, 'gold');
    await strike(atk, def, opts);
  }
  actingId = null; refresh();
  return checkEnd(battle);
}
function finishUnit(unit) {
  unit.acted = true; clearSelection(); refresh();
  if (heroes().every(h => h.acted) && !battle.over)
    log('All heroes have acted — press <b>END TURN</b> (E).', 'gold');
}
async function afterAction(unit) {
  if (checkEnd(battle)) return endBattle();
  finishUnit(unit);
}
function endBattle() {
  clearSelection(); refresh();
  const won = battle.over === 'victory';
  won ? sfx.victory() : sfx.defeat();
  const stars = won ? Math.max(1, 3 - battle.losses - (battle.turn > 8 ? 1 : 0)) : 0;
  const next = battle.mapIndex >= 0 && battle.mapIndex < 2;
  showOverlay(`<div class="panel"><h3>${battle.def.chapter} — ${battle.def.name}</h3>
    <h2>${won ? '⚑ VICTORY' : '☠ DEFEAT'}</h2>
    ${won ? `<div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>` : ''}
    <p>${won ? 'The banner still flies. The road ahead is open.' : 'The banner falls… but a banner can be raised again.'}</p>
    <p>Turns: <b>${battle.turn}</b> · Foes routed: <b>${battle.kills}</b> · Heroes fallen: <b>${battle.losses}</b></p>
    <div class="row">
      ${won && next ? '<button class="bigbtn" id="ov-next">▶ NEXT CHAPTER</button>' : ''}
      <button class="bigbtn ${won && next ? 'alt' : ''}" id="ov-retry">↻ ${won ? 'PLAY AGAIN' : 'TRY AGAIN'}</button>
      <button class="bigbtn alt" id="ov-title">☰ TITLE</button></div></div>`);
  if (won && next) $('ov-next').onclick = () => startBattle(battle.mapIndex + 1);
  $('ov-retry').onclick = () => startBattle(battle.mapIndex);
  $('ov-title').onclick = () => { battle = createBattle(0, seed); titleScreen(); };
}

// ---------- abilities ----------
function startAbility() {
  const ab = stats(selected).ability;
  if (ab === 'shieldwall') {
    selected.guard = 5; selected.taunt = true;
    view.effects.push({ kind: 'ring', x: selected.x, y: selected.y, color: '#8cd2ff', born: performance.now(), dur: 700 });
    sfx.heal(); log(`🛡 <b>${selected.name}</b> raises Shield Wall (+5 DEF, taunting nearby foes).`, 'good');
    afterAction(selected); return;
  }
  mode = 'ability'; view.moveTiles = null; view.attackTiles = null;
  if (ab === 'mend') view.targetIds = new Set(heroes().filter(h => dist(h, selected) <= 3).map(h => h.id));
  if (ab === 'charge') view.targetIds = new Set(foes().filter(f => dist(f, selected) <= 2).map(f => f.id));
  log(`${ABILITIES[ab].icon} <b>${ABILITIES[ab].name}</b>: ${ABILITIES[ab].desc} Click a target, Esc to cancel.`, 'gold');
  renderActions();
}
async function useAbilityAt(x, y) {
  const ab = stats(selected).ability, unit = selected;
  busy = true; renderActions();
  if (ab === 'volley' || ab === 'nova') {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    const [lo, hi] = ab === 'volley' ? [2, 4] : [1, 3];
    if (d < lo || d > hi) { busy = false; log(`Out of range — ${ABILITIES[ab].name} reaches ${lo}–${hi} tiles.`, 'bad'); renderActions(); return; }
    view.aoeTiles = null;
    view.effects.push({ kind: 'blast', x, y, born: performance.now(), dur: 650 });
    ab === 'nova' ? sfx.fire() : sfx.arrow();
    log(`${ABILITIES[ab].icon} <b>${unit.name}</b> unleashes ${ABILITIES[ab].name}!`, 'gold');
    await sleep(420);
    for (const foe of foes().filter(f => Math.abs(f.x - x) <= 1 && Math.abs(f.y - y) <= 1))
      await strike(unit, foe, ab === 'nova' ? { ignoreTerrain: true, noCounter: true } : { scale: 0.6, noCounter: true });
  } else if (ab === 'mend') {
    const ally = unitAt(battle, x, y);
    if (!ally || ally.team !== 'player' || dist(ally, unit) > 3) { busy = false; renderActions(); return; }
    const healed = Math.min(12, ally.maxHp - ally.hp);
    ally.hp += healed;
    view.effects.push({ kind: 'heal', x: ally.x, y: ally.y, born: performance.now(), dur: 800 });
    floater(ally, '+' + healed, '#8fe388'); sfx.heal();
    log(`✚ <b>${unit.name}</b> mends ${ally.name} for ${healed} HP.`, 'good');
    await sleep(550);
  } else if (ab === 'charge') {
    const foe = unitAt(battle, x, y);
    if (!foe || foe.team !== 'enemy' || dist(foe, unit) > 2) { busy = false; renderActions(); return; }
    if (dist(foe, unit) === 2) { // step adjacent first
      const step = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
        .find(t => inBounds(t.x, t.y) && !unitAt(battle, t.x, t.y) && terrainAt(battle, t.x, t.y).cost < 20 &&
                   Math.abs(t.x - foe.x) + Math.abs(t.y - foe.y) === 1);
      if (step) await animateMove(unit, [{ x: unit.x, y: unit.y }, step]);
    }
    log(`🐎 <b>${unit.name}</b> charges ${foe.name} (+4 damage)!`, 'gold');
    await combat(unit, foe, { bonus: 4 });
  }
  busy = false;
  afterAction(unit);
}

// ---------- player input ----------
let hoveredUnit = null, hoverTile = null;
function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) * COLS * TILE / r.width / TILE);
  const y = Math.floor((e.clientY - r.top) * ROWS * TILE / r.height / TILE);
  return inBounds(x, y) ? { x, y } : null;
}
canvas.addEventListener('mousemove', e => {
  const t = tileFromEvent(e); hoverTile = t; view.cursor = t;
  if (!t) return;
  hoveredUnit = unitAt(battle, t.x, t.y) || null;
  const terr = terrainAt(battle, t.x, t.y);
  $('tileinfo').innerHTML = `<b>${terr.name}</b> — ${terr.desc}` +
    (hoveredUnit ? ` · <b>${hoveredUnit.name}</b> (${stats(hoveredUnit).title}, ${hoveredUnit.hp} HP)` : '');
  if (selected && hoveredUnit && hoveredUnit.team === 'enemy' && battle.phase === 'player')
    showForecast(selected, hoveredUnit, stats(selected).ability === 'charge' && mode === 'ability' ? { bonus: 4 } : {});
  else if (mode !== 'attack') $('forecast').classList.add('hidden');
  if (selected && mode === 'idle' && reach && view.moveTiles?.some(m => m.x === t.x && m.y === t.y))
    view.path = pathTo(reach, selected, t.x, t.y);
  else view.path = null;
  if (mode === 'ability' && selected && ['volley', 'nova'].includes(stats(selected).ability)) {
    view.aoeTiles = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      if (inBounds(t.x + dx, t.y + dy)) view.aoeTiles.push({ x: t.x + dx, y: t.y + dy });
  }
  if (!selected) unitCard(hoveredUnit);
});
canvas.addEventListener('click', async e => {
  initAudio();
  if (busy || mode === 'title' || battle.phase !== 'player' || battle.over) return;
  const t = tileFromEvent(e); if (!t) return;
  const clicked = unitAt(battle, t.x, t.y);
  if (mode === 'ability' && selected) return useAbilityAt(t.x, t.y);
  if (mode === 'attack' && selected && clicked?.team === 'enemy' &&
      targetsInRange(battle, selected).includes(clicked)) {
    busy = true; renderActions();
    await combat(selected, clicked); busy = false; return afterAction(selected);
  }
  if (clicked?.team === 'player' && !clicked.acted) return select(clicked);
  if (selected && clicked?.team === 'enemy') {
    // Move into range (best tile) and attack in one click.
    const options = reach.tiles.filter(m => targetsInRange(battle, selected, m.x, m.y).includes(clicked))
      .sort((a, b) => (terrainAt(battle, b.x, b.y).def - terrainAt(battle, a.x, a.y).def) || a.cost - b.cost);
    if (!options.length) { log(`${clicked.name} is out of ${selected.name}'s reach this turn.`, 'bad'); return; }
    busy = true; renderActions();
    await animateMove(selected, pathTo(reach, selected, options[0].x, options[0].y));
    view.moveTiles = null; view.attackTiles = null; view.path = null;
    await combat(selected, clicked); busy = false; return afterAction(selected);
  }
  if (selected && mode === 'idle' && reach?.tiles.some(m => m.x === t.x && m.y === t.y) &&
      !(t.x === selected.x && t.y === selected.y)) {
    busy = true; renderActions();
    await animateMove(selected, pathTo(reach, selected, t.x, t.y));
    busy = false; mode = 'moved';
    view.moveTiles = null; view.attackTiles = null; view.path = null;
    view.targetIds = new Set(targetsInRange(battle, selected).map(u => u.id));
    log(`${selected.name} moves to ${terrainAt(battle, t.x, t.y).name}. Attack, use an ability, or Wait.`);
    refresh(); return;
  }
  if (clicked?.team === 'player' && clicked.acted) log(`${clicked.name} has already acted this turn.`);
});

// ---------- enemy phase ----------
async function endTurn() {
  if (busy || battle.phase !== 'player' || battle.over) return;
  clearSelection(); busy = true; refresh();
  beginPhase(battle, 'enemy');
  await banner('ENEMY TURN', true); sfx.turn(); refresh();
  for (const foe of [...foes()]) {
    if (!foe.alive || battle.over) continue;
    actingId = foe.id; unitCard(foe); refresh();
    await sleep(320);
    const plan = planEnemyTurn(battle, foe);
    const foeReach = reachableTiles(battle, foe);
    if (plan.tile.x !== foe.x || plan.tile.y !== foe.y)
      await animateMove(foe, pathTo(foeReach, foe, plan.tile.x, plan.tile.y));
    if (plan.target?.alive) await combat(foe, plan.target);
    foe.acted = true; actingId = null; refresh();
    if (checkEnd(battle)) break;
    await sleep(180);
  }
  busy = false;
  if (checkEnd(battle)) return endBattle();
  battle.turn++; beginPhase(battle, 'player');
  await banner('YOUR TURN', false); sfx.turn();
  log(`— Turn ${battle.turn}: your move. ${foes().length} foe(s) remain.`, 'gold');
  refresh();
}
$('btn-endturn').onclick = () => { initAudio(); endTurn(); };
$('btn-threat').onclick = () => { view.showThreat = !view.showThreat; $('btn-threat').classList.toggle('on', view.showThreat); };
$('btn-sound').onclick = () => { initAudio(); $('btn-sound').textContent = toggleMute() ? '♪ Muted' : '♪ Sound'; };
$('btn-help').onclick = () => helpScreen();
$('btn-menu').onclick = () => { if (!busy) { battle = createBattle(0, seed); titleScreen(); } };

document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'm') return $('btn-sound').click();
  if (k === 'h') return helpScreen();
  if (busy || mode === 'title') return;
  view.cursor = view.cursor || { x: 1, y: 4 };
  const c = { ...view.cursor };
  if (e.key.startsWith('Arrow')) { e.preventDefault();
    if (e.key === 'ArrowLeft') c.x--; if (e.key === 'ArrowRight') c.x++;
    if (e.key === 'ArrowUp') c.y--; if (e.key === 'ArrowDown') c.y++;
    c.x = Math.max(0, Math.min(COLS - 1, c.x)); c.y = Math.max(0, Math.min(ROWS - 1, c.y));
    view.cursor = c; hoveredUnit = unitAt(battle, c.x, c.y) || null; unitCard(selected || hoveredUnit); return; }
  if (k === 'escape') { if (mode === 'ability' || mode === 'attack') { mode = origin && (selected.x !== origin.x || selected.y !== origin.y) ? 'moved' : 'idle';
      view.aoeTiles = null; if (selected && mode === 'idle') select(selected); renderActions(); }
    else clearSelection(), refresh(); return; }
  if (k === 't') return $('btn-threat').click();
  if (k === 'e') return endTurn();
  if (e.key === 'Tab') { e.preventDefault();
    const ready = heroes().filter(h => !h.acted); if (!ready.length) return;
    const i = ready.indexOf(selected); select(ready[(i + 1) % ready.length]); return; }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault(); initAudio();
    const r = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('click', { bubbles: true,
      clientX: r.left + (view.cursor.x + 0.5) * r.width / COLS,
      clientY: r.top + (view.cursor.y + 0.5) * r.height / ROWS }));
  }
});

// ---------- render loop ----------
function frame(time) {
  for (const u of battle.units) { if (u.flash > 0) u.flash -= 0.06; if (u.deathT > 0) u.deathT -= 0.02; }
  view.effects = view.effects.filter(e => time - e.born < e.dur);
  view.floaters = view.floaters.filter(f => time - f.born < 1150);
  drawBoard(ctx, battle, view, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- screenshot presets (real staged game states) ----------
function stageShot(name) {
  if (name === 'title') { titleScreen(); return; }
  startBattle(0); $('banner-msg').classList.add('hidden');
  const byName = n => battle.units.find(u => u.name === n);
  // Advance the fight so the board tells a story: heroes pushed to the ford.
  const place = (n, x, y, hp) => { const u = byName(n); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; };
  place('Bram', 6, 4, 28); place('Sera', 4, 2, 22); place('Wren', 5, 5, 22);
  place('Isolde', 5, 3, 18); place('Miren', 3, 6, 20);
  battle.turn = 3;
  if (name === 'cover') {
    select(byName('Wren'));
    const foe = battle.units.find(u => u.cls === 'raider' && u.x === 7);
    view.cursor = { x: foe.x, y: foe.y }; hoveredUnit = foe;
    showForecast(byName('Wren'), foe);
    $('tileinfo').innerHTML = '<b>Bridge</b> — Wren can strike the Raider from the pinewood edge. Blue = move, red = strike range.';
    log('🏹 <b>Wren</b> draws on the Raider — check the forecast, then click to loose.', 'gold');
    log('Bram holds the ford. Miren is ready to mend.');
  } else if (name === 'nova') {
    select(byName('Isolde')); mode = 'ability';
    view.moveTiles = null; view.attackTiles = null;
    view.aoeTiles = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      view.aoeTiles.push({ x: 7 + dx, y: 4 + dy });
    view.effects.push({ kind: 'blast', x: 7, y: 4, born: performance.now() - 120, dur: 4000 });
    view.cursor = { x: 7, y: 4 };
    $('tileinfo').innerHTML = '<b>Ember Nova</b> — 3×3 blast, ignores terrain DEF. Foes on the bridge caught in the fire.';
    log('🔥 <b>Isolde</b> shapes an Ember Nova over the bridge guard!', 'gold');
    renderActions();
  } else if (name === 'victory') {
    battle.kills = 6; battle.turn = 6; battle.over = 'victory';
    for (const f of foes()) { f.alive = false; f.hp = 0; }
    place('Bram', 8, 4, 18); place('Sera', 9, 3, 14); place('Wren', 7, 5, 21);
    endBattle();
  }
  refresh();
  if (name === 'cover') { const foe = battle.units.find(u => u.cls === 'raider' && u.x === 7);
    showForecast(byName('Wren'), foe); }
}
const shot = params.get('shot');
if (shot) stageShot(shot); else titleScreen();
refresh();
if (shot === 'cover') { const w = battle.units.find(u => u.name === 'Wren');
  const foe = battle.units.find(u => u.cls === 'raider' && u.x === 7); showForecast(w, foe); }
