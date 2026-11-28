// Mutable, non-React state that is updated 20x/second and read inside render loops.
export const net = {
  selfId: null,
  remote: {}, // id -> { x,y,z,ry (rendered), tx,ty,tz,tr (target), j }
  self: { x: 0, y: 0, z: 0 },
  zombies: {}, // id -> { x,y,z,ry (rendered), tx,ty,tz,tr, health }
  horde: { round: 1, kills: 0, killsThisRound: 0, gameOver: false },
};

export function resetNet() {
  net.selfId = null;
  net.remote = {};
  net.zombies = {};
  net.horde = { round: 1, kills: 0, killsThisRound: 0, gameOver: false };
}

export function applyState(msg) {
  for (const p of msg.players) {
    if (p.id === net.selfId) continue;
    const r = net.remote[p.id];
    if (!r) {
      net.remote[p.id] = { x: p.x, y: p.y, z: p.z, ry: p.ry, tx: p.x, ty: p.y, tz: p.z, tr: p.ry, j: p.j };
    } else {
      r.tx = p.x; r.ty = p.y; r.tz = p.z; r.tr = p.ry; r.j = p.j;
    }
  }
  for (const z of msg.zombies || []) {
    const current = net.zombies[z.id];
    if (!current) {
      net.zombies[z.id] = {
        x: z.x, y: z.y, z: z.z, ry: z.ry,
        tx: z.x, ty: z.y, tz: z.z, tr: z.ry, health: z.health,
      };
    } else {
      current.tx = z.x; current.ty = z.y; current.tz = z.z;
      current.tr = z.ry; current.health = z.health;
    }
  }
}

export function applyHorde(msg) {
  net.horde = {
    round: msg.round,
    kills: msg.kills,
    killsThisRound: msg.killsThisRound,
    gameOver: msg.gameOver,
  };
  const active = {};
  for (const z of msg.zombies || []) {
    const current = net.zombies[z.id];
    active[z.id] = current
      ? { ...current, tx: z.x, ty: z.y, tz: z.z, tr: z.ry, health: z.health }
      : { x: z.x, y: z.y, z: z.z, ry: z.ry, tx: z.x, ty: z.y, tz: z.z, tr: z.ry, health: z.health };
  }
  net.zombies = active;
  return { ...net.horde, zombies: msg.zombies || [] };
}
