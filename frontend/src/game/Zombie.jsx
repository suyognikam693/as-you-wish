import { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { Box3 } from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { net } from '../net/netState';
import { getGroundHeight } from './CourseView';
import { lerpAngle } from './math';

const ZOMBIE_URL = '/models/characters/zombie.glb';
const ZOMBIE_MODEL_SCALE = 4;

function ZombieModel() {
  const { scene, animations } = useGLTF(ZOMBIE_URL);
  const model = useMemo(() => clone(scene), [scene]);
  const { actions, names } = useAnimations(animations, model);
  const bounds = useMemo(() => new Box3().setFromObject(model), [model]);
  const yOffset = -bounds.min.y * ZOMBIE_MODEL_SCALE;

  useEffect(() => {
    const clip = names.find((name) => name.toLowerCase().includes('zombie_walk'))
      || names.find((name) => name.toLowerCase().includes('walk'));
    if (!clip) {
      console.warn(`No zombie walk animation found. Available animations: ${names.join(', ')}`);
      return undefined;
    }
    const action = actions[clip];
    action.reset().play();
    return () => action.stop();
  }, [actions, names]);

  return (
    <group scale={ZOMBIE_MODEL_SCALE} position-y={yOffset}>
      <primitive object={model} />
    </group>
  );
}

function FallbackZombie() {
  return (
    <group position-y={0.85}>
      <mesh>
        <capsuleGeometry args={[0.42, 0.9, 6, 12]} />
        <meshStandardMaterial color="#526b36" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.42, 0.34]}>
        <boxGeometry args={[0.36, 0.12, 0.12]} />
        <meshStandardMaterial color="#b42324" emissive="#501010" />
      </mesh>
    </group>
  );
}

class ModelBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.warn('Zombie model failed to load; using a capsule.', error); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function Zombie({ id }) {
  const group = useRef();
  const groundSampleTimer = useRef(0);
  const groundHeight = useRef(null);

  useFrame((_, delta) => {
    const state = net.zombies[id];
    const current = group.current;
    if (!state || !current) return;
    const k = 1 - Math.exp(-14 * Math.min(delta, 0.1));
    current.position.x += (state.tx - current.position.x) * k;
    current.position.z += (state.tz - current.position.z) * k;
    current.rotation.y = lerpAngle(current.rotation.y, state.tr, k);

    groundSampleTimer.current -= delta;
    if (groundSampleTimer.current <= 0) {
      groundHeight.current = getGroundHeight(current.position.x, current.position.z);
      groundSampleTimer.current = 0.1;
    }
    const targetY = groundHeight.current ?? state.ty;
    current.position.y += (targetY - current.position.y) * k;
  });

  const state = net.zombies[id];
  return (
    <group ref={group} position={[state?.x || 0, state?.y || 0, state?.z || 0]}>
      <ModelBoundary fallback={<FallbackZombie />}>
        <Suspense fallback={<FallbackZombie />}>
          <ZombieModel />
        </Suspense>
      </ModelBoundary>
      <Html position={[0, 0.35, 0]} center distanceFactor={10} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
        <div className="zombie-health" aria-label={`${state?.health || 0} health`}>
          {[0, 1].map((pip) => <span key={pip} className={pip < (state?.health || 0) ? 'active' : ''} />)}
        </div>
      </Html>
    </group>
  );
}
