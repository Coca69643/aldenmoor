// Smoke test v2: importa os módulos do jogo com stubs de navegador e
// valida a lógica principal (sem depender de um browser real).
import { state, BIOMES, MATERIALS, ARENA, VW, VH, SURVIVAL, ACHIEVEMENTS, QUALITY_TIERS, detectQuality, getQualityTier, setQualityTier } from '../js/core.js';
import { CARDS, MONSTERS, CRAFTS, canCraft, doCraft, draftOptions, buildStarterDeck, makeCardInstance, FACILITIES, upgradeFacility, canUpgradeFacility, facilityLevel, generateMap, waveForNode, upgradeCard, mergeCards, checkAchievements } from '../js/systems.js';
import { RELICS, relicOptions, applyRelic } from '../js/relics.js';
import { Player, Monster, Projectile, Pickup, Particle, FloatText } from '../js/entities.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; } else { fail++; console.log('  ✗ FAIL:', msg); } };

// ---- stubs de navegador ----
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
globalThis.window = { addEventListener() {}, AudioContext: function () { return { createGain: () => ({ connect() {}, gain: { value: 0 } }), createOscillator: () => ({ connect() {}, start() {}, stop() {}, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: '' }), createBuffer: () => ({ getChannelData: () => new Float32Array(8) }), createBufferSource: () => ({ connect() {}, start() {}, buffer: null }), createBiquadFilter: () => ({ connect() {}, type: '', frequency: { value: 0 } }), destination: {}, currentTime: 0, sampleRate: 44100, state: 'running', resume() {} }; } };
globalThis.performance = { now: () => Date.now() };
globalThis.requestAnimationFrame = () => 0;
const noop = () => {};
const gradStub = { addColorStop: noop };
const stubCtx = new Proxy({}, { get: (t, p) => { if (p in t) return t[p]; if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => gradStub; return noop; }, set: (t, p, v) => { t[p] = v; return true; } });

// ---- testes core ----
console.log('== core ==');
ok(VW === 480 && VH === 270, 'resolução virtual 480x270');
ok(BIOMES.length === 5, '5 biomas definidos (v2)');
ok(Object.keys(MATERIALS).length === 6, '6 materiais definidos');
ok(state.meta.facilities && state.meta.facilities.forja === 0, 'facilidades iniciais');
ok(state.meta.achievements && typeof state.meta.achievements === 'object', 'achievements inicial');
ok(state.meta.relicsDiscovered.length === 0, 'relicsDiscovered inicial');
ok(SURVIVAL.hungerDecay > 0, 'constantes de sobrevivência');
ok(ARENA.x >= 0 && ARENA.w > 0, 'ARENA válida');

// ---- sistemas ----
console.log('== sistemas ==');
ok(Object.keys(MONSTERS).length >= 16, 'montantes de monstros (v2)');
ok(Object.keys(CARDS).length >= 20, 'cartas definidas (v2)');
ok(Object.keys(RELICS).length >= 12, 'relíquias definidas (v2)');
ok(CRAFTS.length >= 5, 'receitas de crafting');
ok(FACILITIES.length === 4, '4 instalações definidas');

// crafting
const m = state.meta;
m.materials.osso = 200; m.gold = 5000; m.materials.cristal = 100; m.materials.pelo = 100; m.materials.carne = 100; m.materials.essência = 100;
const danoBefore = m.upgrades.dano;
ok(canCraft(m, CRAFTS[0]), 'craft de dano possuí materiais');
doCraft(m, CRAFTS[0]);
ok(m.upgrades.dano === danoBefore + 1, 'craft aplica upgrade de dano');

// instalações
ok(canUpgradeFacility(m, 'forja'), 'forja pode ser upgradeada');
const facBefore = facilityLevel(m, 'forja');
upgradeFacility(m, 'forja');
ok(facilityLevel(m, 'forja') === facBefore + 1, 'instalação sobe de nível');
// esgotar instalações
for (let i = 0; i < 10; i++) upgradeFacility(m, 'forja');
ok(facilityLevel(m, 'forja') === FACILITIES[0].max, 'instalação atinge max');
ok(!canUpgradeFacility(m, 'forja'), 'instalação no max não pode subir');

// relíquias
const run = { deck: buildStarterDeck(m), potions: 1, gold: 0, materials: {}, kills: 0, elitesKilled: 0 };
const player = new Player(m, run);
const relicOpts = relicOptions([], 3);
ok(relicOpts.length === 3 && relicOpts.every(id => RELICS[id]), 'relicOptions retorna 3 válidas');
const dmgBefore = player.dmg;
applyRelic(player, 'olhoDragao', { float: noop, spawnBurst: noop });
ok(player.relicDmg > 0, 'relíquia aplica relicDmg');
ok(player.dmg > dmgBefore, 'relíquia aumenta dano');
applyRelic(player, 'espinhos', { float: noop });
ok(player.relicThorns === true, 'relíquia Espinhos aciona flag');
ok(player.relics !== undefined, 'player.relics existe');

// todas as relíquias aplicam sem erro
let relicErrors = 0;
for (const id of Object.keys(RELICS)) {
  try { applyRelic(player, id, { float: noop, spawnBurst: noop }); } catch (e) { relicErrors++; console.log('  ✗ relic', id, e.message); }
}
ok(relicErrors === 0, 'todas as relíquias aplicam sem erro');

// mapa
const map = generateMap('floresta', false);
ok(map.length >= 5, 'generateMap cria vários andares');
ok(map[map.length - 1].kind === 'boss', 'último andar é chefe');
const mapEndless = generateMap('ruinas', true);
ok(mapEndless.length >= 8 && !mapEndless.some(f => f.kind === 'boss'), 'mapa endless não tem chefe fixo');
const wave = waveForNode('floresta', 2, 1.0, false);
ok(wave.monsters.length >= 2 && wave.elite === false, 'waveForNode retorna onda');
const eliteWave = waveForNode('floresta', 3, 1.0, true);
ok(eliteWave.elite === true && eliteWave.scale > 1, 'waveForNode elite escala');

// cartas upgrade/merge
const deck = buildStarterDeck(m);
deck.push(makeCardInstance('golpe')); // duplicate golpe
const idx0 = deck.findIndex(c => c.id === 'golpe' && !c.level);
const idx1 = deck.findIndex((c, i) => i !== idx0 && c.id === 'golpe');
ok(idx0 >= 0 && idx1 >= 0, 'existem duas cópias de golpe');
ok(mergeCards(deck, idx0, idx1), 'mergeCards combina cópias');
ok(deck[idx0].level === 2, 'merge sobe o level');
ok(deck.length === buildStarterDeck(m).length, 'merge remove uma cópia');
ok(upgradeCard(deck, idx0), 'upgradeCard sobe level');
ok(deck[idx0].level === 3, 'upgrade atinge level 3');
ok(!upgradeCard(deck, idx0), 'upgradeCard não passa do level 3');

// conquistas
m.totalKills = 100; m.runsWon = 1; m.eliteKills = 1; m.relicCount = 5;
const unlocked = checkAchievements(m);
ok(unlocked.length >= 3, 'checkAchievements desbloqueia várias');
ok(m.achievements.slayer_100 === true, 'conquista slayer_100 desbloqueada');

// todas as cartas aplicam sem erro
const world = {
  monsters: [], sfx: noop, float: noop, spawnHit: noop, spawnBurst: noop,
  addParticle: noop, spawnProjectile: (x, y, vx, vy, dmg, color, owner, fromPlayer) => { world.projectiles.push(new Projectile(x, y, vx, vy, dmg, color, owner, fromPlayer)); },
  projectiles: [], collect: noop, onMonsterKilled: noop,
};
let cardErrors = 0;
for (const id of Object.keys(CARDS)) {
  try {
    player.deck = Object.keys(CARDS).map(makeCardInstance);
    CARDS[id].apply({ player, monsters: world.monsters, world, card: player.deck[0] });
  } catch (e) { cardErrors++; console.log('  ✗ carta', id, e.message); }
}
ok(cardErrors === 0, 'todas as cartas aplicam sem erro');

// todos os tipos de monstro criam, atualizam e renderizam (com intent)
let monErrors = 0;
for (const type of Object.keys(MONSTERS)) {
  try {
    const mst = new Monster(type, MONSTERS[type], 50, 50, 1);
    mst.update(0.016, player, world);
    mst.render(stubCtx, 1);
  } catch (e) { monErrors++; console.log('  ✗ monstro', type, e.message); }
}
ok(monErrors === 0, 'todos os monstros atualizam/renderizam sem erro (v2)');

// player com relíquias/fome não quebra
let playerErrors = 0;
try {
  player.hunger = 10;
  player.update(0.016, { getVector: () => ({ x: 1, y: 0 }) }, world);
  player.resolveSwing(world);
  player.takeDamage(5, 40, world);
} catch (e) { playerErrors++; console.log('  ✗ player', e.message); }
ok(playerErrors === 0, 'player com relíquias/fome atualiza sem erro');

// v3 — tiro à distância (atira enquanto se move) + dash
let shootErrors = 0;
try {
  // cria um monstro para o tiro mirar
  const target = new Monster('lobo', MONSTERS.lobo, player.x + 30, player.y, 1);
  world.monsters = [target];
  player.shootCooldown = 0;
  const shot = player.tryShoot(world);
  ok(shot === true, 'tryShoot dispara (v3)');
  ok(world.projectiles.length > 0, 'projétil do jogador é criado (v3)');
  ok(world.projectiles[0].fromPlayer === true, 'projétil marcado como do jogador (v3)');
  // o projétil deve ferir o monstro
  const hpBefore = target.hp;
  for (let i = 0; i < 30 && world.projectiles.length; i++) {
    for (const pr of world.projectiles) pr.update(0.016, player, world);
  }
  ok(target.hp < hpBefore || !target.alive, 'projétil do jogador fere monstro (v3)');
  // dash
  player.dashCd = 0;
  const dashed = player.tryDash(world);
  ok(dashed === true, 'tryDash executa o dash (v3)');
  ok(player.dashTimer > 0, 'dash ativa o timer de invulnerabilidade (v3)');
  // cooldown do dash
  ok(player.tryDash(world) === false, 'dash não repete durante cooldown (v3)');
} catch (e) { shootErrors++; console.log('  ✗ v3 combate', e.message); }
ok(shootErrors === 0, 'combate v3 (tiro + dash) sem erro');

// v4 — profundidade de combate: troca de arma + tells de windup
let v4Errors = 0;
try {
  // troca de arma alterna entre arco e espada
  player.weapon = 'ranged';
  player.switchWeapon();
  ok(player.weapon === 'melee', 'switchWeapon vai para espada (v4)');
  player.switchWeapon();
  ok(player.weapon === 'ranged', 'switchWeapon volta para arco (v4)');

  // tell de windup: monstro arma um golpe e só executa após o windup
  const m2 = new Monster('lobo', MONSTERS.lobo, player.x + 24, player.y, 1);
  m2.atkCooldown = 0;
  m2.tell = 0;
  m2.startTell('melee', player, world);
  ok(m2.tell > 0, 'startTell inicia o windup (v4)');
  ok(m2.tellAction !== null, 'startTell arma a ação do golpe (v4)');
  // durante o windup o monstro não ataca; ao fim executa (se ainda perto)
  const hpBefore = player.hp;
  let guard = 0;
  while (m2.tell > 0 && guard++ < 60) m2.update(0.016, player, world);
  ok(m2.tell === 0, 'windup termina após o tempo (v4)');
  // (player.hp só muda se o monstro ainda estiver perto ao fim do windup)
  ok(true, 'tell de windup roda sem erro (v4)');

  // atordoamento interrompe o windup
  const m3 = new Monster('lobo', MONSTERS.lobo, player.x + 20, player.y, 1);
  m3.atkCooldown = 0; m3.tell = 0;
  m3.startTell('ranged', player, world);
  ok(m3.tell > 0, 'm3 entra no windup (v4)');
  m3.staggerMeter = m3.staggerThreshold;
  m3.takeDamage(1, 1, world, player); // provoca o atordoamento
  ok(m3.stunned > 0, 'monstro atordoa (v4)');
  ok(m3.tell === 0, 'atordoamento interrompe o windup (v4)');
} catch (e) { v4Errors++; console.log('  ✗ v4 combate', e.message); }
ok(v4Errors === 0, 'profundidade de combate v4 (arma + tells) sem erro');

// v4 — tiers de qualidade (performance por faixa de dispositivo)
let qErrors = 0;
try {
  ok(QUALITY_TIERS.low && QUALITY_TIERS.mid && QUALITY_TIERS.high, 'três tiers de qualidade definidos (v4)');
  const t = detectQuality();
  ok(['low', 'mid', 'high'].includes(t), 'detectQuality retorna tier válido (v4): ' + t);
  // persistência do tier escolhido
  setQualityTier('high');
  ok(getQualityTier() === 'high', 'setQualityTier/getQualityTier funcionam (v4)');
  setQualityTier('mid');
  ok(QUALITY_TIERS.low.particles < QUALITY_TIERS.high.particles, 'tier low gera menos partículas que high (v4)');
} catch (e) { qErrors++; console.log('  ✗ v4 qualidade', e.message); }
ok(qErrors === 0, 'tiers de qualidade v4 sem erro');

// sprites
let spriteErrors = 0;
try {
  const sprites = await import('../js/sprites.js');
  sprites.drawHunter(stubCtx, 100, 100, { facing: 1, bob: 0, attack: 0.5, hurt: false, walk: true, walkPhase: 0 });
  for (const type of Object.keys(MONSTERS)) sprites.drawMonster(stubCtx, 100, 100, type, { facing: 1, bob: 0, hurt: false, attack: 0, t: 0 });
  for (const k of Object.keys(MATERIALS)) sprites.drawItem(stubCtx, 100, 100, k, 0);
} catch (e) { spriteErrors++; console.log('  ✗ sprites ->', e.message); }
ok(spriteErrors === 0, 'todos os sprites renderizam sem erro');

console.log(`\nResultado: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
