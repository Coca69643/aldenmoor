// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — HuntState
//  Estado de caça (esqueleto). Coordena o mundo 3D, o caçador
//  e a câmera, e lê o input (joystick). A lógica de movimento
//  é aqui; a renderização é delegada ao Game.scene3d (parte X).
// ============================================================

import { State } from '../StateMachine.js';
import { World3D } from '../scene/World3D.js';
import { CameraRig } from '../scene/CameraRig.js';
import { Hunter3D } from '../entities/Hunter3D.js';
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
    this.camera = new CameraRig(s.camera);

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

    // HUD simples
    this.hud = document.createElement('div');
    this.hud.className = 'hud';
    this.hud.innerHTML = `
      <div class="hud-tl">
        <div class="bar hp"><div class="bar-fill" style="width:100%"></div><span class="bar-label">VITALIDADE</span></div>
      </div>
      <div class="hud-tc"><div id="biome-name">${biome.toUpperCase()}</div></div>`;
    root.appendChild(this.hud);

    this.t = 0;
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

    // pulso da arma se atacar
    if (this.attackHeld) this.hunter.attackPulse(this.t);
    else if (this.hunter.weapon) this.hunter.weapon.scale.set(1, 1, 1);

    // câmera segue o caçador
    this.camera.setTarget(this.hunter.pos.x, 1, this.hunter.pos.z);
    this.camera.update(dt);
  }

  exit() {
    if (this.joystick) this.joystick.destroy();
    if (this.world3d) this.world3d.dispose();
    if (this.hunter) this.hunter.dispose();
    this.game.uiRoot.innerHTML = '';
  }
}
