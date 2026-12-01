// ============================================================
//  Aldenmoor: A Caçada — Entry Point
//  Canvas, loop principal, gestão de telas e ajuste de tela.
// ============================================================

import { VW, VH, state, getQualityTier, QUALITY_TIERS } from './core.js';
import * as SFX from './audio.js';
import { SplashScreen } from './screens.js';

export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.uiRoot = document.getElementById('ui-root');
    this.canvasWrap = document.getElementById('canvas-wrap');

    this.current = null;
    this.lastTime = 0;
    this.paused = false;

    // ============ GAME FEEL / JUICE (v4) ============
    // Sistema central de feedback sensorial: screen shake, hit-stop
    // (freeze frame) e slow-motion. Os screens chamam shake()/hitStop()/
    // slowMotion() e o loop aplica os efeitos no dt e na renderização.
    this.shakeAmount = 0;       // 0..1 (soma de impactos, decai)
    this.shakeOffset = { x: 0, y: 0 };
    this.hitStopTimer = 0;      // segundos de freeze frame restante
    this.slowScale = 1;         // multiplicador de dt (1 = normal)
    this.slowTimer = 0;         // tempo restante do slow-motion
    this.flashColor = null;     // flash de tela (cor) a desenhar
    this.flashAlpha = 0;

    // v4 — QUALIDADE / TIERS DE DISPOSITIVO (entrada → topo de linha)
    // FPS por contexto: 60 em combate, 30 em menus/telas — FPS estável
    // > FPS alto instável, e reduz o estresse térmico em sessões longas.
    this.quality = getQualityTier();
    this.qPreset = QUALITY_TIERS[this.quality];
    this.targetFps = 60;
    this.frameAccum = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    document.addEventListener('visibilitychange', () => {
      this.paused = document.hidden;
      if (!this.paused) this.lastTime = performance.now();
    });

    // primeira interação destrava o áudio
    const unlock = () => { SFX.resumeAudio(); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    this.goto(new SplashScreen(this));
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  resize() {
    // contém o canvas 16:9 na tela, mantendo pixels quadrados
    const aw = this.canvasWrap.clientWidth;
    const ah = this.canvasWrap.clientHeight;
    const scale = Math.min(aw / VW, ah / VH);
    const w = Math.max(1, Math.floor(VW * scale));
    const h = Math.max(1, Math.floor(VH * scale));
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.canvas.width = VW;
    this.canvas.height = VH;
  }

  // ============ API DE JUICE ============
  // Screen shake: amplitude 0..1, soma e decai suavemente.
  shake(amount) {
    this.shakeAmount = Math.min(1.4, this.shakeAmount + amount);
  }
  // Hit-stop: freeze frame de `sec` segundos no impacto (2-4 frames = 30-65ms).
  hitStop(sec) {
    this.hitStopTimer = Math.max(this.hitStopTimer, sec);
  }
  // Slow-motion: temporal de `scale` por `sec` segundos, depois volta a 1.
  slowMotion(scale, sec) {
    this.slowScale = scale;
    this.slowTimer = Math.max(this.slowTimer, sec);
  }
  // Flash de tela (ex: branco em hit, vermelho em dano).
  flash(color, alpha = 0.5) {
    this.flashColor = color;
    this.flashAlpha = alpha;
  }
  // v4 — define a taxa alvo por contexto: 'combat' (60) ou 'menu' (30).
  setContextFps(ctx) {
    this.targetFps = ctx === 'combat' ? 60 : 30;
  }

  goto(screen) {
    if (this.current && this.current.exit) this.current.exit();
    this.current = screen;
    this.setContextFps('menu'); // telas de menu/hub: 30 FPS
    if (this.current.enter) this.current.enter();
  }

  loop(now) {
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (dt < 0) dt = 0;
    if (dt > 0.1) dt = 0.1; // evita spiral de morte (troca de aba etc.)

    // v4 — CAP DE FPS POR CONTEXTO: só roda simulação+render quando o
    // acumulado atinge o intervalo do FPS alvo. FPS estável (60 combate /
    // 30 menus) > FPS alto instável, e reduz aquecimento em sessões longas.
    const interval = 1 / this.targetFps;
    this.frameAccum += dt;
    if (this.frameAccum < interval) {
      requestAnimationFrame((t) => this.loop(t));
      return;
    }
    this.frameAccum -= interval;

    // --- atualiza juice ---
    // hit-stop: enquanto ativo, não atualiza a simulação (freeze frame)
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      dt = 0;
    }
    // slow-motion: reduz o dt
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowScale = 1;
    }
    dt = dt * this.slowScale;
    if (dt > 0.05) dt = 0.05; // evita grandes saltos

    // screen shake: offset aleatório decrescente
    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 3.2);
      const shakeScale = (this.qPreset && this.qPreset.shake) ? this.qPreset.shake : 1;
      const mag = this.shakeAmount * 7 * shakeScale; // amplitude máxima em px
      this.shakeOffset.x = (Math.random() * 2 - 1) * mag;
      this.shakeOffset.y = (Math.random() * 2 - 1) * mag;
    } else {
      this.shakeOffset.x = 0;
      this.shakeOffset.y = 0;
    }
    // flash decai
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 4);

    if (!this.paused && this.current) {
      if (this.current.update) this.current.update(dt);
      // limpa e renderiza o mundo com o offset de shake
      this.ctx.save();
      this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);
      this.ctx.clearRect(-4, -4, VW + 8, VH + 8);
      this.ctx.fillStyle = '#000';
      this.ctx.fillRect(-4, -4, VW + 8, VH + 8);
      if (this.current.render) this.current.render(this.ctx);
      this.ctx.restore();
      // flash de tela (por cima do shake)
      if (this.flashAlpha > 0 && this.flashColor) {
        this.ctx.fillStyle = this.flashColor;
        this.ctx.globalAlpha = this.flashAlpha;
        this.ctx.fillRect(0, 0, VW, VH);
        this.ctx.globalAlpha = 1;
      }
    }
    requestAnimationFrame((t) => this.loop(t));
  }
}

// inicia após o DOM estar pronto
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new Game());
} else {
  new Game();
}
