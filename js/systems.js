// ============================================================
//  Aldenmoor: A Caçada — Sistemas
//  Cartões (deckbuilding), crafting (survival), definições de
//  monstros e geração de ondas (roguelike).
// ============================================================

import { choice, shuffle, rand, randInt, clamp, BIOMES } from './core.js';

const BIOMES_REF = Object.fromEntries(BIOMES.map(b => [b.id, b]));

// ---------- DEFINICÕES DE MÔNSTROS ----------
// hp, speed(px/s), dmg, r(px), ai, stagger(taxa de atordoamento),
// atkCd, color, drops{material:qty}, score(ouro/pontuação)
export const MONSTERS = {
  slime:       { name: 'Lamaçal',    hp: 26,  speed: 42,  dmg: 8,  r: 6, ai: 'chase',    stagger: 26,  atkCd: 1.0, color: '#5fbf6a', drops: { carne: 1 }, score: 6 },
  lobo:        { name: 'Lobo Selvagem', hp: 34, speed: 70,  dmg: 10, r: 6, ai: 'chase',    stagger: 30,  atkCd: 0.9, color: '#6a6a78', drops: { pelo: 1, carne: 1 }, score: 8 },
  fungo:       { name: 'Fungo Brute', hp: 48,  speed: 38,  dmg: 12, r: 7, ai: 'wander',   stagger: 40,  atkCd: 1.3, color: '#b040c0', drops: { essência: 1, carne: 1 }, score: 9 },
  sapo:        { name: 'Sapo Venenoso', hp: 52, speed: 48,  dmg: 11, r: 7, ai: 'ranged',   stagger: 44,  atkCd: 1.8, color: '#5a7a3a', drops: { essência: 1 }, score: 10, projColor: '#9be04a' },
  sanguisuga:  { name: 'Sanguisuga',  hp: 40,  speed: 55,  dmg: 9,  r: 6, ai: 'chase',    stagger: 30,  atkCd: 0.8, color: '#7a2a4a', drops: { sangue: 1 }, score: 8 },
  verme:       { name: 'Verme das Profundezas', hp: 60, speed: 50, dmg: 13, r: 7, ai: 'charge', stagger: 50, atkCd: 2.0, color: '#8a6a3a', drops: { osso: 1, carne: 1 }, score: 11 },
  morcego:     { name: 'Morcego',     hp: 30,  speed: 88,  dmg: 8,  r: 5, ai: 'chase',    stagger: 24,  atkCd: 0.7, color: '#4a3a5a', drops: { pelo: 1 }, score: 7 },
  golem:       { name: 'Golem de Rocha', hp: 90, speed: 34, dmg: 16, r: 8, ai: 'ranged',  stagger: 70,  atkCd: 2.2, color: '#7a6a5a', drops: { cristal: 1, osso: 1 }, score: 14, projColor: '#c8a878' },
  aranha:      { name: 'Aranha de Cristal', hp: 58, speed: 64, dmg: 12, r: 6, ai: 'chase',  stagger: 46,  atkCd: 1.0, color: '#3a2a4a', drops: { cristal: 1 }, score: 11 },
  loboInfernal:{ name: 'Lobo Infernal', hp: 70, speed: 82, dmg: 16, r: 7, ai: 'charge',  stagger: 56,  atkCd: 1.8, color: '#8a2a2a', drops: { medo: 1, pelo: 1 }, score: 15 },
  arauta:      { name: 'Arauta',      hp: 110, speed: 52, dmg: 18, r: 8, ai: 'chase',   stagger: 80,  atkCd: 1.2, color: '#6a3a2a', drops: { medo: 1, osso: 1 }, score: 18 },
  sombra:      { name: 'Sombra',      hp: 64,  speed: 72, dmg: 14, r: 6, ai: 'wander',   stagger: 50,  atkCd: 1.1, color: '#5a3a7a', drops: { medo: 1, essência: 1 }, score: 14 },
  // Chefes
  capitao:     { name: 'Capitão Wyvern', hp: 220, speed: 56, dmg: 20, r: 9, ai: 'ranged', stagger: 140, atkCd: 1.6, color: '#4a6a8a', drops: { osso: 3, pelo: 2, ouro: 30 }, score: 60, boss: true, projColor: '#7fb0ff' },
  granota:     { name: 'Granota',     hp: 320, speed: 48, dmg: 22, r: 10, ai: 'charge', stagger: 170, atkCd: 1.8, color: '#3a6a4a', drops: { carne: 3, essência: 2, ouro: 40 }, score: 70, boss: true },
  golemRei:    { name: 'Golem Rei',   hp: 420, speed: 38, dmg: 26, r: 11, ai: 'ranged', stagger: 220, atkCd: 2.0, color: '#6a5a7a', drops: { cristal: 4, osso: 2, ouro: 50 }, score: 80, boss: true, projColor: '#7fe0ff' },
  dragão:      { name: 'Dragão de Aldenmoor', hp: 600, speed: 50, dmg: 30, r: 13, ai: 'charge', stagger: 280, atkCd: 1.6, color: '#8a2a2a', drops: { medo: 4, cristal: 3, ouro: 80 }, score: 120, boss: true },
};

// ---------- CARTÕES (deckbuilding) ----------
// ctx = { player, monsters, world }
// world expoe: float, sfx, spawnHit, spawnProjectile, addParticle, onDeal
export const CARDS = {
  golpe: {
    name: 'Golpe', desc: 'Golpe brutal no inimigo mais próximo.', cost: 0, cd: 0, rarity: 0, starter: true,
    apply(ctx) {
      const m = nearestMonster(ctx, ctx.player.x, ctx.player.y, 70);
      if (m) { m.takeDamage(ctx.player.dmg * 1.6, ctx.player.facing, ctx.world, ctx.player); ctx.world.sfx('slash'); }
    },
  },
  esquiva: {
    name: 'Esquiva', desc: 'Role para longe, fica invulnerável e cura um pouco.', cost: 0, cd: 4, rarity: 0, starter: true,
    apply(ctx) {
      const p = ctx.player;
      p.invuln = 0.8;
      p.x = clamp(p.x + p.facing * 16, 10, 470);
      p.heal(12, ctx.world);
      ctx.world.sfx('dodge');
      ctx.world.spawnBurst(p.x, p.y, '#7fd0ff', 8);
    },
  },
  cura: {
    name: 'Curar', desc: 'Restore 30 de Vida.', cost: 0, cd: 6, rarity: 0, starter: true,
    apply(ctx) { ctx.player.heal(30, ctx.world); ctx.world.sfx('potion'); ctx.world.spawnBurst(ctx.player.x, ctx.player.y, '#5aff8a', 10); },
  },
  remorse: {
    name: 'Raio Cegante', desc: 'Dano em todos os monstros ao redor.', cost: 0, cd: 4, rarity: 1,
    apply(ctx) {
      const p = ctx.player;
      for (const m of ctx.monsters) if (m.alive && dist2(m.x, m.y, p.x, p.y) < 70 * 70) m.takeDamage(p.dmg * 1.2, m.x > p.x ? 1 : -1, ctx.world, p);
      ctx.world.sfx('hit'); ctx.world.spawnBurst(p.x, p.y, '#ffe070', 16);
    },
  },
  fura: {
    name: 'Fura-Ferro', desc: 'Thrust poderoso no alvo mais próximo (alto dano).', cost: 0, cd: 3, rarity: 1,
    apply(ctx) {
      const m = nearestMonster(ctx, ctx.player.x, ctx.player.y, 75);
      if (m) { m.takeDamage(ctx.player.dmg * 2.4, ctx.player.facing, ctx.world, ctx.player); ctx.world.sfx('slash'); ctx.world.spawnBurst(m.x, m.y, '#fff', 8); }
    },
  },
  granada: {
    name: 'Granada', desc: 'Explosão em área ao redor do caçador.', cost: 0, cd: 5, rarity: 1,
    apply(ctx) {
      const p = ctx.player;
      ctx.world.spawnBurst(p.x, p.y, '#ff8a3a', 24);
      ctx.world.sfx('stagger');
      for (const m of ctx.monsters) if (m.alive && dist2(m.x, m.y, p.x, p.y) < 55 * 55) m.takeDamage(p.dmg * 1.8, m.x > p.x ? 1 : -1, ctx.world, p);
    },
  },
  vento: {
    name: 'Vento Revolto', desc: 'Afastar todos os monstros e diminuir sua velocidade.', cost: 0, cd: 5, rarity: 1,
    apply(ctx) {
      const p = ctx.player;
      for (const m of ctx.monsters) if (m.alive) {
        const a = Math.atan2(m.y - p.y, m.x - p.x);
        m.x += Math.cos(a) * 14; m.y += Math.sin(a) * 14;
        m.stunned = Math.max(m.stunned, 0.4);
      }
      ctx.world.sfx('dodge'); ctx.world.spawnBurst(p.x, p.y, '#a8e8f0', 14);
    },
  },
  forte: {
    name: 'Forçar', desc: '+60% de Dano por 8s.', cost: 0, cd: 8, rarity: 1,
    apply(ctx) { ctx.player.buffs.dmg += 0.6; ctx.world.float(ctx.player.x, ctx.player.y - 10, 'FORÇA!', '#ffcc44'); ctx.world.sfx('card'); },
  },
  vida: {
    name: 'Véu de Sangue', desc: 'Dano por 6s + cura contínua.', cost: 0, cd: 10, rarity: 2,
    apply(ctx) {
      const p = ctx.player;
      p.buffs.lifesteal += 0.5;
      p.buffs.dmg += 0.25;
      ctx.world.float(p.x, p.y - 10, 'VÉU DE SANGUE', '#c0392b');
      ctx.world.sfx('card');
    },
  },
  blinda: {
    name: 'Broquel', desc: 'Ganhe 40 de Escudo que absorve dano.', cost: 0, cd: 7, rarity: 1,
    apply(ctx) { ctx.player.buffs.shield += 40; ctx.world.float(ctx.player.x, ctx.player.y - 10, 'ESCUDO', '#7fd0ff'); ctx.world.sfx('card'); },
  },
  raio: {
    name: 'Raio', desc: 'Golpe de luz em todos os monstros.', cost: 0, cd: 6, rarity: 2,
    apply(ctx) {
      const p = ctx.player;
      for (const m of ctx.monsters) if (m.alive) m.takeDamage(p.dmg * 1.1, m.x > p.x ? 1 : -1, ctx.world, p);
      ctx.world.sfx('hit'); ctx.world.spawnBurst(p.x, p.y - 6, '#fff4a0', 20);
    },
  },
  coragem: {
    name: 'Coragem', desc: '+30% de Velocidade por 8s.', cost: 0, cd: 8, rarity: 1,
    apply(ctx) { ctx.player.buffs.speed += 0.3; ctx.world.float(ctx.player.x, ctx.player.y - 10, 'CORAGEM', '#7fd0ff'); ctx.world.sfx('card'); },
  },
  caçada: {
    name: 'Caçada', desc: 'Chama monstros ao redor e os fere.', cost: 0, cd: 7, rarity: 2,
    apply(ctx) {
      const p = ctx.player;
      for (const m of ctx.monsters) if (m.alive && dist2(m.x, m.y, p.x, p.y) < 90 * 90) m.takeDamage(p.dmg * 1.4, m.x > p.x ? 1 : -1, ctx.world, p);
      ctx.world.sfx('boss'); ctx.world.spawnBurst(p.x, p.y, '#ffcc44', 18);
    },
  },
  martelo: {
    name: 'Martelo de Guerra', desc: 'Golpe em área ampla na frente.', cost: 0, cd: 4, rarity: 1,
    apply(ctx) {
      const p = ctx.player;
      const cx = p.x + p.facing * 10;
      for (const m of ctx.monsters) if (m.alive) {
        const dx = (m.x - cx) * p.facing;
        if (dx > -8 && dist2(m.x, m.y, cx, p.y) < 40 * 40) m.takeDamage(p.dmg * 1.7, p.facing, ctx.world, p);
      }
      ctx.world.sfx('slash'); ctx.world.spawnBurst(cx, p.y, '#ff8a3a', 12);
    },
  },
};

function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function nearestMonster(ctx, x, y, maxR) {
  let best = null, bd = maxR * maxR;
  for (const m of ctx.monsters) {
    if (!m.alive) continue;
    const d = dist2(m.x, m.y, x, y);
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

// Pool de draft com pesos por raridade
const DRAFT_POOL = Object.keys(CARDS).filter(id => !CARDS[id].starter);
export function draftOptions(count = 3) {
  const pool = shuffle(DRAFT_POOL);
  // prioriza cartas mais raras um pouco
  const weighted = [];
  for (const id of pool) {
    const r = CARDS[id].rarity;
    const w = r === 2 ? 4 : r === 1 ? 3 : 2;
    for (let i = 0; i < w; i++) weighted.push(id);
  }
  const picks = [];
  const tmp = shuffle(weighted);
  for (const id of tmp) {
    if (!picks.includes(id)) { picks.push(id); if (picks.length >= count) break; }
  }
  return picks;
}

export function makeCardInstance(id) {
  return { id, cd: 0, cdMax: CARDS[id].cd || 0 };
}

// ---------- CRAFTING (survival) ----------
// Receitas de itens/upgrades permanentes usando materiais + ouro.
export const CRAFTS = [
  { id: 'dano',   name: 'Arma Afiada',   desc: '+12% de Dano (permanente)', cost: { ouro: 40, osso: 3 }, apply: (m) => { m.upgrades.dano = Math.min(8, m.upgrades.dano + 1); } },
  { id: 'vida',   name: 'Armadura Pesada',desc: '+25 de Vida Máxima (permanente)', cost: { ouro: 40, pelo: 3 }, apply: (m) => { m.upgrades.vida = Math.min(8, m.upgrades.vida + 1); } },
  { id: 'velocidade', name: 'Botas de Caça', desc: '+10 de Velocidade (permanente)', cost: { ouro: 45, pelo: 2, osso: 1 }, apply: (m) => { m.upgrades.velocidade = Math.min(6, m.upgrades.velocidade + 1); } },
  { id: 'regen',  name: 'Elixir de Vida', desc: '+0.8 de Regeneração/s (permanente)', cost: { ouro: 60, essência: 3 }, apply: (m) => { m.upgrades.regen = Math.min(5, m.upgrades.regen + 1); } },
  { id: 'potion', name: 'Poção de Vida',  desc: 'Inicia a próxima caçada com 1 Poção (consumível)', cost: { ouro: 15, carne: 2 }, consume: true, apply: (m) => { m.potions = (m.potions || 0) + 1; } },
  { id: 'unlock_remorse', name: 'Desbloquear: Raio Cegante', desc: 'Esta carta entra no baralho inicial.', cost: { ouro: 50, cristal: 2 }, unlock: 'remorse', apply: (m) => { m.unlockedCards = Array.from(new Set([...m.unlockedCards, 'remorse'])); } },
  { id: 'unlock_granada', name: 'Desbloquear: Granada', desc: 'Esta carta entra no baralho inicial.', cost: { ouro: 50, cristal: 2 }, unlock: 'granada', apply: (m) => { m.unlockedCards = Array.from(new Set([...m.unlockedCards, 'granada'])); } },
  { id: 'unlock_raio', name: 'Desbloquear: Raio', desc: 'Esta carta entra no baralho inicial.', cost: { ouro: 70, medo: 2, cristal: 1 }, unlock: 'raio', apply: (m) => { m.unlockedCards = Array.from(new Set([...m.unlockedCards, 'raio'])); } },
];

export function canCraft(meta, recipe) {
  for (const k in recipe.cost) {
    const have = k === 'ouro' ? meta.gold : (meta.materials[k] || 0);
    if (have < recipe.cost[k]) return false;
  }
  return true;
}

export function doCraft(meta, recipe) {
  if (!canCraft(meta, recipe)) return false;
  for (const k in recipe.cost) {
    if (k === 'ouro') meta.gold -= recipe.cost[k];
    else meta.materials[k] = (meta.materials[k] || 0) - recipe.cost[k];
  }
  recipe.apply(meta);
  return true;
}

// ---------- GERAÇÃO DE ONDAS (roguelike) ----------
// Retorna a lista de ondas para uma caçada. Cada onda = array de tipos.
export function generateRun(biomeId, encounterCount) {
  const biome = BIOMES_REF[biomeId];
  const waves = [];
  for (let i = 0; i < encounterCount; i++) {
    const isBoss = i === encounterCount - 1;
    if (isBoss) {
      waves.push({ boss: biome.boss, scale: 1 + (encounterCount - 1) * 0.15 });
    } else {
      const baseCount = 2 + Math.floor(i * 0.7);
      const types = biome.monsters;
      const wave = [];
      for (let j = 0; j < baseCount; j++) {
        wave.push(choice(types));
      }
      // mistura um pouco do bioma seguinte para escalar
      if (i > 1 && Math.random() < 0.3) wave.push(choice(types));
      waves.push({ monsters: wave, scale: 1 + i * 0.12 });
    }
  }
  return waves;
}

// Monta o baralho inicial de uma run a partir da progressão meta
export function buildStarterDeck(meta) {
  const deck = ['golpe', 'esquiva', 'cura'];
  for (const id of meta.unlockedCards) {
    if (id !== 'golpe' && id !== 'esquiva' && id !== 'cura' && deck.length < 7) deck.push(id);
  }
  return deck.map(makeCardInstance);
}
