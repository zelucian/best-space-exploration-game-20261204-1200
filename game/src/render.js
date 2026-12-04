// Starlight Survey — the world on the canvas: nebulae, starfield, planets, the ship.
// One clear job: draw everything that lives in sector space. The HUD lives in hud.js.
// The camera follows the ship and never shows outside the sector's edge.

import { HOME, SECTOR_HEIGHT, SECTOR_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

/** The camera's top-left corner in sector space, clamped to the sector. */
export function cameraFor(world) {
  const ship = world.ship;
  const x = Math.max(0, Math.min(SECTOR_WIDTH - VIEW_WIDTH, ship.x - VIEW_WIDTH / 2));
  const y = Math.max(0, Math.min(SECTOR_HEIGHT - VIEW_HEIGHT, ship.y - VIEW_HEIGHT / 2));
  return { x, y };
}

/** Draw the sector behind the HUD. `time` is the wall-clock seconds for twinkle. */
export function drawWorld(ctx, world, time) {
  const cam = cameraFor(world);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Nebulae: soft coloured fog, far behind everything.
  for (const neb of world.nebulae) {
    const nx = neb.x - cam.x;
    const ny = neb.y - cam.y;
    if (nx < -neb.radius || nx > VIEW_WIDTH + neb.radius || ny < -neb.radius || ny > VIEW_HEIGHT + neb.radius) continue;
    const grad = ctx.createRadialGradient(nx, ny, 0, nx, ny, neb.radius);
    grad.addColorStop(0, `hsla(${neb.hue}, 70%, 42%, 0.20)`);
    grad.addColorStop(1, `hsla(${neb.hue}, 70%, 42%, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(nx - neb.radius, ny - neb.radius, neb.radius * 2, neb.radius * 2);
  }

  // Stars: three parallax layers, gently twinkling.
  for (const star of world.stars) {
    const depth = 0.25 + star.layer * 0.25;
    const sx = star.x * depth - cam.x * depth;
    const sy = star.y * depth - cam.y * depth;
    if (sx < -4 || sx > VIEW_WIDTH + 4 || sy < -4 || sy > VIEW_HEIGHT + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = tw * (0.45 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  // Sector edge: a faint boundary so the map reads as a place.
  ctx.strokeStyle = 'rgba(120, 170, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(-cam.x + 20, -cam.y + 20, SECTOR_WIDTH - 40, SECTOR_HEIGHT - 40);
  ctx.setLineDash([]);

  drawStation(ctx, world, cam);
  for (const depot of world.depots) drawDepot(ctx, depot, cam, time);
  for (const planet of world.planets) drawPlanet(ctx, planet, cam, time, world);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock, cam);
  for (const anomaly of world.anomalies) drawAnomaly(ctx, anomaly, cam, time);
  if (world.scanPulse) drawScanPulse(ctx, world.scanPulse, cam);
  drawTarget(ctx, world, cam);
  drawShip(ctx, world, cam, time);
}

/** Haven Station: a ringed hub with a green docking beacon. */
function drawStation(ctx, world, cam) {
  const x = HOME.x - cam.x;
  const y = HOME.y - cam.y;
  if (x < -120 || x > VIEW_WIDTH + 120 || y < -120 || y > VIEW_HEIGHT + 120) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#7cc0f0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#123f6e';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fd8ff';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(124, 192, 240, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.lineTo(-34, 0);
  ctx.moveTo(34, 0);
  ctx.lineTo(52, 0);
  ctx.moveTo(0, -52);
  ctx.lineTo(0, -34);
  ctx.moveTo(0, 34);
  ctx.lineTo(0, 52);
  ctx.stroke();
  const pulse = 0.5 + 0.5 * Math.sin(world.elapsed * 3);
  ctx.fillStyle = `rgba(120, 255, 160, ${0.5 + pulse * 0.5})`;
  ctx.beginPath();
  ctx.arc(0, -58, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawLabel(ctx, x, y - 66, HOME.name, '#9fd8ff');
}

/** A drained tanker: a small hull with a fuel drum, grey once used. */
function drawDepot(ctx, depot, cam, time) {
  const x = depot.x - cam.x;
  const y = depot.y - cam.y;
  if (x < -80 || x > VIEW_WIDTH + 80 || y < -80 || y > VIEW_HEIGHT + 80) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.4 + depot.x) * 0.08);
  ctx.fillStyle = depot.used ? '#5a5f6e' : '#e8b84e';
  ctx.fillRect(-22, -8, 44, 16);
  ctx.fillStyle = depot.used ? '#3a3f4e' : '#c98f2e';
  ctx.fillRect(-14, -14, 12, 28);
  ctx.fillRect(2, -14, 12, 28);
  ctx.fillStyle = '#dfe8ff';
  ctx.fillRect(18, -4, 8, 8);
  ctx.restore();
  drawLabel(ctx, x, y - 30, depot.used ? `${depot.name} (empty)` : depot.name, depot.used ? '#8a90a0' : '#e8b84e');
}

/** A planet: a shaded disc with bands or craters, a ring for the giant, a marker when surveyed. */
function drawPlanet(ctx, planet, cam, time, world) {
  const x = planet.x - cam.x;
  const y = planet.y - cam.y;
  const r = planet.radius;
  if (x < -r - 90 || x > VIEW_WIDTH + r + 90 || y < -r - 90 || y > VIEW_HEIGHT + r + 90) return;
  ctx.save();
  ctx.translate(x, y);

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.35);
  glow.addColorStop(0, `${planet.base}00`);
  glow.addColorStop(0.75, `${planet.base}33`);
  glow.addColorStop(1, `${planet.base}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Body: lit from the top-left, shaded at the bottom-right.
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  body.addColorStop(0, planet.light);
  body.addColorStop(0.55, planet.base);
  body.addColorStop(1, planet.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  drawSurface(ctx, planet, r, time);
  // Night side.
  const night = ctx.createLinearGradient(-r, -r, r, r);
  night.addColorStop(0, 'rgba(0,0,10,0)');
  night.addColorStop(1, 'rgba(0,0,16,0.45)');
  ctx.fillStyle = night;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  // Rings for the gas giant.
  if (planet.name === 'Nyx Prime') {
    ctx.strokeStyle = 'rgba(216, 184, 232, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(216, 184, 232, 0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.95, r * 0.5, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Survey ring: the surveyor's progress, drawn over the planet.
  if (world.surveyTarget === planet && planet.surveyProgress > 0) {
    ctx.strokeStyle = '#7cf2a8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, -Math.PI / 2, -Math.PI / 2 + planet.surveyProgress * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Name and state: surveyed worlds wear a green check, unscanned ones a question.
  // Labels stay off the HUD bar: a world near the top edge keeps its label hidden.
  if (y - r - 26 >= 58) {
    const state = planet.surveyed ? '✓ SURVEYED' : planet.scanned ? 'SCANNED' : '? UNSCANNED';
    const colour = planet.surveyed ? '#7cf2a8' : planet.scanned ? '#9fd8ff' : '#c8cede';
    drawLabel(ctx, x, y - r - 26, `${planet.name} — ${planet.kind}`, '#ffffff');
    drawLabel(ctx, x, y - r - 10, state, colour, 11);
  }
}

/** Bands, craters and seas, per world kind — the surface that makes each place read. */
function drawSurface(ctx, planet, r, time) {
  const seed = planet.x * 7 + planet.y * 13;
  const rand = (n) => {
    const v = Math.sin(seed + n * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.globalAlpha = 0.35;
  if (planet.kind === 'Gas Giant' || planet.kind === 'Ocean World') {
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? planet.light : planet.dark;
      const bandY = -r + (i + 0.5) * (r * 2) / 6 + Math.sin(time * 0.2 + i) * 3;
      ctx.fillRect(-r, bandY - r * 0.09, r * 2, r * 0.18);
    }
  } else if (planet.kind === 'Forge World') {
    ctx.fillStyle = planet.light;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-r + rand(i) * r, -r + rand(i + 10) * r * 2);
      ctx.lineTo(-r + rand(i + 20) * r * 2, -r + rand(i + 30) * r * 2);
      ctx.lineTo(-r + rand(i + 40) * r * 2, -r + rand(i + 50) * r * 2);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = planet.dark;
    for (let i = 0; i < 7; i += 1) {
      const cx = -r + rand(i) * r * 2;
      const cy = -r + rand(i + 100) * r * 2;
      const cr = r * (0.08 + rand(i + 200) * 0.14);
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.kind === 'Verdant World' || planet.kind === 'Ice World') {
      ctx.fillStyle = planet.light;
      for (let i = 0; i < 5; i += 1) {
        const cx = -r + rand(i + 300) * r * 2;
        const cy = -r + rand(i + 400) * r * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** A tumbling rock in the asteroid belt. */
function drawAsteroid(ctx, rock, cam) {
  const x = rock.x - cam.x;
  const y = rock.y - cam.y;
  if (x < -40 || x > VIEW_WIDTH + 40 || y < -40 || y > VIEW_HEIGHT + 40) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = '#6e6258';
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const rr = rock.radius * (0.75 + 0.3 * Math.sin(rock.seed + i * 2.4));
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a7d6e';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.2, -rock.radius * 0.2, rock.radius * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** An anomaly: a pulsing diamond that begs to be flown through. */
function drawAnomaly(ctx, anomaly, cam, time) {
  if (anomaly.collected) return;
  const x = anomaly.x - cam.x;
  const y = anomaly.y - cam.y;
  if (x < -40 || x > VIEW_WIDTH + 40 || y < -40 || y > VIEW_HEIGHT + 40) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4 + anomaly.phase);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = `rgba(255, 214, 120, ${0.5 + pulse * 0.5})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.fillStyle = `rgba(255, 214, 120, ${0.25 + pulse * 0.35})`;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 214, 120, 0.85)';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('?', x, y - 16);
}

/** The expanding ring a scan leaves behind. */
function drawScanPulse(ctx, pulse, cam) {
  const x = pulse.x - cam.x;
  const y = pulse.y - cam.y;
  const progress = pulse.t / 1.2;
  ctx.strokeStyle = `rgba(124, 242, 168, ${1 - progress})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, pulse.radius + progress * 320, 0, Math.PI * 2);
  ctx.stroke();
}

/** The click-to-fly target marker. */
function drawTarget(ctx, world, cam) {
  const target = world.target;
  if (!target) return;
  const x = target.x - cam.x;
  const y = target.y - cam.y;
  ctx.strokeStyle = 'rgba(159, 216, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 18, y);
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x, y - 6);
  ctx.moveTo(x, y + 6);
  ctx.lineTo(x, y + 18);
  ctx.stroke();
}

/** The Meridian: a recognisable dart silhouette with a thrust flame and drift trail. */
function drawShip(ctx, world, cam, time) {
  const ship = world.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  // Drift trail: a fading line behind the velocity.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 40) {
    const trail = ctx.createLinearGradient(0, 0, -ship.vx * 0.25, -ship.vy * 0.25);
    trail.addColorStop(0, 'rgba(159, 216, 255, 0.5)');
    trail.addColorStop(1, 'rgba(159, 216, 255, 0)');
    ctx.strokeStyle = trail;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-ship.vx * 0.25, -ship.vy * 0.25);
    ctx.stroke();
  }
  ctx.rotate(ship.angle + Math.PI / 2);
  // Thrust flame, flickering while the burn is on.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 42) * 4 + Math.random() * 3;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flick + 12);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with swept wings and a bright canopy.
  ctx.fillStyle = '#e8eef8';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(5, 8);
  ctx.lineTo(13, 12);
  ctx.lineTo(4, 10);
  ctx.lineTo(0, 7);
  ctx.lineTo(-4, 10);
  ctx.lineTo(-13, 12);
  ctx.lineTo(-5, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e7fc6';
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(3, -2);
  ctx.lineTo(-3, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7cf2a8';
  ctx.beginPath();
  ctx.arc(0, -6, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Survey beam while the surveyor works.
  if (world.surveyTarget) {
    const p = world.surveyTarget;
    ctx.strokeStyle = 'rgba(124, 242, 168, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(p.x - cam.x, p.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** A small centred label with a dark backing, so it reads over any starfield.
 *  Clamped inside the view so a planet at the screen's edge keeps a whole label. */
function drawLabel(ctx, x, y, text, colour, size) {
  ctx.font = `${size || 13}px monospace`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width;
  const cx = Math.max(w / 2 + 6, Math.min(VIEW_WIDTH - w / 2 - 6, x));
  const cy = Math.max((size || 13) + 2, Math.min(VIEW_HEIGHT - 24, y));
  ctx.fillStyle = 'rgba(2, 6, 16, 0.62)';
  ctx.fillRect(cx - w / 2 - 5, cy - (size || 13) + 2, w + 10, (size || 13) + 6);
  ctx.fillStyle = colour;
  ctx.fillText(text, cx, cy + 3);
}
