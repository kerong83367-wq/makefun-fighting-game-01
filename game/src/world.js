// The fight itself: two fighters, fixed-step physics, and the move table from
// config.js. Nothing here draws or reads input — main.js feeds it held keys and
// presses each step and reads back events (hits, KOs, round ends) to play sounds.
//
// A fighter is always in one state: idle, walk, jump, block, attack (with a move
// name and a phase timer), hitstun, down (knocked out) or win. Attacks only land
// during their active window, and only if the opponent is inside the move's range
// and in front. Facing is automatic: fighters always turn toward each other.

import { BLOCK, FIELD, FIGHTER, MOVES, PROJECTILE, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_SPECIAL = 32;

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  DOWN: 'down',
  WIN: 'win',
};

function makeFighter(id, name, x, facing) {
  return {
    id,
    name,
    x,
    y: FIELD.groundY, // feet position
    vx: 0,
    vy: 0,
    facing, // 1 = faces right, -1 = faces left
    state: STATE.IDLE,
    stateTime: 0,
    move: null, // { name, phase, t, didHit }
    health: FIGHTER.maxHealth,
    energy: 0,
    roundsWon: 0,
    onGround: true,
    invuln: 0,
    blockHeld: false,
  };
}

export function createWorld() {
  const world = {
    fighters: [makeFighter(0, 'Ember', 380, 1), makeFighter(1, 'Frost', 900, -1)],
    projectiles: [],
    particles: [],
    timeLeft: ROUND_SECONDS,
    round: 1,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseTime: 0,
    winner: null, // fighter index, or null on a draw
    matchWinner: null,
    shake: 0,
    slowmo: 0,
    hitStop: 0,
  };
  return world;
}

export function resetRound(world) {
  const [a, b] = world.fighters;
  const keepA = { roundsWon: a.roundsWon, energy: a.energy };
  const keepB = { roundsWon: b.roundsWon, energy: b.energy };
  world.fighters[0] = makeFighter(0, 'Ember', 380, 1);
  world.fighters[1] = makeFighter(1, 'Frost', 900, -1);
  world.fighters[0].roundsWon = keepA.roundsWon;
  world.fighters[1].roundsWon = keepB.roundsWon;
  // Energy carries halfway into the next round — a reward for banking it, not a reset.
  world.fighters[0].energy = Math.floor(keepA.energy / 2);
  world.fighters[1].energy = Math.floor(keepB.energy / 2);
  world.projectiles = [];
  world.particles = [];
  world.timeLeft = ROUND_SECONDS;
  world.phase = 'intro';
  world.phaseTime = 0;
  world.winner = null;
  world.slowmo = 0;
  world.hitStop = 0;
}

function startAttack(f, name) {
  const move = MOVES[name];
  f.state = STATE.ATTACK;
  f.stateTime = 0;
  f.move = { name, t: 0, didHit: false };
  f.vx = 0;
  if (name === 'special') f.energy = 0;
  return move;
}

function applyHit(world, attacker, defender, move, blocked) {
  const damage = blocked ? BLOCK.chip : move.damage;
  defender.health = Math.max(0, defender.health - damage);
  attacker.energy = Math.min(FIGHTER.maxEnergy, attacker.energy + move.energy);
  defender.energy = Math.min(FIGHTER.maxEnergy, defender.energy + damage * FIGHTER.energyOnTake);
  const dir = attacker.facing;
  if (blocked) {
    defender.state = STATE.HIT;
    defender.stateTime = 0;
    defender.move = null;
    defender.hitstun = BLOCK.stun;
    defender.vx = dir * BLOCK.knockback;
  } else {
    defender.state = STATE.HIT;
    defender.stateTime = 0;
    defender.move = null;
    defender.hitstun = move.hitstun;
    defender.vx = dir * move.knockback;
    defender.vy = move.name === 'heavy' ? -160 : 0;
    if (move.name === 'heavy') defender.onGround = false;
    world.shake = Math.max(world.shake, move.name === 'heavy' ? 10 : 5);
    world.hitStop = move.name === 'heavy' ? 0.07 : 0.04;
  }
  spawnSparks(world, defender.x, defender.y - 90, blocked ? 6 : 14, blocked ? '#9be8ff' : '#fff3b0');
  if (defender.health <= 0) return EVENT_KO;
  return blocked ? EVENT_BLOCKED : EVENT_HIT;
}

function spawnSparks(world, x, y, count, colour) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 320;
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.25 + Math.random() * 0.25,
      maxLife: 0.5,
      size: 3 + Math.random() * 5,
      colour,
    });
  }
}

function stepFighter(world, f, foe, input, dt) {
  f.stateTime += dt;
  if (f.invuln > 0) f.invuln -= dt;

  // Face the opponent, always (except while down or celebrating).
  if (f.state !== STATE.DOWN && f.state !== STATE.WIN) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  if (f.state === STATE.DOWN || f.state === STATE.WIN) {
    f.vx *= 0.8;
    return 0;
  }

  if (f.state === STATE.HIT) {
    if (f.stateTime >= (f.hitstun ?? 0.2)) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
      f.vx = 0;
    }
    return 0;
  }

  if (f.state === STATE.ATTACK) {
    const move = MOVES[f.move.name];
    f.move.t += dt;
    const t = f.move.t;
    let events = 0;
    // The active window is the only moment the move can land.
    if (!f.move.didHit && t >= move.startup && t <= move.startup + move.active) {
      const reach = move.range;
      const gap = Math.abs(foe.x - f.x);
      const inFront = (foe.x - f.x) * f.facing > 0;
      const inRange = f.move.name === 'special' ? true : gap <= reach && inFront;
      const foeAlive = foe.state !== STATE.DOWN;
      if (inRange && foeAlive && foe.invuln <= 0) {
        f.move.didHit = true;
        if (f.move.name === 'special') {
          world.projectiles.push({
            x: f.x + f.facing * 50,
            y: f.y - 96,
            vx: f.facing * PROJECTILE.speed,
            owner: f.id,
            damage: PROJECTILE.damage,
          });
          events |= EVENT_SPECIAL;
        } else {
          const blocked = foe.state === STATE.BLOCK && foe.onGround;
          events |= applyHit(world, f, foe, move, blocked);
        }
      } else if (f.move.name === 'special' && !f.move.didHit && t >= move.startup) {
        // Special fires its projectile even on a whiff — the energy is spent either way.
        f.move.didHit = true;
        world.projectiles.push({
          x: f.x + f.facing * 50,
          y: f.y - 96,
          vx: f.facing * PROJECTILE.speed,
          owner: f.id,
          damage: PROJECTILE.damage,
        });
        events |= EVENT_SPECIAL;
      }
    }
    const total = move.startup + move.active + move.recovery;
    if (t >= total) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
      f.move = null;
    }
    return events;
  }

  // Grounded, actionable states.
  const wantLeft = input.held.left;
  const wantRight = input.held.right;
  const dir = (wantRight ? 1 : 0) - (wantLeft ? 1 : 0);
  f.blockHeld = input.held.block && f.onGround;

  if (input.pressed.light) { startAttack(f, 'light'); return 0; }
  if (input.pressed.heavy) { startAttack(f, 'heavy'); return 0; }
  if (input.pressed.special && f.energy >= FIGHTER.maxEnergy) { startAttack(f, 'special'); return 0; }

  if (f.blockHeld) {
    f.state = STATE.BLOCK;
    f.vx = 0;
  } else if (input.pressed.jump && f.onGround) {
    f.vy = -FIGHTER.jumpSpeed;
    f.onGround = false;
    f.state = STATE.JUMP;
  } else if (dir !== 0) {
    f.state = STATE.WALK;
    f.vx = dir * FIGHTER.walkSpeed;
  } else {
    f.state = f.onGround ? STATE.IDLE : STATE.JUMP;
    f.vx = 0;
  }
  return 0;
}

function stepPhysics(f, dt) {
  f.vy += FIGHTER.gravity * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= FIELD.groundY) {
    f.y = FIELD.groundY;
    f.vy = 0;
    f.onGround = true;
    if (f.state === STATE.JUMP) { f.state = STATE.IDLE; f.stateTime = 0; }
  } else {
    f.onGround = false;
  }
  f.x = Math.max(FIELD.leftWall, Math.min(FIELD.rightWall, f.x));
}

function separateFighters(a, b) {
  const minGap = 58;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap && a.onGround && b.onGround) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x = Math.max(FIELD.leftWall, a.x - push * dir);
    b.x = Math.min(FIELD.rightWall, b.x + push * dir);
  }
}

function stepProjectiles(world, dt) {
  let events = 0;
  for (const p of world.projectiles) {
    p.x += p.vx * dt;
    const foe = world.fighters[1 - p.owner];
    const attacker = world.fighters[p.owner];
    const hit = Math.abs(p.x - foe.x) < 46 && p.y > foe.y - FIGHTER.height && p.y < foe.y + 10;
    if (hit && foe.state !== STATE.DOWN && foe.invuln <= 0) {
      p.dead = true;
      const blocked = foe.state === STATE.BLOCK && foe.onGround;
      const move = MOVES.special;
      events |= applyHit(world, attacker, foe, move, blocked);
    }
    if (p.x < FIELD.leftWall - 60 || p.x > FIELD.rightWall + 60) p.dead = true;
  }
  world.projectiles = world.projectiles.filter((p) => !p.dead);
  return events;
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

function endRound(world, winnerIndex) {
  const [a, b] = world.fighters;
  world.winner = winnerIndex;
  world.phase = 'roundEnd';
  world.phaseTime = 0;
  if (winnerIndex !== null) {
    world.fighters[winnerIndex].roundsWon += 1;
    world.fighters[winnerIndex].state = STATE.WIN;
    world.fighters[winnerIndex].stateTime = 0;
    world.fighters[1 - winnerIndex].state = STATE.DOWN;
    world.fighters[1 - winnerIndex].stateTime = 0;
    world.fighters[1 - winnerIndex].health = Math.max(0, world.fighters[1 - winnerIndex].health);
    if (world.fighters[winnerIndex].roundsWon >= ROUNDS_TO_WIN) {
      world.phase = 'matchEnd';
      world.matchWinner = winnerIndex;
      return EVENT_KO | EVENT_MATCH;
    }
  } else {
    a.state = STATE.IDLE;
    b.state = STATE.IDLE;
  }
  return EVENT_KO | EVENT_ROUND;
}

/** Advance the world one fixed step. `inputs` is [p1, p2] input states. Returns an event bitmask. */
export function stepWorld(world, inputs, dt) {
  let events = 0;
  world.phaseTime += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  if (world.hitStop > 0) { world.hitStop -= dt; return 0; }
  if (world.slowmo > 0) world.slowmo -= dt;

  stepParticles(world, dt);

  if (world.phase === 'intro') {
    if (world.phaseTime >= 1.6) {
      world.phase = 'fight';
      world.phaseTime = 0;
      events |= EVENT_ROUND;
    }
    return events;
  }
  if (world.phase === 'roundEnd') {
    if (world.phaseTime >= 2.4) {
      resetRound(world);
      world.round += 1;
    }
    return events;
  }
  if (world.phase === 'matchEnd') return events;

  // Fight phase.
  world.timeLeft -= dt;
  const [a, b] = world.fighters;
  events |= stepFighter(world, a, b, inputs[0], dt);
  events |= stepFighter(world, b, a, inputs[1], dt);
  stepPhysics(a, dt);
  stepPhysics(b, dt);
  separateFighters(a, b);
  events |= stepProjectiles(world, dt);

  // KO check.
  if (a.health <= 0 && b.health <= 0) {
    world.slowmo = 0.6;
    return events | endRound(world, null);
  }
  if (a.health <= 0) {
    world.slowmo = 0.6;
    return events | endRound(world, 1);
  }
  if (b.health <= 0) {
    world.slowmo = 0.6;
    return events | endRound(world, 0);
  }
  // Timeout: more health takes the round.
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    if (a.health === b.health) return events | endRound(world, null);
    return events | endRound(world, a.health > b.health ? 0 : 1);
  }
  return events;
}
