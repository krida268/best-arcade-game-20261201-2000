// Keyboard and mouse state for Prism Arena. The game loop reads this object
// every tick: held keys move the ship, the mouse aims, held buttons shoot,
// and dash / pause / mute / confirm arrive as one-shot presses the loop
// consumes. Pointer positions are mapped into the 1024x640 logical canvas.

import { VIEW_H, VIEW_W } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: VIEW_W / 2,
    mouseY: VIEW_H / 2 - 120,
    mouseDown: false,
    spaceDown: false,
    dashQueued: false,
    pauseQueued: false,
    muteQueued: false,
    confirmQueued: false,
    restartQueued: false,
    clickQueued: false,
    clickX: 0,
    clickY: 0,
    autoAim: false,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H;
    return { x, y };
  }

  function onKeyDown(event) {
    const code = event.code;
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(code);
    if (code === 'Space') input.spaceDown = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') input.dashQueued = true;
    if (code === 'KeyP' || code === 'Escape') input.pauseQueued = true;
    if (code === 'KeyM') input.muteQueued = true;
    if (code === 'Enter') input.confirmQueued = true;
    if (code === 'KeyR') input.restartQueued = true;
  }

  function onKeyUp(event) {
    input.keys.delete(event.code);
    if (event.code === 'Space') input.spaceDown = false;
  }

  function onMouseMove(event) {
    const p = toLogical(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  }

  function onMouseDown(event) {
    const p = toLogical(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (event.button === 0) {
      input.mouseDown = true;
      input.clickQueued = true;
      input.clickX = p.x;
      input.clickY = p.y;
    }
    if (event.button === 2) input.dashQueued = true;
  }

  function onMouseUp(event) {
    if (event.button === 0) input.mouseDown = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    input.keys.clear();
    input.mouseDown = false;
    input.spaceDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  input.moveVector = function moveVector() {
    let x = 0;
    let y = 0;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  };

  input.wantsShoot = function wantsShoot() {
    return input.mouseDown || input.spaceDown;
  };

  input.takeDash = function takeDash() {
    const queued = input.dashQueued;
    input.dashQueued = false;
    return queued;
  };

  input.takePause = function takePause() {
    const queued = input.pauseQueued;
    input.pauseQueued = false;
    return queued;
  };

  input.takeMute = function takeMute() {
    const queued = input.muteQueued;
    input.muteQueued = false;
    return queued;
  };

  input.takeConfirm = function takeConfirm() {
    const queued = input.confirmQueued;
    input.confirmQueued = false;
    return queued;
  };

  input.takeRestart = function takeRestart() {
    const queued = input.restartQueued;
    input.restartQueued = false;
    return queued;
  };

  input.takeClick = function takeClick() {
    if (!input.clickQueued) return null;
    input.clickQueued = false;
    return { x: input.clickX, y: input.clickY };
  };

  return input;
}
