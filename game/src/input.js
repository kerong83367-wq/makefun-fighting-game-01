// Keyboard and mouse input. Player 1: A/D move, W jump, S block, F light, G heavy,
// H special. Player 2: arrow keys move/jump/block, "," light, "." heavy, "/" special.
// The mouse works the menus: click Start, How to Play, Rematch and Pause.

export const ACTION = {
  LEFT: 'left',
  RIGHT: 'right',
  JUMP: 'jump',
  BLOCK: 'block',
  LIGHT: 'light',
  HEAVY: 'heavy',
  SPECIAL: 'special',
};

const P1_KEYS = {
  KeyA: ACTION.LEFT,
  KeyD: ACTION.RIGHT,
  KeyW: ACTION.JUMP,
  KeyS: ACTION.BLOCK,
  KeyF: ACTION.LIGHT,
  KeyG: ACTION.HEAVY,
  KeyH: ACTION.SPECIAL,
};

const P2_KEYS = {
  ArrowLeft: ACTION.LEFT,
  ArrowRight: ACTION.RIGHT,
  ArrowUp: ACTION.JUMP,
  ArrowDown: ACTION.BLOCK,
  Comma: ACTION.LIGHT,
  Period: ACTION.HEAVY,
  Slash: ACTION.SPECIAL,
};

/** Held state plus edge-triggered presses, per player. */
function blankPlayer() {
  return {
    held: { left: false, right: false, jump: false, block: false },
    pressed: { jump: false, light: false, heavy: false, special: false },
  };
}

export function createInput(canvas) {
  const state = {
    p1: blankPlayer(),
    p2: blankPlayer(),
    // Confirm / pause / any-key edges the menus read.
    confirmPressed: false,
    pausePressed: false,
    anyKeyPressed: false,
    // Last mouse click in logical 1280x720 coordinates (null until clicked).
    click: null,
    mouse: { x: 0, y: 0 },
  };

  function keyAction(code) {
    if (code in P1_KEYS) return { player: 1, action: P1_KEYS[code] };
    if (code in P2_KEYS) return { player: 2, action: P2_KEYS[code] };
    return null;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const hit = keyAction(event.code);
    if (hit) {
      event.preventDefault();
      const p = hit.player === 1 ? state.p1 : state.p2;
      if (hit.action === ACTION.LEFT || hit.action === ACTION.RIGHT || hit.action === ACTION.JUMP || hit.action === ACTION.BLOCK) {
        p.held[hit.action] = true;
      }
      if (hit.action === ACTION.JUMP || hit.action === ACTION.LIGHT || hit.action === ACTION.HEAVY || hit.action === ACTION.SPECIAL) {
        p.pressed[hit.action] = true;
      }
      state.anyKeyPressed = true;
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      state.confirmPressed = true;
      state.anyKeyPressed = true;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      state.pausePressed = true;
      state.anyKeyPressed = true;
    } else if (event.code === 'KeyM') {
      state.anyKeyPressed = true;
    }
  }

  function onKeyUp(event) {
    const hit = keyAction(event.code);
    if (!hit) return;
    const p = hit.player === 1 ? state.p1 : state.p2;
    if (hit.action in p.held) p.held[hit.action] = false;
  }

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function onMouseMove(event) {
    state.mouse = toLogical(event);
  }

  function onClick(event) {
    state.click = toLogical(event);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  // Edges are consumed by the loop once a frame; held keys persist.
  state.endFrame = () => {
    state.p1.pressed = { jump: false, light: false, heavy: false, special: false };
    state.p2.pressed = { jump: false, light: false, heavy: false, special: false };
    state.confirmPressed = false;
    state.pausePressed = false;
    state.anyKeyPressed = false;
    state.click = null;
  };

  return state;
}
