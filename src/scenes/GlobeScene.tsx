import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Line, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { LAND_DOTS } from '../data/landDots'
import { RANKS, rankIndex } from '../data/ranks'
import { VENUES } from '../data/venues'
import type { Venue } from '../types'

const GLOBE_RADIUS = 1.48
const DOT_RADIUS = 1.492
const PIN_BASE_RADIUS = 1.5
const PIN_TIP_RADIUS = 1.76

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180
  const theta = ((lon + 180) * Math.PI) / 180
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  )
}

function pinColor(venue: Venue, playerTier: number): string {
  const unlocked = rankIndex(venue.requiredRank) <= playerTier - 1
  return unlocked ? RANKS[venue.requiredRank].color : '#5a7489'
}

function GlobeCore({ selectedVenueId, onSelect, playerTier }: { selectedVenueId: string; onSelect: (id: string) => void; playerTier: number }) {
  const dotPositions = useMemo(() => {
    const arr = new Float32Array(LAND_DOTS.length * 3)
    LAND_DOTS.forEach(([lat, lon], i) => {
      const p = latLonToVec3(lat, lon, DOT_RADIUS)
      arr[i * 3] = p.x
      arr[i * 3 + 1] = p.y
      arr[i * 3 + 2] = p.z
    })
    return arr
  }, [])

  const gridLines = useMemo(() => {
    const lines: [number, number, number][][] = []
    for (const lat of [-60, -30, 0, 30, 60]) {
      const ring: [number, number, number][] = []
      for (let i = 0; i <= 96; i += 1) {
        const lon = -180 + (i / 96) * 360
        const p = latLonToVec3(lat, lon, GLOBE_RADIUS + 0.006)
        ring.push([p.x, p.y, p.z])
      }
      lines.push(ring)
    }
    for (const lon of [-120, -60, 0, 60, 120]) {
      const ring: [number, number, number][] = []
      for (let i = 0; i <= 64; i += 1) {
        const lat = -90 + (i / 64) * 180
        const p = latLonToVec3(lat, lon, GLOBE_RADIUS + 0.006)
        ring.push([p.x, p.y, p.z])
      }
      lines.push(ring)
    }
    return lines
  }, [])

  return (
    <group>
      <hemisphereLight args={['#c9e4f5', '#0a1620', 1.15]} />
      <directionalLight position={[4, 3, 5]} intensity={2.3} color="#ffe5c2" />
      <directionalLight position={[-4, -1.5, -5]} intensity={1.05} color="#5b9bcf" />

      {/* Ocean */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 64, 48]} />
        <meshStandardMaterial color="#0e2d43" roughness={0.56} metalness={0.22} />
      </mesh>

      {/* Atmosphere rim */}
      <mesh scale={1.055}>
        <sphereGeometry args={[GLOBE_RADIUS, 48, 32]} />
        <meshBasicMaterial color="#4b93c0" transparent opacity={0.085} side={THREE.BackSide} depthWrite={false} />
      </mesh>

      {/* Latitude / longitude grid */}
      {gridLines.map((points, i) => (
        <Line key={i} points={points} color="#7ab3d0" lineWidth={0.7} transparent opacity={i === 2 ? 0.2 : 0.1} />
      ))}

      {/* Land dot matrix */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dotPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#ede4d3"
          size={0.023}
          sizeAttenuation
          transparent
          opacity={0.95}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {VENUES.map((venue) => (
        <VenuePin
          key={venue.id}
          venue={venue}
          selected={venue.id === selectedVenueId}
          color={pinColor(venue, playerTier)}
          onSelect={onSelect}
        />
      ))}
    </group>
  )
}

function VenuePin({
  venue,
  selected,
  color,
  onSelect,
}: {
  venue: Venue
  selected: boolean
  color: string
  onSelect: (id: string) => void
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const tipRef = useRef<THREE.Mesh>(null)
  const geom = useMemo(() => {
    const dir = latLonToVec3(venue.lat, venue.lon, 1).normalize()
    const base = dir.clone().multiplyScalar(PIN_BASE_RADIUS)
    const tip = dir.clone().multiplyScalar(PIN_TIP_RADIUS)
    const mid = dir.clone().multiplyScalar((PIN_BASE_RADIUS + PIN_TIP_RADIUS) / 2)
    const stemQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    const ringQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)
    return { dir, base, tip, mid, stemQuat, ringQuat }
  }, [venue.lat, venue.lon])

  useFrame((state) => {
    if (ringRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.6) * 0.14
      ringRef.current.scale.setScalar(pulse)
      const mat = ringRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = selected ? 0.72 + Math.sin(state.clock.elapsedTime * 2.6) * 0.16 : 0
    }
    if (tipRef.current) {
      const target = selected ? 1.25 : 1
      tipRef.current.scale.lerp(new THREE.Vector3(target, target, target), 0.16)
    }
  })

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') document.body.style.cursor = ''
    }
  }, [])

  const hoverIn = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    document.body.style.cursor = 'pointer'
  }
  const hoverOut = () => {
    document.body.style.cursor = ''
  }
  const click = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    document.body.style.cursor = ''
    onSelect(venue.id)
  }

  return (
    <group>
      <mesh position={geom.base}>
        <sphereGeometry args={[0.026, 10, 8]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={geom.mid} quaternion={geom.stemQuat}>
        <cylinderGeometry args={[0.006, 0.006, PIN_TIP_RADIUS - PIN_BASE_RADIUS, 6]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} toneMapped={false} />
      </mesh>
      <mesh ref={tipRef} position={geom.tip} onClick={click} onPointerOver={hoverIn} onPointerOut={hoverOut}>
        <sphereGeometry args={[0.044, 14, 10]} />
        <meshBasicMaterial color={selected ? '#fff7e8' : color} toneMapped={false} />
      </mesh>
      {selected && (
        <mesh ref={ringRef} position={geom.base} quaternion={geom.ringQuat}>
          <ringGeometry args={[0.075, 0.088, 32]} />
          <meshBasicMaterial color="#fff7e8" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {/* Larger invisible hit target so pins are easy to tap on touch screens. */}
      <mesh position={geom.tip} onClick={click} onPointerOver={hoverIn} onPointerOut={hoverOut}>
        <sphereGeometry args={[0.16, 8, 6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

function GlobeCamera({
  selectedVenue,
  controlsRef,
  flyingRef,
}: {
  selectedVenue: Venue
  controlsRef: MutableRefObject<OrbitControlsImpl | null>
  flyingRef: MutableRefObject<boolean>
}) {
  const { camera } = useThree()
  const goal = useMemo(() => new THREE.Vector3(0, 0.4, 4.55), [])

  useEffect(() => {
    const dir = latLonToVec3(selectedVenue.lat, selectedVenue.lon, 1).normalize()
    goal.copy(dir).multiplyScalar(4.55)
    // Keep the view just above the horizon for very high-latitude venues.
    if (goal.y < -1.25) goal.y = -1.25
    flyingRef.current = true
  }, [selectedVenue.id, selectedVenue.lat, selectedVenue.lon, goal, flyingRef])

  useFrame((_, delta) => {
    if (!flyingRef.current) return
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 4.6)
    camera.position.lerp(goal, k)
    if (camera.position.distanceTo(goal) < 0.015) flyingRef.current = false
    controlsRef.current?.update()
  })
  return null
}

function GlobeRig({
  selectedVenue,
  onSelect,
  playerTier,
}: {
  selectedVenue: Venue
  onSelect: (id: string) => void
  playerTier: number
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const flyingRef = useRef(true)
  const { camera } = useThree()

  useEffect(() => {
    // Start with the selected pin facing the viewer.
    const dir = latLonToVec3(selectedVenue.lat, selectedVenue.lon, 1).normalize().multiplyScalar(4.55)
    if (dir.y < -1.25) dir.y = -1.25
    camera.position.copy(dir)
    controlsRef.current?.update()
    // Only on first mount; later changes use the smooth fly-to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <GlobeCore selectedVenueId={selectedVenue.id} onSelect={onSelect} playerTier={playerTier} />
      <GlobeCamera selectedVenue={selectedVenue} controlsRef={controlsRef} flyingRef={flyingRef} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.62}
        zoomSpeed={0.6}
        minDistance={2.7}
        maxDistance={6.4}
        minPolarAngle={0.28}
        maxPolarAngle={2.15}
        target={[0, 0, 0]}
        onStart={() => {
          flyingRef.current = false
        }}
      />
    </>
  )
}

export function GlobeScene({
  selectedVenue,
  onSelect,
  playerTier,
}: {
  selectedVenue: Venue
  onSelect: (id: string) => void
  playerTier: number
}) {
  return (
    <Canvas
      dpr={[1, 1.7]}
      camera={{ fov: 36, near: 0.1, far: 40, position: [0.8, 0.5, 4.55] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      aria-label="Interactive globe of World Tour meet locations"
    >
      <GlobeRig selectedVenue={selectedVenue} onSelect={onSelect} playerTier={playerTier} />
    </Canvas>
  )
}
