// Starlight Survey — every number that shapes the sector lives here.
// One clear job: the fiction (names, places, values) and the tuning (fuel, time, speeds).

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const SECTOR_WIDTH = 3400;
export const SECTOR_HEIGHT = 2200;
export const STEP = 1 / 60;

export const GAME_NAME = 'STARLIGHT SURVEY';
export const SHIP_NAME = 'SS MERIDIAN';

// The mission clock: 8 minutes of ship time to chart the whole sector.
export const MISSION_SECONDS = 480;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const THRUST_ACCEL = 260;
export const THRUST_FUEL_PER_SECOND = 3;
export const MAX_SPEED = 330;
export const DRAG_PER_SECOND = 0.10;
export const SCAN_FUEL = 1;
export const SCAN_RANGE = 260;
export const SURVEY_FUEL = 3;
export const SURVEY_SECONDS = 2.5;
export const SURVEY_RANGE = 70;
export const SURVEY_MAX_SPEED = 70;
export const REFUEL_PER_SECOND = 30;
export const REFUEL_RANGE = 110;
export const ANOMALY_RANGE = 30;
export const DEPOT_RANGE = 80;
export const DEPOT_FUEL = 30;

// Seven worlds, each a place with its own colour, climate and yield.
export const PLANETS = [
  { name: 'Virelle', kind: 'Verdant World', x: 620, y: 480, radius: 74, base: '#3fae6a', dark: '#1d5c36', light: '#8fe0a8', data: 120, minerals: 40, bio: 90, blurb: 'Rainforests under a green sky. Spore blooms drift for kilometres.' },
  { name: 'Kharos', kind: 'Forge World', x: 1560, y: 380, radius: 62, base: '#c65a2e', dark: '#6e2a10', light: '#f0a06a', data: 90, minerals: 140, bio: 0, blurb: 'Lava rivers braid the basalt plains. Ore veins glow through the crust.' },
  { name: 'Thessaly', kind: 'Ocean World', x: 2650, y: 560, radius: 82, base: '#2e7fc6', dark: '#123f6e', light: '#7cc0f0', data: 110, minerals: 30, bio: 70, blurb: 'One endless sea. Something vast moves beneath the ice shelves.' },
  { name: 'Morvain', kind: 'Ruined World', x: 900, y: 1420, radius: 58, base: '#8a7fa8', dark: '#453d5e', light: '#c9bfe0', data: 180, minerals: 60, bio: 10, blurb: 'Dead cities ring the equator. Their beacons still answer a scan.' },
  { name: 'Ilyria', kind: 'Ice World', x: 1980, y: 1180, radius: 66, base: '#a8d8e8', dark: '#4a7d92', light: '#e8f8ff', data: 100, minerals: 80, bio: 40, blurb: 'Glaciers grind over a warm ocean. Geysers vent along the fault lines.' },
  { name: 'Solmar', kind: 'Dune World', x: 2960, y: 1560, radius: 70, base: '#d8a84e', dark: '#7d5a1e', light: '#f0d08a', data: 80, minerals: 110, bio: 20, blurb: 'Sand seas hide buried riverbeds. The dunes sing at dusk.' },
  { name: 'Nyx Prime', kind: 'Gas Giant', x: 1760, y: 1850, radius: 110, base: '#b08ac6', dark: '#5e3d72', light: '#d8b8e8', data: 150, minerals: 20, bio: 50, blurb: 'Storms wider than moons. Its rings hold the wreck of an old fleet.' },
];

// Twelve drifting anomalies: derelict probes, signal sources, frozen relics.
export const ANOMALY_NAMES = [
  'Derelict probe', 'Whisper signal', 'Frozen relic', 'Void buoy', 'Old beacon',
  'Star chart cache', 'Comet sample', 'Ghost transmission', 'Ancient marker',
  'Solar sail wreck', 'Ion storm remnant', 'Lost survey drone',
];

export const HOME = { x: 1700, y: 1050, name: 'Haven Station' };
/** Where the Meridian starts each run: just clear of the station's docking ring. */
export const SHIP_SPAWN = { x: HOME.x + 150, y: HOME.y + 60 };
export const DEPOTS = [
  { x: 420, y: 1050, name: 'Tanker K-9' },
  { x: 3050, y: 1050, name: 'Tanker K-4' },
];

export const ASTEROID_COUNT = 16;
export const ASTEROID_BELT = { x: 1150, y: 950, width: 1100, height: 500 };
