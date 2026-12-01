// ============================================================
//  Aldenmoor: A Caçada — Entidades
//  Jogador, Monstros (com IA + sistema de atordoamento), Projéteis,
//  Itens, Partículas e Textos flutuantes.
// ============================================================

import { VW, VH, ARENA, clamp, dist, dist2, angleTo, TAU, rng, rand, choice } from './core.js';
import { drawHunter, drawMonster, drawItem, drawFloat, drawParticle, shadow } from './sprites.js';

// ---------- ESTADO MUNDO (compartilhado durante uma caçada) ----------
// O HuntScreen cria um objeto `world` com arrays de entidades e helper methods.

// ---------- JOGADOR ----------
export class Player {
  constructor(meta, run) {
    const up = meta.upgrades;
    const fac = meta.facilities || {};
    this.x = VW / 2;
    this.y = VH / 2;
    this.r = 5;
    this.facing = 1;
    // bônus permanentes: upgrades + instalações do acampamento (forja/fortaleza)
    const forjaDano = (fac.forja || 0) * 0.10;
    const fortalezaHp = (fac.fortaleza || 0) * 20;
    this.maxHp = 100 + up.vida * 25 + fortalezaHp;
    this.hp = this.maxHp;
    this.speed = 78 + up.velocidade * 10;       // px/s
    this.dmgMul = 1 + up.dano * 0.12 + forjaDano; // +% dano
    this.regen = up.regen * 0.8 + (fac.alquimia || 0) * 0.3; // hp/s
    this.potionHeal = 45 + (fac.alquimia || 0) * 10; // poções curam mais
    this.hungerDecay = 1.2 - (fac.cozinha || 0) * 0.25; // fome decresce mais devaga
    this.stamina = 100;
    this.maxStamina = 100;
    // fome (sobrevivência): 0..100
    this.hunger = 100;
    // buffs temporários de cartões
    this.buffs = { dmg: 0, speed: 0, lifesteal: 0, shield: 0 };
    // campos de relíquias (aplicados ao coletar)
    this.relicDmg = 0;
    this.relicSpeed = 0;
    this.relicMaxHp = 0;
    this.relicRegen = 0;
    this.relicLifesteal = 0;
    this.relicEcho = false;
    this.relicEchoCount = 0;
    this.relicVuln = false;
    this.relicLuck = false;
    this.relicNoHunger = false;
    this.relicThorns = false;
    this.relicStatic = false;
    this.relicGold = false;
    this.relicShield = false;
    this.relics = []; // ids das relíquias da run
    // estado de ataque
    this.atkTimer = 0;       // progresso do golpe de melee (0..1)
    this.atkCooldown = 0;
    this.atkRange = 20;
    this.atkArc = 1.1;
    this.invuln = 0;
    this.hurtFlash = 0;
    this.walkPhase = 0;
    // v3 — ataque à distância (arco): atira enquanto se move
    this.shootCooldown = 0;  // cooldown do tiro
    this.shootRange = 340;   // alcance do tiro
    this.shotSpeed = 380;    // velocidade do projétil
    this.moveAngle = 0;      // direção do último movimento (para dash/mira)
    // v3 — dash/esquiva
    this.dashTimer = 0;
    this.dashCd = 0;
    this.dashVx = 0;
    this.dashVy = 0;
    // v4 — TROCA DE ARMA: 'ranged' (arco, seguro/controle) ⇄ 'melee' (espada,
    // dano alto em curta distância). Dá profundidade de combate e estilo.
    this.weapon = 'ranged';
    this.combo = 0;          // contador de acertos consecutivos
    this.comboTimer = 0;
    this.deck = run.deck;          // instâncias de cartões
    this.potions = run.potions;
    this.kills = 0;
    this.alive = true;
  }

  get dmg() {
    const base = 10 * this.dmgMul * (1 + this.buffs.dmg + this.relicDmg);
    return this._hungry ? base * 0.5 : base; // fome baixa reduz a força
  }
  get speedTotal() { return this.speed * (1 + this.buffs.speed + this.relicSpeed); }

  update(dt, input, world) {
    if (!this.alive) return;

    // regeneração (base + relíquias)
    const totalRegen = this.regen + this.relicRegen;
    if (totalRegen > 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + totalRegen * dt);
    if (this.buffs.shield > 0) this.buffs.shield = Math.max(0, this.buffs.shield - dt);

    // fome (sobrevivência): decresce em combate; abaixo do limiar penaliza
    if (!this.relicNoHunger) {
      this.hunger = Math.max(0, this.hunger - this.hungerDecay * dt);
    }
    this._hungry = this.hunger < 30;

    // movimento via joystick
    const v = input.getVector();
    let mx = v.x, my = v.y;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my) || 1;
      mx /= len; my /= len;
      this.facing = mx >= 0 ? 1 : -1;
      this.moveAngle = Math.atan2(my, mx);
      const sp = this.speedTotal;
      this.x += mx * sp * dt;
      this.y += my * sp * dt;
      this.walkPhase += dt * 10;
    } else {
      this.walkPhase = 0;
    }

    // dash em curso: deslocamento rápido com invulnerabilidade
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.x += this.dashVx * dt;
      this.y += this.dashVy * dt;
      this.invuln = Math.max(this.invuln, 0.05);
    }

    // limiar da arena (após movimento normal + dash)
    this.x = clamp(this.x, ARENA.x + this.r, ARENA.x + ARENA.w - this.r);
    this.y = clamp(this.y, ARENA.y + this.r + 4, ARENA.y + ARENA.h - this.r);

    // timers
    if (this.atkTimer > 0) this.atkTimer = Math.max(0, this.atkTimer - dt * 3.2);
    if (this.atkCooldown > 0) this.atkCooldown = Math.max(0, this.atkCooldown - dt);
    if (this.shootCooldown > 0) this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.combo = 0; }
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 4);

    // decrementa cooldowns dos cartões
    for (const c of this.deck) {
      if (c.cd > 0) c.cd = Math.max(0, c.cd - dt);
    }
  }

  // Ataque básico (melee) — chamado pelo botão de ataque / auto-repetição
  tryAttack(world) {
    if (!this.alive) return false;
    if (this.atkCooldown > 0 || this.atkTimer > 0) return false;
    this.atkTimer = 1;
    this._swung = false;
    this.atkCooldown = 0.34;
    return true;
  }

  // v3 — TIRO À DISTANCIÁ (arco): atira enquanto se move. Mira no monstro
  // mais próximo dentro do alcance; se não houver alvo, atira na direção do
  // movimento. O cooldown é curto, permitindo recuo/kiting.
  tryShoot(world) {
    if (!this.alive || this.shootCooldown > 0) return false;
    this.shootCooldown = 0.30;
    // escolhe o alvo: monstro mais próximo dentro do alcance
    let target = null, best = this.shootRange * this.shootRange;
    for (const m of world.monsters) {
      if (!m.alive) continue;
      const d = dist2(m.x, m.y, this.x, this.y);
      if (d < best) { best = d; target = m; }
    }
    const ang = target
      ? Math.atan2(target.y - this.y, target.x - this.x)
      : (this.moveAngle || (this.facing > 0 ? 0 : Math.PI));
    const dmg = this.dmg * 0.85;
    world.spawnProjectile(
      this.x + Math.cos(ang) * 6,
      this.y - 2 + Math.sin(ang) * 6,
      Math.cos(ang) * this.shotSpeed,
      Math.sin(ang) * this.shotSpeed,
      dmg, '#ffe070', this, true
    );
    world.sfx('shoot');
    // efeito visual de sopro na mão
    world.addParticle(this.x + Math.cos(ang) * 8, this.y - 2 + Math.sin(ang) * 8, Math.cos(ang) * 40, Math.sin(ang) * 40, '#ffd840', 0.2, 1);
    return true;
  }

  // v4 — TROCA DE ARMA: alterna entre Arco (ranged) e Espada (melee).
  switchWeapon() {
    this.weapon = this.weapon === 'ranged' ? 'melee' : 'ranged';
    // efeito leve de confirmação (squash/stretch rápido)
    return this.weapon;
  }

  // v3 — DASH / ESQUIVA: rápido deslocamento com invulnerabilidade.
  tryDash(world) {
    if (!this.alive || this.dashCd > 0 || this.dashTimer > 0) return false;
    this.dashCd = 1.1;
    this.dashTimer = 0.18;
    const ang = this.moveAngle || (this.facing > 0 ? 0 : Math.PI);
    const sp = 320;
    this.dashVx = Math.cos(ang) * sp;
    this.dashVy = Math.sin(ang) * sp;
    this.invuln = Math.max(this.invuln, 0.22);
    world.sfx('dodge');
    world.spawnBurst(this.x, this.y, '#7fd0ff', 10);
    return true;
  }

  // Aplica o golpe uma única vez por swing (quando passa do pico)
  resolveSwing(world) {
    if (this.atkTimer <= 0 || this.atkTimer > 0.6 || this._swung) return;
    this._swung = true;
    let hits = 0;
    const cx = this.x + this.facing * 6;
    const cy = this.y - 2;
    for (const m of world.monsters) {
      if (!m.alive) continue;
      const d = dist(cx, cy, m.x, m.y);
      if (d < this.atkRange + m.r) {
        const a = angleTo(cx, cy, m.x, m.y);
        const da = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - (this.facing > 0 ? 0 : Math.PI));
        if (da < this.atkArc || d < m.r + 6) {
          let dmg = this.dmg * (0.85 + Math.random() * 0.3);
          m.takeDamage(dmg, this.facing, world, this);
          hits++;
        }
      }
    }
    if (hits > 0) world.sfx('slash');
  }

  takeDamage(amount, fromX, world) {
    if (this.invuln > 0 || !this.alive) return;
    if (this.buffs.shield > 0) {
      this.buffs.shield -= amount;
      if (this.buffs.shield < 0) { /* respaldo consumido */ }
      // v4 — escudo absorve: efeito sutil de impacto
      if (world.shake) world.shake(0.18);
      return;
    }
    let finalDmg = amount;
    if (this.relicVuln) finalDmg = amount * 1.3; // Canhão de Vidro
    this.hp -= finalDmg;
    this.hurtFlash = 1;
    this.invuln = 0.4;
    // v4 — JUICE de dano: shake + flash vermelho
    if (world.shake) world.shake(0.4);
    if (world.flash) world.flash('#ff2a2a', 0.3);
    const dir = this.x > fromX ? 1 : -1;
    this.x = clamp(this.x + dir * 6, ARENA.x + this.r, ARENA.x + ARENA.w - this.r);
    world.float(this.x, this.y - 8, '-' + Math.round(finalDmg), '#ff5a4a');
    world.sfx('hurt');
    // Espinhos: ao ser ferido, fere os monstros ao redor
    if (this.relicThorns) {
      for (const m of world.monsters) {
        if (m.alive && dist(m.x, m.y, this.x, this.y) < 40) {
          m.takeDamage(this.dmg * 0.5, m.x > this.x ? 1 : -1, world, this);
        }
      }
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }
  }

  heal(amount, world) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
    world.float(this.x, this.y - 8, '+' + Math.round(amount), '#5aff8a');
  }

  render(ctx, t) {
    if (!this.alive) return;
    shadow(ctx, this.x, this.y + 4, 7, 0.3);
    drawHunter(ctx, this.x, this.y, {
      facing: this.facing,
      bob: Math.sin(t * 4) * 0.5,
      attack: this.atkTimer,
      shoot: this.shootCooldown > 0 ? 1 - (this.shootCooldown / 0.30) : 0,
      hurt: this.hurtFlash > 0.4,
      walk: Math.abs(this.x - (this._lx || this.x)) > 0.5 || Math.abs(this.y - (this._ly || this.y)) > 0.5,
      walkPhase: this.walkPhase,
    });
    this._lx = this.x; this._ly = this.y;
  }
}

// ---------- MÔNSTRO ----------
export class Monster {
  constructor(type, def, x, y, scale = 1) {
    const d = def;
    this.type = type;
    this.def = d;
    this.x = x;
    this.y = y;
    this.r = d.r * scale;
    this.maxHp = d.hp * scale;
    this.hp = this.maxHp;
    this.speed = d.speed * scale;
    this.dmg = d.dmg * scale;
    this.facing = -1;
    this.alive = true;
    this.ai = d.ai;
    this.atkCooldown = rand(0.4, 1.4);
    this.staggerMeter = 0;
    this.staggerThreshold = d.stagger;
    this.stunned = 0;
    this.hurtFlash = 0;
    this.bob = Math.random() * TAU;
    this.atkTimer = 0;
    this.chargeVx = 0; this.chargeVy = 0;
    this.t = 0;
    this.scale = scale;
    // telegrafe de intencao (deckbuilder): o que o monstro fara a seguir
    this.intent = 'move';   // 'melee' | 'ranged' | 'charge' | 'move'
    this.intentTimer = 0;
    // v4 — TELEGRAFE DE WINDUP (Monster Hunter): antes de atacar, o monstro
    // entra num breve windup (acaba/intensifica) telegrafando o golpe,
    // dando tempo ao caçador para ler, se posicionar e esquivar/contra-atacar.
    this.tell = 0;          // tempo restante do windup
    this.tellAction = null; // ação a executar no fim do windup
  }

  update(dt, player, world) {
    if (!this.alive) return;
    this.t += dt;
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 4);
    if (this.stunned > 0) {
      this.stunned -= dt;
      this.x += this.chargeVx * dt * 0.3;
      this.y += this.chargeVy * dt * 0.3;
      this.chargeVx *= 0.9; this.chargeVy *= 0.9;
      this.facing = player.x > this.x ? 1 : -1;
      return;
    }
    if (this.atkTimer > 0) this.atkTimer -= dt;
    if (this.atkCooldown > 0) this.atkCooldown -= dt;

    // v4 — TELEGRAFE DE WINDUP: durante o windup, o monstro não se move nem
    // ataca; apenas telegrafa. Ao fim, executa a ação armada.
    if (this.tell > 0) {
      this.tell -= dt;
      this.facing = player.x > this.x ? 1 : -1;
      if (this.tell <= 0) {
        this.tell = 0;
        const act = this.tellAction;
        this.tellAction = null;
        if (act) act();
      }
      // limiar da arena (mantém posição durante o telegrafe)
      this.x = clamp(this.x, ARENA.x + this.r, ARENA.x + ARENA.w - this.r);
      this.y = clamp(this.y, ARENA.y + this.r + 4, ARENA.y + ARENA.h - this.r);
      this.bob = this.t * 4;
      return;
    }

    const d = dist(this.x, this.y, player.x, player.y);
    this.facing = player.x > this.x ? 1 : -1;

    // calcula o telegrafe de intencao (o que fara a seguir)
    if (this.stunned > 0) {
      this.intent = 'move';
    } else if (this.ai === 'ranged') {
      this.intent = (this.atkCooldown <= 0 && d < 130) ? 'ranged' : 'move';
    } else if (this.ai === 'charge') {
      this.intent = (this.atkTimer > 0 || (this.atkCooldown <= 0 && d < 110 && d > 24)) ? 'charge' : 'move';
    } else {
      this.intent = (this.atkCooldown <= 0 && d < this.r + player.r + 8) ? 'melee' : 'move';
    }

    switch (this.ai) {
      case 'chase': {
        if (d > this.r + player.r + 2) {
          const a = angleTo(this.x, this.y, player.x, player.y);
          this.x += Math.cos(a) * this.speed * dt;
          this.y += Math.sin(a) * this.speed * dt;
        } else if (this.atkCooldown <= 0) {
          this.startTell('melee', player, world);
        }
        break;
      }
      case 'ranged': {
        const ideal = 70;
        if (d > ideal + 20) {
          const a = angleTo(this.x, this.y, player.x, player.y);
          this.x += Math.cos(a) * this.speed * dt;
          this.y += Math.sin(a) * this.speed * dt;
        } else if (d < ideal - 20) {
          const a = angleTo(this.x, this.y, player.x, player.y);
          this.x -= Math.cos(a) * this.speed * 0.8 * dt;
          this.y -= Math.sin(a) * this.speed * 0.8 * dt;
        }
        if (this.atkCooldown <= 0 && d < 130) {
          this.startTell('ranged', player, world);
        }
        break;
      }
      case 'charge': {
        if (this.atkTimer <= 0 && this.atkCooldown <= 0 && d < 110 && d > 24) {
          // prepara o ataque (telegrafa)
          this.atkTimer = 0.6;
          this.chargeVx = Math.cos(angleTo(this.x, this.y, player.x, player.y)) * this.speed * 3.2;
          this.chargeVy = Math.sin(angleTo(this.x, this.y, player.x, player.y)) * this.speed * 3.2;
          this.atkCooldown = 2.0;
        }
        if (this.atkTimer > 0) {
          // carga
          this.x += this.chargeVx * dt;
          this.y += this.chargeVy * dt;
          if (d < this.r + player.r + 4) {
            player.takeDamage(this.dmg * 0.8, this.x, world);
            this.atkTimer = 0;
          }
        } else if (d > this.r + player.r + 2) {
          const a = angleTo(this.x, this.y, player.x, player.y);
          this.x += Math.cos(a) * this.speed * 0.7 * dt;
          this.y += Math.sin(a) * this.speed * 0.7 * dt;
        }
        break;
      }
      case 'wander': {
        if (d < 90) {
          const a = angleTo(this.x, this.y, player.x, player.y);
          this.x += Math.cos(a) * this.speed * dt;
          this.y += Math.sin(a) * this.speed * dt;
        } else if (this.atkCooldown <= 0 && d < this.r + player.r + 6) {
          this.startTell('melee', player, world);
        } else {
          // perambulação leve
          if (!this._wdir || this._wcd <= 0) {
            this._wdir = Math.random() * TAU; this._wcd = rand(1, 2.5);
          }
          this._wcd -= dt;
          this.x += Math.cos(this._wdir) * this.speed * 0.3 * dt;
          this.y += Math.sin(this._wdir) * this.speed * 0.3 * dt;
        }
        break;
      }
    }

    // limiar da arena
    this.x = clamp(this.x, ARENA.x + this.r, ARENA.x + ARENA.w - this.r);
    this.y = clamp(this.y, ARENA.y + this.r + 4, ARENA.y + ARENA.h - this.r);
    this.bob = this.t * 4;
  }

  // v4 — TELEGRAFE DE WINDUP: arma um ataque com um brief windup visual.
  // O monstro para, intensifica (render destaca), e ao fim executa o golpe.
  // Isso dá profundidade de combate (leitura, posicionamento, esquiva).
  startTell(kind, player, world) {
    if (this.tell > 0) return; // já aguardando um telegrafe
    const tellTime = kind === 'ranged' ? 0.45 : 0.3;
    this.tell = tellTime;
    this.atkCooldown = (this.def.atkCd || 1.0) + tellTime;
    if (kind === 'melee') {
      this.tellAction = () => {
        // recalcula distância no momento do golpe (o jogador pode ter se movido)
        if (dist(this.x, this.y, player.x, player.y) < this.r + player.r + 8) {
          this.meleeAttack(player, world);
        } else {
          this.atkCooldown = 0.4; // errou o alvo: fica exposto um pouco
        }
      };
    } else if (kind === 'ranged') {
      this.tellAction = () => this.rangedAttack(player, world);
    }
  }

  meleeAttack(player, world) {
    this.atkTimer = 0.25;
    this.atkCooldown = this.def.atkCd || 1.0;
    if (dist(this.x, this.y, player.x, player.y) < this.r + player.r + 6) {
      player.takeDamage(this.dmg, this.x, world);
    }
  }

  rangedAttack(player, world) {
    this.atkCooldown = this.def.atkCd || 1.8;
    const a = angleTo(this.x, this.y, player.x, player.y);
    world.spawnProjectile(this.x + Math.cos(a) * 8, this.y, Math.cos(a) * 130, Math.sin(a) * 130, this.dmg * 0.7, this.def.projColor || '#ffcc44', this);
  }

  takeDamage(amount, dir, world, attacker) {
    if (!this.alive) return;
    this.hp -= amount;
    this.hurtFlash = 1;
    // v4 — JUICE de hit: hit-stop curto + shake leve + flash no monstro
    if (world.hitStop) world.hitStop(0.035);
    if (world.shake) world.shake(0.16);
    this.staggerMeter += amount;
    // arrasto leve
    this.x += dir * 2;
    world.float(this.x, this.y - this.r - 2, Math.round(amount), '#ffe070');
    world.spawnHit(this.x, this.y, this.def.color || '#ffaa44');
    // lifesteal
    if (attacker && attacker.buffs.lifesteal > 0) {
      attacker.heal(amount * attacker.buffs.lifesteal * 0.5, world);
    }
    if (this.staggerMeter >= this.staggerThreshold && this.stunned <= 0) {
      this.stunned = 1.1;
      this.staggerMeter = 0;
      // v4 — atordoamento INTERROMPE o windup do monstro (contra-ataque profundo)
      this.tell = 0;
      this.tellAction = null;
      world.sfx('stagger');
      world.float(this.x, this.y - this.r - 8, 'ATORDOU!', '#7fd0ff');
      // Carga Estatica: ao atordoar, fere os monstros ao redor
      if (attacker && attacker.relicStatic) {
        for (const m of world.monsters) {
          if (m.alive && m !== this && dist(m.x, m.y, this.x, this.y) < 38) {
            m.takeDamage(attacker.dmg * 0.4, m.x > this.x ? 1 : -1, world, attacker);
          }
        }
        world.spawnBurst(this.x, this.y, '#7fd0ff', 10);
      }
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      world.onMonsterKilled(this, attacker);
    }
  }

  render(ctx, t) {
    if (!this.alive) return;
    shadow(ctx, this.x, this.y + this.r - 1, this.r, 0.3);
    // v4 — TELEGRAFE DE WINDUP: glow vermelho pulsante + inchado conforme
    // o windup avança, para o caçador ler o golpe e reagir.
    if (this.tell > 0) {
      const prog = 1 - this.tell / (this.tell + 0.0001);
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.4 * prog;
      ctx.fillStyle = '#ff3a2a';
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r + 3 + prog * 4, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.5 * prog;
      ctx.strokeStyle = '#ffd040';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r + 6 + prog * 6, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    drawMonster(ctx, this.x, this.y, this.type, {
      facing: this.facing,
      bob: Math.sin(this.bob) * 0.6,
      hurt: this.hurtFlash > 0.4,
      attack: this.atkTimer > 0 ? 0.6 : 0,
      tell: this.tell > 0 ? (1 - this.tell / 0.45) : 0,
      t: this.t,
    });
    // barra de HP pequena acima (só se danificado)
    if (this.hp < this.maxHp) {
      const w = this.r * 2;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(this.x - w / 2, this.y - this.r - 7, w, 2);
      ctx.fillStyle = '#e04444';
      ctx.fillRect(this.x - w / 2, this.y - this.r - 7, w * (this.hp / this.maxHp), 2);
    }
    // indicador de carga (telegrafa)
    if (this.ai === 'charge' && this.atkTimer > 0) {
      ctx.fillStyle = 'rgba(255,80,80,.7)';
      ctx.fillRect(this.x - this.r, this.y - this.r - 12, this.r * 2, 2);
      ctx.fillRect(this.x - this.r, this.y - this.r - 12, this.r * 2 * (this.atkTimer / 0.6), 2);
    }
    // telegrafe de intencao (deckbuilder)
    this.drawIntent(ctx);
  }

  drawIntent(ctx) {
    const y = this.y - this.r - 15;
    const c = this.intent === 'melee' ? '#ff5a4a'
      : this.intent === 'ranged' ? '#ffcc33'
      : this.intent === 'charge' ? '#ff3a3a'
      : 'rgba(154,128,96,.6)';
    if (this.intent === 'melee') {
      // triangulo vermelho aponta para o cacador
      const dir = this.facing;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(this.x, y - 3);
      ctx.lineTo(this.x - dir * 3, y + 2);
      ctx.lineTo(this.x + dir * 3, y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (this.intent === 'ranged') {
      ctx.fillStyle = c;
      ctx.fillRect(this.x - 2, y - 2, 4, 4);
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(this.x - 1, y - 1, 2, 2);
    } else if (this.intent === 'charge') {
      ctx.fillStyle = c;
      ctx.fillRect(this.x - 4, y - 1, 8, 2);
      ctx.fillRect(this.x - 2, y - 3, 4, 2);
    }
    // 'move': ponto discreto cinza (sem desenho extra)
  }
}

// ---------- PROJÉTIL ----------
// owner: o jogador ('player') ou um Monster. Projéteis do jogador ferem
// monstros; projéteis de monstros ferem o jogador.
export class Projectile {
  constructor(x, y, vx, vy, dmg, color, owner, fromPlayer = false) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.dmg = dmg; this.color = color; this.owner = owner;
    this.fromPlayer = fromPlayer;
    this.r = fromPlayer ? 3 : 3;
    this.alive = true; this.life = 3;
    this.t = 0;
  }
  update(dt, player, world) {
    this.t += dt;
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.life <= 0 || this.x < ARENA.x || this.x > ARENA.x + ARENA.w || this.y < ARENA.y || this.y > ARENA.y + ARENA.h) {
      this.alive = false; return;
    }
    if (this.fromPlayer) {
      // projétil do caçador: fere monstros
      for (const m of world.monsters) {
        if (!m.alive) continue;
        if (dist(this.x, this.y, m.x, m.y) < this.r + m.r) {
          m.takeDamage(this.dmg, this.x < m.x ? 1 : -1, world, this.owner);
          // combo do caçador
          if (this.owner && this.owner.combo !== undefined) {
            this.owner.combo++;
            this.owner.comboTimer = 2.0;
          }
          this.alive = false;
          world.spawnHit(this.x, this.y, this.color);
          return;
        }
      }
    } else {
      // projétil de monstro: fere o caçador
      if (player.alive && dist(this.x, this.y, player.x, player.y) < this.r + player.r) {
        player.takeDamage(this.dmg, this.x, world);
        this.alive = false;
      }
    }
  }
  render(ctx) {
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - 2, this.y - 2, 4, 4);
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.fillRect(this.x - 1, this.y - 1, 2, 2);
  }
}

// ---------- ITEM (material/ouro/poção) ----------
export class Pickup {
  constructor(x, y, kind, value) {
    this.x = x; this.y = y; this.kind = kind; this.value = value;
    this.r = 5; this.alive = true; this.t = Math.random() * 3;
    this.vx = rand(-40, 40); this.vy = rand(-60, -20);
  }
  update(dt, player, world) {
    this.t += dt;
    // ejeta inicial
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.vx *= 0.9; this.vy = this.vy * 0.9 + 60 * dt;
    // ímã
    if (player.alive) {
      const d = dist(this.x, this.y, player.x, player.y);
      if (d < 70) {
        const a = angleTo(this.x, this.y, player.x, player.y);
        const pull = (1 - d / 70) * 130;
        this.x += Math.cos(a) * pull * dt;
        this.y += Math.sin(a) * pull * dt;
      }
      if (d < player.r + this.r) {
        this.alive = false;
        world.collect(this, player);
      }
    }
  }
  render(ctx, t) {
    drawItem(ctx, this.x, this.y, this.kind, this.t);
  }
}

// ---------- PARTÍCULA ----------
export class Particle {
  constructor(x, y, vx, vy, color, life, size = 1) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.color = color; this.life = life; this.maxLife = life; this.size = size; this.alive = true;
  }
  update(dt) {
    this.life -= dt;
    if (this.life <= 0) { this.alive = false; return; }
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.vx *= 0.92; this.vy = this.vy * 0.92 + 30 * dt;
  }
  render(ctx) {
    const a = this.life / this.maxLife;
    ctx.globalAlpha = a;
    drawParticle(ctx, this.x, this.y, this.color, this.size);
    ctx.globalAlpha = 1;
  }
}

// ---------- TEXTO FLUTUANTE ----------
export class FloatText {
  constructor(x, y, text, color) {
    this.x = x; this.y = y; this.text = text; this.color = color;
    this.life = 0.9; this.maxLife = 0.9; this.vy = -22; this.alive = true;
  }
  update(dt) {
    this.life -= dt;
    if (this.life <= 0) { this.alive = false; return; }
    this.y += this.vy * dt;
    this.vy *= 0.94;
  }
  render(ctx) {
    const a = this.life / this.maxLife;
    ctx.globalAlpha = a;
    drawFloat(ctx, this.x, this.y, this.text, this.color);
    ctx.globalAlpha = 1;
  }
}
