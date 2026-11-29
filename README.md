# Aldenmoor: A Caçada

RPG de **caça a monstros** 2D, pixel-art, **100% offline / single-player**, pensado
do zero para **dispositivos móveis em landscape**.

## A fusão de gêneros (a proposta)

O jogo combina **4 gêneros** que, pela tendência atual de *genre-blending*, compartilham
um mesmo loop central — **caça → saque → craft → caçar mais forte**:

| Gênero | Como aparece no jogo |
|---|---|
| **Monster Hunter** | Caça monstros, colete materiais (osso, pelo, essência, cristal, carne, medo), fabrique equipamento e derrote chefes. |
| **Roguelike** | Runs procedurais, morte permanente *dentro* da caçada, ondas com escalação, progressão entre runs. |
| **Deckbuilding** | Após cada onda, escolha **1 carta** de habilidade para o seu baralho (estilo *Slay the Spire*). |
| **Sobrevivência / Crafting** | Acampamento entre runs: use materiais + ouro para upgrades permanentes, poções e desbloqueio de cartas. |

Referências de tendência: *Lucky Hunter* (deckbuilder + roguelike + RPG), *Monster Fantasy*
(MH + life-sim), *Slay the Spire / Balatro* (deckbuilding roguelike no mobile).

## Mecânicas principais

- **Combate em tempo real** com joystick virtual, ataque básico e **cartas de habilidade**
  (cada uma com recarregamento).
- **Sistema de atordoamento** estilo Monster Hunter: golpes contínuos acumulam medidor e
  deixam o monstro atordoado, rendendo janela de livre ataque.
- **4 biomas** com paletas, monstros e **chefes** próprios (Floresta, Pântano, Caverna, Abismo).
- **Deckbuilding**: monte seu baralho durante a run; cartas se combinam (dano em área,
  cura, escudo, lifesteal, velocidade, etc.).
- **Crafting e progressão permanente** salvas em `localStorage` (offline).
- **Áudio procedural** (Web Audio): SFX e chiptune, sem nenhum arquivo externo.
- **Arte pixel 100% procedural**: todos os sprites são desenhados em canvas, sem imagens.

## Controles (mobile landscape)

- **Esquerda:** joystick para mover.
- **Direita:** botão **ATACAR** (segure para atacar em sequência) + cartões de habilidade.
- **Canto superior direito:** botão **🧪** para usar poção.
- Rotaione o dispositivo para landscape (em portrait aparece um aviso).

## Arquitetura

100% vanilla JS (ES modules) + Canvas, sem dependências de rede.

```
index.html          App shell: canvas + overlay de UI + aviso de rotação
css/style.css       UI, HUD, controles, telas (mobile landscape)
js/core.js          Constantes, RNG, utilitários, persistência (meta-progressão)
js/sprites.js       Arte pixel procedural (caçador, monstros, itens, efeitos)
js/audio.js         Áudio procedural (SFX + chiptune) via Web Audio
js/input.js         Joystick virtual fixo + estado de botões
js/entities.js      Player, Monster (IA + atordoamento), Projétil, Item, Partícula
js/systems.js       Cartas (deckbuilding), crafting, definições de monstros, geração de ondas
js/screens.js       Telas: Splash, Acampamento, Caçada, Draft, Game Over, Ajuda
js/game.js          Entry point: loop, canvas, gestão de telas, ajuste de tela
icons/              Ícones (SVG + PNG gerados por tools/make-icons.js)
tools/make-icons.js Gerador de ícones PNG (encoder PNG mínimo, sem dependências)
sw.js               Service Worker para modo offline
manifest.json       Manifest PWA (installable, landscape)
```

## Como rodar

É um PWA estático. Qualquer servidor HTTP simples serve:

```bash
python3 -m http.server 8080
# ou
npx serve .
```

Abra o endereço no navegador do celular (em landscape) ou na desktop. O jogo funciona
totalmente offline após o primeiro carregamento (Service Worker).

## Regenerar ícones

```bash
node tools/make-icons.js
```

## Progressão

Tudo (ouro, materiais, cartas desbloqueadas, upgrades, recordes) é salvo localmente em
`localStorage` sob a chave `aldenmoor.caçada.save.v1`. Não há nenhuma chave de API,
login ou conexão de rede — o jogo é estritamente single-player e offline.
