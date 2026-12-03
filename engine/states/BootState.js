// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — BootState
//  Estado inicial do motor. Mostra que o esqueleto funciona:
//  limpa a cena, monta uma cena 3D de prova (solo + objeto
//  giratório + luz) e transiciona para o MenuState. A "parte X"
//  (3D) é montada aqui sem que o fluxo do jogo precise saber.
// ============================================================

import { State } from '../StateMachine.js';
import * as THREE from 'three';

export class BootState extends State {
  enter() {
    this.game.setContextFps('menu');
    const s = this.game.scene3d;
    s.clear();

    // solo (plano)
    const groundGeo = new THREE.PlaneGeometry(400, 400);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x1a2418, roughness: 1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    s.add(ground);

    // objeto de prova (icosaedro) que gira
    this.cube = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.2, 0),
      new THREE.MeshStandardMaterial({ color: 0xc9a84c, roughness: 0.4, metalness: 0.2 })
    );
    this.cube.position.set(0, 3, 0);
    s.add(this.cube);

    // alguns "montes" low-poly para dar profundidade
    for (let i = 0; i < 6; i++) {
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(6 + i, 4 + i, 5),
        new THREE.MeshStandardMaterial({ color: 0x243a20, roughness: 1 })
      );
      const a = (i / 6) * Math.PI * 2;
      hill.position.set(Math.cos(a) * 40, 2, Math.sin(a) * 40);
      s.add(hill);
    }

    this.t = 0;
    // prova rápida: após 1.2s vai para o menu
    this.bootTimer = 1.2;
  }

  update(dt) {
    this.t += dt;
    if (this.cube) {
      this.cube.rotation.y += dt * 0.8;
      this.cube.rotation.x += dt * 0.3;
    }
    if (this.bootTimer > 0) {
      this.bootTimer -= dt;
      if (this.bootTimer <= 0 && this.game.sm.current === this) {
        // na primeira etapa, volta para o menu (esqueleto)
        this.game.goto(this.game.menuState);
      }
    }
  }

  exit() {
    this.cube = null;
  }
}
