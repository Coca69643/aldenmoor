// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — World3D
//  Monta a cena 3D de um bioma: solo, elementos de ambiente
//  (low-poly), céu/atmosfera. Escalado pelo tier de qualidade.
//  A "parte X" (3D) — o mundo é só geometria + luz, sem lógica
//  de jogo. O esqueleto (HuntState) decide o que colocar aqui.
// ============================================================

import * as THREE from 'three';
import { Materials } from './Materials.js';

// Paleta dos biomas (core.js) mapeada para cores 3D.
const BIOME_COLORS = {
  floresta: { ground: 0x243a20, accent: 0x3f6a36, sky: 0x1c2a1a, fog: 0x2a4028 },
  pântano:  { ground: 0x243028, accent: 0x3a5240, sky: 0x1a2426, fog: 0x22302a },
  caverna:  { ground: 0x2a2438, accent: 0x4a3a66, sky: 0x1a1626, fog: 0x241e34 },
  abismo:   { ground: 0x3a1e2c, accent: 0x6a2e44, sky: 0x241420, fog: 0x2e1828 },
  ruinas:   { ground: 0x3a2a3c, accent: 0x7a4a6a, sky: 0x2a1c28, fog: 0x2e2030 },
};

export class World3D {
  constructor(scene3d, biomeId, quality) {
    this.scene3d = scene3d;
    this.biomeId = biomeId;
    this.quality = quality;
    const palette = BIOME_COLORS[biomeId] || BIOME_COLORS.floresta;
    this.group = new THREE.Group();
    this._build(palette);
    scene3d.add(this.group);
  }

  _build(palette) {
    const q = this.quality;
    // arena: um plano de solo com borda visível
    const arenaSize = 60;
    const groundGeo = new THREE.PlaneGeometry(arenaSize, arenaSize);
    const groundMat = Materials.ground(palette.ground);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    this.group.add(ground);

    // grade leve no solo para orientação (coordenadas)
    const grid = new THREE.GridHelper(arenaSize, 30, palette.accent, palette.accent);
    grid.material.opacity = 0.12;
    grid.material.transparent = true;
    grid.position.y = 0.02;
    this.group.add(grid);

    // borda da arena (low wall visual)
    const wallMat = Materials.wall(0x0a0806);
    const wallH = 1.2;
    const makeWall = (x, z, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
      m.position.set(x, wallH / 2, z);
      this.group.add(m);
    };
    const t = 0.6;
    makeWall(0, -arenaSize / 2, arenaSize, t);
    makeWall(0, arenaSize / 2, arenaSize, t);
    makeWall(-arenaSize / 2, 0, t, arenaSize);
    makeWall(arenaSize / 2, 0, t, arenaSize);

    // elementos de ambiente low-poly — INSTANCIADO (1 draw call por tipo,
    // não 1 por elemento). Escalado pelo tier.
    this._buildProps(palette, arenaSize, q);

    // céu: um grande plano com gradiente (atmosfera)
    const skyGeo = new THREE.SphereGeometry(300, 16, 12);
    const skyMat = new THREE.MeshBasicMaterial({
      color: palette.sky, side: THREE.BackSide, fog: false,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.group.add(sky);
    this.sky = sky;

    // partículas ambientais (pó/poeira flutuando): camada de ATMOSFERA.
    // Um único Points com cilindro invertido de cor branca/fria, dando
    // profundidade e "vida" ao ambiente (o ambiente respira).
    this._buildDust(palette, arenaSize);

    // ajusta névoa ao bioma
    this.scene3d.scene.fog.color.setHex(palette.fog);
    this.scene3d.scene.background.setHex(palette.sky);
  }

  // Partículas de poeira flutuando lentamente (atmosfera).
  _buildDust(palette, arenaSize) {
    const q = this.quality;
    const count = q === 'low' ? 0 : q === 'mid' ? 120 : 220;
    if (count === 0) { this.dust = null; return; }
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() * 2 - 1) * (arenaSize / 2 - 2);
      positions[i * 3 + 1] = Math.random() * 22 + 1;
      positions[i * 3 + 2] = (Math.random() * 2 - 1) * (arenaSize / 2 - 2);
      seeds[i] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustSeeds = seeds;
    // ponto de poeira: soft, cor quente fraca (sun)
    const mat = new THREE.PointsMaterial({
      color: 0xffe6b0,
      size: 0.16,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      sizeAttenuation: true,
      fog: true,
    });
    this.dust = new THREE.Points(geo, mat);
    this.group.add(this.dust);
  }

  // Atualiza a atmosfera: poeira flutua + time-of-day (luz do entardecer
  // que se move suavemente, dando vida à cena entre os biomas).
  update(dt) {
    // poeira: flutua lenta, vertical e horizontal (movimento orgânico)
    if (this.dust && this.dustSeeds) {
      const pos = this.dust.geometry.attributes.position.array;
      const t = (this._atmT = (this._atmT || 0) + dt);
      for (let i = 0; i < this.dustSeeds.length; i++) {
        const si = this.dustSeeds[i];
        pos[i * 3] += Math.sin(t * 0.3 + si) * 0.01;
        pos[i * 3 + 1] += 0.012;
        pos[i * 3 + 2] += Math.cos(t * 0.25 + si) * 0.008;
        if (pos[i * 3 + 1] > 24) pos[i * 3 + 1] = 1; // reinicia
      }
      this.dust.geometry.attributes.position.needsUpdate = true;
    }
    // time-of-day: oscila a cor/posição do sol (entardecer → noite)
    const phase = (t * 0.04) % (Math.PI * 2);
    const sun = this.scene3d.sun;
    if (sun) {
      const h = 0.5 + 0.5 * Math.sin(phase); // 0..1
      sun.position.set(20 * Math.cos(phase), 26 * h + 8, 10 * Math.sin(phase) + 8);
      // cor: entardecer quente → noite azulada
      const r = 1.0 - 0.3 * h, g = 0.9 - 0.2 * h, b = 0.7 - 0.15 * h;
      sun.color.setRGB(r, g, b);
    }
  }

  // v5 — props INSTANCIADOS: um InstancedMesh por tipo de elemento
  // (árvore, pico, ruína). Milhares de elementos em 1 draw call cada.
  _buildProps(palette, arenaSize, q) {
    const r = Math.random;
    const count = q === 'low' ? 8 : q === 'mid' ? 16 : 28;
    const mat = Materials.prop(palette.accent);
    const tmp = new THREE.Object3D();

    const defs = [
      { geo: new THREE.IcosahedronGeometry(1.8, 0), h: 3.4, kind: 'tree' },
      { geo: new THREE.ConeGeometry(1.6, 3.2, 5), h: 1.6, kind: 'peak' },
      { geo: new THREE.BoxGeometry(1.8, 2.2, 1.8), h: 1.1, kind: 'ruin' },
    ];

    for (const def of defs) {
      const inst = new THREE.InstancedMesh(def.geo, mat, count);
      let placed = 0;
      let tries = 0;
      while (placed < count && tries < count * 6) {
        tries++;
        const x = (r() * 2 - 1) * (arenaSize / 2 - 3);
        const z = (r() * 2 - 1) * (arenaSize / 2 - 3);
        if (Math.abs(x) < 4 && Math.abs(z) < 4) continue; // evita o centro
        tmp.position.set(x, def.h, z);
        tmp.rotation.y = r() * Math.PI * 2;
        tmp.updateMatrix();
        inst.setMatrixAt(placed, tmp.matrix);
        placed++;
      }
      inst.count = placed;
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    }
  }

  dispose() {
    this.scene3d.remove(this.group);
    this.scene3d._disposeObject(this.group);
  }
}
