import { Html, Line } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Zone } from '../../services/types'

/** Geographic window shown on the plane (covers every area in the console). */
const LAT0 = 22.485
const LAT1 = 22.635
const LNG0 = 88.335
const LNG1 = 88.49
const SIZE = 9

/** Latitude/longitude to scene coordinates (north is -z, east is +x). */
export function project(lat: number, lng: number): [number, number] {
  return [((lng - LNG0) / (LNG1 - LNG0) - 0.5) * SIZE, -((lat - LAT0) / (LAT1 - LAT0) - 0.5) * SIZE]
}

// A rough, purely decorative line for the Hooghly river on the western edge.
const RIVER: [number, number][] = [[22.634, 88.352], [22.6, 88.343], [22.575, 88.337], [22.545, 88.338], [22.515, 88.336], [22.487, 88.342]]

interface Palette {
  ground: string
  grid: string
  gridMajor: string
  dot: string
  dotHover: string
  active: string
  river: string
}
const DARK: Palette = { ground: '#14161b', grid: '#262b30', gridMajor: '#3b4249', dot: '#38bdf8', dotHover: '#7dd3fc', active: '#d1f031', river: '#22d3ee' }
const LIGHT: Palette = { ground: '#e7eadf', grid: '#cfd4c2', gridMajor: '#b2b8a3', dot: '#0284c7', dotHover: '#0ea5e9', active: '#6f8a00', river: '#0891b2' }

function Pin({ zone, selected, hovered, pal, reduce, onSelect, onHover }: { zone: Zone; selected: boolean; hovered: boolean; pal: Palette; reduce: boolean; onSelect: (id: string) => void; onHover: (id: string | null) => void }) {
  const [x, z] = project(zone.lat, zone.lng)
  const group = useRef<THREE.Group>(null)
  const pillar = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const target = selected ? 1.9 : hovered ? 1.25 : 0.85

  useFrame((state, dt) => {
    const g = group.current
    const p = pillar.current
    if (!g || !p) return
    const h = reduce ? target : THREE.MathUtils.damp(p.scale.y, target, 7, dt)
    p.scale.y = h
    p.position.y = h / 2
    g.userData.h = h
    const head = g.getObjectByName('head')
    if (head) head.position.y = h + 0.12
    const r = ring.current
    if (r) {
      const t = reduce ? 0.5 : (state.clock.elapsedTime * 0.9) % 1
      const s = selected ? 0.6 + t * 1.6 : 0.6
      r.scale.set(s, s, s)
      ;(r.material as THREE.MeshBasicMaterial).opacity = selected ? 0.55 * (1 - t) : 0
    }
  })

  const color = selected ? pal.active : hovered ? pal.dotHover : pal.dot
  return (
    <group
      ref={group}
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(zone.id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        onHover(zone.id)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        onHover(null)
        document.body.style.cursor = ''
      }}
    >
      {/* generous invisible hit area so a fingertip can select a point */}
      <mesh position={[0, 0.8, 0]} visible={false}>
        <cylinderGeometry args={[0.55, 0.55, 1.8, 12]} />
        <meshBasicMaterial />
      </mesh>
      <mesh ref={pillar} position={[0, 0.425, 0]} scale={[1, 0.85, 1]}>
        <cylinderGeometry args={[0.09, 0.09, 1, 18]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={selected ? 0.9 : 0.35} metalness={0.2} roughness={0.35} />
      </mesh>
      <mesh name="head" position={[0, 1, 0]}>
        <sphereGeometry args={[selected ? 0.26 : 0.19, 24, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={selected ? 1.1 : 0.5} roughness={0.25} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.3, 0.38, 48]} />
        <meshBasicMaterial color={pal.active} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
        <circleGeometry args={[selected ? 0.34 : 0.24, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.25} depthWrite={false} />
      </mesh>
      {(selected || hovered) && (
        <Html position={[0, (selected ? 1.9 : 1.25) + 0.7, 0]} center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase border backdrop-blur ${selected ? 'bg-[#d1f031] text-[#1b2100] border-transparent shadow-[0_0_22px_rgba(209,240,49,0.55)]' : 'bg-black/70 text-white border-white/20'}`}>{zone.name}</div>
        </Html>
      )}
    </group>
  )
}

/** Keeps the whole map in view: on tall (portrait) boxes the camera moves back. */
function CameraRig() {
  const { camera, size } = useThree()
  useEffect(() => {
    const f = Math.max(1, 1.2 / (size.width / Math.max(1, size.height)))
    camera.position.set(0, 9.4 * f, 11.6 * f)
    camera.lookAt(0, 0.4, 0.2)
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height])
  return null
}

function World({ zones, selectedId, onSelect, dark, reduce }: { zones: Zone[]; selectedId: string; onSelect: (id: string) => void; dark: boolean; reduce: boolean }) {
  const pal = dark ? DARK : LIGHT
  const [hover, setHover] = useState<string | null>(null)
  const tilt = useRef<THREE.Group>(null)
  const river = useMemo(() => RIVER.map(([la, ln]) => { const [x, z] = project(la, ln); return new THREE.Vector3(x, 0.04, z) }), [])

  // The whole map leans gently toward the pointer.
  useFrame((state, dt) => {
    const g = tilt.current
    if (!g || reduce) return
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, state.pointer.x * 0.35, 3, dt)
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -state.pointer.y * 0.1, 3, dt)
  })
  useEffect(() => () => void (document.body.style.cursor = ''), [])

  return (
    <>
      <ambientLight intensity={dark ? 0.75 : 1} />
      <directionalLight position={[5, 9, 4]} intensity={dark ? 1.2 : 1.5} />
      <pointLight position={[-6, 4, -3]} intensity={dark ? 0.8 : 0.4} color="#38bdf8" />
      <group ref={tilt}>
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]}>
          <planeGeometry args={[SIZE + 1.6, SIZE + 1.6]} />
          <meshStandardMaterial color={pal.ground} roughness={1} />
        </mesh>
        <gridHelper args={[SIZE + 1.6, 22, pal.gridMajor, pal.grid]} position={[0, 0.005, 0]} />
        <Line points={river} color={pal.river} lineWidth={5} transparent opacity={0.4} />
        {zones.map((z) => (
          <Pin key={z.id} zone={z} selected={z.id === selectedId} hovered={hover === z.id} pal={pal} reduce={reduce} onSelect={onSelect} onHover={setHover} />
        ))}
      </group>
    </>
  )
}

export default function Kolkata3DScene({ zones, selectedId, onSelect, dark, reduce, active }: { zones: Zone[]; selectedId: string; onSelect: (id: string) => void; dark: boolean; reduce: boolean; active: boolean }) {
  return (
    <Canvas
      camera={{ position: [0, 9.4, 11.6], fov: 38 }}
      dpr={[1, 1.75]}
      frameloop={active ? 'always' : 'never'}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      // Vertical swipes must keep scrolling the page; taps still select a point.
      style={{ touchAction: 'pan-y' }}
      onCreated={({ camera }) => camera.lookAt(0, 0.4, 0.2)}
    >
      <CameraRig />
      <World zones={zones} selectedId={selectedId} onSelect={onSelect} dark={dark} reduce={reduce} />
    </Canvas>
  )
}
