import * as THREE from 'three';

/** Canvas-texture helpers for in-world banners, bibs and scoreboards. */

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

export function makeBannerTexture(main: string, sub: string, accent = '#FFC53D'): THREE.CanvasTexture | null {
  const c = makeCanvas(768, 128);
  if (!c) return null;
  const { canvas, ctx } = c;
  ctx.fillStyle = '#1E1712';
  ctx.fillRect(0, 0, 768, 128);
  // Accent stripes at both ends
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(86, 0);
  ctx.lineTo(54, 128);
  ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(768, 0);
  ctx.lineTo(682, 0);
  ctx.lineTo(714, 128);
  ctx.lineTo(768, 128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F7EDD3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(main.toUpperCase(), 384, 54);
  ctx.fillStyle = accent;
  ctx.font = '700 26px Arial, sans-serif';
  ctx.fillText(sub.toUpperCase(), 384, 104);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeScoreboardTexture(title: string, line1: string, line2: string, accent = '#E8552F'): THREE.CanvasTexture | null {
  const c = makeCanvas(768, 384);
  if (!c) return null;
  const { canvas, ctx } = c;
  const grad = ctx.createLinearGradient(0, 0, 768, 384);
  grad.addColorStop(0, '#1E1712');
  grad.addColorStop(1, '#2E2319');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 384);
  // border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 748, 364);
  // top band
  ctx.fillStyle = accent;
  ctx.fillRect(10, 10, 748, 44);
  ctx.fillStyle = '#1E1712';
  ctx.font = '800 28px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROAD TO OLYMPICS · WORLD TOUR', 34, 33);
  // main event
  ctx.fillStyle = '#F7EDD3';
  ctx.textAlign = 'center';
  ctx.font = '900 150px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(title.toUpperCase(), 384, 190);
  // footer lines
  ctx.fillStyle = '#C6F135';
  ctx.font = '700 36px Arial, sans-serif';
  ctx.fillText(line1.toUpperCase(), 384, 300);
  ctx.fillStyle = 'rgba(245,241,230,0.7)';
  ctx.font = '600 26px Arial, sans-serif';
  ctx.fillText(line2.toUpperCase(), 384, 344);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let chevronTex: THREE.CanvasTexture | null = null;

/** Glowing double chevron pointing "down" the canvas (mapped to +Z in world). */
export function getChevronTexture(): THREE.CanvasTexture | null {
  if (chevronTex) return chevronTex;
  const c = makeCanvas(128, 128);
  if (!c) return null;
  const { canvas, ctx } = c;
  ctx.clearRect(0, 0, 128, 128);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  const draw = (offsetY: number, alpha: number) => {
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(22, 28 + offsetY);
    ctx.lineTo(64, 70 + offsetY);
    ctx.lineTo(106, 28 + offsetY);
    ctx.stroke();
  };
  draw(0, 0.95);
  draw(36, 0.55);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  chevronTex = tex;
  return tex;
}
