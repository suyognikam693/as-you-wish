import { useFrame, useThree } from '@react-three/fiber';

/** Third-person follow camera. camYaw (radians) is rotated by Q/E or by dragging the mouse. */
export default function CameraController({ playerRef, camYaw }) {
  const { camera } = useThree();
  useFrame((_, delta) => {
    const p = playerRef.current;
    if (!p) return;
    const yaw = camYaw.current;
    const k = 1 - Math.exp(-8 * Math.min(delta, 0.1));
    const tx = p.x - Math.sin(yaw) * 9;
    const ty = p.y + 5.5;
    const tz = p.z - Math.cos(yaw) * 9;
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (tz - camera.position.z) * k;
    camera.lookAt(p.x, p.y + 1.2, p.z);
  });
  return null;
}
