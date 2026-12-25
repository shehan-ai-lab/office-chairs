// Race rules shared by the player and the AI. Pure logic, no Three.js.

export const LAP_COUNT = 2;

// Checkpoints must be touched in order before a finish-line crossing counts.
export const CHECKPOINTS = [
  { x: 1370, z: 920, r: 140 },
  { x: 1348, z: 250, r: 140 },
  { x: 465, z: 148, r: 140 },
  { x: 128, z: 790, r: 140 },
];

export function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Update checkpoint and lap state for one racer.
// checkpoints and lapCount come from the active game mode.
// Returns "lap", "finish" or null.
export function checkProgress(c, timeElapsed, finishX, checkpoints = CHECKPOINTS, lapCount = LAP_COUNT) {
  if (c.finished) return null;

  while (c.cp < checkpoints.length) {
    const cp = checkpoints[c.cp];
    const dx = c.x - cp.x;
    const dz = c.z - cp.z;
    if (dx * dx + dz * dz < cp.r * cp.r) c.cp++;
    else break;
  }

  const side = c.x < finishX ? -1 : 1;
  if (c.lastSide === undefined) c.lastSide = side;

  let event = null;
  if (c.lastSide === -1 && side === 1 && c.cp >= checkpoints.length) {
    c.cp = 0;
    c.laps++;
    const lapTime = timeElapsed - c.lapStart;
    c.lapStart = timeElapsed;
    if (c.bestLap === 0 || lapTime < c.bestLap) c.bestLap = lapTime;
    if (c.laps >= lapCount) {
      c.finished = true;
      c.finishTime = timeElapsed;
      event = "finish";
    } else {
      event = "lap";
    }
  }
  c.lastSide = side;
  return event;
}

// Higher score = further along the race. Used for positions and the leaderboard.
export function progressScore(c, finishX, checkpoints = CHECKPOINTS) {
  if (c.finished) return 1e12 - c.finishTime * 1000;
  let tx;
  let tz;
  if (c.cp < checkpoints.length) {
    tx = checkpoints[c.cp].x;
    tz = checkpoints[c.cp].z;
  } else {
    tx = finishX;
    tz = c.z;
  }
  const dist = Math.hypot(tx - c.x, tz - c.z);
  return c.laps * 100000 + c.cp * 20000 - dist;
}

export function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
