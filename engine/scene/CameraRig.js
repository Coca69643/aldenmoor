// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — CameraRig
//  Câmera de jogo arcade: ângulo fixo inclinado (top-down com
//  perspectiva), que segue o caçador com suavidade. O movimento
//  do jogador é no plano XZ; a câmera não gira com ele (menos
//  desorientação em mobile).
// ============================================================

import * as THREE from 'three';

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    // posição relativa ao alvo (caçador): acima e atrás, olhando para a frente
    this.offset = new THREE.Vector3(0, 11, 13);
    this.lookOffset = new THREE.Vector3(0, 0, 0);
    this.target = new THREE.Vector3(0, 0, 0);
    this.smooth = 8; // suavidade do seguimento
    this._tmp = new THREE.Vector3();
  }

  setTarget(x, y, z) {
    this.target.set(x, y, z);
  }

  update(dt) {
    // posição desejada = alvo + offset
    this._tmp.copy(this.target).add(this.offset);
    // suaviza o seguimento
    const k = Math.min(1, this.smooth * dt);
    this.camera.position.lerp(this._tmp, k);
    // olha para alvo + lookOffset
    const look = this._tmp2 || (this._tmp2 = new THREE.Vector3());
    look.copy(this.target).add(this.lookOffset);
    this.camera.lookAt(look);
  }
}
