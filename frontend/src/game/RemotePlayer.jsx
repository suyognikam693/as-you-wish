import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import Character from './Character';
import { colorFromId } from './characterConfig';
import { lerpAngle } from './math';
import { net } from '../net/netState';

/** Another player: eases toward the latest server position every frame so 20 Hz updates look smooth. */
export default function RemotePlayer({ id, name }) {
  const group = useRef();
  const anim = useRef('idle');

  useFrame((_, delta) => {
    const r = net.remote[id];
    const g = group.current;
    if (!r) { g.visible = false; return; }
    g.visible = true;

    const dx = r.tx - r.x, dy = r.ty - r.y, dz = r.tz - r.z;
    if (Math.hypot(dx, dy, dz) > 6) {
      // Respawn or lag spike: snap instead of sliding across the map.
      r.x = r.tx; r.y = r.ty; r.z = r.tz;
    } else {
      const k = 1 - Math.exp(-14 * Math.min(delta, 0.1));
      r.x += dx * k; r.y += dy * k; r.z += dz * k;
    }
    r.ry = lerpAngle(r.ry, r.tr, 1 - Math.exp(-14 * Math.min(delta, 0.1)));

    g.position.set(r.x, r.y, r.z);
    g.rotation.y = r.ry;
    anim.current = r.j ? 'jump' : Math.hypot(dx, dz) > 0.08 ? 'run' : 'idle';
  });

  return (
    <group ref={group} visible={false}>
      <Character color={colorFromId(id)} name={name} animRef={anim} />
    </group>
  );
}
