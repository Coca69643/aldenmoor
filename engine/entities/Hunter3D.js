// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Hunter3D
//  Caçador em 3D low-poly. Movimento no plano XZ (pelo joystick),
//  rotação para a direção do movimento, colisão com a arena.
//  A lógica de movimento é do "esqueleto"; a geometria é a
//  "parte X" (3D).
// ============================================================

import * as THREE from 'three';
import { Materials } from '../scene/Materials.js';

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
    // receita unificada de materiais (direção de arte)
    const matBody = Materials.hunterBody();
    const matAccent = Materials.hunterMetal();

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
      Materials.shadow(0.35)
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

  // Animação com PESO: idle breathing + respiração do corpo.
  // O "peso" vem do amplitude suave e do offset não-linear (não linear =
  // orgânico, não robótico). Roda sempre; o ataque sobrescreve temporariamente.
  update(dt) {
    this._t = (this._t || 0) + dt;
    const t = this._t;
    if (this.body && !this._attacking) {
      // respiração: corpo sobe/desce suavemente (sin não-linear)
      const breathe = Math.sin(t * 1.6) * 0.04;
      this.body.position.y = 1.1 + breathe;
    }
    // cabeça levemente respondendo (follow-through leve)
    if (this.head && !this._attacking) {
      this.head.position.y = 1.9 + Math.sin(t * 1.6 + 0.4) * 0.03;
    }
  }

  // Ataque com PESO: ANTICIPATIVE (o peso recua antes de avançar) +
  // FOLLOW-THROUGH (retorna com inércia). Um arco completo de 0.35s.
  attackAnim(t) {
    if (!this.weapon) return;
    // ciclo: 0.35s. peek no 0.12 (avanço), retorno com overshoot.
    const dur = 0.35;
    const phase = (t % dur) / dur;
    // ease: antecipação (recuo) até 0.15, golpe 0.15-0.3, retorno
    let k = 0;
    if (phase < 0.15) k = -0.5 * (phase / 0.15);        // recuo
    else if (phase < 0.3) k = (phase - 0.15) / 0.15;    // golpe
    else k = 1 - (phase - 0.3) / 0.7;                   // retorno com inércia
    // weapon scale + leve rotação (swing)
    const swing = 1 + 0.35 * Math.max(0, k);
    this.weapon.scale.set(1, swing, 1);
    this.weapon.rotation.z = -0.4 * k;
  }

  // Sinal de ataque (hook do combate): usa o ataque com peso.
  attackPulse(t) {
    this._attacking = true;
    this.attackAnim(t);
  }

  // Quando o ataque termina, volta ao idle.
  _endAttack() {
    this._attacking = false;
    if (this.weapon) { this.weapon.scale.set(1, 1, 1); this.weapon.rotation.z = 0; }
  }

  dispose() {
    this.scene3d.remove(this.group);
    this.scene3d._disposeObject(this.group);
  }
}
