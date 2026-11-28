import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import CameraController from './CameraController';
import CourseView from './CourseView';
import LocalPlayer from './LocalPlayer';
import RemotePlayer from './RemotePlayer';
import Zombie from './Zombie';
import { socket } from '../net/socket';

/** The open world. `players` is the room's player list ({id,name}); `game` has player spawns. */
export default function GameScene({ me, players, game, horde }) {
  const camYaw = useRef(0);
  const playerRef = useRef(null);
  const [isFirstPerson, setIsFirstPerson] = useState(true);
  const mine = game.spawns.find((s) => s.id === me.id);
  const spawn = mine ? mine.spawn : [0, 0.05, 0];
  const myName = players.find((player) => player.id === me.id)?.name || 'You';

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('button, input, textarea')) return;
      if (event.code === 'KeyC' && !event.repeat && !horde?.gameOver) {
        event.preventDefault();
        setIsFirstPerson((current) => !current);
      } else if (['Enter', 'NumpadEnter'].includes(event.code) && !event.repeat && !horde?.gameOver) {
        event.preventDefault();
        socket.send({ type: 'shoot', yaw: camYaw.current });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [horde?.gameOver]);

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
      onPointerMove={(e) => { if (e.buttons & 2) camYaw.current -= e.movementX * 0.006; }}
      onPointerDown={(e) => {
        if (e.button === 0 && !horde?.gameOver) {
          socket.send({ type: 'shoot', yaw: camYaw.current });
        }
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
        <LocalPlayer
          id={me.id}
          name={myName}
          spawn={spawn}
          camYaw={camYaw}
          playerRef={playerRef}
          gameOver={horde?.gameOver}
          isFirstPerson={isFirstPerson}
        />
        {(horde?.zombies || []).map((zombie) => <Zombie key={zombie.id} id={zombie.id} />)}
        {players.filter((p) => p.id !== me.id).map((p) => (
          <RemotePlayer key={p.id} id={p.id} name={p.name} />
        ))}
        <CameraController playerRef={playerRef} camYaw={camYaw} isFirstPerson={isFirstPerson} />
      </Canvas>
    </div>
  );
}
