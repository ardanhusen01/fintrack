import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

// ============================================================================
// KONSTANTA INTERVAL ANIMASI MINUM KOPI (mudah diubah sesuai selera)
// ============================================================================
export const DRINK_INTERVAL_MIN_MS = 30000; // 30 detik
export const DRINK_INTERVAL_MAX_MS = 60000; // 60 detik

const DESK_MODEL_PATH = '/models/fintrack-desk.glb';
const LAPTOP_PREVIEW_PATH = '/images/dashboard-preview.webp';

// Koordinat fallback Y-Up dari docs/fintrack-desk-glb.md bila node Empty tidak ditemukan
const FALLBACK_LAMP_ORIGIN = new THREE.Vector3(-0.3664, 1.1129, -0.0643);
const FALLBACK_LAMP_TARGET = new THREE.Vector3(-0.1128, 0.74, 0.0301);

const STEAM_OFFSETS = [
  { x: -0.014, z: 0.004, phase: 0.0, scale: 0.9 },
  { x: 0.002, z: -0.006, phase: 2.1, scale: 1.05 },
  { x: 0.015, z: 0.005, phase: 4.2, scale: 0.85 },
];

const DASH_BARS = [
  { x: 48, base: 92, color: '#16A36A', phase: 0.0 },
  { x: 92, base: 56, color: '#DC5252', phase: 0.9 },
  { x: 136, base: 118, color: '#16A36A', phase: 1.6 },
  { x: 180, base: 68, color: '#DC5252', phase: 2.3 },
  { x: 224, base: 104, color: '#16A36A', phase: 3.1 },
  { x: 268, base: 48, color: '#DC5252', phase: 3.9 },
];

function createLightPoolTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 220, 162, 1.0)');
    grad.addColorStop(0.38, 'rgba(255, 220, 162, 0.52)');
    grad.addColorStop(0.72, 'rgba(255, 220, 162, 0.14)');
    grad.addColorStop(1.0, 'rgba(255, 220, 162, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Menggambar mini UI Dashboard FinTrack hidup ke Canvas 512×512 memakai gradient ter-cache.
 */
function drawLaptopDashboard(ctx, time, isDark, headerGlow) {
  const w = 512;
  const h = 512;

  ctx.fillStyle = isDark ? '#0B1220' : '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#142B4A';
  ctx.fillRect(0, 0, w, 136);

  if (headerGlow) {
    ctx.fillStyle = headerGlow;
    ctx.fillRect(0, 0, w, 136);
  }

  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('FinTrack · Ringkasan Saldo', 28, 44);

  const animatedBalance = 14850000 + Math.round(Math.sin(time * 0.9) * 125000);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(`Rp ${animatedBalance.toLocaleString('id-ID')}`, 28, 92);

  ctx.fillStyle = 'rgba(22, 163, 106, 0.25)';
  ctx.fillRect(346, 26, 138, 34);
  ctx.fillStyle = '#4ADE80';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('+Rp 5,25 jt', 362, 49);

  ctx.fillStyle = 'rgba(220, 82, 82, 0.25)';
  ctx.fillRect(346, 70, 138, 34);
  ctx.fillStyle = '#FCA5A5';
  ctx.fillText('-Rp 1,84 jt', 362, 93);

  ctx.fillStyle = isDark ? '#111C2E' : '#FFFFFF';
  ctx.fillRect(24, 158, 294, 210);
  ctx.strokeStyle = isDark ? '#29364A' : '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 158, 294, 210);

  ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Arus Kas Mingguan', 42, 188);

  const baselineY = 344;
  for (let i = 0; i < DASH_BARS.length; i++) {
    const b = DASH_BARS[i];
    const hVal = Math.max(24, b.base + Math.sin(time * 1.4 + b.phase) * 14);
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, baselineY - hVal, 26, hVal);
  }

  ctx.fillStyle = isDark ? '#111C2E' : '#FFFFFF';
  ctx.fillRect(334, 158, 154, 210);
  ctx.strokeStyle = isDark ? '#29364A' : '#E2E8F0';
  ctx.strokeRect(334, 158, 154, 210);

  ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Target Aktif', 352, 188);

  const cx = 411;
  const cy = 266;
  const r = 44;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = isDark ? '#1E293B' : '#E2E8F0';
  ctx.lineWidth = 10;
  ctx.stroke();

  const pct = 0.78 + Math.sin(time * 0.65) * 0.08;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(pct * 100)}%`, cx, cy + 7);
  ctx.textAlign = 'left';

  ctx.fillStyle = isDark ? '#111C2E' : '#FFFFFF';
  ctx.fillRect(24, 386, 464, 102);
  ctx.strokeStyle = isDark ? '#29364A' : '#E2E8F0';
  ctx.strokeRect(24, 386, 464, 102);

  ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Alokasi Kantong · Kebutuhan 50% · Tabungan 30% · Hiburan 20%', 42, 418);

  const barY = 436;
  const barH = 26;
  ctx.fillStyle = '#142B4A';
  ctx.fillRect(42, barY, 214, barH);
  ctx.fillStyle = '#3B82F6';
  ctx.fillRect(260, barY, 128, barH);
  ctx.fillStyle = '#16A36A';
  ctx.fillRect(392, barY, 78, barH);
}

function createLampConeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#FFE0A8') },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        float topSoft = mix(0.35, 1.0, vUv.y);
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(abs(dot(normalize(vNormalView), viewDir)), 1.65);
        float alpha = verticalFade * topSoft * fresnel * uOpacity;
        if (alpha < 0.001) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Hero Scene 3D FinTrack (karakter duduk mengetik + minum kopi + lampu meja lurus).
 * Optimasi performa: CanvasTexture di-throttle ~10 fps saat idle dan dijeda selama user aktif scroll/zoom.
 */
export default function HeroDeskModel({
  isDark,
  reducedMotion,
  isZoomedRef,
  isPausedRef,
  lastScrollTimeRef,
}) {
  const groupRef = useRef(null);
  const { scene, animations } = useGLTF(DESK_MODEL_PATH);
  const { actions, mixer } = useAnimations(animations, groupRef);

  const steamRefs = useRef([]);
  const coneMeshRef = useRef(null);
  const poolMeshRef = useRef(null);
  const poolMatRef = useRef(null);

  const isDrinkingRef = useRef(false);
  const drinkTimerRef = useRef(null);
  const lampFactorRef = useRef(isDark ? 1 : 0);
  const screenAccumRef = useRef(0);
  const coffeeWorldVec = useRef(new THREE.Vector3());

  const [overrideTexture, setOverrideTexture] = useState(null);

  const sceneMeta = useMemo(() => {
    let screenMat = null;
    let bulbMat = null;
    let innerShadeMat = null;
    let coffeeMesh = null;
    let originNode = null;
    let targetNode = null;

    scene.traverse((node) => {
      if (node.name === 'DeskLamp_LightOrigin') originNode = node;
      if (node.name === 'DeskLamp_LightTarget') targetNode = node;
      if (node.name === 'Coffee_Liquid') coffeeMesh = node;

      if (!node.isMesh) return;

      node.castShadow = node.name !== 'Laptop_Screen' && node.name !== 'Coffee_Liquid';
      node.receiveShadow = node.name !== 'DeskLamp_Bulb';

      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((mat) => {
        if (!mat) return;
        if (node.name === 'Laptop_Screen' || mat.name === 'Mat_Laptop_Screen') {
          screenMat = mat;
        }
        if (node.name === 'DeskLamp_Bulb' || mat.name === 'Mat_Lamp_Bulb') {
          bulbMat = mat;
        }
        if (mat.name === 'Mat_Lamp_Inner') {
          innerShadeMat = mat;
        }
      });
    });

    scene.updateMatrixWorld(true);

    const origin = new THREE.Vector3();
    const target = new THREE.Vector3();
    if (originNode) originNode.getWorldPosition(origin);
    else origin.copy(FALLBACK_LAMP_ORIGIN);
    if (targetNode) targetNode.getWorldPosition(target);
    else target.copy(FALLBACK_LAMP_TARGET);

    const dir = new THREE.Vector3().subVectors(target, origin);
    const length = Math.max(dir.length(), 0.05);
    const dirNorm = dir.clone().normalize();
    const midpoint = new THREE.Vector3().lerpVectors(origin, target, 0.5);
    const coneQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      dirNorm
    );

    return {
      screenMat,
      bulbMat,
      innerShadeMat,
      coffeeMesh,
      lampOrigin: origin,
      lampTarget: target,
      lampLength: length,
      coneMidpoint: midpoint,
      coneQuat,
    };
  }, [scene]);

  // Cache Canvas 2D + radial gradient sekali saja (tidak dialokasi ulang tiap frame)
  const { screenCtx, screenTexture, headerGlow } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    let glow = null;
    if (ctx) {
      glow = ctx.createRadialGradient(440, 20, 10, 440, 20, 170);
      glow.addColorStop(0, 'rgba(37, 99, 235, 0.45)');
      glow.addColorStop(1, 'rgba(37, 99, 235, 0)');
      drawLaptopDashboard(ctx, 0, isDark, glow);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 2;
    tex.needsUpdate = true;
    return { screenCtx: ctx, screenTexture: tex, headerGlow: glow };
  }, []);

  const coneMaterial = useMemo(() => createLampConeMaterial(), []);
  const poolTexture = useMemo(() => createLightPoolTexture(), []);

  useEffect(() => {
    return () => {
      screenTexture.dispose();
      coneMaterial.dispose();
      poolTexture.dispose();
    };
  }, [screenTexture, coneMaterial, poolTexture]);

  useEffect(() => {
    let active = true;
    let loaded = null;

    async function checkOverride() {
      try {
        const res = await fetch(LAPTOP_PREVIEW_PATH, { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.startsWith('image/')) return;
        const loader = new THREE.TextureLoader();
        loader.load(
          LAPTOP_PREVIEW_PATH,
          (tex) => {
            if (!active) {
              tex.dispose();
              return;
            }
            tex.flipY = false;
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            loaded = tex;
            setOverrideTexture(tex);
          },
          undefined,
          () => {}
        );
      } catch {
        // Tetap memakai CanvasTexture animasi bawaan
      }
    }

    checkOverride();
    return () => {
      active = false;
      if (loaded) loaded.dispose();
    };
  }, []);

  useEffect(() => {
    const mat = sceneMeta.screenMat;
    if (!mat) return;
    const activeTex = overrideTexture || screenTexture;
    mat.map = activeTex;
    mat.color.set('#FFFFFF');
    mat.emissive.set('#FFFFFF');
    mat.emissiveMap = activeTex;
    mat.emissiveIntensity = isDark ? 0.65 : 0.32;
    mat.roughness = 0.28;
    mat.metalness = 0.05;
    mat.needsUpdate = true;

    if (!overrideTexture && screenCtx) {
      drawLaptopDashboard(screenCtx, 0, isDark, headerGlow);
      screenTexture.needsUpdate = true;
    }
  }, [sceneMeta.screenMat, overrideTexture, screenTexture, screenCtx, headerGlow, isDark]);

  const triggerDrinkCoffee = useCallback(() => {
    if (reducedMotion || isDrinkingRef.current) return;
    const typing = actions?.Typing;
    const drink = actions?.DrinkCoffee;
    if (!drink) return;

    isDrinkingRef.current = true;
    drink.reset();
    drink.setLoop(THREE.LoopOnce, 1);
    drink.clampWhenFinished = false;
    if (typing) typing.fadeOut(0.35);
    drink.fadeIn(0.35).play();
  }, [actions, reducedMotion]);

  useEffect(() => {
    const typing = actions?.Typing;
    const drink = actions?.DrinkCoffee;
    if (!typing) return;

    const scheduleNextDrink = () => {
      if (drinkTimerRef.current) clearTimeout(drinkTimerRef.current);
      if (reducedMotion || !drink) return;
      const delay =
        DRINK_INTERVAL_MIN_MS +
        Math.random() * Math.max(DRINK_INTERVAL_MAX_MS - DRINK_INTERVAL_MIN_MS, 1000);
      drinkTimerRef.current = setTimeout(() => {
        if (!isZoomedRef.current && !isPausedRef.current) {
          triggerDrinkCoffee();
        } else {
          scheduleNextDrink();
        }
      }, delay);
    };

    if (reducedMotion) {
      drink?.stop();
      typing.reset().setLoop(THREE.LoopRepeat, Infinity).play();
      typing.time = 0;
      typing.paused = true;
      return;
    }

    typing.paused = false;
    typing.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.25).play();
    scheduleNextDrink();

    const handleFinished = (event) => {
      if (drink && event.action === drink) {
        isDrinkingRef.current = false;
        typing.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.4).play();
        scheduleNextDrink();
      }
    };

    mixer.addEventListener('finished', handleFinished);
    return () => {
      mixer.removeEventListener('finished', handleFinished);
      if (drinkTimerRef.current) clearTimeout(drinkTimerRef.current);
    };
  }, [actions, mixer, reducedMotion, triggerDrinkCoffee, isZoomedRef, isPausedRef]);

  const handlePointerDown = useCallback(
    (event) => {
      if (isZoomedRef.current || reducedMotion) return;
      let curr = event.object;
      while (curr) {
        if (curr.name === 'Hero_Mug' || curr.name === 'Coffee_Liquid') {
          event.stopPropagation();
          triggerDrinkCoffee();
          return;
        }
        curr = curr.parent;
      }
    },
    [isZoomedRef, reducedMotion, triggerDrinkCoffee]
  );

  useFrame((state, delta) => {
    if (isPausedRef.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // 1. Transisi halus nyala/mati lampu meja (~0.35s)
    const targetLamp = isDark ? 1 : 0;
    const step = dt / 0.35;
    if (lampFactorRef.current < targetLamp) {
      lampFactorRef.current = Math.min(targetLamp, lampFactorRef.current + step);
    } else if (lampFactorRef.current > targetLamp) {
      lampFactorRef.current = Math.max(targetLamp, lampFactorRef.current - step);
    }
    const lf = lampFactorRef.current;

    if (sceneMeta.bulbMat) {
      sceneMeta.bulbMat.emissive.set('#FFDCA2');
      sceneMeta.bulbMat.emissiveIntensity = lf * 1.65;
      sceneMeta.bulbMat.color.set(lf > 0.05 ? '#FFF3D6' : '#E2E8F0');
    }
    if (sceneMeta.innerShadeMat) {
      sceneMeta.innerShadeMat.emissive.set('#FFDCA2');
      sceneMeta.innerShadeMat.emissiveIntensity = lf * 0.24;
    }

    const lampVisible = lf > 0.005;
    if (coneMeshRef.current) {
      coneMeshRef.current.visible = lampVisible;
      coneMaterial.uniforms.uOpacity.value = lf * 0.12;
    }
    if (poolMeshRef.current && poolMatRef.current) {
      poolMeshRef.current.visible = lampVisible;
      poolMatRef.current.opacity = lf * 0.19;
    }

    // 2. Throttle update CanvasTexture (~10 fps idle) & jeda saat aktif scroll cepat
    const isScrolling = performance.now() - (lastScrollTimeRef?.current || 0) < 160;
    if (!overrideTexture && !reducedMotion && !isScrolling && screenCtx) {
      screenAccumRef.current += dt;
      if (screenAccumRef.current >= 0.1) {
        screenAccumRef.current = 0;
        drawLaptopDashboard(screenCtx, t, isDark, headerGlow);
        screenTexture.needsUpdate = true;
      }
    }

    // 3. Pita uap kopi tipis
    if (!reducedMotion && sceneMeta.coffeeMesh) {
      sceneMeta.coffeeMesh.getWorldPosition(coffeeWorldVec.current);
      const base = coffeeWorldVec.current;
      steamRefs.current.forEach((mesh, idx) => {
        if (!mesh) return;
        const cfg = STEAM_OFFSETS[idx];
        const cycle = (t * 0.34 + cfg.phase) % 1;
        mesh.position.set(
          base.x + cfg.x + Math.sin(t * 1.5 + cfg.phase) * 0.012,
          base.y + 0.03 + cycle * 0.17,
          base.z + cfg.z
        );
        mesh.scale.set(cfg.scale * (0.7 + cycle * 0.55), cfg.scale * (0.85 + cycle * 0.35), 1);
        if (mesh.material) {
          mesh.material.opacity = Math.sin(cycle * Math.PI) * (isDark ? 0.22 : 0.26);
        }
      });
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={scene} onClick={handlePointerDown} />

      <mesh
        ref={coneMeshRef}
        position={sceneMeta.coneMidpoint}
        quaternion={sceneMeta.coneQuat}
        material={coneMaterial}
        visible={false}
        renderOrder={2}
      >
        <coneGeometry args={[0.25, sceneMeta.lampLength, 24, 1, true]} />
      </mesh>

      <mesh
        ref={poolMeshRef}
        position={[
          sceneMeta.lampTarget.x,
          sceneMeta.lampTarget.y + 0.002,
          sceneMeta.lampTarget.z,
        ]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={1}
      >
        <circleGeometry args={[0.33, 28]} />
        <meshBasicMaterial
          ref={poolMatRef}
          map={poolTexture}
          transparent
          opacity={0}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {!reducedMotion &&
        STEAM_OFFSETS.map((cfg, idx) => (
          <mesh
            key={cfg.phase}
            ref={(el) => {
              steamRefs.current[idx] = el;
            }}
            rotation={[0, -0.3 + idx * 0.3, 0]}
          >
            <planeGeometry args={[0.022, 0.095]} />
            <meshBasicMaterial
              color={isDark ? '#E2E8F0' : '#94A3B8'}
              transparent
              opacity={0.2}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[5.2, 4.2]} />
        <shadowMaterial
          transparent
          opacity={isDark ? 0.42 : 0.16}
          color={isDark ? '#020617' : '#142B4A'}
        />
      </mesh>
    </group>
  );
}

useGLTF.preload(DESK_MODEL_PATH);
