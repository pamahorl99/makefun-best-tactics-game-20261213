// Enemy AI: scores every move+attack combination, prefers kills, weak and
// taunting targets, good terrain, and avoids suicidal counterattacks.
import { reachableTiles, targetsInRange, forecast, terrainAt, dist, stats } from './state.js';

export function planEnemyTurn(b, unit) {
  const reach = reachableTiles(b, unit);
  const heroes = b.units.filter(u => u.alive && u.team === 'player');
  let best = null;
  for (const tile of reach.tiles) {
    const ghost = { ...unit, x: tile.x, y: tile.y };
    const terrain = terrainAt(b, tile.x, tile.y);
    let score = terrain.def * 3 + terrain.avo / 10;
    // Drift toward the nearest hero when nothing is in range yet.
    const nearest = Math.min(...heroes.map(h => dist(ghost, h)));
    score -= nearest * 1.6;
    for (const target of targetsInRange(b, unit, tile.x, tile.y)) {
      const f = forecast(b, ghost, target);
      const expected = f.dmg * (f.hit / 100) * (f.doubles ? 1.7 : 1);
      let s = score + expected * 4;
      if (f.dmg >= target.hp) s += 60;                       // secure the kill
      s += (1 - target.hp / target.maxHp) * 18;              // finish the wounded
      if (target.cls === 'cleric' || target.cls === 'mage') s += 10; // hunt the back line
      if (target.taunt) s += 45;                             // Shield Wall draws fire
      if (f.counter) s -= f.counter.dmg * (f.counter.hit / 100) * 2.2;
      if (f.counter && f.counter.dmg >= unit.hp) s -= 35;    // avoid dying to a counter
      if (!best || s > best.score) best = { score: s, tile, target, attack: true };
    }
    if (!best || score > best.score) best = { score, tile, target: null, attack: false };
  }
  // A taunting knight in reach overrides a merely convenient target.
  const taunter = heroes.find(h => h.taunt);
  if (taunter && best && best.target && best.target !== taunter) {
    const alt = reach.tiles.find(t => targetsInRange(b, unit, t.x, t.y).includes(taunter));
    if (alt) best = { score: best.score, tile: alt, target: taunter, attack: true };
  }
  return best || { tile: { x: unit.x, y: unit.y }, target: null, attack: false };
}

export function aiThreatTiles(b) {
  // Union of tiles any living foe could strike next enemy phase.
  const set = new Map();
  for (const foe of b.units.filter(u => u.alive && u.team === 'enemy')) {
    const reach = reachableTiles(b, foe), [lo, hi] = stats(foe).range;
    for (const t of reach.tiles)
      for (let dx = -hi; dx <= hi; dx++) for (let dy = -hi; dy <= hi; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d >= lo && d <= hi) set.set((t.x + dx) + ',' + (t.y + dy), { x: t.x + dx, y: t.y + dy });
      }
  }
  return [...set.values()];
}
