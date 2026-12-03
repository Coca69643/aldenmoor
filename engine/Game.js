// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Game (Motor Raiz)
//  Loop principal, juice (game feel), máquina de estados, input
//  e a cena 3D. O "esqueleto" (fluxo) fica na StateMachine; a
//  "parte X" (3D) fica na Scene3D. Este Game é a costura entre
//  os dois, sem depender de regras de jogo específicas.
// ============================================================

import { StateMachine } from './StateMachine.js';
import { Scene3D } from './scene/Scene3D.js';
import { getQualityTier, QUALITY_TIERS } from '../js/core.js';

export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.uiRoot = document.getElementById('ui-root');
    this.canvasWrap = document.getElementById('canvas-wrap');

    // v5 — qualidade / tiers (define o look do post-processing)
    this.quality = getQualityTier();
    this.qPreset = QUALITY_TIERS[this.quality];

    // ---------- Parte X: render 3D ----------
    this.scene3d = new Scene3D(this.canvas, this.quality);

    // ---------- máquina de estados (esqueleto) ----------
    this.sm = new StateMachine(this);

    // ---------- loop / juice ----------
    this.lastTime = 0;
    this.paused = false;

    // game feel / juice (v4, agora aplicado no 3D)
    this.shakeAmount = 0;
    this.shakeOffset = { x: 0, y: 0 };
    this.hitStopTimer = 0;
    this.slowScale = 1;
    this.slowTimer = 0;
    this.flashColor = null;
    this.flashAlpha = 0;
    this.flashOverlay = null; // overlay DOM para flash

    // qualidade / tiers (v4) + FPS por contexto (qualidade já definida acima)
    this.targetFps = 60;
    this.frameAccum = 0;

    this._setupFlashOverlay();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));

    document.addEventListener('visibilitychange', () => {
      this.paused = document.hidden;
      if (!this.paused) this.lastTime = performance.now();
    });

    // primeira interação destrava o áudio
    const unlock = () => { if (window.__aldenmoorResumeAudio) window.__aldenmoorResumeAudio(); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }

  _setupFlashOverlay() {
    const ov = document.createElement('div');
    ov.id = 'flash-overlay';
    ov.style.cssText =
      'position:absolute;inset:0;z-index:9998;pointer-events:none;opacity:0;transition:none;';
    this.canvasWrap.appendChild(ov);
    this.flashOverlay = ov;

    // v5 — overlay de transição entre estados (fade in/out suave)
    const tr = document.createElement('div');
    tr.id = 'transition-overlay';
    tr.style.cssText =
      'position:absolute;inset:0;z-index:9999;pointer-events:none;background:#0a0806;opacity:0;' +
      'transition:opacity .28s ease;';
    this.canvasWrap.appendChild(tr);
    this.transitionOverlay = tr;
  }

  // v5 — transição entre estados com fade. O overlay escurece, troca
  // o estado, e clareia — dá fluidez à mudança de tela.
  transitionTo(state) {
    const ov = this.transitionOverlay;
    if (!ov) { this.sm.setState(state); return; }
    ov.style.opacity = '1';
    setTimeout(() => {
      this.sm.setState(state);
      // pede um frame antes de clarear
      requestAnimationFrame(() => { ov.style.opacity = '0'; });
    }, 280);
  }

  // ============ API DE JUICE (3D) ============
  shake(amount) {
    this.shakeAmount = Math.min(1.4, this.shakeAmount + amount);
  }
  hitStop(sec) {
    this.hitStopTimer = Math.max(this.hitStopTimer, sec);
  }
  slowMotion(scale, sec) {
    this.slowScale = scale;
    this.slowTimer = Math.max(this.slowTimer, sec);
  }
  flash(color, alpha = 0.5) {
    this.flashColor = color;
    this.flashAlpha = alpha;
  }
  setContextFps(ctx) {
    this.targetFps = ctx === 'combat' ? 60 : 30;
    // budget de frame time (ms) para a resolução adaptiva
    if (this.scene3d) this.scene3d.setTargetFpsMs(this.targetFps === 60 ? 16.6 : 33.3);
  }

  resize() {
    const aw = this.canvasWrap.clientWidth;
    const ah = this.canvasWrap.clientHeight;
    this.scene3d.resize(aw, ah);
  }

  goto(state) {
    this.transitionTo(state);
  }

  loop(now) {
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (dt < 0) dt = 0;
    if (dt > 0.1) dt = 0.1;

    // cap de FPS por contexto (v4)
    const interval = 1 / this.targetFps;
    this.frameAccum += dt;
    if (this.frameAccum < interval) {
      requestAnimationFrame((t) => this.loop(t));
      return;
    }
    this.frameAccum -= interval;

    // juice: hit-stop (freeze) e slow-motion
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      dt = 0;
    }
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowScale = 1;
    }
    dt = dt * this.slowScale;

    // shake (em 3D: offset da câmera)
    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 3.2);
      const shakeScale = (this.qPreset && this.qPreset.shake) ? this.qPreset.shake : 1;
      const mag = this.shakeAmount * 0.35 * shakeScale;
      this.shakeOffset.x = (Math.random() * 2 - 1) * mag;
      this.shakeOffset.y = (Math.random() * 2 - 1) * mag;
    } else {
      this.shakeOffset.x = 0;
      this.shakeOffset.y = 0;
    }
    // flash decai
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 4);

    if (!this.paused && this.sm.current) {
      this.sm.update(dt);
      // aplica shake na câmera antes do render
      const cam = this.scene3d.camera;
      if (this.shakeOffset.x || this.shakeOffset.y) {
        cam.position.x += this.shakeOffset.x;
        cam.position.y += this.shakeOffset.y;
      }
      // mede o tempo de render para a resolução adaptiva
      const ft0 = performance.now();
      this.scene3d.render(dt);
      const frameTime = performance.now() - ft0;
      this.scene3d.updateAdaptive(frameTime);
      // flash DOM
      if (this.flashOverlay && this.flashAlpha > 0 && this.flashColor) {
        this.flashOverlay.style.background = this.flashColor;
        this.flashOverlay.style.opacity = String(this.flashAlpha);
      } else if (this.flashOverlay) {
        this.flashOverlay.style.opacity = '0';
      }
    }
    requestAnimationFrame((t) => this.loop(t));
  }

  start() {
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }
}
