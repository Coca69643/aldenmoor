// ============================================================
//  Aldenmoor: A Caçada — Relíquias (artefatos passivos)
//  Relíquias não custam energia nem vão pro baralho: elas mudam
//  as regras do jogo pela restante da caçada (estilo Slay the Spire
//  / Balatro Jokers). Colhidas em elites, chefes e santuários.
// ============================================================

import { shuffle } from './core.js';

// apply(player, world) aplica o efeito permanente/flag no jogador.
export const RELICS = {
  olhoDragao: {
    name: 'Olho do Dragão', desc: '+20% de Dano pela restante da caçada.', rarity: 1,
    apply(p) { p.relicDmg += 0.2; },
  },
  coracaoLobo: {
    name: 'Coração de Lobo', desc: '+15% de Velocidade de movimento.', rarity: 1,
    apply(p) { p.relicSpeed += 0.15; },
  },
  mioloDeFerro: {
    name: 'Miolo de Ferro', desc: '+30 de Vida Máxima e cura 30 agora.', rarity: 1,
    apply(p, w) { p.relicMaxHp += 30; p.maxHp += 30; p.hp += 30; if (w) w.float(p.x, p.y - 10, '+30 PV', '#5aff8a'); },
  },
  relogioQuebrado: {
    name: 'Relógio Quebrado', desc: '+0.6 de Regeneração de PV/s.', rarity: 1,
    apply(p) { p.relicRegen += 0.6; },
  },
  ecoGear: {
    name: 'Eco de Guerra', desc: 'A cada 3ª carta usada, o efeito se repete.', rarity: 2,
    apply(p) { p.relicEcho = true; },
  },
  sangueFrio: {
    name: 'Sangue Frio', desc: '+30% de cura ao dar dano.', rarity: 1,
    apply(p) { p.relicLifesteal += 0.3; },
  },
  vidroFino: {
    name: 'Canhão de Vidro', desc: '+40% de Dano, mas recebe +30% de dano.', rarity: 2,
    apply(p) { p.relicDmg += 0.4; p.relicVuln = true; },
  },
  sorteCharme: {
    name: 'Amuleto da Sorte', desc: 'Os monstros derrubam o dobro de materiais.', rarity: 1,
    apply(p) { p.relicLuck = true; },
  },
  larDoLobo: {
    name: 'Lar do Lobo', desc: 'A fome não diminui durante a caçada.', rarity: 1,
    apply(p) { p.relicNoHunger = true; },
  },
  espinhos: {
    name: 'Espinhos', desc: 'Quando ferido, fere os monstros ao redor.', rarity: 2,
    apply(p) { p.relicThorns = true; },
  },
  cargaStatica: {
    name: 'Carga Estática', desc: 'Ao atordoar um monstro, fere os próximos.', rarity: 2,
    apply(p) { p.relicStatic = true; },
  },
  medalhaVeterano: {
    name: 'Medalha de Veterano', desc: '+50% de ouro coletado.', rarity: 1,
    apply(p) { p.relicGold = true; },
  },
  pedraSol: {
    name: 'Pedra do Sol', desc: 'Ganha 1 de Escudo no início de cada onda.', rarity: 1,
    apply(p) { p.relicShield = true; },
  },
};

// Escolha de relíquias para ofertar (não repetidas já descobertas)
export function relicOptions(discovered, count = 3) {
  const pool = shuffle(Object.keys(RELICS).filter(id => !discovered.includes(id)));
  if (pool.length === 0) {
    // todas descobertas: oferece as mais raras que o jogador já tem (recicla)
    return shuffle(Object.keys(RELICS)).slice(0, count);
  }
  const weighted = [];
  for (const id of pool) {
    const r = RELICS[id].rarity;
    const w = r === 2 ? 4 : 2;
    for (let i = 0; i < w; i++) weighted.push(id);
  }
  const picks = [];
  for (const id of shuffle(weighted)) {
    if (!picks.includes(id)) { picks.push(id); if (picks.length >= count) break; }
  }
  return picks;
}

export function applyRelic(player, relicId, world) {
  const def = RELICS[relicId];
  if (def) def.apply(player, world);
}
