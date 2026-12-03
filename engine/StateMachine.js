// ============================================================
//  Aldenmoor: A Caçada v5 (3D) — Máquina de Estados (Motor Próprio)
//  Estado genérico com enter/exit/update. O Game delega o frame
//  ao estado ativo. Isso separa o "esqueleto" (fluxo do jogo) da
//  "parte X" (render 3D): cada estado coordena lógica + render,
//  mas a lógica não precisa saber de Three.js.
// ============================================================

// Estado base: toda estado do jogo implementa enter/exit/update.
// `game` é a instância raiz (loop, input, juice, scene 3D, ui).
export class State {
  constructor(game) {
    this.game = game;
  }
  enter() {}
  exit() {}
  update(dt) {}
}

// Máquina de estados: guarda o estado atual e troca entre eles.
// Só o estado ativo recebe update(). Transições são explícitas via
// setState(), que chama exit() do atual e enter() do novo.
export class StateMachine {
  constructor(game) {
    this.game = game;
    this.current = null;
    this.previous = null;
  }

  setState(state) {
    if (this.current === state) return;
    if (this.current && this.current.exit) this.current.exit();
    this.previous = this.current;
    this.current = state;
    if (this.current.enter) this.current.enter();
  }

  update(dt) {
    if (this.current && this.current.update) this.current.update(dt);
  }

  get state() {
    return this.current;
  }
}
