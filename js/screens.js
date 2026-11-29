// ============================================================
//  Aldenmoor: A Caçada — Telas
//  Splash, Acampamento (hub), Caçada (run), Draft, Game Over, Ajuda.
// ============================================================

import { VW, VH, ARENA, BIOMES, state, saveSave, resetSave, rng, rand, randInt, choice, shuffle, clamp } from './core.js';
import * as SFX from './audio.js';
import { createJoystick } from './input.js';
import { Player, Monster, Projectile, Pickup, Particle, FloatText } from './entities.js';
import { CARDS, MONSTERS, CRAFTS, canCraft, doCraft, generateRun, draftOptions, makeCardInstance, buildStarterDeck } from './systems.js';
import { drawHunter, drawMonster, drawItem, shadow } from './sprites.js';

// ---------- Helper DOM ----------
function el(tag, cls, style) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (style) e.setAttribute('style', style);
  return e;
}
function txt(s) { return document.createTextNode(s); }

// ============================================================
//  SPLASH
// ============================================================
export class SplashScreen {
  constructor(game) { this.game = game; }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const wrap = el('div', 'splash');
    wrap.innerHTML = `
      <div class="sp-logo">
        <div class="sp-sword">⚔</div>
        <div class="sp-title">ALDENMOOR</div>
        <div class="sp-sub">A CAÇADA</div>
        <div class="sp-line"></div>
        <div class="sp-tag">Caça de monstros · Roguelike · Deckbuilding · Sobrevivência</div>
      </div>
      <div class="sp-bottom">
        <button class="sp-btn primary" data-act="start">COMEÇAR CAÇADA</button>
        <button class="sp-btn" data-act="help">COMO JOGAR</button>
        <div class="sp-settings">
          <button class="sp-toggle" data-act="sfx">Efeitos: ON</button>
          <button class="sp-toggle" data-act="music">Música: ON</button>
        </div>
        <div class="sp-note">100% offline · toque na tela · landscape</div>
      </div>`;
    root.appendChild(wrap);
    wrap.querySelectorAll('[data-act]').forEach(b => {
      b.addEventListener('click', () => {
        SFX.resumeAudio(); SFX.sfx.click();
        const act = b.dataset.act;
        if (act === 'start') this.game.goto(new CampScreen(this.game));
        else if (act === 'help') this.game.goto(new HelpScreen(this.game));
        else if (act === 'sfx') {
          state.meta.settings.sfx = !state.meta.settings.sfx;
          SFX.setSfxEnabled(state.meta.settings.sfx);
          saveSave();
          this.enter();
        } else if (act === 'music') {
          state.meta.settings.music = !state.meta.settings.music;
          if (state.meta.settings.music) SFX.startMusic(); else SFX.stopMusic();
          saveSave();
          this.enter();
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
//  AJUDA
// ============================================================
export class HelpScreen {
  constructor(game) { this.game = game; }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const wrap = el('div', 'panel');
    wrap.innerHTML = `
      <h2>COMO JOGAR</h2>
      <div class="help-grid">
        <p><b>A Caçada</b> funde 4 gêneros: <i>Monster Hunter</i> (caça monstros, colete materiais e fabrique equipamento), <i>Roguelike</i> (runs procedurais, morte permanente, progressão entre runs), <i>Deckbuilding</i> (colecione cartas de habilidade e monte seu baralho) e <i>Sobrevivência</i> (acampamento, crafting, gestão de recursos).</p>
        <p><b>Controles:</b> joystick à esquerda para mover. Botão <b>ATACAR</b> para golpear. Os cartões à direita são suas habilidades — toque para usá-los (esperem o recarregamento). O botão <b>POÇÃO</b> cura instantaneamente.</p>
        <p><b>Combate:</b> cada monstro tem um medidor de <b>atordoamento</b>. Golpes contínuos acumulam e deixam o monstro atordoado, rendendo uma janela de livre ataque. Chefes são mais resistentes.</p>
        <p><b>Entre as caçadas:</b> após cada onda limpa, escolha <b>1 carta</b> para o seu baralho. No acampamento, use materiais e ouro para <b>fazer equipamentos</b> permanentes e desbloquear cartas.</p>
        <p><b>Objetivo:</b> sobreviver a todas as ondas do bioma e derrotar o <b>chefe</b>. Morrendo, sua caçada termina — mas o ouro, materiais e desbloqueios ficam salvos.</p>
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
        </div>
      </div>
      <div class="camp-body">
        <div class="camp-col" id="col-biomes">
          <h3>EXPLORAÇÃO</h3>
          <div class="biome-list"></div>
        </div>
        <div class="camp-col" id="col-deck">
          <h3>SEU BARALHO</h3>
          <div class="deck-list"></div>
        </div>
        <div class="camp-col" id="col-craft">
          <h3>FABRICAÇÃO</h3>
          <div class="craft-list"></div>
        </div>
      </div>
      <button class="sp-btn" data-act="home">MENU PRINCIPAL</button>`;
    root.appendChild(wrap);

    // biomes
    const biomeList = wrap.querySelector('.biome-list');
    BIOMES.forEach((b, i) => {
      const card = el('div', 'biome-card');
      const cleared = m.bestRun > 0 && i < BIOMES.indexOf(BIOMES.find(x => x.id === b.id));
      card.innerHTML = `<div class="bc-name">${b.name}</div>
        <div class="bc-info">Ondas difíceis · chefe: ${MONSTERS[b.boss].name}</div>`;
      card.style.borderColor = b.palette.accent;
      card.addEventListener('click', () => {
        SFX.sfx.click();
        this.game.goto(new HuntScreen(this.game, b.id));
      });
      biomeList.appendChild(card);
    });

    // deck
    const deckList = wrap.querySelector('.deck-list');
    const starter = buildStarterDeck(m);
    if (starter.length === 0) deckList.innerHTML = '<div class="muted">Vazio.</div>';
    starter.forEach(c => {
      const d = el('div', 'deck-item');
      d.innerHTML = `<span class="di-name">${CARDS[c.id].name}</span><span class="di-desc">${CARDS[c.id].desc}</span>`;
      deckList.appendChild(d);
    });
    const owned = Object.keys(m.ownedCards);
    if (owned.length) {
      const h = el('div', 'muted small'); h.textContent = 'Cartas no baralho inicial: ' + starter.map(c => CARDS[c.id].name).join(', ');
      deckList.appendChild(h);
    }

    // craft
    const craftList = wrap.querySelector('.craft-list');
    CRAFTS.forEach(r => {
      const can = canCraft(m, r);
      const item = el('div', 'craft-item' + (can ? '' : ' disabled'));
      const costHtml = Object.entries(r.cost).map(([k, v]) => {
        const label = k === 'ouro' ? '🪙' : (MATERIAL_LABEL[k] || k);
        const have = k === 'ouro' ? m.gold : (m.materials[k] || 0);
        const ok = have >= v;
        return `<span class="${ok ? '' : 'lack'}">${label} ${v}</span>`;
      }).join(' ');
      item.innerHTML = `<div class="ci-name">${r.name}</div>
        <div class="ci-desc">${r.desc}</div>
        <div class="ci-cost">${costHtml}</div>`;
      item.addEventListener('click', () => {
        if (!canCraft(m, r)) { SFX.sfx.hurt(); return; }
        doCraft(m, r);
        SFX.sfx.craft();
        saveSave();
        this.enter();
      });
      craftList.appendChild(item);
    });

    wrap.querySelector('[data-act="home"]').addEventListener('click', () => { SFX.sfx.click(); this.game.goto(new SplashScreen(this.game)); });
  }
  exit() {}
  update() {}
  render() {}
}
const MATERIAL_LABEL = { osso: '🦴', pelo: '🟤', essência: '💧', cristal: '💎', carne: '🥩', medo: '🔮' };

// ============================================================
//  CAÇADA (run principal)
// ============================================================
export class HuntScreen {
  constructor(game, biomeId) {
    this.game = game;
    this.biomeId = biomeId;
    this.biome = BIOMES.find(b => b.id === biomeId);
  }

  enter() {
    SFX.resumeAudio();
    const m = state.meta;
    this.t = 0;
    this.phase = 'intro';     // intro | fight | draft | victory | dead
    this.introTimer = 1.6;

    // run state
    this.run = {
      deck: buildStarterDeck(m),
      potions: m.potions || 0,
      gold: 0,
      materials: { osso: 0, pelo: 0, essência: 0, cristal: 0, carne: 0, medo: 0 },
      kills: 0,
    };
    m.potions = 0; // consumido ao iniciar
    this.encounterIndex = 0;
    this.encounterCount = 5;
    this.waves = generateRun(this.biomeId, this.encounterCount);
    this.waveSpawnQueue = [];
    this.spawnTimer = 0;
    this.awaitingDraft = false;

    // mundo
    this.monsters = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floats = [];

    this.player = new Player(m, this.run);

    // decoração do bioma (predefinida)
    this.decor = this.makeDecor();

    // DOM: HUD + controles
    const root = this.game.uiRoot;
    root.innerHTML = '';
    this.hud = el('div', 'hud');
    this.hud.innerHTML = `
      <div class="hud-tl">
        <div class="bar hp"><div class="bar-fill" id="hp-fill"></div><span class="bar-label" id="hp-label"></span></div>
        <div class="bar sta"><div class="bar-fill" id="sta-fill"></div><span class="bar-label">PV</span></div>
      </div>
      <div class="hud-tc">
        <div id="biome-name"></div>
        <div id="encounter-info"></div>
      </div>
      <div class="hud-tr">
        <div class="gold" id="gold-amt">🪙 0</div>
        <button class="icon-btn" id="potion-btn">🧪<span class="badge" id="potion-count">0</span></button>
      </div>`;
    root.appendChild(this.hud);

    // controles
    this.controls = el('div', 'controls');
    this.joystick = createJoystick(this.controls, { baseR: 44, knobR: 19 });
    this.attackBtn = this.makeButton('ATACAR', 'attack-btn', 'bottom:36px;right:8px;', true);
    this.controls.appendChild(this.attackBtn);
    this.cardRow = el('div', 'card-row');
    this.controls.appendChild(this.cardRow);
    root.appendChild(this.controls);

    this.buildCardButtons();
    this.wireButtons();

    // intro
    this.showIntro = true;
    this.introText = `${this.biome.name} · Ondas ${this.encounterIndex + 1}/${this.encounterCount}`;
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
    // pontos de textura no chão
    const specks = [];
    for (let i = 0; i < 60; i++) specks.push({ x: rand(ARENA.x, ARENA.x + ARENA.w), y: rand(ARENA.y, ARENA.y + ARENA.h), c: r() });
    return { arr, specks };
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
      b.innerHTML = `<span class="cb-name">${def.name}</span><span class="cb-cd" data-cd="${i}"></span>`;
      b.style.pointerEvents = 'auto';
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.useCard(i);
      });
      this.cardRow.appendChild(b);
      this.cardBtns.push(b);
    });
  }

  wireButtons() {
    // ataque: segurar repete
    this.attackHeld = false;
    this.attackBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.attackHeld = true; this.attackBtn.classList.add('active'); });
    const stopAttack = () => { this.attackHeld = false; this.attackBtn.classList.remove('active'); };
    this.attackBtn.addEventListener('pointerup', stopAttack);
    this.attackBtn.addEventListener('pointercancel', stopAttack);
    this.attackBtn.addEventListener('pointerleave', stopAttack);

    // poção
    this.potionBtn = this.hud.querySelector('#potion-btn');
    this.potionCountEl = this.hud.querySelector('#potion-count');
    this.potionBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.usePotion();
    });
  }

  // ---------- mundo helpers (usados pelos cartões) ----------
  get world() {
    return {
      monsters: this.monsters,
      sfx: (n) => { if (SFX.sfx[n]) SFX.sfx[n](); },
      float: (x, y, text, color) => this.floats.push(new FloatText(x, y, text, color)),
      spawnHit: (x, y, color) => this.spawnBurst(x, y, color, 5),
      spawnBurst: (x, y, color, n) => this.spawnBurst(x, y, color, n),
      addParticle: (x, y, vx, vy, color, life, size) => this.particles.push(new Particle(x, y, vx, vy, color, life, size)),
      spawnProjectile: (x, y, vx, vy, dmg, color, owner) => this.projectiles.push(new Projectile(x, y, vx, vy, dmg, color, owner)),
      collect: (p, player) => this.collect(p, player),
      onMonsterKilled: (m, attacker) => this.onMonsterKilled(m, attacker),
    };
  }

  spawnBurst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(40, 120);
      this.particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, color, rand(0.3, 0.7), 1 + Math.floor(Math.random() * 2)));
    }
  }

  useCard(i) {
    if (this.phase !== 'fight' && this.phase !== 'intro') return;
    const c = this.run.deck[i];
    if (!c) return;
    if (c.cd > 0) { SFX.sfx.hurt(); return; }
    const def = CARDS[c.id];
    def.apply({ player: this.player, monsters: this.monsters, world: this.world });
    c.cd = c.cdMax;
    SFX.sfx.card();
  }

  usePotion() {
    if (this.run.potions <= 0) { SFX.sfx.hurt(); return; }
    this.run.potions--;
    this.player.heal(45, this.world);
    SFX.sfx.potion();
    this.spawnBurst(this.player.x, this.player.y, '#5aff8a', 12);
  }

  // ---------- wave / encounter ----------
  spawnWave(wave) {
    this.waveSpawnQueue = [];
    if (wave.boss) {
      this.waveSpawnQueue.push({ type: wave.boss, scale: wave.scale });
      SFX.sfx.boss();
      this.floats.push(new FloatText(VW / 2, VH / 2 - 20, 'CHEFE!', '#ff5a4a'));
    } else {
      for (const type of wave.monsters) {
        this.waveSpawnQueue.push({ type, scale: wave.scale });
      }
    }
    this.spawnTimer = 0.4;
  }

  spawnMonster(type, scale) {
    // nasce numa borda aleatória, longe do jogador
    const side = Math.floor(Math.random() * 4);
    let x, y;
    const m = 20;
    if (side === 0) { x = ARENA.x + m; y = rand(ARENA.y + m, ARENA.y + ARENA.h - m); }
    else if (side === 1) { x = ARENA.x + ARENA.w - m; y = rand(ARENA.y + m, ARENA.y + ARENA.h - m); }
    else if (side === 2) { x = rand(ARENA.x + m, ARENA.x + ARENA.w - m); y = ARENA.y + m; }
    else { x = rand(ARENA.x + m, ARENA.x + ARENA.w - m); y = ARENA.y + ARENA.h - m; }
    const def = MONSTERS[type];
    this.monsters.push(new Monster(type, def, x, y, scale));
    SFX.sfx.spawn();
  }

  onMonsterKilled(m, attacker) {
    this.run.kills++;
    SFX.sfx.kill();
    this.spawnBurst(m.x, m.y, m.def.color, 16);
    // drops
    for (const [kind, qty] of Object.entries(m.def.drops)) {
      for (let i = 0; i < qty; i++) {
        this.pickups.push(new Pickup(m.x + rand(-6, 6), m.y + rand(-6, 6), kind, 1));
      }
    }
  }

  collect(p, player) {
    if (p.kind === 'ouro') {
      this.run.gold += p.value;
      this.floats.push(new FloatText(p.x, p.y, '+' + p.value + '🪙', '#ffd840'));
    } else if (p.kind === 'poção') {
      this.run.potions++;
      this.floats.push(new FloatText(p.x, p.y, '+POÇÃO', '#5aff8a'));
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
    // textos e partículas sempre
    for (const p of this.particles) p.update(dt);
    for (const f of this.floats) f.update(dt);
    this.particles = this.particles.filter(p => p.alive);
    this.floats = this.floats.filter(f => f.alive);

    // introdução: conta regressiva e permite mover
    if (this.phase === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0) {
        this.phase = 'fight';
        this.spawnWave(this.waves[this.encounterIndex]);
      }
      if (this.player.alive) {
        this.player.update(dt, this.joystick, this.world);
        if (this.attackHeld) this.player.tryAttack(this.world);
        this.player.resolveSwing(this.world);
      }
      this.updateHUD();
      return;
    }

    if (this.phase === 'draft' || this.phase === 'victory' || this.phase === 'dead') return;

    // spawn de onda
    if (this.waveSpawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.waveSpawnQueue.shift();
        this.spawnMonster(next.type, next.scale);
        this.spawnTimer = rand(0.3, 0.7);
      }
    }

    // jogador
    if (this.player.alive) {
      this.player.update(dt, this.joystick, this.world);
      if (this.attackHeld) this.player.tryAttack(this.world);
      this.player.resolveSwing(this.world);
    }

    // monstros
    for (const m of this.monsters) m.update(dt, this.player, this.world);
    // projéteis
    for (const p of this.projectiles) p.update(dt, this.player, this.world);
    // itens
    for (const p of this.pickups) p.update(dt, this.player, this.world);

    this.monsters = this.monsters.filter(m => m.alive);
    this.projectiles = this.projectiles.filter(p => p.alive);
    this.pickups = this.pickups.filter(p => p.alive);

    // verificação de morte do jogador
    if (!this.player.alive && this.phase === 'fight') {
      this.phase = 'dead';
      setTimeout(() => this.finishRun(false), 900);
      return;
    }

    // verificação de onda limpa
    if (this.phase === 'fight' && this.waveSpawnQueue.length === 0 && this.monsters.length === 0) {
      this.encounterIndex++;
      if (this.encounterIndex >= this.encounterCount) {
        // vitória da run
        this.phase = 'victory';
        setTimeout(() => this.finishRun(true), 600);
      } else {
        // draft
        this.phase = 'draft';
        this.openDraft();
      }
    }

    this.updateHUD();
  }

  updateHUD() {
    const p = this.player;
    const hp = this.hud.querySelector('#hp-fill');
    if (hp) { hp.style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + '%'; }
    const hpLabel = this.hud.querySelector('#hp-label');
    if (hpLabel) hpLabel.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
    const sta = this.hud.querySelector('#sta-fill');
    if (sta) sta.style.width = clamp(p.stamina / p.maxStamina * 100, 0, 100) + '%';

    const bn = this.hud.querySelector('#biome-name');
    if (bn) bn.textContent = this.biome.name.toUpperCase();
    const ei = this.hud.querySelector('#encounter-info');
    if (ei) ei.textContent = `Caçada ${this.encounterIndex + 1}/${this.encounterCount} · ${this.run.kills} abates`;
    const g = this.hud.querySelector('#gold-amt');
    if (g) g.textContent = '🪙 ' + this.run.gold;
    if (this.potionCountEl) this.potionCountEl.textContent = this.run.potions;

    // cooldowns dos cartões
    if (this.cardBtns) {
      this.run.deck.forEach((c, i) => {
        const cd = this.cardBtns[i].querySelector('.cb-cd');
        if (!cd) return;
        if (c.cd > 0) {
          cd.style.display = 'flex';
          cd.style.width = (c.cd / c.cdMax * 100) + '%';
        } else {
          cd.style.display = 'none';
        }
      });
    }
  }

  // ---------- draft ----------
  openDraft() {
    const options = draftOptions(3);
    const overlay = el('div', 'overlay draft-overlay');
    overlay.innerHTML = `
      <div class="draft-title">ESCOLHA UMA CARTA</div>
      <div class="draft-row"></div>
      <div class="draft-hint">Adicione ao seu baralho para esta caçada</div>`;
    const row = overlay.querySelector('.draft-row');
    options.forEach(id => {
      const def = CARDS[id];
      const card = el('button', 'draft-card');
      card.innerHTML = `<div class="dc-name">${def.name}</div><div class="dc-desc">${def.desc}</div>`;
      card.addEventListener('click', () => {
        SFX.sfx.card();
        if (this.run.deck.length < 12) {
          this.run.deck.push(makeCardInstance(id));
          this.buildCardButtons();
        } else {
          // baralho cheio → ouro
          this.run.gold += 20;
          this.floats.push(new FloatText(VW / 2, VH / 2, '+20🪙 (baralho cheio)', '#ffd840'));
        }
        overlay.remove();
        this.phase = 'fight';
        this.spawnWave(this.waves[this.encounterIndex]);
      });
      row.appendChild(card);
    });
    this.game.uiRoot.appendChild(overlay);
  }

  // ---------- fim da run ----------
  finishRun(won) {
    const m = state.meta;
    // recompensas
    m.gold += this.run.gold;
    for (const k in this.run.materials) m.materials[k] = (m.materials[k] || 0) + this.run.materials[k];
    m.totalKills += this.run.kills;
    const score = this.run.kills * 10 + (won ? this.encounterCount * 50 : 0);
    if (score > m.bestRun) m.bestRun = score;
    if (won) m.runsWon = (m.runsWon || 0) + 1;
    saveSave();

    if (won) SFX.sfx.win(); else SFX.sfx.lose();
    this.game.goto(new GameOverScreen(this.game, won, this.run, this.biome));
  }

  // ---------- render ----------
  render(ctx) {
    ctx.imageSmoothingEnabled = false;
    this.renderBackground(ctx);

    // itens sob os monstros
    for (const p of this.pickups) p.render(ctx, this.t);
    // monstros
    for (const m of this.monsters) m.render(ctx, this.t);
    // jogador
    this.player.render(ctx, this.t);
    // projéteis
    for (const p of this.projectiles) p.render(ctx);
    // partículas
    for (const p of this.particles) p.render(ctx);
    // textos
    for (const f of this.floats) f.render(ctx);

    // intro / vignette
    if (this.phase === 'intro' && this.introTimer > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + clamp(this.introTimer / 1.6, 0, 1) * 0.5 + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
    // vignette
    const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VH * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }

  renderBackground(ctx) {
    const bp = this.biome.palette;
    // céu
    const sky = ctx.createLinearGradient(0, 0, 0, ARENA.y + ARENA.h);
    sky.addColorStop(0, bp.sky);
    sky.addColorStop(1, bp.fog);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VW, VH);
    // chão
    ctx.fillStyle = bp.ground;
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    // borda do arena
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ARENA.x + 0.5, ARENA.y + 0.5, ARENA.w - 1, ARENA.h - 1);
    // textura
    for (const s of this.decor.specks) {
      ctx.fillStyle = s.c > 0.5 ? bp.accent : 'rgba(0,0,0,0.25)';
      ctx.fillRect(s.x | 0, s.y | 0, 1, 1);
    }
    // decoração
    for (const d of this.decor.arr) {
      ctx.fillStyle = bp.accent;
      if (this.biomeId === 'floresta') {
        // árvores
        ctx.fillRect(d.x, d.y - 8 * d.s, 2, 8 * d.s);
        ctx.fillRect(d.x - 3, d.y - 12 * d.s, 8, 6 * d.s);
      } else if (this.biomeId === 'pântano') {
        // juncos
        ctx.fillRect(d.x, d.y - 6 * d.s, 1, 6 * d.s);
        ctx.fillRect(d.x + 2, d.y - 5 * d.s, 1, 5 * d.s);
      } else if (this.biomeId === 'caverna') {
        // cristais
        ctx.fillRect(d.x, d.y - 7 * d.s, 2, 7 * d.s);
        ctx.fillRect(d.x + 2, d.y - 5 * d.s, 2, 5 * d.s);
      } else {
        // pilares
        ctx.fillRect(d.x - 2, d.y - 10 * d.s, 5, 10 * d.s);
      }
    }
    // névoa
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  }
}

// ============================================================
//  GAME OVER / VICTORY
// ============================================================
export class GameOverScreen {
  constructor(game, won, run, biome) {
    this.game = game; this.won = won; this.run = run; this.biome = biome;
  }
  enter() {
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;
    const wrap = el('div', 'panel result' + (this.won ? ' win' : ' lose'));
    const mats = Object.entries(this.run.materials).filter(([, v]) => v > 0)
      .map(([k, v]) => `<span>${MATERIAL_LABEL[k] || k} ${v}</span>`).join(' ');
    wrap.innerHTML = `
      <h2>${this.won ? 'CAÇADA CONCLUÍDA!' : 'A CAÇADA ESTIOU'}</h2>
      <div class="res-sub">${this.won ? `Você derrotou o chefe de ${this.biome.name}.` : `Você caiu em ${this.biome.name}.`}</div>
      <div class="res-stats">
        <span>🪙 +${this.run.gold} ouro</span>
        <span>⚔ ${this.run.kills} abates</span>
        ${mats ? `<span class="res-mats">${mats}</span>` : ''}
      </div>
      <div class="res-best">Melhor pontuação: ${m.bestRun}</div>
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
