// Emberwick Lantern Maze entry point: canvas scaling, the animation loop,
// screen changes and wiring between input, state, rendering and sound.
import { PALETTE, VIEW } from './config.js';
import { playEvent, setMuted, unlockAudio } from './audio-synth.js';
import {
  advanceLevel,
  createRun,
  requestPathTo,
  requestStep,
  restartLevel,
  updateRun,
} from './game-state.js';
import { attachInput, cellFromPoint } from './input.js';
import { drawBoard } from './render-board.js';
import { drawMessagePill, drawOverlay, drawPanel, drawTopBar } from './render-panel.js';
import { applyShot } from './shots-staging.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const seedBase = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 36;
const state = createRun(seedBase);
const shot = params.get('shot');
const stagedShot = shot ? applyShot(state, shot) : false;

function confirm() {
  unlockAudio();
  if (state.showHelp) {
    state.showHelp = false;
    return;
  }
  if (state.screen === 'title') state.screen = 'playing';
  else if (state.screen === 'levelComplete') advanceLevel(state);
  else if (state.screen === 'victory') {
    const fresh = createRun(state.seedBase + 1);
    Object.assign(state, fresh);
    state.screen = 'playing';
  } else if (state.screen === 'paused') state.screen = 'playing';
}

const input = attachInput(canvas, {
  onDirection(direction) {
    unlockAudio();
    if (state.screen === 'title') state.screen = 'playing';
    requestStep(state, direction);
  },
  onConfirm: confirm,
  onPause() {
    if (state.screen === 'playing') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'playing';
  },
  onRestart() {
    if (state.screen === 'playing' || state.screen === 'paused') restartLevel(state);
  },
  onMute() {
    state.muted = !state.muted;
    setMuted(state.muted);
  },
  onHelp() {
    state.showHelp = !state.showHelp;
  },
  onClick(logicalX, logicalY) {
    unlockAudio();
    if (state.screen !== 'playing') {
      confirm();
      return;
    }
    const cell = cellFromPoint(state.maze, logicalX, logicalY);
    if (cell) requestPathTo(state, cell);
  },
});

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#0b1230');
  gradient.addColorStop(0.55, PALETTE.night);
  gradient.addColorStop(1, '#05081a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Fixed stars, seeded by position so the sky never twinkles into noise.
  ctx.fillStyle = 'rgba(220,232,255,0.55)';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173) % 1270) + 5;
    const y = ((i * 97) % 700) + 8;
    const radius = (i % 3) * 0.55 + 0.7;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw() {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const offsetX = (canvas.width - VIEW.width * scale) / 2;
  const offsetY = (canvas.height - VIEW.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  drawBackground();
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  drawTopBar(ctx, state);
  drawMessagePill(ctx, state);
  drawOverlay(ctx, state);
}

function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let lastTime = performance.now();
let statusClock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!stagedShot) {
    const held = input.heldDirection();
    if (held && state.screen === 'playing' && state.player.moveT >= 1 && state.pathQueue.length === 0) {
      requestStep(state, held);
    }
    updateRun(state, dt);
    while (state.events.length > 0) playEvent(state.events.shift());
    statusClock += dt;
    if (statusClock > 1) {
      statusClock = 0;
      status.textContent = 'Level ' + (state.levelIndex + 1) + ', time ' + Math.floor(state.time)
        + ' seconds, moves ' + state.totalMoves + ', keys held ' + state.keysHeld + '.';
    }
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for local play-testing in the browser console.
window.__emberwick = state;
