// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Scene3D (Parte X: render 3D)
//  Renderer Three.js (WebGL) + cena + câmera + luzes. O motor
//  abstrai isso: os states não tocam no Three.js diretamente,
//  apenas passam dados de estado. Low-poly por design (mobile).
// ============================================================

import * as THREE from 'three';

export class Scene3D {
  constructor(canvas) {
    this.canvas = canvas;
    // renderer WebGL. Cap pixel ratio em 2 (3x mata o FPS no mobile).
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x0a0806, 1);
    this.renderer.shadowMap.enabled = false; // mobile: sem shadow maps por padrão

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0806);
    // névoa para profundidade atmosférica e para esconder cortes de distância
    this.scene.fog = new THREE.Fog(0x0a0806, 120, 320);

    this.camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 600);
    this.camera.position.set(0, 9, 14);
    this.camera.lookAt(0, 1, 0);

    this._setupLights();
    this.resize();
  }

  _setupLights() {
    // 1 luz direcional (máximo 1 que projeta sombra em mobile) + fill ambient.
    const hemi = new THREE.HemisphereLight(0x9fb8ff, 0x20140a, 0.9);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe6b0, 1.1);
    sun.position.set(20, 30, 10);
    this.scene.add(sun);
    this.sun = sun;
  }

  // Adiciona um objeto à cena (grupo ou mesh).
  add(obj) {
    this.scene.add(obj);
    return obj;
  }
  remove(obj) {
    this.scene.remove(obj);
  }

  // Renderiza um frame. O loop do Game chama isso após o update.
  render() {
    this.renderer.render(this.scene, this.camera);
  }

  resize(width, height) {
    const w = width || this.canvas.clientWidth || window.innerWidth;
    const h = height || this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // Limpa a cena (remove tudo) — usado em transições de estado.
  clear() {
    while (this.scene.children.length > 0) {
      const obj = this.scene.children[0];
      this.scene.remove(obj);
      this._disposeObject(obj);
    }
    this._resetupLights();
  }

  _resetupLights() {
    this._setupLights();
  }

  _disposeObject(obj) {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
    if (obj.children && obj.children.length) {
      for (const c of obj.children.slice()) this._disposeObject(c);
    }
  }
}
