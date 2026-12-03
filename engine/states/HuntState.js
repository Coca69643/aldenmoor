// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — HuntState
//  Estado de caça (esqueleto). Coordena o mundo 3D, o caçador
//  e a câmera, e lê o input (joystick). A lógica de movimento
//  é aqui; a renderização é delegada ao Game.scene3d (parte X).
// ============================================================

import { State } from '../StateMachine.js';
import * as THREE from 'three';
import { World3D } from '../scene/World3D.js';
import { CameraRig } from '../scene/CameraRig.js';
import { Hunter3D } from '../entities/Hunter3D.js';
import { Monster3D } from '../entities/Monster3D.js';
import { createJoystick } from '../../js/input.js';

export class HuntState extends State {
  enter() {
    this.game.setContextFps('combat');
    const s = this.game.scene3d;
    s.clear();

    // mundo 3D do bioma
    const biome = this.biomeId || 'floresta';
    this.world3d = new World3D(s, biome, this.game.quality);

    // caçador e câmera
    this.hunter = new Hunter3D(s);
    this.hunter.hp = 100;
    this.hunter.maxHp = 100;
    this.camera = new CameraRig(s.camera);

    // ---------- combate (esqueleto) ----------
    this.monsters = [];
    this.spawnTimer = 2.0;
    this.attackCd = 0;
    this.floats = [];
    // objeto de mundo: encaminha juice (shake/flash/hit-stop) e callbacks
    const g = this.game;
    const self = this;
    this.world = {
      shake: (a) => g.shake(a),
      flash: (c, a) => g.flash(c, a),
      flashCA: (a) => g.scene3d.postfx && g.scene3d.postfx.flashCA(a),
      hitStop: (sec) => g.hitStop(sec),
      slowMotion: (sc, sec) => g.slowMotion(sc, sec),
      float: (x, z, text, color) => self._spawnFloat(x, z, text, color),
      onMonsterKilled: (m) => self._onMonsterKilled(m),
    };

    // input: joystick + HUD
    const root = this.game.uiRoot;
    root.innerHTML = '';
    this.controls = document.createElement('div');
    this.controls.className = 'controls';
    root.appendChild(this.controls);

    this.joystick = createJoystick(this.controls, { baseR: 50, knobR: 22 });

    // botão de ataque (placeholder até a etapa 3 de combate)
    this.attackHeld = false;
    this.attackBtn = this._makeBtn('⚔ ATACAR', 'attack-btn', 'bottom:36px;right:8px;', true);
    this.controls.appendChild(this.attackBtn);
    this.attackBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.attackHeld = true; this.attackBtn.classList.add('active'); });
    const stop = () => { this.attackHeld = false; this.attackBtn.classList.remove('active'); };
    this.attackBtn.addEventListener('pointerup', stop);
    this.attackBtn.addEventListener('pointercancel', stop);
    this.attackBtn.addEventListener('pointerleave', stop);

    // botão voltar ao menu
    this.backBtn = this._makeBtn('VOLTAR', 'back-btn', 'bottom:118px;right:16px;', false);
    this.controls.appendChild(this.backBtn);
    this.backBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.goto(this.game.menuState); });

    // HUD completo (vitalidade, fome, combo, poção, bioma)
    this.hud = document.createElement('div');
    this.hud.className = 'hud';
    this.hud.innerHTML = `
      <div class="hud-tl">
        <div class="bar hp"><div class="bar-fill" id="hp-fill" style="width:100%"></div><span class="bar-label">VITALIDADE</span></div>
        <div class="bar sta"><div class="bar-fill" id="sta-fill" style="width:100%"></div><span class="bar-label">FOME</span></div>
      </div>
      <div class="hud-tc">
        <div id="biome-name">${biome.toUpperCase()}</div>
        <div class="hud-combo" id="combo-badge"></div>
      </div>
      <div class="hud-tr">
        <button class="icon-btn" id="potion-btn">🧪<span class="badge" id="potion-count">0</span></button>
      </div>`;
    root.appendChild(this.hud);
    this.hpFill = this.hud.querySelector('#hp-fill');
    this.staFill = this.hud.querySelector('#sta-fill');
    this.comboBadge = this.hud.querySelector('#combo-badge');
    this.potionBtn = this.hud.querySelector('#potion-btn');
    this.potionCountEl = this.hud.querySelector('#potion-count');
    this.run = { potions: 3, hunger: 100, combo: 0, comboTimer: 0 };
    this.potionBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this._usePotion(); });

    this.t = 0;
    this.phase = 'fight';
  }

  _usePotion() {
    if (this.run.potions <= 0) return;
    this.run.potions--;
    this.hunter.hp = Math.min(this.hunter.maxHp, this.hunter.hp + 30);
    this.potionCountEl.textContent = this.run.potions;
    this.game.flash('#5aff8a', 0.2);
    this._spawnFloat(this.hunter.pos.x, this.hunter.pos.z, '+30', '#5aff8a');
  }

  _makeBtn(label, cls, style, big) {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = label;
    if (big) b.classList.add('big');
    b.setAttribute('style', style);
    return b;
  }

  update(dt) {
    this.t += dt;

    // lê o joystick e move o caçador (movimento relativo à tela)
    const v = this.joystick.getVector();
    const ix = v.x;
    const iz = -v.y; // y cresce para baixo; cima = frente (-z)
    this.hunter.move(ix, iz, dt);

    // animação do caçador (idle breathing / ataque com peso)
    this.hunter.update(dt);

    // pulso da arma se atacar
    if (this.attackHeld) this.hunter.attackPulse(this.t);
    else this.hunter._endAttack();

    // contorno de leitura: caçador + monstros vivos
    this._updateOutline();

    // ---------- loop de combate ----------
    if (this.attackCd > 0) this.attackCd -= dt;
    // ataque: ao pressionar ATACAR, danifica monstros próximos (raio)
    if (this.attackHeld && this.attackCd <= 0) {
      this._attack();
      this.attackCd = 0.4;
    }

    // spawn de monstros
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.monsters.length < (this.game.quality === 'low' ? 3 : this.game.quality === 'mid' ? 5 : 7)) {
      this._spawnMonster();
      this.spawnTimer = 2.2;
    }

    // atualiza monstros
    for (const m of this.monsters) {
      if (m.alive) m.update(dt, this.hunter, this.world);
    }

    // atmosfera do mundo (poeira, time-of-day)
    if (this.world3d) this.world3d.update(dt);
    for (const m of this.monsters) if (!m.alive) { m.dispose(); }
    this.monsters = this.monsters.filter((m) => m.alive);

    // atualiza floats
    this._updateFloats(dt);

    // game over se a vida do caçador acabar
    if (this.hunter.hp <= 0 && this.phase !== 'dead') {
      this.phase = 'dead';
      this.game.flash('#ff0000', 0.6);
      this.game.shake(1.0);
      setTimeout(() => this.game.goto(this.game.menuState), 1200);
    }

    // HUD de vida
    this._updateHud();

    // câmera segue o caçador
    this.camera.setTarget(this.hunter.pos.x, 1, this.hunter.pos.z);
    this.camera.update(dt);
  }

  // Contorno de leitura (OutlinePass): caçador + monstros vivos.
  // Proteção de playfield — separa silhuetas para leitura imediata.
  _updateOutline() {
    const targets = [this.hunter.group];
    for (const m of this.monsters) {
      if (m.alive && m.group) targets.push(m.group);
    }
    this.game.scene3d.setOutlineTargets(targets);
  }

  // Ataque: raio de dano aos monstros próximos do caçador
  _attack() {
    const range = 2.6;
    let hits = 0;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = Math.hypot(m.pos.x - this.hunter.pos.x, m.pos.z - this.hunter.pos.z);
      if (d < range) {
        m.takeDamage(22, this.world);
        hits++;
        this.run.combo++;
        this.run.comboTimer = 2.0;
      }
    }
    if (hits > 0) {
      this.game.shake(0.18);
      this.game.hitStop(0.03);
      if (this.game.scene3d.postfx) this.game.scene3d.postfx.flashCA(0.05);
    }
  }

  _spawnMonster() {
    const lim = 24;
    // spawn na borda, afastado do caçador
    let x, z;
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) { x = -lim; z = (Math.random() * 2 - 1) * lim; }
    else if (edge === 1) { x = lim; z = (Math.random() * 2 - 1) * lim; }
    else if (edge === 2) { x = (Math.random() * 2 - 1) * lim; z = -lim; }
    else { x = (Math.random() * 2 - 1) * lim; z = lim; }
    const types = ['slime', 'lobo', 'fungo'];
    const type = types[Math.floor(Math.random() * types.length)];
    const m = new Monster3D(this.game.scene3d, type, x, z);
    this.monsters.push(m);
  }

  _onMonsterKilled(m) {
    // juice de morte (v4 adaptado ao 3D)
    this.game.slowMotion(0.35, 0.3);
    this.game.shake(0.45);
    this.game.flash('#ffffff', 0.2);
    this.game.sfxKill && this.game.sfxKill();
  }

  // Floats de dano em 3D: elemento DOM que sobe e desaparece
  _spawnFloat(x, z, text, color) {
    // projeta a posição 3D para a tela
    const p = this._worldToScreen(x, 1.6, z);
    if (!p) return;
    const el = document.createElement('div');
    el.className = 'float-3d';
    el.textContent = text;
    el.style.color = color;
    el.style.left = p.x + 'px';
    el.style.top = p.y + 'px';
    this.game.uiRoot.appendChild(el);
    this.floats.push({ el, life: 0.8, max: 0.8, startX: p.x, startY: p.y });
  }

  _updateFloats(dt) {
    for (const f of this.floats) {
      f.life -= dt;
      const t = 1 - f.life / f.max;
      f.el.style.opacity = String(1 - t);
      f.el.style.transform = `translateY(${-t * 30}px)`;
    }
    for (const f of this.floats) if (f.life <= 0) f.el.remove();
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  _worldToScreen(x, y, z) {
    const cam = this.game.scene3d.camera;
    const v = new THREE.Vector3(x, y, z).project(cam);
    const w = this.game.canvasWrap.clientWidth;
    const h = this.game.canvasWrap.clientHeight;
    if (v.z > 1) return null; // atrás da câmera
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
  }

  _updateHud() {
    if (!this.hpFill) return;
    const pct = Math.max(0, this.hunter.hp / this.hunter.maxHp);
    this.hpFill.style.width = (pct * 100) + '%';
    // fome decresce
    this.run.hunger = Math.max(0, this.run.hunger - 0.4);
    if (this.staFill) this.staFill.style.width = (this.run.hunger) + '%';
    // combo
    if (this.run.comboTimer > 0) { this.run.comboTimer -= 0.016; if (this.run.comboTimer <= 0) this.run.combo = 0; }
    if (this.comboBadge) {
      if (this.run.combo >= 3) { this.comboBadge.textContent = this.run.combo + 'x COMBO'; this.comboBadge.style.opacity = '1'; }
      else this.comboBadge.style.opacity = '0';
    }
    if (this.potionCountEl) this.potionCountEl.textContent = this.run.potions;
  }

  exit() {
    if (this.joystick) this.joystick.destroy();
    for (const m of this.monsters) m.dispose();
    if (this.world3d) this.world3d.dispose();
    if (this.hunter) this.hunter.dispose();
    this.game.scene3d.setOutlineTargets([]); // sem contorno fora do combate
    this.game.uiRoot.innerHTML = '';
  }
}
