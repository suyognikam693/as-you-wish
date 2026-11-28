import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';

/** Follow camera and flashlight; camYaw is rotated by A/D or by dragging the mouse. */
export default function CameraController({ playerRef, camYaw, isFirstPerson }) {
  const { camera } = useThree();
  const flashlight = useRef();
  const light = useRef();
  const target = useRef();
  const torchModel = useRef();
  const offset = useRef(new Vector3());

  useEffect(() => {
    light.current.target = target.current;
  }, []);

  useFrame((_, delta) => {
    const p = playerRef.current;
    if (!p) return;
    const yaw = camYaw.current;
    const k = 1 - Math.exp(-8 * Math.min(delta, 0.1));
    const forwardX = Math.sin(yaw);
    const forwardZ = Math.cos(yaw);
    const tx = isFirstPerson ? p.x : p.x - forwardX * 8;
    const ty = p.y + (isFirstPerson ? 1.6 : 4.5);
    const tz = isFirstPerson ? p.z : p.z - forwardZ * 8;
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (tz - camera.position.z) * k;
    const lookAhead = isFirstPerson ? 1 : 5;
    camera.lookAt(p.x + forwardX * lookAhead, p.y + 1.55, p.z + forwardZ * lookAhead);

    if (isFirstPerson) {
      flashlight.current.position
        .copy(camera.position)
        .add(offset.current.set(0.22, -0.18, -0.45).applyQuaternion(camera.quaternion));
      flashlight.current.quaternion.copy(camera.quaternion);
    } else {
      flashlight.current.position.set(p.x, p.y + 1.45, p.z);
      flashlight.current.rotation.set(0, yaw + Math.PI, 0);
    }
    torchModel.current.visible = isFirstPerson;
  });

  return (
    <group ref={flashlight}>
      <spotLight
        ref={light}
        color="#ffe2ad"
        intensity={55}
        distance={60}
        angle={0.72}
        penumbra={0.7}
        decay={2}
      />
      <group ref={target} position={[0, 0, -1]} />
      <group ref={torchModel}>
        <mesh position={[0.1, -0.08, 0.12]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.055, 0.07, 0.34, 12]} />
          <meshStandardMaterial color="#25282b" metalness={0.7} roughness={0.32} />
        </mesh>
        <mesh position={[0.1, -0.08, -0.06]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.078, 0.078, 0.035, 12]} />
          <meshStandardMaterial color="#fff0c9" emissive="#ffc765" emissiveIntensity={2.5} />
        </mesh>
      </group>
    </group>
  );
}
