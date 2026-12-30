import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'

export const CROWD_LAYOUT = {
  firstRowZ: 45.9,
  rowDepth: 2.65,
  firstFloorY: 1.02,
  rowRise: 1.2,
  colsHigh: 44,
  colsLow: 28,
  rowsHigh: 6,
  rowsLow: 4,
  rowHalfWidth: 45,
  xcFirstRowOffset: 8.4,
  xcRowDepth: 2.3,
  xcColsHigh: 16,
  xcColsLow: 10,
  xcRows: 3,
}

const JERSEY_PALETTE = [
  '#f2e9d8',
  '#ef6a3a',
  '#e6b84a',
  '#4f95d1',
  '#3d9d75',
  '#c9483c',
  '#d7d2c8',
  '#7a6bc4',
  '#e28c56',
  '#f6efe2',
]

const SKIN_PALETTE = ['#f2c9a5', '#dca777', '#a66d4b', '#6e4630']

interface SpectatorSlot {
  x: number
  y: number
  z: number
  phase: number
  speed: number
  jersey: number
  skin: number
  wavePhase: number
  armMask: number
}

function hash(a: number, b = 0, c = 0): number {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
  return v - Math.floor(v)
}

interface CrowdProps {
  cheerRef: MutableRefObject<number>
  variant?: 'stands' | 'trailside'
  reducedMotion?: boolean
}

/**
 * A living grandstand. Every spectator gets an instanced body, head, and two arms.
 * When the cheer level rises, a travelling wave rolls down the rows and arms go up.
 */
export function Crowd({ cheerRef, variant = 'stands', reducedMotion = false }: CrowdProps) {
  const lowDensity = typeof window !== 'undefined' && window.innerWidth < 760
  const bodyRef = useRef<THREE.InstancedMesh>(null)
  const headRef = useRef<THREE.InstancedMesh>(null)
  const armLeftRef = useRef<THREE.InstancedMesh>(null)
  const armRightRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const armGeometry = useMemo(() => {
    const geometry = new THREE.BoxGeometry(0.115, 0.52, 0.115)
    // Pivot at the shoulder so rotating the arm lifts it overhead instead of spinning mid-air.
    geometry.translate(0, -0.26, 0)
    return geometry
  }, [])

  const slots = useMemo<SpectatorSlot[]>(() => {
    const out: SpectatorSlot[] = []
    if (variant === 'stands') {
      const cols = lowDensity ? CROWD_LAYOUT.colsLow : CROWD_LAYOUT.colsHigh
      const rows = lowDensity ? CROWD_LAYOUT.rowsLow : CROWD_LAYOUT.rowsHigh
      for (const side of [-1, 1]) {
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            const n = hash(col, row, side + 2)
            const n2 = hash(col + 7.3, row + 3.1, side + 1)
            const x =
              -CROWD_LAYOUT.rowHalfWidth +
              (col / (cols - 1)) * CROWD_LAYOUT.rowHalfWidth * 2 +
              (n - 0.5) * 0.55
            const z =
              side * (CROWD_LAYOUT.firstRowZ + row * CROWD_LAYOUT.rowDepth) + (n2 - 0.5) * 0.4
            const y = CROWD_LAYOUT.firstFloorY + row * CROWD_LAYOUT.rowRise
            out.push({
              x,
              y,
              z,
              phase: n * Math.PI * 2,
              speed: 0.82 + n2 * 0.55,
              jersey: Math.floor(hash(col + 11, row + 5, side + 9) * JERSEY_PALETTE.length),
              skin: Math.floor(hash(col + 3, row + 17, side + 4) * SKIN_PALETTE.length),
              wavePhase: col * 0.34 + row * 0.13 + (side > 0 ? 0 : 0.9),
              armMask: 0.25 + hash(col + 23, row + 2, side + 6) * 0.95,
            })
          }
        }
      }
    } else {
      const cols = lowDensity ? CROWD_LAYOUT.xcColsLow : CROWD_LAYOUT.xcColsHigh
      const rows = CROWD_LAYOUT.xcRows
      const radius = 30
      for (const side of [-1, 1]) {
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            const n = hash(col + 1.7, row + 2.3, side + 5)
            const n2 = hash(col + 4.2, row + 9.1, side + 8)
            const x = -26 + (col / (cols - 1)) * 68 + (n - 0.5) * 1.6
            const z =
              side * (radius + CROWD_LAYOUT.xcFirstRowOffset + row * CROWD_LAYOUT.xcRowDepth) +
              (n2 - 0.5) * 0.8
            const y = 0.05 + row * 0.38
            out.push({
              x,
              y,
              z,
              phase: n * Math.PI * 2,
              speed: 0.85 + n2 * 0.5,
              jersey: Math.floor(hash(col + 5, row + 11, side + 3) * JERSEY_PALETTE.length),
              skin: Math.floor(hash(col + 8, row + 23, side + 2) * SKIN_PALETTE.length),
              wavePhase: col * 0.4 + row * 0.16 + (side > 0 ? 0 : 1.1),
              armMask: 0.3 + hash(col + 13, row + 4, side + 7) * 0.9,
            })
          }
        }
      }
    }
    return out
  }, [variant, lowDensity])

  const count = slots.length

  useEffect(() => {
    const body = bodyRef.current
    const head = headRef.current
    const armL = armLeftRef.current
    const armR = armRightRef.current
    if (!body || !head || !armL || !armR) return
    const color = new THREE.Color()
    slots.forEach((slot, i) => {
      color.set(JERSEY_PALETTE[slot.jersey % JERSEY_PALETTE.length])
      body.setColorAt(i, color)
      armL.setColorAt(i, color)
      armR.setColorAt(i, color)
      color.set(SKIN_PALETTE[slot.skin % SKIN_PALETTE.length])
      head.setColorAt(i, color)
    })
    if (body.instanceColor) body.instanceColor.needsUpdate = true
    if (head.instanceColor) head.instanceColor.needsUpdate = true
    if (armL.instanceColor) armL.instanceColor.needsUpdate = true
    if (armR.instanceColor) armR.instanceColor.needsUpdate = true
  }, [slots])

  useFrame((state) => {
    const body = bodyRef.current
    const head = headRef.current
    const armL = armLeftRef.current
    const armR = armRightRef.current
    if (!body || !head || !armL || !armR) return
    const time = state.clock.elapsedTime
    const cheer = Math.max(0, Math.min(1.5, cheerRef.current))
    const motion = reducedMotion ? 0.18 : 1
    const wavePower = cheer > 0.58 ? Math.min(1, (cheer - 0.58) * 2.2) : 0
    const baseJump = cheer * 0.24 * motion

    for (let i = 0; i < count; i += 1) {
      const s = slots[i]
      const t = time * s.speed + s.phase
      const wave = Math.max(0, Math.sin(s.wavePhase - time * 3.1 + s.phase * 0.08))
      const hop = Math.max(0, Math.sin(t * 5.6 + s.phase)) * (baseJump + wave * wavePower * 0.42 * motion)
      const bob = Math.sin(t * 2.4) * 0.035 * (0.35 + cheer) * motion
      const sway = Math.sin(t * 1.7 + s.phase * 0.5) * (0.035 + cheer * 0.055) * motion
      const yOff = hop + bob
      const x = s.x + sway

      dummy.position.set(x, s.y + 0.54 + yOff, s.z)
      dummy.rotation.set(0, 0, Math.sin(t * 1.9) * 0.05 * cheer * motion)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x + sway * 0.25, s.y + 1.05 + yOff + Math.cos(t * 5.6) * 0.012 * cheer, s.z)
      dummy.rotation.set(Math.sin(t * 1.8) * 0.07 * cheer * motion, 0, 0)
      dummy.updateMatrix()
      head.setMatrixAt(i, dummy.matrix)

      const raisedChance = Math.max(0, cheer - 0.42) * 1.75
      const raised = raisedChance > 0 && s.armMask > 0.42 && (s.armMask * 0.66 < raisedChance || wave > 0.55)
      const waveArm = Math.sin(time * (6.2 + s.speed * 1.3) + s.phase + (s.z > 0 ? 0 : 2.2))
      const lift = raised ? 2.66 + waveArm * 0.3 : 0.14 + Math.sin(t * 2.2) * 0.08
      const swing = Math.sin(t * 2.1 + s.phase) * (raised ? 0.18 : 0.06) * cheer * motion
      const shoulderY = s.y + 0.88 + yOff

      dummy.position.set(x - 0.31, shoulderY, s.z)
      dummy.rotation.set(swing, 0, -lift)
      dummy.updateMatrix()
      armL.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x + 0.31, shoulderY, s.z)
      dummy.rotation.set(swing * 0.8, 0, lift)
      dummy.updateMatrix()
      armR.setMatrixAt(i, dummy.matrix)
    }

    body.instanceMatrix.needsUpdate = true
    head.instanceMatrix.needsUpdate = true
    armL.instanceMatrix.needsUpdate = true
    armR.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[0.5, 0.76, 0.34]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[0.175, 8, 6]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={armLeftRef} args={[armGeometry, undefined, count]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={armRightRef} args={[armGeometry, undefined, count]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  )
}
