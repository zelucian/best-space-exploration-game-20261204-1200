// Starlight Survey — the simulation: ship, planets, fuel, time, scanning and surveying.
// One clear job: hold the whole game state and advance it one step at a time.
// It never draws and never touches the DOM; it returns events the shell turns into sound.

import {
  ANOMALY_NAMES, ASTEROID_BELT, ASTEROID_COUNT, DEPOTS, DRAG_PER_SECOND, FUEL_MAX,
  HOME, HULL_MAX, MAX_SPEED, MISSION_SECONDS, PLANETS, REFUEL_PER_SECOND, REFUEL_RANGE,
  SCAN_FUEL, SCAN_RANGE, SECTOR_HEIGHT, SECTOR_WIDTH, SHIP_SPAWN, SURVEY_FUEL, SURVEY_MAX_SPEED,
  SURVEY_RANGE, SURVEY_SECONDS, THRUST_ACCEL, THRUST_FUEL_PER_SECOND, ANOMALY_RANGE,
  DEPOT_FUEL, DEPOT_RANGE,
} from './config.js';
import { makeRandom, range, rangeInt } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';
export const EVENT_WIN = 1;
export const EVENT_LOSE = 2;

const STAR_COUNT = 260;

/** A fresh world for `seed`: the same seed always builds the same sector. */
export function createWorld(seed) {
  const random = makeRandom(seed);
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      x: random() * SECTOR_WIDTH,
      y: random() * SECTOR_HEIGHT,
      size: range(random, 0.6, 2.2),
      twinkle: range(random, 0, Math.PI * 2),
      layer: rangeInt(random, 0, 2),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: random() * SECTOR_WIDTH,
      y: random() * SECTOR_HEIGHT,
      radius: range(random, 320, 640),
      hue: [262, 190, 320, 210, 280][i % 5],
    });
  }
  const anomalies = [];
  for (let i = 0; i < ANOMALY_NAMES.length; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 40; tries += 1) {
      x = range(random, 220, SECTOR_WIDTH - 220);
      y = range(random, 220, SECTOR_HEIGHT - 220);
      const clear = PLANETS.every((p) => Math.hypot(p.x - x, p.y - y) > p.radius + 200)
        && Math.hypot(HOME.x - x, HOME.y - y) > 260;
      if (clear) break;
    }
    anomalies.push({ name: ANOMALY_NAMES[i], x, y, collected: false, phase: random() * Math.PI * 2 });
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    asteroids.push({
      x: range(random, ASTEROID_BELT.x, ASTEROID_BELT.x + ASTEROID_BELT.width),
      y: range(random, ASTEROID_BELT.y, ASTEROID_BELT.y + ASTEROID_BELT.height),
      radius: range(random, 10, 26),
      vx: range(random, -14, 14),
      vy: range(random, -10, 10),
      spin: range(random, -0.6, 0.6),
      angle: random() * Math.PI * 2,
      seed: random() * 100,
    });
  }
  return {
    seed,
    screen: SCREEN_TITLE,
    elapsed: 0,
    timeLeft: MISSION_SECONDS,
    ship: { x: SHIP_SPAWN.x, y: SHIP_SPAWN.y, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    data: 0,
    minerals: 0,
    bio: 0,
    planets: PLANETS.map((p) => ({ ...p, scanned: false, surveyed: false, surveyProgress: 0 })),
    anomalies,
    asteroids,
    stars,
    nebulae,
    depots: DEPOTS.map((d) => ({ ...d, used: false })),
    log: [],
    stats: { scans: 0, surveys: 0, anomalies: 0, distance: 0, refuels: 0 },
    scanPulse: null,
    surveyTarget: null,
    message: null,
    messageUntil: 0,
    loseReason: '',
    hitCooldown: 0,
    stranded: 0,
  };
}

/** Start a fresh run on the same sector (the ship, fuel, time and log reset). */
export function resetRun(world) {
  const fresh = createWorld(world.seed);
  fresh.screen = SCREEN_PLAY;
  Object.keys(fresh).forEach((key) => { world[key] = fresh[key]; });
  addLog(world, 'Departed Haven Station. Chart all 7 worlds.');
}

/** One log line, stamped with the mission clock. */
export function addLog(world, text) {
  const left = Math.max(0, Math.ceil(world.timeLeft));
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  world.log.push({ stamp: `T-${mm}:${ss}`, text });
  if (world.log.length > 200) world.log.shift();
}

/** A short toast shown over the playfield until `world.elapsed` passes `until`. */
function toast(world, text, seconds) {
  world.message = text;
  world.messageUntil = world.elapsed + seconds;
}

function nearestPlanet(world) {
  let best = null;
  let bestD = Infinity;
  for (const planet of world.planets) {
    const d = Math.hypot(planet.x - world.ship.x, planet.y - world.ship.y) - planet.radius;
    if (d < bestD) { bestD = d; best = planet; }
  }
  return { planet: best, gap: bestD };
}

/**
 * Advance the world `dt` seconds. `input` carries the pilot's intent for this step:
 * { tx, ty } thrust direction, scanPressed, surveyHeld, target {x, y} | null.
 * Returns an array of event names for the shell (sounds, screen shakes).
 */
export function stepWorld(world, dt, input) {
  const events = [];
  if (world.screen !== SCREEN_PLAY) return events;
  world.elapsed += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    return endRun(world, SCREEN_LOST, 'The survey window closed with worlds still uncharted.', events);
  }
  const ship = world.ship;
  world.hitCooldown = Math.max(0, world.hitCooldown - dt);

  // --- thrust: a route is a decision, because every burn spends fuel. ---
  let tx = input.tx;
  let ty = input.ty;
  if (input.target && !input.tx && !input.ty) {
    const dx = input.target.x - ship.x;
    const dy = input.target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 24) {
      const speed = Math.hypot(ship.vx, ship.vy);
      const want = Math.min(MAX_SPEED, dist * 0.9);
      if (speed < want || (ship.vx * dx + ship.vy * dy) < 0) {
        tx = dx / dist;
        ty = dy / dist;
      }
    } else {
      input.target = null;
    }
  }
  const thrusting = (tx !== 0 || ty !== 0) && world.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const len = Math.hypot(tx, ty) || 1;
    ship.vx += (tx / len) * THRUST_ACCEL * dt;
    ship.vy += (ty / len) * THRUST_ACCEL * dt;
    world.fuel = Math.max(0, world.fuel - THRUST_FUEL_PER_SECOND * dt);
    ship.angle = Math.atan2(ty / len, tx / len);
  }
  const drag = Math.max(0, 1 - DRAG_PER_SECOND * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  const prevX = ship.x;
  const prevY = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  world.stats.distance += Math.hypot(ship.x - prevX, ship.y - prevY);
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > SECTOR_WIDTH - 40) { ship.x = SECTOR_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > SECTOR_HEIGHT - 40) { ship.y = SECTOR_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // --- stranded: out of fuel, adrift, nowhere to refuel. ---
  if (world.fuel <= 0) {
    const homeD = Math.hypot(HOME.x - ship.x, HOME.y - ship.y);
    if (speed < 12 && homeD > REFUEL_RANGE) {
      world.stranded += dt;
      if (world.stranded > 6) {
        return endRun(world, SCREEN_LOST, 'Out of fuel — the Meridian drifts dark, far from Haven.', events);
      }
    } else world.stranded = 0;
  }

  // --- refuel at Haven Station, or drain a derelict tanker once. ---
  const homeD = Math.hypot(HOME.x - ship.x, HOME.y - ship.y);
  if (homeD < REFUEL_RANGE && speed < 90 && world.fuel < FUEL_MAX) {
    world.fuel = Math.min(FUEL_MAX, world.fuel + REFUEL_PER_SECOND * dt);
    if (Math.floor(world.elapsed * 2) !== Math.floor((world.elapsed - dt) * 2)) events.push('refuel-tick');
    if (world.fuel >= FUEL_MAX && !world.stats.refuelNoted) {
      world.stats.refuelNoted = true;
      world.stats.refuels += 1;
      addLog(world, 'Tanks full at Haven Station.');
    }
  } else if (homeD >= REFUEL_RANGE) world.stats.refuelNoted = false;
  for (const depot of world.depots) {
    if (!depot.used && Math.hypot(depot.x - ship.x, depot.y - ship.y) < DEPOT_RANGE) {
      depot.used = true;
      world.fuel = Math.min(FUEL_MAX, world.fuel + DEPOT_FUEL);
      world.stats.refuels += 1;
      addLog(world, `${depot.name} drained: +${DEPOT_FUEL} fuel from its reserve tanks.`);
      toast(world, `${depot.name}: +${DEPOT_FUEL} FUEL`, 2.5);
      events.push('depot');
    }
  }

  // --- scan: an answer about the nearest world, if one is close enough. ---
  if (input.scanPressed) {
    if (world.fuel < SCAN_FUEL) {
      toast(world, 'Not enough fuel to run a scan.', 2);
    } else {
      const { planet, gap } = nearestPlanet(world);
      if (planet && gap < SCAN_RANGE) {
        world.fuel -= SCAN_FUEL;
        world.stats.scans += 1;
        world.scanPulse = { x: planet.x, y: planet.y, radius: planet.radius, t: 0 };
        if (!planet.scanned) {
          planet.scanned = true;
          addLog(world, `Scan: ${planet.name} — ${planet.kind}. Data ${planet.data}, minerals ${planet.minerals}, bio ${planet.bio}.`);
          toast(world, `SCAN: ${planet.name} — ${planet.kind}`, 3);
        } else {
          addLog(world, `Re-scan: ${planet.name} — ${planet.kind} (already charted).`);
          toast(world, `${planet.name} already charted`, 2);
        }
        events.push('scan');
      } else {
        toast(world, 'Scan found nothing in range — fly closer to a world.', 2);
        events.push('scan-empty');
      }
    }
  }
  if (world.scanPulse) {
    world.scanPulse.t += dt;
    if (world.scanPulse.t > 1.2) world.scanPulse = null;
  }

  // --- survey: hold steady over a world and the surveyor does its work. ---
  const { planet, gap } = nearestPlanet(world);
  const inSurvey = planet && !planet.surveyed && gap < SURVEY_RANGE && speed < SURVEY_MAX_SPEED;
  if (input.surveyHeld && inSurvey) {
    if (world.surveyTarget !== planet) {
      world.surveyTarget = planet;
      events.push('survey-start');
      addLog(world, `Surveyor down on ${planet.name}… hold steady.`);
    }
    planet.surveyProgress += dt / SURVEY_SECONDS;
    if (planet.surveyProgress >= 1) {
      planet.surveyed = true;
      planet.surveyProgress = 0;
      world.surveyTarget = null;
      world.fuel = Math.max(0, world.fuel - SURVEY_FUEL);
      world.data += planet.data;
      world.minerals += planet.minerals;
      world.bio += planet.bio;
      world.stats.surveys += 1;
      addLog(world, `SURVEYED ${planet.name}: +${planet.data} data, +${planet.minerals} minerals, +${planet.bio} bio.`);
      toast(world, `${planet.name.toUpperCase()} SURVEYED  +${planet.data} DATA`, 3.5);
      events.push('survey-done');
      if (surveyedCount(world) === world.planets.length) {
        return endRun(world, SCREEN_WON, 'All seven worlds charted. The sector is yours.', events);
      }
    }
  } else {
    if (world.surveyTarget) {
      world.surveyTarget = null;
      if (planet && !planet.surveyed) planet.surveyProgress = Math.max(0, planet.surveyProgress - dt * 0.5);
    }
  }

  // --- anomalies: fly through one and its story joins the log. ---
  for (const anomaly of world.anomalies) {
    if (!anomaly.collected && Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y) < ANOMALY_RANGE) {
      anomaly.collected = true;
      world.data += 25;
      world.stats.anomalies += 1;
      addLog(world, `Anomaly logged: ${anomaly.name} (+25 data). ${world.stats.anomalies}/12 found.`);
      toast(world, `ANOMALY: ${anomaly.name}  +25 DATA`, 3);
      events.push('anomaly');
    }
  }

  // --- asteroids: a bump costs hull and throws the ship off course. ---
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < ASTEROID_BELT.x - 40) rock.x = ASTEROID_BELT.x + ASTEROID_BELT.width + 40;
    if (rock.x > ASTEROID_BELT.x + ASTEROID_BELT.width + 40) rock.x = ASTEROID_BELT.x - 40;
    if (rock.y < ASTEROID_BELT.y - 40) rock.y = ASTEROID_BELT.y + ASTEROID_BELT.height + 40;
    if (rock.y > ASTEROID_BELT.y + ASTEROID_BELT.height + 40) rock.y = ASTEROID_BELT.y - 40;
    if (world.hitCooldown <= 0) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.radius + 12) {
        world.hull -= 12;
        world.hitCooldown = 1;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 180;
        ship.vy += Math.sin(push) * 180;
        addLog(world, `Hull strike in the asteroid belt! Hull ${Math.max(0, world.hull)}%.`);
        toast(world, 'HULL STRIKE  −12', 2);
        events.push('hit');
        if (world.hull <= 0) {
          world.hull = 0;
          return endRun(world, SCREEN_LOST, 'The Meridian broke apart in the asteroid belt.', events);
        }
      }
    }
  }

  return events;
}

/** How many worlds are fully surveyed. */
export function surveyedCount(world) {
  return world.planets.filter((p) => p.surveyed).length;
}

/** How many anomalies have been collected. */
export function anomalyCount(world) {
  return world.anomalies.filter((a) => a.collected).length;
}

/** The mission score: data is the currency of a survey. */
export function missionScore(world) {
  return world.data + world.minerals + world.bio * 2 + surveyedCount(world) * 50 + anomalyCount(world) * 15;
}

function endRun(world, screen, reason, events) {
  world.screen = screen;
  world.loseReason = reason;
  if (screen === SCREEN_WON) {
    addLog(world, `SECTOR COMPLETE — ${surveyedCount(world)}/7 worlds, ${anomalyCount(world)}/12 anomalies, score ${missionScore(world)}.`);
    events.push('win');
  } else {
    addLog(world, `MISSION FAILED — ${reason}`);
    events.push('lose');
  }
  return events;
}
