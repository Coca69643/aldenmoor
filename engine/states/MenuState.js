// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — MenuState (esqueleto)
//  Tela de menu IMERSIVA: um backdrop 3D animado (solo, props,
//  objeto central girando, câmera orbitando lenta) rodando ao
//  fundo, com o UI DOM por cima. Menu nativo ao mundo 3D, não
//  um painel SaaS plano — o que tira o "cara de IA".
// ============================================================

import { State } from '../StateMachine.js';
import * as THREE from 'three';
import { Materials } from '../scene/Materials.js';
import { state, saveSave, QUALITY_TIERS, setQualityTier, ACHIEVEMENTS } from '../../js/core.js';

export class MenuState extends State {
  enter() {
    this.game.setContextFps('menu');
    const s = this.game.scene3d;
    s.clear();
    this._buildBackdrop(s);

    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;
    const achCount = ACHIEVEMENTS.filter((a) => m.achievements[a.id]).length;

    // painel diegético: fundo escuro translúcido para legibilidade
    const wrap = document.createElement('div');
    wrap.className = 'menu';
    wrap.innerHTML = `
      <div class="menu-left">
        <div class="sp-logo">
          <span class="sp-sword">⚔</span>
          <div class="sp-title">ALDENMOOR</div>
          <div class="sp-sub">A CAÇADA · v5 3D</div>
          <div class="sp-tag">RPG de caça · Monster Hunter × Roguelike × 3D</div>
          <div class="sp-note">100% offline · mobile landscape · motor 3D próprio</div>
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
          <button class="menu-btn primary" data-act="hunt">▶ CAÇAR NO MUNDO 3D</button>
          <button class="menu-btn" data-act="camp">ACAMPAMENTO</button>
          <button class="menu-btn" data-act="world">EXPLORAR CENA 3D</button>
          <button class="menu-btn" data-act="quality">QUALIDADE ${this.game.quality.toUpperCase()}</button>
          <div class="menu-row">
            <button class="menu-toggle" data-act="reset">RESET</button>
          </div>
        </div>
      </div>`;
    root.appendChild(wrap);

    wrap.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.act;
        if (act === 'hunt') {
          this.game.goto(this.game.huntState);
        } else if (act === 'camp') {
          this.game.goto(this.game.campState);
        } else if (act === 'world') {
          this.game.goto(this.game.bootState);
        } else if (act === 'quality') {
          const order = ['low', 'mid', 'high'];
          const next = order[(order.indexOf(this.game.quality) + 1) % order.length];
          this.game.quality = next;
          this.game.qPreset = QUALITY_TIERS[next];
          setQualityTier(next);
          this.enter();
        } else if (act === 'reset') {
          if (confirm('Apagar toda a progressão?')) {
            state.meta = {
              gold: 0, totalKills: 0, bestRun: 0, eliteKills: 0, achievements: {},
              potions: 0, facilities: {}, settings: { sfx: true, music: false },
            };
            saveSave();
            this.enter();
          }
        }
      });
    });
  }

  // Backdrop 3D imersivo: solo, props low-poly, um objeto hero central
  // girando (replica o caçador/caça) e câmera orbitando lenta. A
  // atmosfera vem do post-processing (vignette/grain/tone mapping).
  _buildBackdrop(s) {
    const g = new THREE.Group();
    // solo
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      Materials.ground(0x161a12)
    );
    ground.rotation.x = -Math.PI / 2;
    g.add(ground);

    // props low-poly (montes) ao redor para profundidade
    for (let i = 0; i < 10; i++) {
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(8 + i, 5 + i, 5),
        Materials.prop(0x243a20)
      );
      const a = (i / 10) * Math.PI * 2;
      hill.position.set(Math.cos(a) * 50, 2.5, Math.sin(a) * 50);
      g.add(hill);
    }

    // objeto hero central: um icosaedro "cristal/espada" girando
    this.hero = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.4, 0),
      Materials.hunterMetal()
    );
    this.hero.position.set(0, 3.4, -4);
    g.add(this.hero);
    // halos de luz ao redor do hero (atmosfera)
    this.heroHalo = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.08, side: THREE.BackSide, depthWrite: false })
    );
    this.heroHalo.position.copy(this.hero.position);
    g.add(this.heroHalo);

    s.add(g);
    this.backdrop = g;
    // ângulo de orbit da câmera
    this._orbit = 0;
    this._camBase = s.camera.position.clone();
  }

  update(dt) {
    // rotação do hero + orbit lenta da câmera (cena 3D rodando ao fundo)
    if (this.hero) {
      this.hero.rotation.y += dt * 0.5;
      this.hero.rotation.x += dt * 0.2;
    }
    if (this.heroHalo) {
      this.heroHalo.rotation.y -= dt * 0.3;
    }
    if (this.backdrop) {
      this._orbit += dt * 0.08;
      const cam = this.game.scene3d.camera;
      const r = 16;
      cam.position.set(Math.sin(this._orbit) * r, 9, Math.cos(this._orbit) * r);
      cam.lookAt(0, 2.5, -2);
    }
  }

  exit() {
    this.game.uiRoot.innerHTML = '';
    if (this.backdrop) {
      this.game.scene3d.remove(this.backdrop);
      this.game.scene3d._disposeObject(this.backdrop);
      this.backdrop = null;
    }
  }
}
