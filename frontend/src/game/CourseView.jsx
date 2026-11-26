import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { DECOR, FINISH, SOLIDS, getBox } from './course';
import { getRaceTime } from '../net/netState';

function SolidMesh({ s }) {
  const ref = useRef();
  useFrame(() => {
    if (!s.motion) return;
    const b = getBox(s, getRaceTime()); // same function the physics uses -> visuals match collisions
    ref.current.position.set(b.cx, b.cy, b.cz);
    ref.current.rotation.y = b.rot;
  });
  const b0 = getBox(s, 0);
  return (
    <mesh ref={ref} position={[b0.cx, b0.cy, b0.cz]} rotation-y={b0.rot}>
      <boxGeometry args={s.size} />
      <meshStandardMaterial color={s.color} flatShading />
    </mesh>
  );
}

function FinishArch() {
  const y = FINISH.topY;
  return (
    <group position={[0, y, FINISH.z]}>
      <mesh position={[-6, 2.5, 0]}><boxGeometry args={[0.7, 5, 0.7]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>
      <mesh position={[6, 2.5, 0]}><boxGeometry args={[0.7, 5, 0.7]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>
      <mesh position={[0, 5.2, 0]}><boxGeometry args={[12.7, 1, 0.7]} /><meshStandardMaterial color="#e03131" flatShading /></mesh>
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[12, 0.06, 0.8]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <Html position={[0, 5.2, 0.5]} center distanceFactor={14} style={{ pointerEvents: 'none' }}>
        <div className="finish-label">FINISH</div>
      </Html>
    </group>
  );
}

export default function CourseView() {
  return (
    <group>
      {SOLIDS.map((s) => <SolidMesh key={s.id} s={s} />)}
      <FinishArch />
      {DECOR.map((d, i) => (
        <mesh key={i} position={d.pos} scale={d.r}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={d.color} flatShading />
        </mesh>
      ))}
      {/* the "void": a far-away sea so falling has somewhere to go */}
      <mesh rotation-x={-Math.PI / 2} position-y={-30}>
        <planeGeometry args={[800, 800]} />
        <meshBasicMaterial color="#5c7cfa" />
      </mesh>
    </group>
  );
}
