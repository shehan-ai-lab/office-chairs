import * as THREE from "three";
import "./style.css";
import { LAP_COUNT, CHECKPOINTS, normAngle, checkProgress, progressScore, ordinal } from "./race.js";
import { sfx, unlockAudio, toggleMute, engineSound } from "./sfx.js";

// ---------- Constants ----------
const TRACK = {
  bounds: { x: 40, z: 40, w: 1500, h: 960 },
  finish: { x: 800, z1: 90, z2: 970 },
};
const CHAIR_R = 14;

// Office obstacles in world XZ
const OBSTACLES = [
  // big desk clusters in the middle, with wide lanes between them
  { x: 465, z: 325, w: 265, h: 135, type: "desk" },
  { x: 850, z: 325, w: 265, h: 135, type: "desk" },
  { x: 465, z: 580, w: 265, h: 135, type: "desk" },
  { x: 850, z: 580, w: 265, h: 135, type: "desk" },
  // printers / paper towers / file cabinets
  { x: 275, z: 490, w: 74, h: 74, type: "printer" },
  { x: 1230, z: 490, w: 74, h: 74, type: "printer" },
  { x: 600, z: 250, w: 105, h: 60, type: "tower" },
  { x: 880, z: 820, w: 105, h: 60, type: "tower" },
  { x: 275, z: 220, w: 60, h: 105, type: "filecab" },
  { x: 1245, z: 790, w: 60, h: 105, type: "filecab" },
  // corner plants, water cooler and bookshelf
  { x: 44, z: 44, w: 48, h: 48, type: "plant" },
  { x: 1488, z: 44, w: 48, h: 48, type: "plant" },
  { x: 1488, z: 948, w: 48, h: 48, type: "plant" },
  { x: 44, z: 948, w: 48, h: 48, type: "plant" },
  { x: 1004, z: 44, w: 48, h: 48, type: "cooler" },
  { x: 44, z: 550, w: 36, h: 195, type: "shelf" },
];

const EMPLOYEES = [
  { name: "Karen (HR)", color: "#e17055", baseSpeed: 340, steerSpeed: 3.7, skin: "#f2c9a5", hair: "#7a3b1f" },
  { name: "Tom (IT)", color: "#3498db", baseSpeed: 356, steerSpeed: 3.4, skin: "#d9a878", hair: "#1f1a16" },
  { name: "Priya (Sales)", color: "#27ae60", baseSpeed: 330, steerSpeed: 4.0, skin: "#c98e5f", hair: "#1a1410" },
  { name: "Greg (Finance)", color: "#f39c12", baseSpeed: 338, steerSpeed: 3.6, skin: "#f0c39b", hair: "#a8a29a" },
];

// AI loop around the desks. The bottom lane crosses the finish line left -> right.
const WAYPOINTS = [
  { x: 1216, z: 940 },
  { x: 1380, z: 935 },
  { x: 1385, z: 700 },
  { x: 1348, z: 250 },
  { x: 1216, z: 160 },
  { x: 865, z: 148 },
  { x: 465, z: 148 },
  { x: 160, z: 182 },
  { x: 134, z: 475 },
  { x: 150, z: 800 },
  { x: 334, z: 930 },
  { x: 687, z: 930 },
];

// Player starts at the back of the grid so the chase camera has a clear view.
const START_GRID = [
  { x: 335, z: 950 },
  { x: 425, z: 950 },
  { x: 425, z: 875 },
  { x: 515, z: 950 },
  { x: 515, z: 875 },
];

// Sprint: start on the right lane heading up the room, then the same loop to the finish.
const SPRINT_GRID = [
  { x: 1380, z: 860 },
  { x: 1425, z: 860 },
  { x: 1380, z: 795 },
  { x: 1425, z: 795 },
  { x: 1380, z: 730 },
];
// Drag: single file at the left end of the long bottom lane, finish at the far right.
const DRAG_GRID = [
  { x: 216, z: 950 },
  { x: 275, z: 950 },
  { x: 334, z: 950 },
  { x: 393, z: 950 },
  { x: 452, z: 950 },
];
const WAYPOINTS_DRAG = [{ x: 1440, z: 945 }];
// Coffee cup pickups on the racing line. Each one refills nitro.
const PICKUPS = [
  { x: 760, z: 948 }, { x: 1000, z: 948 }, { x: 1210, z: 945 },
  { x: 1376, z: 645 }, { x: 1340, z: 360 },
  { x: 1040, z: 150 }, { x: 650, z: 150 },
  { x: 162, z: 500 }, { x: 790, z: 520 }, { x: 250, z: 900 },
];

// Boost pads on the floor. Drive over one for a free short turbo.
// a = direction of travel in radians (0 = +x, PI/2 = +z, -PI/2 = -z, PI = -x).
const BOOST_PADS = [
  { x: 600, z: 948, a: 0 },
  { x: 1130, z: 945, a: 0 },
  { x: 1381, z: 790, a: -Math.PI / 2 },
  { x: 1362, z: 520, a: -Math.PI / 2 },
  { x: 870, z: 148, a: Math.PI },
  { x: 470, z: 148, a: Math.PI },
  { x: 140, z: 700, a: Math.PI / 2 },
  { x: 140, z: 330, a: Math.PI / 2 },
  { x: 790, z: 740, a: Math.PI / 2 },
];

// Shield pickups. Grab one for a bubble that blocks the next knock-down.
const SHIELDS = [
  { x: 1180, z: 700 },
  { x: 300, z: 160 },
  { x: 1310, z: 180 },
  { x: 660, z: 870 },
];

// Robot vacuums. They drive back and forth and knock over any chair they touch.
const VACUUMS = [
  { path: [{ x: 420, z: 520 }, { x: 900, z: 520 }], speed: 118 },
  { path: [{ x: 760, z: 898 }, { x: 1200, z: 898 }], speed: 104 },
];

// Demolition Derby: spread out along the bottom lane.
const DERBY_GRID = [
  { x: 335, z: 950 },
  { x: 550, z: 955 },
  { x: 730, z: 955 },
  { x: 1050, z: 955 },
  { x: 1200, z: 955 },
];

// Game modes. Each one reuses the race rules with its own grid, checkpoints and rules.
const MODES = {
  circuit: {
    id: "circuit", name: "Circuit", tag: "2 laps · 5 racers", kind: "race",
    desc: "Two laps around the desks. Checkpoints in order, first past the flag wins.",
    grid: START_GRID, startHeading: 0, startWp: 0, waypoints: null, rivals: 4,
    laps: 2, checkpoints: CHECKPOINTS, finishX: 800, timeLimit: 120,
    cpIdx: [0, 1, 2, 3],
  },
  sprint: {
    id: "sprint", name: "Sprint", tag: "1 lap · far-side start", kind: "race",
    desc: "One fast lap from the right lane to the finish. No second chances.",
    grid: SPRINT_GRID, startHeading: -Math.PI / 2, startWp: 2, waypoints: null, rivals: 4,
    laps: 1, checkpoints: [CHECKPOINTS[1], CHECKPOINTS[2], CHECKPOINTS[3]], finishX: 800, timeLimit: 90,
    cpIdx: [1, 2, 3],
  },
  drag: {
    id: "drag", name: "Drag Race", tag: "Straight blast", kind: "race",
    desc: "Line up on the long lane. Nitro, rams and kicks decide the win.",
    grid: DRAG_GRID, startHeading: 0, startWp: 0, waypoints: WAYPOINTS_DRAG, rivals: 4,
    laps: 1, checkpoints: [], finishX: 1420, timeLimit: 60,
    cpIdx: [],
  },
  timeattack: {
    id: "timeattack", name: "Time Attack", tag: "1 racer · beat the clock", kind: "timeattack",
    desc: "You alone on the circuit. Two clean laps. Set a record.",
    grid: START_GRID, startHeading: 0, startWp: 0, waypoints: null, rivals: 0,
    laps: 2, checkpoints: CHECKPOINTS, finishX: 800, timeLimit: 120,
    cpIdx: [0, 1, 2, 3],
  },
  elimination: {
    id: "elimination", name: "Elimination", tag: "Last place is out", kind: "elim",
    desc: "Every 10 seconds the last-place racer is knocked out. Be the last chair rolling.",
    grid: START_GRID, startHeading: 0, startWp: 0, waypoints: null, rivals: 4,
    laps: 999, checkpoints: CHECKPOINTS, finishX: 800, timeLimit: 180, elimInterval: 10,
    cpIdx: [0, 1, 2, 3],
  },
  derby: {
    id: "derby", name: "Demolition Derby", tag: "60 s · most knockouts wins", kind: "derby",
    desc: "No laps. Kick, ram and bowl rivals over to score points for 60 seconds.",
    grid: DERBY_GRID, startHeading: 0, startWp: 0, waypoints: null, rivals: 4,
    laps: 0, checkpoints: [], finishX: 800, timeLimit: 60,
    cpIdx: [],
  },
};

let mode = MODES.circuit;
let activeWaypoints = WAYPOINTS;
let elimT = 0;

// Difficulty ("heat"): changes rival speed, kicks and nitro bursts. Saved in the browser.
const HEATS = {
  rookie: { id: "rookie", name: "Rookie", aiSpeed: 0.92, aiKick: 1.5, aiBoost: 0.85, reward: 0.8 },
  pro: { id: "pro", name: "Pro", aiSpeed: 1, aiKick: 1, aiBoost: 1, reward: 1 },
  chaos: { id: "chaos", name: "Chaos", aiSpeed: 1.07, aiKick: 0.65, aiBoost: 1.25, reward: 1.5 },
};
const HEAT_KEY = "officeChairs.heat";
let heat = HEATS.pro;
function loadHeat() {
  try {
    const id = localStorage.getItem(HEAT_KEY);
    if (id && HEATS[id]) heat = HEATS[id];
  } catch {}
}
function saveHeat() {
  try {
    localStorage.setItem(HEAT_KEY, heat.id);
  } catch {}
}

// Garage: coins earned in races buy permanent chair upgrades. Saved in the browser.
const GARAGE_KEY = "officeChairs.garage";
const UPGRADES = {
  engine: { name: "Engine", desc: "+7% top speed", max: 3, cost: [120, 240, 420] },
  nitro: { name: "Nitro tank", desc: "-14% nitro burn", max: 3, cost: [100, 200, 360] },
  kick: { name: "Steel toes", desc: "-12% kick wait", max: 3, cost: [100, 200, 360] },
  paper: { name: "Paper stack", desc: "+1 paper ball, faster reload", max: 3, cost: [80, 160, 300] },
};
// Paint jobs: cosmetic chair colours. Buy one with coins, then click to wear it.
const PAINTS = [
  { id: "violet", name: "Violet", color: "#a78bfa", cost: 0 },
  { id: "crimson", name: "Crimson", color: "#ff5d6c", cost: 150 },
  { id: "cyan", name: "Cyan", color: "#3dd6f5", cost: 200 },
  { id: "lime", name: "Lime", color: "#7ce85a", cost: 250 },
  { id: "pink", name: "Pink", color: "#ff7ad9", cost: 300 },
  { id: "gold", name: "Gold", color: "#ffc93d", cost: 400 },
];
// Hats: cosmetic head gear for the player. Buy one with coins, then click to wear it.
const HATS = [
  { id: "none", name: "No hat", color: "#3a4054", cost: 0 },
  { id: "cap", name: "Team cap", color: "#2f7df6", cost: 100 },
  { id: "crown", name: "Gold crown", color: "#ffc93d", cost: 350, metal: 0.7 },
  { id: "prop", name: "Propeller", color: "#ff7ad9", cost: 500 },
];
let coins = 0;
let garage = { engine: 0, nitro: 0, kick: 0, paper: 0 };
let paint = 0;
let ownedPaints = [0];
let hat = 0;
let ownedHats = [0];
// Lifetime totals shown on the menu card.
let career = { races: 0, wins: 0 };
// Career rank grows with race wins.
const RANKS = [
  { wins: 25, name: "CEO" },
  { wins: 12, name: "Director" },
  { wins: 6, name: "Manager" },
  { wins: 3, name: "Team lead" },
  { wins: 1, name: "Intern" },
  { wins: 0, name: "New hire" },
];
function careerRank(wins = career.wins) {
  return RANKS.find((r) => wins >= r.wins).name;
}

function loadGarage() {
  try {
    const v = JSON.parse(localStorage.getItem(GARAGE_KEY));
    if (v && typeof v.coins === "number") {
      coins = Math.max(0, Math.floor(v.coins));
      for (const id of Object.keys(UPGRADES)) {
        if (typeof v[id] === "number") garage[id] = clamp(Math.floor(v[id]), 0, UPGRADES[id].max);
      }
      if (Array.isArray(v.paints)) {
        ownedPaints = [0];
        for (const n of v.paints) {
          if (Number.isInteger(n) && n > 0 && n < PAINTS.length && !ownedPaints.includes(n)) ownedPaints.push(n);
        }
      }
      if (Number.isInteger(v.paint) && v.paint >= 0 && v.paint < PAINTS.length && ownedPaints.includes(v.paint)) paint = v.paint;
      if (Array.isArray(v.hats)) {
        ownedHats = [0];
        for (const n of v.hats) {
          if (Number.isInteger(n) && n > 0 && n < HATS.length && !ownedHats.includes(n)) ownedHats.push(n);
        }
      }
      if (Number.isInteger(v.hat) && v.hat >= 0 && v.hat < HATS.length && ownedHats.includes(v.hat)) hat = v.hat;
      if (v.career && typeof v.career === "object") {
        career = {
          races: Math.max(0, Math.floor(v.career.races) || 0),
          wins: Math.max(0, Math.floor(v.career.wins) || 0),
        };
      }
    }
  } catch {}
}

function saveGarage() {
  try {
    localStorage.setItem(GARAGE_KEY, JSON.stringify({ coins, ...garage, paint, paints: ownedPaints, hat, hats: ownedHats, career }));
  } catch {}
}

function upgradeCost(id) {
  const u = UPGRADES[id];
  const lv = garage[id];
  return lv >= u.max ? null : u.cost[lv];
}

function buyUpgrade(id) {
  const cost = upgradeCost(id);
  if (cost === null || coins < cost) return false;
  coins -= cost;
  garage[id]++;
  saveGarage();
  return true;
}

function paintOwned(i) {
  return ownedPaints.includes(i);
}

// Buy a paint job. It goes on the chair straight away.
function buyPaint(i) {
  const p = PAINTS[i];
  if (!p || paintOwned(i) || coins < p.cost) return false;
  coins -= p.cost;
  ownedPaints.push(i);
  paint = i;
  saveGarage();
  return true;
}

function equipPaint(i) {
  if (!paintOwned(i)) return false;
  paint = i;
  saveGarage();
  return true;
}

function paintChair(mesh, color) {
  const mats = mesh.userData.paintMats;
  if (mats) for (const m of mats) m.color.set(color);
}

// Put the chosen paint job on the player chair and its name tag.
function applyPaint() {
  if (!player) return;
  const p = PAINTS[paint] || PAINTS[0];
  player.color = p.color;
  paintChair(player.mesh, p.color);
  paintLabel(player.label, p.color);
}

function hatOwned(i) {
  return ownedHats.includes(i);
}

// Buy a hat. It goes on the rider's head straight away.
function buyHat(i) {
  const h = HATS[i];
  if (!h || hatOwned(i) || coins < h.cost) return false;
  coins -= h.cost;
  ownedHats.push(i);
  hat = i;
  saveGarage();
  return true;
}

function equipHat(i) {
  if (!hatOwned(i)) return false;
  hat = i;
  saveGarage();
  return true;
}

// Build the hat model on the rider's body. Returns the propeller part to spin, or null.
function buildHat(body, id) {
  const h = HATS.find((x) => x.id === id) || HATS[0];
  const old = body.getObjectByName("hat");
  if (old) body.remove(old);
  if (h.id === "none") return null;
  const grp = new THREE.Group();
  grp.name = "hat";
  grp.position.set(1, 56.4, 0);
  const mat = new THREE.MeshStandardMaterial({ color: h.color, roughness: 0.5, metalness: h.metal || 0.05 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22252e, roughness: 0.6 });
  let spin = null;
  if (h.id === "cap") {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    grp.add(dome);
    const brim = new THREE.Mesh(boxGeo, mat);
    brim.scale.set(6.6, 0.9, 8);
    brim.position.set(4.8, 0.5, 0);
    grp.add(brim);
  } else if (h.id === "crown") {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.0, 4.2, 12), mat);
    band.position.y = 1.6;
    grp.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.4, 6), mat);
      spike.position.set(Math.cos(a) * 3.7, 5.2, Math.sin(a) * 3.7);
      grp.add(spike);
    }
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff3d6e, roughness: 0.3 }));
    gem.position.set(4.1, 1.6, 0);
    grp.add(gem);
  } else if (h.id === "prop") {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    grp.add(dome);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.2, 6), darkMat);
    stem.position.y = 6.4;
    grp.add(stem);
    spin = new THREE.Group();
    spin.position.y = 8.1;
    for (const r of [0, Math.PI / 2]) {
      const blade = new THREE.Mesh(boxGeo, mat);
      blade.scale.set(14, 0.5, 2.2);
      blade.rotation.y = r;
      spin.add(blade);
    }
    grp.add(spin);
  }
  grp.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  body.add(grp);
  return spin;
}

// Put the chosen hat on the player's rider.
function applyHat() {
  if (!player) return;
  const body = player.mesh.userData.body;
  if (!body) return;
  player.mesh.userData.hatSpin = buildHat(body, HATS[hat].id);
}

// Coins for a finished race. Placement, knock-downs and heat all add up.
function awardCoins(place) {
  let earned = 25;
  if (place === 1) earned += 70;
  else if (place === 2) earned += 40;
  else if (place === 3) earned += 22;
  earned += player.kos * 8;
  if (player.bestCombo > 1) earned += player.bestCombo * 5;
  if (mode.kind === "derby") earned += Math.round(player.score / 12);
  if (mode.kind !== "derby" && !player.finished) earned = Math.round(earned * 0.35);
  earned = Math.max(5, Math.round(earned * (heat.reward || 1)));
  coins += earned;
  saveGarage();
  return earned;
}

// ---------- Helpers ----------
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function limb(a, b, radius, mat) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------- Renderer / scene ----------
const canvas = document.getElementById("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b16);
scene.fog = new THREE.Fog(0x070b16, 1700, 3600);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 4000);

// Lights
const hemi = new THREE.HemisphereLight(0xe8f1ff, 0x4a5266, 1.5);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 3.0);
sun.position.set(560, 860, 420);
sun.target.position.set(790, 0, 520);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -980;
sun.shadow.camera.right = 980;
sun.shadow.camera.top = 700;
sun.shadow.camera.bottom = -700;
sun.shadow.camera.near = 20;
sun.shadow.camera.far = 2400;
sun.shadow.bias = -0.0008;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight(0x8fb4ff, 0.8);
fill.position.set(1350, 560, 1000);
scene.add(fill);

// ---------- Shared geometry / material helpers ----------
const boxGeo = new THREE.BoxGeometry(1, 1, 1);

function addBox(parent, w, h, d, color, x, y, z, opts = {}) {
  const mat =
    opts.material ||
    new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.75,
      metalness: opts.metalness ?? 0.05,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 1,
    });
  const m = new THREE.Mesh(boxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeCarpetTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#46584f";
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? "255,255,255" : "0,0,0"},${Math.random() * 0.045})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  g.strokeStyle = "rgba(0,0,0,0.28)";
  g.lineWidth = 3;
  g.strokeRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1500 / 120, 960 / 120);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture(cols, rows) {
  const c = document.createElement("canvas");
  c.width = cols * 32;
  c.height = rows * 32;
  const g = c.getContext("2d");
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? "#f2f2f2" : "#14161c";
      g.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function makeSignTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 160;
  const g = c.getContext("2d");
  g.fillStyle = "#141a30";
  g.fillRect(0, 0, 1024, 160);
  // checkered strips top and bottom
  for (let i = 0; i < 32; i++) {
    g.fillStyle = i % 2 === 0 ? "#f2f2f2" : "#14161c";
    g.fillRect(i * 32, 0, 32, 16);
    g.fillStyle = i % 2 === 0 ? "#14161c" : "#f2f2f2";
    g.fillRect(i * 32, 144, 32, 16);
  }
  g.fillStyle = "#ffffff";
  g.font = "italic 800 72px ui-sans-serif, system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("OFFICE CHAIR GRAND PRIX", 512, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Room / track ----------
let finishGate = null;

function buildEnvironment() {
  const b = TRACK.bounds;

  // Floor
  const floorMat = new THREE.MeshStandardMaterial({ map: makeCarpetTexture(), roughness: 0.95, metalness: 0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(b.x + b.w / 2, 0, b.z + b.h / 2);
  floor.receiveShadow = true;
  scene.add(floor);

  // Walls (very tall, airy office)
  const wallColor = 0x5c6790;
  const wallH = 158;
  addBox(scene, 14, wallH, b.h + 28, wallColor, b.x - 7, wallH / 2, b.z + b.h / 2, { roughness: 0.9 });
  addBox(scene, 14, wallH, b.h + 28, wallColor, b.x + b.w + 7, wallH / 2, b.z + b.h / 2, { roughness: 0.9 });
  addBox(scene, b.w, wallH, 14, wallColor, b.x + b.w / 2, wallH / 2, b.z - 7, { roughness: 0.9 });
  addBox(scene, b.w, wallH, 14, wallColor, b.x + b.w / 2, wallH / 2, b.z + b.h + 7, { roughness: 0.9 });

  // Accent band around the walls
  const band = 0x3a4364;
  addBox(scene, 2, 8, b.h, band, b.x + 1, 130, b.z + b.h / 2, { cast: false });
  addBox(scene, 2, 8, b.h, band, b.x + b.w - 1, 130, b.z + b.h / 2, { cast: false });
  addBox(scene, b.w, 8, 2, band, b.x + b.w / 2, 130, b.z + 1, { cast: false });
  addBox(scene, b.w, 8, 2, band, b.x + b.w / 2, 130, b.z + b.h - 1, { cast: false });

  // High ceiling and beams
  addBox(scene, b.w, 2, b.h, 0x2b3149, b.x + b.w / 2, 160, b.z + b.h / 2, {
    cast: false,
    emissive: 0x161c30,
    emissiveIntensity: 0.8,
  });
  for (const bz of [280, 520, 760]) {
    addBox(scene, b.w, 6, 12, 0x20263e, b.x + b.w / 2, 155, bz, { cast: false });
  }

  // Wall baseboards
  const trim = 0x2f3650;
  addBox(scene, 5, 10, b.h, trim, b.x + 2.5, 5, b.z + b.h / 2, { cast: false });
  addBox(scene, 5, 10, b.h, trim, b.x + b.w - 2.5, 5, b.z + b.h / 2, { cast: false });
  addBox(scene, b.w, 10, 5, trim, b.x + b.w / 2, 5, b.z + 2.5, { cast: false });
  addBox(scene, b.w, 10, 5, trim, b.x + b.w / 2, 5, b.z + b.h - 2.5, { cast: false });

  // Tall windows (emissive panels) on the back and right walls
  for (const wx of [300, 790, 1280]) {
    addBox(scene, 300, 64, 1, 0xa8dcff, wx, 92, b.z - 0.2, {
      emissive: 0x7fc4ff,
      emissiveIntensity: 1.1,
      cast: false,
    });
    addBox(scene, 8, 66, 3, trim, wx, 92, b.z + 1, { cast: false });
    addBox(scene, 300, 5, 3, trim, wx, 92, b.z + 1, { cast: false });
  }
  for (const wz of [235, 520, 805]) {
    addBox(scene, 1, 64, 220, 0xa8dcff, b.x + b.w + 0.2, 92, wz, {
      emissive: 0x7fc4ff,
      emissiveIntensity: 1.1,
      cast: false,
    });
    addBox(scene, 3, 66, 8, trim, b.x + b.w - 1, 92, wz, { cast: false });
    addBox(scene, 3, 5, 220, trim, b.x + b.w - 1, 92, wz, { cast: false });
  }

  // Hanging ceiling light strips with cables
  for (const lz of [280, 520, 760]) {
    addBox(scene, 960, 3, 22, 0xffffff, 790, 142, lz, {
      emissive: 0xffffff,
      emissiveIntensity: 1.3,
      cast: false,
    });
    for (const lx of [330, 790, 1250]) {
      addBox(scene, 2, 16, 2, 0x1c2238, lx, 150, lz, { cast: false });
    }
  }

  // Wall decor on the left wall: two framed posters
  const posterBgs = [0xe17055, 0x2a9d8f];
  [355, 655].forEach((pz, i) => {
    addBox(scene, 1.5, 48, 68, 0x2a3048, b.x + 0.8, 92, pz, { cast: false });
    addBox(scene, 1.5, 40, 60, posterBgs[i], b.x + 1.5, 92, pz, { cast: false });
    addBox(scene, 1.5, 11, 38, 0xf4f6fb, b.x + 2, 100, pz, { cast: false });
    addBox(scene, 1.5, 7, 42, 0x1c2338, b.x + 2, 84, pz, { cast: false });
  });

  // Whiteboard on the bottom wall
  addBox(scene, 260, 74, 2, 0x3a4158, 1216, 78, b.z + b.h - 0.6, { cast: false });
  addBox(scene, 244, 60, 2, 0xf2f4f7, 1216, 78, b.z + b.h - 1.4, {
    emissive: 0xffffff,
    emissiveIntensity: 0.18,
    cast: false,
  });
  addBox(scene, 100, 4, 1, 0x2f6fed, 1165, 90, b.z + b.h - 2.6, { cast: false });
  addBox(scene, 72, 4, 1, 0xd94848, 1195, 80, b.z + b.h - 2.6, { cast: false });
  addBox(scene, 120, 4, 1, 0x2c9b5c, 1174, 70, b.z + b.h - 2.6, { cast: false });

  // Big start sign on the bottom wall, facing into the room
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(480, 74),
    new THREE.MeshStandardMaterial({
      map: makeSignTexture(),
      roughness: 0.8,
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
    })
  );
  sign.rotation.y = Math.PI;
  sign.position.set(750, 88, b.z + b.h - 2);
  scene.add(sign);

  // Finish line: checkered strip on the floor, gate posts and banner.
  // Grouped so the gate can move for modes with a different finish line.
  const f = TRACK.finish;
  const lineLen = f.z2 - f.z1;
  const gate = new THREE.Group();
  gate.position.x = f.x;
  finishGate = gate;
  const checker = new THREE.Mesh(
    new THREE.PlaneGeometry(34, lineLen),
    new THREE.MeshStandardMaterial({ map: makeCheckerTexture(2, 14), roughness: 0.8 })
  );
  checker.rotation.x = -Math.PI / 2;
  checker.position.set(0, 0.5, (f.z1 + f.z2) / 2);
  checker.receiveShadow = true;
  gate.add(checker);

  for (const pz of [f.z1 - 4, f.z2 + 4]) {
    addBox(gate, 12, 126, 12, 0x2b3247, 0, 63, pz, { metalness: 0.1 });
  }
  const banner = new THREE.Mesh(
    boxGeo,
    new THREE.MeshStandardMaterial({ map: makeCheckerTexture(2, 14), roughness: 0.8 })
  );
  banner.scale.set(3, 16, lineLen + 8);
  banner.position.set(0, 126, (f.z1 + f.z2) / 2);
  banner.castShadow = true;
  gate.add(banner);
  scene.add(gate);

  // Obstacles
  for (const o of OBSTACLES) buildObstacle(o);

  buildTrackGuides();
}

function makeArrowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.moveTo(64, 6);
  g.lineTo(112, 72);
  g.lineTo(82, 72);
  g.lineTo(82, 122);
  g.lineTo(46, 122);
  g.lineTo(46, 72);
  g.lineTo(16, 72);
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const cpRings = [];
const dirArrows = [];

function buildTrackGuides() {
  // Checkpoint rings on the floor.
  const ringGeo = new THREE.RingGeometry(84, 98, 48);
  for (const cp of CHECKPOINTS) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x39d5ff,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cp.x, 0.7, cp.z);
    scene.add(ring);
    cpRings.push(ring);
  }

  // Direction arrows along the racing line.
  const arrowMat = new THREE.MeshBasicMaterial({
    map: makeArrowTexture(),
    color: 0x7cc4ff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const arrowGeo = new THREE.PlaneGeometry(38, 38);
  for (let i = 0; i < WAYPOINTS.length; i++) {
    const a = WAYPOINTS[i];
    const b = WAYPOINTS[(i + 1) % WAYPOINTS.length];
    const ang = Math.atan2(b.z - a.z, b.x - a.x);
    const m = new THREE.Mesh(arrowGeo, arrowMat);
    m.rotation.order = "YXZ";
    m.rotation.y = -(ang + Math.PI / 2);
    m.rotation.x = -Math.PI / 2;
    m.position.set(a.x, 0.65, a.z);
    scene.add(m);
    dirArrows.push(m);
  }
}

// ---------- Coffee pickups ----------
const PICKUP_RESPAWN = 7;
const pickups = [];
const boostPads = [];
let padMat = null;

function buildPickups() {
  const cupGeo = new THREE.CylinderGeometry(5.6, 4.2, 12, 14);
  const lidGeo = new THREE.CylinderGeometry(6.3, 6.3, 2.2, 14);
  const bandGeo = new THREE.CylinderGeometry(5.2, 4.9, 4.4, 14);
  const glowGeo = new THREE.RingGeometry(13, 17, 28);
  const cupMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.6 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.6 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x2f7bd6, roughness: 0.6, emissive: 0x1b4b8a, emissiveIntensity: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x5cc8ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < PICKUPS.length; i++) {
    const p = PICKUPS[i];
    const cup = new THREE.Group();
    const body = new THREE.Mesh(cupGeo, cupMat);
    body.castShadow = true;
    cup.add(body);
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = -1.5;
    cup.add(band);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = 7.1;
    lid.castShadow = true;
    cup.add(lid);
    cup.position.set(p.x, 11, p.z);
    scene.add(cup);
    const ring = new THREE.Mesh(glowGeo, glowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.7, p.z);
    scene.add(ring);
    pickups.push({ x: p.x, z: p.z, cd: 0, cup, ring, phase: i * 1.7 });
  }
}

function updatePickups(dt) {
  const t = performance.now() * 0.001;
  for (const pk of pickups) {
    if (pk.cd > 0) pk.cd = Math.max(0, pk.cd - dt);
    const on = pk.cd <= 0;
    pk.cup.visible = on;
    pk.ring.visible = on;
    if (on) {
      pk.cup.rotation.y = t * 2 + pk.phase;
      pk.cup.position.y = 11 + Math.sin(t * 3 + pk.phase) * 3;
    }
  }
  // Shield gems float and spin.
  for (const pk of shields) {
    if (pk.cd > 0) pk.cd = Math.max(0, pk.cd - dt);
    const on = pk.cd <= 0;
    pk.gem.visible = on;
    pk.ring.visible = on;
    if (on) {
      pk.gem.rotation.y = t * 2.4 + pk.phase;
      pk.gem.rotation.x = t * 1.1 + pk.phase;
      pk.gem.position.y = 13 + Math.sin(t * 3.4 + pk.phase) * 3;
    }
  }
  // Boost pads breathe and pop up for a moment when a chair drives over them.
  if (padMat) padMat.opacity = 0.55 + Math.sin(t * 6) * 0.25;
  for (const bp of boostPads) {
    if (bp.flash > 0) bp.flash = Math.max(0, bp.flash - dt);
    bp.group.position.y = 0.72 + bp.flash * 4;
  }
}

function buildBoostPads() {
  padMat = new THREE.MeshBasicMaterial({
    map: makeArrowTexture(),
    color: 0x5cf0ff,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const geo = new THREE.PlaneGeometry(44, 44);
  for (const p of BOOST_PADS) {
    const g = new THREE.Group();
    for (const d of [-15, 15]) {
      const m = new THREE.Mesh(geo, padMat);
      m.rotation.order = "YXZ";
      m.rotation.y = -(p.a + Math.PI / 2);
      m.rotation.x = -Math.PI / 2;
      m.position.set(Math.cos(p.a) * d, 0, Math.sin(p.a) * d);
      g.add(m);
    }
    g.position.set(p.x, 0.72, p.z);
    scene.add(g);
    boostPads.push({ x: p.x, z: p.z, group: g, flash: 0 });
  }
}

// Free turbo when a chair drives over a boost pad.
function takePads(c) {
  if (c.padCd > 0) return;
  for (const bp of boostPads) {
    const dx = bp.x - c.x;
    const dz = bp.z - c.z;
    if (dx * dx + dz * dz > 30 * 30) continue;
    c.padCd = 1.1;
    bp.flash = 1;
    spawnParticles(bp.x, 8, bp.z, 14, 0x5cf0ff, 180, 0.5);
    if (c.isPlayer) {
      c.miniTier = Math.max(c.miniTier, 2);
      c.miniT = Math.max(c.miniT, 0.75);
      popText(bp.x, bp.z, "BOOST PAD!");
      sfx("boost");
      shake = Math.max(shake, 0.18);
    } else {
      c.boostT = Math.max(c.boostT, 0.85);
    }
    break;
  }
}

// Player gains nitro (or a short turbo when the bar is already full). AI gains a short nitro burst.
function takePickups(c) {
  // AI wait a moment after GO so the start pack is not blasted by nitro rams.
  if (!c.isPlayer && timeElapsed < 2.5) return;
  for (const pk of pickups) {
    if (pk.cd > 0) continue;
    const dx = pk.x - c.x;
    const dz = pk.z - c.z;
    if (dx * dx + dz * dz > 28 * 28) continue;
    pk.cd = PICKUP_RESPAWN;
    spawnParticles(pk.x, 14, pk.z, 20, 0x5cc8ff, 190, 0.8);
    if (c.isPlayer) {
      const before = c.nitro;
      c.nitro = Math.min(100, c.nitro + 40);
      if (c.nitro - before < 12) {
        c.miniTier = Math.max(c.miniTier, 1);
        c.miniT = Math.max(c.miniT, 0.45);
      }
      popText(pk.x, pk.z, "COFFEE! +NITRO");
      sfx("coffee");
    } else {
      c.boostT = Math.max(c.boostT, 0.9);
      popText(pk.x, pk.z, `${c.name.split(" ")[0].toUpperCase()} COFFEE!`);
    }
  }
}

// ---------- Shield pickups ----------
const SHIELD_RESPAWN = 12;
const SHIELD_TIME = 9;
const shields = [];

function buildShields() {
  const gemGeo = new THREE.IcosahedronGeometry(9, 0);
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0x5cf0ff,
    emissive: 0x1e88c8,
    emissiveIntensity: 1.2,
    roughness: 0.25,
    metalness: 0.2,
    flatShading: true,
  });
  const glowGeo = new THREE.RingGeometry(13, 17, 28);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x7df9ff,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < SHIELDS.length; i++) {
    const p = SHIELDS[i];
    const gem = new THREE.Mesh(gemGeo, gemMat);
    gem.castShadow = true;
    gem.position.set(p.x, 13, p.z);
    scene.add(gem);
    const ring = new THREE.Mesh(glowGeo, glowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.72, p.z);
    scene.add(ring);
    shields.push({ x: p.x, z: p.z, cd: 0, gem, ring, phase: i * 2.1 + 1 });
  }
}

// A chair that drives over a shield gem gets a bubble for SHIELD_TIME seconds.
function takeShields(c) {
  if (!c.isPlayer && timeElapsed < 2.5) return;
  for (const pk of shields) {
    if (pk.cd > 0) continue;
    const dx = pk.x - c.x;
    const dz = pk.z - c.z;
    if (dx * dx + dz * dz > 30 * 30) continue;
    pk.cd = SHIELD_RESPAWN;
    c.shieldT = SHIELD_TIME;
    spawnParticles(pk.x, 14, pk.z, 22, 0x7df9ff, 200, 0.8);
    if (c.isPlayer) {
      popText(pk.x, pk.z, "SHIELD UP!");
      sfx("shield");
    } else {
      popText(pk.x, pk.z, `${c.name.split(" ")[0].toUpperCase()} SHIELD!`);
    }
    break;
  }
}

// ---------- Robot vacuums (moving hazards) ----------
const VAC_LINES = ["ROOMBA'D!", "VAC ATTACK!", "SUCKED IN!", "BEEP BOOP!"];
const vacuums = [];

function buildVacuums() {
  const baseGeo = new THREE.CylinderGeometry(19, 19, 8, 24);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2d3646, roughness: 0.45, metalness: 0.5 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x566278, roughness: 0.4, metalness: 0.4 });
  const topGeo = new THREE.CylinderGeometry(15, 17, 2, 24);
  const domeGeo = new THREE.SphereGeometry(7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x8a97ad, roughness: 0.3, metalness: 0.3 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x5cf0ff });
  const ledGeo = new THREE.SphereGeometry(2, 10, 8);
  const brushGeo = new THREE.BoxGeometry(14, 1.6, 3);
  const brushMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.6 });
  for (const v of VACUUMS) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(baseGeo, bodyMat);
    base.castShadow = true;
    base.position.y = 4.5;
    g.add(base);
    const top = new THREE.Mesh(topGeo, topMat);
    top.position.y = 9;
    g.add(top);
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.y = 10;
    g.add(dome);
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0, 12, 10);
    g.add(led);
    const brushes = new THREE.Group();
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(brushGeo, brushMat);
      b.position.set(sx * 10, 2, 16);
      b.rotation.y = sx * 0.5;
      brushes.add(b);
    }
    g.add(brushes);
    g.position.set(v.path[0].x, 0, v.path[0].z);
    scene.add(g);
    vacuums.push({
      x: v.path[0].x,
      z: v.path[0].z,
      heading: 0,
      idx: 1,
      path: v.path,
      speed: v.speed,
      stunT: 0,
      group: g,
      brushes,
      led,
      ledMat,
    });
  }
}

// Move each vacuum along its path. A vacuum that hits a chair stops for a moment.
function updateVacuums(dt) {
  for (const v of vacuums) {
    if (v.stunT > 0) {
      v.stunT -= dt;
      continue;
    }
    const tgt = v.path[v.idx];
    let dx = tgt.x - v.x;
    let dz = tgt.z - v.z;
    const d = Math.hypot(dx, dz);
    if (d < 8) {
      v.idx = (v.idx + 1) % v.path.length;
      continue;
    }
    dx /= d;
    dz /= d;
    v.x += dx * v.speed * dt;
    v.z += dz * v.speed * dt;
    v.heading = Math.atan2(dz, dx);
    for (const c of racers) {
      if (c.finished || c.eliminated || c.knockedT > 0) continue;
      const cx = c.x - v.x;
      const cz = c.z - v.z;
      if (cx * cx + cz * cz > 36 * 36) continue;
      if (knockChair(c, dx, dz, 0.8, "front", null, pick(VAC_LINES))) {
        v.stunT = 0.9;
        spawnParticles(v.x, 10, v.z, 16, 0xffd166, 200, 0.5);
        sfx("crash");
        shake = Math.min(1, shake + (c.isPlayer ? 0.5 : 0.15));
        break;
      }
    }
  }
}

function animateVacuums() {
  const t = performance.now() * 0.001;
  for (const v of vacuums) {
    v.group.position.set(v.x, Math.abs(Math.sin(t * 9 + v.x)) * 0.6, v.z);
    v.group.rotation.y = -v.heading + (v.stunT > 0 ? Math.sin(t * 40) * 0.25 : 0);
    v.brushes.rotation.y = t * 12;
    v.ledMat.color.setHex(v.stunT > 0 ? 0xff5c5c : 0x5cf0ff);
  }
}

function buildObstacle(o) {
  const cx = o.x + o.w / 2;
  const cz = o.z + o.h / 2;

  if (o.type === "desk") {
    addBox(scene, o.w, 4, o.h, 0x6b4f3a, cx, 27, cz, { roughness: 0.6 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(scene, 6, 25, 6, 0x2b2b2e, cx + sx * (o.w / 2 - 8), 12.5, cz + sz * (o.h / 2 - 8), {
          roughness: 0.5,
          metalness: 0.4,
        });
      }
    }
    // monitor + screen
    addBox(scene, 5, 20, 30, 0x1c2330, cx, 39, cz - 8, { roughness: 0.4 });
    addBox(scene, 1, 16, 26, 0x1b4b7a, cx + 3.2, 39, cz - 8, {
      emissive: 0x1e5f9e,
      emissiveIntensity: 0.9,
      cast: false,
    });
    addBox(scene, 8, 2, 8, 0x2b2b2e, cx, 30, cz - 8);
    // keyboard and mug
    addBox(scene, 5, 2, 30, 0xd5d9e0, cx + 32, 29.8, cz - 6);
    addBox(scene, 8, 8, 8, 0xe17055, cx - 46, 33, cz - 38, { roughness: 0.5 });
    // desk plant and paper stack
    const potMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.8 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(5, 4, 7, 8), potMat);
    pot.position.set(cx - 90, 32.5, cz + 34);
    pot.castShadow = true;
    scene.add(pot);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(8, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x34a05a, roughness: 0.85 })
    );
    leaf.position.set(cx - 90, 42, cz + 34);
    leaf.castShadow = true;
    scene.add(leaf);
    addBox(scene, 22, 1.8, 17, 0xf2f4f7, cx - 44, 30, cz + 36, { cast: false });
    addBox(scene, 20, 1.8, 15, 0xe3e7ee, cx - 43, 31.8, cz + 36.5, { cast: false });
  } else if (o.type === "printer") {
    addBox(scene, 62, 34, 58, 0xcfd4db, cx, 18, cz, { roughness: 0.5 });
    addBox(scene, 48, 3, 42, 0x30343c, cx, 36, cz);
    addBox(scene, 10, 6, 1, 0xff6a3d, cx + 18, 25, cz + 29.2, {
      emissive: 0xff5a2a,
      emissiveIntensity: 1.2,
      cast: false,
    });
    addBox(scene, 36, 3, 26, 0xf2f4f7, cx - 6, 40, cz, { cast: false });
  } else if (o.type === "tower") {
    addBox(scene, o.w - 4, 34, o.h - 4, 0x9a8460, cx, 17, cz, { roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      addBox(scene, o.w - 14, 2, o.h - 14, 0x6f5d40, cx, 12 + i * 8, cz, { cast: false });
    }
  } else if (o.type === "filecab") {
    addBox(scene, o.w, 84, o.h, 0x4c5060, cx, 42, cz, { metalness: 0.4, roughness: 0.5 });
    for (let i = 0; i < 4; i++) {
      addBox(scene, o.w - 10, 18, 2, 0x5c6274, cx, 12 + i * 20, cz + o.h / 2 + 0.5, {
        metalness: 0.4,
        roughness: 0.45,
      });
      addBox(scene, 16, 2.5, 2.5, 0xb9c0cc, cx, 17 + i * 20, cz + o.h / 2 + 2, {
        metalness: 0.8,
        roughness: 0.3,
      });
    }
  } else if (o.type === "plant") {
    const px = cx;
    const pz = cz;
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 12, 20, 12),
      new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.8 })
    );
    pot.position.set(px, 10, pz);
    pot.castShadow = true;
    pot.receiveShadow = true;
    scene.add(pot);
    const leafA = new THREE.MeshStandardMaterial({ color: 0x2f8f4e, roughness: 0.8 });
    const leafB = new THREE.MeshStandardMaterial({ color: 0x3fa862, roughness: 0.8 });
    const stems = [
      [0, 28, 0, 13],
      [6, 46, 4, 11],
      [-6, 42, -4, 11],
      [3, 64, -3, 11],
      [-4, 62, 6, 10],
      [2, 84, 2, 9],
      [-3, 100, -3, 8],
    ];
    stems.forEach(([sx, sy, sz, r], i) => {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i % 2 ? leafB : leafA);
      blob.position.set(px + sx, sy, pz + sz);
      blob.castShadow = true;
      scene.add(blob);
    });
  } else if (o.type === "cooler") {
    const px = cx;
    const pz = cz;
    addBox(scene, 42, 42, 38, 0xe8ecf2, px, 21, pz, { roughness: 0.5 });
    addBox(scene, 34, 8, 5, 0x2f3a4a, px, 31, pz + 19.5, { cast: false });
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 32, 14),
      new THREE.MeshStandardMaterial({ color: 0x5db8f0, roughness: 0.25, transparent: true, opacity: 0.9 })
    );
    bottle.position.set(px, 60, pz);
    bottle.castShadow = true;
    scene.add(bottle);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(4, 4, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
    );
    cup.position.set(px - 9, 45, pz + 13);
    scene.add(cup);
  } else if (o.type === "shelf") {
    const z0 = o.z;
    addBox(scene, 34, 130, o.h, 0x4a3626, 61, 65, z0 + o.h / 2, { roughness: 0.8 });
    const bookColors = [0xe17055, 0x3498db, 0x27ae60, 0xf39c12, 0x9b59b6, 0xe8e2d0, 0x2c3e50];
    for (let s = 0; s < 4; s++) {
      const sy = 10 + s * 30;
      addBox(scene, 30, 3, o.h - 8, 0x3a2a1c, 63, sy, z0 + o.h / 2, { cast: false });
      for (let b = 0; b < 13; b++) {
        if ((b + s) % 5 === 4) continue;
        const bh = 13 + ((b * 3 + s * 2) % 8);
        const col = bookColors[(b + s * 2) % bookColors.length];
        addBox(scene, 11, bh, 14, col, 66, sy + 1.5 + bh / 2, z0 + 16 + b * 15.2, { cast: false });
      }
    }
  }
}

// ---------- Chairs ----------
function createChairMesh(color, skin, hair) {
  const g = new THREE.Group();
  // The pivot sits at the middle of the chair, so tips and flips turn around the centre and never dig into the floor.
  const pivot = new THREE.Group();
  pivot.position.y = 30;
  g.add(pivot);
  const body = new THREE.Group();
  body.position.y = -30;
  pivot.add(body);

  const colorMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x24262e, roughness: 0.6, metalness: 0.3 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.35, metalness: 0.8 });

  // 5-star wheeled base
  const wheelGeo = new THREE.SphereGeometry(3, 10, 8);
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Group();
    leg.rotation.y = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(boxGeo, darkMat);
    spoke.scale.set(22, 2.6, 4.2);
    spoke.position.set(11, 4, 0);
    leg.add(spoke);
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.position.set(21, 3, 0);
    leg.add(wheel);
    body.add(leg);
  }

  // Gas cylinder
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 14, 12), metalMat);
  cyl.position.set(0, 13, 0);
  body.add(cyl);

  // Seat
  const seat = new THREE.Mesh(boxGeo, colorMat);
  seat.scale.set(26, 5, 26);
  seat.position.set(0, 23, 0);
  body.add(seat);

  const padMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02 });
  const seatPad = new THREE.Mesh(boxGeo, padMat);
  seatPad.scale.set(22, 2, 22);
  seatPad.position.set(0, 26, 0);
  body.add(seatPad);

  // Backrest (leans back)
  const back = new THREE.Group();
  back.position.set(-12, 24, 0);
  back.rotation.z = 0.14;
  const backPad = new THREE.Mesh(boxGeo, colorMat);
  backPad.scale.set(5, 22, 24);
  backPad.position.set(0, 12, 0);
  back.add(backPad);
  body.add(back);

  // Armrests
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(boxGeo, darkMat);
    post.scale.set(3.4, 8, 3.4);
    post.position.set(2, 29, side * 14.5);
    body.add(post);
    const arm = new THREE.Mesh(boxGeo, darkMat);
    arm.scale.set(18, 2.6, 4.5);
    arm.position.set(0, 34, side * 14.5);
    body.add(arm);
  }

  // ---------- Rider (person sitting on the chair) ----------
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.9 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2b3245, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1c1f27, roughness: 0.6 });

  const torso = new THREE.Mesh(boxGeo, colorMat);
  torso.scale.set(9, 15, 18);
  torso.position.set(-1.5, 36.5, 0);
  torso.rotation.z = -0.1;
  body.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 4, 10), skinMat);
  neck.position.set(0, 45, 0);
  body.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(5, 14, 12), skinMat);
  head.position.set(1, 51, 0);
  body.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(5.3, 14, 10), hairMat);
  hairCap.scale.set(1.0, 0.78, 1.04);
  hairCap.position.set(0.2, 53.2, 0);
  body.add(hairCap);

  // Googly eyes: they bulge and roll wildly when the rider gets knocked down.
  const eyes = [];
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.4 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(4.6, 52.4, side * 2.1);
    const white = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 10), eyeWhiteMat);
    eye.add(white);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), pupilMat);
    pupil.position.set(1.35, 0, 0);
    eye.add(pupil);
    body.add(eye);
    eyes.push({ group: eye, pupil, baseZ: side * 2.1, side });
  }

  // arms rest on the armrests (pivoted at the shoulders so they can flail when knocked)
  const arms = {};
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(-1, 42, side * 8.4);
    arm.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(6, -6.2, side * 3.2), 2.5, colorMat));
    arm.add(limb(new THREE.Vector3(6, -6.2, side * 3.2), new THREE.Vector3(2, -6.2, side * 6.1), 2.2, skinMat));
    body.add(arm);
    arms[side < 0 ? "left" : "right"] = arm;
  }

  // legs: pivoted at the hip so they paddle and steer on the floor
  const legs = {};
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(-3, 29, side * 5.6);
    const knee = new THREE.Vector3(13, -1, 0);
    const foot = new THREE.Vector3(14, -25, 0);
    leg.add(limb(new THREE.Vector3(0, 0, 0), knee, 2.8, pantsMat));
    leg.add(limb(knee, foot, 2.6, pantsMat));
    const shoe = new THREE.Mesh(boxGeo, shoeMat);
    shoe.scale.set(8, 3.4, 5.6);
    shoe.position.set(16, -25.6, 0);
    leg.add(shoe);
    body.add(leg);
    legs[side < 0 ? "left" : "right"] = leg;
  }

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  g.userData.body = body;
  g.userData.pivot = pivot;
  g.userData.legs = legs;
  g.userData.arms = arms;
  g.userData.eyes = eyes;
  // Materials that follow the paint job (seat, back and shirt).
  g.userData.paintMats = [colorMat, padMat];
  return g;
}

function drawLabel(sp, text, color, isPlayer) {
  const u = sp.userData;
  const g = u.canvas.getContext("2d");
  g.clearRect(0, 0, 256, 64);
  g.fillStyle = "rgba(8,12,24,0.74)";
  g.beginPath();
  g.roundRect(20, 8, 216, 46, 14);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.arc(48, 31, 8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = "700 25px ui-sans-serif, system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(isPlayer ? "★ You" : text, 146, 32);
  u.tex.needsUpdate = true;
}

function createLabel(text, color, isPlayer) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(52, 13, 1);
  sp.userData = { canvas: c, tex, text, isPlayer };
  drawLabel(sp, text, color, isPlayer);
  return sp;
}

function paintLabel(sp, color) {
  const u = sp.userData;
  if (u) drawLabel(sp, u.text, color, u.isPlayer);
}

const chairs = [];
let racers = [];
let player = null;

function createChair(x, z, color, name, isPlayer, skin, hair) {
  const mesh = createChairMesh(color, skin, hair);
  const label = createLabel(name, color, isPlayer);
  scene.add(mesh);
  scene.add(label);
  // Bubble that shows while a shield is active. Hidden until then.
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(27, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0x5cf0ff,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  shieldMesh.position.y = 24;
  shieldMesh.visible = false;
  mesh.add(shieldMesh);
  return {
    x,
    z,
    heading: 0,
    vx: 0,
    vz: 0,
    speed: 0,
    vr: 0,
    color,
    name,
    isPlayer,
    laps: 0,
    finished: false,
    finishTime: 0,
    lastSide: undefined,
    score: 0,
    eliminated: false,
    wp: 0,
    cp: 0,
    lapStart: 0,
    bestLap: 0,
    stuckT: 0,
    recoverT: 0,
    nitro: 60,
    boosting: false,
    lean: 0,
    diff: 0,
    dist: 0,
    kickT: 0,
    kickCd: 0,
    sideCd: 0,
    kickType: "front",
    kickSide: 1,
    knockedT: 0,
    knockAge: 0,
    knockType: "front",
    spin: 0,
    tip: 0,
    tumble: 0,
    tumbleVis: 0,
    spinKick: 0,
    fxCd: 0,
    trailT: 0,
    boostT: 0,
    boostCd: 0,
    driftT: 0,
    driftTier: 0,
    driftFxT: 0,
    miniT: 0,
    miniTier: 0,
    startBoostT: 0,
    combo: 0,
    comboT: 0,
    draft: false,
    draftT: 0,
    paper: 3,
    paperRegen: 0,
    paperCd: 0,
    throwT: 0,
    r: CHAIR_R,
    skidTimer: 0,
    scrapeT: 0,
    knockBy: null,
    padCd: 0,
    shieldT: 0,
    topSpeed: 0,
    kos: 0,
    bestCombo: 0,
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
    boostHeld: false,
    baseSpeed: 0,
    steerSpeed: 0,
    mesh,
    label,
    shieldMesh,
  };
}

function buildChairs() {
  player = createChair(START_GRID[0].x, START_GRID[0].z, "#a78bfa", "You", true, "#f0c39b", "#3a2a1c");
  chairs.push(player);
  for (let i = 0; i < EMPLOYEES.length; i++) {
    const e = EMPLOYEES[i];
    const s = START_GRID[i + 1];
    const c = createChair(s.x, s.z, e.color, e.name, false, e.skin, e.hair);
    c.baseSpeed = e.baseSpeed;
    c.steerSpeed = e.steerSpeed;
    chairs.push(c);
  }
}

// ---------- Collisions ----------
function collideBounds(c) {
  const b = TRACK.bounds;
  const minX = b.x + c.r;
  const maxX = b.x + b.w - c.r;
  const minZ = b.z + c.r;
  const maxZ = b.z + b.h - c.r;
  if (c.x < minX) {
    c.x = minX;
    if (c.vx < 0) {
      if (-c.vx > 110) staticCrashFx(c, minX, c.z, -c.vx);
      c.vx = -c.vx * 0.3;
    }
  }
  if (c.x > maxX) {
    c.x = maxX;
    if (c.vx > 0) {
      if (c.vx > 110) staticCrashFx(c, maxX, c.z, c.vx);
      c.vx = -c.vx * 0.3;
    }
  }
  if (c.z < minZ) {
    c.z = minZ;
    if (c.vz < 0) {
      if (-c.vz > 110) staticCrashFx(c, c.x, minZ, -c.vz);
      c.vz = -c.vz * 0.3;
    }
  }
  if (c.z > maxZ) {
    c.z = maxZ;
    if (c.vz > 0) {
      if (c.vz > 110) staticCrashFx(c, c.x, maxZ, c.vz);
      c.vz = -c.vz * 0.3;
    }
  }
}

function collideStatic(c) {
  for (const o of OBSTACLES) {
    const nx = clamp(c.x, o.x, o.x + o.w);
    const nz = clamp(c.z, o.z, o.z + o.h);
    let dx = c.x - nx;
    let dz = c.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < c.r * c.r) {
      if (d2 < 0.0001) {
        // Center is inside the box: push out through the nearest face.
        const left = c.x - o.x;
        const right = o.x + o.w - c.x;
        const top = c.z - o.z;
        const bottom = o.z + o.h - c.z;
        const m = Math.min(left, right, top, bottom);
        if (m === left) c.x = o.x - c.r;
        else if (m === right) c.x = o.x + o.w + c.r;
        else if (m === top) c.z = o.z - c.r;
        else c.z = o.z + o.h + c.r;
        c.vx *= 0.6;
        c.vz *= 0.6;
      } else {
        const d = Math.sqrt(d2);
        const nxu = dx / d;
        const nzu = dz / d;
        c.x += nxu * (c.r - d);
        c.z += nzu * (c.r - d);
        const vn = c.vx * nxu + c.vz * nzu;
        if (vn < 0) {
          const impact = -vn;
          c.vx -= vn * nxu * 1.25;
          c.vz -= vn * nzu * 1.25;
          const loss = Math.min(0.3, impact / 1200);
          c.vx *= 1 - loss;
          c.vz *= 1 - loss;
          if (impact > 110) staticCrashFx(c, c.x - nxu * c.r, c.z - nzu * c.r, impact);
        }
      }
    }
  }
  collideBounds(c);
}

// Sparks, popups and shake when a chair slams into a wall or a desk.
const WALL_LINES = ["CRASH!", "BONK!", "OOF!", "MY DESK!", "CLANG!", "WALL SLAM!"];
const CRASH_LINES = ["CRASH!", "CLANG!", "SMASH!", "OOF!"];
const RAM_LINES = ["RAMMED!", "SMASH!", "SPEED DEMON!", "GET OUTTA MY WAY!"];
const STRIKE_LINES = ["STRIKE!", "BOWLING!", "CHAIN KO!", "PINBALL!"];

function staticCrashFx(c, x, z, impact) {
  if (c.fxCd > 0) return;
  c.fxCd = 0.3;
  spawnParticles(x, 18, z, Math.min(22, 6 + Math.floor(impact / 22)), 0xffb347, Math.min(320, impact * 1.1), 0.55);
  if (c.isPlayer) shake = Math.min(1, shake + Math.min(0.75, impact / 420));
  else if (Math.hypot(c.x - player.x, c.z - player.z) < 220) shake = Math.min(1, shake + Math.min(0.35, impact / 900));
  if (c.isPlayer || Math.hypot(c.x - player.x, c.z - player.z) < 300) sfx("crash");
  if (impact > 185) {
    popText(x, z, pick(WALL_LINES));
    if (c.knockedT <= 0 && impact > 300 && !c.isPlayer) knockChair(c, -c.vx, -c.vz, 0.7, "front", null, null);
  }
}

// Chair vs chair: elastic bounces, spin from off-centre hits, boost rams and chain knock-downs.
function resolveChairCollisions() {
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      const d2 = dx * dx + dz * dz;
      const minD = a.r + b.r + 2;
      if (d2 < minD * minD) {
        let d = Math.sqrt(d2);
        if (d < 0.001) {
          dx = 1;
          dz = 0;
          d = 1;
        }
        // A chair that was just kicked passes its kicker for a moment, so the kicker never crashes into their own kick.
        if ((a.knockedT > 0 && a.knockAge < 0.3 && a.knockBy === b) || (b.knockedT > 0 && b.knockAge < 0.3 && b.knockBy === a)) {
          collideBounds(a);
          collideBounds(b);
          continue;
        }
        const nx = dx / d;
        const nz = dz / d;
        const push = (minD - d) / 2;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;

        const avx = a.vx;
        const avz = a.vz;
        const bvx = b.vx;
        const bvz = b.vz;
        const vn = (bvx - avx) * nx + (bvz - avz) * nz;
        if (vn < 0) {
          const closing = -vn;
          // Bounce harder when a knocked chair is flying around.
          const e = 0.55 + (a.knockedT > 0 || b.knockedT > 0 ? 0.4 : 0);
          const imp = (1 + e) * 0.5 * closing;
          a.vx -= nx * imp;
          a.vz -= nz * imp;
          b.vx += nx * imp;
          b.vz += nz * imp;

          // Off-centre hits make both chairs spin.
          const sideA = Math.cos(a.heading) * nz - Math.sin(a.heading) * nx;
          const sideB = Math.cos(b.heading) * -nz - Math.sin(b.heading) * -nx;
          a.spinKick = clamp(a.spinKick - sideA * closing * 0.016, -4.5, 4.5);
          b.spinKick = clamp(b.spinKick - sideB * closing * 0.016, -4.5, 4.5);

          // A flying chair bowls another racer over, but only if the knocked chair drives into the hit.
          // (A boosting chair that catches up to the rival it just kicked must not get bowled over itself.)
          const aN = avx * nx + avz * nz;
          const bN = bvx * nx + bvz * nz;
          // A flying chair never bowls over the chair that kicked it (for example after a wall bounce).
          const knockA = a.knockedT > 0 && b.knockedT <= 0 && a.knockBy !== b && aN - bN > 40;
          const knockB = b.knockedT > 0 && a.knockedT <= 0 && b.knockBy !== a && bN - aN > 40;
          if (closing > 70 && (knockA || knockB)) {
            // A flying chair bowls another racer over.
            if (knockA) knockChair(b, avx, avz, 0.8, "chain", a, pick(STRIKE_LINES));
            else knockChair(a, bvx, bvz, 0.8, "chain", b, pick(STRIKE_LINES));
          } else if (closing > 140 && (a.boosting || b.boosting)) {
            // Nitro ram knocks the other chair flying (the faster boosting chair is the attacker).
            const atk = a.boosting && (!b.boosting || a.speed >= b.speed) ? a : b;
            const vic = atk === a ? b : a;
            knockChair(vic, atk.vx, atk.vz, 1.0, "ram", atk, pick(RAM_LINES));
          } else if (closing > 95 && a.fxCd <= 0 && b.fxCd <= 0) {
            a.fxCd = b.fxCd = 0.3;
            const mx = (a.x + b.x) / 2;
            const mz = (a.z + b.z) / 2;
            spawnParticles(mx, 22, mz, Math.min(20, 6 + Math.floor(closing / 18)), 0xffe14d, Math.min(260, closing), 0.5);
            if (closing > 160) popText(mx, mz, pick(CRASH_LINES));
            shake = Math.min(1, shake + (a.isPlayer || b.isPlayer ? 0.42 : closing > 160 ? 0.22 : 0));
          }

          a.speed = Math.cos(a.heading) * a.vx + Math.sin(a.heading) * a.vz;
          b.speed = Math.cos(b.heading) * b.vx + Math.sin(b.heading) * b.vz;
        }
        collideBounds(a);
        collideBounds(b);
      }
    }
  }
}

// ---------- Player physics ----------
function updatePlayer(dt) {
  const p = player;
  if (p.kickCd > 0) p.kickCd -= dt;
  if (p.sideCd > 0) p.sideCd -= dt;
  if (p.kickT > 0) p.kickT -= dt;
  if (p.fxCd > 0) p.fxCd -= dt;
  if (p.miniT > 0) p.miniT -= dt;
  if (p.startBoostT > 0) p.startBoostT -= dt;
  if (p.paperCd > 0) p.paperCd -= dt;
  if (p.throwT > 0) p.throwT -= dt;
  if (p.padCd > 0) p.padCd -= dt;
  if (p.shieldT > 0) p.shieldT -= dt;
  // Paper balls reload slowly, one at a time.
  if (p.paper < paperMax()) {
    p.paperRegen += dt;
    if (p.paperRegen >= paperRegenTime()) {
      p.paperRegen = 0;
      p.paper++;
    }
  } else {
    p.paperRegen = 0;
  }
  if (p.comboT > 0) {
    p.comboT -= dt;
    if (p.comboT <= 0) p.combo = 0;
  }

  // Knocked down by a kick: spin out, no control, then recover.
  if (p.knockedT > 0) {
    p.knockedT -= dt;
    p.knockAge += dt;
    p.heading = normAngle(p.heading + p.spin * dt);
    p.spin *= Math.exp(-1.1 * dt);
    p.vx *= Math.exp(-1.3 * dt);
    p.vz *= Math.exp(-1.3 * dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    collideStatic(p);
    if (p.knockedT <= 0) {
      p.spin = 0;
      p.spinKick = 0;
      p.boosting = false;
      p.draft = false;
      p.draftT = 0;
      p.combo = 0;
      p.comboT = 0;
      p.driftT = 0;
      p.driftTier = 0;
      p.miniT = 0;
      p.miniTier = 0;
      p.startBoostT = 0;
      if (mode.kind === "derby") respawnDerby(p);
    }
    p.speed = Math.cos(p.heading) * p.vx + Math.sin(p.heading) * p.vz;
    return;
  }

  if (p.finished) {
    p.boosting = false;
    p.vx *= Math.exp(-1.5 * dt);
    p.vz *= Math.exp(-1.5 * dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.speed = Math.cos(p.heading) * p.vx + Math.sin(p.heading) * p.vz;
    collideStatic(p);
    return;
  }

  const steer = (p.right ? 1 : 0) - (p.left ? 1 : 0);
  const throttle = p.up ? 1 : 0;
  const brake = p.down ? 1 : 0;
  const drifting = p.handbrake;

  // Steering: speed dependent, reversed in reverse.
  const fwdBefore = Math.cos(p.heading) * p.vx + Math.sin(p.heading) * p.vz;
  const speedFactor = clamp(Math.abs(fwdBefore) / 150, 0, 1) * (fwdBefore < 0 ? -1 : 1);
  const turnRate = drifting ? 4.9 : 3.3 * (1 - 0.24 * clamp(Math.abs(fwdBefore) / 370, 0, 1));
  p.heading = normAngle(p.heading + steer * turnRate * dt * speedFactor + p.spinKick * dt);
  p.spinKick *= Math.exp(-3.4 * dt);
  if (Math.abs(p.spinKick) < 0.02) p.spinKick = 0;

  // New heading axes.
  const fx = Math.cos(p.heading);
  const fz = Math.sin(p.heading);
  const rx = -fz;
  const rz = fx;

  // Velocity in the heading frame.
  let vf = p.vx * fx + p.vz * fz;
  let vr = p.vx * rx + p.vz * rz;

  // Drift builds nitro and charges a turbo. Longer drifts give bigger turbo boosts.
  // Tier 1 (blue) after 0.35s, tier 2 (orange) after 0.8s, tier 3 (purple) after 1.35s.
  if (drifting && Math.abs(vf) > 60) {
    p.driftT += dt;
    p.driftTier = p.driftT > 1.35 ? 3 : p.driftT > 0.8 ? 2 : p.driftT > 0.35 ? 1 : 0;
    if (p.driftTier > 0 && dt > 0) {
      p.driftFxT -= dt;
      if (p.driftFxT <= 0) {
        p.driftFxT = p.driftTier === 3 ? 0.03 : 0.05;
        const col = p.driftTier === 3 ? 0xd98cff : p.driftTier === 2 ? 0xffa53d : 0x5cc8ff;
        const bx = p.x - fx * 8;
        const bz = p.z - fz * 8;
        spawnParticles(bx - rx * 9, 3, bz - rz * 9, 2, col, 75, 0.4);
        if (p.driftTier >= 2) spawnParticles(bx + rx * 9, 3, bz + rz * 9, 2, col, 75, 0.4);
      }
    }
  } else if (p.driftT > 0) {
    const tier = p.driftTier;
    if (tier > 0) {
      p.miniTier = tier;
      p.miniT = tier === 3 ? 1.3 : tier === 2 ? 0.85 : 0.5;
      if (tier >= 2)       popText(p.x, p.z, tier === 3 ? "ULTRA TURBO!" : "SUPER TURBO!");
      sfx(tier >= 2 ? "turbo" : "boost");
    }
    p.driftT = 0;
    p.driftTier = 0;
  }

  // Nitro (a rocket start gives the same boost for free).
  const nitroHeld = p.boostHeld && p.nitro > 1 && throttle > 0;
  const wasBoosting = p.boosting;
  p.boosting = nitroHeld || p.startBoostT > 0;
  if (p.boosting && !wasBoosting) sfx("nitro");
  if (nitroHeld) {
    p.nitro = Math.max(0, p.nitro - 34 * (1 - garage.nitro * 0.14) * dt);
  } else {
    p.nitro = Math.min(100, p.nitro + 8 * dt + Math.min(24, Math.abs(vr) * 0.08) + (drifting ? 14 * dt : 0));
  }

  // Slipstream: tuck in behind a rival for extra speed.
  p.draft = false;
  if (!drifting) {
    for (const o of racers) {
      if (o === p || o.finished || o.knockedT > 0) continue;
      const dx = o.x - p.x;
      const dz = o.z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 40 * 40 && d2 < 78 * 78) {
        const d = Math.sqrt(d2);
        if ((dx * fx + dz * fz) / d > 0.86 && Math.abs(fx * dz - fz * dx) / d < 0.34) {
          p.draft = true;
          break;
        }
      }
    }
  }
  // Slingshot: leave a long slipstream for a free mid-level turbo.
  if (p.draft) {
    p.draftT += dt;
  } else if (p.draftT > 0) {
    if (p.draftT > 0.7 && p.miniT <= 0) {
      p.miniTier = Math.max(p.miniTier, 2);
      p.miniT = 0.75;
      popText(p.x, p.z, "SLINGSHOT!");
      sfx("turbo");
      spawnParticles(p.x - fx * 18, 12, p.z - fz * 18, 16, 0x7db7ff, 160, 0.4);
    }
    p.draftT = 0;
  }

  let maxSpeed = (p.boosting ? 520 : 370) * (1 + garage.engine * 0.07);
  let accel = (p.boosting ? 880 : 460) * (1 + garage.engine * 0.05);
  if (p.draft) {
    maxSpeed += 28;
    accel += 150;
  }
  if (p.miniT > 0) {
    maxSpeed += p.miniTier === 3 ? 105 : p.miniTier === 2 ? 75 : 50;
    accel += p.miniTier === 3 ? 420 : p.miniTier === 2 ? 320 : 260;
  }

  if (throttle) {
    // Only accelerate up to the current cap; speed above it (after a boost ends) bleeds off below.
    if (vf < maxSpeed) vf = Math.min(maxSpeed, vf + accel * dt);
  } else if (brake) {
    if (vf > 6) vf -= 640 * dt;
    else vf = Math.max(-150, vf - 220 * dt);
  } else {
    vf *= Math.exp(-1.1 * dt);
    if (Math.abs(vf) < 3) vf = 0;
  }
  if (drifting) vf *= Math.exp(-0.4 * dt);
  if (vf > maxSpeed) vf = Math.max(maxSpeed, vf - 600 * dt);
  if (vf < -160) vf = -160;

  // Lateral grip: low grip while drifting means the chair slides.
  const grip = drifting ? 1.25 : 7.5;
  vr *= Math.exp(-grip * dt);
  if (!drifting && Math.abs(vr) < 1) vr = 0;

  p.vx = fx * vf + rx * vr;
  p.vz = fz * vf + rz * vr;
  p.speed = vf;
  p.vr = vr;
  if (Math.abs(vf) > p.topSpeed) p.topSpeed = Math.abs(vf);
  p.dist += Math.abs(vf) * dt;

  p.x += p.vx * dt;
  p.z += p.vz * dt;

  collideStatic(p);
  takePickups(p);
  takePads(p);
  takeShields(p);

  // Skid marks and dust when sliding sideways.
  p.skidTimer -= dt;
  if (p.skidTimer <= 0 && Math.abs(vr) > 70 && Math.abs(vf) > 60) {
    p.skidTimer = 0.05;
    const bx = p.x - fx * 8;
    const bz = p.z - fz * 8;
    spawnSkid(bx + rx * 9, bz + rz * 9, p.heading);
    spawnSkid(bx - rx * 9, bz - rz * 9, p.heading);
    spawnParticles(bx, 3, bz, 2, 0xaab2c2, 55, 0.35);
  }

  // Nitro flames.
  if (p.boosting && dt > 0) {
    p.trailT -= dt;
    if (p.trailT <= 0) {
      p.trailT = 0.045;
      spawnParticles(p.x - fx * 18, 12, p.z - fz * 18, 3, 0x7db7ff, 120, 0.3);
    }
  }

  if (mode.kind !== "derby") {
    const ev = checkProgress(p, timeElapsed, mode.finishX, mode.checkpoints, mode.laps);
    if (ev === "lap" && (mode.kind === "race" || mode.kind === "timeattack")) {
      const finalLap = p.laps >= mode.laps - 1;
      popText(p.x, p.z, finalLap ? "FINAL LAP!" : `LAP ${p.laps + 1}/${mode.laps}`);
      sfx("lap");
    } else if (ev === "finish") {
      popText(p.x, p.z, "FINISH!");
      sfx("finish");
      shake = Math.min(1, shake + 0.3);
    }
  }
}

// ---------- AI physics ----------
function nearestWaypoint(c) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < activeWaypoints.length; i++) {
    const d = (activeWaypoints[i].x - c.x) ** 2 + (activeWaypoints[i].z - c.z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function updateAI(c, dt) {
  if (c.kickCd > 0) c.kickCd -= dt;
  if (c.kickT > 0) c.kickT -= dt;
  if (c.fxCd > 0) c.fxCd -= dt;
  if (c.boostT > 0) c.boostT -= dt;
  if (c.boostCd > 0) c.boostCd -= dt;
  if (c.padCd > 0) c.padCd -= dt;
  if (c.shieldT > 0) c.shieldT -= dt;
  c.boosting = c.boostT > 0 && c.knockedT <= 0;
  if (c.finished) {
    c.vx *= Math.exp(-1.5 * dt);
    c.vz *= Math.exp(-1.5 * dt);
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    collideStatic(c);
    c.speed = Math.cos(c.heading) * c.vx + Math.sin(c.heading) * c.vz;
    return;
  }

  // Knocked down: spin out, lose control, then recover.
  if (c.knockedT > 0) {
    c.knockedT -= dt;
    c.knockAge += dt;
    c.heading = normAngle(c.heading + c.spin * dt);
    c.spin *= Math.exp(-1.1 * dt);
    c.vx *= Math.exp(-1.3 * dt);
    c.vz *= Math.exp(-1.3 * dt);
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    collideStatic(c);
    c.speed = Math.cos(c.heading) * c.vx + Math.sin(c.heading) * c.vz;
    c.dist += Math.abs(c.speed) * dt;
    if (c.knockedT <= 0) {
      c.stuckT = 0;
      c.recoverT = 0;
      c.spin = 0;
      c.spinKick = 0;
      if (mode.kind === "derby") respawnDerby(c);
      else c.wp = nearestWaypoint(c);
    }
    return;
  }

  // Demolition Derby: no route, just hunt rivals.
  if (mode.kind === "derby") {
    updateDerbyAI(c, dt);
    return;
  }

  // Spin from crashes dies away quickly.
  c.heading = normAngle(c.heading + c.spinKick * dt);
  c.spinKick *= Math.exp(-3.4 * dt);
  if (Math.abs(c.spinKick) < 0.02) c.spinKick = 0;

  let wp = activeWaypoints[c.wp];
  if ((wp.x - c.x) * (wp.x - c.x) + (wp.z - c.z) * (wp.z - c.z) < 80 * 80) {
    c.wp = (c.wp + 1) % activeWaypoints.length;
    wp = activeWaypoints[c.wp];
  }
  const nextWp = activeWaypoints[(c.wp + 1) % activeWaypoints.length];

  // Aim a little toward the next waypoint when close, to smooth corners.
  const distWp = Math.hypot(wp.x - c.x, wp.z - c.z);
  const blend = clamp(1 - distWp / 130, 0, 0.55);
  const aimX = lerp(wp.x, nextWp.x, blend);
  const aimZ = lerp(wp.z, nextWp.z, blend);
  const desired = Math.atan2(aimZ - c.z, aimX - c.x);
  const diff = normAngle(desired - c.heading);
  c.diff = diff;

  // Unstick recovery: back up briefly when blocked.
  if (c.recoverT > 0) {
    c.recoverT -= dt;
    c.heading = normAngle(c.heading + (diff > 0 ? -1 : 1) * 2.2 * dt);
    const rfx = Math.cos(c.heading);
    const rfz = Math.sin(c.heading);
    const rk = 1 - Math.exp(-6 * dt);
    c.vx += (-rfx * 120 - c.vx) * rk;
    c.vz += (-rfz * 120 - c.vz) * rk;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    collideStatic(c);
    c.speed = rfx * c.vx + rfz * c.vz;
    return;
  }

  if (Math.abs(c.speed) < 30) c.stuckT += dt;
  else c.stuckT = 0;
  if (c.stuckT > 0.5) {
    c.stuckT = 0;
    c.recoverT = 0.6;
  }

  const fx = Math.cos(c.heading);
  const fz = Math.sin(c.heading);

  // Kick rivals in front to fight for position.
  if (c.kickCd <= 0 && timeElapsed > 2.5 && Math.abs(c.speed) > 80) {
    for (const o of racers) {
      if (o === c || o.finished || o.knockedT > 0) continue;
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.01 || d > 58) continue;
      if ((dx * fx + dz * fz) / d < 0.55) continue;
      c.kickCd = (6 + Math.random() * 4) * heat.aiKick;
      c.kickT = 0.35;
      c.kickType = "front";
      knockChair(o, dx / d, dz / d, 0.8, "front", c, pick(KICK_LINES));
      break;
    }
  }

  // Steer away from other chairs ahead, and slow if one is right in front.
  let avoid = 0;
  let slowForChair = 0;
  for (const o of racers) {
    if (o === c) continue;
    const ox = o.x - c.x;
    const oz = o.z - c.z;
    const d2 = ox * ox + oz * oz;
    if (d2 > 0.01 && d2 < 80 * 80) {
      const d = Math.sqrt(d2);
      const ahead = (ox * fx + oz * fz) / d;
      if (ahead > 0.72) {
        const side = fx * oz - fz * ox;
        const closeness = 1 - d / 80;
        let steerSide;
        if (Math.abs(side) < 4) steerSide = c.z > wp.z ? -1 : 1;
        else steerSide = side > 0 ? -1 : 1;
        avoid += steerSide * closeness * 1.9;
        if (d < 52) slowForChair = Math.max(slowForChair, 1 - d / 52);
      }
    }
  }

  // Steer around obstacles and walls just ahead; pick a free side.
  const blockedAt = (px, pz) => {
    const b = TRACK.bounds;
    if (px < b.x + 24 || px > b.x + b.w - 24 || pz < b.z + 24 || pz > b.z + b.h - 24) return true;
    for (const o of OBSTACLES) {
      if (px > o.x - 10 && px < o.x + o.w + 10 && pz > o.z - 10 && pz < o.z + o.h + 10) return true;
    }
    return false;
  };
  if (blockedAt(c.x + fx * 56, c.z + fz * 56) || blockedAt(c.x + fx * 30, c.z + fz * 30)) {
    const freeR = !blockedAt(c.x + Math.cos(c.heading + 0.55) * 48, c.z + Math.sin(c.heading + 0.55) * 48);
    const freeL = !blockedAt(c.x + Math.cos(c.heading - 0.55) * 48, c.z + Math.sin(c.heading - 0.55) * 48);
    if (freeR && !freeL) avoid += 1.1;
    else if (freeL && !freeR) avoid -= 1.1;
    else if (freeR && freeL) avoid += wp.z > c.z ? 0.6 : -0.6;
    else {
      avoid += c.z > wp.z ? -0.9 : 0.9;
      slowForChair = Math.max(slowForChair, 0.6);
    }
  }
  avoid = clamp(avoid, -1.3, 1.3);

  const steerCmd = clamp(diff + avoid, -1, 1);
  c.heading = normAngle(c.heading + steerCmd * c.steerSpeed * dt);

  // Slow down for sharp corners.
  const a1 = Math.atan2(wp.z - c.z, wp.x - c.x);
  const a2 = Math.atan2(nextWp.z - wp.z, nextWp.x - wp.x);
  const corner = Math.abs(normAngle(a2 - a1));
  const cornerSlow = clamp(corner / 1.5, 0, 1) * clamp(1 - distWp / 300, 0, 1);

  // Light rubber band: push a little when far behind, ease off when far ahead.
  const gap = progressScore(player, TRACK.finish.x) - progressScore(c, TRACK.finish.x);
  let paceBoost = 1;
  if (gap > 30000) paceBoost = 1.08;
  else if (gap < -30000) paceBoost = 0.93;

  // Nitro burst on the straights.
  if (timeElapsed > 4 && c.boostCd <= 0 && c.boostT <= 0 && cornerSlow < 0.08 && distWp > 140 && c.speed > c.baseSpeed * 0.8) {
    c.boostT = (1.1 + Math.random() * 0.6) * heat.aiBoost;
    c.boostCd = 6 + Math.random() * 5;
    c.boosting = true;
  }
  const boostMul = c.boostT > 0 ? 1.22 : 1;

  const target =
    c.baseSpeed *
    heat.aiSpeed *
    paceBoost *
    boostMul *
    (1 - 0.55 * cornerSlow) *
    (1 - 0.35 * slowForChair) *
    (1 - 0.35 * Math.min(1, Math.abs(steerCmd) / 1.6));

  let spd = c.speed;
  if (spd < target) spd = Math.min(target, spd + (spd < 0 ? 620 : 380) * dt);
  else spd = Math.max(target, spd - 380 * dt);

  const nfx = Math.cos(c.heading);
  const nfz = Math.sin(c.heading);
  c.vx = nfx * spd;
  c.vz = nfz * spd;

  c.x += c.vx * dt;
  c.z += c.vz * dt;
  collideStatic(c);
  takePickups(c);
  takePads(c);
  takeShields(c);
  c.speed = nfx * c.vx + nfz * c.vz;
  c.dist += Math.abs(spd) * dt;

  // Nitro flames.
  if (c.boosting && dt > 0) {
    c.trailT -= dt;
    if (c.trailT <= 0) {
      c.trailT = 0.06;
      spawnParticles(c.x - nfx * 18, 12, c.z - nfz * 18, 2, 0x7db7ff, 100, 0.3);
    }
  }

  if (mode.kind !== "derby") {
    const ev = checkProgress(c, timeElapsed, mode.finishX, mode.checkpoints, mode.laps);
    if (ev === "finish") popText(c.x, c.z, `${c.name.split(" ")[0].toUpperCase()} FINISHED!`);
  }
}

// ---------- Kicking ----------
const KICK_LINES = ["BONK!", "WHAM!", "YEET!", "OOF!", "KICKED!", "BOING!", "PUNT!", "KA-POW!"];
const SIDE_LINES = ["SIDE SWIPE!", "YEET!", "SHORYUKEN!", "GET REKT!", "KA-POW!"];
const BOOST_LINES = ["BOOST KICK!", "MEGA KICK!", "HOME RUN!", "THUNDER KICK!"];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// kind: "front" (E / F) or "side" (Q). Kicking while nitro is on gives a Super Kick.
function tryKick(kind = "front") {
  const p = player;
  if (raceState !== "racing" || p.finished || p.knockedT > 0) return;
  if (kind === "front" ? p.kickCd > 0 : p.sideCd > 0) return;

  const superKick = p.boosting && p.nitro >= 18;
  if (superKick) p.nitro -= 18;
  const power = superKick ? 1.45 : 1;

  const kickMul = 1 - garage.kick * 0.12;
  if (kind === "front") {
    p.kickCd = 0.9 * kickMul;
    p.kickT = 0.35;
  } else {
    p.sideCd = 1.1 * kickMul;
    p.kickT = 0.4;
  }
  p.kickType = kind;
  sfx("swing");

  const fx = Math.cos(p.heading);
  const fz = Math.sin(p.heading);
  let hit = false;
  for (const o of racers) {
    if (o === p || o.finished || o.knockedT > 0) continue;
    const dx = o.x - p.x;
    const dz = o.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) continue;
    const ahead = (dx * fx + dz * fz) / d;
    const side = (fx * dz - fz * dx) / d; // > 0 means the rival is on your right
    const label = superKick ? pick(BOOST_LINES) : null;
    if (kind === "front") {
      if (d > 72 || ahead < 0.35) continue;
      if (knockChair(o, dx / d, dz / d, power, "front", p, label)) {
        hit = true;
        // Lunge forward into the hit.
        p.vx += fx * 85 * power;
        p.vz += fz * 85 * power;
      }
    } else {
      if (d > 66 || Math.abs(side) < 0.42) continue;
      const dir = side > 0 ? 1 : -1;
      // Push mostly sideways, a little forward.
      const kx = -fz * dir + fx * 0.35;
      const kz = fx * dir + fz * 0.35;
      if (knockChair(o, kx, kz, power * 1.15, "side", p, label)) {
        hit = true;
        p.kickSide = dir;
        p.vx += -fz * dir * 70;
        p.vz += fx * dir * 70;
      }
    }
  }
  if (hit) shake = Math.min(1, shake + 0.35);
}

function knockChair(target, dirX, dirZ, power = 1, kind = "front", attacker = null, label = null) {
  if (target.knockedT > 0 || target.finished) return false;
  const d = Math.hypot(dirX, dirZ) || 1;
  dirX /= d;
  dirZ /= d;

  // A shield bubble soaks up the hit and pops.
  if (target.shieldT > 0) {
    target.shieldT = 0;
    spawnParticles(target.x, 24, target.z, 26, 0x5cf0ff, 260, 0.6);
    popText(target.x, target.z, target.isPlayer ? "SHIELD BLOCK!" : "BLOCKED!");
    sfx("block");
    shake = Math.min(1, shake + 0.2);
    // The bubble bounces the attacker back.
    if (attacker && attacker !== target && attacker.knockedT <= 0 && !attacker.finished) {
      attacker.vx = -dirX * 260 * power;
      attacker.vz = -dirZ * 260 * power;
      attacker.spinKick = (Math.random() < 0.5 ? -1 : 1) * 3.5;
      spawnParticles(attacker.x, 18, attacker.z, 8, 0x7df9ff, 150, 0.4);
      if (attacker.isPlayer) {
        flashHurt();
        popText(attacker.x, attacker.z, "BOUNCED!");
      }
    }
    return false;
  }

  target.knockedT = 1.5 + 0.5 * power + Math.random() * 0.4;
  target.knockAge = 0;
  target.knockType = kind;
  target.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 3 + power);
  target.knockBy = attacker;
  // Front kick: cartwheels over the nose. Side kick: barrel rolls sideways. Super kick: two flips.
  // Always a whole number of flips, so the chair lands on its wheels.
  target.tumble = (Math.random() < 0.5 ? -1 : 1) * Math.PI * (power > 1.2 ? 4 : 2);
  const imp = (kind === "side" ? 400 : 330) * power;
  target.vx = target.vx * 0.3 + dirX * imp;
  target.vz = target.vz * 0.3 + dirZ * imp;
  target.speed *= 0.3;
  target.spinKick = 0;
  target.boosting = false;
  target.boostT = 0;
  target.x += dirX * 7;
  target.z += dirZ * 7;

  spawnParticles(target.x, 26, target.z, 24 + Math.floor(power * 10), 0xffd166, 270 * power, 0.6);
  popText(
    target.x,
    target.z,
    label || (kind === "side" ? pick(SIDE_LINES) : kind === "ram" ? pick(RAM_LINES) : pick(KICK_LINES))
  );
  shake = Math.min(1, shake + (target.isPlayer ? 0.5 : 0.6));
  if (target.isPlayer) {
    flashHurt();
    sfx("hit");
  } else if (attacker && attacker.isPlayer) {
    sfx("kick");
  }

  if (attacker && attacker !== target) {
    // Player combo: chain hits within 4 seconds for extra nitro, more derby points and a longer hit stop.
    if (attacker.isPlayer) {
      attacker.combo = attacker.comboT > 0 ? attacker.combo + 1 : 1;
      attacker.comboT = 4;
      attacker.kos++;
      if (attacker.combo > attacker.bestCombo) attacker.bestCombo = attacker.combo;
      attacker.nitro = Math.min(100, attacker.nitro + 12 + Math.min(18, (attacker.combo - 1) * 4));
      hitStop = Math.max(hitStop, attacker.combo >= 2 ? 0.075 : 0.055);
      // Short camera punch on a clean hit.
      punch = Math.max(punch, power > 1.2 ? 0.22 : 0.14);
      if (attacker.combo >= 2) popText(attacker.x, attacker.z, `COMBO x${attacker.combo}!`);
    } else if (target.isPlayer) {
      target.combo = 0;
      target.comboT = 0;
    }
    if (mode.kind === "derby") {
      const pts = kind === "chain" ? 200 : kind === "ram" ? 150 : kind === "side" ? 120 : 100;
      const comboTimes = attacker.isPlayer && attacker.combo > 1 ? 1 + 0.5 * (attacker.combo - 1) : 1;
      attacker.score += Math.round(pts * (power > 1.2 ? 2 : 1) * comboTimes);
    }
  }
  return true;
}

// ---------- Paper ball throw ----------
// Press C (or X) to throw a crumpled paper ball at the rival ahead. Ammo reloads over time.
const PAPER_MAX = 3;
const PAPER_REGEN = 4.5;
// Garage upgrades raise the paper stock and shorten the reload.
function paperMax() {
  return PAPER_MAX + garage.paper;
}
function paperRegenTime() {
  return PAPER_REGEN * (1 - garage.paper * 0.12);
}
const PAPER_LINES = ["PAPER CUT!", "DEADLINE!", "INBOX!", "MEMO'D!", "PAPER TRAIL!"];
const balls = [];
let ballGeo = null;
let ballMat = null;

function throwPaper() {
  const p = player;
  if (raceState !== "racing" || p.finished || p.knockedT > 0) return;
  if (p.paper < 1 || p.paperCd > 0) return;
  p.paper--;
  p.paperCd = 0.45;
  p.throwT = 0.28;
  p.paperRegen = 0;
  sfx("throw");
  if (!ballGeo) {
    ballGeo = new THREE.IcosahedronGeometry(5, 0);
    ballMat = new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.85, flatShading: true });
  }
  const fx = Math.cos(p.heading);
  const fz = Math.sin(p.heading);
  const mesh = new THREE.Mesh(ballGeo, ballMat);
  mesh.castShadow = true;
  scene.add(mesh);
  const spd = 600 + Math.max(0, p.speed) * 0.35;
  const x = p.x + fx * 18;
  const z = p.z + fz * 18;
  mesh.position.set(x, 26, z);
  balls.push({ mesh, x, y: 26, z, vx: fx * spd, vz: fz * spd, vy: 70, life: 1.5, owner: p, spin: 14 });
  spawnParticles(x, 20, z, 5, 0xffffff, 80, 0.3);
}

function updateBalls(dt) {
  const bb = TRACK.bounds;
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y += b.vy * dt;
    b.vy -= 260 * dt;
    b.mesh.position.set(b.x, Math.max(6, b.y), b.z);
    b.mesh.rotation.x += b.spin * dt;
    b.mesh.rotation.z += b.spin * 0.7 * dt;
    let dead =
      b.life <= 0 || b.x < bb.x || b.x > bb.x + bb.w || b.z < bb.z || b.z > bb.z + bb.h;
    if (!dead) {
      for (const o of OBSTACLES) {
        if (b.x > o.x && b.x < o.x + o.w && b.z > o.z && b.z < o.z + o.h) {
          dead = true;
          break;
        }
      }
    }
    if (!dead) {
      for (const o of racers) {
        if (o === b.owner || o.knockedT > 0 || o.finished || o.eliminated) continue;
        const dx = o.x - b.x;
        const dz = o.z - b.z;
        if (dx * dx + dz * dz < 21 * 21) {
          const d = Math.hypot(b.vx, b.vz) || 1;
          knockChair(o, b.vx / d, b.vz / d, 0.45, "front", b.owner, pick(PAPER_LINES));
          dead = true;
          break;
        }
      }
    }
    if (dead) {
      spawnParticles(b.x, Math.min(b.y, 20), b.z, 8, 0xf4f4ee, 110, 0.4);
      scene.remove(b.mesh);
      balls.splice(i, 1);
    }
  }
}

function clearBalls() {
  for (const b of balls) scene.remove(b.mesh);
  balls.length = 0;
}

// ---------- Comic popup text ----------
const popups = [];

function popText(x, z, text) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d");
  g.translate(256, 64);
  g.rotate(-0.1 + (Math.random() - 0.5) * 0.22);
  g.font = '900 76px Impact, "Arial Black", ui-sans-serif, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 16;
  g.strokeStyle = "#1b1030";
  g.strokeText(text, 0, 0);
  g.lineWidth = 6;
  g.strokeStyle = "#ffffff";
  g.strokeText(text, 0, 0);
  g.fillStyle = "#ffe14d";
  g.fillText(text, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(66, 16.5, 1);
  sp.position.set(x, 64, z);
  scene.add(sp);
  popups.push({ sp, mat, tex, life: 0.95, max: 0.95 });
}

function updatePopups(dt) {
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.sp);
      p.mat.dispose();
      p.tex.dispose();
      popups.splice(i, 1);
      continue;
    }
    const q = 1 - p.life / p.max;
    const pop = 1 + Math.sin(Math.min(1, q * 3.5) * Math.PI) * 0.45;
    const fade = Math.min(1, p.life / 0.3);
    p.sp.position.y = 64 + q * 30;
    p.sp.scale.set(66 * pop * fade, 16.5 * pop * fade, 1);
    p.mat.opacity = fade;
  }
}

function clearPopups() {
  for (const p of popups) {
    scene.remove(p.sp);
    p.mat.dispose();
    p.tex.dispose();
  }
  popups.length = 0;
}

// ---------- Particles (sparks, dust and nitro flames) ----------
const P_MAX = 240;
const pPos = new Float32Array(P_MAX * 3);
const pCol = new Float32Array(P_MAX * 3);
const pVel = new Float32Array(P_MAX * 3);
const pLife = new Float32Array(P_MAX);
const pMaxLife = new Float32Array(P_MAX);
const pBaseCol = new Float32Array(P_MAX * 3);
let pIndex = 0;
for (let i = 0; i < P_MAX; i++) pPos[i * 3 + 1] = -999;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
const pMat = new THREE.PointsMaterial({
  size: 3.4,
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const pPoints = new THREE.Points(pGeo, pMat);
pPoints.frustumCulled = false;
scene.add(pPoints);

function spawnParticles(x, y, z, n, hex, speed, up = 0.5) {
  const col = new THREE.Color(hex);
  for (let k = 0; k < n; k++) {
    const i = pIndex;
    pIndex = (pIndex + 1) % P_MAX;
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.65);
    pPos[i * 3] = x;
    pPos[i * 3 + 1] = y;
    pPos[i * 3 + 2] = z;
    pVel[i * 3] = Math.cos(a) * sp;
    pVel[i * 3 + 1] = (up + Math.random() * 0.7) * speed * 0.8;
    pVel[i * 3 + 2] = Math.sin(a) * sp;
    pLife[i] = 0.25 + Math.random() * 0.35;
    pMaxLife[i] = pLife[i];
    pBaseCol[i * 3] = col.r;
    pBaseCol[i * 3 + 1] = col.g;
    pBaseCol[i * 3 + 2] = col.b;
  }
}

function updateParticles(dt) {
  for (let i = 0; i < P_MAX; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    if (pLife[i] <= 0) {
      pPos[i * 3 + 1] = -999;
      pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0;
      continue;
    }
    pVel[i * 3 + 1] -= 260 * dt;
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    if (pPos[i * 3 + 1] < 1 && pVel[i * 3 + 1] < 0) {
      pPos[i * 3 + 1] = 1;
      pVel[i * 3 + 1] *= -0.35;
      pVel[i * 3] *= 0.7;
      pVel[i * 3 + 2] *= 0.7;
    }
    const f = clamp(pLife[i] / pMaxLife[i], 0, 1);
    pCol[i * 3] = pBaseCol[i * 3] * f;
    pCol[i * 3 + 1] = pBaseCol[i * 3 + 1] * f;
    pCol[i * 3 + 2] = pBaseCol[i * 3 + 2] * f;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}

function clearParticles() {
  for (let i = 0; i < P_MAX; i++) {
    pLife[i] = 0;
    pPos[i * 3 + 1] = -999;
    pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}

// ---------- Skid marks ----------
const skids = [];
const skidGeo = new THREE.PlaneGeometry(8, 5);

function spawnSkid(x, z, heading) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0b0d12,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const m = new THREE.Mesh(skidGeo, mat);
  m.rotation.order = "YXZ";
  m.rotation.y = -heading;
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.5, z);
  scene.add(m);
  skids.push({ m, life: 1.8 });
  if (skids.length > 160) {
    const old = skids.shift();
    scene.remove(old.m);
    old.m.material.dispose();
  }
}

function clearSkids() {
  for (const s of skids) {
    scene.remove(s.m);
    s.m.material.dispose();
  }
  skids.length = 0;
}

function updateSkids(dt) {
  for (let i = skids.length - 1; i >= 0; i--) {
    const s = skids[i];
    s.life -= dt;
    if (s.life <= 0) {
      scene.remove(s.m);
      s.m.material.dispose();
      skids.splice(i, 1);
      continue;
    }
    s.m.material.opacity = Math.min(0.5, s.life * 0.4);
  }
}

// ---------- Scene sync + camera ----------
function syncChair(c, dt) {
  let hopY = 0;
  if (c.knockedT > 0) {
    hopY =
      Math.max(0, Math.sin(clamp(c.knockAge / 0.55, 0, 1) * Math.PI)) * 24 +
      Math.max(0, Math.sin(clamp((c.knockAge - 0.55) / 0.5, 0, 1) * Math.PI)) * 8;
  }
  // Tipping over lifts the chair a little so no part of it dips below the floor; this also gives the bounce when it stands up.
  hopY += Math.sin(clamp(c.tip / 1.15, 0, 1) * Math.PI) * 12;
  c.mesh.position.set(c.x, hopY, c.z);
  c.mesh.rotation.y = -c.heading;
  const body = c.mesh.userData.pivot || c.mesh.userData.body;

  let targetLean = 0;
  let steerVis = 0;
  if (c.isPlayer) {
    steerVis = (c.right ? 1 : 0) - (c.left ? 1 : 0);
    targetLean = -steerVis * Math.min(1, Math.abs(c.speed) / 320) * 0.14;
  } else {
    steerVis = clamp(c.diff, -1, 1);
    targetLean = -steerVis * Math.min(1, Math.abs(c.speed) / 320) * 0.12;
  }
  const k = dt > 0 ? Math.min(1, dt * 8) : 1;

  // Tip over, hop and flip when knocked down.
  const tipTarget = c.knockedT > 0 ? 1.15 : 0;
  c.tip += (tipTarget - c.tip) * (dt > 0 ? Math.min(1, dt * 9) : 1);
  c.lean += (targetLean - c.lean) * k;
  let flipTarget = 0;
  if (c.knockedT > 0) {
    const q = clamp(c.knockAge / 0.8, 0, 1);
    flipTarget = c.tumble * (1 - Math.pow(1 - q, 3));
  } else if (Math.abs(c.tumbleVis) > Math.PI) {
    // Drop whole turns so the chair lands upright and never spins backwards while it gets up.
    c.tumbleVis -= Math.round(c.tumbleVis / (Math.PI * 2)) * Math.PI * 2;
  }
  c.tumbleVis += (flipTarget - c.tumbleVis) * (dt > 0 ? Math.min(1, dt * 6) : 1);
  if (c.knockType === "side") {
    body.rotation.z = c.lean + c.tip * 1.05;
    body.rotation.x = c.tumbleVis;
  } else {
    body.rotation.z = c.lean + c.tip * 1.05 + c.tumbleVis;
    body.rotation.x = 0;
  }

  const legs = c.mesh.userData.legs;
  const arms = c.mesh.userData.arms;
  const eyes = c.mesh.userData.eyes;

  if (c.knockedT > 0) {
    // Sparks fly as the chair skids along the floor.
    if (dt > 0) {
      c.scrapeT -= dt;
      if (c.scrapeT <= 0 && c.knockAge > 0.95 && Math.hypot(c.vx, c.vz) > 80) {
        c.scrapeT = 0.08;
        spawnParticles(c.x, 3, c.z, 2, 0xffd166, 55, 0.3);
      }
    }
    // Rider flails about wildly.
    const kt = c.knockAge;
    if (legs) {
      legs.left.rotation.z = 0.55 + Math.sin(kt * 22) * 0.75;
      legs.right.rotation.z = 0.55 + Math.sin(kt * 22 + 1.9) * 0.75;
      legs.left.rotation.x = Math.sin(kt * 17) * 0.65;
      legs.right.rotation.x = Math.sin(kt * 17 + 2.2) * 0.65;
    }
    if (arms) {
      arms.left.rotation.z = 1.9 + Math.sin(kt * 19) * 0.6;
      arms.right.rotation.z = 1.9 + Math.sin(kt * 19 + 2.1) * 0.6;
      arms.left.rotation.x = Math.sin(kt * 15) * 0.5;
      arms.right.rotation.x = Math.sin(kt * 15 + 1.5) * 0.5;
    }
    if (eyes) {
      for (const e of eyes) {
        e.group.scale.setScalar(1.3 + Math.sin(kt * 26 + e.side) * 0.22);
        e.group.position.z = e.baseZ + e.side * (0.8 + Math.sin(kt * 9) * 0.35);
        e.pupil.position.set(0.2, Math.cos(kt * 27 + e.side) * 0.7, Math.sin(kt * 23 + e.side) * 0.4);
      }
    }
  } else {
    // Legs paddle on the floor and steer the chair; arms hold the armrests.
    if (legs) {
      const moving = Math.abs(c.speed) > 20;
      const phase = c.dist * 0.3;
      const swing = moving ? Math.sin(phase) * 0.34 : 0.06;
      const steerShift = -steerVis * 0.26;
      const kLeg = dt > 0 ? Math.min(1, dt * 12) : 1;
      legs.left.rotation.z += (swing - legs.left.rotation.z) * kLeg;
      legs.right.rotation.z += (-swing - legs.right.rotation.z) * kLeg;
      legs.left.rotation.x += (steerShift - legs.left.rotation.x) * kLeg;
      legs.right.rotation.x += (steerShift - legs.right.rotation.x) * kLeg;

      // Kick animation: front kick swings the right leg forward, side kick swings both legs sideways.
      if (c.kickT > 0) {
        const kp = clamp(1 - c.kickT / (c.kickType === "side" ? 0.4 : 0.35), 0, 1);
        const sw = Math.sin(kp * Math.PI);
        if (c.kickType === "side") {
          const dir = c.kickSide || 1;
          legs.right.rotation.x = -dir * sw * 1.35;
          legs.left.rotation.x = -dir * sw * 1.1;
        } else {
          legs.right.rotation.z = sw * 1.05;
        }
      }
    }
    if (arms) {
      const kArm = dt > 0 ? Math.min(1, dt * 10) : 1;
      arms.left.rotation.z += (0.35 - arms.left.rotation.z) * kArm;
      arms.right.rotation.z += (0.35 - arms.right.rotation.z) * kArm;
      arms.left.rotation.x += (0 - arms.left.rotation.x) * kArm;
      arms.right.rotation.x += (0 - arms.right.rotation.x) * kArm;
      // Paper ball throw: right arm swings up and forward.
      if (c.throwT > 0) {
        const tp = clamp(1 - c.throwT / 0.28, 0, 1);
        const sw = Math.sin(tp * Math.PI);
        arms.right.rotation.z = 0.35 + sw * 1.3;
        arms.right.rotation.x = -sw * 1.2;
      }
    }
    if (eyes) {
      // Eyes look into the turn and bulge at high speed.
      const look = clamp(steerVis, -1, 1);
      const bulge = c.boosting ? 1.25 : 1 + Math.max(0, Math.abs(c.speed) - 340) / 700;
      for (const e of eyes) {
        e.group.scale.setScalar(bulge);
        e.group.position.z = e.baseZ;
        const jit = Math.abs(c.speed) > 350 ? Math.sin(c.dist * 0.8 + e.side) * 0.28 : 0;
        e.pupil.position.set(1.35, jit, look * 0.8 + e.side * 0.18);
      }
    }
  }

  // Shield bubble: glows and spins while a shield is active. Flashes faster in the last two seconds.
  if (c.shieldMesh) {
    const on = c.shieldT > 0;
    c.shieldMesh.visible = on;
    if (on) {
      const tm = performance.now() * 0.001;
      c.shieldMesh.rotation.y += dt * 1.6;
      c.shieldMesh.material.opacity = c.shieldT < 2 ? 0.1 + 0.16 * Math.abs(Math.sin(tm * 9)) : 0.24 + Math.sin(tm * 4) * 0.05;
      c.shieldMesh.scale.setScalar(1 + Math.sin(tm * 5 + c.x) * 0.04);
    }
  }

  const hatSpin = c.mesh.userData.hatSpin;
  if (hatSpin) hatSpin.rotation.y += dt * 16;

  c.label.position.set(c.x, 84 + hopY, c.z);
}

const camTarget = new THREE.Vector3();
const camLook = new THREE.Vector3();
let shake = 0;
let hitStop = 0;
let punch = 0;

// Red vignette flash when the player takes a hit.
const hurtEl = document.getElementById("hurt");
function flashHurt() {
  if (!hurtEl) return;
  hurtEl.classList.remove("on");
  void hurtEl.offsetWidth;
  hurtEl.classList.add("on");
}

function updateCamera(dt, snap) {
  const p = player;
  const fx = Math.cos(p.heading);
  const fz = Math.sin(p.heading);
  const speedN = clamp(Math.abs(p.speed) / 360, 0, 1.4);
  const dist = 88 + speedN * 14;
  const height = 50 + speedN * 4;
  const b = TRACK.bounds;
  camTarget.set(
    clamp(p.x - fx * dist, b.x + 14, b.x + b.w - 14),
    height,
    clamp(p.z - fz * dist, b.z + 14, b.z + b.h - 14)
  );

  const k = snap ? 1 : 1 - Math.exp(-6 * dt);
  camera.position.lerp(camTarget, k);
  camLook.x += (p.x + fx * 36 - camLook.x) * k;
  camLook.y += (20 - camLook.y) * k;
  camLook.z += (p.z + fz * 36 - camLook.z) * k;
  camera.lookAt(camLook);

  // Slight roll in corners and a light rumble under nitro.
  if (!snap) {
    const pSteer = (p.right ? 1 : 0) - (p.left ? 1 : 0);
    if (pSteer !== 0) camera.rotateZ(-pSteer * 0.03 * Math.min(1, speedN));
    if (p.boosting) shake = Math.max(shake, 0.14);
  }

  if (shake > 0.001 && !snap) {
    camera.position.x += (Math.random() - 0.5) * shake * 7;
    camera.position.y += (Math.random() - 0.5) * shake * 5;
    camera.position.z += (Math.random() - 0.5) * shake * 7;
  }

  const targetFov = 60 + Math.min(1, speedN) * 8 + (p.boosting ? 7 : 0) + punch * 30;
  camera.fov = snap ? targetFov : camera.fov + (targetFov - camera.fov) * (1 - Math.exp(-4 * dt));
  camera.updateProjectionMatrix();
}

// ---------- Race state ----------
let timeElapsed = 0;
let raceState = "countdown"; // "countdown" | "racing" | "over"
let countdownT = 0;
let goT = 0;
let lastCdNum = 0;
let lastTime = 0;

function resetRace() {
  timeElapsed = 0;
  raceState = "countdown";
  countdownT = 0;
  goT = 0;
  lastCdNum = 0;
  elimT = 0;
  activeWaypoints = mode.waypoints || WAYPOINTS;
  racers = chairs.filter((c, i) => i <= mode.rivals);
  for (let i = 0; i < chairs.length; i++) {
    const c = chairs[i];
    const s = mode.grid[i];
    const inRace = i <= mode.rivals;
    c.x = s.x;
    c.z = s.z;
    c.heading = mode.startHeading || 0;
    c.vx = 0;
    c.vz = 0;
    c.speed = 0;
    c.vr = 0;
    c.laps = 0;
    c.finished = false;
    c.finishTime = 0;
    c.eliminated = false;
    c.lastSide = undefined;
    c.score = 0;
    c.wp = mode.startWp || 0;
    c.cp = 0;
    c.lapStart = 0;
    c.bestLap = 0;
    c.stuckT = 0;
    c.recoverT = 0;
    c.nitro = 60;
    c.boosting = false;
    c.lean = 0;
    c.diff = 0;
    c.dist = 0;
    c.kickT = 0;
    c.kickCd = 0;
    c.sideCd = 0;
    c.kickType = "front";
    c.kickSide = 1;
    c.knockedT = 0;
    c.knockAge = 0;
    c.knockType = "front";
    c.knockBy = null;
    c.scrapeT = 0;
    c.spin = 0;
    c.tip = 0;
    c.tumble = 0;
    c.tumbleVis = 0;
    c.spinKick = 0;
    c.fxCd = 0;
    c.trailT = 0;
    c.boostT = 0;
    c.boostCd = 0;
    c.driftT = 0;
    c.driftTier = 0;
    c.driftFxT = 0;
    c.miniT = 0;
    c.miniTier = 0;
    c.startBoostT = 0;
    c.combo = 0;
    c.comboT = 0;
    c.draft = false;
    c.draftT = 0;
    c.paper = paperMax();
    c.paperRegen = 0;
    c.paperCd = 0;
    c.throwT = 0;
    c.skidTimer = 0;
    c.padCd = 0;
    c.shieldT = 0;
    c.mesh.visible = inRace;
    c.label.visible = inRace;
    if (!c.isPlayer) c.kickCd = 3 + Math.random() * 3;
    syncChair(c, 0);
  }
  for (const pk of pickups) pk.cd = 0;
  for (const pk of shields) pk.cd = 0;
  for (const bp of boostPads) bp.flash = 0;
  for (const v of vacuums) {
    v.x = v.path[0].x;
    v.z = v.path[0].z;
    v.heading = 0;
    v.idx = 1;
    v.stunT = 0;
  }
  player.topSpeed = 0;
  player.kos = 0;
  player.bestCombo = 0;
  shake = 0;
  hitStop = 0;
  punch = 0;
  prevPlace = 0;
  overtakeCd = 0;
  clearSkids();
  clearBalls();
  clearPopups();
  clearParticles();
  applyPaint();
  applyHat();
  syncPlayerInput();
  updateCamera(0, true);

  // Mode-specific track dressing.
  if (finishGate) finishGate.position.x = mode.finishX;
  for (let i = 0; i < cpRings.length; i++) cpRings[i].visible = mode.cpIdx.includes(i);
  for (const a of dirArrows) a.visible = mode.id === "circuit" || mode.id === "sprint";
  updateCpRings();

  const cd = document.getElementById("countdown");
  cd.textContent = "3";
  cd.className = "show";

  document.getElementById("menu").classList.remove("show");
  document.getElementById("results").innerHTML = "";
  document.getElementById("overlay").classList.remove("show");
  document.getElementById("pause").classList.remove("show");
  updateHUD(0);
}

function updateCpRings() {
  const nextIdx = mode.cpIdx[player.cp];
  for (let i = 0; i < cpRings.length; i++) {
    const m = cpRings[i].material;
    if (i === nextIdx) {
      m.color.setHex(0xffd166);
      m.opacity = 0.85;
    } else {
      m.color.setHex(0x39d5ff);
      m.opacity = 0.32;
    }
  }
}

// Ranking depends on the mode.
function getRanking() {
  if (mode.kind === "derby") return [...racers].sort((a, b) => b.score - a.score);
  if (mode.kind === "elim") {
    return [...racers].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.eliminated) return b.finishTime - a.finishTime;
      return progressScore(b, mode.finishX, mode.checkpoints) - progressScore(a, mode.finishX, mode.checkpoints);
    });
  }
  return [...racers].sort(
    (a, b) => progressScore(b, mode.finishX, mode.checkpoints) - progressScore(a, mode.finishX, mode.checkpoints)
  );
}

// Time Attack records.
const TA_KEY = "officeChairs.timeAttackBest";
function loadTABest() {
  try {
    const v = JSON.parse(localStorage.getItem(TA_KEY));
    return v && typeof v.total === "number" ? v : null;
  } catch {
    return null;
  }
}
function saveTABest(v) {
  try {
    localStorage.setItem(TA_KEY, JSON.stringify(v));
  } catch {}
}

// Best finish time for each race mode.
const BEST_KEY = "officeChairs.bestTimes";
function loadBests() {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY));
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
function saveBest(id, total) {
  try {
    const all = loadBests();
    all[id] = total;
    localStorage.setItem(BEST_KEY, JSON.stringify(all));
  } catch {}
}

// Elimination: every elimInterval seconds the last-place racer is out.
function updateElimination(dt) {
  elimT += dt;
  if (elimT < mode.elimInterval) return;
  elimT = 0;
  const alive = racers.filter((c) => !c.finished);
  if (alive.length <= 1) return;
  let worst = null;
  let worstScore = Infinity;
  for (const c of alive) {
    const s = progressScore(c, mode.finishX, mode.checkpoints);
    if (s < worstScore) {
      worstScore = s;
      worst = c;
    }
  }
  if (!worst) return;
  worst.finished = true;
  worst.eliminated = true;
  worst.finishTime = timeElapsed;
  worst.label.visible = false;
  worst.vx *= 0.25;
  worst.vz *= 0.25;
  if (worst.isPlayer) flashHurt();
  spawnParticles(worst.x, 24, worst.z, 26, 0xff6b6b, 230, 0.5);
  popText(worst.x, worst.z, worst.isPlayer ? "YOU'RE OUT!" : `${worst.name.split(" ")[0].toUpperCase()} IS OUT!`);
  shake = Math.min(1, shake + 0.35);
}

// Demolition Derby: respawn a chair at a random open spot after a knock-down.
const DERBY_SPAWNS = [
  [335, 945], [520, 955], [700, 955], [820, 940], [1100, 940], [1280, 955],
  [1370, 760], [1385, 430], [1300, 190], [1010, 150], [720, 150], [430, 150],
  [145, 280], [135, 650], [165, 860], [790, 530], [790, 760],
];
function respawnDerby(c) {
  // Pick a free spot: retry when another chair is already parked there.
  let s = DERBY_SPAWNS[Math.floor(Math.random() * DERBY_SPAWNS.length)];
  for (let tries = 0; tries < 12; tries++) {
    s = DERBY_SPAWNS[Math.floor(Math.random() * DERBY_SPAWNS.length)];
    let free = true;
    for (const o of racers) {
      if (o === c) continue;
      const dx = o.x - s[0];
      const dz = o.z - s[1];
      if (dx * dx + dz * dz < 90 * 90) {
        free = false;
        break;
      }
    }
    if (free) break;
  }
  c.x = s[0];
  c.z = s[1];
  c.heading = Math.random() * Math.PI * 2;
  c.vx = 0;
  c.vz = 0;
  c.speed = 0;
  c.spinKick = 0;
  c.stuckT = 0;
  c.recoverT = 0;
  spawnParticles(c.x, 16, c.z, 18, c.color, 160, 0.5);
}

// Demolition Derby AI: chase the closest rival, ram and kick.
function updateDerbyAI(c, dt) {
  let tgt = null;
  let best = Infinity;
  for (const o of racers) {
    if (o === c || o.finished || o.knockedT > 0) continue;
    const d2 = (o.x - c.x) ** 2 + (o.z - c.z) ** 2;
    if (d2 < best) {
      best = d2;
      tgt = o;
    }
  }
  if (!tgt) {
    c.vx *= Math.exp(-1.5 * dt);
    c.vz *= Math.exp(-1.5 * dt);
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    collideStatic(c);
    c.speed = Math.cos(c.heading) * c.vx + Math.sin(c.heading) * c.vz;
    return;
  }

  const aimX = tgt.x + tgt.vx * 0.12;
  const aimZ = tgt.z + tgt.vz * 0.12;
  const diff = normAngle(Math.atan2(aimZ - c.z, aimX - c.x) - c.heading);
  c.diff = diff;
  const fx = Math.cos(c.heading);
  const fz = Math.sin(c.heading);

  // Kick when a rival is in front.
  if (c.kickCd <= 0) {
    for (const o of racers) {
      if (o === c || o.finished || o.knockedT > 0) continue;
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01 && d < 62 && (dx * fx + dz * fz) / d > 0.5) {
        c.kickCd = (1.2 + Math.random() * 1.6) * heat.aiKick;
        c.kickT = 0.35;
        c.kickType = "front";
        knockChair(o, dx / d, dz / d, 0.9, "front", c, pick(KICK_LINES));
        break;
      }
    }
  }

  // Avoid walls, desks and chairs just ahead.
  let avoid = 0;
  const blockedAt = (px, pz) => {
    const b = TRACK.bounds;
    if (px < b.x + 24 || px > b.x + b.w - 24 || pz < b.z + 24 || pz > b.z + b.h - 24) return true;
    for (const o of OBSTACLES) {
      if (px > o.x - 10 && px < o.x + o.w + 10 && pz > o.z - 10 && pz < o.z + o.h + 10) return true;
    }
    return false;
  };
  if (blockedAt(c.x + fx * 56, c.z + fz * 56) || blockedAt(c.x + fx * 30, c.z + fz * 30)) {
    const freeR = !blockedAt(c.x + Math.cos(c.heading + 0.55) * 48, c.z + Math.sin(c.heading + 0.55) * 48);
    const freeL = !blockedAt(c.x + Math.cos(c.heading - 0.55) * 48, c.z + Math.sin(c.heading - 0.55) * 48);
    if (freeR && !freeL) avoid += 1.1;
    else if (freeL && !freeR) avoid -= 1.1;
    else avoid += c.z > aimZ ? -0.9 : 0.9;
  }
  avoid = clamp(avoid, -1.3, 1.3);
  const steerCmd = clamp(diff + avoid, -1, 1);
  c.heading = normAngle(c.heading + steerCmd * c.steerSpeed * dt);

  // Nitro bursts to chase rivals.
  if (timeElapsed > 2 && c.boostCd <= 0 && c.boostT <= 0) {
    c.boostT = 1.2 * heat.aiBoost;
    c.boostCd = 3.5 + Math.random() * 3;
    c.boosting = true;
  }
  const target = c.baseSpeed * heat.aiSpeed * (c.boostT > 0 ? 1.22 : 1) * (1 - 0.3 * Math.min(1, Math.abs(steerCmd))) * 0.92;
  let spd = c.speed;
  if (spd < target) spd = Math.min(target, spd + (spd < 0 ? 620 : 380) * dt);
  else spd = Math.max(target, spd - 380 * dt);
  const nfx = Math.cos(c.heading);
  const nfz = Math.sin(c.heading);
  c.vx = nfx * spd;
  c.vz = nfz * spd;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  collideStatic(c);
  takePickups(c);
  takePads(c);
  takeShields(c);
  c.speed = nfx * c.vx + nfz * c.vz;
  c.dist += Math.abs(spd) * dt;
  if (c.boosting && dt > 0) {
    c.trailT -= dt;
    if (c.trailT <= 0) {
      c.trailT = 0.06;
      spawnParticles(c.x - nfx * 18, 12, c.z - nfz * 18, 2, 0x7db7ff, 100, 0.3);
    }
  }
}

function showResults() {
  raceState = "over";
  const overlay = document.getElementById("overlay");
  const title = document.getElementById("overlay-title");
  const desc = document.getElementById("overlay-desc");
  const results = document.getElementById("results");
  const ranked = getRanking();
  const winner = ranked[0];
  const place = ranked.findIndex((c) => c.isPlayer) + 1;
  const nameOf = (c) => (c.isPlayer ? "★ You" : c.name);
  let newBest = false;

  if (mode.kind === "derby") {
    title.textContent = place === 1 ? "You won the Demolition Derby!" : `You finished ${ordinal(place)}`;
    desc.textContent = `${nameOf(winner)} scored the most knockouts: ${winner.score} points.`;
  } else if (mode.kind === "elim") {
    title.textContent = place === 1 ? "Last chair rolling! You win!" : `You finished ${ordinal(place)}`;
    desc.textContent = `${nameOf(winner)} survived the elimination.`;
  } else if (mode.kind === "timeattack") {
    const total = player.finished ? player.finishTime : 0;
    let msg = player.finished ? `Total time ${total.toFixed(2)}s` : "You did not finish.";
    if (player.bestLap > 0) msg += ` · best lap ${player.bestLap.toFixed(2)}s`;
    const prev = loadTABest();
    if (player.finished && (!prev || total < prev.total)) {
      saveTABest({ total, lap: player.bestLap });
      title.textContent = "New Time Attack record!";
      newBest = true;
    } else {
      title.textContent = player.finished ? "Time Attack done" : "Time's up!";
      if (prev) msg += ` · record ${prev.total.toFixed(2)}s`;
    }
    desc.textContent = msg;
  } else {
    title.textContent = player.finished
      ? place === 1
        ? "You won the office chair race!"
        : `You finished ${ordinal(place)}`
      : "Time's up!";
    desc.textContent =
      `${nameOf(winner)} took the checkered flag.` +
      (player.bestLap > 0 ? ` Best lap: ${player.bestLap.toFixed(2)}s.` : "");
  }

  results.innerHTML = ranked
    .map((c, i) => {
      let time;
      if (mode.kind === "derby") time = `${c.score} pts`;
      else if (mode.kind === "elim") time = c.eliminated ? `OUT at ${c.finishTime.toFixed(1)}s` : "survivor";
      else time = c.finished ? `${c.finishTime.toFixed(2)}s` : "not finished";
      return `<li class="${c.isPlayer ? "me" : ""}"><span class="rank">${i + 1}</span><span class="who"><i class="dot" style="background:${c.color}"></i>${nameOf(c)}</span><span class="time">${time}</span></li>`;
    })
    .join("");

  // Coins for this race, and a new best time for race modes.
  const earned = awardCoins(place);
  if (mode.kind === "race" && player.finished) {
    const prev = loadBests()[mode.id];
    if (!prev || player.finishTime < prev) {
      saveBest(mode.id, player.finishTime);
      newBest = true;
    }
  }
  const rankBefore = careerRank();
  career.races++;
  if (place === 1) career.wins++;
  const rankAfter = careerRank();
  const rankUp = rankAfter !== rankBefore;
  saveGarage();
  if (newBest || rankUp) sfx("newbest");

  // Run stats for the player.
  const statsEl = document.getElementById("overlayStats");
  if (statsEl) {
    const chips = [
      `<span class="stat-chip gold">Coins<b>+${earned} · ${coins}</b></span>`,
    ];
    if (newBest) chips.push(`<span class="stat-chip gold">New best<b>${player.finishTime.toFixed(2)}s</b></span>`);
    if (rankUp) chips.push(`<span class="stat-chip gold">New rank<b>${rankAfter}</b></span>`);
    chips.push(`<span class="stat-chip">Top speed<b>${Math.round(player.topSpeed * 0.6)} km/h</b></span>`);
    if (player.kos > 0) chips.push(`<span class="stat-chip">Hits<b>${player.kos}</b></span>`);
    if (player.bestCombo > 1) chips.push(`<span class="stat-chip">Best combo<b>x${player.bestCombo}</b></span>`);
    if (player.bestLap > 0) chips.push(`<span class="stat-chip">Best lap<b>${player.bestLap.toFixed(2)}s</b></span>`);
    statsEl.innerHTML = chips.join("");
  }

  overlay.classList.add("show");
}

// ---------- Mode menu ----------
function buildMenu() {
  const list = document.getElementById("mode-list");
  const ids = Object.keys(MODES);
  list.innerHTML = ids
    .map((id, i) => {
      const m = MODES[id];
      let extra = "";
      if (m.id === "timeattack") {
        const b = loadTABest();
        if (b) extra = ` · record ${b.total.toFixed(2)}s`;
      } else if (m.kind === "race") {
        const b = loadBests()[m.id];
        if (b) extra = ` · best ${b.toFixed(2)}s`;
      }
      return `<button class="mode-btn" data-mode="${id}"><span class="mkey">${i + 1}</span><span class="mbody"><b>${m.name}</b><em>${m.tag}${extra}</em><small>${m.desc}</small></span></button>`;
    })
    .join("");
  list.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      unlockAudio();
      sfx("beep");
      startMode(btn.dataset.mode);
    });
  });
}

// Difficulty buttons on the menu card.
function buildHeat() {
  const el = document.getElementById("heat-list");
  if (!el) return;
  el.innerHTML = Object.values(HEATS)
    .map((h) => `<button class="heat-btn${h.id === heat.id ? " on" : ""}" data-heat="${h.id}">${h.name}</button>`)
    .join("");
  el.querySelectorAll(".heat-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      heat = HEATS[btn.dataset.heat] || HEATS.pro;
      saveHeat();
      unlockAudio();
      sfx("beep");
      el.querySelectorAll(".heat-btn").forEach((b) => b.classList.toggle("on", b === btn));
    });
  });
}

// Garage panel on the menu card: coin count and one buy button per upgrade.
function buildGarage() {
  const coinEl = document.getElementById("coinCount");
  if (coinEl) coinEl.textContent = `${coins} coins`;
  const careerEl = document.getElementById("careerStats");
  if (careerEl) {
    careerEl.textContent = `${careerRank()} · ${career.races} race${career.races === 1 ? "" : "s"} · ${career.wins} win${career.wins === 1 ? "" : "s"}`;
  }
  const list = document.getElementById("upgrade-list");
  if (list) {
    list.innerHTML = Object.keys(UPGRADES)
      .map((id) => {
        const u = UPGRADES[id];
        const lv = garage[id];
        const cost = upgradeCost(id);
        const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("");
        const can = cost !== null && coins >= cost;
        return `<div class="upg"><div class="upg-info"><b>${u.name}</b><small>${u.desc}</small><span class="pips">${pips}</span></div><button class="upg-btn" data-upg="${id}"${can ? "" : " disabled"}>${cost === null ? "MAX" : `${cost} coins`}</button></div>`;
      })
      .join("");
    list.querySelectorAll(".upg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        unlockAudio();
        if (buyUpgrade(btn.dataset.upg)) {
          sfx("buy");
          buildGarage();
        }
      });
    });
  }
  // Paint job swatches. Owned paints can be worn again at any time.
  const paintsEl = document.getElementById("paint-list");
  if (paintsEl) {
    paintsEl.innerHTML = PAINTS.map((p, i) => {
      const owned = paintOwned(i);
      const worn = i === paint;
      const can = owned || coins >= p.cost;
      const txt = worn ? "Worn" : owned ? "Wear" : `${p.cost} coins`;
      return `<button class="paint-btn${worn ? " on" : ""}" data-paint="${i}"${can ? "" : " disabled"} title="${p.name}"><i style="background:${p.color}"></i><span>${p.name}<small>${txt}</small></span></button>`;
    }).join("");
    paintsEl.querySelectorAll(".paint-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        unlockAudio();
        const i = parseInt(btn.dataset.paint, 10);
        let ok = false;
        if (paintOwned(i)) {
          ok = equipPaint(i);
          if (ok) sfx("beep");
        } else if (buyPaint(i)) {
          ok = true;
          sfx("buy");
        }
        if (ok) {
          applyPaint();
          buildGarage();
        }
      });
    });
  }
  // Hat rack. Owned hats can be worn again at any time.
  const hatsEl = document.getElementById("hat-list");
  if (hatsEl) {
    hatsEl.innerHTML = HATS.map((h, i) => {
      const owned = hatOwned(i);
      const worn = i === hat;
      const can = owned || coins >= h.cost;
      const txt = worn ? "Worn" : owned ? "Wear" : `${h.cost} coins`;
      return `<button class="paint-btn${worn ? " on" : ""}" data-hat="${i}"${can ? "" : " disabled"} title="${h.name}"><i style="background:${h.color}"></i><span>${h.name}<small>${txt}</small></span></button>`;
    }).join("");
    hatsEl.querySelectorAll(".paint-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        unlockAudio();
        const i = parseInt(btn.dataset.hat, 10);
        let ok = false;
        if (hatOwned(i)) {
          ok = equipHat(i);
          if (ok) sfx("beep");
        } else if (buyHat(i)) {
          ok = true;
          sfx("buy");
        }
        if (ok) {
          applyHat();
          buildGarage();
        }
      });
    });
  }
}

function startMode(id) {
  mode = MODES[id] || MODES.circuit;
  resetRace();
}

function openMenu() {
  raceState = "menu";
  buildMenu();
  buildGarage();
  for (const k of Object.keys(keys)) keys[k] = false;
  syncPlayerInput();
  document.getElementById("menu").classList.add("show");
  document.getElementById("overlay").classList.remove("show");
  document.getElementById("pause").classList.remove("show");
  document.getElementById("countdown").className = "";
}

// ---------- Pause ----------
function pauseRace() {
  if (raceState !== "racing") return;
  raceState = "paused";
  for (const k of Object.keys(keys)) keys[k] = false;
  syncPlayerInput();
  document.getElementById("pause").classList.add("show");
}

function resumeRace() {
  if (raceState !== "paused") return;
  raceState = "racing";
  document.getElementById("pause").classList.remove("show");
}

// ---------- Mini-map ----------
// Small map of the room in the bottom-left corner: desks, coffee pickups, finish line and all racers.
const mmCanvas = document.getElementById("minimap");
const mmCtx = mmCanvas ? mmCanvas.getContext("2d") : null;
const MM_SCALE = 300 / TRACK.bounds.w;

function updateMinimap() {
  if (!mmCanvas) return;
  const show = raceState === "racing" || raceState === "countdown";
  mmCanvas.classList.toggle("show", show);
  if (!show) return;
  const g = mmCtx;
  const b = TRACK.bounds;
  const X = (x) => (x - b.x) * MM_SCALE;
  const Z = (z) => (z - b.z) * MM_SCALE;
  g.clearRect(0, 0, mmCanvas.width, mmCanvas.height);
  // Floor and walls
  g.fillStyle = "rgba(58, 74, 104, 0.45)";
  g.fillRect(X(b.x), Z(b.z), b.w * MM_SCALE, b.h * MM_SCALE);
  g.strokeStyle = "rgba(170, 190, 230, 0.5)";
  g.lineWidth = 2;
  g.strokeRect(1, 1, mmCanvas.width - 2, mmCanvas.height - 2);
  // Desks and other obstacles
  g.fillStyle = "rgba(160, 180, 220, 0.55)";
  for (const o of OBSTACLES) g.fillRect(X(o.x), Z(o.z), o.w * MM_SCALE, o.h * MM_SCALE);
  // Finish line
  if (mode.kind !== "derby") {
    g.fillStyle = "rgba(255, 255, 255, 0.9)";
    g.fillRect(X(mode.finishX) - 1.5, Z(b.z), 3, b.h * MM_SCALE);
  }
  // Boost pads
  g.fillStyle = "rgba(92, 240, 255, 0.85)";
  for (const bp of boostPads) g.fillRect(X(bp.x) - 2.5, Z(bp.z) - 2.5, 5, 5);
  // Robot vacuums
  g.fillStyle = "rgba(255, 190, 92, 0.95)";
  for (const v of vacuums) {
    g.beginPath();
    g.arc(X(v.x), Z(v.z), 4, 0, Math.PI * 2);
    g.fill();
  }
  // Shield pickups as diamonds
  g.fillStyle = "rgba(125, 249, 255, 0.95)";
  for (const pk of shields) {
    if (pk.cd > 0) continue;
    const sx = X(pk.x);
    const sz = Z(pk.z);
    g.beginPath();
    g.moveTo(sx, sz - 4);
    g.lineTo(sx + 4, sz);
    g.lineTo(sx, sz + 4);
    g.lineTo(sx - 4, sz);
    g.closePath();
    g.fill();
  }
  // Coffee pickups
  g.fillStyle = "rgba(92, 200, 255, 0.9)";
  for (const pk of pickups) {
    if (pk.cd > 0) continue;
    g.beginPath();
    g.arc(X(pk.x), Z(pk.z), 2.2, 0, Math.PI * 2);
    g.fill();
  }
  // Rivals
  for (const c of racers) {
    if (c.isPlayer) continue;
    g.globalAlpha = c.finished ? 0.3 : c.knockedT > 0 ? 0.55 : 1;
    g.fillStyle = c.color;
    g.beginPath();
    g.arc(X(c.x), Z(c.z), 4.5, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Player: dot with a short heading line
  if (player) {
    const px = X(player.x);
    const pz = Z(player.z);
    g.globalAlpha = player.finished ? 0.4 : 1;
    g.strokeStyle = "rgba(255, 255, 255, 0.9)";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(px, pz);
    g.lineTo(px + Math.cos(player.heading) * 13, pz + Math.sin(player.heading) * 13);
    g.stroke();
    g.fillStyle = player.color;
    g.beginPath();
    g.arc(px, pz, 6.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 2;
    g.stroke();
    g.globalAlpha = 1;
  }
}

// ---------- HUD ----------
let hudTimer = 0;
let prevPlace = 0;
let overtakeCd = 0;

function updateHUD(dt) {
  const gameEl = document.getElementById("game");
  if (gameEl) gameEl.classList.toggle("boost", raceState === "racing" && player.boosting && !player.finished);
  document.getElementById("speed").textContent = `${Math.round(Math.abs(player.speed) * 0.6)} km/h`;
  const nitroFill = document.getElementById("nitroFill");
  nitroFill.style.width = `${player.nitro.toFixed(0)}%`;
  nitroFill.classList.toggle("hot", player.boosting);
  const nitroLabel = document.getElementById("nitroLabel");
  if (nitroLabel) {
    if (player.driftT > 0) {
      const tier = player.driftTier;
      nitroLabel.textContent = tier === 3 ? "DRIFT ★★★" : tier === 2 ? "DRIFT ★★" : tier === 1 ? "DRIFT ★" : "DRIFT …";
      nitroLabel.style.color = tier === 3 ? "#d98cff" : tier === 2 ? "#ffa53d" : tier === 1 ? "#5cc8ff" : "";
    } else if (player.miniT > 0) {
      nitroLabel.textContent = "TURBO!";
      nitroLabel.style.color = "#7db7ff";
    } else if (player.draft) {
      nitroLabel.textContent = "SLIPSTREAM";
      nitroLabel.style.color = "#7df9ff";
    } else if (player.comboT > 0 && player.combo >= 2) {
      nitroLabel.textContent = `COMBO x${player.combo}`;
      nitroLabel.style.color = "#ffe14d";
    } else {
      nitroLabel.textContent = "NITRO";
      nitroLabel.style.color = "";
    }
  }
  const kickEl = document.getElementById("kickState");
  if (kickEl) {
    const frontOk = player.kickCd <= 0 && !player.finished;
    const sideOk = player.sideCd <= 0 && !player.finished;
    const superOk = (frontOk || sideOk) && player.boosting && player.nitro >= 18;
    kickEl.textContent = superOk
      ? "⚡ SUPER KICK!"
      : frontOk && sideOk
        ? "KICKS READY"
        : frontOk
          ? "E KICK · Q …"
          : sideOk
            ? "Q KICK · E …"
            : "KICKS …";
    kickEl.className = frontOk || sideOk ? "kick" : "kick cool";
  }
  const paperEl = document.getElementById("paperState");
  if (paperEl) {
    const pOk = player.paper >= 1 && !player.finished && raceState === "racing";
    const pm = paperMax();
    paperEl.textContent = `C PAPER ${"●".repeat(player.paper)}${"○".repeat(Math.max(0, pm - player.paper))}`;
    paperEl.className = pOk ? "kick paper" : "kick paper cool";
  }
  const shieldEl = document.getElementById("shieldState");
  if (shieldEl) {
    if (player.shieldT > 0 && !player.finished) {
      shieldEl.style.display = "inline-block";
      shieldEl.textContent = `SHIELD ${player.shieldT.toFixed(1)}s`;
    } else {
      shieldEl.style.display = "none";
    }
  }

  const ranked = getRanking();
  const place = ranked.indexOf(player) + 1;
  document.getElementById("pos").textContent = `${ordinal(place).toUpperCase()} / ${racers.length}`;

  // Shout when the player moves up a place.
  if (dt > 0) overtakeCd = Math.max(0, overtakeCd - dt);
  if (raceState === "racing" && mode.kind !== "derby" && !player.finished) {
    if (prevPlace > 0 && place < prevPlace && overtakeCd <= 0 && timeElapsed > 1) {
      overtakeCd = 1.2;
      popText(player.x, player.z, place === 1 ? "TAKE THE LEAD!" : `OVERTAKE! P${place}`);
      sfx("overtake");
    }
    prevPlace = place;
  }

  const totalT = player.finished && mode.kind !== "elim" ? player.finishTime : timeElapsed;
  const bestTxt = player.bestLap > 0 ? ` · BEST ${player.bestLap.toFixed(2)}s` : "";
  let lapTxt;
  if (mode.kind === "derby") {
    lapTxt = `DERBY · ${Math.max(0, mode.timeLimit - timeElapsed).toFixed(1)}s LEFT`;
  } else if (mode.kind === "elim") {
    const alive = racers.filter((c) => !c.finished).length;
    lapTxt = `ELIMINATION · ${alive} LEFT · CUT IN ${Math.max(0, mode.elimInterval - elimT).toFixed(1)}s`;
  } else if (mode.laps === 1) {
    lapTxt = `${mode.name.toUpperCase()} · ${totalT.toFixed(1)}s${bestTxt}`;
  } else {
    lapTxt = `${mode.kind === "timeattack" ? "TIME ATTACK · " : ""}LAP ${Math.min(player.laps + 1, mode.laps)}/${mode.laps} · ${totalT.toFixed(1)}s${bestTxt}`;
  }
  document.getElementById("lapinfo").textContent = lapTxt;

  hudTimer -= dt;
  if (hudTimer > 0) return;
  hudTimer = 0.12;

  document.getElementById("leaderboard").innerHTML = ranked
    .map((c, i) => {
      const name = c.isPlayer ? "★ You" : c.name;
      let extra;
      if (mode.kind === "derby") extra = `${c.score} pts`;
      else if (mode.kind === "elim") extra = c.eliminated ? "OUT" : `lap ${c.laps + 1}`;
      else extra = c.finished ? `${c.finishTime.toFixed(2)}s` : `${Math.min(c.laps, mode.laps)}/${mode.laps}`;
      return `<div class="lb-row${c.isPlayer ? " me" : ""}"><span class="lb-rank">${i + 1}</span><span class="lb-dot" style="background:${c.color}"></span><span class="lb-name">${name}</span><span class="lb-extra">${extra}</span></div>`;
    })
    .join("");
}

// ---------- Input ----------
const keys = {};

function syncPlayerInput() {
  player.up = !!(keys["ArrowUp"] || keys["w"] || keys["W"]);
  player.down = !!(keys["ArrowDown"] || keys["s"] || keys["S"]);
  player.left = !!(keys["ArrowLeft"] || keys["a"] || keys["A"]);
  player.right = !!(keys["ArrowRight"] || keys["d"] || keys["D"]);
  player.handbrake = !!keys[" "];
  player.boostHeld = !!keys["Shift"];
}

function setSoundState(m) {
  const el = document.getElementById("soundState");
  if (!el) return;
  el.textContent = m ? "OFF" : "ON";
  el.classList.toggle("off", m);
}

window.addEventListener("keydown", (e) => {
  unlockAudio();
  if (e.key === "m" || e.key === "M") setSoundState(toggleMute());
  if (e.key === "Escape" || e.key === "p" || e.key === "P") {
    if (raceState === "racing") pauseRace();
    else if (raceState === "paused") resumeRace();
    return;
  }
  if (raceState === "paused") {
    if (e.key === "r" || e.key === "R") resetRace();
    return;
  }
  if (raceState === "menu") {
    const ids = Object.keys(MODES);
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= ids.length) startMode(ids[n - 1]);
    return;
  }
  if (raceState === "over") {
    if (e.key === "Enter") {
      unlockAudio();
      resetRace();
    }
    return;
  }
  keys[e.key] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  if (e.key === "r" || e.key === "R") resetRace();
  // While knocked down, tap the kick keys to get back up faster.
  if (!e.repeat && raceState === "racing" && player.knockedT > 0 && "eEfFqQ".includes(e.key)) {
    player.knockedT = Math.max(0.25, player.knockedT - 0.16);
    spawnParticles(player.x, 8, player.z, 4, 0xaab2c2, 70, 0.4);
    syncPlayerInput();
    return;
  }
  if (e.key === "e" || e.key === "E" || e.key === "f" || e.key === "F") tryKick("front");
  if (e.key === "q" || e.key === "Q") tryKick("side");
  if (e.key === "c" || e.key === "C" || e.key === "x" || e.key === "X") throwPaper();
  syncPlayerInput();
});

window.addEventListener("keyup", (e) => {
  keys[e.key] = false;
  syncPlayerInput();
});

window.addEventListener("blur", () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  syncPlayerInput();
  // Do not let the race run on while the player is in another window.
  if (raceState === "racing") pauseRace();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && raceState === "racing") pauseRace();
});

document.getElementById("restart").addEventListener("click", () => {
  unlockAudio();
  resetRace();
});
document.getElementById("changeMode").addEventListener("click", openMenu);
document.getElementById("resume").addEventListener("click", resumeRace);
document.getElementById("pauseRestart").addEventListener("click", () => {
  unlockAudio();
  resetRace();
});
document.getElementById("pauseMenu").addEventListener("click", openMenu);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Quick pop animation for each countdown number and GO.
function popCountdown(el) {
  if (!el || !el.animate) return;
  el.animate(
    [
      { transform: "scale(1.7)", opacity: 0.15 },
      { transform: "scale(0.94)", opacity: 1, offset: 0.7 },
      { transform: "scale(1)", opacity: 1 },
    ],
    { duration: 320, easing: "cubic-bezier(.2,.9,.3,1.2)" }
  );
}

// ---------- Main loop ----------
function frame(t) {
  if (!lastTime) lastTime = t;
  const dt = Math.min(0.033, (t - lastTime) / 1000);
  lastTime = t;

  const cd = document.getElementById("countdown");

  if (raceState === "countdown") {
    countdownT += dt;
    const step = 0.9;
    const num = 3 - Math.floor(countdownT / step);
    if (num > 0) {
      if (num !== lastCdNum) {
        lastCdNum = num;
        sfx("beep");
        popCountdown(cd);
      }
      cd.textContent = String(num);
      cd.className = "show";
    } else {
      lastCdNum = 0;
      sfx("go");
      cd.textContent = "GO!";
      cd.className = "show go";
      popCountdown(cd);
      goT = 0;
      raceState = "racing";
      timeElapsed = 0;
      for (const c of chairs) c.lapStart = 0;
      // Rocket start: hold throttle at GO for a free boost.
      syncPlayerInput();
      if (player.up) {
        player.startBoostT = 1.1;
        spawnParticles(player.x - 18, 12, player.z, 26, 0x7db7ff, 240, 0.5);
        popText(player.x, player.z, "ROCKET START!");
        shake = Math.max(shake, 0.25);
      }
    }
    for (const c of chairs) syncChair(c, dt);
  } else if (raceState === "racing") {
    if (goT < 0.9) {
      goT += dt;
      if (goT >= 0.9) cd.className = "";
    }
    // Brief freeze on a big hit.
    let simDt = dt;
    if (hitStop > 0) {
      hitStop -= dt;
      simDt = 0;
    }
    timeElapsed += simDt;
    updatePlayer(simDt);
    for (const c of racers) {
      if (!c.isPlayer) updateAI(c, simDt);
    }
    resolveChairCollisions();
    updateBalls(simDt);
    updateVacuums(simDt);
    for (const c of chairs) syncChair(c, dt);

    if (mode.kind === "derby") {
      if (timeElapsed >= mode.timeLimit) showResults();
    } else if (mode.kind === "elim") {
      updateElimination(simDt);
      const left = racers.filter((c) => !c.finished).length;
      if (left <= 1 || player.finished) showResults();
    } else if (
      player.finished &&
      (racers.every((c) => c.finished) || timeElapsed - player.finishTime > (mode.kind === "timeattack" ? 1.2 : 3.0))
    ) {
      showResults();
    } else if (timeElapsed > (mode.timeLimit || 120)) {
      showResults();
    }
  } else {
    for (const c of chairs) syncChair(c, dt);
  }

  if (shake > 0) shake = Math.max(0, shake - 2.8 * dt);
  if (punch > 0) punch = Math.max(0, punch - 1.4 * dt);
  updateCpRings();
  updatePickups(dt);
  updateSkids(dt);
  updatePopups(dt);
  updateParticles(dt);
  animateVacuums();
  updateCamera(dt, false);
  updateHUD(dt);
  updateMinimap();
  // Engine hum follows the player's speed. It fades out on the menu, pause and results screens.
  const engineActive = raceState === "racing" || raceState === "countdown";
  engineSound(
    raceState === "racing" && !player.finished ? clamp(Math.abs(player.speed) / 500, 0, 1) : 0,
    engineActive,
    raceState === "racing" && player.boosting
  );
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- Init ----------
buildEnvironment();
buildPickups();
buildBoostPads();
buildShields();
buildVacuums();
loadHeat();
loadGarage();
buildChairs();
buildMenu();
buildHeat();
buildGarage();
resetRace();
openMenu();
requestAnimationFrame(frame);


