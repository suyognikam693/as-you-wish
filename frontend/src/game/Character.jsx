import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CHARACTER } from './characterConfig';

// Character *model* only: movement/physics never depends on this file.
// If no .glb exists at CHARACTER.url (or it fails to load) a capsule is rendered instead.

const availability = new Map();
function modelExists(url) {
  if (!availability.has(url)) {
    availability.set(
      url,
      // Vite's dev server answers unknown paths with index.html, so also check the content type.
      fetch(url, { method: 'HEAD' })
        .then((r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html'))
        .catch(() => false)
    );
  }
  return availability.get(url);
}

function Capsule({ color }) {
  return (
    <group position-y={0.8}>
      <mesh>
        <capsuleGeometry args={[0.4, 0.8, 6, 12]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      {/* visor so you can see which way the character faces (+Z) */}
      <mesh position={[0, 0.4, 0.32]}>
        <boxGeometry args={[0.5, 0.2, 0.2]} />
        <meshStandardMaterial color="#1b2a41" />
      </mesh>
    </group>
  );
}

const findClip = (names, aliases = []) =>
  names.find((n) => aliases.some((a) => n.toLowerCase().includes(a)));

function GLTFModel({ animRef }) {
  const { scene, animations } = useGLTF(CHARACTER.url);
  const model = useMemo(() => clone(scene), [scene]);
  const { actions, names } = useAnimations(animations, model);
  const current = useRef(null);

  useEffect(() => {
    console.log('Loaded GLB animations:', names);
  }, [names]);

  useFrame(() => {
    const want = animRef?.current || 'idle';
    if (current.current === want || names.length === 0) return;
    current.current = want;
    const clip = findClip(names, CHARACTER.animations[want]);
    Object.values(actions).forEach((a) => a && a.fadeOut(0.2));
    if (clip && actions[clip]) {
      actions[clip].reset().fadeIn(0.2).play();
    }
  });

  return (
      <group position-y={CHARACTER.yOffset} rotation-y={CHARACTER.rotationY} scale={CHARACTER.scale}>
        <primitive object={model} />
      </group>
  );
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.warn('Character model failed to load, using capsule.', err); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Props: color, name (label above head), animRef ({ current: 'idle' | 'run' | 'jump' }), isSelf. */
export default function Character({ color, name, animRef, isSelf }) {
  const [hasModel, setHasModel] = useState(false);
  useEffect(() => {
    let alive = true;
    if (CHARACTER.url) modelExists(CHARACTER.url).then((ok) => alive && setHasModel(ok));
    return () => { alive = false; };
  }, []);

  const fallback = <Capsule color={color} />;
  return (
    <group>
      {hasModel ? (
        <Boundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <GLTFModel animRef={animRef} />
          </Suspense>
        </Boundary>
      ) : (
        fallback
      )}
      {name && (
        <Html position={[0, 2.3, 0]} center distanceFactor={12} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`nametag${isSelf ? ' self' : ''}`}>{name}</div>
        </Html>
      )}
    </group>
  );
}
