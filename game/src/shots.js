// The screenshot scenes behind ?shot=start|faceoff|hit|ko. Each one stages a real
// world state by hand — positions, health, energy, a mid-swing pose, live particles —
// and the renderer paints exactly that, so the frame is what a real game looks like
// and the same query always gives the same frame. Nothing here is composited or
// edited: these are renders of the game's own code.
import { FIELD, MOVES } from './config.js';
import { createWorld, STATE } from './world.js';
import { SCREEN_MATCH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Stage the named scene and return the screen to draw and the record to show.
 * Unknown names stage the title.
 */
export function stageShot(name) {
  const world = createWorld();
  if (name === 'faceoff') {
    world.phase = 'fight';
    world.phaseTime = 5;
    world.timeLeft = 54;
    world.fighters[0].x = 480;
    world.fighters[1].x = 800;
    return { world, screen: SCREEN_PLAY };
  }
  if (name === 'hit') {
    world.phase = 'fight';
    world.phaseTime = 12;
    world.timeLeft = 47;
    const a = world.fighters[0];
    const b = world.fighters[1];
    a.x = 520;
    b.x = 668;
    a.state = STATE.ATTACK;
    a.stateTime = 0;
    a.move = { name: 'heavy', t: MOVES.heavy.startup + 0.02, didHit: true };
    a.energy = 62;
    b.state = STATE.HIT;
    b.stateTime = 0;
    b.hitstun = MOVES.heavy.hitstun;
    b.health = 100 - MOVES.heavy.damage;
    b.energy = 18;
    b.vx = 120;
    // Fresh impact sparks, frozen mid-burst.
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * Math.PI * 2;
      world.particles.push({
        x: 676 + Math.cos(angle) * 26,
        y: 510 + Math.sin(angle) * 26,
        vx: Math.cos(angle) * 260,
        vy: Math.sin(angle) * 260,
        life: 0.4,
        maxLife: 0.5,
        size: 4 + (i % 4),
        colour: i % 3 === 0 ? '#fff3b0' : '#ffb347',
      });
    }
    world.shake = 6;
    return { world, screen: SCREEN_PLAY };
  }
  if (name === 'ko') {
    world.phase = 'matchEnd';
    world.phaseTime = 1;
    world.matchWinner = 0;
    world.fighters[0].roundsWon = 2;
    world.fighters[1].roundsWon = 1;
    world.fighters[0].health = 34;
    world.fighters[1].health = 0;
    world.fighters[1].state = STATE.DOWN;
    world.fighters[0].state = STATE.WIN;
    return { world, screen: SCREEN_MATCH, record: { ember: 12, frost: 7 } };
  }
  return { world, screen: SCREEN_TITLE };
}
