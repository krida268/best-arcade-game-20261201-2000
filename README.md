[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/krida268/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/krida268/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Prism Arena

A neon arena shooter for the browser. You fly a small prism ship inside a glowing circular arena and survive waves of readable enemies: Chasers that hunt, Orbiters that circle then lunge, Splitters that burst into minis, Dashers that flash a warning line before they streak, and the Bloom, a boss that fills the arena with ring bursts and spirals every fifth wave.

Scoring pays for risk. Kills at close range, grazes where danger slips past your hull, and dashes through bullets all raise your multiplier up to x9. Take a hit and the multiplier resets, so the bravest line is also the richest one. Every death names its cause on screen, and restart is instant.

## Play offline

Serve the `game/` folder with any static file server and open it in a desktop browser:

```bash
cd game
python3 -m http.server 8080
```

Then visit `http://localhost:8080`. The game is plain static files with no build step and makes no network requests; all sound is synthesised in code.

## Controls

- Move: WASD or arrow keys
- Aim: mouse
- Shoot: hold left click or Space
- Dash: Shift or right click (briefly invulnerable)
- Pause: P or Esc
- Mute: M
- Start / restart: Enter, R, or the on-screen button

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — arena, tuning, wave recipes, seeded random
- `game/src/input.js` — keyboard and mouse state
- `game/src/audio.js` — WebAudio synth effects and music
- `game/src/particles.js` — explosions, rings, floating score text
- `game/src/enemies.js` — the five enemy kinds and the Bloom boss
- `game/src/player.js` — ship movement, dash, shooting
- `game/src/world.js` — waves, scoring, lives, powerups, game over
- `game/src/render.js` — arena, sprites, HUD, title and game-over screens
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — game loop and state machine
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`

Made for the make.fun bounty "Make the best arcade game". Built with [make.fun](https://make.fun/r/enzt809f) — referral code `enzt809f`.
