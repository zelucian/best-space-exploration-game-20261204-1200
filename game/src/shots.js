// Starlight Survey — the screenshot scenes behind ?shot=start|play|scan|end.
// One clear job: play the real rules forward from a fresh sector with a simple autopilot,
// so each frame is what a short game really looks like, and the same seed gives the same frame.
// The autopilot flies to the nearest uncharted world, scans it, holds steady to survey it,
// refuels at Haven Station when the tank runs low, and sweeps up anomalies on the way.

import { STEP, SURVEY_MAX_SPEED, SURVEY_RANGE, SCAN_RANGE } from './config.js';
import { resetRun, stepWorld, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const SCAN_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;

/** Steer toward a point with a velocity servo: aim for a speed that shrinks as the
 *  target nears, and thrust only along the velocity error. The ship arrives gently
 *  instead of burning fuel in brake-and-re-accelerate loops. */
function steerTo(world, x, y, cruise) {
  const ship = world.ship;
  const dx = x - ship.x;
  const dy = y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 30) return { tx: 0, ty: 0, surveyHeld: false, scanPressed: false };
  const ux = dx / dist;
  const uy = dy / dist;
  const wantSpeed = Math.min(cruise || 300, 55 + dist * 0.55);
  const dvx = ux * wantSpeed - ship.vx;
  const dvy = uy * wantSpeed - ship.vy;
  const err = Math.hypot(dvx, dvy);
  if (err < 25) return { tx: 0, ty: 0, surveyHeld: false, scanPressed: false };
  return { tx: dvx / err, ty: dvy / err, surveyHeld: false, scanPressed: false };
}

/** The autopilot's intent for this step: pick a destination, then steer to it. */
function autopilot(world) {
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  const home = { x: 1700, y: 1050 };

  // Refuel early: the tank is the mission, and a dry ship far from Haven is lost.
  if (world.fuel < 45 && Math.hypot(home.x - ship.x, home.y - ship.y) > 100) {
    return steerTo(world, home.x + 40, home.y, 300);
  }

  // Opportunistic: an anomaly lying near the route is worth the detour.
  let nearAnomaly = null;
  let bestAnomalyD = Infinity;
  for (const a of world.anomalies) {
    if (a.collected) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < bestAnomalyD) { bestAnomalyD = d; nearAnomaly = a; }
  }
  const nearestPlanetD = (() => {
    let d = Infinity;
    for (const p of world.planets) {
      if (p.surveyed) continue;
      d = Math.min(d, Math.hypot(p.x - ship.x, p.y - ship.y));
    }
    return d;
  })();
  if (nearAnomaly && bestAnomalyD < nearestPlanetD * 0.6) {
    return steerTo(world, nearAnomaly.x, nearAnomaly.y, 280);
  }

  // The nearest world that still needs surveying.
  let target = null;
  let bestD = Infinity;
  for (const planet of world.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (d < bestD) { bestD = d; target = planet; }
  }
  if (target) {
    const gap = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
    if (!target.scanned && gap < SCAN_RANGE) {
      return { tx: 0, ty: 0, surveyHeld: false, scanPressed: true };
    }
    if (gap < SURVEY_RANGE && speed < SURVEY_MAX_SPEED) {
      return { tx: 0, ty: 0, surveyHeld: true, scanPressed: false };
    }
    if (gap < SURVEY_RANGE + 120) {
      // Ease in slowly: the servo targets a point just off the surface at survey speed.
      const ux = (target.x - ship.x) / (Math.hypot(target.x - ship.x, target.y - ship.y) || 1);
      const uy = (target.y - ship.y) / (Math.hypot(target.x - ship.x, target.y - ship.y) || 1);
      return steerTo(world, target.x - ux * (target.radius + 30), target.y - uy * (target.radius + 30), 65);
    }
    return steerTo(world, target.x, target.y);
  }

  // Everything surveyed: sweep the nearest anomaly, then head home.
  let anomaly = null;
  let bestA = Infinity;
  for (const a of world.anomalies) {
    if (a.collected) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < bestA) { bestA = d; anomaly = a; }
  }
  if (anomaly) return steerTo(world, anomaly.x, anomaly.y);
  return steerTo(world, home.x + 40, home.y);
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetRun(world);
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    const idle = { tx: 0, ty: 0, surveyHeld: false, scanPressed: false };
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(world, STEP, idle);
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, autopilot(world));
      if (world.screen !== SCREEN_PLAY) break;
    }
    return { screen: world.screen };
  }
  if (name === 'scan') {
    // Fly until a scan lands, then keep flying until the surveyor is mid-survey.
    let scanned = false;
    for (let i = 0; i < SCAN_LIMIT_SECONDS / STEP; i += 1) {
      const before = world.stats.scans;
      stepWorld(world, STEP, autopilot(world));
      if (world.stats.scans > before) scanned = true;
      if (scanned && world.surveyTarget) break;
      if (world.screen !== SCREEN_PLAY) break;
    }
    return { screen: world.screen };
  }
  // end: play to the finish — victory if the pilot charts everything, defeat otherwise.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    stepWorld(world, STEP, autopilot(world));
    if (world.screen !== SCREEN_PLAY) break;
  }
  return { screen: world.screen };
}
