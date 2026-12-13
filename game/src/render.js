// Canvas rendering: painted terrain, distinct unit silhouettes, range overlays, effects.
import { COLS, ROWS, TILE, CLASSES } from './config.js';

function hash(x, y, n = 0) { let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }

const TILE_COLORS = { '.': ['#86ba58', '#7ab04f'], F: ['#649c4b', '#5a8f43'], H: ['#a8a06a', '#9c945e'],
  '~': ['#3d7ea6', '#357394'], '=': ['#9a7648', '#8d6a3e'], '#': ['#8b8d94', '#7d7f87'],
  S: ['#8fbf6a', '#84b35f'], R: ['#c2a878', '#b69c6c'] };

export function drawBoard(ctx, b, view, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, b, x, y, time);
  drawOverlays(ctx, b, view, time);
  const units = b.units.filter(u => u.alive || u.deathT > 0).sort((a, c) => a.py - c.py);
  for (const u of units) drawUnit(ctx, u, view, time);
  drawEffects(ctx, view, time);
  if (view.cursor) { const { x, y } = view.cursor;
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 3;
    ctx.strokeRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(20,30,20,.6)'; ctx.lineWidth = 1;
    ctx.strokeRect(x * TILE + 5, y * TILE + 5, TILE - 10, TILE - 10); }
  const vg = ctx.createRadialGradient(384, 288, 300, 384, 288, 620);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,18,10,.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}

function drawTile(ctx, b, x, y, time) {
  const ch = b.grid[y][x], px = x * TILE, py = y * TILE;
  const [c1, c2] = TILE_COLORS[ch] || TILE_COLORS['.'];
  ctx.fillStyle = (x + y) % 2 ? c1 : c2; ctx.fillRect(px, py, TILE, TILE);
  // grass speckles
  ctx.fillStyle = 'rgba(255,255,220,.10)';
  for (let i = 0; i < 5; i++) ctx.fillRect(px + hash(x, y, i) * 58, py + hash(y, x, i + 9) * 58, 3, 2);
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,230,255,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const wy = py + 14 + i * 18 + Math.sin(time / 500 + x + i) * 2;
      ctx.beginPath(); ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy); ctx.quadraticCurveTo(px + 48, wy + 5, px + 58, wy); ctx.stroke(); }
  } else if (ch === '=') {
    ctx.fillStyle = '#7a5a33'; ctx.fillRect(px, py + 6, TILE, TILE - 12);
    ctx.fillStyle = '#a37c4a';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 13, py + 8, 10, TILE - 16);
    ctx.fillStyle = '#5d4225'; ctx.fillRect(px, py + 4, TILE, 5); ctx.fillRect(px, py + TILE - 9, TILE, 5);
  } else if (ch === 'F') {
    pine(ctx, px + 18 + hash(x, y) * 8, py + 46, 30); pine(ctx, px + 44, py + 52, 36); pine(ctx, px + 32, py + 34, 24);
  } else if (ch === 'H') {
    ctx.fillStyle = '#8a7f52'; ctx.beginPath();
    ctx.moveTo(px + 4, py + 54); ctx.lineTo(px + 26, py + 16); ctx.lineTo(px + 42, py + 34);
    ctx.lineTo(px + 52, py + 22); ctx.lineTo(px + 62, py + 54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,220,.75)'; ctx.beginPath();
    ctx.moveTo(px + 20, py + 25); ctx.lineTo(px + 26, py + 16); ctx.lineTo(px + 32, py + 25);
    ctx.lineTo(px + 27, py + 22); ctx.lineTo(px + 24, py + 27); ctx.closePath(); ctx.fill();
  } else if (ch === '#') {
    ctx.fillStyle = '#6f7178'; ctx.fillRect(px + 5, py + 14, 54, 42);
    ctx.fillStyle = '#9a9ca3'; ctx.fillRect(px + 5, py + 14, 54, 9);
    ctx.strokeStyle = 'rgba(40,42,48,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 5, py + 35); ctx.lineTo(px + 59, py + 35);
    ctx.moveTo(px + 24, py + 14); ctx.lineTo(px + 24, py + 35); ctx.moveTo(px + 42, py + 35); ctx.lineTo(px + 42, py + 56); ctx.stroke();
    ctx.fillStyle = 'rgba(90,140,70,.8)'; ctx.fillRect(px + 8, py + 10, 16, 6); ctx.fillRect(px + 44, py + 50, 13, 6);
  } else if (ch === 'S') {
    ctx.fillStyle = '#e8e2cc'; ctx.fillRect(px + 24, py + 12, 16, 34);
    ctx.fillStyle = '#cbbd93'; ctx.fillRect(px + 18, py + 44, 28, 7); ctx.fillRect(px + 20, py + 8, 24, 7);
    const glow = 0.55 + Math.sin(time / 400) * 0.25;
    ctx.fillStyle = `rgba(255,220,120,${glow})`;
    ctx.beginPath(); ctx.arc(px + 32, py + 28, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(px + 32, py + 28, 3, 0, 7); ctx.fill();
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(120,95,55,.35)';
    ctx.fillRect(px, py + 24, TILE, 3); ctx.fillRect(px, py + 38, TILE, 3);
  }
  ctx.strokeStyle = 'rgba(30,45,25,.20)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}
function pine(ctx, cx, base, h) {
  ctx.fillStyle = '#5d4225'; ctx.fillRect(cx - 2, base - 6, 4, 7);
  for (let i = 0; i < 3; i++) { const w = h * (0.62 - i * 0.16), y = base - 4 - i * h * 0.3;
    ctx.fillStyle = ['#2e5d33', '#35703c', '#3f8447'][i];
    ctx.beginPath(); ctx.moveTo(cx - w / 2, y); ctx.lineTo(cx, y - h * 0.45); ctx.lineTo(cx + w / 2, y); ctx.closePath(); ctx.fill(); }
}

function drawOverlays(ctx, b, view, time) {
  const pulse = 0.20 + Math.sin(time / 280) * 0.05;
  if (view.threat && view.showThreat) for (const t of view.threat) {
    ctx.fillStyle = 'rgba(230,60,60,.07)'; ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2); }
  if (view.attackTiles) for (const t of view.attackTiles) {
    ctx.fillStyle = `rgba(235,70,60,${pulse * 1.15})`; ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = 'rgba(255,120,100,.5)'; ctx.strokeRect(t.x * TILE + 1.5, t.y * TILE + 1.5, TILE - 3, TILE - 3); }
  if (view.moveTiles) for (const t of view.moveTiles) {
    ctx.fillStyle = `rgba(70,150,255,${pulse})`; ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = 'rgba(220,240,255,.9)';
    ctx.beginPath(); ctx.arc(t.x * TILE + 32, t.y * TILE + 32, 3.2, 0, 7); ctx.fill(); }
  if (view.aoeTiles) for (const t of view.aoeTiles) {
    ctx.fillStyle = 'rgba(255,140,30,.48)'; ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.strokeRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4); }
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath();
    view.path.forEach((p, i) => i ? ctx.lineTo(p.x * TILE + 32, p.y * TILE + 32) : ctx.moveTo(p.x * TILE + 32, p.y * TILE + 32));
    ctx.stroke();
    const end = view.path[view.path.length - 1];
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(end.x * TILE + 32, end.y * TILE + 32, 6, 0, 7); ctx.fill();
  }
  for (const u of b.units) if (u.alive && view.targetIds?.has(u.id)) {
    const cx = u.x * TILE + 32, cy = u.y * TILE + 32, r = 27 + Math.sin(time / 180) * 2;
    ctx.strokeStyle = '#ffdf5e'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(cx, cy, r, time / 600, time / 600 + 7); ctx.stroke(); ctx.setLineDash([]);
  }
}

export function drawUnit(ctx, u, view, time) {
  const c = CLASSES[u.cls], cx = u.px * TILE + 32;
  const bob = u.alive ? Math.sin(time / 420 + u.bob) * 1.6 : 0;
  const cy = u.py * TILE + 36 + bob;
  ctx.save();
  if (u.deathT > 0) ctx.globalAlpha = Math.max(0, u.deathT);
  if (u.acted && u.team === 'player') ctx.globalAlpha *= 0.55;
  // shadow + team ring
  ctx.fillStyle = 'rgba(15,25,15,.35)'; ctx.beginPath(); ctx.ellipse(cx, u.py * TILE + 56, 19, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.team === 'player' ? '#57b6ff' : '#ff5a5a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, u.py * TILE + 55, 20, 7, 0, 0, 7); ctx.stroke();
  if (view.selectedId === u.id) { ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, u.py * TILE + 55, 24 + Math.sin(time / 200) * 2, 9, 0, 0, 7); ctx.stroke(); }
  const flash = u.flash > 0;
  const body = flash ? '#ffffff' : c.color, dark = flash ? '#ffd9d9' : c.dark;
  const skin = flash ? '#fff' : '#f2c79b';
  drawSilhouette(ctx, u.cls, cx, cy, body, dark, skin, u.team);
  if (u.guard > 0) { ctx.strokeStyle = 'rgba(140,210,255,.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 25, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke(); }
  ctx.restore();
  if (!u.alive) return;
  // HP bar + name
  const w = 44, x = cx - w / 2, y = u.py * TILE + 2;
  ctx.fillStyle = 'rgba(10,14,10,.72)'; ctx.fillRect(x - 1, y - 1, w + 2, 8);
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = frac > 0.5 ? '#62d95e' : frac > 0.25 ? '#ffc93c' : '#ff5147';
  ctx.fillRect(x, y, w * frac, 6);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, cx, y + 6.5);
  if (c.boss) { ctx.fillStyle = '#ffd166'; ctx.font = 'bold 11px system-ui'; ctx.fillText('★ BOSS', cx, y + 18); }
}

// Each class gets a readable silhouette: shield, horse, bow, pointed hat, staff, horns, maul…
function drawSilhouette(ctx, cls, cx, cy, body, dark, skin, team) {
  const flip = team === 'enemy' ? -1 : 1;
  ctx.save(); ctx.translate(cx, cy + 2); ctx.scale(flip * 1.18, 1.18);
  const robe = ['mage', 'cleric', 'hexer'].includes(cls);
  // legs / robe / horse
  if (cls === 'cavalier') {
    ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.ellipse(0, 12, 20, 9, 0, 0, 7); ctx.fill(); // horse body
    ctx.beginPath(); ctx.ellipse(19, 3, 8, 6, -0.6, 0, 7); ctx.fill();                        // horse head
    ctx.strokeStyle = '#5d3d22'; ctx.lineWidth = 4;
    for (const lx of [-14, -6, 10, 16]) { ctx.beginPath(); ctx.moveTo(lx, 17); ctx.lineTo(lx + 2, 27); ctx.stroke(); }
    ctx.strokeStyle = '#3d2a18'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-19, 8); ctx.quadraticCurveTo(-26, 16, -23, 24); ctx.stroke(); // tail
  } else if (robe) {
    ctx.fillStyle = dark; ctx.beginPath();
    ctx.moveTo(-11, 20); ctx.lineTo(-6, -8); ctx.lineTo(6, -8); ctx.lineTo(12, 20); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = dark; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-7, 20); ctx.moveTo(4, 8); ctx.lineTo(8, 20); ctx.stroke();
  }
  // torso
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.roundRect(-9, -12, 18, cls === 'cavalier' ? 18 : 22, 6); ctx.fill();
  ctx.fillStyle = dark; ctx.fillRect(-9, 2, 18, 4); // belt
  // head
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -19, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#26303a'; ctx.beginPath(); ctx.arc(3, -20, 1.6, 0, 7); ctx.fill();
  // class gear
  ctx.lineCap = 'round';
  if (cls === 'knight' || cls === 'warlord') {
    ctx.fillStyle = cls === 'warlord' ? '#3a3f4a' : '#c8d4e2';
    ctx.beginPath(); ctx.arc(0, -21, 9, Math.PI, 0); ctx.fill(); ctx.fillRect(-9, -22, 18, 4);
    ctx.fillStyle = cls === 'warlord' ? '#ff3b57' : '#4f8ff7'; // plume / horns
    if (cls === 'warlord') { for (const s of [-1, 1]) { ctx.beginPath();
      ctx.moveTo(s * 7, -27); ctx.quadraticCurveTo(s * 16, -32, s * 14, -20); ctx.lineTo(s * 8, -21); ctx.closePath(); ctx.fill(); } }
    else { ctx.beginPath(); ctx.ellipse(-2, -31, 9, 4, -0.4, 0, 7); ctx.fill(); }
    ctx.fillStyle = dark; ctx.beginPath(); // shield
    ctx.moveTo(10, -10); ctx.lineTo(21, -8); ctx.lineTo(20, 8); ctx.quadraticCurveTo(15, 15, 10, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 3.5; // sword
    ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(-20, -18); ctx.stroke();
  } else if (cls === 'cavalier') {
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -22, 8.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 3.5; // lance
    ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(27, -16); ctx.stroke();
    ctx.fillStyle = '#e8eef5'; ctx.beginPath(); ctx.moveTo(27, -16); ctx.lineTo(21, -15); ctx.lineTo(25, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(22, -13); ctx.lineTo(13, -2); ctx.closePath(); ctx.fill(); // pennant
  } else if (cls === 'archer' || cls === 'crossbow') {
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -22, 8.5, Math.PI, 0); ctx.fill(); // hood
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.5;
    if (cls === 'archer') { ctx.beginPath(); ctx.arc(14, -6, 15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#f5f0dc'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(18.5, -20); ctx.lineTo(11, -6); ctx.lineTo(18.5, 8); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(24, -6); ctx.moveTo(20, -14); ctx.lineTo(20, 2); ctx.stroke(); }
    ctx.strokeStyle = '#a37c4a'; ctx.lineWidth = 3; // quiver
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-6, 2); ctx.stroke();
  } else if (cls === 'mage' || cls === 'hexer') {
    ctx.fillStyle = dark; ctx.beginPath(); // pointed hat
    ctx.moveTo(-11, -24); ctx.lineTo(3, -44); ctx.lineTo(10, -24); ctx.closePath(); ctx.fill();
    ctx.fillRect(-13, -26, 26, 4);
    ctx.fillStyle = cls === 'mage' ? '#ffd166' : '#c9a7ff';
    ctx.beginPath(); ctx.arc(3, -44, 3.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3; // staff + orb
    ctx.beginPath(); ctx.moveTo(13, 14); ctx.lineTo(16, -20); ctx.stroke();
    ctx.fillStyle = cls === 'mage' ? '#ff9f43' : '#a06cd5';
    ctx.beginPath(); ctx.arc(16, -24, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(14.5, -26, 1.8, 0, 7); ctx.fill();
  } else if (cls === 'cleric') {
    ctx.fillStyle = '#fff6dd'; ctx.beginPath(); ctx.arc(0, -22, 9, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d9b64a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -32, 8, 3, 0, 0, 7); ctx.stroke(); // halo
    ctx.strokeStyle = '#a37c4a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(13, 16); ctx.lineTo(13, -18); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(13, -26); ctx.lineTo(13, -14); ctx.moveTo(7, -21); ctx.lineTo(19, -21); ctx.stroke();
  } else if (cls === 'raider') {
    ctx.fillStyle = '#3a3f4a'; ctx.beginPath(); ctx.arc(0, -21, 9, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.5; // axe
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(18, -16); ctx.stroke();
    ctx.fillStyle = '#c8d4e2'; ctx.beginPath();
    ctx.moveTo(18, -18); ctx.quadraticCurveTo(28, -14, 24, -4); ctx.quadraticCurveTo(19, -8, 16, -10); ctx.closePath(); ctx.fill();
  } else if (cls === 'brute') {
    ctx.fillStyle = dark; ctx.beginPath(); ctx.roundRect(-13, -14, 26, 26, 8); ctx.fill(); // bulk
    ctx.fillStyle = body; ctx.beginPath(); ctx.roundRect(-11, -12, 22, 20, 7); ctx.fill();
    ctx.strokeStyle = '#5d4225'; ctx.lineWidth = 4; // maul
    ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(20, -14); ctx.stroke();
    ctx.fillStyle = '#6f7178'; ctx.fillRect(13, -24, 15, 12);
    ctx.fillStyle = '#e8e2cc'; for (const s of [-1, 1]) { ctx.beginPath(); // tusks
      ctx.moveTo(s * 4, -13); ctx.lineTo(s * 7, -18); ctx.lineTo(s * 8, -12); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
}

function drawEffects(ctx, view, time) {
  for (const e of view.effects || []) {
    const age = (time - e.born) / e.dur; if (age < 0 || age > 1) continue;
    if (e.kind === 'projectile') {
      const x = (e.x1 + (e.x2 - e.x1) * age) * TILE + 32;
      const y = (e.y1 + (e.y2 - e.y1) * age) * TILE + 30 - Math.sin(age * Math.PI) * 26;
      ctx.strokeStyle = e.color; ctx.lineWidth = 3.5; ctx.beginPath();
      ctx.moveTo(x - (e.x2 - e.x1) * 9, y - (e.y2 - e.y1) * 9 + 6); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill();
    } else if (e.kind === 'blast') {
      const cx = e.x * TILE + 32, cy = e.y * TILE + 32, r = 20 + age * 70;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      g.addColorStop(0, `rgba(255,240,180,${0.9 - age * 0.8})`);
      g.addColorStop(0.5, `rgba(255,140,40,${0.65 - age * 0.6})`);
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    } else if (e.kind === 'heal') {
      ctx.fillStyle = `rgba(140,255,170,${1 - age})`; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
      for (let i = 0; i < 5; i++)
        ctx.fillText('✚', e.x * TILE + 14 + i * 9, e.y * TILE + 44 - age * 34 - (i % 2) * 8);
    } else if (e.kind === 'ring') {
      ctx.strokeStyle = e.color; ctx.globalAlpha = 1 - age; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(e.x * TILE + 32, e.y * TILE + 40, 12 + age * 26, 5 + age * 11, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  for (const f of view.floaters || []) {
    const age = (time - f.born) / 1150; if (age < 0 || age > 1) continue;
    ctx.globalAlpha = 1 - age * age;
    ctx.font = `900 ${f.big ? 30 : 21}px system-ui`; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,16,10,.85)';
    const y = f.y * TILE + 6 - age * 42;
    ctx.strokeText(f.text, f.x * TILE + 32, y); ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x * TILE + 32, y);
    ctx.globalAlpha = 1;
  }
}
