// Starlight Survey — the shell: the frame loop, the screen, and the wiring between them.
// One clear job: own the canvas, run the clock, and hand input to the world and events to audio.
// `?shot=start|play|scan|end&seed=N` stages a deterministic scene for screenshots;
// without it the game opens on the title screen like any player would see it.

import { SECTOR_HEIGHT, SECTOR_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { attachInput, consumePresses, createInput } from './input.js';
import { createWorld, resetRun, stepWorld, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { drawHud } from './hud.js';
import { drawWorld } from './render.js';
import { createAudio, ensureAudio, playEvent, setThrustHum, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const world = createWorld(seed);
const input = createInput();
const audio = createAudio();
let paused = false;
let lastStatus = '';

attachInput(input, canvas);

// A staged scene plays the real rules forward and freezes on one frame.
let staged = null;
if (shot) {
  staged = stageShot(shot, world);
  if (staged.screen === SCREEN_TITLE) world.screen = SCREEN_TITLE;
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.width = Math.round(VIEW_WIDTH * scale);
  canvas.height = Math.round(VIEW_HEIGHT * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}
window.addEventListener('resize', resize);
resize();

/** Convert a click on the canvas into a sector-space course target. */
function screenToWorld(sx, sy) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_WIDTH / rect.width;
  const scaleY = VIEW_HEIGHT / rect.height;
  const camX = Math.max(0, Math.min(SECTOR_WIDTH - VIEW_WIDTH, world.ship.x - VIEW_WIDTH / 2));
  const camY = Math.max(0, Math.min(SECTOR_HEIGHT - VIEW_HEIGHT, world.ship.y - VIEW_HEIGHT / 2));
  return { x: sx * scaleX + camX, y: sy * scaleY + camY };
}

function describe(world) {
  const surveyed = world.planets.filter((p) => p.surveyed).length;
  const found = world.anomalies.filter((a) => a.collected).length;
  if (world.screen === 'won') return `Sector surveyed! ${surveyed} of 7 worlds, ${found} of 12 anomalies.`;
  if (world.screen === 'lost') return `Mission failed: ${world.loseReason}`;
  if (world.screen === 'title') return 'Starlight Survey. Press Enter to launch.';
  return `${surveyed} of 7 worlds surveyed, ${found} of 12 anomalies found, ${Math.ceil(world.fuel)} fuel, ${Math.ceil(world.timeLeft)} seconds left.`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (input.mutePressed) toggleMute(audio);
  if (input.restartPressed && world.screen !== SCREEN_TITLE) {
    resetRun(world);
    paused = false;
  }
  if (input.startPressed) {
    ensureAudio(audio);
    if (world.screen === SCREEN_TITLE) resetRun(world);
  }
  if (input.pausePressed && world.screen === SCREEN_PLAY) paused = !paused;
  if (input.targetScreen) {
    world.target = screenToWorld(input.targetScreen.x, input.targetScreen.y);
    input.targetScreen = null;
  }
  if (input.keys.size > 0) world.target = null;
  if (world.target && Math.hypot(world.target.x - world.ship.x, world.target.y - world.ship.y) < 24) {
    world.target = null;
  }

  const intent = {
    tx: input.tx,
    ty: input.ty,
    scanPressed: input.scanPressed,
    surveyHeld: input.surveyHeld,
    target: world.target,
  };
  if (!staged && !paused) {
    const events = stepWorld(world, dt, intent);
    for (const event of events) playEvent(audio, event);
  }
  setThrustHum(audio, world.ship.thrusting && world.screen === SCREEN_PLAY && !paused ? 1 : 0);
  consumePresses(input);

  const scale = canvas.width / VIEW_WIDTH;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const time = now / 1000;
  drawWorld(ctx, world, time);
  drawHud(ctx, world, time, paused);

  const text = describe(world);
  if (text !== lastStatus) {
    status.textContent = text;
    lastStatus = text;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
