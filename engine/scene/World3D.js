// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — World3D
//  Monta a cena 3D de um bioma: solo, elementos de ambiente
//  (low-poly), céu/atmosfera. Escalado pelo tier de qualidade.
//  A "parte X" (3D) — o mundo é só geometria + luz, sem lógica
//  de jogo. O esqueleto (HuntState) decide o que colocar aqui.
// ============================================================

import * as THREE from 'three';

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
    const groundMat = new THREE.MeshStandardMaterial({ color: palette.ground, roughness: 1 });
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
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 1 });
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

    // ajusta névoa ao bioma
    this.scene3d.scene.fog.color.setHex(palette.fog);
    this.scene3d.scene.background.setHex(palette.sky);
  }

  // v5 — props INSTANCIADOS: um InstancedMesh por tipo de elemento
  // (árvore, pico, ruína). Milhares de elementos em 1 draw call cada.
  _buildProps(palette, arenaSize, q) {
    const r = Math.random;
    const count = q === 'low' ? 8 : q === 'mid' ? 16 : 28;
    const mat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 1, flatShading: true });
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
