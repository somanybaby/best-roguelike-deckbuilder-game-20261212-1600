// Core run/combat logic for Cindervault Descent.
// A run: a seeded map of 7 rows of rooms (battles, an elite, events, a rest
// hollow, a treasure vault) ending at the Furnace Heart. Combat: draw 5,
// 3 Energy a turn, enemies telegraph an intent, Burn ticks at turn start,
// and every won fight offers 1 of 3 new cards so the deck grows as you dive.

import { Rng } from './random.js';
import { CARDS, ENEMIES, RELICS, REWARD_POOL, RELIC_POOL, starterDeck, cardStats } from './cards.js';

let uidCounter = 100;
const nextUid = () => `c${uidCounter++}`;

const ROW_TYPES = ['battle', 'battle', 'mixed', 'rest', 'mixed', 'elite', 'boss'];

export class Game {
  constructor(seed, sound) {
    this.sound = sound;
    this.rng = new Rng(seed);
    this.seed = seed;
    this.state = 'map'; // map | combat | reward | event | rest | treasure | victory | defeat
    this.maxHp = 76;
    this.hp = 76;
    this.embers = 40; // currency for events / card removal
    this.deck = starterDeck();
    this.relics = [];
    this.floor = 0; // current row index on the map
    this.map = this.buildMap();
    this.currentNode = null;
    this.combat = null;
    this.rewardChoices = [];
    this.event = null;
    this.message = 'Choose a room to begin the descent.';
    this.turnCount = 0;
    this.kills = 0;
    this.phoenixUsed = false;
    this.selectedCard = -1; // hand index chosen by keyboard/click before targeting
    this.floaters = [];
    this.particles = [];
    this.shake = 0;
    this.time = 0;
    this.startedAt = Date.now();
  }

  // ---------- map ----------
  buildMap() {
    this.specialCol = { 3: -1, 4: -1, 5: -1 };
    const rows = [];
    for (let r = 0; r < 7; r++) {
      const count = r === 6 ? 1 : this.rng.int(2, 3);
      if (this.specialCol[r] !== undefined && this.specialCol[r] < 0) this.specialCol[r] = this.rng.int(0, count - 1);
      const nodes = [];
      for (let i = 0; i < count; i++) {
        let type;
        if (r === 6) type = 'boss';
        else if (r === 0) type = 'battle';
        else if (r === 3) type = i === this.specialCol[r] ? 'rest' : this.rng.pick(['battle', 'event']);
        else if (r === 4) type = i === this.specialCol[r] ? 'shop' : this.rng.pick(['battle', 'battle', 'event']);
        else if (r === 5) type = i === this.specialCol[r] ? 'elite' : this.rng.pick(['battle', 'treasure', 'event']);
        else type = this.rng.pick(['battle', 'battle', 'battle', 'event', 'treasure', 'elite']);
        nodes.push({ row: r, idx: i, type, x: 0, y: 0, done: false, edges: [] });
      }
      rows.push(nodes);
    }
    // Edges: each node links to the nearest one or two nodes in the next row.
    for (let r = 0; r < 6; r++) {
      for (const n of rows[r]) {
        const next = rows[r + 1];
        const sorted = next.slice().sort((a, b) =>
          Math.abs(a.idx / Math.max(1, next.length - 1) - n.idx / Math.max(1, rows[r].length - 1)) -
          Math.abs(b.idx / Math.max(1, next.length - 1) - n.idx / Math.max(1, rows[r].length - 1)));
        n.edges.push(sorted[0].idx);
        if (sorted[1] && this.rng.chance(0.45)) n.edges.push(sorted[1].idx);
      }
      // Guarantee every next-row node is reachable.
      for (const m of rows[r + 1]) {
        if (!rows[r].some((n) => n.edges.includes(m.idx))) {
          const nearest = rows[r].slice().sort((a, b) => Math.abs(a.idx - m.idx) - Math.abs(b.idx - m.idx))[0];
          nearest.edges.push(m.idx);
        }
      }
    }
    return rows;
  }
  reachableNodes() {
    if (!this.currentNode) return this.map[0];
    if (this.currentNode.row >= 6) return [];
    return this.map[this.currentNode.row + 1].filter((n) => this.currentNode.edges.includes(n.idx));
  }
  enterNode(node) {
    this.currentNode = node;
    this.floor = node.row;
    this.sound.ensure(); this.sound.click();
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') this.startCombat(node.type);
    else if (node.type === 'shop') { this.state = 'shop'; this.shop = this.makeShop(); this.message = 'The Ash Forge glows. Spend embers, or move on.'; }
    else if (node.type === 'event') { this.state = 'event'; this.event = this.makeEvent(); }
    else if (node.type === 'rest') { this.state = 'rest'; this.message = 'A quiet hollow. Rest, or hone a card.'; }
    else if (node.type === 'treasure') {
      this.state = 'treasure';
      const relic = this.giveRelic();
      const gold = this.rng.int(25, 45);
      this.embers += gold;
      this.message = relic ? `Found ${RELICS[relic].name} and ${gold} embers!` : `Found ${gold} embers in the ash.`;
      this.sound.coin();
    }
  }
  completeNode() {
    if (this.currentNode) this.currentNode.done = true;
    if (this.currentNode && this.currentNode.type === 'boss') { this.state = 'victory'; this.sound.victory(); return; }
    this.state = 'map';
    this.message = 'Choose the next room.';
  }
  giveRelic() {
    const owned = new Set(this.relics);
    const pool = RELIC_POOL.filter((id) => !owned.has(id));
    if (!pool.length) return null;
    const id = this.rng.pick(pool);
    this.relics.push(id);
    return id;
  }
  hasRelic(id) { return this.relics.includes(id); }

  // ---------- events ----------
  makeEvent() {
    const events = [
      {
        title: 'The Ashen Shrine', cn: '灰烬神龛',
        body: 'A shrine of fused glass. Something warm pulses inside the offering bowl.',
        options: [
          { label: 'Pray (heal 12 HP)', apply: (g) => { g.hp = Math.min(g.maxHp, g.hp + 12); return 'Warmth mends your burns. +12 HP.'; } },
          { label: 'Take the offering (gain a relic, lose 6 HP)', apply: (g) => { g.hp -= 6; const r = g.giveRelic(); if (r) return `You seize the ${RELICS[r].name}, scalding your hands.`; g.embers += 30; return 'Only embers remain. +30 embers.'; } },
        ],
      },
      {
        title: 'Wandering Wickwright', cn: '流浪芯匠',
        body: 'A hooded smith offers to hone one of your cards over her travelling forge.',
        options: [
          { label: 'Hone a random card (free)', apply: (g) => { const c = g.rng.pick(g.deck.filter((d) => !d.up)); if (c) { c.up = true; return `${CARDS[c.id].name} is honed to +.`; } return 'Every card is already honed.'; } },
          { label: 'Sell her ash (gain 35 embers)', apply: (g) => { g.embers += 35; return 'She pays well for clean ash. +35 embers.'; } },
        ],
      },
      {
        title: 'The Drowned Bell', cn: '沉钟',
        body: 'A bronze bell half-sunk in slag. Its rope still hangs, waiting.',
        options: [
          { label: 'Ring it (fight an elite for a relic)', apply: (g) => { g.pendingElite = true; return 'The vault answers. Something big is coming…'; } },
          { label: 'Walk away quietly', apply: () => 'You leave the bell to its silence.' },
        ],
      },
      {
        title: 'Cinder Spring', cn: '烬泉',
        body: 'Black water bubbles up through the ash, smelling of iron and rain.',
        options: [
          { label: 'Drink deep (max HP +6)', apply: (g) => { g.maxHp += 6; g.hp += 6; return 'Iron strength settles in your chest. Max HP +6.'; } },
          { label: 'Wash a card away (remove a card, 25 embers)', apply: (g) => {
            if (g.embers < 25) return 'Not enough embers to pay the spring.';
            g.embers -= 25;
            const i = g.deck.findIndex((d) => d.id === 'guard' || d.id === 'ember_slash');
            if (i >= 0) { const [gone] = g.deck.splice(i, 1); return `The spring takes ${CARDS[gone.id].name} and keeps it.`; }
            return 'The spring finds nothing to take.';
          } },
        ],
      },
    ];
    return this.rng.pick(events);
  }

  // ---------- combat ----------
  startCombat(kind) {
    // The boss is tuned by hand (112 HP): the row scaler must not inflate it.
    const scale = kind === 'boss' ? 1 : 1 + this.floor * 0.09;
    let ids;
    if (kind === 'boss') ids = ['furnace_heart'];
    else if (kind === 'elite') ids = [this.rng.pick(['kiln_golem', 'ash_mother'])];
    else {
      const table = this.floor <= 1 ? ['soot_imp', 'cinder_hound'] : ['soot_imp', 'cinder_hound', 'gloomshroud', 'kiln_golem'];
      ids = [this.rng.pick(table)];
      if (this.floor >= 2 && this.rng.chance(0.4)) ids.push(this.rng.pick(table.filter((t) => t !== ids[0])));
    }
    const enemies = ids.map((id, i) => {
      const def = ENEMIES[id];
      const hp = Math.round(this.rng.int(def.hp[0], def.hp[1]) * (kind === 'elite' ? scale * 1.3 : scale));
      return {
        id, def, hp, maxHp: hp, block: 0, burn: 0, weak: 0, strength: 0,
        move: null, moveIdx: this.rng.int(0, def.moves.length - 1), x: 0, y: 0, slot: i, flash: 0,
      };
    });
    this.combat = {
      kind, enemies,
      drawPile: this.rng.shuffle(this.deck.map((c) => ({ ...c }))),
      hand: [], discard: [], exhaustPile: [],
      energy: 3, maxEnergy: 3, block: 0, strength: 0, thorns: 0,
      playerBurn: 0, playerWeak: 0,
      turn: 1, over: false,
    };
    if (this.hasRelic('warm_coal')) this.combat.energy += 1;
    if (this.hasRelic('iron_lantern')) this.combat.block += 6;
    for (const e of enemies) this.rollIntent(e);
    this.drawCards(5);
    this.state = 'combat';
    this.selectedCard = -1;
    this.message = kind === 'boss' ? 'The Furnace Heart beats below. End it.' : kind === 'elite' ? 'A hulking guardian blocks the way!' : 'Something stirs in the ash…';
  }
  rollIntent(e) {
    e.moveIdx = (e.moveIdx + this.rng.int(0, e.def.moves.length - 1) + (e.move ? 1 : 0)) % e.def.moves.length;
    e.move = e.def.moves[e.moveIdx];
  }
  drawCards(n) {
    const c = this.combat;
    for (let i = 0; i < n; i++) {
      if (!c.drawPile.length) { c.drawPile = this.rng.shuffle(c.discard); c.discard = []; }
      if (!c.drawPile.length) break;
      c.hand.push(c.drawPile.pop());
    }
    this.sound.draw();
  }
  aliveEnemies() { return this.combat.enemies.filter((e) => e.hp > 0); }
  floater(x, y, text, color) { this.floaters.push({ x, y, text, color, life: 1 }); }
  burst(x, y, color, n = 10) {
    for (let i = 0; i < n; i++) this.particles.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.7) * 220, life: 0.5 + Math.random() * 0.4, color, r: 2 + Math.random() * 3 });
  }
  damageEnemy(e, raw, isAttack = true) {
    const c = this.combat;
    let dmg = raw;
    if (isAttack) {
      dmg += c.strength;
      if (this.hasRelic('sharp_wick')) dmg += 1;
      if (c.playerWeak > 0) dmg = Math.floor(dmg * 0.75);
    }
    const blocked = Math.min(e.block, dmg);
    e.block -= blocked;
    const dealt = dmg - blocked;
    e.hp -= dealt;
    e.flash = 1;
    this.shake = Math.min(10, this.shake + 3);
    this.burst(e.x || 800, (e.y || 260) + 40, e.def.color, dealt > 10 ? 16 : 9);
    this.floater(e.x || 800, (e.y || 260) - 10, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '#ffd9a0' : '#9fc3e8');
    this.sound.hit(dmg >= 12);
    if (e.hp <= 0) { this.kills++; this.floater(e.x || 800, (e.y || 260) - 44, 'SLAIN', '#ffb347'); }
  }
  hurtPlayer(raw) {
    const c = this.combat;
    let dmg = raw;
    const blocked = Math.min(c.block, dmg);
    c.block -= blocked;
    const dealt = dmg - blocked;
    if (dealt > 0) {
      this.hp -= dealt;
      this.shake = Math.min(12, this.shake + 4);
      this.sound.hurt();
      this.floater(300, 250, `-${dealt}`, '#ff8a7a');
      if (c.thorns > 0) { /* thorns hits the attacker in enemyAct */ }
    } else if (raw > 0) { this.sound.block(); this.floater(300, 250, 'Blocked', '#9fc3e8'); }
    if (this.hp <= 0) {
      if (this.hasRelic('phoenix_pin') && !this.phoenixUsed) {
        this.phoenixUsed = true;
        this.hp = Math.ceil(this.maxHp * 0.25);
        this.message = 'The Phoenix Pin flares — you refuse to fall!';
        this.floater(300, 200, 'REVIVED', '#ffd76a');
      } else {
        this.hp = 0;
        this.state = 'defeat';
        this.sound.defeat();
      }
    }
    return dealt;
  }
  canPlay(inst) {
    const c = this.combat;
    if (!c || c.over) return false;
    return cardStats(inst).cost <= c.energy;
  }
  playCard(handIdx, targetIdx = 0) {
    const c = this.combat;
    if (!c || c.over) return false;
    const inst = c.hand[handIdx];
    if (!inst || !this.canPlay(inst)) return false;
    const s = cardStats(inst);
    c.energy -= s.cost;
    c.hand.splice(handIdx, 1);
    this.selectedCard = -1;
    this.sound.play();
    const targets = this.aliveEnemies();
    const target = targets[Math.min(targetIdx, targets.length - 1)] || targets[0];
    if (s.block) { c.block += s.block; this.sound.block(); this.floater(300, 250, `+${s.block} Block`, '#9fc3e8'); }
    if (s.bashBlock) this.damageEnemy(target, c.block);
    else if (s.dmg) {
      if (s.all) { for (const e of targets) this.damageEnemy(e, s.dmg); }
      else if (s.hits) { for (let h = 0; h < s.hits; h++) { if (target.hp > 0) this.damageEnemy(target, s.dmg); } }
      else this.damageEnemy(target, s.dmg);
    }
    if (s.fanBurn && target) {
      const b = target.burn;
      if (b > 0) { this.damageEnemy(target, b, false); if (target.hp > 0) this.damageEnemy(target, b, false); target.burn = b * 2; this.sound.burn(); }
    }
    if (s.dmg && s.bonusBurn && target && target.burn >= s.bonusBurn && target.hp > 0) this.damageEnemy(target, s.bonusDmg);
    if (s.burn && target) { target.burn += s.burn; this.sound.burn(); this.floater(target.x || 800, (target.y || 260) - 40, `Burn ${target.burn}`, '#ff9a3c'); }
    if (s.burnAll) for (const e of targets) { e.burn += s.burnAll; }
    if (s.weakAll) for (const e of targets) { e.weak += s.weakAll; }
    if (s.strength) { c.strength += s.strength; this.floater(300, 200, `Strength +${s.strength}`, '#ffd76a'); }
    if (s.thorns) { c.thorns += s.thorns; this.floater(300, 200, `Thorns +${s.thorns}`, '#ffd76a'); }
    if (s.energy) c.energy += s.energy;
    if (s.heal) { this.hp = Math.min(this.maxHp, this.hp + s.heal); this.floater(300, 220, `+${s.heal} HP`, '#8be08b'); }
    if (s.draw) this.drawCards(s.draw);
    if (s.exhaust || s.type === 'power') c.exhaustPile.push(inst); else c.discard.push(inst);
    this.checkCombatEnd();
    return true;
  }
  checkCombatEnd() {
    const c = this.combat;
    if (!c || c.over) return;
    if (this.aliveEnemies().length === 0) {
      c.over = true;
      const gold = c.kind === 'boss' ? 0 : c.kind === 'elite' ? this.rng.int(30, 50) : this.rng.int(12, 26);
      this.embers += gold;
      if (this.hasRelic('ember_jar')) this.hp = Math.min(this.maxHp, this.hp + 4);
      if (c.kind === 'boss') { this.completeNode(); return; }
      if (c.kind === 'elite') {
        const r = this.giveRelic();
        this.message = r ? `Elite slain! Won ${RELICS[r].name} and ${gold} embers.` : `Elite slain! +${gold} embers.`;
      } else this.message = `Victory! +${gold} embers. Choose a card for your deck.`;
      this.sound.reward();
      this.makeReward();
      this.state = 'reward';
    }
  }
  makeReward() {
    // Rarity-weighted: commons anchor a deck, rares are treats; elites pay better.
    const elite = this.combat && this.combat.kind === 'elite';
    const byRarity = { common: [], uncommon: [], rare: [] };
    for (const id of REWARD_POOL) byRarity[CARDS[id].rarity].push(id);
    const picks = [];
    while (picks.length < 3) {
      const roll = this.rng.next();
      const rarity = elite ? (roll < 0.45 ? 'uncommon' : roll < 0.75 ? 'rare' : 'common')
        : (roll < 0.55 ? 'common' : roll < 0.88 ? 'uncommon' : 'rare');
      const pool = byRarity[rarity].filter((id) => !picks.includes(id));
      if (pool.length) picks.push(this.rng.pick(pool));
    }
    this.rewardChoices = picks.map((id) => ({ uid: nextUid(), id, up: elite && this.rng.chance(0.2) }));
  }
  takeReward(idx) {
    if (idx >= 0 && this.rewardChoices[idx]) {
      this.deck.push(this.rewardChoices[idx]);
      this.sound.coin();
    }
    this.rewardChoices = [];
    this.combat = null;
    this.completeNode();
  }
  endTurn() {
    const c = this.combat;
    if (!c || c.over || this.state !== 'combat') return;
    this.sound.turn();
    // Your own Burn ticks and Weak fades first, then enemies act.
    if (c.playerBurn > 0) {
      this.hp -= c.playerBurn;
      this.floater(300, 210, `Burn -${c.playerBurn}`, '#ff9a3c');
      this.shake = Math.min(10, this.shake + 3);
      c.playerBurn = Math.max(0, c.playerBurn - 1);
      if (this.hp <= 0) {
        if (this.hasRelic('phoenix_pin') && !this.phoenixUsed) { this.phoenixUsed = true; this.hp = Math.ceil(this.maxHp * 0.25); this.floater(300, 170, 'REVIVED', '#ffd76a'); }
        else { this.hp = 0; this.state = 'defeat'; this.sound.defeat(); return; }
      }
    }
    if (c.playerWeak > 0) c.playerWeak -= 1;
    c.discard.push(...c.hand);
    c.hand = [];
    for (const e of this.aliveEnemies()) this.enemyAct(e);
    if (this.state === 'defeat') return;
    for (const e of this.aliveEnemies()) {
      if (e.burn > 0) {
        const tick = e.burn;
        e.block = Math.max(0, e.block - 0); // burn ignores block: apply straight to hp below
        e.hp -= tick;
        e.flash = 1;
        this.floater(e.x || 800, (e.y || 260) - 40, `Burn -${tick}`, '#ff9a3c');
        e.burn = Math.max(0, e.burn - 1);
        if (e.hp <= 0) this.kills++;
      }
      if (e.weak > 0) e.weak -= 1;
      this.rollIntent(e);
    }
    this.checkCombatEnd();
    if (this.state !== 'combat') return;
    c.turn += 1;
    this.turnCount += 1;
    c.energy = c.maxEnergy;
    c.block = 0;
    this.drawCards(5);
    this.message = `Turn ${c.turn}.`;
  }
  enemyAct(e) {
    const c = this.combat;
    const m = e.move;
    if (!m) return;
    if (m.kind === 'attack') {
      const hits = m.hits || 1;
      for (let h = 0; h < hits; h++) {
        if (e.hp <= 0) break;
        let dmg = m.value + e.strength;
        if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
        const dealt = this.hurtPlayer(dmg);
        if (dealt > 0 && c.thorns > 0) { e.hp -= c.thorns; if (e.hp <= 0) this.kills++; }
        if (this.state === 'defeat') return;
      }
    } else if (m.kind === 'block') { e.block += m.value; this.floater(e.x || 800, (e.y || 260) - 40, `+${m.value} Block`, '#9fc3e8'); }
    else if (m.kind === 'buff') { e.strength += m.value; this.floater(e.x || 800, (e.y || 260) - 40, `Strength +${m.value}`, '#ffd76a'); }
    else if (m.kind === 'debuff') { c.playerWeak += 2; this.floater(300, 200, 'Weakened!', '#c9a0ff'); }
    else if (m.kind === 'burn') { /* cinders catch on your cloak: Burn ticks on your turns */
      c.playerBurn += m.value;
      this.floater(300, 280, `You burn! ${c.playerBurn}`, '#ff9a3c');
      this.sound.burn();
    }
  }
  makeShop() {
    const price = { common: 45, uncommon: 70, rare: 105 };
    const cards = this.rng.shuffle(REWARD_POOL).slice(0, 3).map((id) => ({ uid: nextUid(), id, up: false, price: price[CARDS[id].rarity], sold: false }));
    const relicPool = RELIC_POOL.filter((id) => !this.relics.includes(id));
    return {
      cards,
      relic: relicPool.length ? { id: this.rng.pick(relicPool), price: 115, sold: false } : null,
      removal: { price: 50, sold: false },
    };
  }
  shopBuyCard(i) {
    const item = this.shop && this.shop.cards[i];
    if (!item || item.sold || this.embers < item.price) return;
    this.embers -= item.price;
    item.sold = true;
    this.deck.push({ uid: item.uid, id: item.id, up: false });
    this.message = `${CARDS[item.id].name} added to your deck.`;
    this.sound.coin();
  }
  shopBuyRelic() {
    const r = this.shop && this.shop.relic;
    if (!r || r.sold || this.embers < r.price) return;
    this.embers -= r.price;
    r.sold = true;
    this.relics.push(r.id);
    this.message = `${RELICS[r.id].name} is yours.`;
    this.sound.coin();
  }
  shopRemoval() {
    const r = this.shop && this.shop.removal;
    if (!r || r.sold || this.embers < r.price) return;
    const i = this.deck.findIndex((d) => !d.up && (d.id === 'ember_slash' || d.id === 'guard' || d.id === 'ignite'));
    if (i < 0) { this.message = 'No plain starter card left to melt down.'; return; }
    this.embers -= r.price;
    r.sold = true;
    const [gone] = this.deck.splice(i, 1);
    this.message = `The forge melts ${CARDS[gone.id].name} into slag.`;
    this.sound.coin();
  }
  shopDone() { this.shop = null; this.completeNode(); }
  restChoice(kind) {
    if (kind === 'heal') {
      const amt = Math.floor(this.maxHp * 0.3) + (this.hasRelic('thick_gloves') ? 10 : 0);
      this.hp = Math.min(this.maxHp, this.hp + amt);
      this.sound.reward();
      this.completeNode();
      this.message = `Rested. +${amt} HP.`;
    } else {
      if (!this.deck.some((d) => !d.up)) { this.message = 'Every card is already honed.'; this.completeNode(); return; }
      this.state = 'upgrade';
      this.message = 'Choose a card to hone.';
    }
  }
  upgradeCard(uid) {
    const c = this.deck.find((d) => d.uid === uid);
    const name = c ? CARDS[c.id].name : '';
    if (c && !c.up) c.up = true;
    this.sound.reward();
    this.completeNode();
    if (name) this.message = `${name} honed to +.`;
  }
  eventChoice(idx) {
    const ev = this.event;
    if (!ev) return;
    const result = ev.options[idx].apply(this);
    this.event = null;
    this.sound.reward();
    if (this.pendingElite) { this.pendingElite = false; this.startCombat('elite'); return; }
    if (this.hp <= 0) {
      if (this.hasRelic('phoenix_pin') && !this.phoenixUsed) { this.phoenixUsed = true; this.hp = Math.ceil(this.maxHp * 0.25); }
      else { this.hp = 0; this.state = 'defeat'; this.sound.defeat(); return; }
    }
    this.completeNode();
    this.message = result;
  }
  treasureDone() { this.combat = null; this.completeNode(); }

  update(dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 30);
    for (const f of this.floaters) { f.y -= dt * 46; f.life -= dt * 0.9; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.combat) for (const e of this.combat.enemies) e.flash = Math.max(0, e.flash - dt * 5);
  }
  statusLine() {
    const c = this.combat;
    const base = `Cindervault state ${this.state} floor ${this.floor} hp ${this.hp}/${this.maxHp} deck ${this.deck.length} embers ${this.embers} relics ${this.relics.length} kills ${this.kills}`;
    if (c && this.state === 'combat') return `${base} turn ${c.turn} energy ${c.energy}/${c.maxEnergy} block ${c.block} hand ${c.hand.length} draw ${c.drawPile.length} discard ${c.discard.length} enemies ${this.aliveEnemies().map((e) => `${e.def.name}:${e.hp}`).join(',')}`;
    return base;
  }
}
