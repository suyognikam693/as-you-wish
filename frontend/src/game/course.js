// Course definition: shared by rendering (CourseView) and collision (physics.js).
// The course runs along +Z. Keep FINISH in sync with backend RaceCourse.java.

export const PLAYER = { radius: 0.4, height: 1.6, speed: 8, jump: 9.5, gravity: 26 };
export const VOID_Y = -15; // below this you respawn
export const FINISH = { z: 114, topY: 2 };

const COLORS = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#da77f2', '#ffa94d', '#38d9a9'];

// Platform helper: top surface at `top`, 1 unit thick.
const plat = (id, x, z, w, d, top, color) => ({ id, pos: [x, top - 0.5, z], size: [w, 1, d], color });

export const SOLIDS = [
  // --- platforms (top y=0 unless stated) ---
  plat('start', 0, 0, 12, 12, 0, '#4dabf7'), // z -6..6
  plat('A', 0, 16, 10, 12, 0, COLORS[0]), // z 10..22
  plat('B', 0, 34, 10, 16, 0, COLORS[2]), // z 26..42
  plat('stone1', 0, 48, 4, 4, 0, COLORS[3]), // stepping stones, 4-unit gaps
  plat('stone2', -2.5, 56, 4, 4, 0, COLORS[4]),
  plat('stone3', 2.5, 64, 4, 4, 0, COLORS[5]),
  plat('C', 0, 78, 12, 16, 0, COLORS[6]), // z 70..86 (hammer)
  plat('D', 0, 94, 12, 8, 0, COLORS[1]), // z 90..98
  plat('step1', 0, 100, 12, 4, 1, '#ff922b'), // jump challenge: stairs up
  plat('step2', 0, 104, 12, 4, 2, '#ff6b6b'),
  plat('finish', 0, 116, 12, 12, FINISH.topY, '#ffd700'), // z 110..122

  // --- static walls and barriers (platform A) ---
  { id: 'wallL', pos: [-3.25, 1, 12.5], size: [3.5, 2, 1], color: '#845ef7' },
  { id: 'wallR', pos: [3.25, 1, 12.5], size: [3.5, 2, 1], color: '#845ef7' },
  { id: 'bar', pos: [0, 0.5, 15.5], size: [10, 1, 1], color: '#f06595' }, // jump over it

  // --- moving obstacles (platform B): sliding walls ---
  { id: 'slide1', pos: [0, 1, 31], size: [6.5, 2, 1], color: '#e03131', motion: 'slide', amp: 2.5, speed: 1.5, phase: 0 },
  { id: 'slide2', pos: [0, 1, 37], size: [6.5, 2, 1], color: '#e03131', motion: 'slide', amp: 2.5, speed: 1.5, phase: Math.PI },

  // --- rotating hammer bar (platform C) ---
  { id: 'hammer', pos: [0, 0.6, 78], size: [10, 1.2, 0.6], color: '#c92a2a', motion: 'spin', speed: 1.8, phase: 0 },
];

// Checkpoints: once you stand on the ground at z >= `z`, you respawn at `spawn`.
export const CHECKPOINTS = [
  { z: 11, spawn: [0, 0.05, 12] },
  { z: 27, spawn: [0, 0.05, 28] },
  { z: 71, spawn: [0, 0.05, 72] },
  { z: 91, spawn: [0, 0.05, 92] },
];

/** Box of a solid at race time t (seconds). Static solids ignore t. */
export function getBox(s, t) {
  const [px, py, pz] = s.pos;
  const [w, h, d] = s.size;
  let cx = px;
  let rot = 0;
  if (s.motion === 'slide') cx = px + s.amp * Math.sin(t * s.speed + (s.phase || 0));
  else if (s.motion === 'spin') rot = t * s.speed + (s.phase || 0);
  return { cx, cy: py, cz: pz, hx: w / 2, hy: h / 2, hz: d / 2, rot };
}

// Floating decoration (deterministic so it is the same on every client).
export const DECOR = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = [];
  for (let i = 0; i < 26; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    out.push({
      pos: [side * (16 + rnd() * 34), -6 + rnd() * 26, rnd() * 135],
      r: 1 + rnd() * 3,
      color: COLORS[i % COLORS.length],
    });
  }
  return out;
})();
