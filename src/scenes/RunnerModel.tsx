import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CelebrationId, EventInfo, GearLoadout } from '../types'
import type { SimRunner } from '../simulation/raceEngine'
import { TRACK_OVAL, XC_OVAL, sampleRunnerTransform } from '../simulation/trackPath'
import { createNameTagTexture } from './canvasTextures'

const SKIN_TONES = ['#f0c6a2', '#d79f70', '#9f6947', '#6b4631']
const HAIR_COLORS = ['#1d1613', '#3b2a20', '#5a3b25', '#141414', '#8b6037']
const SHOE_COLORS = ['#f6efe2', '#f2c14e', '#5ca9e6', '#ef6a3a']
const SOCK_COLORS = ['#f6efe2', '#f6efe2', '#f2c14e', '#ef6a3a']

interface RunnerModelProps {
  runner: SimRunner
  event: EventInfo
  isPlayer: boolean
  gear?: GearLoadout
  celebration?: CelebrationId
  longHair?: boolean
  showTag?: boolean
  reducedMotion?: boolean
}

export function RunnerModel({
  runner,
  event,
  isPlayer,
  gear,
  celebration = 'fist',
  longHair = false,
  showTag = true,
  reducedMotion = false,
}: RunnerModelProps) {
  const rootRef = useRef<THREE.Group>(null)
  const bobRef = useRef<THREE.Group>(null)
  const leftLegRef = useRef<THREE.Group>(null)
  const rightLegRef = useRef<THREE.Group>(null)
  const leftKneeRef = useRef<THREE.Group>(null)
  const rightKneeRef = useRef<THREE.Group>(null)
  const leftArmRef = useRef<THREE.Group>(null)
  const rightArmRef = useRef<THREE.Group>(null)
  const torsoRef = useRef<THREE.Mesh>(null)
  const tagRef = useRef<THREE.Sprite>(null)
  const stride = useRef(runner.seed * 4.1)
  const [tagTexture, setTagTexture] = useState<THREE.CanvasTexture | null>(null)

  const oval = event.surface === 'grass' ? XC_OVAL : TRACK_OVAL
  const skin = isPlayer ? SKIN_TONES[1] : SKIN_TONES[runner.skinTone % SKIN_TONES.length]
  const hair = HAIR_COLORS[(runner.id.length + runner.lane + (isPlayer ? 2 : 0)) % HAIR_COLORS.length]
  const shoeColor = isPlayer && gear ? SHOE_COLORS[(gear.shoes - 1) % SHOE_COLORS.length] : '#ece5d8'
  const sockColor = isPlayer && gear ? SOCK_COLORS[(gear.socks - 1) % SOCK_COLORS.length] : '#f6efe2'
  const trimColor = isPlayer && gear ? (gear.jersey >= 2 ? '#f6efe2' : runner.colors.secondary) : runner.colors.secondary
  const jersey = runner.colors.primary
  const shorts = runner.colors.secondary
  const shoeSole = isPlayer && gear ? (gear.shoes >= 3 ? '#0b1a28' : '#d8c8ad') : '#d8c8ad'

  useEffect(() => {
    let alive = true
    let current: THREE.CanvasTexture | null = null
    const draw = () => {
      const tex = createNameTagTexture({
        name: runner.name,
        team: runner.team,
        lane: runner.lane,
        isPlayer,
        accent: runner.colors.primary,
      })
      if (!alive) {
        tex.dispose()
        return
      }
      current?.dispose()
      current = tex
      setTagTexture(tex)
    }
    draw()
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (alive) draw()
      })
    }
    return () => {
      alive = false
      current?.dispose()
    }
  }, [runner.name, runner.team, runner.lane, runner.colors.primary, isPlayer])

  useFrame((state, delta) => {
    const root = rootRef.current
    const bob = bobRef.current
    const leftLeg = leftLegRef.current
    const rightLeg = rightLegRef.current
    const leftKnee = leftKneeRef.current
    const rightKnee = rightKneeRef.current
    const leftArm = leftArmRef.current
    const rightArm = rightArmRef.current
    const torso = torsoRef.current
    if (!root || !bob || !leftLeg || !rightLeg || !leftKnee || !rightKnee || !leftArm || !rightArm || !torso) return

    const dt = Math.min(delta, 0.05)
    const finished = runner.finishGameTime !== null
    const speedRatio = Math.max(0, Math.min(1, runner.speed / 24))
    const cadence = finished
      ? 6.6
      : 9.2 + speedRatio * 5.2 + (runner.kicking ? 2.4 : 0)
    stride.current += dt * cadence * (reducedMotion ? 0.55 : 1)
    const p = stride.current
    const time = state.clock.elapsedTime

    const sample = sampleRunnerTransform(runner.visualDistance, event.lapDistance, runner.lateral, oval)
    root.position.set(sample.x, 0, sample.z)
    root.rotation.y = Math.atan2(sample.tx, sample.tz)

    const swingAmp = finished ? 0.25 : 0.82
    const swing = Math.sin(p) * swingAmp
    leftLeg.rotation.x = swing
    rightLeg.rotation.x = -swing
    const kneeScale = finished ? 0.35 : 1
    leftKnee.rotation.x = (0.12 + Math.max(0, Math.sin(p + Math.PI * 0.55)) * 0.92) * kneeScale
    rightKnee.rotation.x = (0.12 + Math.max(0, Math.sin(p + Math.PI * 1.55)) * 0.92) * kneeScale

    let armLX = -swing * 0.9
    let armRX = swing * 0.9
    let armLZ = -0.11
    let armRZ = 0.11

    if (finished) {
      const wave = Math.sin(time * 6.2 + p * 0.3) * 0.2
      if (isPlayer) {
        if (celebration === 'tape') {
          armLX = 0.08
          armRX = 0.08
          armLZ = -(1.45 + wave * 0.4)
          armRZ = 1.45 - wave * 0.4
        } else if (celebration === 'sky') {
          armLX = 0.12
          armRX = 0.12
          armLZ = -0.2
          armRZ = 2.76 + wave
        } else if (celebration === 'bow') {
          armLX = 0.6
          armRX = 0.6
          armLZ = -0.24
          armRZ = 0.24
        } else {
          armLX = 0.1
          armRX = 0.16 + Math.sin(time * 9) * 0.25
          armLZ = -0.2
          armRZ = 2.62 + wave * 0.9
        }
      } else {
        armLX = 0.12
        armRX = 0.12
        armLZ = -(2.1 + wave)
        armRZ = 2.1 - wave
      }
      torso.rotation.x = isPlayer && celebration === 'bow' ? 0.46 : 0.08
    } else {
      torso.rotation.x = 0.12 + Math.min(0.09, speedRatio * 0.09)
    }

    leftArm.rotation.set(armLX, 0, armLZ)
    rightArm.rotation.set(armRX, 0, armRZ)

    const finishJump = finished && isPlayer ? Math.abs(Math.sin(time * 7.2)) * 0.07 : 0
    bob.position.y = Math.abs(Math.sin(p)) * (finished ? 0.025 : 0.055) + finishJump
    bob.rotation.z = finished ? Math.sin(time * 5.4) * 0.03 : Math.sin(p) * 0.025

    // Name tags keep a steady on-screen size (about 124–156 px wide) so they stay legible at any distance.
    const tag = tagRef.current
    if (tag) {
      const cam = state.camera as THREE.PerspectiveCamera
      const distance = Math.max(1, cam.position.distanceTo(root.position))
      const tagPx = Math.min(156, Math.max(124, state.size.width * 0.115))
      const fovRad = (cam.fov * Math.PI) / 180
      const worldWidth = (tagPx / Math.max(1, state.size.height)) * 2 * distance * Math.tan(fovRad / 2)
      tag.scale.set(worldWidth, worldWidth * (144 / 640), 1)
      const opacity = Math.min(1, Math.max(0, (78 - distance) / 16))
      const material = tag.material as THREE.SpriteMaterial
      material.opacity = opacity
      tag.visible = opacity > 0.02
    }
  })

  return (
    <group ref={rootRef}>
      {/* Soft contact shadow keeps the runner grounded without a heavy shadow map. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.052, 0]}>
        <circleGeometry args={[0.55, 20]} />
        <meshBasicMaterial color="#020910" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {isPlayer && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.058, 0]}>
          <ringGeometry args={[0.64, 0.74, 28]} />
          <meshBasicMaterial color={runner.colors.primary} transparent opacity={0.9} depthWrite={false} />
        </mesh>
      )}

      {/* Legs */}
      <group ref={leftLegRef} position={[-0.115, 0.94, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <boxGeometry args={[0.17, 0.44, 0.19]} />
          <meshStandardMaterial color={skin} roughness={0.88} />
        </mesh>
        <group ref={leftKneeRef} position={[0, -0.44, 0]}>
          <mesh position={[0, -0.22, 0]}>
            <boxGeometry args={[0.13, 0.44, 0.15]} />
            <meshStandardMaterial color={skin} roughness={0.88} />
          </mesh>
          <mesh position={[0, -0.33, 0]}>
            <boxGeometry args={[0.15, 0.18, 0.165]} />
            <meshStandardMaterial color={sockColor} roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.46, 0.075]}>
            <boxGeometry args={[0.155, 0.105, 0.31]} />
            <meshStandardMaterial color={shoeColor} roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.515, 0.075]}>
            <boxGeometry args={[0.165, 0.03, 0.32]} />
            <meshStandardMaterial color={shoeSole} roughness={0.9} />
          </mesh>
        </group>
      </group>

      <group ref={rightLegRef} position={[0.115, 0.94, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <boxGeometry args={[0.17, 0.44, 0.19]} />
          <meshStandardMaterial color={skin} roughness={0.88} />
        </mesh>
        <group ref={rightKneeRef} position={[0, -0.44, 0]}>
          <mesh position={[0, -0.22, 0]}>
            <boxGeometry args={[0.13, 0.44, 0.15]} />
            <meshStandardMaterial color={skin} roughness={0.88} />
          </mesh>
          <mesh position={[0, -0.33, 0]}>
            <boxGeometry args={[0.15, 0.18, 0.165]} />
            <meshStandardMaterial color={sockColor} roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.46, 0.075]}>
            <boxGeometry args={[0.155, 0.105, 0.31]} />
            <meshStandardMaterial color={shoeColor} roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.515, 0.075]}>
            <boxGeometry args={[0.165, 0.03, 0.32]} />
            <meshStandardMaterial color={shoeSole} roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Upper body */}
      <group ref={bobRef}>
        <mesh position={[0, 0.99, 0]}>
          <boxGeometry args={[0.42, 0.27, 0.29]} />
          <meshStandardMaterial color={shorts} roughness={0.86} />
        </mesh>
        <mesh ref={torsoRef} position={[0, 1.33, 0]}>
          <boxGeometry args={[0.46, 0.58, 0.27]} />
          <meshStandardMaterial color={jersey} roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.37, 0.142]}>
          <boxGeometry args={[0.465, 0.065, 0.022]} />
          <meshStandardMaterial color={trimColor} roughness={0.8} />
        </mesh>
        {/* Bib plate */}
        <mesh position={[0, 1.24, 0.142]}>
          <boxGeometry args={[0.2, 0.15, 0.018]} />
          <meshStandardMaterial color="#f6efe2" roughness={0.9} />
        </mesh>

        <mesh position={[0, 1.81, 0.01]}>
          <sphereGeometry args={[0.17, 14, 10]} />
          <meshStandardMaterial color={skin} roughness={0.86} />
        </mesh>
        <mesh position={[0, 1.89, -0.015]} scale={[1.04, 0.62, 1.05]}>
          <sphereGeometry args={[0.17, 14, 8]} />
          <meshStandardMaterial color={hair} roughness={0.95} />
        </mesh>
        {(longHair || isPlayer) && (
          <mesh position={[0, 1.76, -0.2]} scale={[0.72, 1.1, 0.72]}>
            <sphereGeometry args={[0.13, 10, 8]} />
            <meshStandardMaterial color={hair} roughness={0.95} />
          </mesh>
        )}

        {/* Arms */}
        <group ref={leftArmRef} position={[-0.32, 1.49, 0]}>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[0.15, 0.16, 0.18]} />
            <meshStandardMaterial color={jersey} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <boxGeometry args={[0.12, 0.52, 0.13]} />
            <meshStandardMaterial color={skin} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.58, 0]}>
            <sphereGeometry args={[0.075, 8, 6]} />
            <meshStandardMaterial color={skin} roughness={0.86} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[0.32, 1.49, 0]}>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[0.15, 0.16, 0.18]} />
            <meshStandardMaterial color={jersey} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <boxGeometry args={[0.12, 0.52, 0.13]} />
            <meshStandardMaterial color={skin} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.58, 0]}>
            <sphereGeometry args={[0.075, 8, 6]} />
            <meshStandardMaterial color={skin} roughness={0.86} />
          </mesh>
        </group>
      </group>

      {showTag && tagTexture && (
        <sprite ref={tagRef} position={[0, 2.68 + runner.lane * 0.04, 0]} scale={[2.4, 0.54, 1]} renderOrder={40}>
          <spriteMaterial map={tagTexture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
        </sprite>
      )}
    </group>
  )
}
