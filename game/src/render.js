// Canvas rendering. One fixed 1280x720 stage, scaled to the window with letterbox.
// Fighters are original vector characters drawn from their pose state — no images,
// no fonts fetched, everything is code. Screens: title, how-to, fight, paused,
// round banner, match end.

import { FIELD, FIGHTER, MOVES, PALETTE, FONT, ROUNDS_TO_WIN } from './config.js';
import { STATE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_MATCH = 'match';

// Clickable buttons, in logical coordinates; main.js reads them for mouse input.
export const BUTTONS = {
  title: [
    { id: 'start', x: 490, y: 470, w: 300, h: 64, label: 'START FIGHT' },
    { id: 'howto', x: 490, y: 550, w: 300, h: 56, label: 'HOW TO PLAY' },
  ],
  howto: [
    { id: 'back', x: 490, y: 620, w: 300, h: 56, label: 'BACK' },
  ],
  match: [
    { id: 'rematch', x: 490, y: 520, w: 300, h: 64, label: 'REMATCH' },
    { id: 'menu', x: 490, y: 600, w: 300, h: 56, label: 'MAIN MENU' },
  ],
  paused: [
    { id: 'resume', x: 490, y: 420, w: 300, h: 64, label: 'RESUME' },
    { id: 'quit', x: 490, y: 500, w: 300, h: 56, label: 'QUIT TO MENU' },
  ],
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
  }
  window.addEventListener('resize', fit);
  fit();

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawArena(t) {
    // Sunset sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1280, FIELD.groundY);
    // Sun.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(640, 430, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 179, 71, 0.25)';
    ctx.beginPath();
    ctx.arc(640, 430, 118, 0, Math.PI * 2);
    ctx.fill();
    // Distant rooftops and torii silhouette.
    ctx.fillStyle = '#241533';
    for (let i = 0; i < 9; i += 1) {
      const bx = i * 150 - 40;
      const bh = 90 + ((i * 37) % 70);
      ctx.fillRect(bx, FIELD.groundY - bh, 130, bh);
      ctx.fillRect(bx - 8, FIELD.groundY - bh - 14, 146, 14);
    }
    // A small torii silhouette off to the left, clear of the sun.
    ctx.fillStyle = '#2e1a3d';
    ctx.fillRect(148, 420, 88, 10);
    ctx.fillRect(156, 430, 72, 8);
    ctx.fillRect(162, 438, 12, 80);
    ctx.fillRect(210, 438, 12, 80);
    // Drifting embers.
    ctx.fillStyle = 'rgba(255, 179, 71, 0.5)';
    for (let i = 0; i < 24; i += 1) {
      const ex = ((i * 173 + t * 22) % 1320) - 20;
      const ey = 120 + ((i * 97) % 420) - ((t * 14 + i * 11) % 60);
      ctx.beginPath();
      ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floor.
    ctx.fillStyle = PALETTE.arenaFloor;
    ctx.fillRect(0, FIELD.groundY, 1280, 120);
    ctx.fillStyle = PALETTE.arenaEdge;
    ctx.fillRect(0, FIELD.groundY, 1280, 6);
    ctx.strokeStyle = 'rgba(185, 168, 201, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 160, FIELD.groundY + 6);
      ctx.lineTo(i * 160, 720);
      ctx.stroke();
    }
    // Side pillars.
    ctx.fillStyle = PALETTE.pillar;
    ctx.fillRect(28, 180, 34, FIELD.groundY - 180);
    ctx.fillRect(1218, 180, 34, FIELD.groundY - 180);
    ctx.fillStyle = '#3d2b52';
    ctx.fillRect(20, 168, 50, 16);
    ctx.fillRect(1210, 168, 50, 16);
  }

  function drawBar(x, y, w, h, frac, colour, flip) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    rr(x - 3, y - 3, w + 6, h + 6, 6);
    ctx.fill();
    ctx.fillStyle = '#3a2b4d';
    ctx.fillRect(x, y, w, h);
    const fw = Math.max(0, w * frac);
    ctx.fillStyle = colour;
    if (flip) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
    ctx.strokeStyle = 'rgba(245, 239, 230, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawHUD(world) {
    const [a, b] = world.fighters;
    ctx.fillStyle = PALETTE.panel;
    rr(24, 18, 1232, 92, 12);
    ctx.fill();
    // Names and health.
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.p1;
    ctx.fillText('EMBER  ·  P1', 40, 48);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.p2;
    ctx.fillText('P2  ·  FROST', 1240, 48);
    const hfA = a.health / FIGHTER.maxHealth;
    const hfB = b.health / FIGHTER.maxHealth;
    const colA = hfA > 0.5 ? PALETTE.healthFull : hfA > 0.25 ? PALETTE.healthMid : PALETTE.healthLow;
    const colB = hfB > 0.5 ? PALETTE.healthFull : hfB > 0.25 ? PALETTE.healthMid : PALETTE.healthLow;
    drawBar(40, 58, 480, 20, hfA, colA, false);
    drawBar(760, 58, 480, 20, hfB, colB, true);
    // Energy bars (special ready glows).
    drawBar(40, 84, 480, 8, a.energy / FIGHTER.maxEnergy, a.energy >= 100 ? PALETTE.energy : '#8a6d1f', false);
    drawBar(760, 84, 480, 8, b.energy / FIGHTER.maxEnergy, b.energy >= 100 ? PALETTE.energy : '#8a6d1f', true);
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = a.energy >= 100 ? PALETTE.energy : PALETTE.muted;
    ctx.fillText(a.energy >= 100 ? 'SPECIAL READY — H' : 'ENERGY', 40, 106);
    ctx.textAlign = 'right';
    ctx.fillStyle = b.energy >= 100 ? PALETTE.energy : PALETTE.muted;
    ctx.fillText(b.energy >= 100 ? 'SPECIAL READY — /' : 'ENERGY', 1240, 106);
    // Timer.
    ctx.fillStyle = '#f5efe6';
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(world.timeLeft)), 640, 78);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`ROUND ${world.round}`, 640, 100);
    // Round pips.
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      ctx.fillStyle = i < a.roundsWon ? PALETTE.p1 : 'rgba(245,239,230,0.25)';
      ctx.beginPath();
      ctx.arc(540 - i * 22, 44, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < b.roundsWon ? PALETTE.p2 : 'rgba(245,239,230,0.25)';
      ctx.beginPath();
      ctx.arc(740 + i * 22, 44, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // A fighter drawn from its pose. x is the centre, y the feet. Facing flips the pose.
  function drawFighter(f, t) {
    const isP1 = f.id === 0;
    const main = isP1 ? PALETTE.p1 : PALETTE.p2;
    const dark = isP1 ? PALETTE.p1Dark : PALETTE.p2Dark;
    const glow = isP1 ? PALETTE.p1Glow : PALETTE.p2Glow;
    const bob = f.state === STATE.IDLE ? Math.sin(t * 3 + f.id * 2) * 2 : 0;
    const flash = f.invuln > 0 && Math.floor(t * 12) % 2 === 0;

    ctx.save();
    ctx.translate(f.x, f.y + bob);
    ctx.scale(f.facing, 1);
    if (flash) ctx.globalAlpha = 0.45;

    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const down = f.state === STATE.DOWN;
    const blocking = f.state === STATE.BLOCK;
    const attacking = f.state === STATE.ATTACK && f.move;
    const hit = f.state === STATE.HIT;
    const airborne = !f.onGround;

    if (down) {
      // Lying flat, knocked out.
      ctx.rotate(-Math.PI / 2 + 0.12);
      ctx.translate(0, 26);
    } else if (blocking) {
      ctx.translate(-6, 0);
    } else if (hit) {
      ctx.translate(-10, 0);
      ctx.rotate(-0.12);
    } else if (airborne) {
      ctx.rotate(0.08);
    }

    const legSwing = f.state === STATE.WALK ? Math.sin(t * 10) * 14 : 0;
    const crouch = blocking ? 12 : 0;

    // Legs.
    ctx.strokeStyle = '#1c1426';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -58 + crouch);
    ctx.lineTo(-14 + legSwing, -2);
    ctx.moveTo(6, -58 + crouch);
    ctx.lineTo(16 - legSwing, -2);
    ctx.stroke();
    ctx.fillStyle = '#241a30';
    ctx.beginPath();
    ctx.ellipse(-14 + legSwing, -2, 12, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(16 - legSwing, -2, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso (gi top) with belt.
    ctx.fillStyle = main;
    rr(-26, -108 + crouch, 52, 54, 10);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-26, -62 + crouch, 52, 8);
    ctx.fillStyle = glow;
    ctx.fillRect(-4, -62 + crouch, 8, 8);

    // Head with headband.
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(2, -126 + crouch, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = main;
    ctx.fillRect(-15, -140 + crouch, 36, 7);
    ctx.fillRect(14, -138 + crouch, 14, 5);
    // Eye.
    ctx.fillStyle = '#1c1426';
    ctx.beginPath();
    ctx.arc(10, -126 + crouch, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Arms — pose depends on state.
    ctx.strokeStyle = main;
    ctx.lineWidth = 11;
    if (attacking && f.move.name === 'light') {
      // Straight punch forward.
      const ext = Math.min(1, Math.max(0, (f.move.t - MOVES.light.startup) / 0.06)) * 46;
      ctx.beginPath();
      ctx.moveTo(18, -96 + crouch);
      ctx.lineTo(18 + ext, -96 + crouch);
      ctx.moveTo(-14, -92 + crouch);
      ctx.lineTo(-20, -70 + crouch);
      ctx.stroke();
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath();
      ctx.arc(24 + ext, -96 + crouch, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (attacking && f.move.name === 'heavy') {
      // High roundhouse kick: leg extended, body leaning back.
      ctx.strokeStyle = '#1c1426';
      ctx.beginPath();
      ctx.moveTo(4, -58 + crouch);
      ctx.lineTo(66, -96 + crouch);
      ctx.stroke();
      ctx.fillStyle = '#241a30';
      ctx.beginPath();
      ctx.ellipse(70, -97 + crouch, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = main;
      ctx.beginPath();
      ctx.moveTo(16, -98 + crouch);
      ctx.lineTo(34, -116 + crouch);
      ctx.moveTo(-12, -92 + crouch);
      ctx.lineTo(-24, -72 + crouch);
      ctx.stroke();
    } else if (attacking && f.move.name === 'special') {
      // Both palms forward, channelling the projectile.
      ctx.beginPath();
      ctx.moveTo(16, -100 + crouch);
      ctx.lineTo(44, -100 + crouch);
      ctx.moveTo(14, -84 + crouch);
      ctx.lineTo(42, -84 + crouch);
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(52, -92 + crouch, 9 + Math.sin(t * 20) * 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (blocking) {
      // Crossed forearms guard.
      ctx.beginPath();
      ctx.moveTo(14, -104 + crouch);
      ctx.lineTo(34, -84 + crouch);
      ctx.moveTo(12, -82 + crouch);
      ctx.lineTo(32, -102 + crouch);
      ctx.stroke();
    } else {
      // Guard stance, fists up, slight bounce.
      const guard = Math.sin(t * 3 + f.id * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(16, -98 + crouch);
      ctx.lineTo(32, -88 + crouch + guard);
      ctx.moveTo(-12, -94 + crouch);
      ctx.lineTo(-26, -78 + crouch - guard);
      ctx.stroke();
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath();
      ctx.arc(34, -87 + crouch + guard, 7, 0, Math.PI * 2);
      ctx.arc(-27, -77 + crouch - guard, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Attack range arc: a faint ring shows the move's reach while it is out.
    if (attacking && f.move.name !== 'special') {
      const move = MOVES[f.move.name];
      const active = f.move.t >= move.startup && f.move.t <= move.startup + move.active;
      ctx.strokeStyle = active ? glow : 'rgba(245, 239, 230, 0.25)';
      ctx.lineWidth = active ? 3 : 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(0, -70, move.range, -0.5, 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawProjectiles(world) {
    for (const p of world.projectiles) {
      const isP1 = world.fighters[p.owner].id === 0;
      const glow = isP1 ? PALETTE.p1Glow : PALETTE.p2Glow;
      const main = isP1 ? PALETTE.p1 : PALETTE.p2;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawButton(b, hover) {
    ctx.fillStyle = hover ? 'rgba(255, 179, 71, 0.95)' : 'rgba(245, 239, 230, 0.92)';
    rr(b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = '#241533';
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 8);
  }

  function drawTitle(world, mouse) {
    drawArena(0);
    // Both fighters posed on stage.
    const a = { ...world.fighters[0], state: STATE.IDLE };
    const b = { ...world.fighters[1], state: STATE.IDLE };
    a.x = 300; a.y = FIELD.groundY; a.facing = 1; a.onGround = true;
    b.x = 980; b.y = FIELD.groundY; b.facing = -1; b.onGround = true;
    drawFighter(a, 0.4);
    drawFighter(b, 0.4);
    ctx.fillStyle = 'rgba(16, 10, 26, 0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.sun;
    ctx.font = `900 96px ${FONT}`;
    ctx.fillText('EMBER CLASH', 640, 200);
    ctx.fillStyle = PALETTE.p1;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText('EMBER', 300, 250);
    ctx.fillStyle = PALETTE.p2;
    ctx.fillText('FROST', 980, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText('Two fighters. One rooftop. Best of three rounds.', 640, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText('P1 — A/D move · W jump · S block · F light · G heavy · H special', 640, 348);
    ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special', 640, 380);
    for (const bttn of BUTTONS.title) {
      drawButton(bttn, mouse.x >= bttn.x && mouse.x <= bttn.x + bttn.w && mouse.y >= bttn.y && mouse.y <= bttn.y + bttn.h);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText('Click a button or press Enter to fight.  P pauses.  M mutes.', 640, 660);
  }

  function drawHowTo(mouse) {
    drawArena(0);
    ctx.fillStyle = 'rgba(16, 10, 26, 0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 54px ${FONT}`;
    ctx.fillText('HOW TO PLAY', 640, 110);
    const lines = [
      ['Light attack', 'Fast jab, short reach (92 px), 5 damage.'],
      ['Heavy attack', 'Roundhouse kick, longer reach (128 px), 11 damage, slow recovery.'],
      ['Special', 'A fire / frost bolt across the whole arena, 16 damage. Needs a full energy bar.'],
      ['Block', 'Hold to guard: blocked hits deal only 1 chip damage. You cannot move while blocking.'],
      ['Energy', 'Builds when you deal or take damage. A full bar means your special is ready.'],
      ['Winning', 'Knock the other fighter out, or have more health when the 60-second timer ends.'],
      ['Match', 'First to win 2 rounds takes the match.'],
    ];
    ctx.font = `400 21px ${FONT}`;
    let y = 180;
    for (const [head, body] of lines) {
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.sun;
      ctx.font = `800 21px ${FONT}`;
      ctx.fillText(head, 280, y);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 21px ${FONT}`;
      ctx.fillText(body, 470, y);
      y += 46;
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText('P1: A/D move · W jump · S block · F light · G heavy · H special', 640, 540);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special', 640, 572);
    for (const bttn of BUTTONS.howto) {
      drawButton(bttn, mouse.x >= bttn.x && mouse.x <= bttn.x + bttn.w && mouse.y >= bttn.y && mouse.y <= bttn.y + bttn.h);
    }
  }

  function drawBanner(text, sub, colour) {
    ctx.fillStyle = 'rgba(16, 10, 26, 0.6)';
    ctx.fillRect(0, 250, 1280, 150);
    ctx.textAlign = 'center';
    ctx.fillStyle = colour;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText(text, 640, 330);
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 26px ${FONT}`;
      ctx.fillText(sub, 640, 372);
    }
  }

  function drawMatchEnd(world, mouse, record) {
    drawArena(0);
    const winner = world.fighters[world.matchWinner ?? 0];
    const loser = world.fighters[1 - (world.matchWinner ?? 0)];
    const a = { ...winner, state: STATE.WIN, x: 300, y: FIELD.groundY, facing: 1, onGround: true };
    const b = { ...loser, state: STATE.DOWN, x: 980, y: FIELD.groundY, facing: -1, onGround: true };
    drawFighter(a, 0.4);
    drawFighter(b, 0.4);
    ctx.fillStyle = 'rgba(16, 10, 26, 0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    const colour = winner.id === 0 ? PALETTE.p1 : PALETTE.p2;
    ctx.fillStyle = colour;
    ctx.font = `900 88px ${FONT}`;
    ctx.fillText(`${winner.name.toUpperCase()} WINS`, 640, 220);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 26px ${FONT}`;
    ctx.fillText(`Rounds ${world.fighters[0].roundsWon} – ${world.fighters[1].roundsWon}  ·  Ember ${record.ember} wins · Frost ${record.frost} wins`, 640, 268);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText('Press Enter or click Rematch to fight again.', 640, 300);
    for (const bttn of BUTTONS.match) {
      drawButton(bttn, mouse.x >= bttn.x && mouse.x <= bttn.x + bttn.w && mouse.y >= bttn.y && mouse.y <= bttn.y + bttn.h);
    }
  }

  function drawPaused(mouse) {
    ctx.fillStyle = 'rgba(16, 10, 26, 0.7)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', 640, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText('P or Esc resumes.', 640, 340);
    for (const bttn of BUTTONS.paused) {
      drawButton(bttn, mouse.x >= bttn.x && mouse.x <= bttn.x + bttn.w && mouse.y >= bttn.y && mouse.y <= bttn.y + bttn.h);
    }
  }

  function draw(world, screen, t, mouse, record) {
    ctx.clearRect(0, 0, 1280, 720);
    if (screen === SCREEN_TITLE) { drawTitle(world, mouse); return; }
    if (screen === SCREEN_HOWTO) { drawHowTo(mouse); return; }
    if (screen === SCREEN_MATCH) { drawMatchEnd(world, mouse, record); return; }

    ctx.save();
    if (world.shake > 0) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    drawArena(t);
    for (const f of world.fighters) drawFighter(f, t);
    drawProjectiles(world);
    drawParticles(world);
    ctx.restore();
    drawHUD(world);

    if (screen === SCREEN_PLAY) {
      if (world.phase === 'intro') {
        drawBanner(`ROUND ${world.round}`, world.round === 1 ? 'First to 2 rounds takes the match' : '', PALETTE.sun);
      } else if (world.phase === 'roundEnd' && world.phaseTime < 2.4) {
        if (world.winner === null) drawBanner('DRAW', 'Nobody takes the round', PALETTE.text);
        else drawBanner('K.O.!', `${world.fighters[world.winner].name} takes round ${world.round}`, world.winner === 0 ? PALETTE.p1 : PALETTE.p2);
      }
    }
    if (screen === SCREEN_PAUSED) {
      drawArena(t);
      for (const f of world.fighters) drawFighter(f, t);
      drawHUD(world);
      drawPaused(mouse);
    }
  }

  return { draw, fit };
}
