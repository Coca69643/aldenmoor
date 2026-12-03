// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Scene3D (Parte X: render 3D)
//  Renderer Three.js (WebGL) + cena + câmera + luzes. O motor
//  abstrai isso: os states não tocam no Three.js diretamente,
//  apenas passam dados de estado. Low-poly por design (mobile).
// ============================================================

import * as THREE from 'three';
import { PostFX } from './PostFX.js';

export class Scene3D {
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.quality = quality || 'mid';
    // renderer WebGL. Cap pixel ratio em 2 (3x mata o FPS no mobile).
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    // pixel ratio base (cap 2). A resolução adaptiva ajusta isso em tempo real.
    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderScale = 1; // multiplicador de resolução (adaptive)
    this.renderer.setPixelRatio(this.basePixelRatio * this.renderScale);
    this.renderer.setClearColor(0x0a0806, 1);
    this.renderer.shadowMap.enabled = false; // mobile: sem shadow maps por padrão

    // v5 — resolução ADAPTIVA: monitora o frame time e ajusta a resolução
    // de render para manter FPS estável (estável > alto instável).
    this.frameTimes = []; // buffer dos últimos frames (ms)
    this._ftIndex = 0;
    this._ftCount = 0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0806);
    // névoa para profundidade atmosférica e para esconder cortes de distância
    this.scene.fog = new THREE.Fog(0x0a0806, 120, 320);

    this.camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 600);
    this.camera.position.set(0, 9, 14);
    this.camera.lookAt(0, 1, 0);

    this._setupLights();

    // v5 — stack de post-processing (tone mapping + vignette + grain).
    // É o que tira o look flat/default e dá a "atmosfera" polida.
    this.postfx = new PostFX(this.renderer, this.scene, this.camera, this.quality);

    this.resize();
  }

  _setupLights() {
    // Light rig completo: hemisphere (fill) + sun (key) + RIM light
    // (backlight) para separar silhuetas e dar "definition" aos personagens.
    const hemi = new THREE.HemisphereLight(0x9fb8ff, 0x20140a, 0.8);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe6b0, 1.1);
    sun.position.set(20, 30, 10);
    this.scene.add(sun);
    this.sun = sun;
    // rim: direcional de trás, cor fria, separa o contorno
    const rim = new THREE.DirectionalLight(0x6a8aff, 0.7);
    rim.position.set(-15, 12, -20);
    this.scene.add(rim);
    this.rim = rim;
  }

  // Adiciona um objeto à cena (grupo ou mesh).
  add(obj) {
    this.scene.add(obj);
    return obj;
  }
  remove(obj) {
    this.scene.remove(obj);
  }

  // Renderiza um frame (com post-processing). O loop do Game chama isso.
  render(dt) {
    if (this.postfx) {
      this.postfx.decayCA(dt || 0);
      this.postfx.render(dt || 0);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // Define os alvos do contorno de silhueta (leitura do combate).
  // Chamado pelos states quando os personagens existem/sumem.
  setOutlineTargets(targets) {
    if (this.postfx) this.postfx.setOutlineTargets(targets);
  }

  // v5 — resolução adaptiva: alimenta o frame time (ms); ajusta a
  // resolução de render para manter o FPS alvo. Se muitos frames
  // ultrapassarem o budget, reduz a resolução; com folga, restaura.
  updateAdaptive(frameTime) {
    if (frameTime == null || frameTime > 250) return; // ignora hitches (loading/compilação)
    const buf = this.frameTimes;
    if (buf.length < 30) {
      buf.push(frameTime);
      return;
    }
    buf[this._ftIndex] = frameTime;
    this._ftIndex = (this._ftIndex + 1) % buf.length;

    // média dos últimos frames
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i];
    const avg = sum / buf.length;

    // budget: 60fps = 16.6ms, 30fps = 33.3ms
    const budget = this.targetFpsMs || 16.6;
    if (avg > budget * 1.15 && this.renderScale > 0.5) {
      this.renderScale = Math.max(0.5, this.renderScale - 0.15);
      this.renderer.setPixelRatio(this.basePixelRatio * this.renderScale);
    } else if (avg < budget * 0.7 && this.renderScale < 1) {
      this.renderScale = Math.min(1, this.renderScale + 0.1);
      this.renderer.setPixelRatio(this.basePixelRatio * this.renderScale);
    }
  }

  setTargetFpsMs(ms) {
    this.targetFpsMs = ms;
  }

  resize(width, height) {
    const w = width || this.canvas.clientWidth || window.innerWidth;
    const h = height || this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.postfx) this.postfx.resize(w, h);
    // v5 — outline pass precisa de resolução atualizada para o contorno
    if (this.postfx && this.postfx.outlinePass) {
      const pp = this.postfx.outlinePass;
      pp.resolutionX = w;
      pp.resolutionY = h;
      pp.setSize(w, h);
    }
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
