// Prism Arena entry point: wires input, audio, world and rendering into a
// fixed-step game loop with title, playing, paused and game-over states.
// A shot query freezes a staged fight for screenshots; normal play starts
// on the title screen and restarts instantly from game over.

import { VIEW_H, VIEW_W } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawScene, RESTART_BUTTON, START_BUTTON } from './render.js';
import { applyShot } from './shots.js';
import { createWorld, startRun, updateAttract, updateWorld } from './world.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7') || 7;

const audio = createAudio();
const input = createInput(canvas);
const world = createWorld(seed, audio);

let uiState = 'title';
let frozenShot = false;

function announce(text) {
  statusLine.textContent = text;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function beginPlay() {
  audio.ensure();
  input.dashQueued = false;
  input.pauseQueued = false;
  input.confirmQueued = false;
  input.restartQueued = false;
  input.clickQueued = false;
  startRun(world);
  uiState = 'playing';
  audio.startMusic();
  announce('Prism Arena started. Wave 1. Move with WASD, aim with the mouse, shoot with click or Space, dash with Shift. Danger inside your graze ring raises the RISK multiplier.');
}

function pointInRect(point, rect) {
  return point && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function handleUiInput() {
  if (input.takeMute()) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  const click = input.takeClick();
  const confirmed = input.takeConfirm();
  const restarted = input.takeRestart();
  const paused = input.takePause();

  if (uiState === 'title') {
    if (confirmed || restarted || pointInRect(click, START_BUTTON) || click) beginPlay();
    return;
  }
  if (uiState === 'playing') {
    if (paused) {
      uiState = 'paused';
      announce('Paused.');
    }
    return;
  }
  if (uiState === 'paused') {
    if (paused || confirmed) {
      uiState = 'playing';
      announce('Resumed.');
    }
    return;
  }
  if (uiState === 'gameover') {
    if (confirmed || restarted || pointInRect(click, RESTART_BUTTON) || click) beginPlay();
  }
}

if (shotName) {
  const staged = applyShot(world, shotName, seed);
  uiState = shotName === 'title' ? 'title' : staged === 'gameover' ? 'gameover' : 'playing';
  if (shotName === 'gameover') uiState = 'gameover';
  frozenShot = true;
  announce('Prism Arena screenshot staging: ' + shotName);
} else {
  uiState = 'title';
  announce('Prism Arena. Press Enter or click START to play.');
}

window.prismArena = {
  world,
  startRun: beginPlay,
  getState: () => uiState,
  version: '2.0',
};

const STEP = 1 / 60;
let lastStamp = 0;
let accumulator = 0;

function frame(stamp) {
  requestAnimationFrame(frame);
  if (!lastStamp) lastStamp = stamp;
  let elapsed = (stamp - lastStamp) / 1000;
  lastStamp = stamp;
  if (elapsed > 0.25) elapsed = 0.25;

  if (!frozenShot) {
    handleUiInput();
    // Hit-stop: after a death the world runs at quarter speed for a
    // beat, so the killing blow is readable, then snaps back.
    const timeScale = world.hitStopT > 0 ? 0.25 : 1;
    if (world.hitStopT > 0) world.hitStopT -= elapsed;
    accumulator += elapsed * timeScale;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (uiState === 'playing') {
        updateWorld(world, STEP, input);
        if (world.state === 'gameover') {
          uiState = 'gameover';
          announce('Game over. Final score ' + world.finalScore + ' on wave ' + world.finalWave + '. ' + world.deathReason);
        }
      } else if (uiState === 'title') {
        updateAttract(world, STEP);
      } else if (uiState === 'gameover') {
        world.time += STEP;
        world.particles.update(STEP);
      }
    }
    audio.updateMusic();
  }

  drawScene(ctx, world, uiState);
}

requestAnimationFrame(frame);
