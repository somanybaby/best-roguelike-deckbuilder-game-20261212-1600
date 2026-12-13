// Boot, input and screenshot scenes for Cindervault Descent.
// Mouse: click glowing map rooms, click a card then an enemy (single-enemy
// fights and skills play at once), click END TURN. Keyboard: 1-7 play a
// card, Space/Enter end the turn, D view the deck, M mute, R restart.

import { Game } from './game.js';
import { Renderer, W, H } from './render.js';
import { Sound } from './audio.js';
import { CARDS } from './cards.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'cindervault-1';
const sound = new Sound();
let game = new Game(seed, sound);
const renderer = new Renderer(ctx);
window.__cindervault = game;

function newRun(newSeed) {
  game = new Game(newSeed ?? seed, sound);
  window.__cindervault = game;
}

// Deterministic scenes for the maker's screenshots (?shot=...&seed=...).
function setupShot(name) {
  if (name === 'start') {
    // Stage a mid-descent map: one room cleared, the delver under way.
    const first = game.map[0][0];
    first.done = true;
    game.currentNode = first;
    game.floor = 0;
    game.hp = 64; game.embers = 97; game.kills = 2;
    game.relics = ['iron_lantern'];
    game.deck.push({ uid: 'm1', id: 'bulwark', up: false }, { uid: 'm2', id: 'twin_fang', up: false });
    game.time = 2.4;
    game.message = 'Row 1 cleared. Choose the next room — the Heart beats below.';
  } else if (name === 'play') {
    const first = game.map[0][0];
    game.currentNode = first; game.floor = 2;
    game.startCombat('battle');
    // Stage a readable mid-fight: two foes, one burning, a played-down hand.
    const c = game.combat;
    c.enemies = c.enemies.slice(0, 1);
    const e1 = c.enemies[0];
    e1.id = 'kiln_golem'; e1.def = { name: 'Kiln Golem', cn: '窑魔像', color: '#9a8a70', kind: 'golem', moves: e1.def.moves };
    e1.maxHp = 58; e1.hp = 34; e1.burn = 3; e1.block = 0;
    e1.move = { kind: 'attack', value: 12, label: 'Slam' };
    const e2 = { ...e1, id: 'soot_imp', hp: 21, maxHp: 27, burn: 0, block: 4, flash: 0, strength: 0, weak: 1, slot: 1, moveIdx: 0,
      def: { name: 'Soot Imp', cn: '煤烟小鬼', color: '#e07840', kind: 'imp', moves: e1.def.moves }, move: { kind: 'attack', value: 4, hits: 2, label: 'Flurry' } };
    c.enemies = [e1, e2];
    c.hand = [
      { uid: 'sh1', id: 'ember_slash', up: false },
      { uid: 'sh2', id: 'bulwark', up: false },
      { uid: 'sh3', id: 'immolate', up: false },
      { uid: 'sh4', id: 'scout_lantern', up: false },
      { uid: 'sh5', id: 'guard', up: true },
    ];
    c.drawPile = c.drawPile.slice(0, 6);
    c.discard = [{ uid: 'sh6', id: 'ignite', up: false }, { uid: 'sh7', id: 'ember_slash', up: false }];
    c.energy = 2; c.block = 5; c.turn = 3;
    game.hp = 54; game.embers = 86; game.kills = 4;
    game.relics = ['warm_coal', 'sharp_wick'];
    game.deck.push({ uid: 'sh8', id: 'twin_fang', up: false }, { uid: 'sh9', id: 'stoke', up: false });
    game.selectedCard = 2;
    game.message = 'Turn 3 — the Golem winds up a Slam. Burn ticks at turn\u2019s end.';
    game.time = 2.4;
  } else if (name === 'reward') {
    const first = game.map[0][0];
    game.currentNode = first;
    game.startCombat('battle');
    game.makeReward();
    game.rewardChoices = [
      { uid: 'rw1', id: 'fan_flames', up: false },
      { uid: 'rw2', id: 'fortify', up: false },
      { uid: 'rw3', id: 'stoke', up: false },
    ];
    game.hp = 61; game.embers = 112; game.kills = 5;
    game.message = 'Victory! +19 embers. Choose a card for your deck.';
    game.state = 'reward';
    game.time = 2.4;
  } else if (name === 'end') {
    game.hp = 23; game.kills = 14; game.embers = 231;
    game.relics = ['warm_coal', 'ember_jar', 'phoenix_pin'];
    game.deck.push({ uid: 'e1', id: 'coup', up: true }, { uid: 'e2', id: 'immolate', up: false }, { uid: 'e3', id: 'flare_burst', up: false });
    game.state = 'victory';
    game.time = 2.4;
  }
}
if (params.get('shot')) setupShot(params.get('shot'));

function toStage(ev) {
  const rect = canvas.getBoundingClientRect();
  return { x: (ev.clientX - rect.left) * (W / rect.width), y: (ev.clientY - rect.top) * (H / rect.height) };
}
function act(btn) {
  sound.ensure();
  if (!btn) return;
  if (game.showDeck && btn.action !== 'hideDeck') return;
  switch (btn.action) {
    case 'node': game.enterNode(btn.node); break;
    case 'card': {
      const c = game.combat; if (!c) break;
      const inst = c.hand[btn.index];
      if (!inst || !game.canPlay(inst)) break;
      if (game.selectedCard === btn.index) { game.selectedCard = -1; break; }
      const base = CARDS[inst.id];
      const targeted = base.type === 'attack' && !cardHitsAll(inst);
      if (!targeted || game.aliveEnemies().length === 1) game.playCard(btn.index, 0);
      else game.selectedCard = btn.index;
      break;
    }
    case 'target': {
      if (game.selectedCard >= 0) {
        const idx = game.aliveEnemies().indexOf(btn.enemy);
        game.playCard(game.selectedCard, Math.max(0, idx));
      }
      break;
    }
    case 'endTurn': game.endTurn(); break;
    case 'reward': game.takeReward(btn.index); break;
    case 'event': game.eventChoice(btn.index); break;
    case 'rest': game.restChoice(btn.kind); break;
    case 'treasureDone': game.treasureDone(); break;
    case 'shopCard': game.shopBuyCard(btn.index); break;
    case 'shopRelic': game.shopBuyRelic(); break;
    case 'shopRemoval': game.shopRemoval(); break;
    case 'shopDone': game.shopDone(); break;
    case 'upgradeCard': game.upgradeCard(btn.uid); break;
    case 'showDeck': game.showDeck = true; break;
    case 'hideDeck': game.showDeck = false; break;
    case 'restart': newRun(`${seed}-${Date.now() % 997}`); break;
  }
}
function cardHitsAll(inst) {
  const s = CARDS[inst.id];
  return !!(s.all || s.burnAll || s.weakAll);
}
canvas.addEventListener('click', (ev) => {
  const p = toStage(ev);
  const btn = [...renderer.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  act(btn);
});
window.addEventListener('keydown', (ev) => {
  sound.ensure();
  if (ev.key === 'm' || ev.key === 'M') { sound.muted = !sound.muted; return; }
  if ((game.state === 'victory' || game.state === 'defeat') && (ev.key === 'r' || ev.key === 'R' || ev.key === 'Enter')) { newRun(`${seed}-${Date.now() % 997}`); return; }
  if (game.state !== 'combat') return;
  if (ev.key === 'd' || ev.key === 'D') { game.showDeck = !game.showDeck; return; }
  if (game.showDeck) { game.showDeck = false; return; }
  if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); if (game.selectedCard < 0) game.endTurn(); return; }
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= 7) {
    const idx = n - 1;
    const c = game.combat;
    if (c && c.hand[idx]) act({ action: 'card', index: idx });
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!params.get('shot')) game.update(dt); else game.update(0.0001);
  renderer.draw(game);
  status.textContent = game.statusLine() + (game.selectedCard >= 0 ? ` selected ${game.selectedCard}` : '') + (sound.muted ? ' muted' : '');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
