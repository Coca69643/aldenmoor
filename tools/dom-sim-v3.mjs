// Simulação DOM v3: instancia o Game com jsdom e percorre as telas principais
// (menu, acampamento, caçada, combate) para garantir 0 erros de runtime.
import { JSDOM } from 'jsdom';
import { SplashScreen, CampScreen, HuntScreen, HelpScreen, AchievementsScreen } from '../js/screens.js';

const dom = new JSDOM(`<!DOCTYPE html><html><body>
  <div id="app">
    <div id="canvas-wrap">
      <canvas id="game-canvas" width="480" height="270"></canvas>
      <div id="ui-root"></div>
    </div>
    <div id="rotate-warning"></div>
  </div></body></html>`, { pretendToBeVisual: true, url: 'https://localhost/' });

const { window } = dom;
// stubs necessários
globalThis.window = window;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.document = window.document;
globalThis.HTMLElement = window.HTMLElement;
globalThis.HTMLCanvasElement = window.HTMLCanvasElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.Event = window.Event;
globalThis.MouseEvent = window.MouseEvent;
// jsdom não implementa PointerEvent; usa MouseEvent como base
class PointerEventStub extends window.MouseEvent {
  constructor(type, init = {}) { super(type, init); }
}
globalThis.PointerEvent = PointerEventStub;
window.PointerEvent = PointerEventStub;
globalThis.localStorage = window.localStorage;
globalThis.performance = { now: () => Date.now() };
globalThis.requestAnimationFrame = (fn) => 0;
globalThis.cancelAnimationFrame = () => {};

// stub de AudioContext (jsdom não tem)
const gainStub = { connect() {}, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} } };
window.AudioContext = function () {
  return { createGain: () => gainStub, createOscillator: () => ({ connect() {}, start() {}, stop() {}, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: '' }), createBuffer: () => ({ getChannelData: () => new Float32Array(8) }), createBufferSource: () => ({ connect() {}, start() {}, buffer: null }), createBiquadFilter: () => ({ connect() {}, type: '', frequency: { value: 0, setValueAtTime() {} } }), destination: {}, currentTime: 0, sampleRate: 44100, state: 'running', resume() {} };
};
globalThis.AudioContext = window.AudioContext;

// stub de canvas 2d (jsdom não implementa getContext sem o pacote 'canvas')
const gradStub = { addColorStop() {} };
const stubCtx = new Proxy({}, {
  get(t, p) {
    if (p in t) return t[p];
    if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createPattern') return () => gradStub;
    if (p === 'measureText') return () => ({ width: 10 });
    if (p === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
    if (p === 'getContextAttributes') return () => ({});
    return () => {};
  },
  set(t, p, v) { t[p] = v; return true; },
});
// sobrescreve getContext do canvas com o stub
const canvasEl = window.document.getElementById('game-canvas');
canvasEl.getContext = () => stubCtx;
// o Game lê canvas.width/height — garante valores
canvasEl.width = 480; canvasEl.height = 270;

// confirma / serviceWorker
globalThis.navigator.serviceWorker = undefined;

let errors = [];
window.addEventListener('error', (e) => errors.push(e.message));

const { Game } = await import('../js/game.js');
let game;
try {
  game = new Game();
} catch (e) {
  console.error('Erro ao instanciar Game:', e.message, e.stack);
  process.exit(1);
}

const steps = [];
function step(name, fn) {
  try { fn(); steps.push({ name, ok: true }); }
  catch (e) { steps.push({ name, ok: false, err: e.message }); }
}

// 1. Menu principal (SplashScreen) — logo à esquerda, botões à direita
step('menu principal渲染', () => {
  // game já está no SplashScreen
  const ui = game.uiRoot;
  if (!ui.querySelector('.menu')) throw new Error('menu não renderizado');
  if (!ui.querySelector('.menu-btn.primary')) throw new Error('botão CAÇAR ausente');
  if (!ui.querySelector('.menu-stats')) throw new Error('estatísticas ausentes');
});

// 2. Vai para Conquistas
step('tela conquistas', () => {
  game.goto(new AchievementsScreen(game));
  if (!game.uiRoot.querySelector('.ach-grid')) throw new Error('grid de conquistas ausente');
});

// 3. Menu → Acampamento
step('acampamento', () => {
  game.goto(new SplashScreen(game));
  game.goto(new CampScreen(game));
  if (!game.uiRoot.querySelector('.camp')) throw new Error('acampamento não renderizado');
});

// 4. Caçada (HuntScreen) — entra em combate, testa TIRO e ESQ
step('caçada + combate v3', () => {
  game.goto(new HuntScreen(game, 'floresta', false));
  const h = game.current;
  if (!h) throw new Error('HuntScreen não entrou');
  // força entrar em fight
  h.phase = 'fight';
  h.startNode({ kind: 'combate', scale: 1 });
  // simula alguns frames
  for (let i = 0; i < 60; i++) {
    h.update(0.016);
    h.render(game.ctx);
  }
  // testa TIRO (hold)
  h.attackHeld = true;
  for (let i = 0; i < 30; i++) h.update(0.016);
  h.attackHeld = false;
  // testa ESQ (dash)
  const dashBtn = game.uiRoot.querySelector('.dash-btn');
  if (!dashBtn) throw new Error('botão ESQ ausente');
  dashBtn.dispatchEvent(new PointerEventStub('pointerdown', { bubbles: true }));
  for (let i = 0; i < 30; i++) h.update(0.016);
  // testa escolhas do mapa (diferenciadas)
  h.phase = 'map';
  h.openMapChoice();
  const nodeCards = game.uiRoot.querySelectorAll('.node-card');
  if (nodeCards.length < 2) throw new Error('cards de nó ausentes');
});

// 5. Help
step('tela ajuda', () => {
  game.goto(new HelpScreen(game));
  if (!game.uiRoot.querySelector('.help-grid')) throw new Error('ajuda ausente');
});

let fail = 0;
for (const s of steps) {
  console.log((s.ok ? '✓' : '✗') + ' ' + s.name + (s.ok ? '' : ' -> ' + s.err));
  if (!s.ok) fail++;
}
if (errors.length) { console.log('window errors:', errors); fail++; }
console.log(`\nDOM SIMULATION v3: ${steps.length - fail}/${steps.length} passou, ${errors.length} errors globais`);
process.exit(fail > 0 ? 1 : 0);
