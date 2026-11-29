// Smoke test: importa os módulos do jogo com stubs de navegador e
// valida a lógica principal (sem depender de um browser real).
import { state, BIOMES, MATERIALS, ARENA, VW, VH } from '../js/core.js';
import { CARDS, MONSTERS, CRAFTS, canCraft, doCraft, generateRun, draftOptions, buildStarterDeck, makeCardInstance } from '../js/systems.js';
import { Player, Monster, Projectile, Pickup, Particle, FloatText } from '../js/entities.js';
import * as SFX from '../js/audio.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; } else { fail++; console.log('  ✗ FAIL:', msg); } };

// ---- stubs de navegador ----
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
globalThis.window = { addEventListener() {}, AudioContext: function () { return { createGain: () => ({ connect() {}, gain: { value: 0 } }), createOscillator: () => ({ connect() {}, start() {}, stop() {}, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: '' }), createBuffer: () => ({ getChannelData: () => new Float32Array(8) }), createBufferSource: () => ({ connect() {}, start() {}, buffer: null }), createBiquadFilter: () => ({ connect() {}, type: '', frequency: { value: 0 } }), destination: {}, currentTime: 0, sampleRate: 44100, state: 'running', resume() {} }; }, };
globalThis.performance = { now: () => Date.now() };
globalThis.requestAnimationFrame = () => 0;
// stub de ctx de canvas (Proxy retorna no-op para qualquer método)
const noop = () => {};
const stubCtx = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop), set: (t, p, v) => { t[p] = v; return true; } });

// ---- testes ----
console.log('== core ==');
ok(VW === 480 && VH === 270, 'resolução virtual 480x270');
ok(BIOMES.length === 4, '4 biomas definidos');
ok(Object.keys(MATERIALS).length === 6, '6 materiais definidos');
ok(state.meta.gold === 0 && state.meta.upgrades.dano === 0, 'meta-progressão inicial carrega');
ok(ARENA.x >= 0 && ARENA.y >= 0 && ARENA.w > 0 && ARENA.h > 0, 'ARENA válida');

console.log('== sistemas ==');
const waves = generateRun('floresta', 5);
ok(waves.length === 5, 'generateRun cria 5 ondas');
ok(waves[4].boss === 'capitao', 'última onda é o chefe do bioma');
ok(waves[0].monsters.length >= 2, 'primeira onda tem monstros');
const opts = draftOptions(3);
ok(opts.length === 3 && opts.every(id => CARDS[id]), 'draftOptions retorna 3 cartas válidas');
const starter = buildStarterDeck(state.meta);
ok(starter.length >= 3, 'baralho inicial tem pelo menos 3 cartas');
ok(starter.every(c => CARDS[c.id]), 'todas as cartas do baralho existem');
ok(Object.keys(MONSTERS).length >= 12, 'montantes de monstros definidos');
ok(Object.keys(CARDS).length >= 12, 'cartas definidas');
ok(CRAFTS.length >= 5, 'receitas de crafting definidas');

// crafting
const m = state.meta;
m.materials.osso = 10; m.gold = 100;
const danoBefore = m.upgrades.dano;
ok(canCraft(m, CRAFTS[0]), 'craft de dano possuí materiais');
doCraft(m, CRAFTS[0]);
ok(m.upgrades.dano === danoBefore + 1, 'craft aplica upgrade de dano');
ok(m.materials.osso === 7, 'craft consome materiais');

console.log('== entidades ==');
const run = { deck: buildStarterDeck(m), potions: 1, gold: 0, materials: {}, kills: 0 };
const player = new Player(m, run);
ok(player.hp === player.maxHp && player.alive, 'jogador criado com vida cheia');
ok(player.dmg > 0, 'jogador tem dano');
ok(player.deck.length >= 3, 'jogador tem baralho');

// mundo fake para testes de cartas
const world = {
  monsters: [],
  sfx: noop, float: noop, spawnHit: noop, spawnBurst: noop,
  addParticle: noop, spawnProjectile: (x, y, vx, vy, dmg, color, owner) => { world.projectiles.push(new Projectile(x, y, vx, vy, dmg, color, owner)); },
  projectiles: [], collect: noop, onMonsterKilled: (m2) => { world.killed++; },
  killed: 0,
};

// cria um monstro e testa atordoamento
const slime = new Monster('slime', MONSTERS.slime, 100, 100, 1);
world.monsters.push(slime);
ok(slime.alive && slime.hp === slime.maxHp, 'monstro criado');
const before = slime.hp;
player.facing = 1;
// simula alguns golpes
for (let i = 0; i < 30; i++) slime.takeDamage(player.dmg, 1, world, player);
ok(slime.hp < before, 'monstro recebe dano');
ok(world.killed >= 1, 'monstro morre e aciona onMonsterKilled');

// testa cartas não lançam erro
let cardErrors = 0;
for (const id of Object.keys(CARDS)) {
  try {
    const inst = makeCardInstance(id);
    const def = CARDS[id];
    // reseta baralho do jogador com todas as cartas
    player.deck = Object.keys(CARDS).map(makeCardInstance);
    inst.cd = 0;
    def.apply({ player, monsters: world.monsters, world });
  } catch (e) { cardErrors++; console.log('  ✗ carta', id, '->', e.message); }
}
ok(cardErrors === 0, 'todas as cartas aplicam sem erro');

// testa todos os tipos de monstro se criam e renderizam
let monErrors = 0;
for (const type of Object.keys(MONSTERS)) {
  try {
    const mst = new Monster(type, MONSTERS[type], 50, 50, 1);
    mst.update(0.016, player, world);
    mst.render(stubCtx, 1);
  } catch (e) { monErrors++; console.log('  ✗ monstro', type, '->', e.message); }
}
ok(monErrors === 0, 'todos os monstros atualizam e renderizam sem erro');

// testa sprites
let spriteErrors = 0;
try {
  // import dinâmico para ter acesso às funções
  const sprites = await import('../js/sprites.js');
  sprites.drawHunter(stubCtx, 100, 100, { facing: 1, bob: 0, attack: 0.5, hurt: false, walk: true, walkPhase: 0 });
  for (const type of Object.keys(MONSTERS)) sprites.drawMonster(stubCtx, 100, 100, type, { facing: 1, bob: 0, hurt: false, attack: 0, t: 0 });
  for (const k of Object.keys(MATERIALS)) sprites.drawItem(stubCtx, 100, 100, k, 0);
} catch (e) { spriteErrors++; console.log('  ✗ sprites ->', e.message); }
ok(spriteErrors === 0, 'todos os sprites renderizam sem erro');

console.log(`\nResultado: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
