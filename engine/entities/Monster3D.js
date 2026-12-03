// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Monster3D
//  Monstro 3D low-poly. Lógica de combate (HP, AI de perseguição,
//  tell de windup, ataque) é do "esqueleto"; a geometria é a
//  "parte X". Reutiliza a profundidade de combate da v4 (tells).
// ============================================================

import * as THREE from 'three';
import { ARENA_HALF } from './Hunter3D.js';
import { Materials } from '../scene/Materials.js';

const TYPE_COLORS = {
  slime: 0x5aaa5a, lobo: 0x8a6a4a, fungo: 0xb040a0,
  sapo: 0x4a7a5a, golem: 0x7a7a8a, aranha: 0x4a3a5a,
};

export class Monster3D {
  constructor(scene3d, type, x, z, dmg = 8, hp = 30) {
    this.scene3d = scene3d;
    this.type = type;
    this.hp = hp;
    this.maxHp = hp;
    this.dmg = dmg;
    this.speed = 3.2;
    this.pos = new THREE.Vector3(x, 0, z);
    this.facing = 0;
    this.alive = true;
    this.hurtFlash = 0;
    this.tell = 0;        // windup restante
    this.atkCd = 0;
    this._build();
  }

  _build() {
    const color = TYPE_COLORS[this.type] || 0x9a4a4a;
    // receita unificada: corpo do monstro com a receita estilizada
    const mat = Materials.monsterBody(color);
    this.group = new THREE.Group();

    // corpo do monstro (formato variante por tipo)
    let body;
    if (this.type === 'slime' || this.type === 'sapo') {
      body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), mat);
      body.scale.y = 0.7;
    } else if (this.type === 'lobo' || this.type === 'aranha') {
      body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), mat);
    } else {
      body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    }
    body.position.y = 0.9;
    this.group.add(body);
    this.body = body;

    // olhos (accent) — sempre legíveis
    const eyeMat = Materials.monsterEye();
    const eyeGeo = new THREE.SphereGeometry(0.1, 6, 6);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.25, 1.0, 0.55);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.25, 1.0, 0.55);
    this.group.add(eyeL, eyeR);

    // glow do tell (invisível até o windup)
    this.tellGlow = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0 })
    );
    this.tellGlow.position.y = 0.9;
    this.group.add(this.tellGlow);

    // sombra
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.7, 12),
      Materials.shadow(0.3)
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.group.add(shadow);

    this.group.position.copy(this.pos);
    this.scene3d.add(this.group);
  }

  // AI de perseguição + tell + ataque. `target` é o caçador (Hunter3D).
  update(dt, target, world) {
    if (!this.alive) return;
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 4);
    if (this.atkCd > 0) this.atkCd -= dt;
    this._t = (this._t || 0) + dt;

    // tell de windup: durante, não se move
    if (this.tell > 0) {
      this.tell -= dt;
      // squish de antecipação: o corpo se comprime e estica (peso/energia
      // acumulando) — o "senhorarriga" antes do golpe
      const prog = 1 - Math.max(0, this.tell) / 0.4;
      if (this.body) {
        const squish = 1 - 0.18 * Math.sin(prog * Math.PI);
        this.body.scale.set(1 + 0.14 * Math.sin(prog * Math.PI), squish, 1 + 0.14 * Math.sin(prog * Math.PI));
      }
      if (this.tell <= 0) {
        this.tell = 0;
        // return-to-rest (follow-through): o corpo se estica após o golpe
        if (this.body) this.body.scale.setScalar(1.08);
        this._settle = 0.25;
        // executa o ataque se ainda perto
        if (this._dist(target) < 2.2) {
          target.hp -= this.dmg;
          if (world && world.shake) world.shake(0.4);
          if (world && world.flash) world.flash('#ff2a2a', 0.3);
          if (world && world.hitStop) world.hitStop(0.04);
          if (world && world.flashCA) world.flashCA(0.06);
        }
        this.atkCd = 1.6;
      }
      // glow do tell
      if (this.tellGlow) {
        this.tellGlow.material.opacity = 0.3 + 0.4 * prog;
        this.tellGlow.scale.setScalar(1 + prog * 0.4);
      }
      this._face(target);
      this._applyPos();
      return;
    }
    // follow-through: relaxa o squish após o golpe (ease até 1)
    if (this._settle > 0) {
      this._settle -= dt;
      if (this.body) {
        const k = Math.max(0, this._settle / 0.25);
        this.body.scale.setScalar(1.08 - 0.08 * k);
      }
    }
    if (this.tellGlow) this.tellGlow.material.opacity = 0;

    // idle breathing com peso (orgânico, não robótico) quando em repouso
    if (this.body && this._settle <= 0) {
      this.body.position.y = 0.9 + Math.sin(this._t * 2.2) * 0.03;
    }

    const d = this._dist(target);
    if (d > 1.6) {
      // move em direção ao caçador
      const ang = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
      this.facing = ang;
      this.pos.x += Math.sin(ang) * this.speed * dt;
      this.pos.z += Math.cos(ang) * this.speed * dt;
      // colisão
      const lim = ARENA_HALF - 1;
      this.pos.x = Math.max(-lim, Math.min(lim, this.pos.x));
      this.pos.z = Math.max(-lim, Math.min(lim, this.pos.z));
    } else if (this.atkCd <= 0) {
      // entra no tell
      this.tell = 0.4;
    }
    this._face(target);
    this._applyPos();
  }

  _dist(target) {
    return Math.hypot(this.pos.x - target.pos.x, this.pos.z - target.pos.z);
  }
  _face(target) {
    // gira o grupo para o alvo (eixo Y)
    const ang = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
    this.group.rotation.y = ang;
  }
  _applyPos() {
    this.group.position.set(this.pos.x, 0, this.pos.z);
    if (this.hurtFlash > 0 && this.body) {
      // reação de impacto: escala + emissive. (sobrescreve squish)
      const s = 1 + 0.2 * this.hurtFlash;
      this.body.scale.setScalar(s);
      this.body.material.emissive = new THREE.Color(0xff3322);
      this.body.material.emissiveIntensity = this.hurtFlash;
    } else if (this.body) {
      // só reseta o emissive; preserva o scale do squish/settle se ativo
      this.body.material.emissiveIntensity = 0;
      const hasSquish = this.tell > 0 || this._settle > 0;
      if (!hasSquish) this.body.scale.setScalar(1);
    }
  }

  takeDamage(amount, world) {
    if (!this.alive) return;
    this.hp -= amount;
    this.hurtFlash = 1;
    if (world && world.hitStop) world.hitStop(0.035);
    if (world && world.shake) world.shake(0.16);
    if (world && world.flashCA) world.flashCA(0.04);
    if (world && world.float) world.float(this.pos.x, this.pos.z + 1, '-' + Math.round(amount), '#ffe070');
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      if (world && world.onMonsterKilled) world.onMonsterKilled(this);
    }
  }

  dispose() {
    this.scene3d.remove(this.group);
    this.scene3d._disposeObject(this.group);
  }
}
