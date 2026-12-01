// ============================================================
//  Aldenmoor: A Caçada v2 — Telas
//  Splash, Acampamento (hub + instalações + conquistas), Caçada
//  (mapa com ramificações + eventos + relíquias), Game Over, Ajuda.
// ============================================================

import { VW, VH, ARENA, BIOMES, state, saveSave, resetSave, rng, rand, randInt, choice, shuffle, clamp, lerp, SURVIVAL, ACHIEVEMENTS, QUALITY_TIERS, setQualityTier } from './core.js';
import * as SFX from './audio.js';
import { createJoystick } from './input.js';
import { Player, Monster, Projectile, Pickup, Particle, FloatText } from './entities.js';
import { CARDS, MONSTERS, CRAFTS, canCraft, doCraft, draftOptions, makeCardInstance, buildStarterDeck, FACILITIES, upgradeFacility, canUpgradeFacility, facilityLevel, facilityCost, generateMap, waveForNode, upgradeCard, mergeCards, checkAchievements } from './systems.js';
import { RELICS, relicOptions, applyRelic } from './relics.js';
import { drawHunter, drawMonster, drawItem, shadow } from './sprites.js';

// ---------- Helper DOM ----------
function el(tag, cls, style) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (style) e.setAttribute('style', style);
  return e;
}

const MATERIAL_LABEL = { osso: '🦴', pelo: '🟤', essência: '💧', cristal: '💎', carne: '🥩', medo: '🔮' };
// v4 — labels dos tiers de qualidade (entrada → topo de linha)
const QUALITY_LABEL = { low: 'BAIXA', mid: 'MÉDIA', high: 'ALTA' };

// v4 — helpers de cor para perspectiva atmosférica (desesaturar/clarear
// camadas distantes misturando com a cor do céu).
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const r = Math.round(lerp(A[0], B[0], t));
  const g = Math.round(lerp(A[1], B[1], t));
  const bl = Math.round(lerp(A[2], B[2], t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

// ============================================================
//  SPLASH / MENU PRINCIPAL
//  Layout horizontal de jogo: logo à esquerda, estatísticas e botões
//  essenciais à direita. Nenhum botão empilhado.
// ============================================================
export class SplashScreen {
  constructor(game) { this.game = game; }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;
    const achCount = Object.keys(m.achievements).length;
    const wrap = el('div', 'menu');
    wrap.innerHTML = `
      <div class="menu-left">
        <div class="sp-logo">
          <div class="sp-sword">⚔</div>
          <div class="sp-title">ALDENMOOR</div>
          <div class="sp-sub">A CAÇADA · v3</div>
          <div class="sp-line"></div>
          <div class="sp-tag">Caça de monstros · Roguelike · Deckbuilding · Relíquias · Sobrevivência</div>
          <div class="sp-note">100% offline · mobile landscape</div>
        </div>
      </div>
      <div class="menu-right">
        <div class="menu-stats">
          <div class="ms-item"><span class="ms-ico">🪙</span><span class="ms-val">${m.gold}</span><span class="ms-lab">ouro</span></div>
          <div class="ms-item"><span class="ms-ico">⚔</span><span class="ms-val">${m.totalKills}</span><span class="ms-lab">abates</span></div>
          <div class="ms-item"><span class="ms-ico">🏆</span><span class="ms-val">${m.bestRun}</span><span class="ms-lab">melhor</span></div>
          <div class="ms-item"><span class="ms-ico">🎖</span><span class="ms-val">${achCount}</span><span class="ms-lab">/${ACHIEVEMENTS.length}</span></div>
        </div>
        <div class="menu-buttons">
          <button class="menu-btn primary" data-act="start">▶ CAÇAR</button>
          <button class="menu-btn" data-act="help">COMO JOGAR</button>
          <button class="menu-btn" data-act="ach">CONQUISTAS</button>
          <div class="menu-row">
            <button class="menu-toggle" data-act="sfx">EFETOS ${m.settings.sfx ? 'ON' : 'OFF'}</button>
            <button class="menu-toggle" data-act="music">MÚSICA ${m.settings.music ? 'ON' : 'OFF'}</button>
            <button class="menu-toggle" data-act="quality">QUALIDADE ${QUALITY_LABEL[this.game.quality]}</button>
            <button class="menu-toggle" data-act="reset">RESET</button>
          </div>
        </div>
      </div>`;
    root.appendChild(wrap);
    wrap.querySelectorAll('[data-act]').forEach(b => {
      b.addEventListener('click', () => {
        SFX.resumeAudio(); SFX.sfx.click();
        const act = b.dataset.act;
        if (act === 'start') this.game.goto(new CampScreen(this.game));
        else if (act === 'help') this.game.goto(new HelpScreen(this.game));
        else if (act === 'ach') this.game.goto(new AchievementsScreen(this.game));
        else if (act === 'sfx') {
          m.settings.sfx = !m.settings.sfx;
          SFX.setSfxEnabled(m.settings.sfx);
          saveSave(); this.enter();
        } else if (act === 'music') {
          m.settings.music = !m.settings.music;
          if (m.settings.music) SFX.startMusic(); else SFX.stopMusic();
          saveSave(); this.enter();
        } else if (act === 'quality') {
          // v4 — cicla o tier de qualidade e aplica ao Game em tempo real
          const order = ['low', 'mid', 'high'];
          const cur = this.game.quality;
          const next = order[(order.indexOf(cur) + 1) % order.length];
          this.game.quality = next;
          this.game.qPreset = QUALITY_TIERS[next];
          setQualityTier(next);
          SFX.sfx.click();
          this.enter();
        } else if (act === 'reset') {
          if (confirm('Apagar toda a progressão (ouro, materiais, conquistas)?')) {
            resetSave(); SFX.sfx.hurt(); this.enter();
          }
        }
      });
    });
    SFX.startMusic();
  }
  exit() { SFX.stopMusic(); }
  update() {}
  render() {}
}

// ============================================================
//  CONQUISTAS
// ============================================================
export class AchievementsScreen {
  constructor(game) { this.game = game; }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;
    const wrap = el('div', 'panel');
    wrap.innerHTML = `<h2>CONQUISTAS</h2><div class="ach-grid"></div>
      <button class="sp-btn primary" data-act="back">VOLTAR</button>`;
    const grid = wrap.querySelector('.ach-grid');
    ACHIEVEMENTS.forEach(a => {
      const got = m.achievements[a.id];
      const item = el('div', 'ach-card' + (got ? ' got' : ''));
      item.innerHTML = `<span class="ac-ico">${got ? '🎖' : '🔒'}</span>
        <div class="ac-body"><div class="ac-name">${a.name}</div><div class="ac-desc">${a.desc}</div></div>`;
      grid.appendChild(item);
    });
    root.appendChild(wrap);
    wrap.querySelector('[data-act="back"]').addEventListener('click', () => { SFX.sfx.click(); this.game.goto(new SplashScreen(this.game)); });
  }
  exit() {}
  update() {}
  render() {}
}

// ============================================================
//  AJUDA
// ============================================================
export class HelpScreen {
  constructor(game) { this.game = game; }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const wrap = el('div', 'panel');
    wrap.innerHTML = `
      <h2>COMO JOGAR (v2)</h2>
      <div class="help-grid">
        <p><b>A Caçada</b> funde 5 camadas: <i>Monster Hunter</i> (caça, materiais, craft, chefes), <i>Roguelike</i> (mapa com ramificações, morte permanente, progressão entre runs), <i>Deckbuilding</i> (cartas de habilidade + upgrade/merge), <i>Relíquias</i> (artefatos passivos que mudam as regras, estilo Slay the Spire/Balatro) e <i>Sobrevivência</i> (fome, acampamento com instalações).</p>
        <p><b>O Mapa:</b> após cada combate você escolhe o próximo nó — <b>Combate</b>, <b>Elite</b> (mais difícil, dá Relíquia), <b>Boutique</b> (compra/remove cartas, poção), <b>Descanso</b> (cura ou upgrade de carta), <b>Santuário</b> (evento aleatório) e, no final, o <b>Chefe</b>.</p>
        <p><b>Controles:</b> joystick à esquerda para mover. <b>TIRO</b> (segure) atira com o arco — você pode <b>atirar enquanto se move</b>, recuando e kiting. <b>ESQ</b> faz um dash rápido com invulnerabilidade. Os cartões à direita são habilidades — toque para usá-los. <b>🧪</b> usa poção.</p>
        <p><b>Telegrafe de intenção:</b> cada monstro mostra o que fará a seguir (▼ ataque, ● tiro, ◀▶ carga). Planeje seus golpes.</p>
        <p><b>Fome:</b> a fome diminui durante a caçada. Abaixo do limiar, seu dano cai pela metade. Coma <b>carne</b> (picada no chão) para restaurar fome e PV. Relíquias e a Cozinha ajudam.</p>
        <p><b>Relíquias:</b> colhidas em elites, chefes e santuários. Cada uma altera suas regras pela run (dano, velocidade, escudo, lifesteal, eco, espinhos…).</p>
        <p><b>Campamento:</b> entre caçadas, use materiais e ouro para <b>instalações</b> (Forja, Fortaleza, Cozinha, Alquimia) e <b>crafting</b>. Há também o modo <b>Sem Fim</b>.</p>
      </div>
      <button class="sp-btn primary" data-act="back">VOLTAR</button>`;
    root.appendChild(wrap);
    wrap.querySelector('[data-act="back"]').addEventListener('click', () => { SFX.sfx.click(); this.game.goto(new SplashScreen(this.game)); });
  }
  exit() {}
  update() {}
  render() {}
}

// ============================================================
//  ACAMPAMENTO (hub — entre runs)
// ============================================================
export class CampScreen {
  constructor(game) { this.game = game; }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;

    const wrap = el('div', 'camp');
    wrap.innerHTML = `
      <div class="camp-top">
        <h1>ACAMPAMENTO</h1>
        <div class="camp-stats">
          <span class="cs">🪙 <b>${m.gold}</b> ouro</span>
          <span class="cs">⚔ <b>${m.totalKills}</b> abates</span>
          <span class="cs">🏆 melhor: <b>${m.bestRun}</b></span>
          <span class="cs">🎖 <b>${Object.keys(m.achievements).length}</b>/${ACHIEVEMENTS.length}</span>
        </div>
      </div>
      <div class="camp-body">
        <div class="camp-col">
          <h3>EXPLORAÇÃO</h3>
          <div class="biome-list"></div>
          <button class="sp-btn endless-btn" data-act="endless">CAÇADA SEM FIM ▶</button>
        </div>
        <div class="camp-col">
          <h3>INSTALAÇÕES</h3>
          <div class="facility-list"></div>
        </div>
        <div class="camp-col">
          <h3>FABRICAÇÃO / CONQUISTAS</h3>
          <div class="craft-list"></div>
          <div class="ach-list"></div>
        </div>
      </div>
      <div class="camp-foot">
        <button class="sp-btn" data-act="home">MENU PRINCIPAL</button>
      </div>`;
    root.appendChild(wrap);

    // biomes
    const biomeList = wrap.querySelector('.biome-list');
    BIOMES.forEach((b) => {
      const card = el('div', 'biome-card');
      card.innerHTML = `<div class="bc-name">${b.name}</div>
        <div class="bc-info">Ondas difíceis · chefe: ${MONSTERS[b.boss].name}</div>`;
      card.style.borderColor = b.palette.accent;
      card.addEventListener('click', () => { SFX.sfx.click(); this.game.goto(new HuntScreen(this.game, b.id, false)); });
      biomeList.appendChild(card);
    });

    // endless
    wrap.querySelector('[data-act="endless"]').addEventListener('click', () => {
      SFX.sfx.click();
      this.game.goto(new HuntScreen(this.game, 'ruinas', true));
    });

    // instalações
    const facList = wrap.querySelector('.facility-list');
    FACILITIES.forEach(f => {
      const lvl = facilityLevel(m, f.id);
      const can = canUpgradeFacility(m, f.id);
      const cost = facilityCost(m, f.id);
      const item = el('div', 'facility-item' + (can ? '' : (lvl >= f.max ? ' maxed' : ' disabled')));
      const costHtml = Object.entries(cost).map(([k, v]) => {
        const label = k === 'ouro' ? '🪙' : (MATERIAL_LABEL[k] || k);
        const have = k === 'ouro' ? m.gold : (m.materials[k] || 0);
        return `<span class="${have >= v ? '' : 'lack'}">${label} ${v}</span>`;
      }).join(' ');
      item.innerHTML = `<div class="fi-name">${f.name} <span class="lvl">${'★'.repeat(lvl)}${'☆'.repeat(f.max - lvl)}</span></div>
        <div class="fi-desc">${f.desc}</div>
        <div class="ci-cost">${costHtml}</div>`;
      item.addEventListener('click', () => {
        if (!can) { SFX.sfx.hurt(); return; }
        upgradeFacility(m, f.id);
        SFX.sfx.craft(); saveSave(); this.enter();
      });
      facList.appendChild(item);
    });

    // crafting
    const craftList = wrap.querySelector('.craft-list');
    CRAFTS.forEach(r => {
      const can = canCraft(m, r);
      const item = el('div', 'craft-item' + (can ? '' : ' disabled'));
      const costHtml = Object.entries(r.cost).map(([k, v]) => {
        const label = k === 'ouro' ? '🪙' : (MATERIAL_LABEL[k] || k);
        const have = k === 'ouro' ? m.gold : (m.materials[k] || 0);
        return `<span class="${have >= v ? '' : 'lack'}">${label} ${v}</span>`;
      }).join(' ');
      item.innerHTML = `<div class="ci-name">${r.name}</div><div class="ci-desc">${r.desc}</div><div class="ci-cost">${costHtml}</div>`;
      item.addEventListener('click', () => {
        if (!canCraft(m, r)) { SFX.sfx.hurt(); return; }
        doCraft(m, r); SFX.sfx.craft(); saveSave(); this.enter();
      });
      craftList.appendChild(item);
    });

    // conquistas
    const achList = wrap.querySelector('.ach-list');
    ACHIEVEMENTS.forEach(a => {
      const got = m.achievements[a.id];
      const item = el('div', 'ach-item' + (got ? ' got' : ''));
      item.innerHTML = `<span class="ai-ico">${got ? '🎖' : '🔒'}</span><span class="ai-name">${a.name}</span><span class="ai-desc">${a.desc}</span>`;
      achList.appendChild(item);
    });

    wrap.querySelector('[data-act="home"]').addEventListener('click', () => { SFX.sfx.click(); this.game.goto(new SplashScreen(this.game)); });
  }
  exit() {}
  update() {}
  render() {}
}

// ============================================================
//  CAÇADA (run principal — mapa + combate + eventos + relíquias)
// ============================================================
export class HuntScreen {
  constructor(game, biomeId, endless = false) {
    this.game = game;
    this.biomeId = biomeId;
    this.endless = endless;
    this.biome = BIOMES.find(b => b.id === biomeId);
  }

  enter() {
    SFX.resumeAudio();
    this.game.setContextFps('combat'); // combate: 60 FPS
    const m = state.meta;
    this.t = 0;
    this.phase = 'intro';     // intro | map | fight | dead | victory
    this.introTimer = 1.4;

    this.run = {
      deck: buildStarterDeck(m),
      potions: m.potions || 0,
      gold: 0,
      materials: { osso: 0, pelo: 0, essência: 0, cristal: 0, carne: 0, medo: 0 },
      kills: 0,
      elitesKilled: 0,
    };
    m.potions = 0;

    // mapa (rastejamento)
    this.mapFloors = generateMap(this.biomeId, this.endless);
    this.floorIndex = 0;

    this.monsters = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floats = [];
    this.awaitingChoice = false;

    this.player = new Player(m, this.run);
    this.decor = this.makeDecor();
    this.buildWorld(); // v4 — objeto de mundo estável (sem alocação por frame)

    // DOM
    const root = this.game.uiRoot;
    root.innerHTML = '';
    this.hud = el('div', 'hud');
    this.hud.innerHTML = `
      <div class="hud-tl">
        <div class="bar hp"><div class="bar-fill" id="hp-fill"></div><span class="bar-label" id="hp-label"></span></div>
        <div class="bar sta"><div class="bar-fill" id="sta-fill"></div><span class="bar-label">Fome</span></div>
      </div>
      <div class="hud-tc">
        <div id="biome-name"></div>
        <div id="encounter-info"></div>
      </div>
      <div class="hud-tr">
        <div class="gold" id="gold-amt">🪙 0</div>
        <div class="relic-badge" id="relic-badge"></div>
        <button class="icon-btn" id="potion-btn">🧪<span class="badge" id="potion-count">0</span></button>
      </div>
      <div class="hud-combo" id="combo-badge"></div>`;
    root.appendChild(this.hud);

    this.controls = el('div', 'controls');
    this.joystick = createJoystick(this.controls, { baseR: 44, knobR: 19 });
    this.attackBtn = this.makeButton('TIRO', 'attack-btn', 'bottom:36px;right:8px;', true);
    this.controls.appendChild(this.attackBtn);
    this.dashBtn = this.makeButton('ESQ', 'dash-btn', 'bottom:118px;right:16px;', false);
    this.controls.appendChild(this.dashBtn);
    // v4 — TROCA DE ARMA (Arco ⇄ Espada): botão no polegar esquerdo
    this.weaponBtn = this.makeButton('⚔ ESP', 'weapon-btn', 'bottom:36px;left:120px;', false);
    this.controls.appendChild(this.weaponBtn);
    this.cardRow = el('div', 'card-row');
    this.controls.appendChild(this.cardRow);
    root.appendChild(this.controls);

    this.buildCardButtons();
    this.wireButtons();
    this.showIntro = true;
  }

  exit() {
    if (this.joystick) this.joystick.destroy();
    SFX.stopMusic();
  }

  makeDecor() {
    const arr = [];
    const r = rng;
    const n = randInt(8, 14);
    for (let i = 0; i < n; i++) {
      arr.push({ x: rand(ARENA.x + 10, ARENA.x + ARENA.w - 10), y: rand(ARENA.y + 14, ARENA.y + ARENA.h - 6), s: rand(0.6, 1.3), k: Math.floor(r() * 3) });
    }
    const specks = [];
    for (let i = 0; i < 60; i++) specks.push({ x: rand(ARENA.x, ARENA.x + ARENA.w), y: rand(ARENA.y, ARENA.y + ARENA.h), c: r() });
    // elementos de fundo distantes (parallax)
    const far = [];
    for (let i = 0; i < 6; i++) {
      far.push({ x: rand(ARENA.x, ARENA.x + ARENA.w), y: rand(ARENA.y - 18, ARENA.y - 4), w: rand(10, 22), h: rand(4, 9) });
    }
    // v4 — CUMBRES DE PROFUNDIDADE (parallax atmosférico: 3 camadas)
    // A camada mais distante é mais clara/desesaturada; a mais próxima é
    // escura e saturada. Isso confere profundidade sem scroll de câmera.
    const ridge = (baseY, amp, step) => {
      const pts = [];
      for (let x = ARENA.x - 6; x <= ARENA.x + ARENA.w + 6; x += step) {
        pts.push({ x, y: baseY - r() * amp });
      }
      return pts;
    };
    const farRidge = ridge(ARENA.y + 2, 16, 16);
    const midRidge = ridge(ARENA.y + 8, 11, 11);
    const nearRidge = ridge(ARENA.y + 14, 7, 8);
    // motes de poeira/partículas atmosféricas (vida no fundo)
    const motes = [];
    for (let i = 0; i < 26; i++) {
      motes.push({ x: rand(ARENA.x, ARENA.x + ARENA.w), y: rand(ARENA.y - 10, ARENA.y + ARENA.h), s: rand(0.4, 1.4), ph: r() * 6.28, sp: rand(4, 14) });
    }
    return { arr, specks, far, farRidge, midRidge, nearRidge, motes };
  }

  makeButton(label, cls, style, big) {
    const b = el('button', cls, style);
    b.textContent = label;
    if (big) b.classList.add('big');
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('active'); });
    b.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.remove('active'); });
    b.addEventListener('pointercancel', () => b.classList.remove('active'));
    b.addEventListener('pointerleave', () => b.classList.remove('active'));
    return b;
  }

  buildCardButtons() {
    this.cardRow.innerHTML = '';
    this.cardBtns = [];
    this.run.deck.forEach((c, i) => {
      const def = CARDS[c.id];
      const b = el('button', 'card-btn');
      b.innerHTML = `<span class="cb-name">${def.name}${c.level > 1 ? '<i class="cb-lvl">' + c.level + '</i>' : ''}</span><span class="cb-cd" data-cd="${i}"></span>`;
      b.style.pointerEvents = 'auto';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.useCard(i); });
      this.cardRow.appendChild(b);
      this.cardBtns.push(b);
    });
  }

  wireButtons() {
    this.attackHeld = false;
    this.attackBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.attackHeld = true; this.attackBtn.classList.add('active'); });
    const stopAttack = () => { this.attackHeld = false; this.attackBtn.classList.remove('active'); };
    this.attackBtn.addEventListener('pointerup', stopAttack);
    this.attackBtn.addEventListener('pointercancel', stopAttack);
    this.attackBtn.addEventListener('pointerleave', stopAttack);

    // v3 — dash/esquiva (toque único)
    this.dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.player.alive) this.player.tryDash(this.world); });

    // v4 — troca de arma (Arco ⇄ Espada)
    this.weaponBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.player.alive) this.player.switchWeapon(); this.refreshWeaponBtn(); });

    this.potionBtn = this.hud.querySelector('#potion-btn');
    this.potionCountEl = this.hud.querySelector('#potion-count');
    this.potionBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.usePotion(); });
  }

  // v4 — atualiza o rótulo do botão de troca de arma conforme a arma atual
  refreshWeaponBtn() {
    if (!this.weaponBtn) return;
    this.weaponBtn.textContent = this.player.weapon === 'ranged' ? '⚔ ARCO' : '⚔ ESPADA';
    this.weaponBtn.classList.toggle('active', this.player.weapon === 'melee');
  }

  // ---------- mundo helpers ----------
  // v4 — objeto de mundo ESTÁVEL (sem alocação por frame). Antes era um
  // getter que criava um novo objeto a cada acesso; agora é criado uma vez
  // em enter() e só o campo `monsters` é atualizado por frame (referência).
  buildWorld() {
    const g = this.game;
    const self = this;
    this.world = {
      monsters: this.monsters,
      sfx: (n) => { if (SFX.sfx[n]) SFX.sfx[n](); },
      float: (x, y, text, color) => self.floats.push(new FloatText(x, y, text, color)),
      spawnHit: (x, y, color) => self.spawnBurst(x, y, color, 5),
      spawnBurst: (x, y, color, n) => self.spawnBurst(x, y, color, n),
      addParticle: (x, y, vx, vy, color, life, size) => self.particles.push(new Particle(x, y, vx, vy, color, life, size)),
      spawnProjectile: (x, y, vx, vy, dmg, color, owner, fromPlayer) => self.projectiles.push(new Projectile(x, y, vx, vy, dmg, color, owner, fromPlayer)),
      collect: (p, player) => self.collect(p, player),
      onMonsterKilled: (m, attacker) => self.onMonsterKilled(m, attacker),
      // v4 — JUICE: encaminha para o Game (shake / hit-stop / slow-motion / flash)
      shake: (a) => g.shake(a),
      hitStop: (s) => g.hitStop(s),
      slowMotion: (sc, sec) => g.slowMotion(sc, sec),
      flash: (c, a) => g.flash(c, a),
    };
  }

  spawnBurst(x, y, color, n) {
    // v4 — escala pelo tier de qualidade (dispositivos de entrada geram menos)
    const q = (this.game.qPreset && this.game.qPreset.particles) ? this.game.qPreset.particles : 1;
    const count = Math.max(1, Math.round(n * q));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(40, 120);
      this.particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, color, rand(0.3, 0.7), 1 + Math.floor(Math.random() * 2)));
    }
  }

  useCard(i) {
    if (this.phase !== 'fight') return;
    const c = this.run.deck[i];
    if (!c) return;
    if (c.cd > 0) { SFX.sfx.hurt(); return; }
    const def = CARDS[c.id];
    const p = this.player;
    const ctx = { player: p, monsters: this.monsters, world: this.world, card: c };
    // upgrade de carta: +50% de dano por nível (cartas de dano usam player.dmg)
    const levelBoost = (c.level > 1) ? 0.5 * (c.level - 1) : 0;
    const prevDmg = p.buffs.dmg;
    if (levelBoost) p.buffs.dmg += levelBoost;
    def.apply(ctx);
    if (levelBoost) p.buffs.dmg = prevDmg;
    // relíquia Eco: a cada 3ª carta, o efeito se repete
    if (p.relicEcho) {
      p.relicEchoCount++;
      if (p.relicEchoCount % 3 === 0) {
        if (levelBoost) p.buffs.dmg += levelBoost;
        def.apply(ctx);
        if (levelBoost) p.buffs.dmg = prevDmg;
        this.floats.push(new FloatText(p.x, p.y - 16, 'ECO!', '#7fd0ff'));
      }
    }
    c.cd = c.cdMax;
    SFX.sfx.card();
  }

  usePotion() {
    if (this.run.potions <= 0) { SFX.sfx.hurt(); return; }
    this.run.potions--;
    this.player.heal(this.player.potionHeal, this.world);
    SFX.sfx.potion();
    this.spawnBurst(this.player.x, this.player.y, '#5aff8a', 12);
  }

  // ---------- mapa / ondas ----------
  startNode(node) {
    // prepara o combate a partir de um nó do mapa
    this.phase = 'fight';
    this._currentNode = node;
    if (node.kind === 'boss') {
      this.waveSpawnQueue = [{ type: this.biome.boss, scale: 1 + this.floorIndex * 0.15 }];
      SFX.sfx.boss();
      this.floats.push(new FloatText(VW / 2, VH / 2 - 20, 'CHEFE!', '#ff5a4a'));
    } else {
      const elite = node.kind === 'elite';
      const wf = waveForNode(this.biomeId, this.floorIndex, node.scale || 1, elite);
      this.waveSpawnQueue = wf.monsters.map(type => ({ type, scale: wf.scale, elite }));
      SFX.sfx.spawn();
    }
    // relíquia Escudo no início de cada onda
    if (this.player.relicShield) this.player.buffs.shield += 15;
    this.spawnTimer = 0.4;
  }

  spawnMonster(type, scale, elite) {
    const side = Math.floor(Math.random() * 4);
    const m = 20;
    let x, y;
    if (side === 0) { x = ARENA.x + m; y = rand(ARENA.y + m, ARENA.y + ARENA.h - m); }
    else if (side === 1) { x = ARENA.x + ARENA.w - m; y = rand(ARENA.y + m, ARENA.y + ARENA.h - m); }
    else if (side === 2) { x = rand(ARENA.x + m, ARENA.x + ARENA.w - m); y = ARENA.y + m; }
    else { x = rand(ARENA.x + m, ARENA.x + ARENA.w - m); y = ARENA.y + ARENA.h - m; }
    const def = MONSTERS[type];
    const mon = new Monster(type, def, x, y, scale);
    mon.elite = !!elite;
    this.monsters.push(mon);
    SFX.sfx.spawn();
  }

  onMonsterKilled(m, attacker) {
    this.run.kills++;
    state.meta.totalKills++;
    if (m.elite) { this.run.elitesKilled++; state.meta.eliteKills++; }
    if (m.type === 'dragãoAncião') this._killedBossAncient = true;
    SFX.sfx.kill();
    // v4 — JUICE de morte: slow-motion + shake forte + flash + partículas
    const big = m.def.boss ? 1.0 : 0.45;
    this.game.slowMotion(0.35, 0.35);
    this.game.shake(big);
    this.game.flash('#ffffff', 0.25);
    this.spawnBurst(m.x, m.y, m.def.color, m.def.boss ? 32 : 16);
    const drops = m.def.drops;
    const multiplier = this.player.relicLuck ? 2 : 1;
    for (const [kind, qty] of Object.entries(drops)) {
      for (let i = 0; i < qty * multiplier; i++) {
        this.pickups.push(new Pickup(m.x + rand(-6, 6), m.y + rand(-6, 6), kind, 1));
      }
    }
  }

  collect(p, player) {
    if (p.kind === 'ouro') {
      const val = p.value * (player.relicGold ? 1.5 : 1);
      this.run.gold += val;
      this.floats.push(new FloatText(p.x, p.y, '+' + Math.round(val) + '🪙', '#ffd840'));
    } else if (p.kind === 'poção') {
      this.run.potions++;
      this.floats.push(new FloatText(p.x, p.y, '+POÇÃO', '#5aff8a'));
    } else if (p.kind === 'carne') {
      // sobrevivência: comer restaura fome + PV
      player.hunger = Math.min(100, player.hunger + SURVIVAL.eatMeatHunger);
      player.hp = Math.min(player.maxHp, player.hp + SURVIVAL.eatMeatHeal);
      this.floats.push(new FloatText(p.x, p.y, '+FOME/PV', '#ff9a4a'));
    } else {
      this.run.materials[p.kind] = (this.run.materials[p.kind] || 0) + p.value;
      const lbl = MATERIAL_LABEL[p.kind] || p.kind;
      this.floats.push(new FloatText(p.x, p.y, '+' + lbl, '#ffe070'));
    }
    SFX.sfx.pickup();
  }

  // ---------- update ----------
  update(dt) {
    this.t += dt;
    for (const p of this.particles) p.update(dt);
    for (const f of this.floats) f.update(dt);
    this.particles = this.particles.filter(p => p.alive);
    this.floats = this.floats.filter(f => f.alive);

    if (this.phase === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0) { this.phase = 'map'; this.openMapChoice(); }
      if (this.player.alive) { this.player.update(dt, this.joystick, this.world); }
      this.updateHUD();
      return;
    }

    if (this.phase === 'map' || this.phase === 'victory' || this.phase === 'dead') return;

    // spawn
    if (this.waveSpawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.waveSpawnQueue.shift();
        this.spawnMonster(next.type, next.scale, next.elite);
        this.spawnTimer = rand(0.3, 0.7);
      }
    }

    if (this.player.alive) {
      this.player.update(dt, this.joystick, this.world);
      // v3 — TIRO: segurando o botão, dispara repetidamente (atira enquanto se move)
      // v4 — TIRO é contextual: Arco = tiro à distância; Espada = golpe
      if (this.attackHeld) {
        if (this.player.weapon === 'melee') this.player.tryAttack(this.world);
        else this.player.tryShoot(this.world);
      }
      this.player.resolveSwing(this.world);
    }
    // v4 — renova a referência de monstros no world estável (sem alocação)
    this.world.monsters = this.monsters;
    for (const m of this.monsters) m.update(dt, this.player, this.world);
    for (const p of this.projectiles) p.update(dt, this.player, this.world);
    for (const p of this.pickups) p.update(dt, this.player, this.world);
    this.monsters = this.monsters.filter(m => m.alive);
    this.projectiles = this.projectiles.filter(p => p.alive);
    this.pickups = this.pickups.filter(p => p.alive);

    if (!this.player.alive && this.phase === 'fight') {
      this.phase = 'dead';
      setTimeout(() => this.finishRun(false), 900);
      this.updateHUD();
      return;
    }

    if (this.phase === 'fight' && this.waveSpawnQueue.length === 0 && this.monsters.length === 0) {
      this.onCombatCleared();
    }

    this.updateHUD();
  }

  onCombatCleared() {
    const node = this._currentNode;
    this.floorIndex++;
    // recompensa de relíquia: elite ou chefe
    if (node && (node.kind === 'elite' || node.kind === 'boss')) {
      this.openRelicPicker(node.kind === 'boss');
      this.phase = 'relic';
    } else {
      this.phase = 'map';
      this.openMapChoice();
    }
  }

  // ---------- mapa (escolha de nó) ----------
  openMapChoice() {
    const floor = this.mapFloors[this.floorIndex];
    if (!floor) {
      // fim do mapa
      if (this.endless) {
        // caçada sem fim: regera mapa mais difícil e continua
        this.floorIndex = 0;
        this.mapFloors = generateMap(this.biomeId, true);
        this.run.elitesKilled += 0;
        this.player.buffs.dmg += 0.05; // leve escalada de dificuldade
        this.floats.push(new FloatText(VW / 2, VH / 2, 'RODA SUPERIOR!', '#ff8a3a'));
        SFX.sfx.boss();
        this.openMapChoice();
        return;
      }
      this.phase = 'victory';
      setTimeout(() => this.finishRun(true), 400);
      return;
    }
    if (floor.kind === 'boss') {
      this._currentNode = floor;
      this.startNode(floor);
      return;
    }
    const overlay = el('div', 'overlay map-overlay');
    const opts = floor.options;
    overlay.innerHTML = `
      <div class="map-title">Próximo destino</div>
      <div class="draft-row"></div>
      <div class="draft-hint">Escolha um caminho · andar ${this.floorIndex + 1}/${this.mapFloors.length}</div>`;
    const row = overlay.querySelector('.draft-row');
    // v3 — cada tipo de nó tem ícone, cor e descrição DISTINTOS (não são todos iguais)
    const NODE_STYLE = {
      combate:  { ico: '⚔', name: 'COMBATE',   color: '#e04444', desc: 'Materiais, ouro\n+ experiência' },
      elite:    { ico: '👾', name: 'ELITE',     color: '#b040e0', desc: 'Difícil\nRelíquia garantida' },
      boutique: { ico: '🛒', name: 'BOUTIQUE',  color: '#4aa8e0', desc: 'Compre/remova\ncartas e poções' },
      descanso: { ico: '🔥', name: 'DESCANSO',  color: '#e0a040', desc: 'Cure ou\nupgrade uma carta' },
      santuário:{ ico: '🕯', name: 'SANTUÁRIO', color: '#4ac0a0', desc: 'Evento\naleatório' },
    };
    opts.forEach(kind => {
      const st = NODE_STYLE[kind] || { ico: '•', name: kind.toUpperCase(), color: '#9a8060', desc: '' };
      const card = el('button', 'draft-card node-card');
      card.style.borderColor = st.color;
      card.style.boxShadow = `0 0 12px ${st.color}55, 0 4px 16px rgba(0,0,0,.6)`;
      card.innerHTML = `<div class="dc-ico" style="color:${st.color}">${st.ico}</div>
        <div class="dc-name">${st.name}</div><div class="dc-desc">${st.desc}</div>`;
      card.addEventListener('click', () => {
        SFX.sfx.map();
        overlay.remove();
        const node = { kind, scale: floor.scale };
        this._currentNode = node;
        if (kind === 'boutique') this.openShop();
        else if (kind === 'descanso') this.openRest();
        else if (kind === 'santuário') this.openShrine();
        else this.startNode(node);
      });
      row.appendChild(card);
    });
    this.game.uiRoot.appendChild(overlay);
  }

  // ---------- boutique ----------
  openShop() {
    const m = state.meta;
    const overlay = el('div', 'overlay');
    const offered = draftOptions(3);
    overlay.innerHTML = `
      <div class="map-title">BOUTIQUE</div>
      <div class="shop-row" id="shop-cards"></div>
      <div class="shop-row">
        <button class="draft-card" id="shop-potion">🧪 Poção — 🪙 25</button>
        <button class="draft-card" id="shop-remove">🗑 Remover carta — 🪙 50</button>
      </div>
      <button class="sp-btn" id="shop-exit">VOLTAR AO MAPA</button>`;
    const srow = overlay.querySelector('#shop-cards');
    offered.forEach(id => {
      const def = CARDS[id];
      const card = el('button', 'draft-card');
      card.innerHTML = `<div class="dc-name">${def.name}</div><div class="dc-desc">${def.desc}</div><div class="dc-cost">🪙 75</div>`;
      card.addEventListener('click', () => {
        if (this.run.gold < 75) { SFX.sfx.hurt(); return; }
        this.run.gold -= 75;
        if (this.run.deck.length < 12) this.run.deck.push(makeCardInstance(id));
        this.buildCardButtons();
        SFX.sfx.shop(); overlay.remove(); this.phase = 'map'; this.openMapChoice();
      });
      srow.appendChild(card);
    });
    overlay.querySelector('#shop-potion').addEventListener('click', () => {
      if (this.run.gold < 25) { SFX.sfx.hurt(); return; }
      this.run.gold -= 25; this.run.potions++;
      SFX.sfx.shop(); overlay.remove(); this.phase = 'map'; this.openMapChoice();
    });
    overlay.querySelector('#shop-remove').addEventListener('click', () => {
      if (this.run.gold < 50 || this.run.deck.length <= 3) { SFX.sfx.hurt(); return; }
      this.run.gold -= 50;
      // remove a carta menos útil (a de cd maior que não seja starter)
      const idx = this.run.deck.findIndex(c => !['golpe', 'esquiva', 'cura'].includes(c.id));
      if (idx >= 0) { this.run.deck.splice(idx, 1); this.buildCardButtons(); }
      SFX.sfx.shop(); overlay.remove(); this.phase = 'map'; this.openMapChoice();
    });
    overlay.querySelector('#shop-exit').addEventListener('click', () => { SFX.sfx.click(); overlay.remove(); this.phase = 'map'; this.openMapChoice(); });
    this.game.uiRoot.appendChild(overlay);
  }

  // ---------- descanso ----------
  openRest() {
    const overlay = el('div', 'overlay');
    overlay.innerHTML = `
      <div class="map-title">POINTO DE DESCANSO</div>
      <div class="draft-hint">Escolha: curar ou melhorar uma carta</div>
      <div class="draft-row">
        <button class="draft-card" id="rest-heal"><div class="dc-name">Descansar</div><div class="dc-desc">Restaure 30% da Vida</div></button>
        <button class="draft-card" id="rest-upgrade"><div class="dc-name">Afiar Carta</div><div class="dc-desc">Escolha uma carta para level +1</div></button>
      </div>`;
    overlay.querySelector('#rest-heal').addEventListener('click', () => {
      this.player.heal(this.player.maxHp * 0.3, this.world);
      SFX.sfx.rest(); overlay.remove(); this.phase = 'map'; this.openMapChoice();
    });
    overlay.querySelector('#rest-upgrade').addEventListener('click', () => {
      const upgradable = this.run.deck.map((c, i) => ({ c, i })).filter(x => (x.c.level || 1) < 3);
      if (upgradable.length === 0) { SFX.sfx.hurt(); return; }
      const row = el('div', 'draft-row');
      overlay.querySelector('.draft-row').innerHTML = '';
      overlay.querySelector('.draft-hint').textContent = 'Escolha a carta para upgrade:';
      upgradable.forEach(({ c, i }) => {
        const card = el('button', 'draft-card');
        card.innerHTML = `<div class="dc-name">${CARDS[c.id].name} <span class="lvl">${'★'.repeat(c.level || 1)}</span></div><div class="dc-desc">${CARDS[c.id].desc}</div>`;
        card.addEventListener('click', () => {
          upgradeCard(this.run.deck, i);
          this.buildCardButtons();
          SFX.sfx.merge(); overlay.remove(); this.phase = 'map'; this.openMapChoice();
        });
        row.appendChild(card);
      });
      overlay.querySelector('.draft-row').appendChild(row);
    });
    this.game.uiRoot.appendChild(overlay);
  }

  // ---------- santuário (evento aleatório) ----------
  openShrine() {
    const overlay = el('div', 'overlay');
    const events = [
      { t: 'Relíquia', d: 'Uma relíquia antiga brilha.', fn: () => { this.phase = 'relic'; this.openRelicPicker(false, true); overlay.remove(); } },
      { t: 'Riqueza', d: 'Você encontra um tesouro.', fn: () => { this.run.gold += 40; this.floats.push(new FloatText(VW/2, VH/2, '+40🪙', '#ffd840')); SFX.sfx.event(); overlay.remove(); this.phase = 'map'; this.openMapChoice(); } },
      { t: 'Curação', d: 'A fonte cura suas feridas.', fn: () => { this.player.heal(this.player.maxHp * 0.4, this.world); SFX.sfx.rest(); overlay.remove(); this.phase = 'map'; this.openMapChoice(); } },
      { t: 'Bênção', d: 'Você ganha um bônus de força.', fn: () => { this.player.buffs.dmg += 0.25; this.player.relicRegen += 0.2; this.floats.push(new FloatText(VW/2, VH/2, 'BÊNÇÃO!', '#ffe070')); SFX.sfx.event(); overlay.remove(); this.phase = 'map'; this.openMapChoice(); } },
      { t: 'Maldição', d: 'Uma maldição recai sobre você.', fn: () => { this.player.maxHp = Math.max(20, this.player.maxHp - 15); this.player.hp = Math.min(this.player.hp, this.player.maxHp); this.floats.push(new FloatText(VW/2, VH/2, 'MALDIÇÃO!', '#c0392b')); SFX.sfx.hurt(); overlay.remove(); this.phase = 'map'; this.openMapChoice(); } },
    ];
    const ev = choice(events);
    overlay.innerHTML = `<div class="map-title">SANTUÁRIO</div><div class="draft-hint">${ev.d}</div><button class="sp-btn primary" id="sh-ok">CONTINUAR</button>`;
    overlay.querySelector('#sh-ok').addEventListener('click', () => ev.fn());
    this.game.uiRoot.appendChild(overlay);
  }

  // ---------- relíquias ----------
  openRelicPicker(isBoss, fromShrine) {
    const options = relicOptions(state.meta.relicsDiscovered, 3);
    const overlay = el('div', 'overlay relic-overlay');
    overlay.innerHTML = `
      <div class="map-title">${isBoss ? 'RELÍQUIA DO CHEFE' : fromShrine ? 'RELÍQUIA' : 'RELÍQUIA GUARDADA'}</div>
      <div class="draft-row"></div>
      <div class="draft-hint">Escolha uma relíquia para a restante da caçada</div>`;
    const row = overlay.querySelector('.draft-row');
    options.forEach(id => {
      const def = RELICS[id];
      const card = el('button', 'draft-card relic-card');
      card.innerHTML = `<div class="dc-name">${def.name}</div><div class="dc-desc">${def.desc}</div>`;
      card.addEventListener('click', () => {
        SFX.sfx.relic();
        applyRelic(this.player, id, this.world);
        this.player.relics.push(id);
        if (!state.meta.relicsDiscovered.includes(id)) state.meta.relicsDiscovered.push(id);
        state.meta.relicCount = (state.meta.relicCount || 0) + 1;
        saveSave();
        overlay.remove();
        if (isBoss) {
          // chefe derrotado → vitória
          this.phase = 'victory';
          setTimeout(() => this.finishRun(true), 200);
        } else {
          this.phase = 'map';
          this.openMapChoice();
        }
      });
      row.appendChild(card);
    });
    this.game.uiRoot.appendChild(overlay);
  }

  // ---------- fim da run ----------
  finishRun(won) {
    const m = state.meta;
    m.gold += this.run.gold;
    for (const k in this.run.materials) m.materials[k] = (m.materials[k] || 0) + this.run.materials[k];
    m.totalKills += this.run.kills;
    m.eliteKills += this.run.elitesKills;
    const score = this.run.kills * 10 + (won ? (this.endless ? 200 : this.mapFloors.length * 50) : 0);
    if (score > m.bestRun) m.bestRun = score;
    if (won) {
      m.runsWon = (m.runsWon || 0) + 1;
      // conquistas de run
      if (this.player.relics.length >= 5) m.achievements.relic_collect = true;
      if (this.run.deck.length >= 8) m.achievements.deck_master = true;
      if (this.biomeId === 'ruinas' && this._killedBossAncient) m.achievements.ancient_dragon = true;
      m.achievements.first_boss = true;
    }
    const unlocked = checkAchievements(m);
    saveSave();
    if (won) SFX.sfx.win(); else SFX.sfx.lose();
    this.game.goto(new GameOverScreen(this.game, won, this.run, this.biome, unlocked, this.endless));
  }

  // ---------- HUD ----------
  updateHUD() {
    const p = this.player;
    const hp = this.hud.querySelector('#hp-fill');
    if (hp) hp.style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + '%';
    const hpLabel = this.hud.querySelector('#hp-label');
    if (hpLabel) hpLabel.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
    const sta = this.hud.querySelector('#sta-fill');
    if (sta) sta.style.width = clamp(p.hunger / 100 * 100, 0, 100) + '%';
    if (p.hunger < 30) sta.style.background = 'linear-gradient(90deg,#c0392b,#e74c3c)';
    else sta.style.background = 'linear-gradient(90deg,#b9770e,#f39c12)';

    const bn = this.hud.querySelector('#biome-name');
    if (bn) bn.textContent = (this.endless ? 'CAÇADA SEM FIM · ' : '') + this.biome.name.toUpperCase();
    const ei = this.hud.querySelector('#encounter-info');
    if (ei) ei.textContent = `Andar ${Math.min(this.floorIndex + 1, this.mapFloors.length)}/${this.mapFloors.length} · ${this.run.kills} abates`;
    const g = this.hud.querySelector('#gold-amt');
    if (g) g.textContent = '🪙 ' + this.run.gold;
    if (this.potionCountEl) this.potionCountEl.textContent = this.run.potions;
    const rb = this.hud.querySelector('#relic-badge');
    if (rb) rb.textContent = this.player.relics.length ? `🔮${this.player.relics.length}` : '';

    // v3 — combo de acertos consecutivos
    const cb = this.hud.querySelector('#combo-badge');
    if (cb) {
      if (this.player.combo >= 3) {
        cb.textContent = `${this.player.combo}x COMBO`;
        cb.style.opacity = '1';
      } else {
        cb.style.opacity = '0';
      }
    }
    // v3 — indicador de cooldown do dash
    if (this.dashBtn) {
      if (this.player.dashCd > 0) this.dashBtn.classList.add('cooling');
      else this.dashBtn.classList.remove('cooling');
    }

    // v4 — rótulo da arma atual no botão de troca
    this.refreshWeaponBtn();

    if (this.cardBtns) {
      this.run.deck.forEach((c, i) => {
        const cd = this.cardBtns[i].querySelector('.cb-cd');
        if (!cd) return;
        if (c.cd > 0) { cd.style.display = 'flex'; cd.style.width = (c.cd / c.cdMax * 100) + '%'; }
        else cd.style.display = 'none';
      });
    }
  }

  // ---------- render ----------
  render(ctx) {
    ctx.imageSmoothingEnabled = false;
    this.renderBackground(ctx);
    for (const p of this.pickups) p.render(ctx, this.t);
    for (const m of this.monsters) m.render(ctx, this.t);
    this.player.render(ctx, this.t);
    for (const p of this.projectiles) p.render(ctx);
    for (const p of this.particles) p.render(ctx);
    for (const f of this.floats) f.render(ctx);

    if (this.phase === 'intro' && this.introTimer > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + clamp(this.introTimer / 1.4, 0, 1) * 0.5 + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
    const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VH * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }

  renderBackground(ctx) {
    const bp = this.biome.palette;
    const t = this.t;

    // ---------- céu (gradiente com neblina atmosférica) ----------
    const sky = ctx.createLinearGradient(0, 0, 0, ARENA.y + ARENA.h);
    sky.addColorStop(0, bp.sky);
    sky.addColorStop(0.55, bp.fog);
    sky.addColorStop(1, bp.ground);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VW, VH);

    // brilho no horizonte (accent suave — profundidade atmosférica)
    const glow = ctx.createLinearGradient(0, ARENA.y - 20, 0, ARENA.y + 6);
    glow.addColorStop(0, 'rgba(0,0,0,0)');
    glow.addColorStop(1, mixHex(bp.accent, bp.sky, 0.75) + '40');
    ctx.fillStyle = glow;
    ctx.fillRect(0, ARENA.y - 20, VW, 26);

    // ---------- cumbres de profundidade (parallax atmosférico) ----------
    // a mais distante = clara/desesaturada (misturada com o céu);
    // a mais próxima = escura e saturada. Preenche até o fundo.
    const drawRidge = (pts, color, alpha) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, VH);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.lineTo(pts[pts.length - 1].x, VH);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    drawRidge(this.decor.farRidge, mixHex(bp.fog, bp.sky, 0.72), 0.62);
    drawRidge(this.decor.midRidge, mixHex(bp.fog, bp.sky, 0.28), 0.82);
    drawRidge(this.decor.nearRidge, bp.ground, 1);

    // elementos de fundo distantes (parallax)
    ctx.globalAlpha = 0.5;
    for (const d of this.decor.far) {
      ctx.fillStyle = bp.fog;
      ctx.fillRect(d.x, d.y, d.w, d.h);
    }
    ctx.globalAlpha = 1;

    // ---------- chão ----------
    ctx.fillStyle = bp.ground;
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    // gradiente de profundidade no chão (escurece para a frente)
    const gnd = ctx.createLinearGradient(0, ARENA.y, 0, ARENA.y + ARENA.h);
    gnd.addColorStop(0, 'rgba(0,0,0,0)');
    gnd.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = gnd;
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    // textura do chão: linhas horizontais discretas (dithering leve)
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let gy = ARENA.y + 8; gy < ARENA.y + ARENA.h; gy += 14) {
      ctx.fillRect(ARENA.x, gy, ARENA.w, 1);
    }

    for (const s of this.decor.specks) {
      ctx.fillStyle = s.c > 0.5 ? bp.accent : 'rgba(0,0,0,0.25)';
      ctx.fillRect(s.x | 0, s.y | 0, 1, 1);
    }
    for (const d of this.decor.arr) {
      ctx.fillStyle = bp.accent;
      if (this.biomeId === 'floresta') {
        ctx.fillRect(d.x, d.y - 8 * d.s, 2, 8 * d.s);
        ctx.fillRect(d.x - 3, d.y - 12 * d.s, 8, 6 * d.s);
      } else if (this.biomeId === 'pântano') {
        ctx.fillRect(d.x, d.y - 6 * d.s, 1, 6 * d.s);
        ctx.fillRect(d.x + 2, d.y - 5 * d.s, 1, 5 * d.s);
      } else if (this.biomeId === 'caverna') {
        ctx.fillRect(d.x, d.y - 7 * d.s, 2, 7 * d.s);
        ctx.fillRect(d.x + 2, d.y - 5 * d.s, 2, 5 * d.s);
      } else if (this.biomeId === 'ruinas') {
        ctx.fillRect(d.x - 2, d.y - 10 * d.s, 5, 10 * d.s);
        ctx.fillRect(d.x - 4, d.y - 12 * d.s, 9, 2 * d.s);
      } else {
        ctx.fillRect(d.x - 2, d.y - 10 * d.s, 5, 10 * d.s);
      }
    }
    // sombra no chão sob os elementos
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(ARENA.x, ARENA.y + ARENA.h - 6, ARENA.w, 6);

    // ---------- motes atmosféricos (poeira em suspensão, animados) ----------
    // v4 — escala pelo tier (dispositivos de entrada geram menos motes)
    const moteScale = (this.game.qPreset && this.game.qPreset.motes) ? this.game.qPreset.motes : 1;
    const moteStep = Math.max(1, Math.round(1 / moteScale));
    for (let mi = 0; mi < this.decor.motes.length; mi += moteStep) {
      const m = this.decor.motes[mi];
      const yy = m.y + Math.sin(t * m.sp * 0.1 + m.ph) * 3;
      ctx.globalAlpha = 0.25 + 0.2 * (0.5 + 0.5 * Math.sin(t * m.sp * 0.15 + m.ph));
      ctx.fillStyle = mixHex(bp.accent, '#ffffff', 0.6);
      ctx.fillRect((m.x + Math.sin(t * m.sp * 0.05 + m.ph) * 2) | 0, yy | 0, m.s, m.s);
    }
    ctx.globalAlpha = 1;

    // ---------- borda da arena ----------
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ARENA.x + 0.5, ARENA.y + 0.5, ARENA.w - 1, ARENA.h - 1);
    ctx.strokeStyle = bp.accent + '33';
    ctx.strokeRect(ARENA.x + 1.5, ARENA.y + 1.5, ARENA.w - 3, ARENA.h - 3);
    // (vignette é aplicada no render(), sobre as entidades — foca o centro)
  }
}

// ============================================================
//  GAME OVER / VICTORY
// ============================================================
export class GameOverScreen {
  constructor(game, won, run, biome, unlocked, endless) {
    this.game = game; this.won = won; this.run = run; this.biome = biome;
    this.unlocked = unlocked || []; this.endless = endless;
  }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;
    const wrap = el('div', 'panel result' + (this.won ? ' win' : ' lose'));
    const mats = Object.entries(this.run.materials).filter(([, v]) => v > 0)
      .map(([k, v]) => `<span>${MATERIAL_LABEL[k] || k} ${v}</span>`).join(' ');
    let achHtml = '';
    if (this.unlocked.length) {
      achHtml = `<div class="res-ach">🎖 Novas conquistas: ${this.unlocked.map(a => a.name).join(', ')}</div>`;
    }
    wrap.innerHTML = `
      <h2>${this.won ? 'CAÇADA CONCLUÍDA!' : 'A CAÇADA ESTIOU'}</h2>
      <div class="res-sub">${this.won ? (this.endless ? 'Você sobreviveu à caçada sem fim.' : `Você derrotou o chefe de ${this.biome.name}.`) : `Você caiu em ${this.biome.name}.`}</div>
      <div class="res-stats">
        <span>🪙 +${this.run.gold} ouro</span>
        <span>⚔ ${this.run.kills} abates</span>
        ${this.run.elitesKilled ? `<span>👾 ${this.run.elitesKilled} elites</span>` : ''}
        ${mats ? `<span class="res-mats">${mats}</span>` : ''}
      </div>
      <div class="res-best">Melhor pontuação: ${m.bestRun}</div>
      ${achHtml}
      <div class="res-btns">
        <button class="sp-btn primary" data-act="camp">VOLTAR AO ACAMPAMENTO</button>
        <button class="sp-btn" data-act="menu">MENU PRINCIPAL</button>
      </div>`;
    root.appendChild(wrap);
    wrap.querySelectorAll('[data-act]').forEach(b => {
      b.addEventListener('click', () => {
        SFX.sfx.click();
        if (b.dataset.act === 'camp') this.game.goto(new CampScreen(this.game));
        else this.game.goto(new SplashScreen(this.game));
      });
    });
  }
  exit() {}
  update() {}
  render() {}
}
