# Aldenmoor: A Caçada (v3)

RPG de **caça a monstros** 2D, pixel-art, **100% offline / single-player**, pensado
do zero para **dispositivos móveis em landscape**.

## A fusão de gêneros (a proposta)

O jogo combina **5 camadas** que, pela tendência atual de *genre-blending*, compartilham
um mesmo loop central — **caça → saque → craft → caçar mais forte**:

| Gênero / Camada | Como aparece no jogo |
|---|---|
| **Monster Hunter** | Caça monstros, colete materiais (osso, pelo, essência, cristal, carne, medo), crafte equipamento e derrote chefes. |
| **Roguelike** | Mapa com ramificações, morte permanente *dentro* da caçada, progressão entre runs. |
| **Deckbuilding** | Cartas de habilidade, draft entre combates, **upgrade e merge** de cartas. |
| **Relíquias** | Artefatos passivos que mudam as regras da run (estilo *Slay the Spire* / *Balatro* Jokers). |
| **Sobrevivência** | Fome do caçador, acampamento com **instalações** (base-building, estilo *Monster Hunter Outlanders*). |

Referências de tendência: *Lucky Hunter* (deckbuilder + roguelike + merge), *Monster
Fantasy* / *Monster Hunter Outlanders* (MH + base-building), *Slay the Spire* / *Balatro*
(relics/jokers, mapa com ramificações, telegrafe de intenção).

## Novidades da v3 (combate reformulado + UI)

- **Combate move-and-shoot (reformulado)**: o caçador empunha um **arco**. O botão
  **TIRO** (segure) dispara contra o monstro mais próximo — você pode **atirar enquanto
  se move**, recuando e kiting. O botão **ESQ** faz um **dash** rápido com invulnerabilidade.
  Projéteis do caçador ferem monstros; projéteis de monstros ferem o caçador.
- **Combo de acertos**: acertar em sequência acumula um contador de combo no HUD.
- **Menu principal horizontal**: logo à esquerda, estatísticas (ouro, abates, melhor,
  conquistas) e botões essenciais à direita — **Caçar, Como Jogar, Conquistas** e
  toggles de áudio + reset. Nada empilhado.
- **Escolhas de mapa diferenciadas**: cada nó (Combate, Elite, Boutique, Descanso,
  Santuário) tem **ícone, cor e descrição próprios** — não são todos iguais.
- **Cenário enriquecido**: camadas de profundidade/parallax no fundo, textura do chão,
  bordas da arena e sombras.

## Novidades da v2 (baseadas em pesquisa)

- **Relíquias (13)**: artefatos passivos que alteram as regras da run — dano, velocidade,
  escudo, lifesteal, **Eco** (repete cartas), **Espinhos**, **Carga Estática**, sorte, etc.
  Colhidas em **elites** (garantida), **chefes** e **santuários**.
- **Mapa com ramificações** (estilo Slay the Spire): após cada combate, escolha o próximo
  nó entre **Combate**, **Elite**, **Boutique**, **Descanso** e **Santuário**, rumo ao chefe.
- **Eventos**: Boutique (compra/remove cartas, poções), Descanso (cura ou **upgrade de
  carta**), Santuário (evento aleatório: relíquia, ouro, cura, bênção ou maldição).
- **Upgrade e merge de cartas**: level +1 (mais dano) no Descanso; junte cópias idênticas
  para level up (estilo Balatro/Lucky Hunter).
- **Telegrafe de intenção dos monstros**: ▼ ataque, ● tiro, ◀▶ carga — planeje os golpes.
- **Sobrevivência (fome)**: a fome diminui na caçada; abaixo do limiar o dano cai pela
  metade. Coma **carne** para restaurar fome e PV. Relíquias e a Cozinha ajudam.
- **5 biomas** + **super-chefe**: Floresta, Pântano, Caverna, Abismo e **Ruínas de
  Aldenmoor** (chefe: **Dragão Ancião**). Monstros de elite em todo bioma.
- **Acampamento com instalações**: Forja (+dano), Fortaleza (+vida), Cozinha (fome),
  Alquimia (poções/regen) — progressão permanente.
- **Conquistas (8)** e modo **Caçada Sem Fim** (endless com escalação).
- **20+ cartas**, mais monstros, áudio e arte pixel 100% procedurais.

## Controles (mobile landscape)

- **Esquerda:** joystick para mover.
- **Direita:** botão **TIRO** (segure para disparar com o arco — atire enquanto se move)
  e botão **ESQ** (dash com invulnerabilidade) + cartões de habilidade.
- **Canto superior direito:** botão **🧪** para usar poção.
- **Orientação travada em landscape** no APK (o jogo fica cravado em landscape; em
  portrait na web aparece apenas um aviso sutil, não bloqueia).

## APK Android (via GitHub Actions) — ✅ verificado

O jogo web é empacotado em um APK Android usando **Capacitor**. Um workflow
(`.github/workflows/android-apk.yml`) constrói o APK automaticamente:

- Trigger: push para `main`/`arena/**` ou execução manual (**Settings → Actions → Run workflow**).
- Usa **Node 22** + **Java 21** + Android SDK (cmdline-tools, platform-35, build-tools 35).
  - Capacitor 8 exige Node **≥22** e, com o AGP 8.13, Java **21** (source release 21).
- Montagem: monta `www/` (webDir) com os assets web → `npx cap add android` →
  `npx cap sync android` → **trava a orientação em landscape** no `AndroidManifest.xml` →
  `./gradlew assembleDebug` (com retentativas para o
  Maven Central, que pode responder 429).
- O APK (**`aldenmoor-debug.apk`**) é anexado aos **Artifacts** da execução.
- O APK **fica travado em landscape** (`android:screenOrientation="landscape"`) — o jogo
  não roda em portrait, não mostra aviso de rotação.

> **Verificado:** o workflow já construiu o APK com sucesso no GitHub Actions
> (run `46291433794`, ~2 min), e o artifact foi anexado.

**Para construir localmente** (precisa de Node 22, Java 21 + Android SDK):

```bash
npm install
mkdir -p www && cp -r index.html css js icons manifest.json sw.js _headers www/
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
# APK em: android/app/build/outputs/apk/debug/app-debug.apk
```

O APK é 100% offline: os assets do jogo são empacotados dentro do arquivo.

## Como rodar (web)

PWA estático. Qualquer servidor HTTP simples serve:

```bash
python3 -m http.server 8080
# ou
npm run serve
```

Abra no navegador do celular (em landscape) ou na desktop. Funciona totalmente offline
após o primeiro carregamento (Service Worker).

## Arquitetura

100% vanilla JS (ES modules) + Canvas, sem dependências de rede no app.

```
index.html                 App shell: canvas + overlay + aviso de rotação
css/style.css              UI, HUD, controles, telas (mobile landscape)
js/core.js                 Constantes, RNG, biomas, conquistas, persistência
js/sprites.js              Arte pixel procedural (caçador, monstros, itens, efeitos)
js/audio.js                Áudio procedural (SFX + chiptune) via Web Audio
js/input.js                Joystick virtual fixo + botões
js/entities.js             Player (relíquias/fome), Monster (IA + intenção + atordoamento), Projétil, Item, Partícula
js/systems.js              Cartas, relíquias-relacionadas, instalações, eventos, mapa, monstros, crafting
js/relics.js               Relíquias (artefatos passivos)
js/screens.js              Splash, Acampamento, Caçada (mapa+eventos+relíquias), Game Over, Ajuda
js/game.js                 Entry point: loop, canvas, gestão de telas
icons/                     Ícones (SVG + PNG gerados por tools/make-icons.js)
tools/make-icons.js        Gerador de ícones PNG (encoder PNG mínimo)
tools/smoke.mjs            Testes lógicos (smoke)
capacitor.config.json      Config do Capacitor (APK)
.capacitorignore           Arquivos excluídos do APK
.github/workflows/android-apk.yml   Workflow do GitHub Actions (monta o APK)
sw.js / manifest.json      Service Worker offline / PWA installable
```

## Validação

- **51 testes lógicos** passando (`npm test`): biomas, relíquias, instalações, mapa,
  eventos, upgrade/merge de cartas, conquistas, todos os monstros/cartas/sprites, **combate
  v3 (tiro à distância + dash)**.
- **Simulação DOM completa com jsdom** rodando sem erros de runtime (menu → acampamento
  → caçada → combate com TIRO/ESQ → mapa → cartas/poção → conquistas → ajuda).
- Todos os arquivos servem HTTP 200.

## Regenerar ícones

```bash
npm run icons
```

## Progressão

Tudo (ouro, materiais, cartas, instalações, relíquias descobertas, conquistas, recordes)
é salvo localmente em `localStorage`. Não há API, login ou rede — estritamente
single-player e offline.
