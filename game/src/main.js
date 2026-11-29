// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. Screens: title, how-to, play, paused, match end.
//
// ?shot=start|faceoff|hit|ko (with any seed) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady for a screenshot.

import { RECORD_KEY, STEP } from './config.js';
import { createWorld, stepWorld, resetRound, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_ROUND, EVENT_SPECIAL } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_HOWTO, SCREEN_MATCH, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, BUTTONS } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, sfx, toggleMute, isMuted } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);

function readRecord() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? '{}');
    return { ember: Number(parsed.ember) || 0, frost: Number(parsed.frost) || 0 };
  } catch {
    return { ember: 0, frost: 0 };
  }
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name);
  const record = scene.record ?? readRecord();
  let painted = 0;
  function paint() {
    renderer.draw(scene.world, scene.screen, 0.4, { x: -1, y: -1 }, record);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();
  let t = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.fighters[0].roundsWon = 0;
    world.fighters[1].roundsWon = 0;
    world.round = 1;
    resetRound(world);
    screen = SCREEN_PLAY;
    announce('Round 1. Ember versus Frost. Fight!');
    sfx.round();
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) sfx.heavy();
    if (events & EVENT_BLOCKED) sfx.block();
    if (events & EVENT_SPECIAL) sfx.special();
    if (events & EVENT_KO) sfx.ko();
    if (events & EVENT_ROUND) {
      if (world.phase === 'fight') announce(`Round ${world.round} — fight!`);
      else if (world.winner !== null) announce(`${world.fighters[world.winner].name} takes round ${world.round}.`);
      else announce('Draw round.');
    }
    if (events & EVENT_MATCH) {
      const winner = world.fighters[world.matchWinner];
      if (world.matchWinner === 0) record.ember += 1;
      else record.frost += 1;
      saveRecord(record);
      screen = SCREEN_MATCH;
      announce(`${winner.name} wins the match, ${world.fighters[0].roundsWon} rounds to ${world.fighters[1].roundsWon}.`);
    }
  }

  function buttonAt(buttons, click) {
    if (!click) return null;
    for (const b of buttons) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) return b.id;
    }
    return null;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    t += elapsed;

    if (screen === SCREEN_TITLE) {
      if (input.confirmPressed) { ensureAudio(); sfx.select(); startMatch(); }
      else {
        const hit = buttonAt(BUTTONS.title, input.click);
        if (hit === 'start') { ensureAudio(); sfx.select(); startMatch(); }
        else if (hit === 'howto') { ensureAudio(); sfx.select(); screen = SCREEN_HOWTO; }
      }
    } else if (screen === SCREEN_HOWTO) {
      if (input.confirmPressed || buttonAt(BUTTONS.howto, input.click) === 'back') screen = SCREEN_TITLE;
    } else if (screen === SCREEN_PLAY) {
      if (input.pausePressed) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const dt = world.slowmo > 0 ? STEP * 0.35 : STEP;
          handleEvents(stepWorld(world, [input.p1, input.p2], dt));
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.pausePressed || buttonAt(BUTTONS.paused, input.click) === 'resume') {
        screen = SCREEN_PLAY;
        last = performance.now();
        accumulator = 0;
        announce('Resumed.');
      } else if (buttonAt(BUTTONS.paused, input.click) === 'quit') {
        screen = SCREEN_TITLE;
      }
    } else if (screen === SCREEN_MATCH) {
      if (input.confirmPressed) { sfx.select(); startMatch(); }
      else {
        const hit = buttonAt(BUTTONS.match, input.click);
        if (hit === 'rematch') { sfx.select(); startMatch(); }
        else if (hit === 'menu') { screen = SCREEN_TITLE; }
      }
    }

    if (input.anyKeyPressed) ensureAudio();
    renderer.draw(world, screen, t, input.mouse, record);
    input.endFrame();
  }

  // M mutes: watch for it in the key stream without disturbing the rest.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) {
      ensureAudio();
      announce(toggleMute() ? 'Sound muted.' : 'Sound on.');
    }
  });

  announce('Ember Clash. Two-player fighting game. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
