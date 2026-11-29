// Ember Clash — every tuning number and colour in one place. The arena is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600, leftWall: 60, rightWall: 1220 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; on timeout the fighter with more health takes the round. */
export const ROUND_SECONDS = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 64,
  height: 132,
  walkSpeed: 320,
  jumpSpeed: 880,
  gravity: 2600,
  maxHealth: 100,
  maxEnergy: 100,
  /** Energy gained per point of damage dealt, and per point taken. */
  energyOnDeal: 0.9,
  energyOnTake: 0.5,
  /** Seconds of invulnerability after being knocked down and getting up. */
  wakeupInvuln: 0.8,
};

// Each move: damage, reach in pixels from the fighter's centre, and its timing in
// seconds (startup before the hit lands, active window, recovery after). A longer
// reach costs a slower startup and a longer recovery — that is the whole mind game.
export const MOVES = {
  light: { damage: 5, range: 92, startup: 0.08, active: 0.08, recovery: 0.16, hitstun: 0.28, knockback: 90, energy: 6 },
  heavy: { damage: 11, range: 128, startup: 0.2, active: 0.1, recovery: 0.38, hitstun: 0.48, knockback: 210, energy: 12 },
  // Special: a projectile. Costs a full energy bar, travels the whole arena.
  special: { damage: 16, range: 1280, startup: 0.22, active: 0.05, recovery: 0.45, hitstun: 0.55, knockback: 260, energy: -100 },
};

export const PROJECTILE = { width: 34, height: 34, speed: 620, damage: 16 };

/** Damage that still leaks through a block, and the stun a blocked hit causes. */
export const BLOCK = { chip: 1, stun: 0.18, knockback: 40 };

export const PALETTE = {
  skyTop: '#1a1033',
  skyMid: '#3b1d4e',
  skyLow: '#a03d2d',
  sun: '#ffb347',
  arenaFloor: '#241a2e',
  arenaEdge: '#4a2c5a',
  pillar: '#2e2140',
  text: '#f5efe6',
  muted: '#b9a8c9',
  panel: 'rgba(16, 10, 26, 0.72)',
  p1: '#ff5a3c', // Ember — flame orange-red
  p1Dark: '#c22e12',
  p1Glow: '#ffb347',
  p2: '#3cc8ff', // Frost — ice blue
  p2Dark: '#1478c2',
  p2Glow: '#9be8ff',
  healthFull: '#7ee787',
  healthMid: '#f2c94c',
  healthLow: '#e5534b',
  energy: '#ffd23c',
  spark: '#fff3b0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
