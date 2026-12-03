// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Materials (Fábrica Unificada)
//  A "receita de arte única": TUDO no jogo usa a mesma receita de
//  material para que assets diferentes pareçam um conjunto, não
//  uma colcha de materiais ad-hoc (o que dá look genérico/IA).
//
//  Receita: MeshStandardMaterial + flatShading (low-poly estilizado),
//  roughness controlada (readable), metalness leve, e a mesma
//  paleta de TINTS por função (peça/corpo/tecido/metal/pele).
// ============================================================

import * as THREE from 'three';

// Tints de função: uma cor por tipo de superfície, consistente em
// todos os assets. Ajuste aqui = muda o look global (direção de arte).
const TINTS = {
  hunterBody: 0x3a4a6a,   // caçador: armadura/roupa
  hunterMetal: 0xc9a84c,  // caçador: metal/aceiro
  monsterBody: 0x9a5a4a,  // monstro: pele/escamas (ajustado por tipo)
  monsterEye: 0xffe070,   // monstro: olhos (sempre visíveis)
  ground: 0x2a2218,
  wall: 0x0a0806,
  prop: 0x6a4a2a,         // props: árvores/rochas (ajustado por bioma)
  fire: 0xff8a3a,
  shadow: 0x000000,
};

// Construtor de material estilizado unificado.
// flatShading = low-poly estilizado (contorno de face, readable).
function tint(name, { color, roughness = 0.75, metalness = 0.0, flat = true, opacity = 1 } = {}) {
  const c = color != null ? color : TINTS[name] != null ? TINTS[name] : 0x888888;
  return new THREE.MeshStandardMaterial({
    color: c,
    roughness,
    metalness,
    flatShading: flat,
    transparent: opacity < 1,
    opacity,
  });
}

export const Materials = {
  TINTS,
  // ---- Materiais para os personagens ----
  hunterBody() {
    return tint('hunterBody', { roughness: 0.72, metalness: 0.0 });
  },
  hunterMetal() {
    return tint('hunterMetal', { roughness: 0.45, metalness: 0.35, flat: false });
  },
  // Corpo do monstro: roughness alto (seguro/escamas) + um pouco de
  // metalness só no tipo metálico para variar sem sair da receita.
  monsterBody(color) {
    return tint('monsterBody', { color, roughness: 0.85, metalness: 0.05 });
  },
  monsterEye() {
    // olhos: basic material luminoso (sempre legíveis)
    return new THREE.MeshBasicMaterial({ color: TINTS.monsterEye });
  },
  // ---- Materiais de mundo ----
  ground(color) {
    return tint('ground', { color, roughness: 1, metalness: 0 });
  },
  wall(color) {
    return tint('wall', { color, roughness: 1, metalness: 0 });
  },
  prop(color) {
    return tint('prop', { color, roughness: 0.9, metalness: 0 });
  },
  fire() {
    return new THREE.MeshBasicMaterial({ color: TINTS.fire });
  },
  // Sombra plana: material básico negro com opacity (fake blob)
  shadow(opacity = 0.3) {
    return new THREE.MeshBasicMaterial({
      color: TINTS.shadow,
      transparent: true,
      opacity,
      depthWrite: false,
    });
  },
};
