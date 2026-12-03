// DUSTLINE RUSH — single-file build of game/src/*.js (see build-bundle.mjs
// in /tmp/race-verify for the bundler). One classic script, no modules, so the
// game boots from file:// as well as over http. Do not edit by hand: fix the
// module it came from and re-bundle.
(function () {
'use strict';

// ---- random.js ----
// A small seeded random generator (mulberry32) for decorative placement and AI
// wobble, so screenshots are reproducible from a seed.

function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}


// ---- config.js ----
// DUSTLINE RUSH — every tuning number, colour and constant in one place.
// A top-down desert-canyon circuit racer: 4 cars, 3 laps, one screen, 1280x720.

const FIELD_W = 1280;
const FIELD_H = 720;
const TRACK_HALF_WIDTH = 55;
const CAR_HALF_LENGTH = 17;
const CAR_HALF_WIDTH = 10;
const SAVE_KEY = 'dustline-rush-save-v1';
const GAME_NAME = 'DUSTLINE RUSH';

// The loop runs clockwise. Centreline control points (x across, y down).
// 18 points, 12+ distinct turns: right sweeper, S-curves, top-right corner,
// top straight, top-left sweeper, left hairpin, bottom-left return.
const TRACK_POINTS = [
  [310, 622], [520, 632], [760, 622], [980, 600],
  [1120, 560], [1150, 455], [1108, 355], [1148, 260],
  [1078, 180], [958, 150], [762, 122], [562, 112],
  [382, 132], [242, 182], [152, 282], [132, 402],
  [155, 505], [215, 580],
];

// Checkpoints sit at these fractions of the lap, in order after the start line.
const CHECKPOINT_FRACTIONS = [0.12, 0.25, 0.36, 0.48, 0.60, 0.72, 0.84, 0.95];

// The dirt section of the track itself (third surface), by lap fraction.
const DIRT_START = 0.52;
const DIRT_END = 0.66;

// Kerb zones (red-white strips on the outside of the tightest corners), by lap fraction.
const KERB_ZONES = [
  [0.155, 0.195],
  [0.315, 0.35],
  [0.685, 0.72],
  [0.815, 0.845],
];

const PALETTE = {
  sand: '#e6c887',
  sandDark: '#d9b877',
  sandLight: '#f0d49b',
  rockDark: '#8a4a30',
  rock: '#a85f3c',
  rockLight: '#c07a4a',
  asphalt: '#3a3d44',
  asphaltDark: '#31343a',
  dirt: '#9a6b3f',
  dirtDark: '#8a5c33',
  edgeLine: '#e8e4d8',
  centreDash: '#f5d76e',
  kerbRed: '#d23c2e',
  kerbWhite: '#f2ede2',
  cactus: '#4a7c3f',
  cactusDark: '#3a6332',
  rockGrey: '#8d8578',
  tyre: '#232326',
  finishWhite: '#f4f1e6',
  finishBlack: '#1c1c1e',
  hudPanel: 'rgba(20, 18, 14, 0.72)',
  hudText: '#f6ead0',
  hudAccent: '#ffb347',
  menuPanel: 'rgba(24, 16, 10, 0.82)',
  titleGold: '#ffc65c',
  titleRust: '#d96f32',
};

const PLAYER_TUNING = {
  name: 'DUSTLINE',
  color: '#7b5cff',
  stripe: '#ffffff',
  topSpeed: 305,
  accel: 265,
  brake: 560,
  reverseMax: 130,
  grip: 8.5,
  driftGrip: 2.6,
  turnRate: 3.15,
  shape: 'rally',
};

// Rivals: name, colour, silhouette, and personality numbers.
const RIVAL_TUNINGS = [
  {
    name: 'VEX', color: '#d21f3c', stripe: '#ff8a96', shape: 'coupe',
    topSpeed: 322, accel: 245, brake: 470, reverseMax: 120,
    grip: 8.0, driftGrip: 2.4, turnRate: 2.95, offset: -26, wobble: 0.05,
  },
  {
    name: 'JUNO', color: '#0fa3a3', stripe: '#a8ecec', shape: 'hatch',
    topSpeed: 292, accel: 275, brake: 580, reverseMax: 120,
    grip: 9.4, driftGrip: 3.0, turnRate: 3.35, offset: 24, wobble: 0.04,
  },
  {
    name: 'BRICK', color: '#e8a020', stripe: '#ffe1a1', shape: 'pickup',
    topSpeed: 306, accel: 305, brake: 520, reverseMax: 120,
    grip: 8.2, driftGrip: 2.5, turnRate: 3.0, offset: 0, wobble: 0.06,
  },
];

// Difficulty multiplies rival top speed and aggression.
const DIFFICULTIES = [
  { id: 'easy', label: 'EASY', aiSpeed: 0.86, aiAggression: 0.8 },
  { id: 'normal', label: 'NORMAL', aiSpeed: 0.97, aiAggression: 1.0 },
  { id: 'hard', label: 'HARD', aiSpeed: 1.06, aiAggression: 1.2 },
];
const LAP_CHOICES = [1, 3, 5];

// Surface feel: how each surface changes the car.
const SURFACES = {
  asphalt: { topSpeedMul: 1.0, gripMul: 1.0, drag: 0.12, dust: 0 },
  dirt: { topSpeedMul: 0.74, gripMul: 0.82, drag: 0.55, dust: 1 },
  sand: { topSpeedMul: 0.36, gripMul: 0.9, drag: 1.6, dust: 2 },
  gravel: { topSpeedMul: 0.3, gripMul: 0.85, drag: 2.0, dust: 2 },
};

// Obstacles placed on the track by lap fraction and lateral offset (px from centreline).
const OBSTACLE_LAYOUT = [
  { kind: 'tyres', at: 0.22, offset: 26 },
  { kind: 'tyres', at: 0.58, offset: -28 },
  { kind: 'tyres', at: 0.94, offset: -32 },
  { kind: 'oil', at: 0.31, offset: -10 },
  { kind: 'oil', at: 0.47, offset: 14 },
  { kind: 'oil', at: 0.79, offset: -16 },
  { kind: 'gravel', at: 0.41, offset: -30 },
  { kind: 'gravel', at: 0.68, offset: 30 },
];

// Pickups on the racing line; two of each kind, respawning after they are taken.
const PICKUP_LAYOUT = [
  { kind: 'nitro', at: 0.08, offset: 0 },
  { kind: 'nitro', at: 0.45, offset: 6 },
  { kind: 'shield', at: 0.33, offset: -6 },
  { kind: 'shield', at: 0.90, offset: 0 },
  { kind: 'repair', at: 0.62, offset: 4 },
  { kind: 'repair', at: 0.97, offset: -4 },
];

const PICKUP_RADIUS = 20;
const PICKUP_RESPAWN_SECONDS = 8;
const NITRO_SECONDS = 3.0;
const SHIELD_SECONDS = 12.0;

// A tiny desert melody: 16 steps, A minor, bass + lead, looped by the audio engine.
const MUSIC_BPM = 138;
const MUSIC_BASS = [57, 0, 57, 0, 60, 0, 57, 0, 55, 0, 55, 0, 62, 0, 60, 0];
const MUSIC_LEAD = [69, 0, 72, 76, 0, 72, 69, 0, 67, 0, 69, 72, 0, 76, 74, 0];

const DEFAULT_SETTINGS = {
  difficulty: 1, // index into DIFFICULTIES (NORMAL)
  laps: 3,
  music: true,
  muted: false,
};


// ---- particles.js ----
// Particles and skid marks: dust puffs, orange sparks, pickup sparkles, speed
// streaks at the screen edges, and skid arcs that linger and fade. All drawn on
// the canvas; nothing here touches the DOM.

function createParticles() {
  return {
    dust: [],    // {x, y, r, life, maxLife, vx, vy}
    sparks: [],  // {x, y, vx, vy, life}
    sparkles: [],// {x, y, life, color}
    skids: [],   // {x1, y1, x2, y2, life}
  };
}

function spawnDust(p, x, y, strength) {
  for (let i = 0; i < strength * 2; i++) {
    p.dust.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      r: 5 + Math.random() * 7,
      life: 0.7 + Math.random() * 0.5,
      maxLife: 1.2,
      vx: (Math.random() - 0.5) * 22,
      vy: (Math.random() - 0.5) * 22,
    });
  }
  if (p.dust.length > 220) p.dust.splice(0, p.dust.length - 220);
}

function spawnSparks(p, x, y, count) {
  for (let i = 0; i < (count || 10); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 90 + Math.random() * 160;
    p.sparks.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.25 + Math.random() * 0.25,
    });
  }
  if (p.sparks.length > 160) p.sparks.splice(0, p.sparks.length - 160);
}

function spawnSparkle(p, x, y, color) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.sparkles.push({ x: x + Math.cos(a) * 16, y: y + Math.sin(a) * 16, life: 0.5, color });
  }
  if (p.sparkles.length > 120) p.sparkles.splice(0, p.sparkles.length - 120);
}

function addSkid(p, x1, y1, x2, y2) {
  p.skids.push({ x1, y1, x2, y2, life: 4 });
  if (p.skids.length > 900) p.skids.splice(0, p.skids.length - 900);
}

function updateParticles(p, dt) {
  for (const d of p.dust) {
    d.life -= dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.r += 14 * dt;
  }
  p.dust = p.dust.filter((d) => d.life > 0);
  for (const s of p.sparks) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 0.92;
    s.vy *= 0.92;
  }
  p.sparks = p.sparks.filter((s) => s.life > 0);
  for (const s of p.sparkles) s.life -= dt;
  p.sparkles = p.sparkles.filter((s) => s.life > 0);
  for (const s of p.skids) s.life -= dt;
  p.skids = p.skids.filter((s) => s.life > 0);
}

function drawParticles(ctx, p) {
  // Skid marks first, under everything else.
  for (const s of p.skids) {
    ctx.strokeStyle = `rgba(20, 16, 12, ${0.55 * (s.life / 4)})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  for (const d of p.dust) {
    const a = 0.34 * (d.life / d.maxLife);
    ctx.fillStyle = `rgba(214, 186, 138, ${a})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of p.sparks) {
    ctx.strokeStyle = `rgba(255, 176, 66, ${Math.min(1, s.life * 4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
    ctx.stroke();
  }
  for (const s of p.sparkles) {
    ctx.fillStyle = s.color;
    ctx.globalAlpha = Math.min(1, s.life * 2);
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}


// ---- track.js ----
// Canyon Loop: the track itself. A closed Catmull-Rom spline through the control
// points, sampled densely, with checkpoints, surfaces, kerbs and the geometry
// helpers the cars, the AI and the renderer all share.




const SAMPLE_STEP = 3; // pixels between samples along the spline

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled track once. Returns the object every other module uses.
function buildTrack(seed) {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / SAMPLE_STEP));
    for (let s = 0; s < steps; s++) {
      raw.push(catmullRom(p0, p1, p2, p3, s / steps));
    }
  }

  // Samples with tangent angle, curvature and distance-along-track.
  const samples = [];
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    const prev = raw[(i - 1 + raw.length) % raw.length];
    const next = raw[(i + 1) % raw.length];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    samples.push({
      x: raw[i][0], y: raw[i][1],
      angle: Math.atan2(dy, dx),
      nx: -dy / len, ny: dx / len, // left-hand normal
      dist: total, curvature: 0,
    });
    total += Math.hypot(raw[(i + 1) % raw.length][0] - raw[i][0], raw[(i + 1) % raw.length][1] - raw[i][1]);
  }
  const count = samples.length;
  const stepLen = total / count;
  for (let i = 0; i < count; i++) {
    const a0 = samples[(i - 3 + count) % count].angle;
    const a1 = samples[(i + 3) % count].angle;
    let d = a1 - a0;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curvature = d / (6 * stepLen); // 1/px, signed: + = turning left
    samples[i].dist = i * stepLen;
  }

  const checkpoints = CHECKPOINT_FRACTIONS.map((f) => {
    const idx = Math.floor(f * count) % count;
    return { fraction: f, index: idx, s: idx * stepLen, x: samples[idx].x, y: samples[idx].y, angle: samples[idx].angle };
  });
  const kerbZones = KERB_ZONES.map(([a, b]) => ({ from: a * total, to: b * total }));

  const track = {
    samples, count, totalLength: total, stepLen,
    checkpoints, kerbZones,
    halfWidth: TRACK_HALF_WIDTH,
    start: { x: samples[0].x, y: samples[0].y, angle: samples[0].angle },
    decorations: buildDecorations(seed, samples),
  };
  return track;
}

// Cacti, rocks and tyre stacks placed off the racing line, deterministically.
function buildDecorations(seed, samples) {
  const rng = makeRng(seed);
  const items = [];
  const kinds = ['cactus', 'cactus', 'rock', 'rock', 'tyres'];
  for (let tries = 0; tries < 900 && items.length < 46; tries++) {
    const x = rng.range(30, FIELD_W - 30);
    const y = rng.range(30, FIELD_H - 30);
    const near = nearestSample(samples, x, y, 0);
    if (near.dist < 105) continue; // keep the racing line clear
    const kind = kinds[Math.floor(rng.next() * kinds.length)];
    items.push({ kind, x, y, size: rng.range(0.8, 1.4), rot: rng.range(0, Math.PI * 2) });
  }
  // A small pit building near the start line, on the infield side.
  items.push({ kind: 'pit', x: 640, y: 470, size: 1, rot: 0 });
  return items;
}

// Nearest sample to a point; `hint` is the last known index, used to search a
// window first and fall back to a full scan when the car is lost.
function nearestSample(samples, x, y, hint) {
  const count = samples.length;
  let best = -1;
  let bestD = Infinity;
  const search = (from, to) => {
    for (let k = from; k < to; k++) {
      const i = ((k % count) + count) % count;
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  };
  if (Number.isFinite(hint)) {
    search(hint - 80, hint + 80);
    if (bestD < 120 * 120) return { index: best, dist: Math.sqrt(bestD) };
  }
  best = -1; bestD = Infinity;
  search(0, count);
  return { index: best, dist: Math.sqrt(bestD) };
}

// Distance along the track (0..totalLength) of a sample index.
function sampleDist(track, index) {
  return ((index % track.count) + track.count) % track.count * track.stepLen;
}

// Point on the centreline at distance s (wraps), plus its tangent and normal.
function pointAt(track, s) {
  const wrapped = ((s % track.totalLength) + track.totalLength) % track.totalLength;
  const idx = Math.floor(wrapped / track.stepLen) % track.count;
  return track.samples[idx];
}

// Which surface a point on the track is on: asphalt, or the dirt section.
function surfaceAt(track, s) {
  const wrapped = ((s % track.totalLength) + track.totalLength) % track.totalLength;
  const f = wrapped / track.totalLength;
  if (f >= DIRT_START && f <= DIRT_END) return 'dirt';
  return 'asphalt';
}

// Is a lap fraction inside a kerb zone?
function inKerbZone(track, s) {
  const wrapped = ((s % track.totalLength) + track.totalLength) % track.totalLength;
  return track.kerbZones.some((z) => wrapped >= z.from && wrapped <= z.to);
}

// How far a point is from the centreline, signed: + is to the left of travel.
function lateralOffset(track, x, y, hint) {
  const near = nearestSample(track.samples, x, y, hint);
  const smp = track.samples[near.index];
  const dx = x - smp.x;
  const dy = y - smp.y;
  return { index: near.index, dist: near.dist, lateral: dx * smp.nx + dy * smp.ny, along: dx * Math.cos(smp.angle) + dy * Math.sin(smp.angle) };
}


// ---- save.js ----
// The save system: best lap, lap history and settings persist in localStorage,
// auto-saved when a race finishes, loaded on start and shown on the menu.



function defaultSave() {
  return {
    bestLap: null,       // seconds, or null when no lap has been finished yet
    lapHistory: [],      // most recent first, up to 10 entries, in seconds
    settings: { ...DEFAULT_SETTINGS },
  };
}

function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    const save = defaultSave();
    if (typeof parsed.bestLap === 'number') save.bestLap = parsed.bestLap;
    if (Array.isArray(parsed.lapHistory)) save.lapHistory = parsed.lapHistory.filter((n) => typeof n === 'number').slice(0, 10);
    if (parsed.settings && typeof parsed.settings === 'object') {
      // Validate every setting: a corrupt or old save (difficulty 99, laps
      // "banana") used to crash the menu on every load, permanently.
      const s = parsed.settings;
      if (Number.isInteger(s.difficulty) && s.difficulty >= 0 && s.difficulty < DIFFICULTIES.length) save.settings.difficulty = s.difficulty;
      if (LAP_CHOICES.includes(s.laps)) save.settings.laps = s.laps;
      if (typeof s.music === 'boolean') save.settings.music = s.music;
      if (typeof s.muted === 'boolean') save.settings.muted = s.muted;
    }
    return save;
  } catch {
    return defaultSave();
  }
}

function writeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

// Record a finished race's laps: best lap and history, then persist.
function recordRace(save, lapTimes) {
  for (const t of lapTimes) {
    if (typeof t === 'number' && t > 0) {
      save.lapHistory.unshift(t);
      if (save.bestLap === null || t < save.bestLap) save.bestLap = t;
    }
  }
  save.lapHistory = save.lapHistory.slice(0, 10);
  writeSave(save);
  return save;
}

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.floor(s);
  const ms = Math.floor((s - whole) * 1000);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}


// ---- car.js ----
// Car physics: an arcade model with a heading and a velocity vector. The engine
// pushes along the heading, steering turns the heading, grip bleeds off sideways
// velocity, and the handbrake cuts grip so the car slides and leaves skid marks.




function createCar(tuning, x, y, heading) {
  return {
    tuning,
    name: tuning.name,
    color: tuning.color,
    stripe: tuning.stripe,
    shape: tuning.shape,
    x, y, heading,
    vx: 0, vy: 0,
    speed: 0,           // forward speed along the heading, px/s
    lateral: 0,         // sideways speed, px/s (drifting shows up here)
    offTrack: false,
    surface: 'asphalt',
    sampleIndex: 0,
    s: 0,               // distance along the track, continuous, wraps per lap
    prevS: 0,
    damage: 0,
    nitroUntil: 0,      // race clock time when the nitro boost ends
    shieldUntil: 0,
    oilUntil: 0,
    steerVisual: 0,     // smoothed steering for the drawn front wheels
    sliding: false,
    scraping: false,
    dustTimer: 0,
  };
}

// One fixed physics step. `drive` is {throttle, brake, steer, handbrake} with
// steer in [-1, 1]. `now` is the race clock in seconds. Returns events the race
// layer turns into sound, particles and damage.
function stepCar(car, drive, dt, track, now) {
  const t = car.tuning;
  const events = [];

  // Where the car is on the track, and what it is driving on.
  const near = nearestSample(track.samples, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  const smp = track.samples[near.index];
  const lat = lateralOffset(track, car.x, car.y, car.sampleIndex);
  const onTrack = Math.abs(lat.lateral) <= track.halfWidth;
  let surfaceName = onTrack ? surfaceAt(track, smp.dist) : 'sand';
  // Gravel traps are checked by the race layer, which can override the surface.
  if (car.surfaceOverride) surfaceName = car.surfaceOverride;
  car.surface = surfaceName;
  car.offTrack = !onTrack;
  const surf = SURFACES[surfaceName] || SURFACES.asphalt;

  // Continuous distance along the track, with wrap handling.
  const rawS = smp.dist;
  let delta = rawS - car.prevS;
  if (delta > track.totalLength / 2) delta -= track.totalLength;
  if (delta < -track.totalLength / 2) delta += track.totalLength;
  // Ignore wild jumps (teleports); a real step moves at most ~12px of track.
  if (Math.abs(delta) < 40) car.s += delta;
  car.prevS = rawS;

  // Nitro: top speed and acceleration up for exactly 3 seconds.
  const nitro = now < car.nitroUntil;
  const damageMul = 1 - 0.35 * (car.damage / 100);
  let topSpeed = t.topSpeed * surf.topSpeedMul * damageMul;
  if (nitro) topSpeed *= 1.45;
  let accel = t.accel * (nitro ? 1.6 : 1);

  // Steering first: the heading turns, and only then is the world velocity
  // decomposed in the NEW heading frame — so a turn leaves real sideways
  // velocity for the grip to bleed off (a slide), instead of the velocity
  // vector rotating along with the car and the drift model doing nothing.
  const forwardX0 = Math.cos(car.heading);
  const forwardY0 = Math.sin(car.heading);
  const fSpeed0 = car.vx * forwardX0 + car.vy * forwardY0;
  const speedAbs = Math.hypot(car.vx, car.vy);

  // Steering: quickest at medium speed, sluggish standing still or flat out —
  // but never zero, or a car pinned against a wall could never turn away.
  const steerAuthority = Math.max(0.4, Math.min(1, 0.3 + speedAbs / 110)) * (1 - Math.min(0.45, speedAbs / (topSpeed * 2.4)));
  const drifting = drive.handbrake && speedAbs > 90;
  const grip = (drifting ? t.driftGrip : t.grip)
    * surf.gripMul
    * (now < car.oilUntil ? 0.25 : 1);
  const turn = drive.steer * t.turnRate * steerAuthority * (drifting ? 1.35 : 1);
  car.heading += turn * dt * (fSpeed0 >= 0 ? 1 : -1);
  car.steerVisual += (drive.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Engine, brake and reverse along the NEW heading.
  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  let fSpeed = car.vx * forwardX + car.vy * forwardY;
  let lSpeed = car.vx * (-forwardY) + car.vy * forwardX;
  if (drive.throttle) fSpeed += accel * dt;
  if (drive.brake) {
    if (fSpeed > 30) fSpeed -= t.brake * dt;
    else fSpeed -= accel * 0.55 * dt; // reverse
  }
  if (fSpeed > topSpeed) fSpeed = Math.max(topSpeed, fSpeed - 220 * dt);
  if (fSpeed < -t.reverseMax) fSpeed = -t.reverseMax;
  // Rolling drag, heavier off the asphalt.
  fSpeed -= fSpeed * surf.drag * dt;
  if (car.offTrack) fSpeed -= fSpeed * 0.6 * dt;

  // Grip bleeds the sideways velocity away; a handbrake slide keeps it.
  lSpeed *= Math.exp(-grip * dt);
  car.vx = forwardX * fSpeed + (-forwardY) * lSpeed;
  car.vy = forwardY * fSpeed + forwardX * lSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = fSpeed;
  car.lateral = lSpeed;
  car.sliding = Math.abs(lSpeed) > 55 || drifting;

  // Canyon wall: scrape back onto the track, lose speed, take damage. Damage
  // and the thud are throttled: one scrape per half second, not one per step.
  const after = lateralOffset(track, car.x, car.y, car.sampleIndex);
  const limit = track.halfWidth + CAR_HALF_WIDTH - 2;
  car.scraping = false;
  if (Math.abs(after.lateral) > limit) {
    const over = Math.abs(after.lateral) - limit;
    const smp2 = track.samples[after.index];
    const sign = after.lateral > 0 ? 1 : -1;
    car.x -= smp2.nx * sign * over;
    car.y -= smp2.ny * sign * over;
    // Kill the outward velocity, keep the along-track speed.
    const outX = smp2.nx * sign;
    const outY = smp2.ny * sign;
    const outV = car.vx * outX + car.vy * outY;
    if (outV > 0) {
      car.vx -= outX * outV * 1.4;
      car.vy -= outY * outV * 1.4;
    }
    car.speed *= 0.86;
    // The scrape must bleed real velocity, not just the display value: scale
    // the velocity vector itself, or wall-riding would cost nothing.
    car.vx *= 0.88;
    car.vy *= 0.88;
    car.scraping = true;
    const sinceScrape = now - (car._lastScrapeAt ?? -10);
    if (sinceScrape > 0.5) {
      car._lastScrapeAt = now;
      if (now < car.shieldUntil) {
        events.push({ type: 'shieldBlock', x: car.x, y: car.y });
      } else if (car.damage < 100) {
        car.damage = Math.min(100, car.damage + 7);
        events.push({ type: 'scrape', x: car.x, y: car.y });
      }
    }
  }

  // Dust while off the asphalt.
  car.dustTimer -= dt;
  if ((car.offTrack || surfaceName !== 'asphalt') && speedAbs > 60 && car.dustTimer <= 0) {
    car.dustTimer = 0.05;
    events.push({ type: 'dust', strength: surf.dust, x: car.x, y: car.y });
  }
  if (car.sliding && speedAbs > 90) events.push({ type: 'skid', x: car.x, y: car.y });
  return events;
}

// Soft car-to-car bump: push apart, lose a little speed, never a hard stop.
function bumpCars(a, b, now) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_HALF_LENGTH + 6;
  if (d >= min || d === 0) return null;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.45;
    a.vx -= nx * impulse; a.vy -= ny * impulse;
    b.vx += nx * impulse; b.vy += ny * impulse;
    a.speed *= 0.96; b.speed *= 0.96;
    // Damage and the thud are throttled: a rub is not a crash, and two cars
    // riding side by side must not shred each other in a second.
    const hard = -rel > 25;
    const nowMs = now;
    if (hard && nowMs - (a._lastBumpAt ?? -10) > 0.5) {
      a._lastBumpAt = nowMs;
      if (a.damage < 100) a.damage = Math.min(100, a.damage + 1);
    }
    if (hard && nowMs - (b._lastBumpAt ?? -10) > 0.5) {
      b._lastBumpAt = nowMs;
      if (b.damage < 100) b.damage = Math.min(100, b.damage + 1);
    }
    if (hard) return { type: 'bump', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  return null;
}

// Display speed in km/h, scaled to feel like a real car.
function displayKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.62);
}


// ---- ai.js ----
// The rival driver — and the player's autopilot, which is the same driver with
// the player's tuning and no catch-up. Follows the centreline with its own
// lateral offset, looks ahead at the curvature, brakes before tight corners and
// accelerates out of them. A mild catch-up effect keeps the field close.



function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Drive one car for a step. `car` is a physics car; `opts` carries the tuning
// knobs: offset (lateral racing line), wobble, aggression, topSpeedMul and
// whether this driver may use the catch-up bonus. Returns drive input.
function driveLine(car, track, dt, opts, now) {
  const speed = Math.abs(car.speed);
  const lookAhead = 55 + speed * 0.38;
  const target = pointAt(track, car.s + lookAhead);
  // The racing line: centreline shifted sideways by this car's offset.
  let tx = target.x + target.nx * (opts.offset || 0);
  let ty = target.y + target.ny * (opts.offset || 0);
  // Tyre barriers: steer around them instead of through them. When a barrier
  // sits ahead on the racing line, shift the target to its far side.
  if (opts.hazards) {
    const leftX = -Math.sin(car.heading);
    const leftY = Math.cos(car.heading);
    for (const h of opts.hazards) {
      if (h.kind !== 'tyres') continue;
      const dx = h.x - car.x;
      const dy = h.y - car.y;
      const ahead = dx * Math.cos(car.heading) + dy * Math.sin(car.heading);
      if (ahead < 10 || ahead > 210) continue;
      const side = dx * leftX + dy * leftY;
      if (Math.abs(side) < 42) {
        const s = side >= 0 ? -1 : 1;
        tx += leftX * s * 46;
        ty += leftY * s * 46;
      }
    }
  }
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let steer = angleDiff(car.heading, wantAngle) / 0.55;
  steer = Math.max(-1, Math.min(1, steer));

  // Wobble: no two laps look identical.
  if (opts.wobble) {
    steer += Math.sin(now * 0.9 + (opts.phase || 0)) * opts.wobble;
    steer = Math.max(-1, Math.min(1, steer));
  }

  // How fast the corner ahead allows: v = sqrt(a_lat / |curvature|), using the
  // sharpest curvature anywhere in the lookahead window, not one sample.
  const scanFrom = car.s + lookAhead;
  const scanTo = car.s + lookAhead * 2.2;
  let maxCurv = 0;
  const step = track.stepLen * 2;
  for (let s = scanFrom; s <= scanTo; s += step) {
    const c = Math.abs(pointAt(track, s).curvature);
    if (c > maxCurv) maxCurv = c;
  }
  const latAccel = 250 * (opts.aggression || 1);
  let cornerSpeed = 400;
  if (maxCurv > 0.0004) cornerSpeed = Math.sqrt(latAccel / maxCurv);
  // And the steering rate itself caps it: v <= radius * turnRate.
  if (maxCurv > 0.0004) cornerSpeed = Math.min(cornerSpeed, (0.85 * car.tuning.turnRate) / maxCurv);
  // The clamp is the car's own top speed (with this difficulty's multiplier),
  // so on a straight the driver actually reaches it — a fixed 235 cap sat
  // below every rival's top speed and made difficulty do nothing.
  const topSpeed = car.tuning.topSpeed * (opts.topSpeedMul || 1);
  cornerSpeed = Math.max(85, Math.min(topSpeed, cornerSpeed));

  const desired = Math.min(topSpeed, cornerSpeed);
  let throttle = false;
  let brake = false;
  if (speed < desired) throttle = true;
  else if (speed > desired * 1.08) brake = true;
  // Very sharp turn ahead and still quick: brake harder, keep steering.
  // 0.009 is about a 110 px radius — the old 0.004 fired on a third of the
  // track, corners the car takes flat out.
  if (maxCurv > 0.009 && speed > 200) brake = true;
  if (Math.abs(steer) > 0.85 && speed > 240) brake = true;

  // Stuck recovery: crawling against a wall for over a second means reverse
  // out for a moment, steering the other way, instead of pushing forever.
  if (!car._stuck) car._stuck = { timer: 0, reversingUntil: 0 };
  if (now < car._stuck.reversingUntil) {
    return { throttle: false, brake: true, steer: -steer, handbrake: false };
  }
  if (speed < 25 && throttle) car._stuck.timer += dt;
  else car._stuck.timer = 0;
  if (car._stuck.timer > 1.2) {
    car._stuck.timer = 0;
    car._stuck.reversingUntil = now + 0.9;
    return { throttle: false, brake: true, steer: -steer, handbrake: false };
  }

  return { throttle, brake, steer, handbrake: false };
}

// Catch-up: a rival far behind the leader gets a small speed bonus, a rival far
// ahead eases off slightly. Small on purpose — a clean player drive still wins.
function catchUpMultiplier(carProgress, leaderProgress) {
  const gap = leaderProgress - carProgress;
  if (gap > 500) return 1.07;
  if (gap > 250) return 1.04;
  if (gap < -500) return 0.95;
  if (gap < -250) return 0.98;
  return 1.0;
}


// ---- obstacles.js ----
// Obstacles and pickups: three working hazard kinds and three pickup kinds,
// placed on the track by lap fraction, visible, and actually changing the race.
// Tyre barriers slow and damage, oil slicks cut grip, gravel traps drag hard.
// Nitro boosts speed for exactly 3 seconds, Shield blocks one hit, Repair
// clears damage. Pickups respawn a few seconds after being taken.




function createObstacles(track) {
  const place = (def) => {
    const s = def.at * track.totalLength;
    const p = pointAt(track, s);
    return {
      kind: def.kind,
      s,
      x: p.x + p.nx * def.offset,
      y: p.y + p.ny * def.offset,
      angle: p.angle,
      radius: def.kind === 'tyres' ? 22 : def.kind === 'oil' ? 26 : 30,
      taken: false,
      respawnAt: 0,
    };
  };
  return {
    hazards: OBSTACLE_LAYOUT.map(place),
    pickups: PICKUP_LAYOUT.map(place),
  };
}

// Check one car against every hazard and pickup. Returns events for sound and
// particles; the effects land on the car directly.
function checkCarHazards(car, world, now) {
  const events = [];
  for (const h of world.hazards) {
    const dx = car.x - h.x;
    const dy = car.y - h.y;
    const d = Math.hypot(dx, dy);
    if (h.kind === 'gravel') {
      // A gravel trap drags while the car sits in it.
      if (d < h.radius + 8) {
        car.surfaceOverride = 'gravel';
        if (Math.abs(car.speed) > 60) events.push({ type: 'dust', strength: 2, x: car.x, y: car.y });
      } else if (car.surfaceOverride === 'gravel') {
        car.surfaceOverride = null;
      }
      continue;
    }
    if (d > h.radius + 10) continue;
    if (h.kind === 'tyres') {
      if (car._tyreHitAt && now - car._tyreHitAt < 2.5) continue; // one hit per pass
      car._tyreHitAt = now;
      if (now < car.shieldUntil) {
        events.push({ type: 'shieldBlock', x: h.x, y: h.y });
      } else {
        car.speed *= 0.45;
        car.vx *= 0.45; car.vy *= 0.45;
        car.damage = Math.min(100, car.damage + 10);
        events.push({ type: 'tyreHit', x: h.x, y: h.y });
      }
    } else if (h.kind === 'oil') {
      if (now >= car.oilUntil) {
        car.oilUntil = now + 1.2;
        events.push({ type: 'oilSlide', x: car.x, y: car.y });
      }
    }
  }
  for (const p of world.pickups) {
    if (p.taken) {
      if (now >= p.respawnAt) p.taken = false;
      continue;
    }
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    if (Math.hypot(dx, dy) > PICKUP_RADIUS + 12) continue;
    p.taken = true;
    p.respawnAt = now + PICKUP_RESPAWN_SECONDS;
    if (p.kind === 'nitro') {
      car.nitroUntil = now + NITRO_SECONDS;
      events.push({ type: 'pickup', kind: 'nitro', x: p.x, y: p.y });
    } else if (p.kind === 'shield') {
      car.shieldUntil = now + SHIELD_SECONDS;
      events.push({ type: 'pickup', kind: 'shield', x: p.x, y: p.y });
    } else if (p.kind === 'repair') {
      car.damage = 0;
      events.push({ type: 'pickup', kind: 'repair', x: p.x, y: p.y });
    }
  }
  return events;
}


// ---- audio.js ----
// Sound, all synthesized with WebAudio — no audio files. Engine hum follows road
// speed, skid and sand are filtered noise, chimes and beeps are short sine
// blips, and the music is an original 16-step bass-and-lead loop. Nothing
// starts until the first user gesture (the browser autoplay rule).



function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc1: null,
    engineOsc2: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    skidFilter: null,
    sandGain: null,
    musicTimer: null,
    musicStep: 0,
    musicNextTime: 0,
    muted: false,
    musicOn: true,
    ready: false,
  };

  // Create the context and the always-on nodes, lazily on first gesture.
  audio.ensure = function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audio.ctx = ctx;
      audio.master = ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.55;
      audio.master.connect(ctx.destination);

      // Engine: two detuned sawtooths through a lowpass, pitch follows speed.
      audio.engineOsc1 = ctx.createOscillator();
      audio.engineOsc1.type = 'sawtooth';
      audio.engineOsc2 = ctx.createOscillator();
      audio.engineOsc2.type = 'sawtooth';
      audio.engineOsc2.detune.value = 9;
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      audio.engineOsc1.connect(engineFilter);
      audio.engineOsc2.connect(engineFilter);
      engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc1.frequency.value = 55;
      audio.engineOsc2.frequency.value = 55;
      audio.engineOsc1.start();
      audio.engineOsc2.start();

      // Skid and sand share one looping noise buffer through two filters.
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.skidSrc = ctx.createBufferSource();
      audio.skidSrc.buffer = buffer;
      audio.skidSrc.loop = true;
      audio.skidFilter = ctx.createBiquadFilter();
      audio.skidFilter.type = 'bandpass';
      audio.skidFilter.frequency.value = 1100;
      audio.skidFilter.Q.value = 0.8;
      audio.skidGain = ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skidSrc.connect(audio.skidFilter);
      audio.skidFilter.connect(audio.skidGain);
      audio.skidGain.connect(audio.master);
      audio.skidSrc.start();

      const sandSrc = ctx.createBufferSource();
      sandSrc.buffer = buffer;
      sandSrc.loop = true;
      sandSrc.playbackRate.value = 0.6;
      const sandFilter = ctx.createBiquadFilter();
      sandFilter.type = 'lowpass';
      sandFilter.frequency.value = 320;
      audio.sandGain = ctx.createGain();
      audio.sandGain.gain.value = 0;
      sandSrc.connect(sandFilter);
      sandFilter.connect(audio.sandGain);
      audio.sandGain.connect(audio.master);
      sandSrc.start();

      audio.ready = true;
    } catch {
      audio.ctx = null;
    }
  };

  audio.setMuted = function setMuted(muted) {
    audio.muted = muted;
    if (audio.master && audio.ctx) {
      audio.master.gain.setTargetAtTime(muted ? 0 : 0.55, audio.ctx.currentTime, 0.05);
    }
  };

  // Continuous engine/skid/sand levels, called every frame while racing.
  audio.engine = function engine(speedRatio, sliding, offTrack) {
    if (!audio.ready || audio.muted) return;
    const t = audio.ctx.currentTime;
    const freq = 52 + speedRatio * 165;
    audio.engineOsc1.frequency.setTargetAtTime(freq, t, 0.06);
    audio.engineOsc2.frequency.setTargetAtTime(freq * 1.005, t, 0.06);
    audio.engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.075, t, 0.1);
    audio.skidGain.gain.setTargetAtTime(sliding ? 0.11 : 0, t, 0.08);
    audio.sandGain.gain.setTargetAtTime(offTrack ? 0.09 : 0, t, 0.12);
  };

  audio.idle = function idle() {
    if (!audio.ready) return;
    const t = audio.ctx.currentTime;
    audio.engineGain.gain.setTargetAtTime(0, t, 0.1);
    audio.skidGain.gain.setTargetAtTime(0, t, 0.1);
    audio.sandGain.gain.setTargetAtTime(0, t, 0.1);
  };

  function blip(freq, dur, type, vol, when) {
    if (!audio.ready || audio.muted) return;
    const t = when || audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.2, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  audio.chime = function chime() {
    blip(880, 0.14, 'sine', 0.22);
    blip(1318, 0.22, 'sine', 0.18, audio.ctx ? audio.ctx.currentTime + 0.09 : 0);
  };
  audio.beep = function beep(high) {
    blip(high ? 1320 : 660, high ? 0.35 : 0.18, 'square', 0.14);
  };
  audio.thud = function thud() {
    if (!audio.ready || audio.muted) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.16);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + 0.25);
  };
  audio.pickup = function pickup() {
    blip(1046, 0.1, 'triangle', 0.2);
    blip(1568, 0.16, 'triangle', 0.16, audio.ctx ? audio.ctx.currentTime + 0.07 : 0);
  };
  audio.finish = function finish() {
    if (!audio.ready) return;
    const t = audio.ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.28, 'triangle', 0.2, t + i * 0.11));
  };

  // The music loop: a 16-step bass + lead pattern, scheduled ahead in slices.
  audio.startMusic = function startMusic() {
    if (!audio.ready || audio.musicTimer || !audio.musicOn) return;
    audio.musicStep = 0;
    audio.musicNextTime = audio.ctx.currentTime + 0.06;
    const stepDur = 60 / MUSIC_BPM / 4;
    audio.musicTimer = setInterval(() => {
      if (!audio.ctx) return;
      // Never let the schedule fall behind while muted or off: on unmute the
      // catch-up loop used to fire hundreds of past-dated oscillators at once.
      if (audio.musicNextTime < audio.ctx.currentTime) audio.musicNextTime = audio.ctx.currentTime + 0.06;
      if (audio.muted || !audio.musicOn) return;
      while (audio.musicNextTime < audio.ctx.currentTime + 0.12) {
        const step = audio.musicStep % 16;
        const bass = MUSIC_BASS[step];
        const lead = MUSIC_LEAD[step];
        if (bass) musicNote(midiToFreq(bass), audio.musicNextTime, stepDur * 0.95, 'triangle', 0.16);
        if (lead) musicNote(midiToFreq(lead), audio.musicNextTime, stepDur * 0.8, 'square', 0.045);
        audio.musicStep++;
        audio.musicNextTime += stepDur;
      }
    }, 30);
  };

  function musicNote(freq, when, dur, type, vol) {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  audio.stopMusic = function stopMusic() {
    if (audio.musicTimer) {
      clearInterval(audio.musicTimer);
      audio.musicTimer = null;
    }
  };

  audio.setMusicOn = function setMusicOn(on) {
    audio.musicOn = on;
    if (on) audio.startMusic();
    else audio.stopMusic();
  };

  return audio;
}


// ---- input.js ----
// Keyboard and mouse input: held keys, pressed-action edges, and canvas clicks
// translated into the game's 1280x720 logical coordinates. Arrow keys and space
// never scroll the page.

function createInput(canvas) {
  const input = {
    held: new Set(),
    pressedQueue: [],
    mouseX: 0,
    mouseY: 0,
    clickQueue: [],
    anyGesture: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'handbrake',
    KeyP: 'pause', Escape: 'pause',
    KeyM: 'mute', KeyR: 'restart', KeyT: 'autopilot',
    Enter: 'confirm', KeyQ: 'menu',
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    input.anyGesture = true;
    if (!e.repeat) {
      input.pressedQueue.push(action);
      input.held.add(action);
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.held.delete(action);
  });
  window.addEventListener('blur', () => input.held.clear());

  function toLogical(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.anyGesture = true;
    input.clickQueue.push({ x: p.x, y: p.y });
  });

  // Drain the pressed actions that arrived since the last frame.
  input.drainPressed = function drainPressed() {
    const out = input.pressedQueue;
    input.pressedQueue = [];
    return out;
  };
  input.drainClicks = function drainClicks() {
    const out = input.clickQueue;
    input.clickQueue = [];
    return out;
  };
  // The player car's drive input from held keys.
  input.driveInput = function driveInput() {
    return {
      throttle: input.held.has('up'),
      brake: input.held.has('down'),
      steer: (input.held.has('left') ? -1 : 0) + (input.held.has('right') ? 1 : 0),
      handbrake: input.held.has('handbrake'),
    };
  };
  return input;
}


// ---- render.js ----
// All canvas drawing: the desert, the canyon walls, the track ribbon with its
// dirt section and kerbs, the checkered finish line, the cars, the obstacles
// and pickups, the HUD with its minimap and standings board, and the countdown,
// pause and finish screens. The HUD is drawn on the canvas, never the DOM.






// roundRect exists in Chrome 99+; older browsers throw on it. Build the same
// rounded-rect path by hand when it is missing.
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
  const rad = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

// The mouse position in logical coordinates. The input object carries
// mouseX/mouseY; a staged shot passes a plain {x, y} — accept both.
function mousePos(mouse) {
  if (!mouse) return { x: -1, y: -1 };
  return {
    x: mouse.mouseX !== undefined ? mouse.mouseX : (mouse.x ?? -1),
    y: mouse.mouseY !== undefined ? mouse.mouseY : (mouse.y ?? -1),
  };
}

function pathThrough(ctx, samples) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

function strokeTrack(ctx, track, fromS, toS, width, style) {
  const count = track.count;
  const i0 = Math.floor(fromS / track.stepLen);
  const i1 = Math.ceil(toS / track.stepLen);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = i0; i <= i1; i++) {
    const s = track.samples[((i % count) + count) % count];
    if (i === i0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
}

function drawDesert(ctx, track, time) {
  // Sand floor with soft dune shading.
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  ctx.fillStyle = PALETTE.sandDark;
  for (let i = 0; i < 7; i++) {
    const y = 60 + i * 100;
    ctx.beginPath();
    ctx.ellipse(240 + i * 130, y, 300, 26, 0.06 * (i % 2 ? 1 : -1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.sandLight;
  for (let i = 0; i < 6; i++) {
    const y = 110 + i * 110;
    ctx.beginPath();
    ctx.ellipse(700 - i * 90, y, 260, 20, -0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  // Canyon walls: layered rock bands hugging the screen edges.
  ctx.fillStyle = PALETTE.rockDark;
  ctx.fillRect(0, 0, FIELD_W, 26);
  ctx.fillRect(0, FIELD_H - 26, FIELD_W, 26);
  ctx.fillRect(0, 0, 26, FIELD_H);
  ctx.fillRect(FIELD_W - 26, 0, 26, FIELD_H);
  ctx.fillStyle = PALETTE.rock;
  ctx.fillRect(0, 26, FIELD_W, 10);
  ctx.fillRect(0, FIELD_H - 36, FIELD_W, 10);
  ctx.fillRect(26, 0, 10, FIELD_H);
  ctx.fillRect(FIELD_W - 36, 0, 10, FIELD_H);
  ctx.fillStyle = PALETTE.rockLight;
  ctx.fillRect(0, 36, FIELD_W, 5);
  ctx.fillRect(0, FIELD_H - 41, FIELD_W, 5);

  drawDecorations(ctx, track);
}

function drawDecorations(ctx, track) {
  for (const d of track.decorations) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.scale(d.size, d.size);
    if (d.kind === 'cactus') {
      ctx.fillStyle = PALETTE.cactus;
      ctx.fillRect(-4, -18, 8, 26);
      ctx.fillRect(-13, -8, 7, 5);
      ctx.fillRect(-13, -8, 5, 12);
      ctx.fillRect(6, -12, 7, 5);
      ctx.fillRect(8, -12, 5, 14);
      ctx.fillStyle = PALETTE.cactusDark;
      ctx.fillRect(-1, -18, 2, 26);
    } else if (d.kind === 'rock') {
      ctx.fillStyle = PALETTE.rockGrey;
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-6, -10);
      ctx.lineTo(6, -12);
      ctx.lineTo(13, 4);
      ctx.lineTo(4, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.lineTo(6, -12);
      ctx.lineTo(2, -2);
      ctx.closePath();
      ctx.fill();
    } else if (d.kind === 'tyres') {
      ctx.fillStyle = PALETTE.tyre;
      for (const [ox, oy] of [[-9, -6], [9, -6], [0, 7]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a3a3e';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.tyre;
      }
    } else if (d.kind === 'pit') {
      // A small pit building near the start line, on the infield side.
      ctx.fillStyle = '#7a4a30';
      ctx.fillRect(-46, -22, 92, 44);
      ctx.fillStyle = '#a85f3c';
      ctx.fillRect(-46, -22, 92, 10);
      ctx.fillStyle = '#2c2c30';
      ctx.fillRect(-34, -6, 20, 16);
      ctx.fillRect(14, -6, 20, 16);
      ctx.fillStyle = '#f6ead0';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PIT', 0, 4);
    }
    ctx.restore();
  }
}

function drawTrack(ctx, track, now) {
  // Edge lines first, then the ribbon, so the edges read as pale borders.
  strokeTrack(ctx, track, 0, track.totalLength, 114, PALETTE.edgeLine);
  strokeTrack(ctx, track, 0, track.totalLength, 104, PALETTE.asphalt);
  // The dirt section: a third surface, part of the track itself.
  strokeTrack(ctx, track, DIRT_START * track.totalLength, DIRT_END * track.totalLength, 104, PALETTE.dirt);
  strokeTrack(ctx, track, DIRT_START * track.totalLength, DIRT_END * track.totalLength, 96, PALETTE.dirtDark);
  // Centre dashes on the asphalt only.
  ctx.setLineDash([26, 30]);
  strokeTrack(ctx, track, 0, DIRT_START * track.totalLength, 3, PALETTE.centreDash);
  strokeTrack(ctx, track, DIRT_END * track.totalLength, track.totalLength, 3, PALETTE.centreDash);
  ctx.setLineDash([]);
  // Red-white kerbs on the outside of the tightest corners.
  for (const z of track.kerbZones) {
    const i0 = Math.floor(z.from / track.stepLen);
    const i1 = Math.floor(z.to / track.stepLen);
    for (let i = i0; i <= i1; i += 2) {
      const s = track.samples[i % track.count];
      const side = s.curvature >= 0 ? 1 : -1; // outside of the corner
      const ex = s.x + s.nx * side * 56;
      const ey = s.y + s.ny * side * 56;
      ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(s.angle);
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
  }
  drawFinishLine(ctx, track);
}

function drawFinishLine(ctx, track) {
  const s = track.samples[0];
  const size = 9;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let row = -1; row <= 0; row++) {
    for (let col = -6; col < 6; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? PALETTE.finishWhite : PALETTE.finishBlack;
      ctx.fillRect(col * size, row * size, size, size);
    }
  }
  ctx.restore();
  // Start-line banner posts.
  ctx.fillStyle = '#2c2c30';
  ctx.fillRect(s.x - s.ny * 60 - 3, s.y + s.nx * 60 - 3, 6, 6);
  ctx.fillRect(s.x + s.ny * 60 - 3, s.y - s.nx * 60 - 3, 6, 6);
}

// ---- obstacles and pickups -------------------------------------------------

function drawHazards(ctx, world, now) {
  for (const h of world.hazards) {
    if (h.kind === 'tyres') {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.fillStyle = PALETTE.tyre;
      for (const [ox, oy] of [[-11, 0], [11, 0], [0, -11], [0, 11]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c23b2e';
        ctx.beginPath();
        ctx.arc(ox, oy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.tyre;
      }
      ctx.restore();
    } else if (h.kind === 'oil') {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.fillStyle = 'rgba(18, 16, 22, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 90, 200, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-6, -3, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (h.kind === 'gravel') {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.fillStyle = 'rgba(122, 94, 58, 0.9)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8d8578';
      for (let i = 0; i < 8; i++) {
        const a = i * 0.8;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 18, Math.sin(a) * 11, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  for (const p of world.pickups) {
    if (p.taken) continue;
    const bob = Math.sin(now * 3 + p.s) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    const pulse = 1 + Math.sin(now * 4 + p.s) * 0.08;
    ctx.scale(pulse, pulse);
    if (p.kind === 'nitro') {
      ctx.fillStyle = '#ff7a1a';
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Lightning bolt.
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.moveTo(3, -11);
      ctx.lineTo(-6, 2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-3, 11);
      ctx.lineTo(7, -2);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'shield') {
      ctx.fillStyle = '#1a7aff';
      ctx.strokeStyle = '#d6ecff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d6ecff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1fae59';
      ctx.strokeStyle = '#dcffe9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wrench cross.
      ctx.strokeStyle = '#dcffe9';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -7);
      ctx.lineTo(7, 7);
      ctx.moveTo(7, -7);
      ctx.lineTo(-7, 7);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---- cars ------------------------------------------------------------------

function drawCarShape(ctx, car, now) {
  const body = car.color;
  const stripe = car.stripe;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(1, 3, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels: front pair steers with the car.
  ctx.fillStyle = '#141416';
  const steer = car.steerVisual * 0.35;
  for (const [wx, wy, front] of [[11, -11, true], [11, 11, true], [-11, -11, false], [-11, 11, false]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(steer);
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  // Body by silhouette.
  ctx.fillStyle = body;
  if (car.shape === 'coupe') {
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(12, -9);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-17, -6);
    ctx.lineTo(-17, 6);
    ctx.lineTo(-12, 10);
    ctx.lineTo(12, 9);
    ctx.closePath();
    ctx.fill();
  } else if (car.shape === 'hatch') {
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(10, -10);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-13, 10);
    ctx.lineTo(10, 10);
    ctx.closePath();
    ctx.fill();
  } else if (car.shape === 'pickup') {
    ctx.fillRect(-18, -10, 36, 20);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-17, -8, 12, 16); // flat bed
    ctx.fillStyle = body;
    ctx.fillRect(2, -9, 10, 18); // cab
  } else {
    // Rally: long body with a roof stripe and a rear spoiler.
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(13, -9);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-17, -7);
    ctx.lineTo(-17, 7);
    ctx.lineTo(-13, 10);
    ctx.lineTo(13, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = stripe;
    ctx.fillRect(-6, -3, 20, 6);
    ctx.fillStyle = body;
    ctx.fillRect(-19, -11, 4, 22); // spoiler
  }
  // Windshield and roof.
  ctx.fillStyle = 'rgba(20, 24, 34, 0.85)';
  ctx.fillRect(2, -7, 7, 14);
  // Headlights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(16, -8, 3, 4);
  ctx.fillRect(16, 4, 3, 4);
  // Nitro flame while boosting.
  if (now < car.nitroUntil) {
    ctx.fillStyle = 'rgba(255, 140, 40, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-19, -5);
    ctx.lineTo(-30 - Math.random() * 8, 0);
    ctx.lineTo(-19, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Name tag above the car, in its colour.
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(car.name, car.x + 1, car.y - 23);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(car.name, car.x, car.y - 24);
  // Shield ring while protected.
  if (now < car.shieldUntil) {
    ctx.strokeStyle = 'rgba(90, 170, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawCars(ctx, cars, now) {
  // Rivals first so the player draws on top.
  const ordered = [...cars].sort((a, b) => (a.name === 'DUSTLINE' ? 1 : 0) - (b.name === 'DUSTLINE' ? 1 : 0));
  for (const car of ordered) drawCarShape(ctx, car, now);
}

// ---- HUD -------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
}

function drawHud(ctx, race, save, now) {
  const player = race.player;
  ctx.textAlign = 'left';
  // Top-left: lap counter and current lap time.
  panel(ctx, 14, 12, 150, 58);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`LAP ${Math.min(race.playerLap, race.totalLaps)}/${race.totalLaps}`, 26, 40);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(formatTime(race.raceTime - race.lapStartTime), 26, 60);

  // Top-centre: speed.
  panel(ctx, FIELD_W / 2 - 80, 12, 160, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(String(displayKmh(player)), FIELD_W / 2, 42);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText('km/h', FIELD_W / 2, 60);
  ctx.textAlign = 'left';

  // Top-right: position and race time.
  panel(ctx, FIELD_W - 164, 12, 150, 58);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`P${race.position}/4`, FIELD_W - 152, 40);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(formatTime(race.raceTime), FIELD_W - 152, 60);

  // Bottom-left: best lap (saved) and this race's best.
  panel(ctx, 14, FIELD_H - 62, 210, 48);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '13px sans-serif';
  ctx.fillText(`BEST LAP  ${formatTime(save.bestLap)}`, 26, FIELD_H - 42);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(`RACE BEST  ${formatTime(race.bestLapThisRace)}`, 26, FIELD_H - 24);

  // Active effects under the speed readout: nitro timer, shield, damage.
  const cy = 84;
  ctx.textAlign = 'center';
  if (now < player.nitroUntil) {
    const left = player.nitroUntil - now;
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`NITRO ${left.toFixed(1)}s`, FIELD_W / 2, cy);
  } else if (now < player.shieldUntil) {
    ctx.fillStyle = '#5aaaff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('SHIELD', FIELD_W / 2, cy);
  }
  if (player.damage > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(FIELD_W / 2 - 50, cy + 8, 100, 7);
    ctx.fillStyle = player.damage > 60 ? '#e0483c' : '#ffb347';
    // The bar IS the damage: it fills as damage grows, it does not drain.
    ctx.fillRect(FIELD_W / 2 - 50, cy + 8, 100 * (player.damage / 100), 7);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '11px sans-serif';
    ctx.fillText(`DAMAGE ${Math.round(player.damage)}%`, FIELD_W / 2, cy + 30);
  }
  ctx.textAlign = 'left';

  drawStandings(ctx, race);
  drawMinimap(ctx, race);

  // Checkpoint flash and wrong-way warning, centre screen.
  if (race.flash && now < race.flash.until) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(race.flash.text, FIELD_W / 2 + 2, 182);
    ctx.fillStyle = PALETTE.titleGold;
    ctx.fillText(race.flash.text, FIELD_W / 2, 180);
    ctx.textAlign = 'left';
  }
  if (race.wrongWay) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = '#ff5340';
    ctx.fillText('WRONG WAY!', FIELD_W / 2, 240);
    ctx.textAlign = 'left';
  }
  // Autopilot badge, only once the race is running.
  if (race.autopilot && race.state === 'racing') {
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('AUTOPILOT ON  (T to take over)', FIELD_W - 16, FIELD_H - 130);
    ctx.textAlign = 'left';
  }
}

function drawStandings(ctx, race) {
  const x = 530;
  const y = 296;
  const w = 220;
  const h = 34 + race.standings.length * 24;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('STANDINGS', x + 12, y + 22);
  race.standings.forEach((s, i) => {
    const rowY = y + 30 + i * 24 + 14;
    ctx.fillStyle = s.color;
    ctx.fillRect(x + 12, rowY - 10, 12, 12);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '13px sans-serif';
    const gap = s.position === 1 ? 'LEADER' : s.finished ? 'FINISHED' : `+${(s.gap / 10).toFixed(0)}m`;
    ctx.fillText(`${s.position}. ${s.name}`, x + 30, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.fillText(gap, x + w - 12, rowY);
    ctx.textAlign = 'left';
  });
}

function drawMinimap(ctx, race) {
  const w = 190;
  const h = 104;
  const x = FIELD_W - w - 14;
  const y = FIELD_H - h - 14;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('TRACK', x + 8, y + 15);
  // Scale the track into the box.
  const pad = 12;
  const sx = (w - pad * 2) / FIELD_W;
  const sy = (h - 22 - pad) / FIELD_H;
  const scale = Math.min(sx, sy);
  const ox = x + (w - FIELD_W * scale) / 2;
  const oy = y + 18 + (h - 18 - FIELD_H * scale) / 2;
  ctx.strokeStyle = '#c9c2b2';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const samples = race.track.samples;
  ctx.moveTo(ox + samples[0].x * scale, oy + samples[0].y * scale);
  for (let i = 4; i < samples.length; i += 4) ctx.lineTo(ox + samples[i].x * scale, oy + samples[i].y * scale);
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.name === 'DUSTLINE' ? '#ffffff' : car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.name === 'DUSTLINE' ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.name === 'DUSTLINE') {
      ctx.strokeStyle = '#7b5cff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ox + car.x * scale, oy + car.y * scale, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// Speed streaks at the screen edges when flat out.
function drawSpeedStreaks(ctx, speedRatio, now) {
  if (speedRatio < 0.82) return;
  const a = (speedRatio - 0.82) * 2.2;
  ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.5, a)})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const yy = ((now * 900 + i * 97) % 760);
    const len = 30 + speedRatio * 50;
    ctx.beginPath();
    ctx.moveTo(4, yy);
    ctx.lineTo(4 + len, yy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(FIELD_W - 4, (yy + 340) % 760);
    ctx.lineTo(FIELD_W - 4 - len, (yy + 340) % 760);
    ctx.stroke();
  }
}

// ---- screens -----------------------------------------------------------------

function drawButton(ctx, rect, label, hover) {
  ctx.fillStyle = hover ? '#ffb347' : 'rgba(20, 16, 12, 0.78)';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = hover ? '#fff3d6' : '#8a7a5c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = hover ? '#1c1408' : PALETTE.hudText;
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 6);
  ctx.textAlign = 'left';
}

function hitButton(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function drawCountdown(ctx, race) {
  const t = race.countdownT;
  const lit = t < 1 ? 1 : t < 2 ? 2 : t < 3 ? 3 : 0;
  const cx = FIELD_W / 2;
  const cy = 250;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, cx - 110, cy - 34, 220, 68, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const lx = cx - 64 + i * 64;
    const on = lit > i;
    ctx.fillStyle = on ? '#ff2e1f' : '#3a1512';
    ctx.beginPath();
    ctx.arc(lx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.fillStyle = 'rgba(255, 80, 60, 0.5)';
      ctx.beginPath();
      ctx.arc(lx, cy, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// "GO!" at the release itself — drawn over the first half second of the race
// (main.js), never during the countdown, where it showed 0.2 s early.
function drawGo(ctx) {
  const cx = FIELD_W / 2;
  const cy = 250;
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillStyle = '#7dff5e';
  ctx.fillText('GO!', cx, cy + 110);
  ctx.textAlign = 'left';
}

function drawPaused(ctx, buttons, mouse) {
  ctx.fillStyle = 'rgba(10, 8, 6, 0.62)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.titleGold;
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('PAUSED', FIELD_W / 2, 190);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '16px sans-serif';
  ctx.fillText('Arrows / WASD drive  •  Space drift  •  P resume  •  R restart  •  M mute  •  T autopilot', FIELD_W / 2, 230);
  ctx.textAlign = 'left';
  const mp = mousePos(mouse);
  for (const b of buttons) drawButton(ctx, b.rect, b.label, hitButton(b.rect, mp.x, mp.y));
}

function drawFinish(ctx, race, save, buttons, mouse) {
  ctx.fillStyle = 'rgba(10, 8, 6, 0.66)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  const px = FIELD_W / 2 - 260;
  const py = 96;
  panel(ctx, px, py, 520, 430);
  ctx.textAlign = 'center';
  const pos = race.finalPosition || race.position;
  ctx.fillStyle = PALETTE.titleGold;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`FINISH — P${pos}/4`, FIELD_W / 2, py + 52);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '17px sans-serif';
  ctx.fillText(`TOTAL TIME  ${formatTime(race.playerTotalTime)}`, FIELD_W / 2, py + 88);
  ctx.fillText(`BEST LAP  ${formatTime(race.bestLapThisRace)}   •   SAVED BEST  ${formatTime(save.bestLap)}`, FIELD_W / 2, py + 114);
  // Results table: every finisher in order, then any car still racing.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText('POS', px + 26, py + 150);
  ctx.fillText('DRIVER', px + 90, py + 150);
  ctx.fillText('TOTAL', px + 250, py + 150);
  ctx.fillText('BEST LAP', px + 370, py + 150);
  const finished = [...race.finishedCars].sort((a, b) => a.totalTime - b.totalTime);
  const finishedNames = new Set(finished.map((f) => f.name));
  const stillRacing = race.cars
    .filter((c) => !finishedNames.has(c.name))
    .map((c) => ({ name: c.name, totalTime: null, lapTimes: [] }));
  const rows = [...finished, ...stillRacing];
  rows.forEach((f, i) => {
    const y = py + 178 + i * 28;
    const isPlayer = f.name === 'DUSTLINE';
    ctx.fillStyle = isPlayer ? PALETTE.titleGold : PALETTE.hudText;
    ctx.font = (isPlayer ? 'bold ' : '') + '15px sans-serif';
    ctx.fillText(`${i + 1}`, px + 26, y);
    ctx.fillText(f.name, px + 90, y);
    ctx.fillText(formatTime(f.totalTime), px + 250, y);
    const best = f.lapTimes && f.lapTimes.length ? Math.min(...f.lapTimes) : null;
    ctx.fillText(formatTime(best), px + 370, y);
  });
  // The player's lap times. Two rows of three at most, so five laps still
  // fit inside the 520 px panel instead of running past its right edge.
  const lapsY = py + 178 + rows.length * 28 + 22;
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('YOUR LAPS', px + 26, lapsY);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px sans-serif';
  const lapStrs = race.lapTimes.map((t) => formatTime(t));
  ctx.fillText(lapStrs.slice(0, 3).join('    '), px + 120, lapsY);
  if (lapStrs.length > 3) ctx.fillText(lapStrs.slice(3).join('    '), px + 120, lapsY + 20);
  ctx.textAlign = 'left';
  const mp = mousePos(mouse);
  for (const b of buttons) drawButton(ctx, b.rect, b.label, hitButton(b.rect, mp.x, mp.y));
}


// ---- menu.js ----
// The title menu: Start, Demo, and the player-changeable settings the brief
// requires — difficulty and lap count — plus the music toggle and the saved
// best lap. Keyboard navigable (Up/Down, Left/Right, Enter) and clickable.





function createMenu(save) {
  return {
    selected: 0,
    idleTime: 0,
    buttons: [],
  };
}

function menuButtons(save) {
  const settings = save.settings;
  const cx = FIELD_W / 2 - 170;
  const y0 = 330;
  const step = 56;
  return [
    { id: 'start', label: 'START RACE', rect: { x: cx, y: y0, w: 340, h: 44 } },
    { id: 'demo', label: 'DEMO — AUTOPILOT RACE  (T)', rect: { x: cx, y: y0 + step, w: 340, h: 44 } },
    { id: 'difficulty', label: `DIFFICULTY: ${DIFFICULTIES[settings.difficulty].label}`, rect: { x: cx, y: y0 + step * 2, w: 340, h: 44 } },
    { id: 'laps', label: `LAPS: ${settings.laps}`, rect: { x: cx, y: y0 + step * 3, w: 340, h: 44 } },
    { id: 'music', label: `MUSIC: ${settings.music ? 'ON' : 'OFF'}`, rect: { x: cx, y: y0 + step * 4, w: 340, h: 44 } },
  ];
}

// Handle one frame of menu input. Returns an action: 'start', 'demo', or null.
// Clicks and keys both work; Left/Right cycle the setting under the cursor.
function updateMenu(menu, save, input, dt) {
  menu.idleTime += dt;
  const buttons = menuButtons(save);
  menu.buttons = buttons;
  const pressed = input.drainPressed();
  for (const action of pressed) {
    menu.idleTime = 0;
    if (action === 'up') menu.selected = (menu.selected - 1 + buttons.length) % buttons.length;
    if (action === 'down') menu.selected = (menu.selected + 1) % buttons.length;
    if (action === 'left' || action === 'right') {
      const dir = action === 'right' ? 1 : -1;
      cycleSetting(menu, save, buttons[menu.selected].id, dir);
    }
    if (action === 'confirm') return activate(menu, save, buttons[menu.selected].id);
    if (action === 'autopilot') return 'demo';
  }
  for (const click of input.drainClicks()) {
    menu.idleTime = 0;
    const idx = buttons.findIndex((b) => hitButton(b.rect, click.x, click.y));
    if (idx === -1) continue;
    menu.selected = idx;
    return activate(menu, save, buttons[idx].id);
  }
  return null;
}

function cycleSetting(menu, save, id, dir) {
  if (id === 'difficulty') {
    const n = DIFFICULTIES.length;
    save.settings.difficulty = (save.settings.difficulty + dir + n) % n;
  } else if (id === 'laps') {
    const i = LAP_CHOICES.indexOf(save.settings.laps);
    save.settings.laps = LAP_CHOICES[(i + dir + LAP_CHOICES.length) % LAP_CHOICES.length];
  } else if (id === 'music') {
    save.settings.music = !save.settings.music;
  }
}

function activate(menu, save, id) {
  if (id === 'start') return 'start';
  if (id === 'demo') return 'demo';
  cycleSetting(menu, save, id, 1);
  return null;
}

function drawMenu(ctx, menu, save, input, time) {
  // Title block.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.titleRust;
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText('DUSTLINE', FIELD_W / 2 + 3, 133);
  ctx.fillStyle = PALETTE.titleGold;
  ctx.fillText('DUSTLINE', FIELD_W / 2, 130);
  ctx.fillStyle = PALETTE.titleRust;
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText('RUSH', FIELD_W / 2 + 3, 203);
  ctx.fillStyle = '#fff3d6';
  ctx.fillText('RUSH', FIELD_W / 2, 200);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '17px sans-serif';
  ctx.fillText('A desert-canyon circuit racer — 4 cars, hairpins, dust and nitro.', FIELD_W / 2, 240);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  const best = save.bestLap === null ? 'No lap saved yet — go set one!' : `BEST LAP  ${formatTime(save.bestLap)}`;
  ctx.fillText(best, FIELD_W / 2, 268);
  if (save.lapHistory.length > 0) {
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`RECENT LAPS  ${save.lapHistory.slice(0, 4).map(formatTime).join('  •  ')}`, FIELD_W / 2, 292);
  }
  ctx.textAlign = 'left';

  const buttons = menuButtons(save);
  menu.buttons = buttons;
  buttons.forEach((b, i) => {
    const hover = i === menu.selected || hitButton(b.rect, input.mouseX, input.mouseY);
    drawButton(ctx, b.rect, b.label, hover);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px sans-serif';
  ctx.fillText('Arrows / WASD drive  •  Space drift  •  P pause  •  R restart  •  M mute  •  T autopilot  •  Enter start', FIELD_W / 2, 660);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText('Pickups: Nitro (3s boost)  •  Shield  •  Repair     Hazards: tyre walls, oil slicks, gravel traps', FIELD_W / 2, 686);
  ctx.textAlign = 'left';
}


// ---- race.js ----
// Race state: the grid, laps, checkpoints in order, positions, timers and the
// race events the screens and the sound engine react to. A lap counts only
// after all eight checkpoint gates have been crossed in order, then the
// checkered finish gate — cutting across the infield cannot skip a gate.







function createRace(track, settings, seed) {
  const difficulty = DIFFICULTIES[settings.difficulty] || DIFFICULTIES[1];
  const totalLaps = settings.laps || 3;

  // Standing grid on the bottom straight, staggered two by two, player at the back.
  const grid = [];
  const startS = track.totalLength;
  const slots = [
    { s: startS - 30, offset: -26, car: RIVAL_TUNINGS[0] },
    { s: startS - 30, offset: 26, car: RIVAL_TUNINGS[1] },
    { s: startS - 95, offset: -26, car: RIVAL_TUNINGS[2] },
    { s: startS - 95, offset: 26, car: PLAYER_TUNING },
  ];
  for (const slot of slots) {
    const p = pointAt(track, slot.s);
    const car = createCar(slot.car, p.x + p.nx * slot.offset, p.y + p.ny * slot.offset, p.angle);
    car.s = slot.s - track.totalLength; // just behind the line: negative progress
    car.prevS = car.s;
    car.sampleIndex = Math.floor((slot.s % track.totalLength) / track.stepLen);
    grid.push(car);
  }
  const player = grid[3];
  const rivals = [grid[0], grid[1], grid[2]];

  const race = {
    track,
    settings,
    difficulty,
    totalLaps,
    cars: grid,
    player,
    rivals,
    obstacles: createObstacles(track),
    state: 'countdown', // countdown | racing | finished
    countdownT: 0,
    raceTime: 0,
    lapStartTime: 0,
    lapTimes: [],
    bestLapThisRace: null,
    checkpointIndex: 0, // checkpoints the player has passed this lap, in order
    playerLap: 1,
    lapsDone: [0, 0, 0, 0],
    progress: [0, 0, 0, 0],
    position: 4,
    finalPosition: null, // frozen when the player finishes
    standings: [],
    wrongWay: false,
    wrongWayTimer: 0,
    lastS: player.s,
    wrongWayWatch: 0,
    finishedCars: [], // {name, totalTime, lapTimes} in finish order
    rivalLapStart: [0, 0, 0], // race clock when each rival started its current lap
    rivalLapTimes: [[], [], []], // each rival's lap times, in order
    playerFinished: false,
    playerTotalTime: null,
    flash: null, // checkpoint flash text + expiry
    events: [], // drained by main.js each step
    autopilot: false,
    demo: false,
    seed,
  };
  // Standings from the grid, so the countdown already shows all four cars.
  for (let i = 0; i < 4; i++) race.progress[i] = carProgress(race, i);
  race.standings = raceStandings(race);
  race.position = race.standings.find((s) => s.index === 3).position;
  return race;
}

// Total progress along the race: car.s is continuous and grows past one lap's
// length each lap, so it already is the progress (negative on the grid).
function carProgress(race, i) {
  return race.cars[i].s;
}

function raceStandings(race) {
  const order = [0, 1, 2, 3].sort((a, b) => race.progress[b] - race.progress[a]);
  return order.map((i, pos) => ({
    index: i,
    name: race.cars[i].name,
    color: race.cars[i].color,
    position: pos + 1,
    lap: race.lapsDone[i] + 1,
    gap: pos === 0 ? 0 : race.progress[order[0]] - race.progress[i],
    finished: race.finishedCars.some((f) => f.name === race.cars[i].name),
  }));
}

// A checkpoint gate is a segment across the track, perpendicular to the
// centreline at the checkpoint. A lap counts only when the car physically
// crosses each gate's segment in the forward direction — proximity to the
// point is not enough, so cutting across the infield cannot skip a gate.
function gateEnds(x, y, angle) {
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  return { x1: x - nx * 58, y1: y - ny * 58, x2: x + nx * 58, y2: y + ny * 58, tx: Math.cos(angle), ty: Math.sin(angle) };
}

function orient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const o1 = orient(ax, ay, bx, by, cx, cy);
  const o2 = orient(ax, ay, bx, by, dx, dy);
  const o3 = orient(cx, cy, dx, dy, ax, ay);
  const o4 = orient(cx, cy, dx, dy, bx, by);
  return ((o1 > 0) !== (o2 > 0)) && ((o3 > 0) !== (o4 > 0));
}

// Did the car's movement this step cross the gate, in the forward direction?
function crossedGate(prevX, prevY, x, y, gate) {
  if (!segmentsCross(prevX, prevY, x, y, gate.x1, gate.y1, gate.x2, gate.y2)) return false;
  const mx = x - prevX;
  const my = y - prevY;
  return mx * gate.tx + my * gate.ty > 0;
}

function pushEvent(race, ev) {
  race.events.push(ev);
}

// One fixed step of the race. `playerDrive` is the keyboard input for the
// player car (ignored while the autopilot drives). Returns nothing; events
// accumulate on race.events for the main loop to drain.
function stepRace(race, playerDrive, dt) {
  if (race.state === 'countdown') {
    race.countdownT += dt;
    if (race.countdownT >= 3.2) {
      race.state = 'racing';
      race.raceTime = 0;
      race.lapStartTime = 0;
      pushEvent(race, { type: 'go' });
    }
    return;
  }
  if (race.state !== 'racing') return;
  race.raceTime += dt;
  const now = race.raceTime;
  const track = race.track;

  // Player: keyboard, or the autopilot when it is switched on. The autopilot
  // runs its own line (offset 14) so it does not sit on BRICK's bumper.
  const playerInput = race.autopilot
    ? driveLine(race.player, track, dt, { offset: 14, wobble: 0, aggression: 1.1, topSpeedMul: 1, hazards: race.obstacles.hazards }, now)
    : playerDrive;
  const playerEvents = stepCar(race.player, playerInput, dt, track, now);
  for (const e of playerEvents) pushEvent(race, { ...e, car: 'player' });
  for (const e of checkCarHazards(race.player, race.obstacles, now)) pushEvent(race, { ...e, car: 'player' });

  // Rivals: each follows its own line, with catch-up against the leader.
  const leaderProgress = Math.max(...race.cars.map((_, i) => carProgress(race, i)));
  race.rivals.forEach((rival, ri) => {
    const tuning = RIVAL_TUNINGS[ri];
    const catchUp = race.playerFinished ? 1 : catchUpMultiplier(carProgress(race, ri), leaderProgress);
    const drive = driveLine(rival, track, dt, {
      offset: tuning.offset,
      wobble: tuning.wobble,
      phase: ri * 2.1,
      aggression: race.difficulty.aiAggression,
      topSpeedMul: race.difficulty.aiSpeed * catchUp,
      hazards: race.obstacles.hazards,
    }, now);
    const evs = stepCar(rival, drive, dt, track, now);
    for (const e of evs) pushEvent(race, { ...e, car: 'rival' });
    for (const e of checkCarHazards(rival, race.obstacles, now)) pushEvent(race, { ...e, car: 'rival' });
  });

  // Car-to-car bumps.
  for (let i = 0; i < race.cars.length; i++) {
    for (let j = i + 1; j < race.cars.length; j++) {
      const bump = bumpCars(race.cars[i], race.cars[j], now);
      // The player is index 3: only a bump involving the player shakes the
      // screen or thuds; a bump between two rivals is positional only.
      if (bump) pushEvent(race, { ...bump, car: (i === 3 || j === 3) ? 'player' : 'rival' });
    }
  }

  // Player checkpoints, in order, then the finish gate: the car's movement
  // segment must cross each gate's segment, forward, to count.
  const player = race.player;
  const prevX = race._prevPlayerX ?? player.x;
  const prevY = race._prevPlayerY ?? player.y;
  race._prevPlayerX = player.x;
  race._prevPlayerY = player.y;
  const cps = track.checkpoints;
  if (!race.playerFinished && race.checkpointIndex < cps.length) {
    const cp = cps[race.checkpointIndex];
    if (crossedGate(prevX, prevY, player.x, player.y, gateEnds(cp.x, cp.y, cp.angle))) {
      race.checkpointIndex++;
      race.flash = { text: `SECTOR ${race.checkpointIndex}`, until: now + 0.9 };
      pushEvent(race, { type: 'checkpoint' });
    }
  } else if (!race.playerFinished) {
    const start = track.start;
    if (crossedGate(prevX, prevY, player.x, player.y, gateEnds(start.x, start.y, start.angle))) {
      finishLap(race);
    }
  }

  // Rivals complete laps when their continuous distance crosses a whole lap.
  race.rivals.forEach((rival, ri) => {
    const idx = ri;
    const done = Math.max(0, Math.floor(rival.s / track.totalLength));
    if (done > race.lapsDone[idx]) {
      // Record the lap just completed, like the player's lap times.
      const lapTime = now - race.rivalLapStart[idx];
      race.rivalLapStart[idx] = now;
      race.rivalLapTimes[idx].push(lapTime);
      race.lapsDone[idx] = done;
      if (done >= race.totalLaps && !race.finishedCars.some((f) => f.name === rival.name)) {
        race.finishedCars.push({ name: rival.name, totalTime: now, lapTimes: [...race.rivalLapTimes[idx]] });
        pushEvent(race, { type: 'rivalFinish', name: rival.name });
      }
    }
  });

  // Positions and standings, from total progress.
  for (let i = 0; i < 4; i++) race.progress[i] = carProgress(race, i);
  race.standings = raceStandings(race);
  race.position = race.standings.find((s) => s.index === 3).position;

  // Wrong-way warning: progress falling for a sustained moment.
  if (player.s < race.lastS - 0.5) race.wrongWayWatch += dt;
  else race.wrongWayWatch = Math.max(0, race.wrongWayWatch - dt * 2);
  race.lastS = player.s;
  const wasWrong = race.wrongWay;
  race.wrongWay = race.wrongWayWatch > 1.2 && Math.abs(player.speed) > 40;
  if (race.wrongWay && !wasWrong) pushEvent(race, { type: 'wrongWay' });

  // The race ends for the player at the finish; rivals keep circulating.
  if (race.playerFinished && race.finishedCars.length >= 1) {
    // Wait until every car has finished, or 20 seconds, then show results.
    const allDone = race.finishedCars.length === 4;
    if (allDone || now - race.playerTotalTime > 20) {
      race.state = 'finished';
      pushEvent(race, { type: 'raceOver' });
    }
  }
}

function finishLap(race) {
  if (race.playerFinished) return;
  const now = race.raceTime;
  const lapTime = now - race.lapStartTime;
  race.lapStartTime = now;
  race.lapTimes.push(lapTime);
  if (race.bestLapThisRace === null || lapTime < race.bestLapThisRace) race.bestLapThisRace = lapTime;
  race.checkpointIndex = 0;
  race.lapsDone[3]++;
  race.playerLap = race.lapsDone[3] + 1;
  race.flash = { text: `LAP ${race.lapsDone[3]} — ${lapTime.toFixed(3)}s`, until: now + 1.4 };
  pushEvent(race, { type: 'lap', lapTime, lap: race.lapsDone[3] });
  if (race.lapsDone[3] >= race.totalLaps) {
    race.playerFinished = true;
    race.playerTotalTime = now;
    // The finishing position is frozen here: cars that finish later cannot
    // move the player in the standings after the flag falls.
    race.finalPosition = race.finishedCars.length + 1;
    race.finishedCars.push({ name: race.player.name, totalTime: now, lapTimes: [...race.lapTimes] });
    pushEvent(race, { type: 'playerFinish', totalTime: now });
    // If the rivals are already done, or nobody else can finish in time, the
    // results screen follows on the next step.
    if (race.finishedCars.length === 4) {
      race.state = 'finished';
      pushEvent(race, { type: 'raceOver' });
    }
  }
}


// ---- shots.js ----
// Screenshot staging: plays the real rules forward from a fresh world with a
// fixed seed and the autopilot driving, so each screenshot is what a real race
// looks like — and the same seed always gives the same frame. Called once when
// the page loads with ?shot=<scene>&seed=<n>; it paints the scene twice and
// sets window.__shotReady, which the screenshot tool waits for.






function freshWorld(seed) {
  const track = buildTrack(seed);
  const save = loadSave();
  const race = createRace(track, { difficulty: 1, laps: 3, music: false, muted: true }, seed);
  race.autopilot = true;
  const particles = createParticles();
  return { track, race, save, particles };
}

// One staging step: advance the race and turn its events into visible particles
// and skid marks, exactly as the live loop does.
function stepStaging(world, dt) {
  const { race, particles, track } = world;
  const before = { x: race.player.x, y: race.player.y, heading: race.player.heading };
  stepRace(race, { throttle: false, brake: false, steer: 0, handbrake: false }, dt);
  for (const ev of race.events.splice(0)) {
    if (ev.type === 'dust') spawnDust(particles, ev.x, ev.y, ev.strength || 1);
    if (ev.type === 'scrape' || ev.type === 'tyreHit') spawnSparks(particles, ev.x, ev.y, 12);
    if (ev.type === 'pickup') spawnSparks(particles, ev.x, ev.y, 8);
  }
  const p = race.player;
  if (p.sliding && Math.abs(p.speed) > 90) {
    const bx = p.x - Math.cos(p.heading) * 14;
    const by = p.y - Math.sin(p.heading) * 14;
    const px = before.x - Math.cos(before.heading) * 14;
    const py = before.y - Math.sin(before.heading) * 14;
    addSkid(particles, px, py, bx, by);
  }
  updateParticles(particles, dt);
}

function runUntil(world, predicate, maxSteps) {
  const dt = 1 / 60;
  for (let i = 0; i < maxSteps; i++) {
    stepStaging(world, dt);
    if (predicate(world)) return true;
  }
  return false;
}

// Build the staged world for a scene. Returns {world, screen} where screen is
// the screen the renderer should paint ('race', 'countdown' or 'finish').
function stageShot(scene, seed) {
  const world = freshWorld(seed);
  const { race, track } = world;
  const dt = 1 / 60;

  if (scene === 'start') {
    // Countdown with two red lights lit, cars on the grid.
    race.state = 'countdown';
    race.countdownT = 2.2;
    return { world, screen: 'countdown' };
  }

  if (scene === 'drift') {
    // Drive to the left hairpin (fraction ~0.897), then handbrake-slide through it.
    runUntil(world, (w) => {
      const f = (((w.race.player.s % track.totalLength) + track.totalLength) % track.totalLength) / track.totalLength;
      return f > 0.87 && f < 0.90;
    }, 12000);
    race.autopilot = false;
    // A short handbrake slide through the hairpin, then power out of it:
    // long enough to lay skid arcs, short enough to keep speed.
    for (let i = 0; i < 14; i++) {
      const before = { x: race.player.x, y: race.player.y, heading: race.player.heading };
      stepRace(race, { throttle: true, brake: false, steer: -1, handbrake: true }, dt);
      const p = race.player;
      const bx = p.x - Math.cos(p.heading) * 14;
      const by = p.y - Math.sin(p.heading) * 14;
      const px = before.x - Math.cos(before.heading) * 14;
      const py = before.y - Math.sin(before.heading) * 14;
      addSkid(world.particles, px, py, bx, by);
      if (Math.abs(p.speed) > 60) spawnDust(world.particles, p.x, p.y, 2);
      updateParticles(world.particles, dt);
      for (const ev of race.events.splice(0)) {
        if (ev.type === 'scrape') spawnSparks(world.particles, p.x, p.y, 12);
      }
    }
    for (let i = 0; i < 12; i++) {
      const before = { x: race.player.x, y: race.player.y, heading: race.player.heading };
      stepRace(race, { throttle: true, brake: false, steer: -1, handbrake: false }, dt);
      const p = race.player;
      const bx = p.x - Math.cos(p.heading) * 14;
      const by = p.y - Math.sin(p.heading) * 14;
      const px = before.x - Math.cos(before.heading) * 14;
      const py = before.y - Math.sin(before.heading) * 14;
      if (p.sliding && Math.abs(p.speed) > 90) addSkid(world.particles, px, py, bx, by);
      if (Math.abs(p.speed) > 60) spawnDust(world.particles, p.x, p.y, 1);
      updateParticles(world.particles, dt);
      race.events.splice(0);
    }
    race.state = 'racing';
    return { world, screen: 'race' };
  }

  if (scene === 'finish') {
    // A full autopilot race to the results screen.
    runUntil(world, (w) => w.race.state === 'finished', 30000);
    // If the autopilot somehow did not finish, force the results screen with
    // the laps it did complete, so the shot still shows a real finish.
    if (world.race.state !== 'finished') {
      world.race.state = 'finished';
      if (!world.race.playerFinished) {
        world.race.playerFinished = true;
        world.race.playerTotalTime = world.race.raceTime;
        world.race.finalPosition = world.race.finishedCars.length + 1;
        world.race.finishedCars.push({ name: 'DUSTLINE', totalTime: world.race.raceTime, lapTimes: [...world.race.lapTimes] });
      }
    }
    // Mirror the live flow: the finish saves the race, so the results screen
    // shows the saved best lap.
    recordRace(world.save, world.race.lapTimes);
    return { world, screen: 'finish' };
  }

  // Default scene 'race': mid-race on lap two, all four cars on the track.
  runUntil(world, (w) => w.race.lapsDone[3] >= 1, 20000);
  runUntil(world, (w) => {
    const f = (((w.race.player.s % track.totalLength) + track.totalLength) % track.totalLength) / track.totalLength;
    return f > 0.3 && f < 0.5;
  }, 6000);
  return { world, screen: 'race' };
}


// ---- main.js ----
// DUSTLINE RUSH — boot and the one loop. Fixed 1/60s steps, screen state
// (menu, countdown, race, paused, finish), the screenshot staging hook, and a
// small debug handle the play test polls (window.__dustline).












const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD_W;
canvas.height = FIELD_H;
const statusEl = document.getElementById('status');

const input = createInput(canvas);
const audio = createAudio();
const save = loadSave();
audio.setMuted(save.settings.muted);
if (save.settings.music) audio.setMusicOn(true);

const G = {
  screen: 'menu', // menu | countdown | race | paused | finish
  track: null,
  race: null,
  particles: createParticles(),
  menu: createMenu(save),
  save,
  shake: 0,
  time: 0,
  lastCountdownLight: 0,
  demoReturnTimer: 0,
  staged: null,
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function newRace(demo) {
  G.track = buildTrack((Math.random() * 1e9) | 0);
  G.race = createRace(G.track, save.settings, (Math.random() * 1e9) | 0);
  G.race.demo = !!demo;
  G.race.autopilot = !!demo;
  G.particles = createParticles();
  prevRear = null; // no skid line jumping from the last race into this one
  G.screen = 'countdown';
  G.lastCountdownLight = 0;
  G.demoReturnTimer = 0;
  setStatus(demo ? 'Demo race. Autopilot driving.' : 'Race starting. Three, two, one, go.');
}

function backToMenu() {
  G.screen = 'menu';
  G.race = null;
  G.menu = createMenu(save);
  setStatus('Menu. Best lap shown. Press Enter to race.');
}

// Pause and finish screen buttons (canvas-drawn, clickable).
function pauseButtons() {
  const cx = FIELD_W / 2 - 170;
  return [
    { id: 'resume', label: 'RESUME', rect: { x: cx, y: 280, w: 340, h: 44 } },
    { id: 'restart', label: 'RESTART RACE', rect: { x: cx, y: 336, w: 340, h: 44 } },
    { id: 'menu', label: 'RETURN TO MENU', rect: { x: cx, y: 392, w: 340, h: 44 } },
  ];
}
function finishButtons() {
  const cx = FIELD_W / 2 - 170;
  return [
    { id: 'again', label: 'RACE AGAIN', rect: { x: cx, y: 548, w: 340, h: 44 } },
    { id: 'menu', label: 'RETURN TO MENU', rect: { x: cx, y: 604, w: 340, h: 44 } },
  ];
}

// Drain race events into sound and particles. Shake and sound are for the
// player's car only — a rival scraping a wall must not thud and spark on top
// of the player; rival effects stay positional, at the event's own x/y.
function handleRaceEvents() {
  const race = G.race;
  if (!race) return;
  for (const ev of race.events.splice(0)) {
    const isPlayer = ev.car === 'player';
    if (ev.type === 'checkpoint' || ev.type === 'lap') audio.chime();
    if (ev.type === 'go') { audio.beep(true); G.shake = 6; }
    if (ev.type === 'scrape' || ev.type === 'tyreHit') {
      if (isPlayer) { audio.thud(); G.shake = Math.max(G.shake, 5); }
      spawnSparks(G.particles, ev.x, ev.y, 12);
    }
    if (ev.type === 'bump') { if (isPlayer) { audio.thud(); G.shake = Math.max(G.shake, 3); } }
    if (ev.type === 'pickup') {
      if (isPlayer) audio.pickup();
      spawnSparkle(G.particles, ev.x, ev.y, ev.kind === 'nitro' ? '#ff7a1a' : ev.kind === 'shield' ? '#5aaaff' : '#3ddc78');
    }
    if (ev.type === 'shieldBlock') spawnSparkle(G.particles, ev.x, ev.y, '#5aaaff');
    if (ev.type === 'playerFinish') {
      audio.finish();
      // A demo/autopilot race is not the player's result: its laps must not
      // become the saved best lap.
      if (!race.demo) recordRace(save, race.lapTimes);
      race.saved = true;
    }
    if (ev.type === 'dust') spawnDust(G.particles, ev.x, ev.y, ev.strength || 1);
    if (ev.type === 'oilSlide') spawnSparkle(G.particles, ev.x, ev.y, '#7a5cff');
  }
}

// Record skid marks from the player's rear wheels while sliding.
let prevRear = null;
function recordSkids() {
  const p = G.race.player;
  const bx = p.x - Math.cos(p.heading) * 14;
  const by = p.y - Math.sin(p.heading) * 14;
  if (p.sliding && Math.abs(p.speed) > 90 && prevRear) {
    addSkid(G.particles, prevRear.x, prevRear.y, bx, by);
  }
  prevRear = { x: bx, y: by };
}

function step(dt) {
  G.time += dt;

  if (G.screen === 'menu') {
    const action = updateMenu(G.menu, save, input, dt);
    // Any gesture (re)starts the audio on the menu, so the music can play.
    if (input.anyGesture) audio.ensure();
    audio.setMusicOn(save.settings.music);
    if (action === 'start') { audio.ensure(); newRace(false); }
    if (action === 'demo') { audio.ensure(); newRace(true); }
    // Attract mode: after 25 idle seconds the game demos itself.
    if (G.menu.idleTime > 25) newRace(true);
    writeSaveThrottled();
    return;
  }

  if (G.screen === 'countdown' || G.screen === 'race') {
    const race = G.race;
    const pressed = input.drainPressed();
    // Global keys.
    for (const a of pressed) {
      if (a === 'pause') {
        G.screen = 'paused';
        audio.idle();
        setStatus('Paused.');
        return;
      }
      if (a === 'mute') {
        save.settings.muted = !save.settings.muted;
        audio.setMuted(save.settings.muted);
        writeSave(save);
      }
      if (a === 'restart') { newRace(race.demo); return; }
      if (a === 'autopilot' && G.screen === 'race') {
        race.autopilot = !race.autopilot;
        // Taking over a demo makes it a real race: no auto-return to the
        // menu, and its laps count as the player's from here on.
        if (!race.autopilot) race.demo = false;
        setStatus(race.autopilot ? 'Autopilot on.' : 'Autopilot off. You drive.');
      }
      if (a === 'menu') { backToMenu(); return; }
    }
    for (const click of input.drainClicks()) { /* no buttons during the race */ void click; }
    if (input.anyGesture) audio.ensure();

    // Countdown beeps, one per light.
    if (race.state === 'countdown') {
      const light = race.countdownT < 1 ? 0 : race.countdownT < 2 ? 1 : race.countdownT < 3 ? 2 : 3;
      if (light > G.lastCountdownLight && light < 3) audio.beep(false);
      G.lastCountdownLight = light;
    }
    const drive = race.autopilot ? null : input.driveInput();
    stepRace(race, drive || { throttle: false, brake: false, steer: 0, handbrake: false }, dt);
    recordSkids();
    handleRaceEvents();
    updateParticles(G.particles, dt);

    // Engine, skid and sand sound follow the player car.
    const p = race.player;
    audio.engine(Math.min(1, Math.abs(p.speed) / p.tuning.topSpeed), p.sliding, p.offTrack);

    // The results screen appears the moment the player finishes: waiting
    // for every rival (up to 20 s) left the player driving with no finish
    // screen while the HUD timer and position kept changing.
    if (race.playerFinished && G.screen !== 'finish') {
      G.screen = 'finish';
      audio.idle();
      if (!race.saved) {
        if (!race.demo) recordRace(save, race.lapTimes);
        race.saved = true;
      }
      setStatus(`Finished P${race.finalPosition || race.position} of 4. Total ${race.playerTotalTime.toFixed(1)} seconds.`);
    }
    if (race.state === 'racing' && G.screen === 'countdown') {
      G.screen = 'race';
      setStatus('Racing.');
    }
    return;
  }

  if (G.screen === 'paused') {
    const buttons = pauseButtons();
    const pressed = input.drainPressed();
    for (const a of pressed) {
      if (a === 'pause') { G.screen = 'race'; return; }
      if (a === 'restart') { newRace(G.race.demo); return; }
      if (a === 'menu') { backToMenu(); return; }
      if (a === 'mute') {
        save.settings.muted = !save.settings.muted;
        audio.setMuted(save.settings.muted);
        writeSave(save);
      }
    }
    for (const click of input.drainClicks()) {
      const b = buttons.find((btn) => hitButton(btn.rect, click.x, click.y));
      if (!b) continue;
      if (b.id === 'resume') G.screen = 'race';
      if (b.id === 'restart') newRace(G.race.demo);
      if (b.id === 'menu') backToMenu();
    }
    return;
  }

  if (G.screen === 'finish') {
    const buttons = finishButtons();
    const race = G.race;
    const pressed = input.drainPressed();
    for (const a of pressed) {
      if (a === 'confirm') { newRace(race.demo); return; }
      if (a === 'menu') { backToMenu(); return; }
      if (a === 'restart') { newRace(race.demo); return; }
    }
    for (const click of input.drainClicks()) {
      const b = buttons.find((btn) => hitButton(btn.rect, click.x, click.y));
      if (!b) continue;
      if (b.id === 'again') newRace(race.demo);
      if (b.id === 'menu') backToMenu();
    }
    // A demo race returns to the menu on its own after a few seconds.
    if (race.demo) {
      G.demoReturnTimer += dt;
      if (G.demoReturnTimer > 5) backToMenu();
    }
    return;
  }
}

let saveTimer = 0;
function writeSaveThrottled() {
  saveTimer += 1;
  if (saveTimer % 120 === 0) writeSave(save);
}

function render() {
  ctx.save();
  if (G.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    G.shake *= 0.88;
  }
  if (G.staged) {
    const { world, screen } = G.staged;
    drawDesert(ctx, world.track, G.time);
    drawTrack(ctx, world.track, G.time);
    drawHazards(ctx, world.race.obstacles, G.time);
    drawParticles(ctx, world.particles);
    drawCars(ctx, world.race.cars, world.race.raceTime);
    if (screen === 'countdown') {
      drawHud(ctx, world.race, world.save, world.race.raceTime);
      drawCountdown(ctx, world.race);
    } else if (screen === 'finish') {
      drawFinish(ctx, world.race, world.save, finishButtons(), { mouseX: -1, mouseY: -1 });
    } else {
      drawHud(ctx, world.race, world.save, world.race.raceTime);
      drawSpeedStreaks(ctx, Math.min(1, Math.abs(world.race.player.speed) / world.race.player.tuning.topSpeed), G.time);
    }
    ctx.restore();
    return;
  }

  if (G.screen === 'menu') {
    if (!G.track) G.track = buildTrack(7);
    drawDesert(ctx, G.track, G.time);
    ctx.fillStyle = 'rgba(20, 14, 8, 0.45)';
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    drawTrack(ctx, G.track, G.time);
    drawMenu(ctx, G.menu, save, input, G.time);
    ctx.restore();
    return;
  }

  const race = G.race;
  if (!race) { ctx.restore(); return; }
  drawDesert(ctx, race.track, G.time);
  drawTrack(ctx, race.track, G.time);
  drawHazards(ctx, race.obstacles, race.raceTime);
  drawParticles(ctx, G.particles);
  drawCars(ctx, race.cars, race.raceTime);
  drawSpeedStreaks(ctx, Math.min(1, Math.abs(race.player.speed) / race.player.tuning.topSpeed), G.time);
  if (G.screen === 'countdown') {
    drawHud(ctx, race, save, race.raceTime);
    drawCountdown(ctx, race);
  } else if (G.screen === 'race') {
    drawHud(ctx, race, save, race.raceTime);
    // "GO!" belongs at the release, not 0.2 s before it: show it for the
    // first half second of the race itself.
    if (race.raceTime < 0.5) drawGo(ctx);
  } else if (G.screen === 'paused') {
    drawHud(ctx, race, save, race.raceTime);
    drawPaused(ctx, pauseButtons(), input);
  } else if (G.screen === 'finish') {
    drawFinish(ctx, race, save, finishButtons(), input);
  }
  ctx.restore();
}

// The play-test and screenshot harness read the live state here.
window.__dustline = {
  get screen() { return G.screen; },
  get race() {
    if (!G.race) return null;
    const r = G.race;
    return {
      state: r.state,
      playerLap: r.playerLap,
      lapsDone: r.lapsDone[3],
      totalLaps: r.totalLaps,
      position: r.position,
      raceTime: r.raceTime,
      lapTimes: [...r.lapTimes],
      bestLapThisRace: r.bestLapThisRace,
      playerFinished: r.playerFinished,
      playerTotalTime: r.playerTotalTime,
      autopilot: r.autopilot,
      playerSpeed: r.player.speed,
      playerS: r.player.s,
      playerX: r.player.x,
      playerY: r.player.y,
      playerHeading: r.player.heading,
      aim: (() => {
        const p = pointAt(r.track, r.player.s + 130);
        return { x: p.x, y: p.y };
      })(),
      standings: r.standings.map((s) => ({ name: s.name, position: s.position })),
    };
  },
  get save() { return { bestLap: save.bestLap, lapHistory: [...save.lapHistory], settings: { ...save.settings } }; },
  startDemo() { newRace(true); },
  startRace() { newRace(false); },
};

// Screenshot staging: ?shot=start|race|drift|finish&seed=N paints one scene,
// twice, then sets the ready flag the screenshot tool waits for.
const params = new URLSearchParams(window.location.search);
const shotScene = params.get('shot');
if (shotScene) {
  const seed = Number(params.get('seed') || '7');
  G.staged = stageShot(shotScene, seed);
  render();
  render();
  window.__shotReady = true;
} else {
  setStatus('DUSTLINE RUSH. Menu. Press Enter to race.');
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    // Schedule the next frame FIRST: one bad frame used to kill the game
    // permanently, because requestAnimationFrame was the last statement.
    requestAnimationFrame(loop);
    try {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      const stepDt = 1 / 60;
      let guard = 0;
      while (acc >= stepDt && guard < 5) {
        step(stepDt);
        acc -= stepDt;
        guard++;
      }
      render();
    } catch (err) {
      // Log it and carry on with a clean accumulator, never a dead game.
      if (typeof console !== 'undefined' && console.error) console.error(err);
      acc = 0;
    }
  }
  requestAnimationFrame(loop);
}

})();
