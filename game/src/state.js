// Battle state: units, pathfinding, movement/attack ranges and combat forecasts.
import { COLS, ROWS, TERRAIN, CLASSES, MAPS, SKIRMISH } from './config.js';

let uid = 1;
export function makeUnit(cls, name, x, y, team) {
  const c = CLASSES[cls];
  return { id: uid++, cls, name, x, y, team, hp: c.hp, maxHp: c.hp, acted: false, moved: false,
           guard: 0, taunt: false, alive: true, px: x, py: y, flash: 0, bob: Math.random() * 6.28 };
}

function randomGrid(rng) {
  const g = [];
  for (let y = 0; y < ROWS; y++) { let row = '';
    for (let x = 0; x < COLS; x++) { const r = rng();
      row += x < 2 || x > 9 ? '.' : r < 0.16 ? 'F' : r < 0.24 ? 'H' : r < 0.28 ? '#' : r < 0.31 ? 'S' : '.'; }
    g.push(row); }
  return g;
}

export function createBattle(mapIndex, seed = 1) {
  let s = seed * 2654435761 >>> 0;
  const rng = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const def = mapIndex < 0 ? SKIRMISH : MAPS[mapIndex];
  const grid = def.grid ? def.grid.slice() : randomGrid(rng);
  const units = def.heroes.map(([c, n, x, y]) => makeUnit(c, n, x, y, 'player'));
  const foeDefs = def.foes || [['raider', 'Raider', 9, 2], ['crossbow', 'Crossbowman', 10, 4],
    ['hexer', 'Hexer', 10, 6], ['brute', 'Brute', 9, 5], ['raider', 'Raider', 8, 3], ['hexer', 'Hexer', 11, 3]];
  for (const [c, n, x, y] of foeDefs) units.push(makeUnit(c, n, x, y, 'enemy'));
  return { def, mapIndex, grid, units, turn: 1, phase: 'player', rng, log: [], kills: 0, losses: 0, over: null };
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (b, x, y) => TERRAIN[b.grid[y][x]];
export const unitAt = (b, x, y) => b.units.find(u => u.alive && u.x === x && u.y === y);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const stats = u => CLASSES[u.cls];

// Dijkstra over terrain costs; enemy tiles block, ally tiles may be passed through.
export function reachableTiles(b, unit) {
  const move = stats(unit).move, best = new Map(), prev = new Map();
  const key = (x, y) => x + ',' + y;
  const open = [[0, unit.x, unit.y]]; best.set(key(unit.x, unit.y), 0);
  while (open.length) {
    open.sort((a, c) => a[0] - c[0]);
    const [cost, x, y] = open.shift();
    if (cost > best.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(b, nx, ny); if (t.cost > 20) continue;
      const occ = unitAt(b, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      const nc = cost + t.cost;
      if (nc <= move && nc < (best.get(key(nx, ny)) ?? 99)) {
        best.set(key(nx, ny), nc); prev.set(key(nx, ny), key(x, y)); open.push([nc, nx, ny]);
      }
    }
  }
  const tiles = [];
  for (const [k, cost] of best) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(b, x, y) && !(x === unit.x && y === unit.y)) continue;
    tiles.push({ x, y, cost });
  }
  return { tiles, prev };
}

export function pathTo(reach, unit, tx, ty) {
  const path = []; let k = tx + ',' + ty;
  while (k) { const [x, y] = k.split(',').map(Number); path.unshift({ x, y });
    if (x === unit.x && y === unit.y) break; k = reach.prev.get(k); }
  return path;
}

// Every tile a unit could strike after moving (for the red threat overlay).
export function attackTilesFrom(b, unit, fromTiles) {
  const [lo, hi] = stats(unit).range, set = new Map();
  for (const t of fromTiles)
    for (let dx = -hi; dx <= hi; dx++) for (let dy = -hi; dy <= hi; dy++) {
      const d = Math.abs(dx) + Math.abs(dy), x = t.x + dx, y = t.y + dy;
      if (d >= lo && d <= hi && inBounds(x, y)) set.set(x + ',' + y, { x, y });
    }
  return [...set.values()];
}

export function targetsInRange(b, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = stats(unit).range;
  return b.units.filter(u => u.alive && u.team !== unit.team &&
    Math.abs(u.x - fromX) + Math.abs(u.y - fromY) >= lo &&
    Math.abs(u.x - fromX) + Math.abs(u.y - fromY) <= hi);
}

// The damage preview: hit%, crit%, damage, doubling and the counterattack.
export function forecast(b, atk, def, opts = {}) {
  const a = stats(atk), d = stats(def), dt = terrainAt(b, def.x, def.y), at = terrainAt(b, atk.x, atk.y);
  const ranged = dist(atk, def) > 1;
  const highBonus = ranged && b.grid[atk.y][atk.x] === 'H' ? 10 : 0;
  const hit = Math.max(5, Math.min(100, a.hit + highBonus - dt.avo - Math.max(0, d.spd - a.spd) * 2));
  const crit = Math.max(0, a.crit + Math.floor(a.spd / 4));
  const terrainDef = opts.ignoreTerrain ? 0 : dt.def;
  const dmg = Math.max(0, Math.round((a.atk + (opts.bonus || 0) - d.def - def.guard - terrainDef) * (opts.scale || 1)));
  const doubles = a.spd - d.spd >= 4;
  const [clo, chi] = d.range, cd = dist(atk, def);
  const counter = def.alive && cd >= clo && cd <= chi && !opts.noCounter
    ? forecastCounter(b, def, atk) : null;
  return { hit, crit, dmg, doubles, counter, terrainName: dt.name, terrainDef, avo: dt.avo, highBonus };
}
function forecastCounter(b, atk, def) {
  const a = stats(atk), d = stats(def), dt = terrainAt(b, def.x, def.y);
  return { hit: Math.max(5, Math.min(100, a.hit - dt.avo)), crit: a.crit,
           dmg: Math.max(0, a.atk - d.def - def.guard - dt.def) };
}

export function applyHit(b, atk, def, opts = {}) {
  const f = forecast(b, atk, def, opts);
  const roll = b.rng() * 100;
  if (roll > f.hit) return { ...f, result: 'miss', dealt: 0 };
  const crit = b.rng() * 100 < f.crit;
  const dealt = crit ? f.dmg * 2 : f.dmg;
  def.hp = Math.max(0, def.hp - dealt); def.flash = 1;
  if (def.hp === 0) def.alive = false;
  return { ...f, result: crit ? 'crit' : 'hit', dealt, killed: !def.alive };
}

export function checkEnd(b) {
  const foes = b.units.filter(u => u.alive && u.team === 'enemy').length;
  const heroes = b.units.filter(u => u.alive && u.team === 'player').length;
  if (foes === 0) b.over = 'victory';
  else if (heroes === 0) b.over = 'defeat';
  return b.over;
}

export function beginPhase(b, team) {
  b.phase = team;
  for (const u of b.units) if (u.team === team && u.alive) {
    u.acted = false; u.moved = false; u.guard = 0; u.taunt = false;
    const t = terrainAt(b, u.x, u.y);
    if (t.heal && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + t.heal);
  }
}
