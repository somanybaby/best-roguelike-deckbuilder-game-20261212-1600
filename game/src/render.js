// Canvas rendering for Cindervault Descent. Everything is drawn in code —
// gradients, procedural creatures, glowing cards — no image files at all.
// Layout is a fixed 1280x720 stage; clicks resolve through the hitbox list
// rebuilt every frame, so what you see is exactly what you can click.

import { CARDS, RELICS, cardStats, displayName, displayText } from './cards.js';

export const W = 1280, H = 720;
const FONT = 'Georgia, "Times New Roman", serif';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'center', bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lh = 1.25) {
  ctx.font = `${size}px ${FONT}`;
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * size * lh, size, color));
  return lines.length;
}

const NODE_STYLE = {
  battle: { glyph: '⚔', label: 'Battle', color: '#e07840' },
  elite: { glyph: '☠', label: 'Elite', color: '#ff5a5a' },
  event: { glyph: '?', label: 'Mystery', color: '#c9a0ff' },
  rest: { glyph: '✚', label: 'Rest', color: '#8be08b' },
  treasure: { glyph: '✦', label: 'Vault', color: '#ffd76a' },
  boss: { glyph: '♥', label: 'Furnace Heart', color: '#ff3c3c' },
};

export class Renderer {
  constructor(ctx) { this.ctx = ctx; this.buttons = []; }
  button(x, y, w, h, action, data = {}) {
    this.buttons.push({ x, y, w, h, action, ...data });
    return { x, y, w, h };
  }
  draw(game) {
    const ctx = this.ctx;
    this.buttons = [];
    ctx.save();
    if (game.shake > 0) ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    this.background(game);
    if (game.state === 'map' || game.state === 'treasure') this.drawMap(game, game.state === 'treasure');
    else if (game.state === 'combat' || game.state === 'reward') this.drawCombat(game);
    else if (game.state === 'event') this.drawEvent(game);
    else if (game.state === 'rest') this.drawRest(game);
    if (game.state === 'victory') this.drawEnd(game, true);
    if (game.state === 'defeat') this.drawEnd(game, false);
    this.topBar(game);
    // particles & floaters on top
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      text(ctx, f.text, f.x, f.y, 22, f.color, 'center', true);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  background(game) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#171019'); g.addColorStop(0.55, '#241423'); g.addColorStop(1, '#120a10');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // distant furnace glow + ash drifts
    const glow = ctx.createRadialGradient(640, 760, 60, 640, 760, 640);
    glow.addColorStop(0, 'rgba(255,110,50,0.30)'); glow.addColorStop(1, 'rgba(255,110,50,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 173 + Math.sin(game.time * 0.3 + i) * 12) % W;
      const y = (i * 97 + game.time * (6 + (i % 5))) % H;
      ctx.fillRect(x, y, 2, 2);
    }
    // floor stones
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, 470 + i * 30); ctx.lineTo(W, 455 + i * 34); ctx.stroke(); }
  }
  topBar(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,5,10,0.82)'; ctx.fillRect(0, 0, W, 46);
    ctx.fillStyle = '#3a2436'; ctx.fillRect(0, 46, W, 2);
    // HP bar
    ctx.fillStyle = '#3d1420'; rr(ctx, 16, 12, 220, 22, 6); ctx.fill();
    const pct = Math.max(0, game.hp / game.maxHp);
    const hg = ctx.createLinearGradient(16, 0, 236, 0);
    hg.addColorStop(0, '#e0483e'); hg.addColorStop(1, '#ff7a4d');
    ctx.fillStyle = hg; if (pct > 0) { rr(ctx, 16, 12, 220 * pct, 22, 6); ctx.fill(); }
    text(ctx, `HP ${game.hp} / ${game.maxHp}`, 126, 24, 15, '#ffe9d9', 'center', true);
    text(ctx, `✦ ${game.embers} embers`, 300, 24, 16, '#ffd76a', 'left', true);
    text(ctx, `Deck: ${game.deck.length} cards`, 470, 24, 15, '#d9c9e8', 'left');
    text(ctx, `Depth: row ${game.floor + 1} of 7`, 700, 24, 15, '#d9c9e8', 'left');
    const relicNames = game.relics.map((r) => RELICS[r].name).join(' · ');
    text(ctx, relicNames ? `Relics: ${relicNames}` : 'No relics yet', 1280 - 16, 24, 13, '#a8e0c8', 'right');
    text(ctx, game.message, 640, 66, 16, '#f3d9b8');
  }
  drawMap(game, treasureOverlay) {
    const ctx = this.ctx;
    text(ctx, 'CINDERVAULT DESCENT', 640, 108, 44, '#ffb347', 'center', true);
    text(ctx, '烬窖深潜 — build your deck, burn your way down, still the Furnace Heart', 640, 142, 17, '#cbb7d9');
    const top = 190, bottom = 640, left = 300, right = 980;
    // position nodes
    for (let r = 0; r < 7; r++) {
      const nodes = game.map[r];
      nodes.forEach((n, i) => {
        n.x = left + (right - left) * (nodes.length === 1 ? 0.5 : i / (nodes.length - 1));
        n.y = bottom - (bottom - top) * (r / 6);
      });
    }
    // edges
    for (let r = 0; r < 6; r++) for (const n of game.map[r]) for (const e of n.edges) {
      const m = game.map[r + 1][e];
      ctx.strokeStyle = n.done ? 'rgba(255,179,71,0.55)' : 'rgba(180,150,200,0.28)';
      ctx.lineWidth = n.done ? 3 : 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    const reachable = game.reachableNodes();
    for (let r = 0; r < 7; r++) for (const n of game.map[r]) {
      const st = NODE_STYLE[n.type];
      const isReach = reachable.includes(n);
      const pulse = isReach ? 1 + Math.sin(game.time * 4) * 0.08 : 1;
      const rad = (n.type === 'boss' ? 30 : 23) * pulse;
      ctx.beginPath(); ctx.arc(n.x, n.y, rad + 7, 0, Math.PI * 2);
      ctx.fillStyle = n.done ? 'rgba(120,90,40,0.5)' : isReach ? `${st.color}33` : 'rgba(30,22,36,0.7)';
      ctx.fill();
      ctx.beginPath(); ctx.arc(n.x, n.y, rad, 0, Math.PI * 2);
      const ng = ctx.createRadialGradient(n.x - 6, n.y - 8, 4, n.x, n.y, rad);
      ng.addColorStop(0, n.done ? '#6b5636' : st.color); ng.addColorStop(1, '#241423');
      ctx.fillStyle = ng; ctx.fill();
      ctx.lineWidth = isReach ? 3 : 2; ctx.strokeStyle = isReach ? '#ffe9b0' : st.color; ctx.stroke();
      text(ctx, st.glyph, n.x, n.y + 1, n.type === 'boss' ? 26 : 20, '#fff2df', 'center', true);
      text(ctx, st.label, n.x, n.y + rad + 16, 12, n.done ? '#8a7a5f' : '#cbb7d9');
      if (isReach && game.state === 'map') this.button(n.x - rad - 6, n.y - rad - 6, (rad + 6) * 2, (rad + 6) * 2 + 20, 'node', { node: n });
    }
    // player marker
    if (game.currentNode) {
      ctx.beginPath(); ctx.arc(game.currentNode.x, game.currentNode.y - 44, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd76a'; ctx.fill(); ctx.strokeStyle = '#7a4a12'; ctx.stroke();
      text(ctx, 'YOU', game.currentNode.x, game.currentNode.y - 62, 11, '#ffd76a', 'center', true);
    }
    text(ctx, 'Click a glowing room to enter it.  ⚔ Battle · ☠ Elite · ? Mystery · ✚ Rest · ✦ Vault · ♥ Boss', 640, 688, 14, '#9a8ab0');
    if (treasureOverlay) {
      ctx.fillStyle = 'rgba(5,3,8,0.72)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#2b1d33'; rr(ctx, 340, 230, 600, 240, 16); ctx.fill();
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; rr(ctx, 340, 230, 600, 240, 16); ctx.stroke();
      text(ctx, '✦ VAULT PLUNDERED ✦', 640, 290, 28, '#ffd76a', 'center', true);
      wrap(ctx, game.message, 640, 350, 520, 19, '#f3e2c8');
      const b = this.button(540, 396, 200, 48, 'treasureDone');
      ctx.fillStyle = '#8a5a1d'; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
      text(ctx, 'Take it and go', 640, 421, 17, '#fff2df', 'center', true);
    }
  }
  drawWickbearer(game, x, y, scale = 1) {
    const ctx = this.ctx;
    const bob = Math.sin(game.time * 2.2) * 3;
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(scale, scale);
    // cloak
    ctx.fillStyle = '#31435f';
    ctx.beginPath(); ctx.moveTo(0, -78); ctx.quadraticCurveTo(34, -30, 28, 42); ctx.lineTo(-28, 42); ctx.quadraticCurveTo(-34, -30, 0, -78); ctx.fill();
    ctx.fillStyle = '#3f5878'; ctx.fillRect(-28, 30, 56, 12);
    // head + hood
    ctx.beginPath(); ctx.arc(0, -66, 17, 0, Math.PI * 2); ctx.fillStyle = '#e8b48c'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -72, 19, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.fillStyle = '#26374e'; ctx.fill();
    // lantern with the living wick-flame
    const flick = 1 + Math.sin(game.time * 11) * 0.15;
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(46, -6); ctx.stroke();
    ctx.fillStyle = '#57452a'; ctx.fillRect(38, -22, 17, 26);
    const fg = ctx.createRadialGradient(46, -9, 1, 46, -9, 16 * flick);
    fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.4, '#ffb347'); fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(46, -9, 16 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // block shield badge
    if (game.combat && game.combat.block > 0) {
      ctx.fillStyle = '#2c4a72'; rr(ctx, x - 30, y + 58, 60, 26, 8); ctx.fill();
      text(ctx, `🛡 ${game.combat.block}`, x, y + 72, 15, '#cfe6ff', 'center', true);
    }
    if (game.combat && (game.combat.strength || game.combat.thorns)) {
      const bits = [];
      if (game.combat.strength) bits.push(`STR ${game.combat.strength > 0 ? '+' : ''}${game.combat.strength}`);
      if (game.combat.thorns) bits.push(`THORNS ${game.combat.thorns}`);
      text(ctx, bits.join('  '), x, y + 100, 13, '#ffd76a');
    }
  }
  drawEnemy(game, e, x, y) {
    const ctx = this.ctx;
    e.x = x; e.y = y;
    const flash = e.flash > 0.5;
    const col = flash ? '#ffffff' : e.def.color;
    const t = game.time;
    ctx.save(); ctx.translate(x, y);
    const kind = e.def.kind;
    if (kind === 'imp') {
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 10, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(-30, -34); ctx.lineTo(-6, -24); ctx.fill();
      ctx.beginPath(); ctx.moveTo(18, -14); ctx.lineTo(30, -34); ctx.lineTo(6, -24); ctx.fill();
      ctx.fillStyle = '#1c0f14'; ctx.beginPath(); ctx.arc(-9, 2, 4, 0, Math.PI * 2); ctx.arc(9, 2, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(-9, 2, 2, 0, Math.PI * 2); ctx.arc(9, 2, 2, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'hound') {
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 16, 40, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(38, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(28, -12); ctx.lineTo(34, -28); ctx.lineTo(42, -12); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-38, 6); ctx.quadraticCurveTo(-58, -8 + Math.sin(t * 6) * 5, -50, -22); ctx.lineTo(-42, -16); ctx.quadraticCurveTo(-48, -4, -34, 12); ctx.fill();
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(42, -2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(44 + i * 5, 8); ctx.lineTo(46 + i * 5, 14); ctx.lineTo(48 + i * 5, 8); ctx.fill(); }
    } else if (kind === 'wraith') {
      const sway = Math.sin(t * 1.8) * 6;
      ctx.fillStyle = col; ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.moveTo(sway - 26, 44); ctx.quadraticCurveTo(sway - 30, -30, sway, -44);
      ctx.quadraticCurveTo(sway + 30, -30, sway + 26, 44); ctx.quadraticCurveTo(sway + 12, 32, sway, 44); ctx.quadraticCurveTo(sway - 12, 32, sway - 26, 44); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#0e0a18';
      ctx.beginPath(); ctx.arc(sway - 8, -18, 4, 0, Math.PI * 2); ctx.arc(sway + 8, -18, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b7a6ff'; ctx.beginPath(); ctx.arc(sway - 8, -18, 2, 0, Math.PI * 2); ctx.arc(sway + 8, -18, 2, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'golem') {
      ctx.fillStyle = col;
      rr(ctx, -34, -30, 68, 66, 10); ctx.fill();
      rr(ctx, -22, -58, 44, 30, 8); ctx.fill();
      ctx.fillStyle = '#574a38'; rr(ctx, -52, -18, 18, 44, 7); ctx.fill(); rr(ctx, 34, -18, 18, 44, 7); ctx.fill();
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(-9, -44, 4, 0, Math.PI * 2); ctx.arc(9, -44, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,40,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-4, 12); ctx.lineTo(-12, 26); ctx.stroke();
    } else if (kind === 'mother') {
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 6, 34, 40, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = -0.9 + i * 0.45;
        ctx.strokeStyle = col; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(Math.sin(a) * 20, -28); ctx.quadraticCurveTo(Math.sin(a) * 44, -48, Math.sin(a) * 52, -30 + Math.cos(t * 2 + i) * 5); ctx.stroke();
      }
      ctx.fillStyle = '#ffe9f2'; ctx.beginPath(); ctx.arc(-10, -2, 5, 0, Math.PI * 2); ctx.arc(10, -2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a0f1c'; ctx.beginPath(); ctx.arc(-10, -2, 2.5, 0, Math.PI * 2); ctx.arc(10, -2, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'heart') {
      const beat = 1 + Math.sin(t * 3.2) * 0.07 + Math.max(0, Math.sin(t * 3.2)) * 0.05;
      ctx.scale(beat, beat);
      const hg = ctx.createRadialGradient(0, 0, 6, 0, 0, 62);
      hg.addColorStop(0, flash ? '#fff' : '#ff8a5c'); hg.addColorStop(0.6, col); hg.addColorStop(1, '#7a1408');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(0, 46);
      ctx.bezierCurveTo(-64, 6, -46, -48, 0, -26);
      ctx.bezierCurveTo(46, -48, 64, 6, 0, 46);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,90,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(-8, 4); ctx.lineTo(4, -12); ctx.lineTo(18, 2); ctx.lineTo(32, -4); ctx.stroke();
    }
    ctx.restore();
    // name + hp bar
    text(ctx, `${e.def.name} ${e.def.cn}`, x, y - 96, 16, '#f0e2f0', 'center', true);
    ctx.fillStyle = '#3d1420'; rr(ctx, x - 62, y - 82, 124, 13, 5); ctx.fill();
    ctx.fillStyle = '#e0483e'; if (e.hp > 0) { rr(ctx, x - 62, y - 82, 124 * Math.max(0, e.hp / e.maxHp), 13, 5); ctx.fill(); }
    text(ctx, `${Math.max(0, e.hp)} / ${e.maxHp}`, x, y - 75, 11, '#ffe9d9', 'center', true);
    // status chips
    const chips = [];
    if (e.block > 0) chips.push(`🛡 ${e.block}`);
    if (e.burn > 0) chips.push(`🔥 Burn ${e.burn}`);
    if (e.weak > 0) chips.push(`Weak ${e.weak}`);
    if (e.strength > 0) chips.push(`STR +${e.strength}`);
    if (chips.length) text(ctx, chips.join('   '), x, y + 92, 14, '#ffb37a');
    // intent banner
    if (e.hp > 0 && e.move) {
      const m = e.move;
      let label, icon;
      if (m.kind === 'attack') { const v = (m.value + e.strength) * (e.weak > 0 ? 0.75 : 1); label = `${Math.floor(v)}${m.hits ? `×${m.hits}` : ''}`; icon = '⚔'; }
      else if (m.kind === 'block') { label = `${m.value}`; icon = '🛡'; }
      else if (m.kind === 'buff') { label = `+${m.value} STR`; icon = '⬆'; }
      else if (m.kind === 'debuff') { label = 'Dull'; icon = '☁'; }
      else { label = 'Singe'; icon = '🔥'; }
      ctx.fillStyle = 'rgba(10,6,14,0.85)'; rr(ctx, x - 56, y - 138, 112, 30, 9); ctx.fill();
      ctx.strokeStyle = m.kind === 'attack' ? '#ff7a5c' : '#9fc3e8'; ctx.lineWidth = 1.5; rr(ctx, x - 56, y - 138, 112, 30, 9); ctx.stroke();
      text(ctx, `Intent: ${icon} ${label}`, x, y - 122, 14, '#ffe9d9', 'center', true);
      text(ctx, m.label, x, y + 116, 12, '#9a8ab0');
    }
    if (game.state === 'combat' && e.hp > 0) this.button(x - 64, y - 140, 128, 250, 'target', { enemy: e });
  }
  drawCard(game, inst, x, y, w, h, opts = {}) {
    const ctx = this.ctx;
    const s = cardStats(inst);
    const base = CARDS[inst.id];
    const colors = { attack: '#a03428', skill: '#2c4a72', power: '#6b4a12' };
    const affordable = !game.combat || s.cost <= game.combat.energy;
    ctx.save();
    if (opts.lift) ctx.translate(0, -14);
    ctx.globalAlpha = affordable ? 1 : 0.55;
    ctx.fillStyle = '#1d1424'; rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.fillStyle = colors[base.type]; rr(ctx, x, y, w, 40, 12); ctx.fill();
    ctx.fillRect(x, y + 26, w, 14);
    ctx.lineWidth = opts.selected ? 4 : 2; ctx.strokeStyle = opts.selected ? '#ffd76a' : '#8a6d4f';
    rr(ctx, x, y, w, h, 12); ctx.stroke();
    // cost orb
    ctx.beginPath(); ctx.arc(x + 20, y + 20, 14, 0, Math.PI * 2);
    ctx.fillStyle = affordable ? '#ffb347' : '#6b5a44'; ctx.fill();
    ctx.strokeStyle = '#5c3410'; ctx.stroke();
    text(ctx, `${s.cost}`, x + 20, y + 21, 16, '#2a1608', 'center', true);
    text(ctx, displayName(inst), x + w / 2 + 8, y + 21, w > 150 ? 15 : 13, '#fff2df', 'center', true);
    // art window: a little procedural emblem per type
    ctx.fillStyle = 'rgba(255,180,90,0.10)'; rr(ctx, x + 12, y + 50, w - 24, h * 0.30, 8); ctx.fill();
    const cx = x + w / 2, cy = y + 50 + h * 0.15;
    ctx.fillStyle = base.type === 'attack' ? '#ff9a5c' : base.type === 'skill' ? '#9fc3e8' : '#ffd76a';
    ctx.font = `${Math.floor(h * 0.20)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(base.type === 'attack' ? '⚔' : base.type === 'skill' ? '🛡' : '✦', cx, cy);
    text(ctx, base.type.toUpperCase() + (base.rarity !== 'starter' ? ` · ${base.rarity}` : ''), cx, y + 56 + h * 0.30, 10, '#a894c0');
    wrap(ctx, displayText(inst), cx, y + 74 + h * 0.30, w - 22, w > 150 ? 14 : 12, '#efe4d2');
    if (s.exhaust) text(ctx, 'exhaust', cx, y + h - 12, 10, '#8a7a9f');
    ctx.restore();
  }
  drawCombat(game) {
    const ctx = this.ctx;
    const c = game.combat;
    text(ctx, c.kind === 'boss' ? '— THE FURNACE HEART —' : c.kind === 'elite' ? '— ELITE GUARDIAN —' : `— ROW ${game.floor + 1} —`, 640, 96, 20, '#ffb37a', 'center', true);
    this.drawWickbearer(game, 300, 300, 1.25);
    text(ctx, 'The Wickbearer 提芯人', 300, 428, 15, '#d9e6f5', 'center', true);
    const alive = game.aliveEnemies();
    alive.forEach((e, i) => {
      const x = alive.length === 1 ? 830 : 730 + i * 230;
      this.drawEnemy(game, e, x, 290);
    });
    if (game.state === 'reward') { this.drawReward(game); return; }
    // energy orb + piles
    ctx.beginPath(); ctx.arc(84, 596, 40, 0, Math.PI * 2);
    const eg = ctx.createRadialGradient(74, 584, 4, 84, 596, 42);
    eg.addColorStop(0, '#ffe9a0'); eg.addColorStop(0.5, '#ff9a3c'); eg.addColorStop(1, '#8a3c10');
    ctx.fillStyle = eg; ctx.fill(); ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `${c.energy}/${c.maxEnergy}`, 84, 592, 22, '#2a1608', 'center', true);
    text(ctx, 'ENERGY', 84, 616, 10, '#2a1608', 'center', true);
    text(ctx, `Draw pile: ${c.drawPile.length}`, 84, 664, 13, '#cbb7d9');
    text(ctx, `Discard: ${c.discard.length}`, 1196, 664, 13, '#cbb7d9');
    text(ctx, `Turn ${c.turn}`, 640, 470, 15, '#9a8ab0');
    if (game.selectedCard >= 0) text(ctx, 'Now click an enemy to strike — or click the card again to put it back.', 640, 494, 14, '#ffd76a');
    // hand
    const n = c.hand.length;
    const cw = 148, ch = 208, gap = 10;
    const total = n * cw + (n - 1) * gap;
    const x0 = 640 - total / 2;
    c.hand.forEach((inst, i) => {
      const x = x0 + i * (cw + gap), y = 500;
      this.drawCard(game, inst, x, y, cw, ch, { selected: game.selectedCard === i, lift: game.selectedCard === i });
      this.button(x, y, cw, ch, 'card', { index: i });
      text(ctx, `${i + 1}`, x + cw / 2, y + ch + 14, 11, '#6f5f86');
    });
    // end turn
    const b = this.button(1090, 520, 150, 54, 'endTurn');
    ctx.fillStyle = '#8a5a1d'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    text(ctx, 'END TURN ⏎', 1165, 548, 16, '#fff2df', 'center', true);
    // deck viewer hint
    const db = this.button(16, 520, 130, 40, 'showDeck');
    ctx.fillStyle = 'rgba(20,14,28,0.9)'; rr(ctx, db.x, db.y, db.w, db.h, 9); ctx.fill();
    ctx.strokeStyle = '#5c4a72'; rr(ctx, db.x, db.y, db.w, db.h, 9); ctx.stroke();
    text(ctx, `View deck (${game.deck.length})`, 81, 541, 13, '#d9c9e8', 'center');
    if (game.showDeck) this.drawDeckOverlay(game);
  }
  drawDeckOverlay(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5,3,8,0.88)'; ctx.fillRect(0, 0, W, H);
    text(ctx, `YOUR DECK — ${game.deck.length} cards (click anywhere to close)`, 640, 70, 22, '#ffb347', 'center', true);
    const cw = 148, ch = 208;
    game.deck.forEach((inst, i) => {
      const col = i % 7, row = Math.floor(i / 7);
      this.drawCard(game, inst, 84 + col * (cw + 12), 100 + row * (ch + 14), cw, ch, {});
    });
    this.button(0, 0, W, H, 'hideDeck');
  }
  drawReward(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5,3,8,0.78)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'VICTORY — CHOOSE A CARD', 640, 150, 30, '#ffd76a', 'center', true);
    text(ctx, game.message, 640, 186, 16, '#f3d9b8');
    const cw = 210, ch = 290;
    game.rewardChoices.forEach((inst, i) => {
      const x = 640 - (3 * cw + 2 * 26) / 2 + i * (cw + 26), y = 230;
      this.drawCard(game, inst, x, y, cw, ch, {});
      this.button(x, y, cw, ch, 'reward', { index: i });
    });
    const b = this.button(540, 556, 200, 46, 'reward', { index: -1 });
    ctx.fillStyle = '#3a2c48'; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = '#8a7ab0'; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, 'Skip (take nothing)', 640, 580, 15, '#d9c9e8', 'center', true);
  }
  drawEvent(game) {
    const ctx = this.ctx;
    const ev = game.event;
    text(ctx, '✦ A MYSTERY OF THE VAULT ✦', 640, 130, 20, '#c9a0ff');
    ctx.fillStyle = '#241830'; rr(ctx, 290, 170, 700, 380, 18); ctx.fill();
    ctx.strokeStyle = '#6b4a9f'; ctx.lineWidth = 2; rr(ctx, 290, 170, 700, 380, 18); ctx.stroke();
    text(ctx, ev.title, 640, 226, 30, '#e8d9ff', 'center', true);
    text(ctx, ev.cn, 640, 258, 15, '#9a8ab0');
    wrap(ctx, ev.body, 640, 306, 600, 18, '#efe4d2');
    ev.options.forEach((opt, i) => {
      const y = 380 + i * 74;
      const b = this.button(370, y, 540, 56, 'event', { index: i });
      ctx.fillStyle = '#3a2a1e'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      ctx.strokeStyle = '#c9a86a'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
      text(ctx, opt.label, 640, y + 29, 17, '#ffe9c9', 'center', true);
    });
  }
  drawRest(game) {
    const ctx = this.ctx;
    text(ctx, '✚ THE QUIET HOLLOW ✚', 640, 130, 20, '#8be08b');
    ctx.fillStyle = '#16241a'; rr(ctx, 290, 170, 700, 360, 18); ctx.fill();
    ctx.strokeStyle = '#4a7a52'; ctx.lineWidth = 2; rr(ctx, 290, 170, 700, 360, 18); ctx.stroke();
    text(ctx, 'Rest Hollow 休憩窟', 640, 226, 30, '#d9f2d9', 'center', true);
    wrap(ctx, 'Cold stone, clean air, and a moment to breathe. Choose one blessing — then descend.', 640, 286, 580, 18, '#e2efe2');
    const healAmt = Math.floor(game.maxHp * 0.3) + (game.relics.includes('thick_gloves') ? 10 : 0);
    const opts = [
      { label: `Rest — heal ${healAmt} HP`, key: 'heal' },
      { label: 'Hone — upgrade a random card', key: 'upgrade' },
    ];
    opts.forEach((opt, i) => {
      const y = 350 + i * 74;
      const b = this.button(370, y, 540, 56, 'rest', { kind: opt.key });
      ctx.fillStyle = '#22371f'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      ctx.strokeStyle = '#8be08b'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
      text(ctx, opt.label, 640, y + 29, 17, '#eaffea', 'center', true);
    });
  }
  drawEnd(game, won) {
    const ctx = this.ctx;
    ctx.fillStyle = won ? 'rgba(20,10,4,0.88)' : 'rgba(8,4,10,0.9)'; ctx.fillRect(0, 0, W, H);
    if (won) {
      for (let i = 0; i < 26; i++) {
        const x = (i * 211 + game.time * 20) % W, y = (i * 137) % 300 + 60;
        ctx.fillStyle = `hsl(${30 + (i % 5) * 12},90%,${55 + (i % 3) * 8}%)`;
        ctx.beginPath(); ctx.arc(x, y + Math.sin(game.time * 2 + i) * 8, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    text(ctx, won ? 'THE FURNACE HEART IS STILLED' : 'THE ASH CLAIMS ANOTHER', 640, 240, 42, won ? '#ffd76a' : '#ff8a7a', 'center', true);
    text(ctx, won ? '熔心已熄 — the vault breathes again, and your deck sings with embers.' : '灰烬又收一人 — your light gutters out in the deep.', 640, 292, 18, '#e8d9c8');
    const mins = Math.max(1, Math.round((Date.now() - game.startedAt) / 60000));
    wrap(ctx, `Run summary: ${game.kills} foes slain · deck of ${game.deck.length} cards · ${game.relics.length} relics · ${game.embers} embers · seed ${game.seed} · about ${mins} min`, 640, 350, 760, 18, '#cbb7d9');
    const b = this.button(490, 420, 300, 56, 'restart');
    ctx.fillStyle = won ? '#8a5a1d' : '#4a2c3a'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    text(ctx, 'Descend again (R)', 640, 449, 18, '#fff2df', 'center', true);
  }
}
