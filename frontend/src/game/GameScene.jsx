import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import CameraController from './CameraController';
import CourseView from './CourseView';
import LocalPlayer from './LocalPlayer';
import RemotePlayer from './RemotePlayer';
import Zombie from './Zombie';
import { net } from '../net/netState';
import { socket } from '../net/socket';
import HUD from '../ui/HUD';

function BulletTracer({ bullet, onComplete }) {
  const mesh = useRef();
  const elapsed = useRef(0);
  const completed = useRef(false);

  useFrame((_, delta) => {
    if (!mesh.current || completed.current) return;
    elapsed.current += delta;
    const progress = Math.min(elapsed.current / bullet.duration, 1);
    mesh.current.position.set(
      bullet.start[0] + (bullet.end[0] - bullet.start[0]) * progress,
      bullet.start[1] + (bullet.end[1] - bullet.start[1]) * progress,
      bullet.start[2] + (bullet.end[2] - bullet.start[2]) * progress,
    );
    if (progress === 1) {
      completed.current = true;
      onComplete(bullet.id);
    }
  });

  return (
    <mesh ref={mesh} position={bullet.start}>
      <sphereGeometry args={[0.06, 8, 8]} />
      <meshBasicMaterial color="#fff0a6" toneMapped={false} />
      <pointLight color="#ffbd50" intensity={4} distance={1.5} decay={2} />
    </mesh>
  );
}

/** The open world. `players` is the room's player list ({id,name}); `game` has player spawns. */
export default function GameScene({ me, players, game, horde, onLeave }) {
  const camYaw = useRef(0);
  const playerRef = useRef(null);
  const touchControls = useRef({ moveX: 0, moveY: 0, jump: false });
  const touchCameraPointer = useRef(null);
  const nextBulletId = useRef(0);
  const [bullets, setBullets] = useState([]);
  const [isFirstPerson, setIsFirstPerson] = useState(true);
  const mine = game.spawns.find((s) => s.id === me.id);
  const spawn = mine ? mine.spawn : [0, 0.05, 0];
  const myName = players.find((player) => player.id === me.id)?.name || 'You';
  const toggleCamera = useCallback(() => {
    if (!horde?.gameOver) setIsFirstPerson((current) => !current);
  }, [horde?.gameOver]);

  const shoot = useCallback(() => {
    if (horde?.gameOver) return;
    const player = playerRef.current;
    if (!player) return;

    const yaw = camYaw.current;
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    const maxDistance = 35;
    let hitDistance = maxDistance;
    let hitZombie = null;

    for (const zombie of horde?.zombies || []) {
      const current = net.zombies[zombie.id];
      const zombieX = current?.tx ?? zombie.x;
      const zombieZ = current?.tz ?? zombie.z;
      const offsetX = zombieX - player.x;
      const offsetZ = zombieZ - player.z;
      const along = offsetX * dirX + offsetZ * dirZ;
      const across = Math.abs(offsetX * dirZ - offsetZ * dirX);
      if (along >= 0 && along <= hitDistance && across <= 1.1) {
        hitDistance = along;
        hitZombie = { ...zombie, ...current };
      }
    }

    const start = [player.x + dirX * 0.45, player.y + 1.45, player.z + dirZ * 0.45];
    const end = hitZombie
      ? [player.x + dirX * hitDistance, (hitZombie.ty ?? hitZombie.y ?? player.y) + 0.1, player.z + dirZ * hitDistance]
      : [start[0] + dirX * maxDistance, start[1], start[2] + dirZ * maxDistance];
    const travelDistance = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
    const id = nextBulletId.current++;
    setBullets((current) => [...current, { id, start, end, duration: Math.max(0.06, travelDistance / 75) }]);
    socket.send({ type: 'shoot', yaw });
  }, [horde?.gameOver, horde?.zombies]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('button, input, textarea')) return;
      if (event.code === 'KeyC' && !event.repeat && !horde?.gameOver) {
        event.preventDefault();
        setIsFirstPerson((current) => !current);
      } else if (['Enter', 'NumpadEnter'].includes(event.code) && !event.repeat && !horde?.gameOver) {
        event.preventDefault();
        shoot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [horde?.gameOver, shoot]);

  useEffect(() => {
    if (horde?.gameOver) return undefined;

    const audio = new Audio('/gameplay_music.mp3');
    audio.preload = 'auto';
    audio.volume = 0.45;
    let repeatTimeout;

    const startPlayback = () => {
      if (!audio.paused || repeatTimeout) return;
      audio.play().then(() => {
        window.removeEventListener('pointerdown', startPlayback);
        window.removeEventListener('keydown', startPlayback);
      }).catch((error) => {
        if (error.name !== 'NotAllowedError') {
          console.error('Could not play gameplay music.', error);
        }
      });
    };
    const scheduleReplay = () => {
      repeatTimeout = window.setTimeout(() => {
        repeatTimeout = undefined;
        startPlayback();
      }, 3000);
    };

    audio.addEventListener('ended', scheduleReplay);
    window.addEventListener('pointerdown', startPlayback);
    window.addEventListener('keydown', startPlayback);
    startPlayback();

    return () => {
      audio.removeEventListener('ended', scheduleReplay);
      window.removeEventListener('pointerdown', startPlayback);
      window.removeEventListener('keydown', startPlayback);
      window.clearTimeout(repeatTimeout);
      audio.pause();
      audio.currentTime = 0;
    };
  }, [horde?.gameOver]);

  return (
    <div
      className="game-canvas"
      onPointerMove={(e) => {
        const touch = touchCameraPointer.current;
        if (e.pointerType === 'touch' && touch?.id === e.pointerId) {
          const deltaX = e.clientX - touch.x;
          if (Math.hypot(e.clientX - touch.startX, e.clientY - touch.startY) > 8) touch.moved = true;
          camYaw.current -= deltaX * 0.006;
          touch.x = e.clientX;
        } else if (e.buttons & 2) {
          camYaw.current -= e.movementX * 0.006;
        }
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') {
          e.currentTarget.setPointerCapture(e.pointerId);
          touchCameraPointer.current = {
            id: e.pointerId,
            x: e.clientX,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
          };
        } else if (e.button === 0) {
          shoot();
        }
      }}
      onPointerUp={(e) => {
        const touch = touchCameraPointer.current;
        if (touch?.id === e.pointerId) {
          if (!touch.moved) shoot();
          touchCameraPointer.current = null;
        }
      }}
      onPointerCancel={(e) => {
        if (touchCameraPointer.current?.id === e.pointerId) touchCameraPointer.current = null;
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas camera={{ fov: 75, near: 0.1, far: 500, position: [spawn[0], spawn[1] + 1.6, spawn[2]] }}>
        <color attach="background" args={['#030508']} />
        <fog attach="fog" args={['#030508', 28, 100]} />
        <ambientLight intensity={0} />
        <Suspense fallback={null}>
          <Environment preset="warehouse" background backgroundIntensity={0.12} environmentIntensity={0.25} />
        </Suspense>
        <CourseView />
        {bullets.map((bullet) => (
          <BulletTracer
            key={bullet.id}
            bullet={bullet}
            onComplete={(id) => setBullets((current) => current.filter((shot) => shot.id !== id))}
          />
        ))}
        <LocalPlayer
          id={me.id}
          name={myName}
          spawn={spawn}
          camYaw={camYaw}
          playerRef={playerRef}
          gameOver={horde?.gameOver}
          isFirstPerson={isFirstPerson}
          touchControls={touchControls}
        />
        {(horde?.zombies || []).map((zombie) => <Zombie key={zombie.id} id={zombie.id} />)}
        {players.filter((p) => p.id !== me.id).map((p) => (
          <RemotePlayer key={p.id} id={p.id} name={p.name} />
        ))}
        <CameraController playerRef={playerRef} camYaw={camYaw} isFirstPerson={isFirstPerson} />
      </Canvas>
      <HUD
        me={me}
        players={players}
        code={me.code}
        horde={horde}
        onLeave={onLeave}
        onToggleCamera={toggleCamera}
        onShoot={shoot}
        touchControls={touchControls}
      />
    </div>
  );
}
