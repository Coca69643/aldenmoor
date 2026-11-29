// ============================================================
//  Aldenmoor: A Caçada — Módulo Central
//  Utilitários, constantes, RNG e persistência (meta-progressão)
// ============================================================

// Resolução virtual do mundo. Toda arte pixel é desenhada nesse
// espaço e escalada com image-rendering: pixelated para ficar nítida.
export const VW = 480;
export const VH = 270;

// ÁREA DE JOGO (o estádio de caça). O HUD e os botões DOM ocupam
// as bordas, então a arena fica recuada para não seriar os controles.
export const ARENA = { x: 8, y: 28, w: VW - 16, h: VH - 28 - 28 };

export const TAU = Math.PI * 2;

// ---------- RNG (mulberry32) ----------
export function makeRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let _seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
export const rng = makeRng(_seed);

// ---------- Matemática ----------
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
export const rand = (a, b) => a + rng() * (b - a);
export const randInt = (a, b) => Math.floor(a + rng() * (b - a + 1));
export const choice = (arr) => arr[Math.floor(rng() * arr.length)];
export const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const chance = (p) => rng() < p;

// ---------- Constantes do jogo ----------
export const SAVE_KEY = 'aldenmoor.caçada.save.v1';

// Materiais coletados nas caçadas (sabor Monster Hunter)
export const MATERIALS = {
  osso:    { name: 'Osso',    color: '#d8c9a0', icon: 'bone' },
  pelo:    { name: 'Pelo',    color: '#b08a5a', icon: 'fur' },
  essência:{ name: 'Essência',color: '#7fd0e0', icon: 'drop' },
  cristal: { name: 'Cristal', color: '#b48cff', icon: 'gem' },
  carne:   { name: 'Carne',   color: '#c96a5a', icon: 'meat' },
  medo:    { name: 'Medo',    color: '#9a6cff', icon: 'shard' },
};

// Biomas (cada um com paleta, monstros e dificuldade)
export const BIOMES = [
  { id: 'floresta',  name: 'Floresta Sombria',  palette: { sky: '#1c2a1a', ground: '#243a20', accent: '#3f6a36', fog: '#2a4028' },  monsters: ['slime', 'lobo', 'fungo'],   boss: 'capitao' },
  { id: 'pântano',   name: 'Pântano Viscoso',   palette: { sky: '#1a2426', ground: '#243028', accent: '#3a5240', fog: '#22302a' },  monsters: ['sapo', 'sanguisuga', 'verme'], boss: 'granota' },
  { id: 'caverna',   name: 'Caverna de Cristal',palette: { sky: '#1a1626', ground: '#2a2438', accent: '#4a3a66', fog: '#241e34' },  monsters: ['morcego', 'golem', 'aranha'],  boss: 'golemRei' },
  { id: 'abismo',    name: 'Abismo de Aldenmoor',palette:{ sky: '#241420', ground: '#3a1e2c', accent: '#6a2e44', fog: '#2e1828' },   monsters: ['loboInfernal', 'arauta', 'sombra'], boss: 'dragão' },
];

// ---------- Persistência (meta-progressão entre runs) ----------
const DEFAULT_SAVE = {
  gold: 0,
  materials: { osso: 0, pelo: 0, essência: 0, cristal: 0, carne: 0, medo: 0 },
  unlockedCards: ['golpe', 'esquiva', 'cura'],   // cartões desbloqueiáveis (como relíquias)
  ownedCards: {},                                  // cópias permanentes de cartões comprados/ganhos
  upgrades: {                                        // upgrades permanentes (crafting)
    dano: 0,     // +% dano
    vida: 0,     // + HP máximo
    velocidade: 0, // + velocidade
    regen: 0,    // regeneração de HP
  },
  bestRun: 0,     // melhor fase alcançada
  totalKills: 0,
  runsWon: 0,
  settings: { sfx: true, music: true },
  version: 1,
};

export const state = {
  meta: loadSave(),
  // estado de run (recriado a cada caçada) — preenchido pelo jogo
  run: null,
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const data = JSON.parse(raw);
    // garante chaves faltantes após atualizações
    return Object.assign(structuredClone(DEFAULT_SAVE), data, {
      materials: Object.assign(structuredClone(DEFAULT_SAVE.materials), data.materials || {}),
      upgrades: Object.assign(structuredClone(DEFAULT_SAVE.upgrades), data.upgrades || {}),
      unlockedCards: data.unlockedCards || DEFAULT_SAVE.unlockedCards,
      ownedCards: data.ownedCards || {},
      settings: Object.assign({ sfx: true, music: true }, data.settings || {}),
    });
  } catch (e) {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state.meta)); } catch (e) { /* espaço esgotado */ }
}

export function resetSave() {
  state.meta = structuredClone(DEFAULT_SAVE);
  saveSave();
}
