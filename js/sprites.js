// ============================================================
//  Aldenmoor: A Caçada — Arte Pixel (procedural)
//  Todos os sprites são desenhados com blocos 1x1 na resolução
//  virtual, garantindo arte pixel nítida e 100% offline.
// ============================================================

// Helper: pinta um "pixel" de arte no ctx (1x1 no espaço virtual).
function px(ctx, x, y, c) {
  ctx.fillStyle = c;
  ctx.fillRect(x | 0, y | 0, 1, 1);
}

// Emissão de sombra básica sob a entidade
function shadow(ctx, x, y, w, alpha) {
  ctx.fillStyle = `rgba(0,0,0,${alpha || 0.35})`;
  ctx.beginPath();
  ctx.ellipse(x, y, w, Math.max(1.5, w * 0.32), 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- CAÇADOR (jogador) ----------
// Desenha um caçador com capa, capacete e ARCO (v3: ataque principal é tiro).
// `f` = direção (1/-1). `shoot` = progresso do tiro (0..1) para o efeito de corda.
export function drawHunter(ctx, x, y, opts = {}) {
  const f = opts.facing || 1;
  const bob = opts.bob || 0;
  const atk = opts.attack || 0;      // 0..1 progresso do golpe de melee
  const shoot = opts.shoot || 0;     // 0..1 progresso do tiro
  const hurt = opts.hurt || false;
  const ox = x - 6;
  const oy = y + bob;

  // cor do caçador
  const C = hurt ? '#ff8a7a' : {
    capa: '#7a2e2e', capaD: '#5a1e1e', capaB: '#9a3a3a',
    corpo: '#caa06a', corpoD: '#8a6a3a',
    metal: '#d8d8e0', metalD: '#9a9aa8',
    pele: '#e0b890',
    bow: '#a87848', bowD: '#7a5030',
  };

  // pernas (com passo)
  const step = opts.walk ? Math.sin((opts.walkPhase || 0)) * 1 : 0;
  px(ctx, ox + 1, oy + 8 - step, C.corpoD);
  px(ctx, ox + 4, oy + 8 + step, C.corpoD);
  px(ctx, ox + 1, oy + 9 - step, '#3a2a1a');
  px(ctx, ox + 4, oy + 9 + step, '#3a2a1a');

  // corpo + capa
  px(ctx, ox + 1, oy + 5, C.corpo);
  px(ctx, ox + 2, oy + 5, C.corpo);
  px(ctx, ox + 3, oy + 5, C.corpo);
  px(ctx, ox + 1, oy + 6, C.corpo);
  px(ctx, ox + 2, oy + 6, C.capa);
  px(ctx, ox + 3, oy + 6, C.corpo);
  px(ctx, ox + 1, oy + 7, C.capaD);
  px(ctx, ox + 2, oy + 7, C.capa);
  px(ctx, ox + 3, oy + 7, C.capaD);

  // cabeça + capacete
  px(ctx, ox + 2, oy + 3, C.pele);
  px(ctx, ox + 3, oy + 3, C.pele);
  px(ctx, ox + 1, oy + 2, C.metal);
  px(ctx, ox + 2, oy + 2, C.metal);
  px(ctx, ox + 3, oy + 2, C.metal);
  px(ctx, ox + 4, oy + 2, C.metal);
  // viseira
  px(ctx, (f > 0 ? ox + 3 : ox + 2), oy + 3, C.metalD);

  // braço + arco (v3: arma principal)
  const handX = f > 0 ? ox + 4 : ox + 1;
  const handY = oy + 6;
  if (atk > 0.02) {
    // golpe de melee com a empunhadura do arco
    const a = atk * Math.PI;
    const sx = handX + Math.cos(a) * f * 5 - f * 2;
    const sy = handY - Math.sin(a) * 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.strokeStyle = 'rgba(201,168,120,0.6)';
    ctx.beginPath(); ctx.arc(handX, handY, 5, -1.2 * f, 1.2 * f); ctx.stroke();
  }
  // arco: curva aberta na direção do caçador
  ctx.strokeStyle = C.bow;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const bx = handX + f * 1;
  ctx.moveTo(bx, handY - 4);
  ctx.quadraticCurveTo(bx + f * 4, handY, bx, handY + 4);
  ctx.stroke();
  // corda do arco (estica ao disparar)
  ctx.strokeStyle = 'rgba(240,230,200,0.9)';
  const pull = shoot > 0 ? (1 - shoot) * f * 3 : 0;
  ctx.beginPath();
  ctx.moveTo(bx, handY - 4);
  ctx.lineTo(bx - pull, handY);
  ctx.lineTo(bx, handY + 4);
  ctx.stroke();
  // seta quando disparando
  if (shoot > 0.2 && shoot < 0.95) {
    ctx.strokeStyle = '#ffe070';
    ctx.beginPath();
    ctx.moveTo(bx - pull, handY);
    ctx.lineTo(bx - pull + f * 7, handY);
    ctx.stroke();
    ctx.fillStyle = '#ffe070';
    ctx.fillRect(bx - pull + f * 7 - (f > 0 ? 2 : 0), handY - 1, 2, 2);
  }
  px(ctx, handX, handY, C.corpoD); // braço
}

function lerp(a, b, t) { return a + (b - a) * t; }

// ---------- MÔNSTRO ----------
// type: slime, lobo, fungo, sapo, sanguisuga, verme, morcego, golem, aranha,
//       loboInfernal, arauta, sombra, capitao, granota, golemRei, dragão
export function drawMonster(ctx, x, y, type, opts = {}) {
  const f = opts.facing || 1;
  const bob = opts.bob || 0;
  const hurt = opts.hurt || false;
  const atk = opts.attack || 0;
  const ox = x;
  const oy = y + bob;
  const flash = hurt ? '#ffffff' : null;

  switch (type) {
    case 'slime': {
      const squash = 1 + Math.sin((opts.t || 0) * 4) * 0.08;
      const w = 9, h = 7;
      for (let j = 0; j < h; j++) {
        const yy = oy - h + j;
        const ww = Math.round((w * (1 - Math.abs((j / h) * 2 - 1))) * squash);
        for (let i = 0; i < ww; i++) px(ctx, ox - (ww >> 1) + i, yy, flash || '#5fbf6a');
      }
      // olhos
      px(ctx, ox - 3, oy - 4, '#0c1a10'); px(ctx, ox + 2, oy - 4, '#0c1a10');
      px(ctx, ox - 3, oy - 5, '#fff'); px(ctx, ox + 2, oy - 5, '#fff');
      break;
    }
    case 'lobo': {
      // corpo
      const body = flash || '#6a6a78', dark = flash || '#4a4a58';
      for (let i = 0; i < 9; i++) px(ctx, ox - 4 + i, oy - 5, body);
      for (let i = 0; i < 8; i++) px(ctx, ox - 4 + i, oy - 4, body);
      for (let i = 0; i < 7; i++) px(ctx, ox - 4 + i, oy - 3, dark);
      // cabeça (frente)
      const hx = ox + (f > 0 ? 5 : -5);
      px(ctx, hx, oy - 5, body); px(ctx, hx + f, oy - 5, body);
      px(ctx, hx, oy - 4, body); px(ctx, hx + f, oy - 4, dark);
      // orelhas
      px(ctx, hx, oy - 7, dark); px(ctx, hx + f, oy - 7, dark);
      // olhos
      px(ctx, hx, oy - 5, '#ffcc33'); px(ctx, hx + f, oy - 5, '#ffcc33');
      // pernas
      const p = Math.sin((opts.t || 0) * 8) * 1;
      px(ctx, ox - 3, oy, dark); px(ctx, ox + 2, oy, dark);
      px(ctx, ox - 3, oy + (p > 0 ? 1 : 0), '#2a2a36');
      px(ctx, ox + 2, oy + (p < 0 ? 1 : 0), '#2a2a36');
      // rabo
      px(ctx, ox - 5, oy - 4, dark); px(ctx, ox - 6, oy - 5, dark);
      break;
    }
    case 'fungo': {
      const cap = flash || '#b040c0', stem = flash || '#e8d8b0';
      // caule
      for (let i = 0; i < 3; i++) px(ctx, ox - 1 + i, oy - 3, stem);
      px(ctx, ox - 1, oy - 2, stem); px(ctx, ox + 1, oy - 2, stem);
      // chapéu
      for (let i = 0; i < 7; i++) px(ctx, ox - 3 + i, oy - 5, cap);
      for (let i = 0; i < 6; i++) px(ctx, ox - 3 + i, oy - 6, cap);
      for (let i = 0; i < 4; i++) px(ctx, ox - 2 + i, oy - 7, cap);
      // pintas
      px(ctx, ox - 2, oy - 6, '#fff'); px(ctx, ox + 1, oy - 5, '#fff'); px(ctx, ox, oy - 6, '#fff');
      // olhos no caule
      px(ctx, ox - 1, oy - 3, '#1a1a2a'); px(ctx, ox + 1, oy - 3, '#1a1a2a');
      break;
    }
    case 'sapo': {
      const body = flash || '#5a7a3a', dark = flash || '#3a5a22';
      for (let i = 0; i < 8; i++) px(ctx, ox - 4 + i, oy - 4, body);
      for (let i = 0; i < 7; i++) px(ctx, ox - 4 + i, oy - 3, dark);
      // olhos saltitantes
      px(ctx, ox - 3, oy - 7, body); px(ctx, ox - 3, oy - 8, '#e8e8d0');
      px(ctx, ox + 2, oy - 7, body); px(ctx, ox + 2, oy - 8, '#e8e8d0');
      px(ctx, ox - 3, oy - 8, '#0a0a14'); px(ctx, ox + 2, oy - 8, '#0a0a14');
      // boca
      px(ctx, ox - 1, oy - 3, '#1a2a0a');
      // pernas
      px(ctx, ox - 3, oy, dark); px(ctx, ox + 2, oy, dark);
      break;
    }
    case 'sanguisuga': {
      const body = flash || '#7a2a4a';
      for (let i = 0; i < 10; i++) {
        const yy = oy - 5 + Math.round(Math.sin(i * 0.9 + (opts.t || 0) * 4) * 1);
        for (let j = 0; j < 3; j++) px(ctx, ox - 5 + i, yy, body);
      }
      px(ctx, ox - 3, oy - 5, '#ff6a8a'); px(ctx, ox + 2, oy - 5, '#ff6a8a');
      break;
    }
    case 'verme': {
      const body = flash || '#8a6a3a';
      for (let i = 0; i < 12; i++) {
        const yy = oy - 4 + Math.round(Math.sin(i * 0.8 + (opts.t || 0) * 6) * 2);
        for (let j = 0; j < 2; j++) px(ctx, ox - 6 + i, yy, body);
      }
      px(ctx, ox + 4, oy - 5, '#ffcc33'); px(ctx, ox + 5, oy - 5, '#ffcc33');
      break;
    }
    case 'morcego': {
      const body = flash || '#4a3a5a', wing = flash || '#2a1e3a';
      px(ctx, ox, oy - 4, body); px(ctx, ox - 1, oy - 4, body);
      px(ctx, ox, oy - 3, body); px(ctx, ox - 1, oy - 3, body);
      // asas (batidas)
      const flap = Math.sin((opts.t || 0) * 10) * 2;
      for (let i = 0; i < 4; i++) px(ctx, ox - 5 - i, oy - 4 + Math.round(flap * (i / 4)), wing);
      for (let i = 0; i < 4; i++) px(ctx, ox + 1 + i, oy - 4 + Math.round(flap * (i / 4)), wing);
      px(ctx, ox - 5, oy - 2, wing); px(ctx, ox + 5, oy - 2, wing);
      // olhos
      px(ctx, ox, oy - 4, '#ff4444'); px(ctx, ox - 1, oy - 4, '#ff4444');
      break;
    }
    case 'golem': {
      const body = flash || '#7a6a5a', dark = flash || '#5a4a3a', gem = flash || '#5fe0e0';
      for (let i = 0; i < 7; i++) px(ctx, ox - 4 + i, oy - 6, body);
      for (let i = 0; i < 8; i++) px(ctx, ox - 4 + i, oy - 5, dark);
      for (let i = 0; i < 8; i++) px(ctx, ox - 4 + i, oy - 4, body);
      for (let i = 0; i < 7; i++) px(ctx, ox - 4 + i, oy - 3, dark);
      // olhos brilhantes
      px(ctx, ox - 2, oy - 5, gem); px(ctx, ox + 1, oy - 5, gem);
      px(ctx, ox - 2, oy - 4, gem); px(ctx, ox + 1, oy - 4, gem);
      // pernas
      px(ctx, ox - 2, oy, dark); px(ctx, ox + 1, oy, dark);
      px(ctx, ox - 2, oy + 1, '#3a2a1a'); px(ctx, ox + 1, oy + 1, '#3a2a1a');
      break;
    }
    case 'aranha': {
      const body = flash || '#3a2a4a', leg = flash || '#2a1a3a';
      for (let i = 0; i < 6; i++) px(ctx, ox - 3 + i, oy - 5, body);
      for (let i = 0; i < 5; i++) px(ctx, ox - 2 + i, oy - 4, body);
      const lp = Math.sin((opts.t || 0) * 8) * 1;
      for (let i = 0; i < 4; i++) {
        px(ctx, ox - 6 - i, oy - 4 + (i % 2 ? lp : -lp), leg);
        px(ctx, ox + 6 + i, oy - 4 + (i % 2 ? -lp : lp), leg);
      }
      px(ctx, ox - 2, oy - 5, '#ff4444'); px(ctx, ox + 1, oy - 5, '#ff4444');
      break;
    }
    case 'loboInfernal': {
      const body = flash || '#8a2a2a', dark = flash || '#5a1414';
      for (let i = 0; i < 9; i++) px(ctx, ox - 4 + i, oy - 5, body);
      for (let i = 0; i < 8; i++) px(ctx, ox - 4 + i, oy - 4, body);
      for (let i = 0; i < 7; i++) px(ctx, ox - 4 + i, oy - 3, dark);
      const hx = ox + (f > 0 ? 5 : -5);
      px(ctx, hx, oy - 5, body); px(ctx, hx + f, oy - 5, body);
      px(ctx, hx, oy - 4, body); px(ctx, hx + f, oy - 4, dark);
      px(ctx, hx, oy - 7, '#3a0a0a'); px(ctx, hx + f, oy - 7, '#3a0a0a');
      px(ctx, hx, oy - 5, '#ffaa00'); px(ctx, hx + f, oy - 5, '#ffaa00');
      const p = Math.sin((opts.t || 0) * 8) * 1;
      px(ctx, ox - 3, oy, dark); px(ctx, ox + 2, oy, dark);
      px(ctx, ox - 5, oy - 4, dark); px(ctx, ox - 6, oy - 5, dark);
      break;
    }
    case 'arauta': {
      // criatura de chifres (mini-chefe)
      const body = flash || '#6a3a2a', dark = flash || '#4a2418';
      for (let i = 0; i < 9; i++) px(ctx, ox - 4 + i, oy - 6, body);
      for (let i = 0; i < 9; i++) px(ctx, ox - 4 + i, oy - 5, body);
      for (let i = 0; i < 8; i++) px(ctx, ox - 4 + i, oy - 4, dark);
      for (let i = 0; i < 7; i++) px(ctx, ox - 3 + i, oy - 3, body);
      // chifres
      px(ctx, ox - 3, oy - 8, '#e8d8b0'); px(ctx, ox - 2, oy - 9, '#e8d8b0');
      px(ctx, ox + 2, oy - 8, '#e8d8b0'); px(ctx, ox + 3, oy - 9, '#e8d8b0');
      // olhos
      px(ctx, ox - 2, oy - 5, '#ff6600'); px(ctx, ox + 1, oy - 5, '#ff6600');
      const p = Math.sin((opts.t || 0) * 8) * 1;
      px(ctx, ox - 3, oy, dark); px(ctx, ox + 2, oy, dark);
      break;
    }
    case 'sombra': {
      const body = flash || '#5a3a7a';
      for (let i = 0; i < 7; i++) {
        const yy = oy - 6 + i + Math.round(Math.sin((opts.t || 0) * 3 + i) * 1);
        for (let j = 0; j < 5; j++) px(ctx, ox - 3 + j, yy, body);
      }
      px(ctx, ox - 2, oy - 4, '#e0a0ff'); px(ctx, ox + 1, oy - 4, '#e0a0ff');
      break;
    }
    // ---- Chefes ----
    case 'capitao': {
      const body = flash || '#4a6a8a', dark = flash || '#2a3a5a', pluma = flash || '#d8a040';
      for (let i = 0; i < 11; i++) px(ctx, ox - 6 + i, oy - 6, body);
      for (let i = 0; i < 11; i++) px(ctx, ox - 6 + i, oy - 5, body);
      for (let i = 0; i < 10; i++) px(ctx, ox - 6 + i, oy - 4, dark);
      for (let i = 0; i < 9; i++) px(ctx, ox - 5 + i, oy - 3, body);
      // cabeça dewyvern
      px(ctx, ox - 2, oy - 8, body); px(ctx, ox - 1, oy - 8, body);
      px(ctx, ox, oy - 8, body); px(ctx, ox + 1, oy - 8, body);
      px(ctx, ox - 1, oy - 7, body); px(ctx, ox, oy - 7, dark);
      // bico
      px(ctx, ox + (f > 0 ? 2 : -3), oy - 7, pluma);
      // olhos
      px(ctx, ox - 1, oy - 8, '#ffdd00'); px(ctx, ox, oy - 8, '#ffdd00');
      // asas
      px(ctx, ox - 6, oy - 5, dark); px(ctx, ox + 6, oy - 5, dark);
      const p = Math.sin((opts.t || 0) * 6) * 1;
      px(ctx, ox - 5, oy, dark); px(ctx, ox + 4, oy, dark);
      break;
    }
    case 'granota': {
      const body = flash || '#3a6a4a', dark = flash || '#1e4028', pluma = flash || '#a0e060';
      for (let i = 0; i < 12; i++) px(ctx, ox - 7 + i, oy - 7, body);
      for (let i = 0; i < 12; i++) px(ctx, ox - 7 + i, oy - 6, body);
      for (let i = 0; i < 11; i++) px(ctx, ox - 7 + i, oy - 5, dark);
      for (let i = 0; i < 10; i++) px(ctx, ox - 6 + i, oy - 4, body);
      for (let i = 0; i < 8; i++) px(ctx, ox - 5 + i, oy - 3, dark);
      // olhos grandes
      px(ctx, ox - 3, oy - 6, '#ffdd00'); px(ctx, ox + 2, oy - 6, '#ffdd00');
      px(ctx, ox - 3, oy - 5, '#000'); px(ctx, ox + 2, oy - 5, '#000');
      // dentes
      px(ctx, ox - 2, oy - 3, pluma); px(ctx, ox - 1, oy - 3, pluma);
      px(ctx, ox + 1, oy - 3, pluma); px(ctx, ox + 2, oy - 3, pluma);
      const p = Math.sin((opts.t || 0) * 5) * 1;
      px(ctx, ox - 5, oy, dark); px(ctx, ox + 4, oy, dark);
      break;
    }
    case 'golemRei': {
      const body = flash || '#6a5a7a', dark = flash || '#4a3a5a', gem = flash || '#7fe0ff';
      for (let i = 0; i < 13; i++) px(ctx, ox - 7 + i, oy - 8, body);
      for (let i = 0; i < 13; i++) px(ctx, ox - 7 + i, oy - 7, dark);
      for (let i = 0; i < 13; i++) px(ctx, ox - 7 + i, oy - 6, body);
      for (let i = 0; i < 12; i++) px(ctx, ox - 7 + i, oy - 5, dark);
      for (let i = 0; i < 11; i++) px(ctx, ox - 6 + i, oy - 4, body);
      for (let i = 0; i < 9; i++) px(ctx, ox - 5 + i, oy - 3, dark);
      // olhos
      px(ctx, ox - 3, oy - 6, gem); px(ctx, ox - 2, oy - 6, gem);
      px(ctx, ox + 1, oy - 6, gem); px(ctx, ox + 2, oy - 6, gem);
      px(ctx, ox - 3, oy - 5, gem); px(ctx, ox + 1, oy - 5, gem);
      const p = Math.sin((opts.t || 0) * 4) * 1;
      px(ctx, ox - 4, oy, dark); px(ctx, ox + 3, oy, dark);
      px(ctx, ox - 4, oy + 1, '#2a1a3a'); px(ctx, ox + 3, oy + 1, '#2a1a3a');
      break;
    }
    case 'dragão': {
      const body = flash || '#8a2a2a', dark = flash || '#5a1414', escamas = flash || '#b04030';
      const wing = flash || '#3a0a0a';
      // corpo grande
      for (let i = 0; i < 16; i++) px(ctx, ox - 8 + i, oy - 8, body);
      for (let i = 0; i < 16; i++) px(ctx, ox - 8 + i, oy - 7, body);
      for (let i = 0; i < 15; i++) px(ctx, ox - 8 + i, oy - 6, escamas);
      for (let i = 0; i < 14; i++) px(ctx, ox - 7 + i, oy - 5, dark);
      for (let i = 0; i < 12; i++) px(ctx, ox - 6 + i, oy - 4, escamas);
      // cabeça
      for (let i = 0; i < 6; i++) px(ctx, ox + (f > 0 ? 8 : -13) + i, oy - 8, body);
      px(ctx, ox + (f > 0 ? 8 : -13), oy - 7, dark);
      // chifres
      px(ctx, ox + (f > 0 ? 9 : -13), oy - 10, '#e8c890');
      px(ctx, ox + (f > 0 ? 12 : -16), oy - 10, '#e8c890');
      // olhos
      px(ctx, ox + (f > 0 ? 10 : -12), oy - 8, '#ffdd00');
      px(ctx, ox + (f > 0 ? 11 : -11), oy - 8, '#ffdd00');
      // asas
      const flap = Math.sin((opts.t || 0) * 3) * 2;
      for (let i = 0; i < 6; i++) px(ctx, ox - 9 - i, oy - 8 + Math.round(flap * (i / 6)), wing);
      for (let i = 0; i < 6; i++) px(ctx, ox + 8 + i, oy - 8 + Math.round(flap * (i / 6)), wing);
      // pernas
      px(ctx, ox - 4, oy, dark); px(ctx, ox + 3, oy, dark);
      break;
    }
    case 'garra': {
      const body = flash || '#7a4a2a', dark = flash || '#4a2a18';
      // corpo alongado de raptor
      for (let i = 0; i < 9; i++) px(ctx, ox - 4 + i, oy - 5, body);
      for (let i = 0; i < 8; i++) px(ctx, ox - 4 + i, oy - 4, dark);
      for (let i = 0; i < 7; i++) px(ctx, ox - 4 + i, oy - 3, body);
      const hx = ox + (f > 0 ? 5 : -5);
      px(ctx, hx, oy - 5, body); px(ctx, hx + f, oy - 5, dark);
      px(ctx, hx, oy - 4, body); px(ctx, hx + f, oy - 4, dark);
      px(ctx, hx, oy - 6, '#e8d8b0'); // crista
      px(ctx, hx, oy - 5, '#ffdd33'); px(ctx, hx + f, oy - 5, '#ffdd33');
      const p = Math.sin((opts.t || 0) * 8) * 1;
      px(ctx, ox - 3, oy, dark); px(ctx, ox + 2, oy, dark);
      px(ctx, ox - 5, oy - 4, dark);
      break;
    }
    case 'fantasma': {
      const body = flash || '#a8c8e0', dark = flash || '#6a8aa8';
      for (let i = 0; i < 7; i++) {
        const yy = oy - 6 + i + Math.round(Math.sin((opts.t || 0) * 3 + i) * 1);
        const ww = i < 6 ? 6 : 5;
        for (let j = 0; j < ww; j++) px(ctx, ox - 3 + j, yy, body);
      }
      // olhos vazados
      px(ctx, ox - 2, oy - 4, '#0a1420'); px(ctx, ox + 1, oy - 4, '#0a1420');
      px(ctx, ox - 2, oy - 3, '#0a1420'); px(ctx, ox + 1, oy - 3, '#0a1420');
      break;
    }
    case 'hiena': {
      const body = flash || '#8a7a5a', dark = flash || '#5a4a30';
      for (let i = 0; i < 10; i++) px(ctx, ox - 5 + i, oy - 5, body);
      for (let i = 0; i < 9; i++) px(ctx, ox - 5 + i, oy - 4, dark);
      for (let i = 0; i < 8; i++) px(ctx, ox - 5 + i, oy - 3, body);
      const hx = ox + (f > 0 ? 5 : -5);
      px(ctx, hx, oy - 5, body); px(ctx, hx + f, oy - 5, body);
      px(ctx, hx, oy - 4, dark); px(ctx, hx + f, oy - 4, dark);
      px(ctx, hx, oy - 6, dark); px(ctx, hx + f, oy - 6, dark);
      px(ctx, hx, oy - 5, '#ffcc33'); px(ctx, hx + f, oy - 5, '#ffcc33');
      const p = Math.sin((opts.t || 0) * 8) * 1;
      px(ctx, ox - 4, oy, dark); px(ctx, ox + 3, oy, dark);
      px(ctx, ox - 5, oy - 4, dark);
      break;
    }
    case 'dragãoAncião': {
      const body = flash || '#9a2a2a', dark = flash || '#5a1414', escamas = flash || '#c04030';
      const wing = flash || '#3a0a0a';
      for (let i = 0; i < 18; i++) px(ctx, ox - 9 + i, oy - 9, body);
      for (let i = 0; i < 18; i++) px(ctx, ox - 9 + i, oy - 8, body);
      for (let i = 0; i < 17; i++) px(ctx, ox - 9 + i, oy - 7, escamas);
      for (let i = 0; i < 16; i++) px(ctx, ox - 8 + i, oy - 6, dark);
      for (let i = 0; i < 14; i++) px(ctx, ox - 7 + i, oy - 5, escamas);
      for (let i = 0; i < 12; i++) px(ctx, ox - 6 + i, oy - 4, dark);
      // cabeça
      for (let i = 0; i < 7; i++) px(ctx, ox + (f > 0 ? 9 : -15) + i, oy - 9, body);
      px(ctx, ox + (f > 0 ? 9 : -15), oy - 8, dark);
      px(ctx, ox + (f > 0 ? 10 : -16), oy - 11, '#e8c890');
      px(ctx, ox + (f > 0 ? 13 : -19), oy - 11, '#e8c890');
      px(ctx, ox + (f > 0 ? 11 : -17), oy - 9, '#ffdd00');
      px(ctx, ox + (f > 0 ? 12 : -18), oy - 9, '#ffdd00');
      const flap = Math.sin((opts.t || 0) * 3) * 2;
      for (let i = 0; i < 7; i++) px(ctx, ox - 10 - i, oy - 9 + Math.round(flap * (i / 7)), wing);
      for (let i = 0; i < 7; i++) px(ctx, ox + 9 + i, oy - 9 + Math.round(flap * (i / 7)), wing);
      px(ctx, ox - 5, oy, dark); px(ctx, ox + 4, oy, dark);
      break;
    }
    default: {
      // genérico: bloco blob
      for (let i = 0; i < 6; i++) px(ctx, ox - 3 + i, oy - 4, flash || '#888');
      px(ctx, ox - 2, oy - 4, '#fff'); px(ctx, ox + 1, oy - 4, '#fff');
    }
  }
}

// ---------- ITENS / PICKUPS ----------
export function drawItem(ctx, x, y, kind, t = 0) {
  const bob = Math.sin(t * 4) * 1;
  const oy = y + bob;
  switch (kind) {
    case 'osso':
      px(ctx, x, oy, '#e8dcc0'); px(ctx, x + 1, oy, '#c8b890'); px(ctx, x + 2, oy, '#e8dcc0');
      px(ctx, x + 1, oy - 1, '#e8dcc0');
      break;
    case 'pelo':
      px(ctx, x, oy, '#c89868'); px(ctx, x - 1, oy + 1, '#a87848'); px(ctx, x + 1, oy + 1, '#a87848');
      px(ctx, x, oy + 1, '#b88858');
      break;
    case 'essência':
      px(ctx, x, oy, '#7fd0e0'); px(ctx, x, oy - 1, '#a8e8f0'); px(ctx, x - 1, oy, '#5fb0c0');
      break;
    case 'cristal':
      px(ctx, x, oy, '#b48cff'); px(ctx, x, oy - 1, '#d8b8ff'); px(ctx, x + 1, oy, '#8a6ad0');
      px(ctx, x, oy + 1, '#9a7ae0');
      break;
    case 'carne':
      px(ctx, x, oy, '#c96a5a'); px(ctx, x + 1, oy, '#a84a3a'); px(ctx, x - 1, oy + 1, '#c96a5a');
      break;
    case 'medo':
      px(ctx, x, oy, '#9a6cff'); px(ctx, x, oy - 1, '#c8a0ff'); px(ctx, x + 1, oy, '#7a4cd0');
      px(ctx, x, oy + 1, '#8a5cd8');
      break;
    case 'ouro':
      px(ctx, x, oy, '#ffd840'); px(ctx, x + 1, oy, '#ffb820'); px(ctx, x, oy - 1, '#ffe870');
      break;
    case 'poção':
      px(ctx, x, oy, '#c0392b'); px(ctx, x, oy - 1, '#e74c3c'); px(ctx, x, oy + 1, '#8e2a1e');
      px(ctx, x, oy - 2, '#bdc3c7');
      break;
    default:
      px(ctx, x, oy, '#fff');
  }
}

// ---------- EFEITOS ----------
// Output de dano flutuante
export function drawFloat(ctx, x, y, text, color) {
  ctx.fillStyle = color;
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// partícula pontual
export function drawParticle(ctx, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, size, size);
}

export { shadow };
