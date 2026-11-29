# Ember Clash — Dossier

A two-player fighting game on one screen, played in a desktop browser with
keyboard and mouse. No build step, no network requests: plain static files
under `game/` (HTML + ES modules + canvas), synthesised WebAudio sound effects.

## The game

Ember (flame brawler, player 1, red) and Frost (ice fighter, player 2, blue)
meet on a sunset rooftop arena. A match is best of three rounds; a round lasts
60 seconds. Knock the other fighter out, or have more health when the timer
ends, to take a round. First to 2 rounds wins the match. Round wins, health,
energy and the timer are all on the HUD; the match record (Ember vs Frost wins)
persists in the browser between visits.

## Controls

| Action | Player 1 (Ember) | Player 2 (Frost) |
| --- | --- | --- |
| Move left / right | A / D | ← / → |
| Jump | W | ↑ |
| Block | hold S | hold ↓ |
| Light attack | F | , |
| Heavy attack | G | . |
| Special | H | / |

Mouse: click START FIGHT / HOW TO PLAY / REMATCH / MAIN MENU / RESUME, or
press Enter. P or Esc pauses; M mutes the sound.

## Moves and ranges

Every move has a different reach, speed and recovery — that is the mind game.
A faint dashed arc shows a move's reach while it is out.

| Move | Damage | Reach | Startup | Recovery | Notes |
| --- | --- | --- | --- | --- | --- |
| Light (jab) | 5 | 92 px | 0.08 s | 0.16 s | Fast, safe, short. Builds 6 energy. |
| Heavy (roundhouse) | 11 | 128 px | 0.20 s | 0.38 s | Longer reach, big knockback, leaves you open. Builds 12 energy. |
| Special (bolt) | 16 | whole arena | 0.22 s | 0.45 s | A fire / frost projectile. Costs a full (100) energy bar. |

Blocking: hold block to guard. A blocked hit deals only 1 chip damage and a
short stun; you cannot move while blocking. Energy builds when you deal damage
(0.9 per point) and when you take it (0.5 per point). A hit lands only during
the move's active window, only if the opponent is in front of you and inside
the move's range, and only once per swing. Getting hit causes hitstun and
knockback; a heavy hit launches the opponent slightly. Fighters always face
each other, cannot leave the arena, and cannot pass through each other.

## Screens

Title (both fighters posed, buttons clickable) → round intro banner → fight
(HUD: health bars, energy bars, timer, round pips) → K.O. banner → next round
→ match end ("EMBER WINS" / "FROST WINS" with the round score and a Rematch
button). Pause screen any time with P / Esc.

## Originality

Ember Clash is an original game: original characters (Ember, Frost), original
arena art drawn in code, original move set and tuning, synthesised sound. No
assets, names, art or music are copied from any existing game. No third-party
library is vendored — the game is written from scratch in plain JavaScript.

## How to run

```sh
node serve.ts
# open http://localhost:8080
```

## Screenshots

Taken with Playwright (headless Chromium) from the game's own staged scenes
(`?shot=start|faceoff|hit|ko`): `1-start.jpg` title, `2-faceoff.jpg` both
fighters mid-fight, `3-hit.jpg` a heavy kick landing with sparks and a health
bar dropped, `4-ko.jpg` the match-end winner screen.
