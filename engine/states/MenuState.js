// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — MenuState (esqueleto)
//  Tela de menu do motor. Renderiza o UI DOM e gerencia as
//  transições de estado. A cena 3D pode continuar rodando
//  ao fundo (a "parte X" separada do esqueleto do menu).
// ============================================================

import { State } from '../StateMachine.js';
import { state, saveSave, QUALITY_TIERS, setQualityTier, ACHIEVEMENTS } from '../../js/core.js';

export class MenuState extends State {
  enter() {
    this.game.setContextFps('menu');
    const root = this.game.uiRoot;
    root.innerHTML = '';
    const m = state.meta;
    const achCount = ACHIEVEMENTS.filter((a) => m.achievements[a.id]).length;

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

  update(dt) {
    // o menu não roda simulação; a cena 3D ao fundo segue pelo render do Game
  }

  exit() {
    this.game.uiRoot.innerHTML = '';
  }
}
