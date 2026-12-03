// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Entry Point
//  Instancia o motor (Game) e os estados iniciais. O fluxo
//  começa em BootState (mostra a cena 3D) e vai para MenuState.
// ============================================================

import { Game } from './engine/Game.js';
import { BootState } from './engine/states/BootState.js';
import { MenuState } from './engine/states/MenuState.js';
import { CampState } from './engine/states/CampState.js';
import { HuntState } from './engine/states/HuntState.js';
import * as SFX from './js/audio.js';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar } from '@capacitor/status-bar';

// resume de áudio na primeira interação (motor raiz usa window.__aldenmoorResumeAudio)
window.__aldenmoorResumeAudio = () => SFX.resumeAudio();

// v5 — inicialização NATIVA: trava landscape, esconde a status bar.
// Só roda no app real (Capacitor); no browser de desk/web o CSS trata.
// Isso tira o app da "fase de site disfarçado de app".
async function initNative() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch (e) { /* alguns dispositivos não suportam lock */ }
  try {
    await StatusBar.hide();
  } catch (e) { /* ignora */ }
}
initNative();

const game = new Game();

// estados do esqueleto
game.bootState = new BootState(game);
game.menuState = new MenuState(game);
game.campState = new CampState(game);
game.huntState = new HuntState(game);
game.huntState.biomeId = 'floresta';

// inicia no BootState (mostra a cena 3D), depois vai para o menu
game.goto(game.bootState);
game.start();

// exposto para调试 / testes
window.__aldenmoor = game;
