// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — PostFX (Stack de Post-Processamento)
//  A "atmosfera" que tira o look flat/default do WebGL — o maior
//  gatilho para não parecer "IA/simples". Rendering beats assets:
//  um post-stack pequeno (tone mapping, vignette, grain, aberração
//  cromática) já transforma a imagem mais do que modelos alto-poly.
// ============================================================

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';

// Pass combinado: vignette + film grain + aberração cromática leve.
// Um só shader = mais barato que vários passes separados.
const LookShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uVignette: { value: 0.45 },
    uGrain: { value: 0.06 },
    uCA: { value: 0.0 }, // aberração cromática (aumenta em impactos)
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uCA;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      // aberração cromática: desloca R/B lateralmente (mais em bordas)
      float ca = uCA * (1.0 - smoothstep(0.0, 0.4, abs(uv.x - 0.5)));
      vec2 dir = uv - 0.5;
      float r = texture2D(tDiffuse, uv + dir * ca).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - dir * ca).b;
      vec3 col = vec3(r, g, b);

      // vignette radial
      vec2 q = uv - 0.5;
      float vig = smoothstep(0.9, 0.25, dot(q, q) * 2.0);
      col *= mix(1.0, vig, uVignette);

      // film grain (temporal)
      float grain = rand(uv * uResolution + uTime) - 0.5;
      col += grain * uGrain;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFX {
  constructor(renderer, scene, camera, quality) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    // pass de look (vignette + grain + CA)
    this.lookPass = new ShaderPass(LookShader);
    this.lookPass.uniforms.uResolution.value.set(
      renderer.domElement.width,
      renderer.domElement.height
    );
    // qualidade: lower = menos grain/vignette (e mais performance)
    const q = quality || 'mid';
    this.lookPass.uniforms.uVignette.value = q === 'low' ? 0.3 : q === 'high' ? 0.55 : 0.45;
    this.lookPass.uniforms.uGrain.value = q === 'low' ? 0.03 : q === 'high' ? 0.08 : 0.06;
    this.composer.addPass(this.lookPass);

    // OutlinePass: contorno de silhueta para LEGIBILIDADE (readability
    // antes de beleza). Só ativo quando há targets; escondido em low
    // (custo alto) e em menu (sem personagens). Ajustado por qualidade.
    this.outlinePass = new OutlinePass(
      new THREE.Vector2(
        renderer.domElement.width,
        renderer.domElement.height
      ),
      scene,
      camera
    );
    this.outlinePass.enabled = false;
    this.outlinePass.visibleEdgeColor.setHex(0xfff2c0);
    this.outlinePass.hiddenEdgeColor.setHex(0x20140a);
    this.outlinePass.edgeStrength = q === 'high' ? 3.5 : q === 'mid' ? 2.5 : 2;
    this.outlinePass.edgeGlow = 0.8;
    this.outlinePass.edgeThickness = q === 'high' ? 3 : 2;
    this.outlinePass.pulsePeriod = 0;
    this.composer.addPass(this.outlinePass);

    // OutputPass: tone mapping (ACES) + espaço de cor. É o que dá o
    // look "renderizado" (não flat) e garante cores consistentes.
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this._applyToneMapping(q);
  }

  // Define os alvos do contorno (leitura). `targets` = array de Object3D
  // (hunter, monstro). Chamado pelos states quando os personagens existem.
  setOutlineTargets(targets) {
    this._outlineTargets = targets;
    if (!this.outlinePass) return;
    if (targets && targets.length) {
      this.outlinePass.selectedObjects = targets;
      this.outlinePass.enabled = true;
    } else {
      this.outlinePass.selectedObjects = [];
      this.outlinePass.enabled = false;
    }
  }

  _applyToneMapping(q) {
    // ACES filmic = look cinematográfico. Low pode desligar para performance.
    if (q === 'low') {
      this.renderer.toneMapping = THREE.NoToneMapping;
    } else {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
    }
  }

  // Ajusta o look pass ao tamanho da tela.
  resize(w, h) {
    this.composer.setSize(w, h);
    if (this.lookPass) {
      this.lookPass.uniforms.uResolution.value.set(
        this.renderer.domElement.width,
        this.renderer.domElement.height
      );
    }
  }

  // Renderiza o frame pós-processado.
  render(dt) {
    if (this.lookPass) this.lookPass.uniforms.uTime.value += dt;
    this.composer.render();
  }

  // Aumenta a aberração cromática num impacto (juice). Decai depois.
  flashCA(amount) {
    if (!this.lookPass) return;
    this.lookPass.uniforms.uCA.value = Math.min(0.06, this.lookPass.uniforms.uCA.value + amount);
  }

  // Decay da aberração cromática (chama por frame).
  decayCA(dt) {
    if (!this.lookPass) return;
    const u = this.lookPass.uniforms.uCA;
    if (u.value > 0) u.value = Math.max(0, u.value - dt * 1.5);
  }
}
