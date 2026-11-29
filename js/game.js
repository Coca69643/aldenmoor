// ============================================================
//  Aldenmoor: A Caçada — Entry Point
//  Canvas, loop principal, gestão de telas e ajuste de tela.
// ============================================================

import { VW, VH, state } from './core.js';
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

  goto(screen) {
    if (this.current && this.current.exit) this.current.exit();
    this.current = screen;
    if (this.current.enter) this.current.enter();
  }

  loop(now) {
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (dt > 0.05) dt = 0.05; // evita grandes saltos
    if (!this.paused && this.current) {
      if (this.current.update) this.current.update(dt);
      // limpa e renderiza o mundo (apenas telas com render)
      this.ctx.clearRect(0, 0, VW, VH);
      this.ctx.fillStyle = '#000';
      this.ctx.fillRect(0, 0, VW, VH);
      if (this.current.render) this.current.render(this.ctx);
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
