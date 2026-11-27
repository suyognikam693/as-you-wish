import { Suspense, useEffect } from 'react';
import { Box3, Vector3 } from 'three';
import { useGLTF } from '@react-three/drei';

export const GLB_COLLIDERS = [];

function GroundModel() {
    const { scene } = useGLTF('/models/ground.glb');

    useEffect(() => {
        GLB_COLLIDERS.length = 0;
        const box = new Box3();
        const center = new Vector3();
        const size = new Vector3();

        scene.updateMatrixWorld(true);
        scene.traverse((obj) => {
            if (!obj.isMesh) return;

            box.setFromObject(obj);
            if (box.isEmpty()) return;
            box.getCenter(center);
            box.getSize(size);

            GLB_COLLIDERS.push({
                cx: center.x,
                cy: center.y,
                cz: center.z,
                hx: size.x / 2,
                hy: size.y / 2,
                hz: size.z / 2,
                rot: 0,
            });
        });
    }, [scene]);

    return <primitive object={scene} />;
}

export default function CourseView() {
    return (
        <>
            <Suspense fallback={null}>
                <GroundModel />
            </Suspense>
        </>
    );
}