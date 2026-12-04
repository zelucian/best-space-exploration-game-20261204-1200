// Starlight Survey — the interface: HUD bar, survey log, sector minimap, title and end screens.
// One clear job: everything drawn in screen space, over the world. Monospace, high contrast,
// so the game reads at a glance even when the screenshot is shrunk to a contact sheet.

import {
  FUEL_MAX, GAME_NAME, HULL_MAX, MISSION_SECONDS, SECTOR_HEIGHT, SECTOR_WIDTH,
  VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';
import { anomalyCount, missionScore, surveyedCount } from './world.js';

const LOG_PANEL_X = 964;
const LOG_PANEL_W = 300;
const LOG_ENTRIES = 6;
const LOG_LINE_H = 15;

/** The whole interface for one frame, on top of the world already drawn. */
export function drawHud(ctx, world, time, paused) {
  drawTopBar(ctx, world);
  if (world.screen === 'play') {
    drawLogPanel(ctx, world);
    drawMinimap(ctx, world);
    drawControlsHint(ctx, world);
    if (world.message && world.elapsed < world.messageUntil) drawToast(ctx, world);
  }
  if (world.screen === 'title') drawTitle(ctx, world, time);
  if (world.screen === 'won') drawEnd(ctx, world, true);
  if (world.screen === 'lost') drawEnd(ctx, world, false);
  if (paused && world.screen === 'play') drawPaused(ctx);
}

/** Format seconds as M:SS. */
function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A labelled bar: name, fill fraction, colour, and the number beside it. */
function bar(ctx, x, y, w, label, value, max, colour, text) {
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c8cede';
  ctx.fillText(label, x, y + 4);
  const bx = x + 64;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(bx, y - 6, w, 12);
  ctx.fillStyle = colour;
  ctx.fillRect(bx, y - 6, Math.max(0, Math.min(1, value / max)) * w, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, bx + w + 8, y + 4);
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = 'rgba(2, 6, 16, 0.78)';
  ctx.fillRect(0, 0, VIEW_WIDTH, 52);
  ctx.fillStyle = 'rgba(124, 192, 240, 0.35)';
  ctx.fillRect(0, 52, VIEW_WIDTH, 1);
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('STARLIGHT SURVEY', 16, 22);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#8a90a0';
  ctx.fillText('SS MERIDIAN  ·  7 PLANETS  ·  12 ANOMALIES', 16, 40);

  const fuelColour = world.fuel > 40 ? '#7cf2a8' : world.fuel > 18 ? '#ffd678' : '#ff6a5e';
  bar(ctx, 330, 20, 100, 'FUEL', world.fuel, FUEL_MAX, fuelColour, `${Math.ceil(world.fuel)}`);
  const timeColour = world.timeLeft > 120 ? '#9fd8ff' : '#ff6a5e';
  bar(ctx, 545, 20, 100, 'TIME', world.timeLeft, MISSION_SECONDS, timeColour, clock(world.timeLeft));
  bar(ctx, 755, 20, 70, 'HULL', world.hull, HULL_MAX, '#c9bfe0', `${Math.ceil(world.hull)}%`);

  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd678';
  ctx.fillText(`DATA ${world.data}`, 330, 45);
  ctx.fillStyle = '#e8b84e';
  ctx.fillText(`MINERALS ${world.minerals}`, 465, 45);
  ctx.fillStyle = '#8fe0a8';
  ctx.fillText(`BIO ${world.bio}`, 600, 45);
  ctx.fillStyle = '#7cf2a8';
  ctx.fillText(`SURVEYED ${surveyedCount(world)}/7`, 720, 45);
  ctx.fillStyle = '#ffd678';
  ctx.fillText(`ANOMALIES ${anomalyCount(world)}/12`, 855, 45);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE ${missionScore(world)}`, 1015, 45);
}

/** The survey log: the last entries, newest at the bottom, with the mission clock stamp. */
function drawLogPanel(ctx, world) {
  const y0 = 64;
  const h = 34 + LOG_ENTRIES * 2 * LOG_LINE_H;
  ctx.fillStyle = 'rgba(2, 6, 16, 0.72)';
  ctx.fillRect(LOG_PANEL_X, y0, LOG_PANEL_W, h);
  ctx.strokeStyle = 'rgba(124, 192, 240, 0.35)';
  ctx.strokeRect(LOG_PANEL_X, y0, LOG_PANEL_W, h);
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('SURVEY LOG', LOG_PANEL_X + 10, y0 + 20);
  ctx.font = '11px monospace';
  const entries = world.log.slice(-LOG_ENTRIES);
  entries.forEach((entry, i) => {
    const lines = wrapText(entry.text, 33);
    lines.slice(0, 2).forEach((line, j) => {
      const y = y0 + 40 + (i * 2 + j) * LOG_LINE_H;
      if (j === 0) {
        ctx.fillStyle = '#7c8494';
        ctx.fillText(entry.stamp, LOG_PANEL_X + 10, y);
      }
      ctx.fillStyle = '#e8eef8';
      ctx.fillText(line, LOG_PANEL_X + 62, y);
    });
  });
  if (entries.length === 0) {
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('No findings yet. Fly to a world,', LOG_PANEL_X + 10, y0 + 42);
    ctx.fillText('press E to scan, hold SPACE to survey.', LOG_PANEL_X + 10, y0 + 59);
  }
}

/** Word-wrap `text` to lines of at most `maxChars`, never splitting a word if avoidable. */
function wrapText(text, maxChars) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const line = lines[lines.length - 1];
    if (line.length === 0) lines[lines.length - 1] = word;
    else if (line.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** A small map of the whole sector: planets, station, anomalies, and the ship. */
function drawMinimap(ctx, world) {
  const w = 190;
  const h = 124;
  const x = VIEW_WIDTH - w - 16;
  const y = VIEW_HEIGHT - h - 16;
  const sx = w / SECTOR_WIDTH;
  const sy = h / SECTOR_HEIGHT;
  ctx.fillStyle = 'rgba(2, 6, 16, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(124, 192, 240, 0.35)';
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('SECTOR MAP', x + 6, y + 14);
  for (const planet of world.planets) {
    ctx.fillStyle = planet.surveyed ? '#7cf2a8' : planet.scanned ? '#9fd8ff' : '#c8cede';
    ctx.beginPath();
    ctx.arc(x + planet.x * sx, y + planet.y * sy, planet.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd678';
  for (const anomaly of world.anomalies) {
    if (!anomaly.collected) ctx.fillRect(x + anomaly.x * sx - 1, y + anomaly.y * sy - 1, 2, 2);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + world.ship.x * sx, y + world.ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + world.ship.x * sx, y + world.ship.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
}

/** The control strip, bottom-left, so a new pilot knows what to do. */
function drawControlsHint(ctx, world) {
  if (world.screen !== 'play') return;
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(232, 238, 248, 0.85)';
  ctx.fillText('WASD / ARROWS thrust  ·  CLICK set course  ·  E scan  ·  HOLD SPACE survey  ·  P pause  ·  M mute', 16, VIEW_HEIGHT - 14);
}

/** A toast line over the playfield. */
function drawToast(ctx, world) {
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  const w = ctx.measureText(world.message).width;
  const x = VIEW_WIDTH / 2;
  const y = 92;
  ctx.fillStyle = 'rgba(2, 6, 16, 0.78)';
  ctx.fillRect(x - w / 2 - 14, y - 20, w + 28, 30);
  ctx.strokeStyle = '#7cf2a8';
  ctx.strokeRect(x - w / 2 - 14, y - 20, w + 28, 30);
  ctx.fillStyle = '#e8f5ff';
  ctx.fillText(world.message, x, y + 2);
}

/** The title screen: name, counts, the stakes, and how to play. */
function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.68)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const cx = VIEW_WIDTH / 2;
  const bob = Math.sin(time * 1.2) * 4;
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px monospace';
  ctx.fillStyle = '#e8f5ff';
  ctx.fillText(GAME_NAME, cx, 190 + bob);
  ctx.font = '18px monospace';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('Chart a lost sector. Seven worlds. Twelve anomalies. One ship, one tank of fuel.', cx, 232 + bob);
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = '#ffd678';
  ctx.fillText('7 PLANETS  ·  12 ANOMALIES  ·  FUEL & TIME ECONOMY  ·  8:00 ON THE CLOCK', cx, 282);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#e8eef8';
  const lines = [
    'Fly the survey ship SS MERIDIAN across the sector.',
    'Press E near a world to SCAN it, hold SPACE close and slow to SURVEY it.',
    'Anomalies drift between the worlds — fly through them for data.',
    'Fuel burns with every thrust. Refuel at Haven Station or drain a tanker.',
    'Survey all 7 worlds before the clock runs out. Mind the asteroid belt.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 340 + i * 26));
  const blink = 0.55 + 0.45 * Math.sin(time * 3);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#7cf2a8';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', cx, 520);
  ctx.globalAlpha = 1;
  ctx.font = '13px monospace';
  ctx.fillStyle = '#8a90a0';
  ctx.fillText('WASD / ARROWS thrust  ·  CLICK set course  ·  E scan  ·  HOLD SPACE survey  ·  P pause  ·  M mute', cx, 556);
}

/** The end screen: victory or failure, the numbers, and the full log. */
function drawEnd(ctx, world, won) {
  ctx.fillStyle = won ? 'rgba(2, 12, 6, 0.88)' : 'rgba(14, 2, 6, 0.88)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const cx = VIEW_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px monospace';
  ctx.fillStyle = won ? '#7cf2a8' : '#ff8a7a';
  ctx.fillText(won ? 'SECTOR SURVEYED' : 'MISSION FAILED', cx, 150);
  ctx.font = '17px monospace';
  ctx.fillStyle = '#e8eef8';
  ctx.fillText(world.loseReason, cx, 188);
  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = '#ffd678';
  ctx.fillText(
    `WORLDS ${surveyedCount(world)}/7   ANOMALIES ${anomalyCount(world)}/12   DATA ${world.data}   MINERALS ${world.minerals}   BIO ${world.bio}   SCORE ${missionScore(world)}`,
    cx, 232,
  );
  ctx.font = '15px monospace';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`Distance flown ${(world.stats.distance / 1000).toFixed(1)} km   ·   Scans ${world.stats.scans}   ·   Surveys ${world.stats.surveys}   ·   Time left ${clock(world.timeLeft)}`, cx, 262);
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('— SURVEY LOG —', cx, 306);
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  const entries = world.log.slice(-12);
  const x0 = 330;
  entries.forEach((entry, i) => {
    const y = 330 + i * 18;
    ctx.fillStyle = '#7c8494';
    ctx.fillText(entry.stamp, x0, y);
    ctx.fillStyle = '#e8eef8';
    ctx.fillText(entry.text.slice(0, 84), x0 + 60, y);
  });
  const blink = 0.55 + 0.45 * Math.sin(world.elapsed * 3);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 19px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7cf2a8';
  ctx.fillText('PRESS R TO FLY AGAIN', cx, 590);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px monospace';
  ctx.fillStyle = '#e8f5ff';
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('Press P to resume', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 24);
}
