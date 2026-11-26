import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import Character from './Character';
import { colorFromId } from './characterConfig';
import { CHECKPOINTS, VOID_Y } from './course';
import { lerpAngle } from './math';
import { FIXED_DT, createPlayerState, stepPlayer } from './physics';
import { useKeyboard } from './useKeyboard';
import { getRaceTime, net } from '../net/netState';
import { socket } from '../net/socket';

/**
 * The locally controlled player. Client-side prediction: physics runs here, the position is sent
 * to the server at 20 Hz. Input -> movement lives here, the visual model lives in <Character/>.
 */
export default function LocalPlayer({ id, name, spawn, racing, camYaw, playerRef }) {
  const group = useRef();
  const anim = useRef('idle');
  const keys = useKeyboard();
  const accumulator = useRef(0);
  const sendTimer = useRef(0);
  const respawnAt = useRef(spawn);
  const checkpointZ = useRef(-Infinity);
  if (!playerRef.current) playerRef.current = createPlayerState(spawn);

  useFrame((_, delta) => {
    const p = playerRef.current;
    const dt = Math.min(delta, 0.05);

    if (racing) {
      const k = keys.current;
      const right = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      if (k.KeyQ) camYaw.current += 1.8 * dt;
      if (k.KeyE) camYaw.current -= 1.8 * dt;

      // Movement is relative to the camera. Camera looks along (sin yaw, cos yaw); its right is (-cos yaw, sin yaw).
      const yaw = camYaw.current;
      let dx = Math.sin(yaw) * fwd - Math.cos(yaw) * right;
      let dz = Math.cos(yaw) * fwd + Math.sin(yaw) * right;
      const len = Math.hypot(dx, dz);
      if (len > 1) { dx /= len; dz /= len; }

      const t = getRaceTime();
      accumulator.current += dt;
      while (accumulator.current >= FIXED_DT) {
        stepPlayer(p, { dx, dz, jump: !!k.Space }, t, FIXED_DT);
        accumulator.current -= FIXED_DT;
      }

      // Face the direction of travel.
      if (Math.hypot(p.vx, p.vz) > 0.8) p.ry = lerpAngle(p.ry, Math.atan2(p.vx, p.vz), Math.min(1, 15 * dt));

      // Checkpoints (only count when standing on solid ground).
      if (p.grounded) {
        for (const cp of CHECKPOINTS) {
          if (p.z >= cp.z && cp.z > checkpointZ.current && Math.abs(p.y - cp.spawn[1]) < 0.6) {
            checkpointZ.current = cp.z;
            respawnAt.current = cp.spawn;
          }
        }
      }

      // Fell into the void -> respawn at the last checkpoint (or start).
      if (p.y < VOID_Y) {
        const [x, y, z] = respawnAt.current;
        Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false });
      }

      anim.current = !p.grounded ? 'jump' : Math.hypot(p.vx, p.vz) > 1 ? 'run' : 'idle';

      sendTimer.current += delta;
      if (sendTimer.current >= 0.05) {
        sendTimer.current = 0;
        socket.send({ type: 'move', x: p.x, y: p.y, z: p.z, ry: p.ry, j: !p.grounded });
      }
    }

    group.current.position.set(p.x, p.y, p.z);
    group.current.rotation.y = p.ry;
    net.self.x = p.x; net.self.y = p.y; net.self.z = p.z;
  });

  return (
    <group ref={group} position={spawn}>
      <Character color={colorFromId(id)} name={name} animRef={anim} isSelf />
    </group>
  );
}
