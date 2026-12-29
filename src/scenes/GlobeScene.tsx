import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { VenueDef } from '../types';
import { clamp } from '../utils/hash';

/* ----------------------------- Projection math ----------------------------- */

export function latLngToVec3(lat: number, lng: number, r = 1): THREE.Vector3 {
  const phi = ((lng + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) / 180) * Math.PI;
  return new THREE.Vector3(-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta));
}

export interface GlobeControl {
  rotX: number;
  rotY: number;
  targetRotX: number | null;
  targetRotY: number | null;
  dist: number;
  targetDist: number;
  velY: number;
  dragging: boolean;
}

export function createGlobeControl(): GlobeControl {
  return { rotX: 0.3, rotY: -0.75, targetRotX: null, targetRotY: null, dist: 3.7, targetDist: 3.7, velY: 0, dragging: false };
}

export function resetGlobe(ctrl: GlobeControl): void {
  ctrl.targetRotX = 0.28;
  ctrl.targetRotY = -0.8;
  ctrl.targetDist = 4.8;
  ctrl.velY = 0;
}

export function focusGlobeOn(ctrl: GlobeControl, lat: number, lng: number, dist = 3.9): void {
  const v = latLngToVec3(lat, lng, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(v, new THREE.Vector3(0, 0, 1));
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  ctrl.targetRotX = clamp(e.x, -1.2, 1.2);
  ctrl.targetRotY = e.y;
  ctrl.targetDist = dist;
  ctrl.velY = 0;
}

/* ----------------------------- Earth texture ----------------------------- */

type LL = [number, number];

const LAND: { pts: LL[]; color: string }[] = [
  {
    color: '#3F9D69',
    pts: [
      [-168, 66], [-155, 71], [-130, 70], [-110, 73], [-95, 73], [-80, 73], [-63, 60], [-55, 52], [-60, 46],
      [-70, 43], [-74, 38], [-80, 32], [-80, 25], [-84, 30], [-90, 29], [-97, 26], [-97, 19], [-90, 15],
      [-84, 10], [-78, 8], [-82, 14], [-90, 19], [-105, 21], [-114, 29], [-124, 40], [-125, 49], [-133, 56],
      [-145, 60], [-160, 57], [-166, 62],
    ],
  },
  { color: '#7FB7A6', pts: [[-45, 60], [-52, 68], [-45, 76], [-28, 82], [-18, 76], [-22, 68], [-32, 62]] },
  {
    color: '#45A36D',
    pts: [
      [-78, 10], [-70, 12], [-60, 8], [-50, 0], [-35, -6], [-38, -15], [-48, -25], [-58, -38], [-66, -55],
      [-73, -50], [-72, -35], [-70, -18], [-80, -5], [-78, 3],
    ],
  },
  {
    color: '#4BA873',
    pts: [
      [-10, 36], [-9, 43], [-2, 48], [2, 51], [5, 58], [10, 62], [18, 68], [28, 70], [40, 66], [48, 55],
      [42, 48], [32, 46], [28, 41], [24, 36], [18, 40], [12, 38], [8, 44], [3, 42], [-2, 36],
    ],
  },
  { color: '#4BA873', pts: [[-5, 50], [-1, 52], [-2, 58], [-6, 57], [-6, 52]] },
  {
    color: '#48A56E',
    pts: [
      [-17, 15], [-10, 28], [0, 34], [10, 37], [20, 32], [32, 31], [38, 20], [43, 12], [51, 11], [42, -2],
      [40, -15], [35, -25], [27, -34], [18, -34], [12, -18], [9, -2], [2, 5], [-8, 4], [-14, 10],
    ],
  },
  {
    color: '#3E9B67',
    pts: [
      [28, 41], [42, 48], [48, 55], [60, 68], [75, 72], [100, 76], [130, 72], [160, 68], [178, 65], [172, 60],
      [155, 58], [142, 52], [135, 44], [127, 38], [122, 30], [112, 22], [105, 10], [100, 4], [98, 15], [90, 22],
      [80, 12], [73, 18], [68, 24], [60, 26], [50, 30], [45, 38], [40, 42],
    ],
  },
  { color: '#3E9B67', pts: [[130, 32], [136, 35], [141, 40], [145, 44], [141, 38], [136, 34], [131, 31]] },
  { color: '#4BA873', pts: [[96, 5], [110, -5], [125, -9], [135, -5], [128, 0], [112, 0]] },
  {
    color: '#8FAE62',
    pts: [
      [114, -22], [122, -18], [132, -12], [142, -11], [148, -20], [153, -28], [150, -38], [141, -38],
      [132, -32], [118, -34], [113, -28],
    ],
  },
  { color: '#4BA873', pts: [[167, -46], [172, -42], [176, -38], [173, -36], [169, -42]] },
  { color: '#48A56E', pts: [[44, -25], [49, -14], [47, -12], [43, -22]] },
];

function buildEarthTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Ocean gradient
  const ocean = ctx.createLinearGradient(0, 0, 0, H);
  ocean.addColorStop(0, '#082745');
  ocean.addColorStop(0.28, '#0D3F6A');
  ocean.addColorStop(0.5, '#126294');
  ocean.addColorStop(0.72, '#0D3F6A');
  ocean.addColorStop(1, '#082745');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, W, H);

  // Soft ocean depth bands
  ctx.fillStyle = 'rgba(80, 180, 220, 0.06)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(W * (0.15 + i * 0.19), H * (0.38 + (i % 2) * 0.22), 240, 70, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Graticule
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 1.5;
  for (let lng = -180; lng <= 180; lng += 15) {
    const x = ((lng + 180) / 360) * W;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // Equator + tropics
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  const eqY = H / 2;
  ctx.beginPath();
  ctx.moveTo(0, eqY);
  ctx.lineTo(W, eqY);
  ctx.stroke();

  // Land polygons
  const project = ([lng, lat]: LL): [number, number] => [((lng + 180) / 360) * W, ((90 - lat) / 180) * H];
  for (const land of LAND) {
    ctx.beginPath();
    land.pts.forEach((pt, i) => {
      const [x, y] = project(pt);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = land.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(6, 28, 44, 0.5)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // Antarctica
  const ant: LL[] = [
    [-180, -67], [-150, -72], [-120, -69], [-90, -75], [-60, -69], [-30, -74], [0, -69], [30, -72], [60, -68],
    [90, -73], [120, -69], [150, -72], [180, -67], [180, -90], [-180, -90],
  ];
  ctx.beginPath();
  ant.forEach((pt, i) => {
    const [x, y] = project(pt);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = '#DCEAF1';
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 28, 44, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Arctic ice cap hint
  const ice = ctx.createLinearGradient(0, 0, 0, H * 0.09);
  ice.addColorStop(0, 'rgba(226, 240, 247, 0.92)');
  ice.addColorStop(1, 'rgba(226, 240, 247, 0)');
  ctx.fillStyle = ice;
  ctx.fillRect(0, 0, W, H * 0.09);
  const iceS = ctx.createLinearGradient(0, H * 0.95, 0, H);
  iceS.addColorStop(0, 'rgba(226, 240, 247, 0)');
  iceS.addColorStop(1, 'rgba(226, 240, 247, 0.85)');
  ctx.fillStyle = iceS;
  ctx.fillRect(0, H * 0.95, W, H * 0.05);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/* ----------------------------- Atmosphere ----------------------------- */

const ATMO_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const ATMO_FRAG = /* glsl */ `
  uniform vec3 glowColor;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float f = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.6);
    gl_FragColor = vec4(glowColor * f * 1.7, f * 0.85);
  }
`;

function Atmosphere() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        uniforms: { glowColor: { value: new THREE.Color('#3FC7FF') } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat} renderOrder={4}>
      <sphereGeometry args={[1.11, 48, 32]} />
    </mesh>
  );
}

/* ----------------------------- City labels ----------------------------- */

function makeCityLabelTexture(name: string, color: string, active: boolean, selected: boolean): { tex: THREE.CanvasTexture; aspect: number } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const font = `800 ${selected ? 40 : 34}px Barlow, Arial, sans-serif`;
  ctx.font = font;
  const textW = Math.ceil(ctx.measureText(name.toUpperCase()).width);
  const padX = 26;
  const h = 72;
  const w = Math.min(512, textW + padX * 2 + 22);
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.font = font;
  c.textBaseline = 'middle';
  // pill background
  c.fillStyle = selected ? 'rgba(10,19,34,0.96)' : 'rgba(8,17,32,0.82)';
  const r = 16;
  c.beginPath();
  c.moveTo(r, 0);
  c.lineTo(w - r, 0);
  c.quadraticCurveTo(w, 0, w, r);
  c.lineTo(w, h - r);
  c.quadraticCurveTo(w, h, w - r, h);
  c.lineTo(r, h);
  c.quadraticCurveTo(0, h, 0, h - r);
  c.lineTo(0, r);
  c.quadraticCurveTo(0, 0, r, 0);
  c.closePath();
  c.fill();
  c.lineWidth = selected ? 6 : 4;
  c.strokeStyle = selected ? color : active ? 'rgba(245,241,230,0.55)' : 'rgba(245,241,230,0.22)';
  c.stroke();
  // dot
  c.fillStyle = color;
  c.globalAlpha = active || selected ? 1 : 0.5;
  c.beginPath();
  c.arc(26, h / 2, 8, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  c.fillStyle = active || selected ? '#F5F1E6' : 'rgba(245,241,230,0.72)';
  c.fillText(name.toUpperCase(), 44, h / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, aspect: w / h };
}

/* ----------------------------- Pins & arcs ----------------------------- */

export interface GlobePin {
  venue: VenueDef;
  color: string;
  active: boolean;
  locked: boolean;
}

interface PinProps {
  pin: GlobePin;
  selected: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  dimmed: boolean;
}

function VenuePin({ pin, selected, onSelect, onHover, dimmed }: PinProps) {
  const { venue, color, active, locked } = pin;
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const pos = useMemo(() => latLngToVec3(venue.lat, venue.lng, 1.006), [venue.lat, venue.lng]);
  const quat = useMemo(() => {
    const n = pos.clone().normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  }, [pos]);
  const label = useMemo(() => makeCityLabelTexture(venue.city, color, active, selected), [venue.city, color, active, selected]);
  useEffect(() => () => label?.tex.dispose(), [label]);

  useFrame(({ clock }) => {
    if (ring.current) {
      const t = (clock.elapsedTime * 0.7 + ((venue.lat * 13 + venue.lng * 7) % 10) / 10) % 1;
      const speed = selected ? 1.6 : active ? 0.85 : 0.45;
      const tt = (clock.elapsedTime * speed + (Math.abs(venue.lat) % 1)) % 1;
      ring.current.scale.setScalar(0.03 + tt * (selected ? 0.085 : 0.055));
      const m = ring.current.material as THREE.MeshBasicMaterial;
      m.opacity = (active || selected ? 0.85 : 0.25) * (1 - tt) * (dimmed ? 0.35 : 1);
      void t;
    }
    if (group.current) {
      const target = selected ? 1.5 : active ? 1.1 : 0.85;
      const s = group.current.scale.x + (target - group.current.scale.x) * 0.15;
      group.current.scale.setScalar(s);
    }
  });

  const bright = active || selected;
  const visualColor = locked && !selected ? '#55657C' : color;
  const labelH = selected ? 0.078 : active ? 0.062 : 0.052;

  return (
    <group position={pos} quaternion={quat}>
      {/* Stem + glowing head */}
      <group ref={group} scale={active ? 1.1 : 0.85}>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.0045, 0.006, 0.06, 6]} />
          <meshBasicMaterial color={visualColor} toneMapped={false} transparent opacity={bright ? 0.95 : 0.5} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <sphereGeometry args={[0.019, 14, 12]} />
          <meshBasicMaterial color={visualColor} toneMapped={false} transparent opacity={bright ? 1 : 0.55} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <sphereGeometry args={[0.034, 14, 12]} />
          <meshBasicMaterial color={visualColor} toneMapped={false} transparent opacity={bright ? 0.22 : 0.08} depthWrite={false} />
        </mesh>
        {selected && (
          <mesh position={[0, 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.05, 0.007, 8, 24]} />
            <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
          </mesh>
        )}
      </group>
      {/* Pulse ring on the surface */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[0.75, 1.0, 28]} />
        <meshBasicMaterial color={visualColor} transparent opacity={0.5} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* City label */}
      {label && (
        <sprite position={[0, selected ? 0.17 : 0.145, 0]} scale={[labelH * label.aspect, labelH, 1]}>
          <spriteMaterial map={label.tex} transparent depthWrite={false} toneMapped={false} opacity={dimmed && !selected ? 0.6 : 1} />
        </sprite>
      )}
      {/* Hit target */}
      <mesh
        position={[0, 0.07, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(venue.id);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onHover(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta < 10) onSelect(venue.id);
        }}
      >
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function TravelArc({ from, to }: { from: { lat: number; lng: number } | null; to: { lat: number; lng: number } | null }) {
  const pulse = useRef<THREE.Mesh>(null);
  const curveData = useMemo(() => {
    if (!from || !to) return null;
    const a = latLngToVec3(from.lat, from.lng, 1);
    const b = latLngToVec3(to.lat, to.lng, 1);
    if (a.distanceTo(b) < 0.02) return null;
    const pts: THREE.Vector3[] = [];
    const segs = 40;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const v = a.clone().lerp(b, t).normalize();
      const lift = 1 + Math.sin(Math.PI * t) * Math.min(0.34, a.angleTo(b) * 0.16 + 0.06);
      pts.push(v.multiplyScalar(lift));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 56, 0.0045, 6, false);
    return { curve, geo };
  }, [from, to]);

  useEffect(() => () => curveData?.geo.dispose(), [curveData]);

  useFrame(({ clock }) => {
    if (pulse.current && curveData) {
      const t = (clock.elapsedTime * 0.45) % 1;
      const p = curveData.curve.getPointAt(t);
      pulse.current.position.copy(p);
    }
  });

  if (!curveData) return null;
  return (
    <group>
      <mesh geometry={curveData.geo}>
        <meshBasicMaterial color="#FFC53D" toneMapped={false} transparent opacity={0.9} />
      </mesh>
      <mesh ref={pulse}>
        <sphereGeometry args={[0.014, 10, 8]} />
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ----------------------------- Scene content ----------------------------- */

interface GlobeContentProps {
  pins: GlobePin[];
  selectedVenueId: string | null;
  home: { lat: number; lng: number } | null;
  hoveredVenueId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  control: GlobeControl;
}

function GlobeContent({ pins, selectedVenueId, home, hoveredVenueId, onSelect, onHover, control }: GlobeContentProps) {
  const group = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const texture = useMemo(() => buildEarthTexture(), []);

  useEffect(() => () => texture?.dispose(), [texture]);

  const earthMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: texture ?? undefined,
        roughness: 0.82,
        metalness: 0.04,
        emissiveMap: texture ?? undefined,
        emissive: new THREE.Color('#6FA8D8'),
        emissiveIntensity: 0.34,
      }),
    [texture],
  );
  useEffect(() => () => earthMat.dispose(), [earthMat]);

  const selected = pins.find((p) => p.venue.id === selectedVenueId) ?? null;
  const homeVec = useMemo(() => (home ? latLngToVec3(home.lat, home.lng, 1.004) : null), [home]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta || 0.016);
    const c = control;
    const g = group.current;
    if (!g) return;
    g.rotation.order = 'YXZ';
    if (c.targetRotY !== null && c.targetRotX !== null && !c.dragging) {
      const k = 1 - Math.exp(-4.6 * dt);
      const dY = Math.atan2(Math.sin(c.targetRotY - c.rotY), Math.cos(c.targetRotY - c.rotY));
      c.rotY += dY * k;
      c.rotX += (c.targetRotX - c.rotX) * k;
      if (Math.abs(dY) < 0.004 && Math.abs(c.targetRotX - c.rotX) < 0.004) {
        c.rotY = c.targetRotY;
        c.rotX = c.targetRotX;
        c.targetRotY = null;
        c.targetRotX = null;
      }
      c.velY = 0;
    } else if (!c.dragging) {
      if (Math.abs(c.velY) > 0.0004) {
        c.rotY += c.velY;
        c.velY *= Math.pow(0.93, dt * 60);
      } else if (!selected) {
        c.rotY += 0.055 * dt;
      }
    }
    c.rotX = clamp(c.rotX, -1.2, 1.2);
    if (c.rotY > Math.PI) c.rotY -= Math.PI * 2;
    if (c.rotY < -Math.PI) c.rotY += Math.PI * 2;
    g.rotation.x = c.rotX;
    g.rotation.y = c.rotY;

    // On portrait / narrow screens, pull the camera back so the whole globe fits the width.
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = Math.max(0.35, size.width / Math.max(1, size.height));
    const fitDist = 1.32 / (Math.tan(THREE.MathUtils.degToRad((cam.fov || 36) / 2)) * aspect);
    const zoomFactor = Math.max(1, fitDist / 4.0);
    c.dist += (c.targetDist - c.dist) * (1 - Math.exp(-8 * dt));
    const effDist = c.dist * zoomFactor;
    // Portrait: lift the globe into the upper part of the screen, clear of the bottom sheet.
    const lift = aspect < 0.95 ? effDist * 0.1 : 0;
    camera.position.set(0, 0.02 - lift, effDist);
    camera.lookAt(0, -lift, 0);
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[2.5, 2.2, 4]} intensity={2.4} color="#FFF6E8" />
      <directionalLight position={[-3, -1, -2]} intensity={0.7} color="#4FA8FF" />

      <group ref={group}>
        <mesh material={earthMat}>
          <sphereGeometry args={[1, 80, 52]} />
        </mesh>
        {homeVec && (
          <group position={homeVec}>
            <mesh>
              <sphereGeometry args={[0.018, 12, 10]} />
              <meshBasicMaterial color="#C6F135" toneMapped={false} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.028, 0.04, 24]} />
              <meshBasicMaterial color="#C6F135" toneMapped={false} transparent opacity={0.7} side={THREE.DoubleSide} />
            </mesh>
          </group>
        )}
        {pins.map((pin) => (
          <VenuePin
            key={pin.venue.id}
            pin={pin}
            selected={pin.venue.id === selectedVenueId}
            onSelect={onSelect}
            onHover={onHover}
            dimmed={hoveredVenueId !== null && hoveredVenueId !== pin.venue.id && pin.venue.id !== selectedVenueId}
          />
        ))}
        <TravelArc from={home} to={selected ? { lat: selected.venue.lat, lng: selected.venue.lng } : null} />
      </group>
      <Atmosphere />
    </>
  );
}

interface GlobeSceneProps {
  pins: GlobePin[];
  selectedVenueId: string | null;
  home: { lat: number; lng: number } | null;
  onSelect: (id: string) => void;
  onHover?: (id: string | null) => void;
  control: GlobeControl;
}

export function GlobeScene({ pins, selectedVenueId, home, onSelect, onHover, control }: GlobeSceneProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  return (
    <Canvas
      dpr={[1, 1.8]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 36, near: 0.1, far: 60, position: [0, 0, 4.8] }}
      style={{ background: 'transparent', touchAction: 'none' }}
      onPointerMissed={() => {
        setHovered(null);
        onHover?.(null);
      }}
    >
      <GlobeContent
        pins={pins}
        selectedVenueId={selectedVenueId}
        home={home}
        hoveredVenueId={hovered}
        onSelect={onSelect}
        onHover={(id) => {
          setHovered(id);
          onHover?.(id);
        }}
        control={control}
      />
    </Canvas>
  );
}
