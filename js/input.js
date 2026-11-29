// ============================================================
//  Aldenmoor: A Caçada — Input (touch/mouse)
//  Joystick virtual fixo (base no canto inferior esquerdo) + estado
//  de botões. Escuta na window para capturar toques em toda a zona.
// ============================================================

// Joystick virtual fixo. O base fica no canto inferior esquerdo; o
// botão segue o dedo. Retorna vetor normalizado {x,y} com deadzone.
export function createJoystick(container, opts = {}) {
  const baseR = opts.baseR || 46;
  const knobR = opts.knobR || 20;
  const dead = opts.dead || 0.18;

  const base = document.createElement('div');
  base.className = 'joy-base';
  base.style.cssText = `position:absolute;left:24px;bottom:calc(env(safe-area-inset-bottom,0px) + 36px);
    width:${baseR * 2}px;height:${baseR * 2}px;border-radius:50%;
    border:2px solid rgba(201,168,76,.35);background:rgba(6,4,2,.3);pointer-events:none;`;
  const knob = document.createElement('div');
  knob.className = 'joy-knob';
  knob.style.cssText = `position:absolute;width:${knobR * 2}px;height:${knobR * 2}px;border-radius:50%;
    background:radial-gradient(circle at 35% 35%,rgba(232,201,122,.9),rgba(201,168,76,.5));
    box-shadow:0 0 12px rgba(201,168,76,.4);left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;`;
  base.appendChild(knob);
  container.appendChild(base);

  const rect = () => container.getBoundingClientRect();
  let active = false;
  let vec = { x: 0, y: 0 };

  function zone(x, y) {
    const r = rect();
    return x < r.width * 0.5 && y > r.height * 0.3;
  }

  function setKnob(dx, dy) {
    const len = Math.hypot(dx, dy);
    const max = baseR - knobR;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    knob.style.left = (baseR + dx) + 'px';
    knob.style.top = (baseR + dy) + 'px';
    const mag = Math.hypot(dx, dy) / max;
    if (mag < dead) vec = { x: 0, y: 0 };
    else {
      const n = (mag - dead) / (1 - dead);
      vec = { x: (dx / max) * n, y: (dy / max) * n };
    }
  }

  function center() {
    const r = rect();
    return { cx: r.left + 24 + baseR, cy: r.bottom - (36 + baseR) };
  }

  function onDown(e) {
    const t = e.changedTouches ? e.changedTouches[0] : e;
    if (!zone(t.clientX, t.clientY)) return;
    active = true;
    const c = center();
    setKnob(t.clientX - c.cx, t.clientY - c.cy);
    e.preventDefault();
  }
  function onMove(e) {
    if (!active) return;
    const t = e.changedTouches ? e.changedTouches[0] : e;
    const c = center();
    setKnob(t.clientX - c.cx, t.clientY - c.cy);
    e.preventDefault();
  }
  function onUp() { active = false; setKnob(0, 0); }

  window.addEventListener('touchstart', onDown, { passive: false });
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onUp);
  window.addEventListener('touchcancel', onUp);
  window.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);

  return {
    el: base,
    getVector: () => vec,
    isActive: () => active,
    setVisible: (v) => { base.style.opacity = v ? '1' : '0'; },
    destroy() {
      window.removeEventListener('touchstart', onDown);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      window.removeEventListener('touchcancel', onUp);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      base.remove();
    },
  };
}

// Estado simples de botões de ação pressionados
export function createButtonState() {
  const pressed = {};
  return {
    isDown: (id) => !!pressed[id],
    press(id) { pressed[id] = true; },
    release(id) { pressed[id] = false; },
    clear() { for (const k in pressed) pressed[k] = false; },
  };
}
