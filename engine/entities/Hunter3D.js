// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Hunter3D
//  Caçador em 3D low-poly. Movimento no plano XZ (pelo joystick),
//  rotação para a direção do movimento, colisão com a arena.
//  A lógica de movimento é do "esqueleto"; a geometria é a
//  "parte X" (3D).
// ============================================================

import * as THREE from 'three';

export const ARENA_HALF = 28; // meia-largura da arena 3D (match com World3D)

export class Hunter3D {
  constructor(scene3d) {
    this.scene3d = scene3d;
    this.group = new THREE.Group();
    this._build();
    scene3d.add(this.group);

    // estado de movimento (esqueleto)
    this.pos = new THREE.Vector3(0, 0, 0);
    this.facing = 0;        // ângulo de rotação (y)
    this.speed = 7.5;
    this.vx = 0;
    this.vz = 0;

    // objeto de referência para o movimento
    this.group.position.copy(this.pos);
  }

  _build() {
    const matBody = new THREE.MeshStandardMaterial({ color: 0x3a4a6a, roughness: 0.7, flatShading: true });
    const matAccent = new THREE.MeshStandardMaterial({ color: 0xc9a84c, roughness: 0.5, metalness: 0.2, flatShading: true });

    // corpo
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.9, 4, 8), matBody);
    body.position.y = 1.1;
    this.group.add(body);

    // cabeça
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), matAccent);
    head.position.y = 1.9;
    this.group.add(head);

    // arma (arco/espada) à direita
    const weapon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), matAccent);
    weapon.position.set(0.55, 1.1, 0.2);
    this.group.add(weapon);
    this.weapon = weapon;

    // sombra simple (blob): disco escuro no solo
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.group.add(shadow);
    this.shadow = shadow;
  }

  // Movimento: vetor de entrada (x, z) normalizado do joystick.
  move(ix, iz, dt) {
    // direção de movimento
    const len = Math.hypot(ix, iz);
    if (len > 0.01) {
      const nx = ix / len;
      const nz = iz / len;
      this.vx = nx * this.speed;
      this.vz = nz * this.speed;
      // rotação suave para a direção do movimento (eixo X)
      const targetFacing = Math.atan2(nx, nz);
      // suaviza a rotação
      let diff = targetFacing - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, 10 * dt);
    } else {
      this.vx = 0;
      this.vz = 0;
    }

    this.pos.x += this.vx * dt;
    this.pos.z += this.vz * dt;

    // colisão com a arena (limitar)
    const lim = ARENA_HALF - 1;
    this.pos.x = Math.max(-lim, Math.min(lim, this.pos.x));
    this.pos.z = Math.max(-lim, Math.min(lim, this.pos.z));

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.facing;
  }

  // sinal de ataque (pulso da arma) — hook para o combate (etapa 3)
  attackPulse(t) {
    if (this.weapon) {
      const s = 1 + 0.25 * Math.sin(t * 30);
      this.weapon.scale.set(1, s, 1);
    }
  }

  dispose() {
    this.scene3d.remove(this.group);
    this.scene3d._disposeObject(this.group);
  }
}
