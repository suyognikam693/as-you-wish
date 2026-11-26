import { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import CameraController from './CameraController';
import CourseView from './CourseView';
import LocalPlayer from './LocalPlayer';
import RemotePlayer from './RemotePlayer';

/** The 3D world. `players` is the room's player list ({id,name}); `game` has spawns and phase. */
export default function GameScene({ me, players, game }) {
  const camYaw = useRef(0);
  const playerRef = useRef(null);
  const mine = game.spawns.find((s) => s.id === me.id);
  const spawn = mine ? mine.spawn : [0, 0.05, 0];
  const myName = mine ? mine.name : 'You';

  return (
    <div
      className="game-canvas"
      onPointerMove={(e) => { if (e.buttons) camYaw.current -= e.movementX * 0.006; }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas camera={{ fov: 60, near: 0.1, far: 500, position: [spawn[0], 6, spawn[2] - 9] }}>
        <color attach="background" args={['#8fd3ff']} />
        <fog attach="fog" args={['#8fd3ff', 80, 280]} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[30, 60, 20]} intensity={1.5} />
        <CourseView />
        <LocalPlayer
          id={me.id}
          name={myName}
          spawn={spawn}
          racing={game.phase === 'racing'}
          camYaw={camYaw}
          playerRef={playerRef}
        />
        {players.filter((p) => p.id !== me.id).map((p) => (
          <RemotePlayer key={p.id} id={p.id} name={p.name} />
        ))}
        <CameraController playerRef={playerRef} camYaw={camYaw} />
      </Canvas>
    </div>
  );
}
