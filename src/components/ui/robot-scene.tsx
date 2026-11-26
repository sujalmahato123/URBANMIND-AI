"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { CHAT_OPEN_EVENT, robotBus } from "../../lib/robotBus";

class HeartCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(t: number, optionalTarget = new THREE.Vector3()) {
    t = t * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return optionalTarget.set(x * 0.002, (y + 6) * 0.002, 0);
  }
}

const sharedHeartCurve = new HeartCurve();

function GlassCapsule({ color, power, intensity }: { color: string; power: number; intensity: number }) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ color: { value: new THREE.Color("#ffffff") }, power: { value: 2.5 }, intensity: { value: 0.6 } }), []);

  useFrame(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.color.value.set(color);
      materialRef.current.uniforms.power.value = power;
      materialRef.current.uniforms.intensity.value = intensity;
    }
  });

  return (
    <mesh>
      <sphereGeometry args={[0.3, 64, 64, 0, Math.PI * 2, 0, Math.PI]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPosition = -mvPosition.xyz;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * mvPosition;
          }
        `}
        fragmentShader={`
          uniform vec3 color;
          uniform float power;
          uniform float intensity;
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          void main() {
            vec3 normal = normalize(vNormal);
            vec3 viewDir = normalize(vViewPosition);
            float fresnel = 1.0 - max(dot(viewDir, normal), 0.0);
            fresnel = pow(fresnel, power);
            gl_FragColor = vec4(color, fresnel * intensity);
          }
        `}
        transparent={true}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

const earBaseMat = new THREE.MeshStandardMaterial({ color: "#f0f0f0", roughness: 0.5 });
const earRingMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.3 });
const earCenterMat = new THREE.MeshStandardMaterial({ color: "#cccccc", roughness: 0.8 });
const antennaBaseMat = new THREE.MeshStandardMaterial({ color: "#999999", roughness: 0.4, metalness: 0.5 });
const antennaStickMat = new THREE.MeshStandardMaterial({ color: "#d0d0d0", roughness: 0.4, metalness: 0.2 });
const antennaTipMat = new THREE.MeshStandardMaterial({ color: "#ff3366", roughness: 0.2, toneMapped: false });

function RobotEar({ position, scale = 1, isLeft = false }: { position: [number, number, number]; scale?: number; isLeft?: boolean }) {
  const dir = isLeft ? -1 : 1;
  return (
    <group position={position} scale={scale}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow material={earBaseMat}>
        <cylinderGeometry args={[0.04, 0.04, 0.025, 32]} />
      </mesh>
      <mesh position={[dir * 0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow material={earRingMat}>
        <torusGeometry args={[0.032, 0.008, 16, 32]} />
      </mesh>
      <mesh position={[dir * 0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow material={earCenterMat}>
        <cylinderGeometry args={[0.03, 0.03, 0.005, 32]} />
      </mesh>
      <group position={[dir * 0.015, 0.035, 0]} rotation={[-0.4, 0, 0]}>
        <mesh position={[0, 0.01, 0]} castShadow receiveShadow material={antennaBaseMat}>
          <cylinderGeometry args={[0.006, 0.008, 0.02, 16]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow material={antennaStickMat}>
          <cylinderGeometry args={[0.003, 0.003, 0.1, 8]} />
        </mesh>
        <mesh position={[0, 0.11, 0]} castShadow receiveShadow material={antennaTipMat}>
          <sphereGeometry args={[0.006, 16, 16]} />
        </mesh>
      </group>
    </group>
  );
}

const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 2), toneMapped: false, transparent: true });
const heartMat = new THREE.MeshBasicMaterial({ color: "#ff3366", toneMapped: false });

function RobotEye({
  position, rotation, scale = 1, blinkDuration = 0.15, blinkCycle = 3.0, isLovedRef,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  blinkDuration?: number;
  blinkCycle?: number;
  isLovedRef: React.MutableRefObject<boolean>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const normalEyesRef = useRef<THREE.Group>(null);
  const heartEyeRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current || !normalEyesRef.current || !heartEyeRef.current) return;
    const isHeart = isLovedRef.current;
    normalEyesRef.current.visible = !isHeart;
    heartEyeRef.current.visible = isHeart;
    const cycle = clock.getElapsedTime() % blinkCycle;
    let targetScaleY = 1;
    if (cycle < blinkDuration && !isHeart) {
      const progress = cycle / blinkDuration;
      targetScaleY = Math.max(0.05, 1.0 - Math.sin(progress * Math.PI));
    }
    groupRef.current.scale.set(scale, scale * targetScaleY, scale);
  });

  const { topPath, bottomPath } = useMemo(() => {
    const w = 0.025, h = 0.035, r = 0.02, g = 0.005;
    const v = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const build = (s: 1 | -1) => {
      const p = new THREE.CurvePath<THREE.Vector3>();
      p.add(new THREE.LineCurve3(v(-w, s * g), v(-w, s * (h - r))));
      p.add(new THREE.QuadraticBezierCurve3(v(-w, s * (h - r)), v(-w, s * h), v(-w + r, s * h)));
      p.add(new THREE.LineCurve3(v(-w + r, s * h), v(w - r, s * h)));
      p.add(new THREE.QuadraticBezierCurve3(v(w - r, s * h), v(w, s * h), v(w, s * (h - r))));
      p.add(new THREE.LineCurve3(v(w, s * (h - r)), v(w, s * g)));
      return p;
    };
    return { topPath: build(1), bottomPath: build(-1) };
  }, []);

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      <mesh ref={heartEyeRef} visible={false} material={heartMat}>
        <tubeGeometry args={[sharedHeartCurve, 64, 0.0035, 8, true]} />
      </mesh>
      <group ref={normalEyesRef}>
        <mesh material={eyeMat}>
          <tubeGeometry args={[topPath, 20, 0.0035, 8, false]} />
        </mesh>
        <mesh material={eyeMat}>
          <tubeGeometry args={[bottomPath, 20, 0.0035, 8, false]} />
        </mesh>
      </group>
    </group>
  );
}

function generatePbrTexturesAsync(): Promise<{ colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }> {
  return new Promise((resolve) => {
    setTimeout(() => {
      const size = 512;
      const canvasC = document.createElement("canvas");
      const canvasB = document.createElement("canvas");
      canvasC.width = canvasB.width = size;
      canvasC.height = canvasB.height = size;
      const ctxC = canvasC.getContext("2d");
      const ctxB = canvasB.getContext("2d");
      if (ctxC && ctxB) {
        ctxC.fillStyle = "#dcdcdc";
        ctxC.fillRect(0, 0, size, size);
        ctxB.fillStyle = "#808080";
        ctxB.fillRect(0, 0, size, size);
        for (let i = 0; i < 10000; i++) {
          const x = Math.random() * size;
          const y = Math.random() * size;
          const r = 0.5 + Math.random() * 1.5;
          const isDark = Math.random() > 0.15;
          ctxC.beginPath();
          ctxC.arc(x, y, r, 0, Math.PI * 2);
          ctxC.fillStyle = isDark ? "#222222" : "#dddddd";
          ctxC.fill();
          ctxB.beginPath();
          ctxB.arc(x, y, r, 0, Math.PI * 2);
          ctxB.fillStyle = isDark ? "#000000" : "#ffffff";
          ctxB.fill();
        }
      }
      const texC = new THREE.CanvasTexture(canvasC);
      const texB = new THREE.CanvasTexture(canvasB);
      texC.wrapS = texB.wrapS = THREE.RepeatWrapping;
      texC.wrapT = texB.wrapT = THREE.RepeatWrapping;
      texC.repeat.set(6, 3);
      texB.repeat.set(6, 3);
      texC.needsUpdate = true;
      texB.needsUpdate = true;
      resolve({ colorMap: texC, bumpMap: texB });
    }, 0);
  });
}

const NECK = { baseR: 0.215, baseH: -0.05, midR: 0.28, midH: 0.02, lipBottomR: 0.295, lipBottomH: 0.045, lipTopR: 0.27, lipTopH: 0.055, innerR: 0.1, innerDropH: 0.0 };
const BODY = { bodyBevelR: 0.235, bodyBevelY: 0.34, bodyBevelT: 0.025 };

function RobotPrototype({ color, pantallaColor, pantallaBrillo, blinkCycle, metalness, onActivate }: { color: string; pantallaColor: string; pantallaBrillo: number; blinkCycle: number; metalness: number; onActivate?: () => void }) {
  const isLovedRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const [textures, setTextures] = useState<{ colorMap: THREE.CanvasTexture | null; bumpMap: THREE.CanvasTexture | null }>({ colorMap: null, bumpMap: null });

  const design = { pantallaGrosor: 3.8, separacionOjos: 0.07, tamañoOrejas: 1.3, escalaOjos: 1.1, parpadeoDuracion: 0.45, alturaCabeza: 0.6 };
  const config = { moveSpeed: 0.35, bodyRotSpeed: 10.0, headRotSpeed: 20.0, bodyTiltX: 0.0, bodyTiltY: 0.95, headLookX: 0.3, headLookY: 1.8 };

  useFrame((state, delta) => {
    if (!bodyRef.current || !headRef.current) return;
    const dt = Math.min(delta, 0.1);
    const lerp = THREE.MathUtils.lerp;
    const clamp = THREE.MathUtils.clamp;
    const dock = robotBus.progress; // 0 hero ... 1 docked
    const focus = dock < 0.4 ? robotBus.focus : null;
    const canRoam = window.innerWidth >= 768 && !window.matchMedia("(pointer: coarse)").matches;
    const maxMoveX = canRoam ? state.viewport.width / 3.5 : 0;
    let tx = clamp(state.pointer.x, -1, 1);
    let ty = clamp(state.pointer.y, -1, 1);
    if (focus) {
      // Walk to the module button the visitor is pointing at, face forward and look down at it.
      const parentScale = bodyRef.current.parent?.scale.x || 1;
      const targetX = (focus.x * state.viewport.width * 0.38) / parentScale;
      bodyRef.current.position.x = lerp(bodyRef.current.position.x, targetX, 3.2 * dt);
      const lean = clamp((targetX - bodyRef.current.position.x) * 1.2, -0.6, 0.6);
      tx = lean * 0.4;
      ty = -0.95;
    } else {
      // Follow the cursor sideways in the hero; stay put once docked.
      bodyRef.current.position.x = lerp(bodyRef.current.position.x, tx * maxMoveX * clamp(1 - dock * 3, 0, 1), (dock > 0.02 ? 4 : config.moveSpeed) * dt);
    }
    const relativeX = focus ? tx : tx - bodyRef.current.position.x / 2.5;
    bodyRef.current.rotation.y = lerp(bodyRef.current.rotation.y, -relativeX * config.bodyTiltY, config.bodyRotSpeed * dt);
    bodyRef.current.rotation.x = lerp(bodyRef.current.rotation.x, relativeX * relativeX * config.bodyTiltX - ty * 0.25, config.bodyRotSpeed * dt);
    bodyRef.current.rotation.z = lerp(bodyRef.current.rotation.z, -relativeX * 0.15, config.bodyRotSpeed * dt);
    headRef.current.rotation.y = lerp(headRef.current.rotation.y, relativeX * config.headLookY, config.headRotSpeed * dt);
    headRef.current.rotation.x = lerp(headRef.current.rotation.x, -ty * config.headLookX, config.headRotSpeed * dt);
  });

  useEffect(() => {
    let mounted = true;
    let generated: { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
    generatePbrTexturesAsync().then((res) => {
      if (mounted) {
        generated = res;
        setTextures(res);
      } else {
        res.colorMap.dispose();
        res.bumpMap.dispose();
      }
    });
    return () => {
      mounted = false;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (generated) {
        generated.colorMap.dispose();
        generated.bumpMap.dispose();
      }
    };
  }, []);

  const handlePointerDown = (e: import("@react-three/fiber").ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onActivate?.();
    isLovedRef.current = true;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      isLovedRef.current = false;
    }, 2000);
  };

  const neckProfile = useMemo(() => {
    const n = NECK;
    return [
      new THREE.Vector2(n.innerR, n.baseH),
      new THREE.Vector2(n.baseR, n.baseH),
      new THREE.Vector2(n.midR, n.midH),
      new THREE.Vector2(n.lipBottomR, n.lipBottomH),
      new THREE.Vector2(n.lipTopR, n.lipTopH),
      new THREE.Vector2(n.innerR, n.lipTopH),
      new THREE.Vector2(n.innerR, n.lipTopH - n.innerDropH),
    ];
  }, []);

  const headMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#111111", roughness: 1.0, metalness: 0.0 }), []);

  if (!textures.colorMap) return null;

  const chassis = (
    <meshStandardMaterial color={color} map={textures.colorMap || undefined} bumpMap={textures.bumpMap || undefined} bumpScale={0.005} roughness={1.0} metalness={metalness} envMapIntensity={0.0} />
  );

  return (
    <group
      ref={bodyRef}
      position={[0, -0.3, 0]}
      onPointerDown={handlePointerDown}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "auto")}
    >
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[0.43, 64, 64, 0, Math.PI * 2, Math.PI * 0.15, Math.PI * 0.85]} />
        {chassis}
      </mesh>
      <mesh position={[0, BODY.bodyBevelY, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[BODY.bodyBevelR, BODY.bodyBevelT, 32, 64]} />
        {chassis}
      </mesh>
      <mesh position={[0, 0.38, 0]} receiveShadow castShadow>
        <latheGeometry args={[neckProfile, 64]} />
        {chassis}
      </mesh>
      <group ref={headRef} position={[0, design.alturaCabeza, 0]}>
        <mesh material={headMat} castShadow receiveShadow>
          <sphereGeometry args={[0.28, 64, 64, 0, Math.PI * 2, 0, Math.PI]} />
        </mesh>
        <GlassCapsule color={pantallaColor} power={design.pantallaGrosor} intensity={pantallaBrillo} />
        <group position={[0, -0.02, 0.29]}>
          <RobotEye position={[-design.separacionOjos, 0, 0]} rotation={[0, -0.2, 0]} scale={design.escalaOjos} blinkDuration={design.parpadeoDuracion} blinkCycle={blinkCycle} isLovedRef={isLovedRef} />
          <RobotEye position={[design.separacionOjos, 0, 0]} rotation={[0, 0.2, 0]} scale={design.escalaOjos} blinkDuration={design.parpadeoDuracion} blinkCycle={blinkCycle} isLovedRef={isLovedRef} />
        </group>
        <RobotEar position={[-0.29, 0, 0]} isLeft scale={design.tamañoOrejas} />
        <RobotEar position={[0.29, 0, 0]} scale={design.tamañoOrejas} />
      </group>
    </group>
  );
}


/** Keeps the robot proportioned to the canvas. */
function HeroGroup({ children }: { children: React.ReactNode }) {
  const { viewport } = useThree();
  const s = Math.min(1.1, viewport.width / 3.5) * 1.8;
  // On tall, narrow stages (phones) lift the robot above the stacked buttons.
  const lift = viewport.width < viewport.height ? 0.55 : 0;
  return <group scale={s} position={[0, lift, 0]}>{children}</group>;
}

/** One 3D robot for the whole page: it is laid over the hero section, then glides to the corner. */
export default function RobotScene({ active, onActivate }: { active: boolean; onActivate: () => void }) {
  const dark = robotBus.dark;
  return (
    <Canvas shadows camera={{ position: [0, 0.2, 6], fov: 40 }} dpr={[1, 1.75]} frameloop={active ? "always" : "never"} eventSource={document.body} eventPrefix="client" resize={{ offsetSize: true, scroll: false, debounce: { scroll: 0, resize: 50 } }} aria-hidden="true" style={{ pointerEvents: "none" }}>
      <ambientLight intensity={dark ? 1.0 : 0.8} color="#ffffff" />
      <Environment preset="studio" blur={0.5} />
      <HeroGroup>
        <ContactShadows position={[0, -0.79, 0]} opacity={dark ? 0.9 : 0.5} scale={15} resolution={1024} blur={1.7} far={2.5} color="#000000" />
        <RobotPrototype color="#c4c4c4" pantallaColor="#00ffc6" pantallaBrillo={1.2} blinkCycle={3} metalness={0} onActivate={onActivate} />
      </HeroGroup>
    </Canvas>
  );
}

export { CHAT_OPEN_EVENT };
