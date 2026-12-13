// Card, enemy and relic data for Cindervault Descent. Every name, creature
// and effect is original to this game: you are a Wickbearer descending a
// drowned furnace-vault, fighting the things that nest in its ash.
//
// Card fields: id, name, cost, type (attack|skill|power), rarity, text,
// upgraded text is derived (+ version): dmg/block numbers grow, shown with +.

export const CARDS = {
  ember_slash: { name: 'Ember Slash', cn: '烬斩', cost: 1, type: 'attack', rarity: 'starter', dmg: 6, text: 'Deal 6 damage.' },
  guard: { name: 'Wick Guard', cn: '芯盾', cost: 1, type: 'skill', rarity: 'starter', block: 5, text: 'Gain 5 Block.' },
  ignite: { name: 'Ignite', cn: '点芯', cost: 1, type: 'attack', rarity: 'starter', dmg: 3, burn: 2, text: 'Deal 3 damage. Apply 2 Burn.' },
  heavy_maul: { name: 'Kiln Maul', cn: '窑锤', cost: 2, type: 'attack', rarity: 'common', dmg: 14, text: 'Deal 14 damage.' },
  twin_fang: { name: 'Twin Fang', cn: '双牙', cost: 1, type: 'attack', rarity: 'common', dmg: 4, hits: 2, text: 'Deal 4 damage twice.' },
  flare_burst: { name: 'Flare Burst', cn: '耀爆', cost: 2, type: 'attack', rarity: 'uncommon', dmg: 9, all: true, text: 'Deal 9 damage to ALL enemies.' },
  bulwark: { name: 'Bulwark', cn: '壁垒', cost: 1, type: 'skill', rarity: 'common', block: 9, text: 'Gain 9 Block.' },
  ember_wall: { name: 'Ember Wall', cn: '烬墙', cost: 1, type: 'skill', rarity: 'uncommon', block: 6, burnAll: 2, text: 'Gain 6 Block. Apply 2 Burn to ALL enemies.' },
  kindle: { name: 'Kindle', cn: '引火', cost: 0, type: 'skill', rarity: 'uncommon', energy: 1, exhaust: true, text: 'Gain 1 Energy. Exhaust.' },
  scout_lantern: { name: 'Scout Lantern', cn: '探灯', cost: 1, type: 'skill', rarity: 'common', draw: 2, text: 'Draw 2 cards.' },
  fan_flames: { name: 'Fan the Flames', cn: '扇焰', cost: 1, type: 'attack', rarity: 'uncommon', fanBurn: true, exhaust: true, text: 'Trigger the enemy\u2019s Burn twice, then double it. Exhaust.' },
  siphon_core: { name: 'Siphon Core', cn: '汲芯', cost: 1, type: 'attack', rarity: 'uncommon', dmg: 6, heal: 3, exhaust: true, text: 'Deal 6 damage. Heal 3 HP. Exhaust.' },
  coup: { name: 'Ash Coup', cn: '收烬', cost: 1, type: 'attack', rarity: 'rare', dmg: 8, bonusBurn: 4, bonusDmg: 6, text: 'Deal 8 damage. If the enemy has 4+ Burn, deal 6 more.' },
  shield_bash: { name: 'Shield Bash', cn: '盾撞', cost: 1, type: 'attack', rarity: 'uncommon', bashBlock: true, text: 'Deal damage equal to your Block.' },
  fortify: { name: 'Fortify', cn: '筑垒', cost: 2, type: 'skill', rarity: 'uncommon', block: 16, text: 'Gain 16 Block.' },
  second_wind: { name: 'Second Wind', cn: '回气', cost: 0, type: 'skill', rarity: 'common', draw: 1, exhaust: true, text: 'Draw 1 card. Exhaust.' },
  ash_cloud: { name: 'Ash Cloud', cn: '灰云', cost: 1, type: 'skill', rarity: 'uncommon', weakAll: 2, text: 'Apply 2 Weak to ALL enemies.' },
  stoke: { name: 'Stoke the Fire', cn: '添柴', cost: 1, type: 'power', rarity: 'rare', strength: 2, text: 'Gain 2 Strength for this combat.' },
  bramble: { name: 'Wick Bramble', cn: '芯刺', cost: 1, type: 'power', rarity: 'uncommon', thorns: 3, text: 'Gain 3 Thorns for this combat.' },
  immolate: { name: 'Immolate', cn: '焚身', cost: 2, type: 'attack', rarity: 'rare', dmg: 7, burn: 5, text: 'Deal 7 damage. Apply 5 Burn.' },
};

export const REWARD_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');

export function starterDeck() {
  const deck = [];
  for (let i = 0; i < 5; i++) deck.push({ uid: `s${i}`, id: 'ember_slash', up: false });
  for (let i = 0; i < 4; i++) deck.push({ uid: `g${i}`, id: 'guard', up: false });
  deck.push({ uid: 'i0', id: 'ignite', up: false });
  return deck;
}

export function cardStats(inst) {
  const base = CARDS[inst.id];
  if (!inst.up) return base;
  const s = { ...base };
  if (s.dmg) s.dmg += s.dmg >= 9 ? 4 : 3;
  if (s.block) s.block += 3;
  if (s.burn) s.burn += 1;
  if (s.burnAll) s.burnAll += 1;
  if (s.draw) s.draw += 1;
  if (s.heal) s.heal += 1;
  if (s.weakAll) s.weakAll += 1;
  if (s.strength) s.strength += 1;
  if (s.thorns) s.thorns += 2;
  if (s.bonusDmg) s.bonusDmg += 3;
  if (s.bashBlock) s.cost = Math.max(0, s.cost - 1);
  if (s.energy) s.draw = (s.draw || 0) + 1;
  return s;
}
export function displayName(inst) {
  const base = CARDS[inst.id];
  return inst.up ? `${base.name}+` : base.name;
}
export function displayText(inst) {
  const s = cardStats(inst);
  const b = CARDS[inst.id];
  if (!inst.up) return b.text;
  return b.text.replace(/\d+/g, (m, off) => {
    // Rebuild the headline numbers from upgraded stats for the common fields.
    return m;
  }) && upgradedText(inst, s);
}
function upgradedText(inst, s) {
  const parts = [];
  if (s.bashBlock) parts.push('Deal damage equal to your Block.');
  else if (s.fanBurn) parts.push('Trigger the enemy\u2019s Burn twice, then double it.');
  else if (s.dmg && s.hits) parts.push(`Deal ${s.dmg} damage ${s.hits} times.`);
  else if (s.dmg && s.all) parts.push(`Deal ${s.dmg} damage to ALL enemies.`);
  else if (s.dmg) parts.push(`Deal ${s.dmg} damage.`);
  if (s.block) parts.push(`Gain ${s.block} Block.`);
  if (s.burn) parts.push(`Apply ${s.burn} Burn.`);
  if (s.burnAll) parts.push(`Apply ${s.burnAll} Burn to ALL enemies.`);
  if (s.draw) parts.push(`Draw ${s.draw} cards.`);
  if (s.energy) parts.push(`Gain ${s.energy} Energy.`);
  if (s.heal) parts.push(`Heal ${s.heal} HP.`);
  if (s.weakAll) parts.push(`Apply ${s.weakAll} Weak to ALL enemies.`);
  if (s.strength) parts.push(`Gain ${s.strength} Strength for this combat.`);
  if (s.thorns) parts.push(`Gain ${s.thorns} Thorns for this combat.`);
  if (s.bonusBurn) parts.push(`If the enemy has ${s.bonusBurn}+ Burn, deal ${s.bonusDmg} more.`);
  if (s.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

// Enemies: moves are picked by pattern; intent is always shown before acting.
// move: { kind: attack|block|buff|debuff|burn, value, hits? }
export const ENEMIES = {
  soot_imp: {
    name: 'Soot Imp', cn: '煤烟小鬼', hp: [20, 26], color: '#e07840', kind: 'imp',
    moves: [
      { kind: 'attack', value: 6, label: 'Scratch' },
      { kind: 'attack', value: 4, hits: 2, label: 'Flurry' },
      { kind: 'burn', value: 2, label: 'Spit Cinders' },
    ],
  },
  cinder_hound: {
    name: 'Cinder Hound', cn: '烬犬', hp: [26, 33], color: '#c94f38', kind: 'hound',
    moves: [
      { kind: 'attack', value: 7, label: 'Bite' },
      { kind: 'attack', value: 9, label: 'Lunge' },
      { kind: 'buff', value: 2, label: 'Stoke Rage' },
    ],
  },
  gloomshroud: {
    name: 'Gloomshroud', cn: '暮纱', hp: [34, 42], color: '#7a6fd0', kind: 'wraith',
    moves: [
      { kind: 'attack', value: 7, label: 'Chill Grasp' },
      { kind: 'debuff', value: 2, label: 'Dulling Veil' },
      { kind: 'attack', value: 10, label: 'Wail' },
    ],
  },
  kiln_golem: {
    name: 'Kiln Golem', cn: '窑魔像', hp: [52, 60], color: '#9a8a70', kind: 'golem',
    moves: [
      { kind: 'attack', value: 12, label: 'Slam' },
      { kind: 'block', value: 10, label: 'Harden' },
      { kind: 'attack', value: 7, hits: 2, label: 'Double Pound' },
    ],
  },
  ash_mother: {
    name: 'Ash Mother', cn: '灰母', hp: [64, 72], color: '#b05878', kind: 'mother',
    moves: [
      { kind: 'attack', value: 9, label: 'Embrace' },
      { kind: 'burn', value: 3, label: 'Cinder Rain' },
      { kind: 'buff', value: 3, label: 'Furnace Song' },
      { kind: 'attack', value: 14, label: 'Crush' },
    ],
  },
  furnace_heart: {
    name: 'The Furnace Heart', cn: '熔心', hp: [138, 138], color: '#ff5a3c', kind: 'heart', boss: true,
    moves: [
      { kind: 'attack', value: 12, label: 'Pulse Slam' },
      { kind: 'burn', value: 3, label: 'Heat Wave' },
      { kind: 'attack', value: 6, hits: 3, label: 'Triple Beat' },
      { kind: 'buff', value: 2, label: 'Overdrive' },
      { kind: 'attack', value: 18, label: 'Core Burst' },
    ],
  },
};

export const RELICS = {
  warm_coal: { name: 'Warm Coal', cn: '暖煤', text: 'Start each combat with +1 Energy on turn 1.' },
  iron_lantern: { name: 'Iron Lantern', cn: '铁灯', text: 'Start each combat with 6 Block.' },
  ember_jar: { name: 'Ember Jar', cn: '烬罐', text: 'Heal 4 HP after each battle.' },
  sharp_wick: { name: 'Sharp Wick', cn: '利芯', text: 'Your attacks deal +1 damage.' },
  thick_gloves: { name: 'Thick Gloves', cn: '厚手套', text: 'Rest sites heal +10 HP.' },
  phoenix_pin: { name: 'Phoenix Pin', cn: '凤羽针', text: 'Once per run, survive a killing blow at 25% HP.' },
};
export const RELIC_POOL = Object.keys(RELICS);
