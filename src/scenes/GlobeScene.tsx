import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { VenueDef } from '../types';
import { clamp, mulberry32 } from '../utils/hash';
import { GLBoundary, GLFallback, useGLGuard } from '../ui/webgl';

/* ----------------------------- Projection math ----------------------------- */

export function latLngToVec3(lat: number, lng: number, r = 1): THREE.Vector3 {
  const phi = ((lng + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) / 180) * Math.PI;
  return new THREE.Vector3(-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta));
}

export const GLOBE_MIN_DIST = 2.5;
export const GLOBE_MAX_DIST = 6.4;

export interface GlobeControl {
  rotX: number;
  rotY: number;
  targetRotX: number | null;
  targetRotY: number | null;
  dist: number;
  targetDist: number;
  velX: number;
  velY: number;
  dragging: boolean;
}

export function createGlobeControl(): GlobeControl {
  return {
    rotX: 0.3,
    rotY: -0.8,
    targetRotX: null,
    targetRotY: null,
    dist: 4.0,
    targetDist: 4.0,
    velX: 0,
    velY: 0,
    dragging: false,
  };
}

export function resetGlobe(ctrl: GlobeControl, home?: { lat: number; lng: number } | null): void {
  if (home) {
    // Pull back far enough that the meet list and detail cards stay clear of the globe.
    focusGlobeOn(ctrl, home.lat, home.lng, 5.0);
  } else {
    ctrl.targetRotX = 0.3;
    ctrl.targetRotY = -0.8;
    ctrl.targetDist = 5.0;
  }
  ctrl.velX = 0;
  ctrl.velY = 0;
  ctrl.dragging = false;
}

function wrapAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function focusGlobeOn(ctrl: GlobeControl, lat: number, lng: number, dist = 3.9): void {
  const v = latLngToVec3(lat, lng, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(v, new THREE.Vector3(0, 0, 1));
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  ctrl.targetRotX = clamp(e.x, -1.25, 1.25);
  ctrl.targetRotY = wrapAngle(e.y);
  ctrl.targetDist = clamp(dist, GLOBE_MIN_DIST, GLOBE_MAX_DIST);
  ctrl.velX = 0;
  ctrl.velY = 0;
}

/** Multiply the zoom target (keeps smooth easing). */
export function zoomGlobe(ctrl: GlobeControl, factor: number): void {
  ctrl.targetDist = clamp(ctrl.targetDist * factor, GLOBE_MIN_DIST, GLOBE_MAX_DIST);
}

/** Step the globe with the keyboard or on-screen rotate buttons. */
export function nudgeGlobe(ctrl: GlobeControl, dYaw: number, dPitch: number): void {
  ctrl.targetRotX = null;
  ctrl.targetRotY = null;
  ctrl.rotY = wrapAngle(ctrl.rotY + dYaw);
  ctrl.rotX = clamp(ctrl.rotX + dPitch, -1.25, 1.25);
  ctrl.velX = 0;
  ctrl.velY = 0;
}

/* ----------------------------- Earth textures ----------------------------- */

type LL = [number, number];
type Ctx2D = CanvasRenderingContext2D;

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
  { color: '#8FAE62', pts: [[-24, 64], [-14, 65], [-15, 67], [-22, 66.5]] },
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
  { color: '#4BA873', pts: [[-8, 50], [-4, 52], [-5, 58], [-9, 57], [-9, 52]] },
  { color: '#45A36D', pts: [[-6, 50], [-1, 51], [1, 56], [-3, 58], [-6, 56]] },
  {
    color: '#48A56E',
    pts: [
      [-17, 15], [-10, 28], [0, 34], [10, 37], [20, 32], [32, 31], [38, 20], [43, 12], [51, 11], [42, -2],
      [40, -15], [35, -25], [27, -34], [18, -34], [12, -18], [9, -2], [2, 5], [-8, 4], [-14, 10],
    ],
  },
  { color: '#4BA873', pts: [[44, -16], [48, -13], [50, -19], [47, -25], [44, -22]] },
  {
    color: '#3E9B67',
    pts: [
      [28, 41], [42, 48], [48, 55], [60, 68], [75, 72], [100, 76], [130, 72], [160, 68], [178, 65], [172, 60],
      [155, 58], [142, 52], [135, 44], [127, 38], [122, 30], [112, 22], [105, 10], [100, 4], [98, 15], [90, 22],
      [80, 12], [73, 18], [68, 24], [60, 26], [50, 30], [45, 38], [40, 42],
    ],
  },
  { color: '#43A06B', pts: [[130, 31], [135, 34], [140, 36], [142, 41], [145, 44], [141, 42], [137, 37], [132, 34]] },
  { color: '#3E9B67', pts: [[130, 32], [136, 35], [141, 40], [145, 44], [141, 38], [136, 34], [131, 31]] },
  { color: '#4BA873', pts: [[96, 5], [105, -6], [118, -8], [130, -4], [140, -6], [133, -1], [118, 0], [105, 1]] },
  { color: '#4BA873', pts: [[119, 15], [122, 18], [126, 16], [125, 10], [121, 9]] },
  {
    color: '#8FAE62',
    pts: [
      [114, -22], [122, -18], [132, -12], [142, -11], [148, -20], [153, -28], [150, -38], [141, -38],
      [132, -32], [118, -34], [113, -28],
    ],
  },
  { color: '#4BA873', pts: [[167, -46], [172, -42], [176, -38], [173, -36], [169, -42]] },
  { color: '#4BA873', pts: [[172, -41], [176, -39], [178, -37], [175, -35], [172, -38]] },
  { color: '#48A56E', pts: [[44, -25], [49, -14], [47, -12], [43, -22]] },
  { color: '#45A36D', pts: [[-85, 22], [-78, 20], [-74, 20], [-79, 23]] },
  { color: '#3E9B67', pts: [[79, 8], [82, 7], [81, 6], [79, 6]] },
  { color: '#45A36D', pts: [[119, -5], [121, -1], [125, 1], [124, -4], [120, -6]] },
];

const ANTARCTICA: LL[] = [
  [-180, -67], [-150, -72], [-120, -69], [-90, -75], [-60, -69], [-30, -74], [0, -69], [30, -72], [60, -68],
  [90, -73], [120, -69], [150, -72], [180, -67], [180, -90], [-180, -90],
];

function polyPath(ctx: Ctx2D, pts: LL[], W: number, H: number): void {
  ctx.beginPath();
  pts.forEach(([lng, lat], i) => {
    const x = ((lng + 180) / 360) * W;
    const y = ((90 - lat) / 180) * H;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function polyBounds(pts: LL[], W: number, H: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [lng, lat] of pts) {
    const x = ((lng + 180) / 360) * W;
    const y = ((90 - lat) / 180) * H;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

function buildEarthTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null {
  if (typeof document === 'undefined') return null;
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // ---- Ocean ----
  const ocean = ctx.createLinearGradient(0, 0, 0, H);
  ocean.addColorStop(0, '#0B2E2B');
  ocean.addColorStop(0.26, '#124A44');
  ocean.addColorStop(0.5, '#1C6F63');
  ocean.addColorStop(0.74, '#124A44');
  ocean.addColorStop(1, '#0B2E2B');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(120, 220, 200, 0.07)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(W * (0.1 + i * 0.135), H * (0.34 + (i % 2) * 0.28), 300, 80, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Graticule ----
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
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 2;
  for (const lat of [0, 23.5, -23.5]) {
    const y = ((90 - lat) / 180) * H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // ---- Land: base colour, shaded terrain pads clipped to the coast, then coast line ----
  for (const land of LAND) {
    polyPath(ctx, land.pts, W, H);
    ctx.fillStyle = land.color;
    ctx.fill();
    const b = polyBounds(land.pts, W, H);
    const rng = mulberry32(Math.abs(Math.round(land.pts[0][0] * 131 + land.pts[0][1] * 37 + land.pts.length * 17)));
    ctx.save();
    polyPath(ctx, land.pts, W, H);
    ctx.clip();
    const pads = 16;
    for (let i = 0; i < pads; i++) {
      const cx = b.minX + rng() * (b.maxX - b.minX);
      const cy = b.minY + rng() * (b.maxY - b.minY);
      const r = 18 + rng() * Math.max(24, Math.min(90, (b.maxX - b.minX) * 0.22));
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      const dark = rng() > 0.42;
      g.addColorStop(0, dark ? 'rgba(18, 74, 48, 0.36)' : 'rgba(228, 208, 146, 0.24)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // bright sunlit rim on the equator-facing side of larger land masses
    const rim = ctx.createLinearGradient(b.minX, b.minY, b.maxX, b.maxY);
    rim.addColorStop(0, 'rgba(255,255,255,0.10)');
    rim.addColorStop(0.5, 'rgba(255,255,255,0)');
    rim.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = rim;
    ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
    ctx.restore();
    polyPath(ctx, land.pts, W, H);
    ctx.strokeStyle = 'rgba(6, 30, 42, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // ---- Antarctica + ice caps ----
  polyPath(ctx, ANTARCTICA, W, H);
  ctx.fillStyle = '#DCEAF1';
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 28, 44, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const ice = ctx.createLinearGradient(0, 0, 0, H * 0.09);
  ice.addColorStop(0, 'rgba(226, 240, 247, 0.94)');
  ice.addColorStop(1, 'rgba(226, 240, 247, 0)');
  ctx.fillStyle = ice;
  ctx.fillRect(0, 0, W, H * 0.09);
  const iceS = ctx.createLinearGradient(0, H * 0.95, 0, H);
  iceS.addColorStop(0, 'rgba(226, 240, 247, 0)');
  iceS.addColorStop(1, 'rgba(226, 240, 247, 0.85)');
  ctx.fillStyle = iceS;
  ctx.fillRect(0, H * 0.95, W, H * 0.05);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = THREE.RepeatWrapping;

  // ---- Bump map (grayscale height) ----
  const BW = 1024;
  const BH = 512;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = BW;
  bCanvas.height = BH;
  const bctx = bCanvas.getContext('2d');
  let bump: THREE.CanvasTexture;
  if (bctx) {
    bctx.fillStyle = '#050505';
    bctx.fillRect(0, 0, BW, BH);
    for (const land of LAND) {
      polyPath(bctx, land.pts, BW, BH);
      bctx.fillStyle = '#9a9a9a';
      bctx.fill();
      const b = polyBounds(land.pts, BW, BH);
      const rng = mulberry32(Math.abs(Math.round(land.pts[0][0] * 53 + land.pts[0][1] * 91 + 7)));
      bctx.save();
      polyPath(bctx, land.pts, BW, BH);
      bctx.clip();
      for (let i = 0; i < 14; i++) {
        const cx = b.minX + rng() * (b.maxX - b.minX);
        const cy = b.minY + rng() * (b.maxY - b.minY);
        const r = 12 + rng() * Math.max(14, Math.min(48, (b.maxX - b.minX) * 0.2));
        const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rng() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)');
        g.addColorStop(1, 'rgba(128,128,128,0)');
        bctx.fillStyle = g;
        bctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      bctx.restore();
    }
    polyPath(bctx, ANTARCTICA, BW, BH);
    bctx.fillStyle = '#e2e2e2';
    bctx.fill();
    bump = new THREE.CanvasTexture(bCanvas);
    bump.anisotropy = 4;
    bump.wrapS = THREE.RepeatWrapping;
  } else {
    bump = new THREE.CanvasTexture(canvas);
  }

  return { map, bump };
}

function buildCloudTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const rng = mulberry32(41721);
  const blob = (x: number, y: number, rx: number, ry: number, a: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(255,255,255,${a * 0.55})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const bands = [-54, -38, -22, -8, 6, 20, 36, 52];
  for (const lat of bands) {
    const cy = ((90 - lat) / 180) * H;
    const clusters = 8;
    for (let i = 0; i < clusters; i++) {
      const cx = 40 + rng() * (W - 80);
      const yJit = (rng() - 0.5) * 24;
      const baseR = 14 + rng() * 22;
      const parts = 5 + Math.floor(rng() * 5);
      const alphaBase = 0.15 + rng() * 0.12;
      for (let k = 0; k < parts; k++) {
        const ox = (rng() - 0.5) * baseR * 4.4;
        const oy = (rng() - 0.5) * baseR * 1.15;
        blob(cx + ox, cy + yJit + oy, baseR * (0.7 + rng() * 0.9), baseR * (0.4 + rng() * 0.38), alphaBase);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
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
        uniforms: { glowColor: { value: new THREE.Color('#45D6C4') } },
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
  const font = `800 ${selected ? 42 : 36}px "Pixelify Sans", Arial, sans-serif`;
  ctx.font = font;
  const textW = Math.ceil(ctx.measureText(name.toUpperCase()).width);
  const padX = 24;
  const h = 72;
  const w = Math.min(512, textW + padX * 2 + 22);
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.font = font;
  c.textBaseline = 'middle';
  c.fillStyle = selected ? 'rgba(10,19,34,0.97)' : 'rgba(8,17,32,0.86)';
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
  c.lineWidth = selected ? 7 : 4;
  c.strokeStyle = selected ? color : active ? 'rgba(245,241,230,0.6)' : 'rgba(245,241,230,0.24)';
  c.stroke();
  c.fillStyle = color;
  c.globalAlpha = active || selected ? 1 : 0.55;
  c.beginPath();
  c.arc(24, h / 2, 8, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  c.fillStyle = active || selected ? '#F7EDD3' : 'rgba(245,241,230,0.72)';
  c.fillText(name.toUpperCase(), 42, h / 2 + 2);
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
  hovered: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  dimmed: boolean;
}

function VenuePin({ pin, selected, hovered, onSelect, onHover, dimmed }: PinProps) {
  const { venue, color, active, locked } = pin;
  const group = useRef<THREE.Group>(null);
  const toggle = useRef<THREE.Group>(null);
  const front = useRef(true);
  const ring = useRef<THREE.Mesh>(null);
  const worldPos = useMemo(() => new THREE.Vector3(), []);
  const camDir = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => latLngToVec3(venue.lat, venue.lng, 1.006), [venue.lat, venue.lng]);
  const quat = useMemo(() => {
    const n = pos.clone().normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  }, [pos]);
  const label = useMemo(() => makeCityLabelTexture(venue.city, color, active, selected || hovered), [venue.city, color, active, selected, hovered]);
  useEffect(() => () => label?.tex.dispose(), [label]);

  useFrame(({ clock, camera }) => {
    // Hide pins on the far side of the globe so they cannot be hovered or clicked through the Earth.
    if (group.current && toggle.current) {
      group.current.getWorldPosition(worldPos);
      camDir.copy(camera.position).sub(worldPos);
      const facing = worldPos.normalize().dot(camDir.normalize());
      const visible = facing > 0.48;
      if (visible !== front.current) {
        front.current = visible;
        toggle.current.visible = visible;
      }
    }
    if (ring.current) {
      const speed = selected ? 1.5 : active ? 0.85 : 0.42;
      const tt = (clock.elapsedTime * speed + (Math.abs(venue.lat) % 1)) % 1;
      ring.current.scale.setScalar(0.03 + tt * (selected ? 0.095 : hovered ? 0.075 : 0.055));
      const m = ring.current.material as THREE.MeshBasicMaterial;
      m.opacity = (active || selected ? 0.85 : 0.25) * (1 - tt) * (dimmed ? 0.35 : 1);
    }
    if (group.current) {
      const target = selected ? 1.55 : active || hovered ? 1.15 : 0.85;
      const s = group.current.scale.x + (target - group.current.scale.x) * 0.16;
      group.current.scale.setScalar(s);
    }
  });

  const bright = active || selected || hovered;
  const visualColor = locked && !selected ? '#7A6A58' : color;
  const labelH = selected ? 0.085 : active || hovered ? 0.068 : 0.056;

  const select = (e: { stopPropagation: () => void; delta: number }) => {
    e.stopPropagation();
    if (!front.current) return;
    if (e.delta < 8) onSelect(venue.id);
  };

  return (
    <group ref={toggle} position={pos} quaternion={quat}>
      {/* Stem + glowing head */}
      <group ref={group} scale={active ? 1.1 : 0.85}>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.0045, 0.006, 0.06, 6]} />
          <meshBasicMaterial color={visualColor} toneMapped={false} transparent opacity={bright ? 0.95 : 0.5} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <sphereGeometry args={[0.02, 14, 12]} />
          <meshBasicMaterial color={visualColor} toneMapped={false} transparent opacity={bright ? 1 : 0.55} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <sphereGeometry args={[0.036, 14, 12]} />
          <meshBasicMaterial color={visualColor} toneMapped={false} transparent opacity={bright ? 0.24 : 0.08} depthWrite={false} />
        </mesh>
        {selected && (
          <>
            <mesh position={[0, 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.05, 0.007, 8, 24]} />
              <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.17, 0]}>
              <cylinderGeometry args={[0.002, 0.007, 0.16, 8, 1, true]} />
              <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.45} depthWrite={false} />
            </mesh>
          </>
        )}
      </group>
      {/* Pulse ring on the surface */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[0.75, 1.0, 28]} />
        <meshBasicMaterial color={visualColor} transparent opacity={0.5} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* City label (also clickable) */}
      {label && (
        <sprite
          position={[0, selected ? 0.19 : 0.155, 0]}
          scale={[labelH * label.aspect, labelH, 1]}
          onClick={select}
          onPointerOver={(e) => {
            e.stopPropagation();
            if (front.current) onHover(venue.id);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            onHover(null);
          }}
        >
          <spriteMaterial map={label.tex} transparent depthWrite={false} toneMapped={false} opacity={dimmed && !selected ? 0.55 : 1} />
        </sprite>
      )}
      {/* Hit target */}
      <mesh
        position={[0, 0.07, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (front.current) onHover(venue.id);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onHover(null);
        }}
        onClick={select}
      >
        <sphereGeometry args={[0.085, 10, 8]} />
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
      pulse.current.position.copy(curveData.curve.getPointAt(t));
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
  const cloudRef = useRef<THREE.Mesh>(null);
  const { camera, size } = useThree();
  const textures = useMemo(() => buildEarthTextures(), []);
  const cloudTex = useMemo(() => buildCloudTexture(), []);
  const homeLabel = useMemo(() => makeCityLabelTexture('Home', '#C6F135', true, false), []);

  useEffect(
    () => () => {
      textures?.map.dispose();
      textures?.bump.dispose();
      cloudTex?.dispose();
      homeLabel?.tex.dispose();
    },
    [textures, cloudTex, homeLabel],
  );

  const earthMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures?.map,
        bumpMap: textures?.bump,
        bumpScale: 0.032,
        roughness: 0.72,
        metalness: 0.04,
        emissiveMap: textures?.map,
        emissive: new THREE.Color('#8A5A3A'),
        emissiveIntensity: 0.2,
      }),
    [textures],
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
      const k = 1 - Math.exp(-5 * dt);
      const dY = Math.atan2(Math.sin(c.targetRotY - c.rotY), Math.cos(c.targetRotY - c.rotY));
      c.rotY += dY * k;
      c.rotX += (c.targetRotX - c.rotX) * k;
      if (Math.abs(dY) < 0.003 && Math.abs(c.targetRotX - c.rotX) < 0.003) {
        c.rotY = wrapAngle(c.targetRotY);
        c.rotX = c.targetRotX;
        c.targetRotY = null;
        c.targetRotX = null;
      }
      c.velX = 0;
      c.velY = 0;
    } else if (!c.dragging) {
      if (Math.abs(c.velY) > 0.0002 || Math.abs(c.velX) > 0.0002) {
        c.rotY += c.velY;
        c.rotX = clamp(c.rotX + c.velX, -1.25, 1.25);
        const friction = Math.pow(0.94, dt * 60);
        c.velY *= friction;
        c.velX *= friction;
      } else if (!selected) {
        c.rotY += 0.05 * dt;
      }
    }
    c.rotX = clamp(c.rotX, -1.25, 1.25);
    c.rotY = wrapAngle(c.rotY);
    g.rotation.x = c.rotX;
    g.rotation.y = c.rotY;
    if (cloudRef.current) cloudRef.current.rotation.y += dt * 0.015;

    // Ease the camera distance, fitting the globe to narrow/portrait screens.
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = Math.max(0.35, size.width / Math.max(1, size.height));
    const fitDist = 1.45 / (Math.tan(THREE.MathUtils.degToRad((cam.fov || 36) / 2)) * aspect);
    const zoomFactor = Math.max(1, fitDist / 4.0);
    c.dist += (c.targetDist - c.dist) * (1 - Math.exp(-8 * dt));
    const effDist = c.dist * zoomFactor;
    // Portrait: lift the globe into the upper part of the screen, clear of the bottom sheet.
    const lift = aspect < 0.95 ? effDist * 0.16 : 0;
    camera.position.set(0, 0.02 - lift, effDist);
    camera.lookAt(0, -lift, 0);
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[2.5, 2.2, 4]} intensity={2.35} color="#FFF6E8" />
      <directionalLight position={[-3, -1, -2]} intensity={0.8} color="#FFD9A8" />

      <group ref={group}>
        <mesh material={earthMat}>
          <sphereGeometry args={[1, 80, 52]} />
        </mesh>
        {cloudTex && (
          <mesh ref={cloudRef} rotation={[0, 0, 0.12]}>
            <sphereGeometry args={[1.012, 64, 44]} />
            <meshStandardMaterial map={cloudTex} transparent opacity={0.55} depthWrite={false} roughness={1} metalness={0} />
          </mesh>
        )}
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
            {homeLabel && (
              <sprite position={[0, 0.062, 0]} scale={[0.05 * homeLabel.aspect, 0.05, 1]}>
                <spriteMaterial map={homeLabel.tex} transparent depthWrite={false} toneMapped={false} />
              </sprite>
            )}
          </group>
        )}
        {pins.map((pin) => (
          <VenuePin
            key={pin.venue.id}
            pin={pin}
            selected={pin.venue.id === selectedVenueId}
            hovered={pin.venue.id === hoveredVenueId}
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
  const guard = useGLGuard();
  return (
    <>
      <GLBoundary resetKey={guard.key} onError={guard.onError}>
        <Canvas
          key={guard.key}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          camera={{ fov: 36, near: 0.1, far: 60, position: [0, 0, 4.8] }}
          style={{ background: 'transparent', touchAction: 'none' }}
          onCreated={guard.onCreated}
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
      </GLBoundary>
      {guard.lost && (
        <GLFallback
          compact
          zClass="z-30"
          title="Globe view interrupted"
          message="The browser lost the graphics connection (WebGL context lost). Restore the globe to pick a venue again."
          onRestore={guard.restore}
        />
      )}
    </>
  );
}
