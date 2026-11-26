import { PLAYER, SOLIDS, getBox } from './course';

// Simple kinematic character physics: gravity, jumping, and box collisions
// (boxes may be rotated around Y and may move, e.g. the hammer and sliding walls).

export const FIXED_DT = 1 / 120;
const STEP = 0.35; // how far below a surface you can be and still land on it

export function createPlayerState(spawn) {
  return { x: spawn[0], y: spawn[1], z: spawn[2], vx: 0, vy: 0, vz: 0, grounded: false, ry: 0 };
}

/** input: { dx, dz } desired world direction (|v| <= 1), { jump } boolean. */
export function stepPlayer(p, input, t, dt) {
  const { radius: R, height: H } = PLAYER;

  const k = Math.min(1, (p.grounded ? 18 : 6) * dt);
  p.vx += (input.dx * PLAYER.speed - p.vx) * k;
  p.vz += (input.dz * PLAYER.speed - p.vz) * k;

  if (input.jump && p.grounded) {
    p.vy = PLAYER.jump;
    p.grounded = false;
  }
  p.vy = Math.max(p.vy - PLAYER.gravity * dt, -45);

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;
  p.grounded = false;

  for (const s of SOLIDS) {
    const b = getBox(s, t);
    const top = b.cy + b.hy;
    const bottom = b.cy - b.hy;
    if (p.y >= top || p.y + H <= bottom) continue;

    // Player position in the box's local frame (rotation about Y by b.rot).
    const cos = Math.cos(b.rot);
    const sin = Math.sin(b.rot);
    const dx = p.x - b.cx;
    const dz = p.z - b.cz;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const ox = b.hx + R - Math.abs(lx);
    const oz = b.hz + R - Math.abs(lz);
    if (ox <= 0 || oz <= 0) continue;

    if (p.vy <= 0 && p.y >= top - STEP) {
      // Land on top.
      p.y = top;
      p.vy = 0;
      p.grounded = true;
    } else {
      // Push out sideways along the axis of least penetration, then back to world space.
      let px = 0;
      let pz = 0;
      if (ox < oz) px = Math.sign(lx || 1) * ox;
      else pz = Math.sign(lz || 1) * oz;
      p.x += px * cos + pz * sin;
      p.z += -px * sin + pz * cos;
    }
  }
}
