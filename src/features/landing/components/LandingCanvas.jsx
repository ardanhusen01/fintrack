import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import HeroDeskModel from './HeroDeskModel';
import WebGLFallback from './WebGLFallback';

// Framing Hero digeser agar karakter + meja bersih di kanan-bawah (desktop)
// dan di area bawah (HP portrait) sehingga teks pembuka kiri/atas tidak nabrak rambut.
const HERO_CAM_DESKTOP = new THREE.Vector3(0.88, 1.56, 1.62);
const HERO_TARGET_DESKTOP = new THREE.Vector3(-0.42, 0.87, -0.02);

const HERO_CAM_MOBILE = new THREE.Vector3(1.12, 1.68, 2.25);
const HERO_TARGET_MOBILE = new THREE.Vector3(-0.08, 1.12, 0.0);

// Pusat & normal luar Laptop_Screen dari docs/fintrack-desk-glb.md
const SCREEN_CENTER = new THREE.Vector3(-0.1634, 0.8564, -0.1128);
const SCREEN_NORMAL = new THREE.Vector3(0.1651, 0.309, 0.9366).normalize();
const ZOOM_CAM_POS = SCREEN_CENTER.clone().addScaledVector(SCREEN_NORMAL, 0.25);

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.warn('Fallback 2D diaktifkan karena scene 3D gagal dimuat:', error?.message || error);
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function detectWebGLSupport() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Menggerakkan kamera 3D dengan THREE.MathUtils.damp + kurva melengkung (arc)
 * agar transisi dari sudut over-the-shoulder menuju Laptop_Screen mulus tanpa nabrak kepala.
 */
function CameraRig({ zoomProgressRef, reducedMotion, isMobile, isPausedRef }) {
  const { camera } = useThree();
  const curX = useRef((isMobile ? HERO_CAM_MOBILE : HERO_CAM_DESKTOP).x);
  const curY = useRef((isMobile ? HERO_CAM_MOBILE : HERO_CAM_DESKTOP).y);
  const curZ = useRef((isMobile ? HERO_CAM_MOBILE : HERO_CAM_DESKTOP).z);

  const tarX = useRef((isMobile ? HERO_TARGET_MOBILE : HERO_TARGET_DESKTOP).x);
  const tarY = useRef((isMobile ? HERO_TARGET_MOBILE : HERO_TARGET_DESKTOP).y);
  const tarZ = useRef((isMobile ? HERO_TARGET_MOBILE : HERO_TARGET_DESKTOP).z);

  const lookTargetVec = useRef(new THREE.Vector3());

  useFrame((state, delta) => {
    if (isPausedRef.current) return;
    const dt = Math.min(delta, 0.05);
    const zRaw = THREE.MathUtils.clamp(zoomProgressRef.current, 0, 1);
    const z = easeInOutCubic(zRaw);

    const basePos = isMobile ? HERO_CAM_MOBILE : HERO_CAM_DESKTOP;
    const baseTarget = isMobile ? HERO_TARGET_MOBILE : HERO_TARGET_DESKTOP;

    // Offset kurva arc lembut di tengah perjalanan zoom agar menjauhi siluet kepala karakter
    const arc = Math.sin(z * Math.PI);
    const desiredX = THREE.MathUtils.lerp(basePos.x, ZOOM_CAM_POS.x, z) + arc * 0.24;
    const desiredY = THREE.MathUtils.lerp(basePos.y, ZOOM_CAM_POS.y, z) + arc * 0.12;
    const desiredZ = THREE.MathUtils.lerp(basePos.z, ZOOM_CAM_POS.z, z) + arc * 0.06;

    const desiredTX = THREE.MathUtils.lerp(baseTarget.x, SCREEN_CENTER.x, z);
    const desiredTY = THREE.MathUtils.lerp(baseTarget.y, SCREEN_CENTER.y, z);
    const desiredTZ = THREE.MathUtils.lerp(baseTarget.z, SCREEN_CENTER.z, z);

    let swayX = 0;
    let swayY = 0;
    if (!reducedMotion && z < 0.12) {
      const t = state.clock.elapsedTime;
      const w = 1 - z / 0.12;
      swayX = Math.sin(t * 0.35) * 0.02 * w;
      swayY = Math.cos(t * 0.28) * 0.012 * w;
    }

    const lambda = reducedMotion ? 100 : 7.5;
    curX.current = THREE.MathUtils.damp(curX.current, desiredX + swayX, lambda, dt);
    curY.current = THREE.MathUtils.damp(curY.current, desiredY + swayY, lambda, dt);
    curZ.current = THREE.MathUtils.damp(curZ.current, desiredZ, lambda, dt);

    tarX.current = THREE.MathUtils.damp(tarX.current, desiredTX, lambda, dt);
    tarY.current = THREE.MathUtils.damp(tarY.current, desiredTY, lambda, dt);
    tarZ.current = THREE.MathUtils.damp(tarZ.current, desiredTZ, lambda, dt);

    camera.position.set(curX.current, curY.current, curZ.current);
    lookTargetVec.current.set(tarX.current, tarY.current, tarZ.current);
    camera.lookAt(lookTargetVec.current);
  });

  return null;
}

// Sinkronkan ukuran renderer WebGL & rasio kamera langsung via ResizeObserver + visualViewport.
function ViewportSync() {
  const { gl, camera, invalidate } = useThree();

  useEffect(() => {
    const parent = gl.domElement.parentElement;
    if (!parent) return undefined;

    const syncSize = () => {
      const rect = parent.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || window.innerWidth));
      const h = Math.max(1, Math.round(rect.height || window.innerHeight));
      gl.setSize(w, h, false);
      if ('aspect' in camera) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      invalidate();
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(parent);
    window.addEventListener('resize', syncSize, { passive: true });
    window.visualViewport?.addEventListener('resize', syncSize, { passive: true });

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncSize);
      window.visualViewport?.removeEventListener('resize', syncSize);
    };
  }, [gl, camera, invalidate]);

  return null;
}

/**
 * Kanvas WebGL transparan beranggaran ringan:
 * - Maks 2 lampu utama (`hemisphereLight` + `directionalLight` shadow 512 HP / 1024 desktop)
 * - `frameloop="demand"` otomatis saat zoom selesai untuk hemat GPU & baterai
 */
export default function LandingCanvas({
  isDark,
  reducedMotion,
  zoomProgressRef,
  isZoomedRef,
  isPaused,
  isMobile,
  lastScrollTimeRef,
}) {
  const [webglReady, setWebglReady] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  useEffect(() => {
    setWebglReady(detectWebGLSupport());
  }, []);

  if (!webglReady || contextLost) {
    return <WebGLFallback isDark={isDark} />;
  }

  const shadowSize = isMobile ? 512 : 1024;

  return (
    <SceneErrorBoundary fallback={<WebGLFallback isDark={isDark} />}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        frameloop={isPaused ? 'demand' : 'always'}
        camera={{
          position: isMobile ? [1.12, 1.68, 2.25] : [0.88, 1.56, 1.62],
          fov: isMobile ? 42 : 34,
          near: 0.05,
          far: 25,
        }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          const canvas = gl.domElement;
          const handleLost = (e) => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = () => setContextLost(false);
          canvas.addEventListener('webglcontextlost', handleLost, false);
          canvas.addEventListener('webglcontextrestored', handleRestored, false);
        }}
        className="h-full w-full"
      >
        <hemisphereLight
          args={[
            isDark ? '#93A8D4' : '#FFFFFF',
            isDark ? '#0B1220' : '#CBD5E1',
            isDark ? 0.52 : 1.08,
          ]}
        />
        <directionalLight
          position={[2.8, 4.8, 3.6]}
          intensity={isDark ? 0.85 : 1.55}
          color={isDark ? '#CBD5E1' : '#FFFBF5'}
          castShadow
          shadow-mapSize={[shadowSize, shadowSize]}
          shadow-camera-near={0.5}
          shadow-camera-far={15}
          shadow-camera-left={-2.4}
          shadow-camera-right={2.4}
          shadow-camera-top={2.4}
          shadow-camera-bottom={-2.4}
          shadow-bias={-0.0004}
        />

        <ViewportSync />

        <CameraRig
          zoomProgressRef={zoomProgressRef}
          reducedMotion={reducedMotion}
          isMobile={isMobile}
          isPausedRef={isPausedRef}
        />

        <Suspense fallback={null}>
          <HeroDeskModel
            isDark={isDark}
            reducedMotion={reducedMotion}
            isZoomedRef={isZoomedRef}
            isPausedRef={isPausedRef}
            lastScrollTimeRef={lastScrollTimeRef}
          />
        </Suspense>
      </Canvas>
    </SceneErrorBoundary>
  );
}
