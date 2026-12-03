// Smoke do Motor v5 (3D): testa a máquina de estados (esqueleto)
// sem WebGL. Valida que o fluxo do jogo (transições enter/exit/update)
// funciona independente da "parte X" (render 3D).
import { StateMachine, State } from '../engine/StateMachine.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ FAIL:', m); } };

// states fake que registram chamadas
function makeState(name, log, opts = {}) {
  return class extends State {
    enter() { log.push(name + ':enter'); if (opts.onEnter) opts.onEnter(); }
    exit() { log.push(name + ':exit'); }
    update(dt) { log.push(name + ':update:' + dt); if (opts.onUpdate) opts.onUpdate(); }
  };
}

const log = [];
const A = makeState('A', log);
const B = makeState('B', log);

// 1. criação e estado inicial
const game = { setContextFps() {}, uiRoot: {}, scene3d: {} };
const sm = new StateMachine(game);
ok(sm.current === null, 'StateMachine inicia sem estado');

// 2. setState chama enter do novo estado
sm.setState(new A(game));
ok(sm.current instanceof A, 'setState define o estado atual');
ok(log.includes('A:enter'), 'setState chama enter() do estado');

// 3. update só roda o estado atual
log.length = 0;
sm.update(0.016);
ok(log.length === 1 && log[0] === 'A:update:0.016', 'update delega apenas ao estado atual');

// 4. transição: exit do atual + enter do novo
log.length = 0;
sm.setState(new B(game));
ok(log.includes('A:exit'), 'transição chama exit() do estado anterior');
ok(log.includes('B:enter'), 'transição chama enter() do novo estado');
ok(sm.current instanceof B, 'após transição o atual é o novo');
ok(sm.previous instanceof A, 'previous guarda o estado anterior');

// 5. setState para o mesmo estado não re-executa
log.length = 0;
sm.setState(sm.current);
ok(log.length === 0, 'setState para o mesmo estado é ignorado');

// 6. state base tem enter/exit/update padrão (sem erro)
const base = new State(game);
let threw = false;
try { base.enter(); base.exit(); base.update(0.1); } catch (e) { threw = true; }
ok(!threw, 'State base tem métodos padrão sem erro');

// 7. máquina atualiza com estado null sem erro
const sm2 = new StateMachine(game);
let threw2 = false;
try { sm2.update(0.1); } catch (e) { threw2 = true; }
ok(!threw2, 'update com estado vazio não quebra');

console.log(`\nSMOKE MOTOR v5: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
