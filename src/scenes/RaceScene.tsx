import { memo, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import type { RaceInputState, RaceSim, SimEvent } from '../simulation/raceEngine'
import type { RaceHudData } from '../simulation/hud'
import { buildRaceHud } from '../simulation/hud'
import { TRACK_OVAL, XC_OVAL, sampleRunnerTransform } from '../simulation/trackPath'
import type { AthleteState, RunnerColors } from '../types'
import { audioEngine } from '../audio/AudioEngine'
import { TrackEnvironment } from './TrackEnvironment'
import { RunnerModel } from './RunnerModel'

export type CameraMode = 'third' | 'first'

interface RaceSceneProps {
  sim: RaceSim
  athlete: AthleteState
  active: boolean
  paused: boolean
  cameraMode: CameraMode
  inputRef: MutableRefObject<RaceInputState>
  cheerRef: MutableRefObject<number>
  reducedMotion: boolean
  onHud: (hud: RaceHudData) => void
  onSimEvent: (event: SimEvent, sim: RaceSim) => void
  onComplete: () => void
}

function RaceClock({
  sim,
  active,
  paused,
  inputRef,
  cheerRef,
  reducedMotion,
  onHud,
  onSimEvent,
  onComplete,
}: Omit<RaceSceneProps, 'athlete' | 'cameraMode'>) {
  const hudAccumulator = useRef(0)
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  const stepAccumulator = useRef(0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const player = sim.player

    // The stadium reacts even during the countdown, then swells for kicks and the finish.
    let targetCheer = 0.4
    if (sim.phase === 'ready') {
      targetCheer = 0.38
    } else if (sim.phase === 'finishing' || sim.phase === 'finished') {
      targetCheer = 1.34
    } else {
      const progress = player.distance / sim.event.distance
      const place = sim.getLeaderboard().findIndex((row) => row.isPlayer) + 1
      targetCheer = 0.48
      if (place > 0 && place <= 2 && progress > 0.35) targetCheer += 0.08
      if (progress > 0.72) targetCheer += 0.12
      if (progress > 0.9) targetCheer += 0.08
      if (player.kicking) targetCheer += 0.42
      if (player.drafting) targetCheer += 0.03
    }
    const smooth = reducedMotion ? 0.25 : 2.8
    cheerRef.current += (Math.min(1.5, targetCheer) - cheerRef.current) * Math.min(1, dt * smooth)
    audioEngine.setCrowd(cheerRef.current)

    if (!active || paused) return
    if (sim.phase === 'ready' && !startedRef.current) {
      startedRef.current = true
      sim.begin()
    }
    if (sim.phase === 'running' || sim.phase === 'finishing') {
      sim.update(dt, inputRef.current)
      stepAccumulator.current += dt
      if (stepAccumulator.current >= (player.kicking ? 0.235 : 0.3)) {
        stepAccumulator.current = 0
        if (player.finishGameTime === null) {
          audioEngine.playFootstep(sim.event.surface, player.stamina < 15 ? 0.65 : 1)
        }
      }
    }
    for (const event of sim.consumeEvents()) {
      onSimEvent(event, sim)
    }
    hudAccumulator.current += dt
    if (hudAccumulator.current >= 0.06 || sim.phase === 'finished') {
      hudAccumulator.current = 0
      onHud(buildRaceHud(sim))
    }
    if (sim.phase === 'finished' && !completedRef.current) {
      completedRef.current = true
      onComplete()
    }
  })
  return null
}

function CameraRig({
  sim,
  cameraMode,
  reducedMotion,
}: {
  sim: RaceSim
  cameraMode: CameraMode
  reducedMotion: boolean
}) {
  const { camera } = useThree()
  const initialized = useRef(false)
  const viewKeyRef = useRef('')
  const lookRef = useRef(new THREE.Vector3())
  const targetPos = useMemo(() => new THREE.Vector3(), [])
  const targetLook = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const player = sim.player
    const oval = sim.event.surface === 'grass' ? XC_OVAL : TRACK_OVAL
    const p = sampleRunnerTransform(player.visualDistance, sim.event.lapDistance, player.lateral, oval)
    const finished = player.finishGameTime !== null
    const firstPerson = cameraMode === 'first' && !finished
    // Portrait screens get a wider, higher camera so rivals and their name tags stay readable.
    const aspect = state.size.width / Math.max(1, state.size.height)
    const portrait = Math.min(1, Math.max(0, (1 - aspect) / 0.42))
    const camDistance = (finished ? 10.8 : 8.7) * (1 + portrait * 0.34)

    if (firstPerson) {
      const bob = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 9.5) * 0.022
      targetPos.set(p.x + p.tx * 0.28, 1.67 + bob + (player.kicking ? 0.02 : 0), p.z + p.tz * 0.28)
      targetLook.set(p.x + p.tx * 15, 1.5, p.z + p.tz * 15)
    } else {
      const camSample = sampleRunnerTransform(
        player.visualDistance - camDistance,
        sim.event.lapDistance,
        player.lateral + 0.55,
        oval,
      )
      const height = (finished ? 5.7 : 4.9) * (1 + portrait * 0.24)
      targetPos.set(camSample.x, height, camSample.z)
      targetLook.set(p.x + p.tx * (5.4 + portrait * 1.3), 1.22, p.z + p.tz * (5.4 + portrait * 1.3))
    }

    if (!initialized.current) {
      initialized.current = true
      camera.position.copy(targetPos)
      lookRef.current.copy(targetLook)
    } else {
      const posK = 1 - Math.exp(-dt * (firstPerson ? 20 : 6.4))
      const lookK = 1 - Math.exp(-dt * 8.5)
      camera.position.lerp(targetPos, posK)
      lookRef.current.lerp(targetLook, lookK)
    }
    camera.lookAt(lookRef.current)

    const { width: viewW, height: viewH } = state.size
    const perspective = camera as THREE.PerspectiveCamera

    // The HUD sits at the bottom of the screen. Shift the chase view up so the runners stay in the clear band.
    const shift = firstPerson ? 0 : Math.round(viewH * (0.075 + portrait * 0.14))
    const viewKey = `${viewW}x${viewH}:${shift}`
    if (viewKeyRef.current !== viewKey) {
      viewKeyRef.current = viewKey
      if (shift > 0) {
        perspective.setViewOffset(viewW, viewH + shift * 2, 0, shift * 2, viewW, viewH)
      } else {
        perspective.clearViewOffset()
      }
    }

    const baseFov = (firstPerson ? 61 : 48) + portrait * 10
    const desiredFov = baseFov + (player.kicking ? 5 : 0) + (finished ? 2 : 0)
    const nextFov = perspective.fov + (desiredFov - perspective.fov) * (1 - Math.exp(-dt * 5))
    if (Math.abs(nextFov - perspective.fov) > 0.001) {
      perspective.fov = nextFov
      perspective.updateProjectionMatrix()
    }
  })
  return null
}

interface ConfettiPiece {
  pos: THREE.Vector3
  vel: THREE.Vector3
  rot: THREE.Euler
  spin: THREE.Vector3
  phase: number
}

const CONFETTI_COLORS = ['#ef6a3a', '#f2c14e', '#f6efe2', '#5ca9e6', '#3d9d75', '#e3554f']

function Confetti({ sim, athleteColors }: { sim: RaceSim; athleteColors: RunnerColors }) {
  const count = 120
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const activeRef = useRef(false)
  const timeRef = useRef(0)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const pieces = useMemo<ConfettiPiece[]>(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
        spin: new THREE.Vector3(1 + Math.random() * 4, 1 + Math.random() * 4, 1 + Math.random() * 4),
        phase: i * 0.73,
      })),
    [],
  )

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const color = new THREE.Color()
    const palette = [...CONFETTI_COLORS, athleteColors.primary, athleteColors.secondary]
    for (let i = 0; i < count; i += 1) {
      color.set(palette[i % palette.length])
      mesh.setColorAt(i, color)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [athleteColors.primary, athleteColors.secondary])

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const dt = Math.min(delta, 0.05)
    const simFinished = sim.phase === 'finishing' || sim.phase === 'finished'
    if (simFinished && !activeRef.current) {
      activeRef.current = true
      timeRef.current = 0
      const oval = sim.event.surface === 'grass' ? XC_OVAL : TRACK_OVAL
      for (let i = 0; i < count; i += 1) {
        const piece = pieces[i]
        const angle = Math.random() * Math.PI * 2
        const radius = 1.5 + Math.random() * 11
        piece.pos.set(
          -oval.straightHalf + (Math.random() - 0.5) * 10 + Math.cos(angle) * radius,
          7.5 + Math.random() * 10,
          oval.radius + (Math.random() - 0.5) * 9 + Math.sin(angle) * radius * 0.45,
        )
        piece.vel.set((Math.random() - 0.5) * 3.2, 1.2 + Math.random() * 3.2, (Math.random() - 0.5) * 2.4)
      }
    }
    if (!activeRef.current) return
    timeRef.current += dt
    const elapsed = timeRef.current
    for (let i = 0; i < count; i += 1) {
      const piece = pieces[i]
      if (piece.pos.y > 0.08) {
        piece.vel.y -= 4.6 * dt
        piece.vel.x += Math.sin(elapsed * 2.2 + piece.phase) * 0.6 * dt
        piece.vel.z *= 0.992
        piece.pos.x += piece.vel.x * dt
        piece.pos.y += piece.vel.y * dt
        piece.pos.z += piece.vel.z * dt
        piece.rot.x += piece.spin.x * dt
        piece.rot.y += piece.spin.y * dt
        piece.rot.z += piece.spin.z * dt
        if (piece.pos.y <= 0.08) {
          piece.pos.y = 0.08
          piece.vel.set(0, 0, 0)
          piece.rot.x = 0
          piece.rot.z = 0
        }
      }
      const flutter = piece.pos.y > 0.09 ? Math.sin(elapsed * 6 + piece.phase) * 0.35 : 1
      dummy.position.copy(piece.pos)
      dummy.rotation.copy(piece.rot)
      dummy.scale.set(0.2 * flutter, 0.32, 0.03)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (elapsed > 12) {
      activeRef.current = false
      for (let i = 0; i < count; i += 1) {
        const piece = pieces[i]
        piece.pos.set(0, -20, 0)
        dummy.position.copy(piece.pos)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

function SceneContents({
  sim,
  athlete,
  active,
  paused,
  cameraMode,
  inputRef,
  cheerRef,
  reducedMotion,
  onHud,
  onSimEvent,
  onComplete,
}: RaceSceneProps) {
  return (
    <>
      <TrackEnvironment
        event={sim.event}
        venue={sim.venue}
        cheerRef={cheerRef}
        reducedMotion={reducedMotion}
      />
      {sim.runners.map((runner) => (
        <RunnerModel
          key={runner.id}
          runner={runner}
          event={sim.event}
          isPlayer={runner.isPlayer}
          gear={runner.isPlayer ? athlete.gear : undefined}
          celebration={athlete.celebration}
          longHair={runner.isPlayer && athlete.division === 'women'}
          showTag={!runner.isPlayer}
          reducedMotion={reducedMotion}
        />
      ))}
      <Confetti sim={sim} athleteColors={athlete.colors} />
      <RaceClock
        sim={sim}
        active={active}
        paused={paused}
        inputRef={inputRef}
        cheerRef={cheerRef}
        reducedMotion={reducedMotion}
        onHud={onHud}
        onSimEvent={onSimEvent}
        onComplete={onComplete}
      />
      <CameraRig sim={sim} cameraMode={cameraMode} reducedMotion={reducedMotion} />
    </>
  )
}

export const RaceScene = memo(function RaceScene(props: RaceSceneProps) {
  return (
    <div className="race-canvas-wrap">
      <Canvas
        flat
        dpr={[1, 1.7]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 50, near: 0.1, far: 360, position: [-55, 5, 36] }}
      >
        <SceneContents {...props} />
      </Canvas>
    </div>
  )
})
