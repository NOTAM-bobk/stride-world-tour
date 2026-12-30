import { useEffect, useMemo } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import type { EventInfo, Venue } from '../types'
import { TRACK_OVAL, XC_OVAL, sampleOval } from '../simulation/trackPath'
import { Crowd, CROWD_LAYOUT } from './Crowd'
import {
  createBoardTexture,
  createCheckerTexture,
  createFinishBannerTexture,
  createGlowTexture,
  createMedallionTexture,
} from './canvasTextures'

interface EnvironmentProps {
  event: EventInfo
  venue: Venue
  cheerRef: MutableRefObject<number>
  reducedMotion: boolean
}

function hash(a: number, b = 0): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function makeOvalGeometry(radius: number, halfStraight: number): THREE.ShapeGeometry {
  const shape = new THREE.Shape()
  shape.absarc(halfStraight, 0, radius, -Math.PI / 2, Math.PI / 2, false)
  shape.lineTo(-halfStraight, radius)
  shape.absarc(-halfStraight, 0, radius, Math.PI / 2, (Math.PI * 3) / 2, false)
  shape.lineTo(halfStraight, -radius)
  return new THREE.ShapeGeometry(shape, 56)
}

function laneLinePoints(radiusOffset: number): [number, number, number][] {
  const points: [number, number, number][] = []
  const steps = 160
  for (let i = 0; i < steps; i += 1) {
    const p = sampleOval(i / steps, radiusOffset, TRACK_OVAL)
    points.push([p.x, 0.075, p.z])
  }
  return points
}

function NightStars({ count = 110 }: { count?: number }) {
  const positions = useMemo(() => {
    const arr: number[] = []
    for (let i = 0; i < count; i += 1) {
      const theta = hash(i + 1, 2.5) * Math.PI * 2
      const y = 0.12 + hash(i + 5, 7.3) * 0.82
      const r = Math.sqrt(Math.max(0.01, 1 - y * y))
      const dist = 175
      arr.push(Math.cos(theta) * r * dist, y * dist, Math.sin(theta) * r * dist)
    }
    return new Float32Array(arr)
  }, [count])
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={1.15} sizeAttenuation color="#d8e8f2" transparent opacity={0.55} fog={false} depthWrite={false} />
    </points>
  )
}

function Floodlights({ glowMap }: { glowMap: THREE.Texture }) {
  const towers: [number, number][] = [
    [-58, 63],
    [58, 63],
    [-58, -63],
    [58, -63],
  ]
  const lamps = [-3.7, -2.2, -0.75, 0.7, 2.15, 3.6]
  return (
    <group>
      {towers.map(([x, z], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 12.2, 0]}>
            <cylinderGeometry args={[0.22, 0.34, 24.4, 6]} />
            <meshLambertMaterial color="#1a2f42" />
          </mesh>
          <mesh position={[0, 24.2, 0]}>
            <boxGeometry args={[10.4, 0.45, 0.55]} />
            <meshLambertMaterial color="#20384e" />
          </mesh>
          {lamps.map((lx) => (
            <mesh key={lx} position={[lx, 23.1, 0]}>
              <boxGeometry args={[1.15, 1.55, 0.38]} />
              <meshBasicMaterial color="#fff4dc" toneMapped={false} />
            </mesh>
          ))}
          <sprite position={[0, 23.3, 0]} scale={[10.5, 8.5, 1]}>
            <spriteMaterial
              map={glowMap}
              transparent
              opacity={0.45}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </group>
      ))}
    </group>
  )
}

function FinishGantry({
  finishMap,
  accent,
  ovalRadius,
  halfStraight,
}: {
  finishMap: THREE.Texture
  accent: string
  ovalRadius: number
  halfStraight: number
}) {
  const postOffset = ovalRadius + 5.4
  return (
    <group position={[-halfStraight - 0.15, 0, ovalRadius]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * postOffset]}>
          <mesh position={[0, 4.3, 0]}>
            <boxGeometry args={[0.34, 8.6, 0.34]} />
            <meshStandardMaterial color="#0a1724" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <boxGeometry args={[0.42, 1.4, 0.42]} />
            <meshStandardMaterial color={accent} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 7.05, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[11.4, 3.12]} />
        <meshBasicMaterial map={finishMap} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}

function StadiumStands({ accent, lowDensity }: { accent: string; lowDensity: boolean }) {
  const rows = lowDensity ? CROWD_LAYOUT.rowsLow : CROWD_LAYOUT.rowsHigh
  const halfW = CROWD_LAYOUT.rowHalfWidth
  const backZ = CROWD_LAYOUT.firstRowZ + (rows - 1) * CROWD_LAYOUT.rowDepth + 2.5
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          {Array.from({ length: rows }).map((_, row) => {
            const floorY = CROWD_LAYOUT.firstFloorY + row * CROWD_LAYOUT.rowRise
            const z = side * (CROWD_LAYOUT.firstRowZ + row * CROWD_LAYOUT.rowDepth)
            return (
              <group key={row}>
                <mesh position={[0, floorY - 0.36, z]}>
                  <boxGeometry args={[halfW * 2 + 8, 0.72, CROWD_LAYOUT.rowDepth + 0.08]} />
                  <meshLambertMaterial color={row % 2 === 0 ? '#1a3045' : '#15293c'} />
                </mesh>
                {/* Seat back gives each row a clear step even when the crowd is still. */}
                <mesh position={[0, floorY + 0.33, z + side * 0.95]}>
                  <boxGeometry args={[halfW * 2 + 8, 0.66, 0.16]} />
                  <meshLambertMaterial color="#0f2234" />
                </mesh>
              </group>
            )
          })}

          {/* Trackside barrier and advertising boards */}
          <mesh position={[0, 0.42, side * (TRACK_OVAL.radius + 5.8)]}>
            <boxGeometry args={[halfW * 2 + 8, 0.84, 0.24]} />
            <meshStandardMaterial color="#0a1826" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.86, side * (TRACK_OVAL.radius + 5.8)]}>
            <boxGeometry args={[halfW * 2 + 8, 0.08, 0.32]} />
            <meshBasicMaterial color={accent} />
          </mesh>

          {/* Back wall and roof canopy */}
          <mesh position={[0, 5.4, side * backZ]}>
            <boxGeometry args={[halfW * 2 + 10, 10.8, 0.45]} />
            <meshLambertMaterial color="#0d1e2e" />
          </mesh>
          <mesh position={[0, 11.9, side * (backZ - 1.2)]}>
            <boxGeometry args={[halfW * 2 + 13, 0.36, 15]} />
            <meshLambertMaterial color="#091724" />
          </mesh>
          <mesh position={[0, 11.62, side * (CROWD_LAYOUT.firstRowZ - 1.1)]}>
            <boxGeometry args={[halfW * 2 + 13, 0.42, 0.24]} />
            <meshBasicMaterial color={accent} />
          </mesh>
          {[-halfW - 3, -halfW / 2, 0, halfW / 2, halfW + 3].map((px) => (
            <mesh key={px} position={[px, 5.85, side * (backZ + 0.7)]}>
              <boxGeometry args={[0.55, 11.7, 0.55]} />
              <meshLambertMaterial color="#14283b" />
            </mesh>
          ))}
          {[-34, -17, 0, 17, 34].map((lx) => (
            <mesh key={lx} position={[lx, 11.42, side * (CROWD_LAYOUT.firstRowZ + 5.3)]}>
              <boxGeometry args={[8.5, 0.1, 0.55]} />
              <meshBasicMaterial color="#fff1d6" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function TrackStadium({ event, venue, cheerRef, reducedMotion }: EnvironmentProps) {
  const lowDensity = typeof window !== 'undefined' && window.innerWidth < 760
  const S = TRACK_OVAL.straightHalf
  const R = TRACK_OVAL.radius
  const textures = useMemo(() => {
    const boards = [
      createBoardTexture('STRIDE WORLD TOUR', venue.accent),
      createBoardTexture(`${event.shortName.toUpperCase()} · ${venue.city.toUpperCase()}`, '#0b1a28', true),
      createBoardTexture('CHASE THE LINE', venue.accent),
      createBoardTexture('LANE 4 · TRACK & FIELD', '#0b1a28', true),
    ]
    return {
      boards,
      finish: createFinishBannerTexture('STRIDE', `${event.shortName} · ${venue.city}`, venue.accent),
      medallion: createMedallionTexture(),
      checker: createCheckerTexture(),
      glow: createGlowTexture(),
    }
  }, [event.shortName, event.id, venue.accent, venue.city])

  useEffect(() => {
    return () => {
      textures.boards.forEach((tex) => tex.dispose())
      textures.finish.dispose()
      textures.medallion.dispose()
      textures.checker.dispose()
      textures.glow.dispose()
    }
  }, [textures])

  const outerGeo = useMemo(() => makeOvalGeometry(R + 4.45, S), [R, S])
  const innerGeo = useMemo(() => makeOvalGeometry(R - 4.2, S), [R, S])
  const laneLines = useMemo(
    () => [-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9].map((offset) => laneLinePoints(offset)),
    [],
  )

  useEffect(() => {
    return () => {
      outerGeo.dispose()
      innerGeo.dispose()
    }
  }, [outerGeo, innerGeo])

  const boardPositions: [number, number][] = [
    [-33, 1],
    [-11, 1],
    [11, 1],
    [33, 1],
    [-33, -1],
    [-11, -1],
    [11, -1],
    [33, -1],
  ]

  return (
    <group>
      <color attach="background" args={['#06121e']} />
      <fog attach="fog" args={['#081826', 95, 215]} />
      <NightStars />
      <hemisphereLight args={['#b9d8ed', '#192411', 1.35]} />
      <directionalLight position={[36, 48, 28]} intensity={2.15} color="#ffe4c2" />
      <directionalLight position={[-34, 26, -30]} intensity={0.75} color="#77a9d6" />

      {/* Ground and oval */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.06, 0]}>
        <planeGeometry args={[340, 280]} />
        <meshLambertMaterial color="#0c1c2a" />
      </mesh>
      <mesh geometry={outerGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <meshStandardMaterial color="#c55530" roughness={0.94} />
      </mesh>
      <mesh geometry={innerGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <meshStandardMaterial color="#2f8555" roughness={0.96} />
      </mesh>

      {/* Mowing stripes in the infield */}
      {[-22, -11, 0, 11, 22].map((x, i) => (
        <mesh key={x} rotation-x={-Math.PI / 2} position={[x, 0.04, 0]}>
          <planeGeometry args={[5.5, 46]} />
          <meshBasicMaterial color={i % 2 === 0 ? '#358f5e' : '#2f8555'} transparent opacity={0.6} />
        </mesh>
      ))}

      {/* Lane lines */}
      {laneLines.map((points, i) => (
        <Line key={i} points={points} color="#f6efe2" lineWidth={1.15} transparent opacity={0.88} />
      ))}

      {/* Checkered start / finish strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-S, 0.068, R]}>
        <planeGeometry args={[0.95, 7.8]} />
        <meshBasicMaterial map={textures.checker} toneMapped={false} />
      </mesh>

      {/* Infield medallion + field-event markings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.058, 0]}>
        <planeGeometry args={[25, 25]} />
        <meshBasicMaterial map={textures.medallion} transparent opacity={0.95} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10, 0.055, -9]}>
        <planeGeometry args={[15, 0.12]} />
        <meshBasicMaterial color="#f6efe2" transparent opacity={0.65} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10, 0.055, 9]}>
        <planeGeometry args={[15, 0.12]} />
        <meshBasicMaterial color="#f6efe2" transparent opacity={0.65} />
      </mesh>
      <mesh position={[17, 0.06, -13]}>
        <boxGeometry args={[5.4, 0.08, 3.6]} />
        <meshStandardMaterial color="#d9b679" roughness={0.95} />
      </mesh>

      {event.steeple && (
        <group>
          <mesh position={[17, 0.075, -13]}>
            <boxGeometry args={[3.1, 0.07, 2.1]} />
            <meshStandardMaterial color="#3f8fb5" roughness={0.35} />
          </mesh>
          <mesh position={[17, 0.42, -14.65]}>
            <boxGeometry args={[4.5, 0.72, 0.2]} />
            <meshStandardMaterial color="#0a1826" roughness={0.7} />
          </mesh>
          <mesh position={[17, 0.8, -14.65]}>
            <boxGeometry args={[4.5, 0.09, 0.28]} />
            <meshBasicMaterial color="#f6efe2" />
          </mesh>
          <mesh position={[-18, 0.42, 12.8]}>
            <boxGeometry args={[4.5, 0.72, 0.2]} />
            <meshStandardMaterial color="#0a1826" roughness={0.7} />
          </mesh>
          <mesh position={[-18, 0.8, 12.8]}>
            <boxGeometry args={[4.5, 0.09, 0.28]} />
            <meshBasicMaterial color="#f6efe2" />
          </mesh>
        </group>
      )}

      {/* Trackside boards */}
      {boardPositions.map(([x, side], idx) => (
        <group key={idx} position={[x, 0.92, side * (R + 5.72)]} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
          <mesh>
            <planeGeometry args={[13.6, 1.25]} />
            <meshBasicMaterial map={textures.boards[idx % textures.boards.length]} toneMapped={false} />
          </mesh>
        </group>
      ))}

      <StadiumStands accent={venue.accent} lowDensity={lowDensity} />
      <Crowd cheerRef={cheerRef} variant="stands" reducedMotion={reducedMotion} />
      <Floodlights glowMap={textures.glow} />
      <FinishGantry
        finishMap={textures.finish}
        accent={venue.accent}
        ovalRadius={R}
        halfStraight={S}
      />
    </group>
  )
}

function CrossCountryEnv({ event, venue, cheerRef, reducedMotion }: EnvironmentProps) {
  const S = XC_OVAL.straightHalf
  const R = XC_OVAL.radius
  const textures = useMemo(
    () => ({
      finish: createFinishBannerTexture('STRIDE', `${event.shortName} · ${venue.city}`, venue.accent),
      boardA: createBoardTexture('STRIDE WORLD TOUR', venue.accent),
      boardB: createBoardTexture('CROSS COUNTRY', '#0b1a28', true),
      glow: createGlowTexture(),
    }),
    [event.shortName, event.id, venue.accent, venue.city],
  )
  useEffect(() => {
    return () => {
      textures.finish.dispose()
      textures.boardA.dispose()
      textures.boardB.dispose()
      textures.glow.dispose()
    }
  }, [textures])

  const trailGeo = useMemo(() => makeOvalGeometry(R + 4.4, S), [R, S])
  const innerGeo = useMemo(() => makeOvalGeometry(R - 4.3, S), [R, S])
  useEffect(() => {
    return () => {
      trailGeo.dispose()
      innerGeo.dispose()
    }
  }, [trailGeo, innerGeo])

  const trees = useMemo(() => {
    return Array.from({ length: 38 }).map((_, i) => {
      const angle = (i / 38) * Math.PI * 2 + (hash(i, 3.1) - 0.5) * 0.14
      const rx = 84 + hash(i, 5.3) * 18
      const rz = 50 + hash(i, 8.7) * 16
      return {
        x: Math.cos(angle) * rx,
        z: Math.sin(angle) * rz,
        scale: 0.85 + hash(i, 12.1) * 0.8,
        rot: hash(i, 14.9) * Math.PI * 2,
        color: ['#143f2f', '#1a4b36', '#1d553d', '#245e41'][i % 4],
      }
    })
  }, [])

  const flags = useMemo(() => {
    return Array.from({ length: 24 }).map((_, i) => {
      const u = i / 24
      const p = sampleOval(u, 5.25, XC_OVAL)
      return { x: p.x, z: p.z, alt: i % 2 === 0 }
    })
  }, [])

  const hills: [number, number, number, number, string][] = [
    [-102, -73, 29, 3.2, '#1a4b37'],
    [97, -80, 32, 3.6, '#174331'],
    [-6, -92, 34, 4.0, '#1b4e39'],
    [108, 80, 29, 3.4, '#194634'],
    [-105, 84, 31, 3.8, '#173f30'],
  ]

  return (
    <group>
      <color attach="background" args={['#061613']} />
      <fog attach="fog" args={['#0a211c', 78, 205]} />
      <NightStars count={85} />
      <hemisphereLight args={['#c3dfd5', '#142116', 1.35]} />
      <directionalLight position={[30, 44, 25]} intensity={2.05} color="#ffe3bf" />
      <directionalLight position={[-30, 24, -24]} intensity={0.65} color="#80b8b2" />

      {/* Meadow, trail, and infield grass */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.06, 0]}>
        <planeGeometry args={[360, 300]} />
        <meshLambertMaterial color="#245a3a" />
      </mesh>
      <mesh geometry={trailGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <meshStandardMaterial color="#a47249" roughness={0.98} />
      </mesh>
      <mesh geometry={innerGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <meshStandardMaterial color="#2f7c4c" roughness={0.98} />
      </mesh>

      {/* Dirt lane on the trail so the racing line is readable */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.066, R]}>
        <planeGeometry args={[0.5, 19.5]} />
        <meshBasicMaterial color="#e9dcc6" transparent opacity={0.82} />
      </mesh>

      {/* Course flags */}
      {flags.map((flag, i) => (
        <group key={i} position={[flag.x, 0.05, flag.z]}>
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[0.035, 0.045, 1.5, 5]} />
            <meshBasicMaterial color="#f0e6d2" />
          </mesh>
          <mesh position={[0, 1.28, 0]} rotation={[0, flag.alt ? 0.2 : -0.2, 0]}>
            <boxGeometry args={[0.62, 0.38, 0.04]} />
            <meshBasicMaterial color={flag.alt ? venue.accent : '#f2c14e'} />
          </mesh>
        </group>
      ))}

      {/* Rolling hills beyond the course */}
      {hills.map(([x, z, radius, height, color], i) => (
        <mesh key={i} position={[x, -height * 0.55, z]} scale={[1, height / radius, 0.82]}>
          <sphereGeometry args={[radius, 20, 12]} />
          <meshLambertMaterial color={color} />
        </mesh>
      ))}

      {/* Low-poly trees */}
      {trees.map((tree, i) => (
        <group key={i} position={[tree.x, 0, tree.z]} scale={tree.scale} rotation={[0, tree.rot, 0]}>
          <mesh position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.24, 0.36, 2.4, 6]} />
            <meshLambertMaterial color="#3b2a21" />
          </mesh>
          <mesh position={[0, 3.5, 0]}>
            <coneGeometry args={[2.1, 3.2, 7]} />
            <meshLambertMaterial color={tree.color} />
          </mesh>
          <mesh position={[0, 5.1, 0]}>
            <coneGeometry args={[1.6, 2.8, 7]} />
            <meshLambertMaterial color={tree.color} />
          </mesh>
          <mesh position={[0, 6.5, 0]}>
            <coneGeometry args={[1.05, 2.4, 7]} />
            <meshLambertMaterial color={tree.color} />
          </mesh>
        </group>
      ))}

      {/* Trailside signage */}
      {[
        { x: 20, z: R + 7.1, rot: Math.PI, map: textures.boardA },
        { x: -2, z: R + 7.1, rot: Math.PI, map: textures.boardB },
        { x: 20, z: -(R + 7.1), rot: 0, map: textures.boardB },
        { x: -2, z: -(R + 7.1), rot: 0, map: textures.boardA },
      ].map((board, i) => (
        <mesh key={i} position={[board.x, 0.82, board.z]} rotation={[0, board.rot, 0]}>
          <planeGeometry args={[11.4, 1.25]} />
          <meshBasicMaterial map={board.map} toneMapped={false} />
        </mesh>
      ))}

      <Crowd cheerRef={cheerRef} variant="trailside" reducedMotion={reducedMotion} />
      <FinishGantry finishMap={textures.finish} accent={venue.accent} ovalRadius={R} halfStraight={S} />

      {/* A pair of warm floodlight masts near the finish chute. */}
      {[
        [-32, R + 13],
        [42, R + 13],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 7.5, 0]}>
            <cylinderGeometry args={[0.12, 0.2, 15, 6]} />
            <meshLambertMaterial color="#1a2e2d" />
          </mesh>
          <mesh position={[0, 15, 0]}>
            <boxGeometry args={[3.6, 0.28, 0.36]} />
            <meshLambertMaterial color="#203b39" />
          </mesh>
          {[-1.15, 0, 1.15].map((lx) => (
            <mesh key={lx} position={[lx, 14.3, 0]}>
              <boxGeometry args={[0.75, 1.0, 0.28]} />
              <meshBasicMaterial color="#fff3d9" toneMapped={false} />
            </mesh>
          ))}
          <sprite position={[0, 14.4, 0]} scale={[7, 5.5, 1]}>
            <spriteMaterial
              map={textures.glow}
              transparent
              opacity={0.4}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </group>
      ))}
    </group>
  )
}

export function TrackEnvironment(props: EnvironmentProps) {
  if (props.event.surface === 'grass') {
    return <CrossCountryEnv {...props} />
  }
  return <TrackStadium {...props} />
}
