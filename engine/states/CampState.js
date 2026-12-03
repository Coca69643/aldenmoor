// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — CampState (acampamento/hub)
//  Tela de hub em 3D: a cena 3D roda ao fundo, com o UI DOM
//  de progressão e o botão de caça. Transições com fade via Game.
// ============================================================

import { State } from '../StateMachine.js';
import * as THREE from 'three';
import { state, saveSave, ACHIEVEMENTS } from '../../js/core.js';

export class CampState extends State {
  enter() {
    this.game.setContextFps('menu');
    const s = this.game.scene3d;
    s.clear();

    // cena 3D de fundo (solo + elementos, como no BootState)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x1a2418, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    s.add(ground);
    // fogo/acampamento central (luz point + cone)
    this.fire = new THREE.Mesh(
      new THREE.ConeGeometry(0.6, 1.4, 6),
      new THREE.MeshBasicMaterial({ color: 0xff8a3a })
    );
    this.fire.position.set(0, 0.7, 0);
    s.add(this.fire);
    const fireLight = new THREE.PointLight(0xff7a30, 1.2, 20);
    fireLight.position.set(0, 2, 0);
    s.add(fireLight);
    this.fireLight = fireLight;

    // UI DOM
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;
    const achCount = ACHIEVEMENTS.filter((a) => m.achievements[a.id]).length;
    const wrap = document.createElement('div');
    wrap.className = 'camp';
    wrap.innerHTML = `
      <div class="camp-title">ACAMPAMENTO</div>
      <div class="camp-stats">
        <div class="ms-item"><span class="ms-ico">🪙</span><span class="ms-val">${m.gold}</span><span class="ms-lab">ouro</span></div>
        <div class="ms-item"><span class="ms-ico">⚔</span><span class="ms-val">${m.totalKills}</span><span class="ms-lab">abates</span></div>
        <div class="ms-item"><span class="ms-ico">🎖</span><span class="ms-val">${achCount}</span><span class="ms-lab">conquistas</span></div>
        <div class="ms-item"><span class="ms-ico">🧪</span><span class="ms-val">${m.potions || 0}</span><span class="ms-lab">poções</span></div>
      </div>
      <button class="menu-btn primary" data-act="hunt">▶ IR CAÇAR</button>
      <button class="menu-btn" data-act="menu">VOLTAR AO MENU</button>`;
    root.appendChild(wrap);
    wrap.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.act;
        if (act === 'hunt') this.game.goto(this.game.huntState);
        else if (act === 'menu') this.game.goto(this.game.menuState);
      });
    });
    this.t = 0;
  }

  update(dt) {
    this.t += dt;
    // fogo animado
    if (this.fire) {
      const f = 1 + 0.15 * Math.sin(this.t * 8);
      this.fire.scale.set(1, f, 1);
    }
    if (this.fireLight) {
      this.fireLight.intensity = 1.0 + 0.3 * Math.sin(this.t * 10);
    }
  }

  exit() {
    this.game.uiRoot.innerHTML = '';
  }
}
