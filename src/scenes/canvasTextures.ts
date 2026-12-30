import * as THREE from 'three'

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  return [canvas, ctx]
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

export function createNameTagTexture(opts: {
  name: string
  team: string
  lane: number
  isPlayer: boolean
  accent: string
}): THREE.CanvasTexture {
  const W = 640
  const H = 144
  const [canvas, ctx] = makeCanvas(W, H)
  const bg = opts.isPlayer ? '#f6efe2' : 'rgba(7, 19, 31, 0.94)'
  const fg = opts.isPlayer ? '#0a1825' : '#f6efe2'
  const sub = opts.isPlayer ? 'rgba(10, 24, 37, 0.72)' : 'rgba(246, 239, 226, 0.7)'
  const accent = opts.isPlayer ? '#ef6a3a' : opts.accent

  ctx.clearRect(0, 0, W, H)
  roundRect(ctx, 4, 4, W - 8, H - 8, 24)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = opts.isPlayer ? 'rgba(10,24,37,0.25)' : 'rgba(246,239,226,0.3)'
  ctx.stroke()

  // Accent stripe on the left edge, like a bib.
  ctx.save()
  roundRect(ctx, 4, 4, W - 8, H - 8, 24)
  ctx.clip()
  ctx.fillStyle = accent
  ctx.fillRect(4, 4, 12, H - 8)
  ctx.restore()

  ctx.textBaseline = 'middle'
  ctx.fillStyle = fg
  let nameSize = 58
  ctx.font = `700 ${nameSize}px "Barlow Condensed", "Arial Narrow", sans-serif`
  while (ctx.measureText(opts.name).width > 466 && nameSize > 36) {
    nameSize -= 2
    ctx.font = `700 ${nameSize}px "Barlow Condensed", "Arial Narrow", sans-serif`
  }
  ctx.fillText(opts.name, 38, 55)

  ctx.fillStyle = sub
  ctx.font = '600 23px "Manrope", Arial, sans-serif'
  const teamText = opts.isPlayer ? `YOU · ${opts.team}` : opts.team
  ctx.fillText(teamText.length > 28 ? `${teamText.slice(0, 27)}…` : teamText, 40, 106, 456)

  // Lane bib on the right.
  const cx = 584
  const cy = 72
  ctx.beginPath()
  ctx.arc(cx, cy, 34, 0, Math.PI * 2)
  ctx.fillStyle = opts.isPlayer ? 'rgba(10,24,37,0.1)' : 'rgba(246,239,226,0.1)'
  ctx.fill()
  ctx.fillStyle = opts.isPlayer ? '#0a1825' : '#f6efe2'
  ctx.font = '700 42px "Barlow Condensed", "Arial Narrow", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(String(opts.lane + 1), cx, cy + 2)
  ctx.textAlign = 'left'

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export function createCheckerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 256)
  const size = 32
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 2; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f6efe2' : '#0b1a28'
      ctx.fillRect(x * size, y * size, size, size)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.NearestFilter
  return tex
}

export function createBoardTexture(text: string, accent: string, inverted = false): THREE.CanvasTexture {
  const W = 1024
  const H = 144
  const [canvas, ctx] = makeCanvas(W, H)
  ctx.fillStyle = inverted ? accent : '#0b1a28'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = inverted ? '#08141f' : 'rgba(246,239,226,0.16)'
  ctx.fillRect(0, 0, W, 10)
  ctx.fillStyle = inverted ? '#08141f' : accent
  ctx.fillRect(0, H - 12, W, 12)
  ctx.fillStyle = inverted ? '#08141f' : '#f6efe2'
  ctx.font = '700 72px "Barlow Condensed", "Arial Narrow", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, W / 2, H / 2 - 2, W - 80)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createFinishBannerTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const W = 1024
  const H = 280
  const [canvas, ctx] = makeCanvas(W, H)
  ctx.fillStyle = '#08141f'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, 24, H)
  ctx.fillRect(W - 24, 0, 24, H)
  ctx.fillStyle = '#f6efe2'
  ctx.font = '700 138px "Barlow Condensed", "Arial Narrow", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, W / 2, 112, W - 100)
  ctx.fillStyle = accent
  ctx.font = '800 38px "Manrope", Arial, sans-serif'
  ctx.fillText(subtitle.toUpperCase(), W / 2, 220, W - 100)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createMedallionTexture(): THREE.CanvasTexture {
  const S = 512
  const [canvas, ctx] = makeCanvas(S, S)
  ctx.clearRect(0, 0, S, S)
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, 244, 0, Math.PI * 2)
  ctx.fillStyle = '#0b1c2a'
  ctx.fill()
  ctx.lineWidth = 10
  ctx.strokeStyle = 'rgba(246,239,226,0.6)'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, 220, 0, Math.PI * 2)
  ctx.lineWidth = 3
  ctx.strokeStyle = '#ef6a3a'
  ctx.stroke()
  ctx.fillStyle = '#ef6a3a'
  ctx.fillRect(S / 2 - 62, 132, 124, 12)
  ctx.fillStyle = '#f6efe2'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 150px "Barlow Condensed", "Arial Narrow", sans-serif'
  ctx.fillText('STRIDE', S / 2, 244, 390)
  ctx.fillStyle = 'rgba(246,239,226,0.78)'
  ctx.font = '800 38px "Manrope", Arial, sans-serif'
  ctx.fillText('WORLD TOUR', S / 2, 352, 360)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createGlowTexture(): THREE.CanvasTexture {
  const S = 256
  const [canvas, ctx] = makeCanvas(S, S)
  const grad = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  grad.addColorStop(0, 'rgba(255,244,220,1)')
  grad.addColorStop(0.28, 'rgba(255,236,198,0.55)')
  grad.addColorStop(1, 'rgba(255,236,198,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, S, S)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
