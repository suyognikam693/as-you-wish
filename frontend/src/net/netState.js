// Mutable, non-React state that is updated 20x/second and read inside render loops.
export const net = {
  selfId: null,
  remote: {}, // id -> { x,y,z,ry (rendered), tx,ty,tz,tr (target), j }
  self: { x: 0, y: 0, z: 0 },
};

export function resetNet() {
  net.selfId = null;
  net.remote = {};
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
}
