// About → Experience transition engine (browser only). The portrait dissolves into sand along a soft,
// wind-driven front; minimal birds condense out of the darkest sand, gather into a murmuration, then
// one bird per month glides into its uptime bar. Everything is a function of two scroll values (pin,
// land) plus the clock, so scrolling back up plays it in reverse.

export interface Rect { x: number; y: number; w: number; h: number }
export interface Target extends Rect { live: boolean }
export interface Frame {
  time: number
  vw: number
  vh: number
  /** 0 → 1 while About is pinned */
  pin: number
  /** 0 → 1 as the uptime card rises into place */
  land: number
  /** The portrait, in viewport coordinates */
  portrait: Rect
  /** Centre of the murmuration, in viewport coordinates */
  center: { x: number; y: number }
  /** One target per month (the bar owned by that month), in viewport coordinates */
  targets: Target[]
  ink: string
  up: string
}

export const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeIn = (t: number) => t * t * t
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeBack = (t: number) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2)
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const rnd = (k: number) => hash(k * 1.37, k * 0.71 + 3.1)
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fbm = (x: number, y: number) => vnoise(x, y) * 0.55 + vnoise(x * 2.03, y * 2.03) * 0.3 + vnoise(x * 4.1, y * 4.1) * 0.15
type Point = { x: number; y: number }
const bez = (a: Point, c: Point, b: Point, t: number): Point => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
})

/** Wind the sand and birds leave on: up and to the left */
const WIND = (() => { const x = -0.86, y = -0.5, l = Math.hypot(x, y); return { x: x / l, y: y / l } })()
/** Pin window in which the photo comes apart */
export const ERODE_FROM = 0.04
const ERODE_TO = 0.62
/** Width of the soft edge, in threshold units */
const BAND = 0.028
/** Mask cell size, CSS px (smoothed when scaled up, so the edge stays soft) */
const MS = 4
/** When month k starts and finishes its landing, in `land` units. The last touchdown squash
 *  (b → b + 0.04) ends at 0.97, so nothing is still moving when the scroll stops at land = 1 */
export const landWindow = (k: number, total: number) => { const a = (k / Math.max(total - 1, 1)) * 0.71; return [a, a + 0.22] as const }

interface Bird {
  rx: number; ry: number; pD: number; r: number; size: number; rate: number; phase: number
  orbitR: number; orbitA: number; orbitSpeed: number; lift: number; bank: number; px: number | null; month: number | null
}

// A minimal bird: two curved wings and a small body. flap runs -1..1 (wings up when positive)
function drawBird(ctx: CanvasRenderingContext2D, s: number, flap: number) {
  const ty = -flap * 0.62 * s, mid = -flap * 0.16 * s
  ctx.beginPath()
  ctx.moveTo(0, 0.06 * s)
  ctx.quadraticCurveTo(-0.38 * s, mid - 0.08 * s, -s, ty)
  ctx.quadraticCurveTo(-0.42 * s, mid + 0.16 * s, 0, 0.26 * s)
  ctx.quadraticCurveTo(0.42 * s, mid + 0.16 * s, s, ty)
  ctx.quadraticCurveTo(0.38 * s, mid - 0.08 * s, 0, 0.06 * s)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(0, 0.16 * s, 0.07 * s, 0.16 * s, 0, 0, Math.PI * 2)
  ctx.fill()
}

export class CrowScatter {
  private gray: HTMLCanvasElement | null = null
  private photo = document.createElement('canvas')
  private mask = document.createElement('canvas')
  private maskCtx: CanvasRenderingContext2D | null = null
  private maskData: ImageData | null = null
  private maskT = new Float32Array(0)
  /** rx, ry, threshold, random, grey bucket */
  private grains = new Float32Array(0)
  private birds: Bird[] = []
  private key = ''
  private buckets = Array.from({ length: 8 }, (_, i) => { const v = Math.round(((i + 0.5) / 8) * 255); return `rgb(${v},${v},${v})` })

  constructor(private img: HTMLImageElement) {}

  // Keeps moving after the photo is gone, so the last grains finish their flight instead of freezing
  private front = (pin: number) => seg(pin, ERODE_FROM, ERODE_TO) * (1 + BAND) + Math.max(0, pin - ERODE_TO) * 3
  private leaveAt = (t: number) => ERODE_FROM + (t / (1 + BAND)) * (ERODE_TO - ERODE_FROM)

  /** Builds sand, mask and birds for a portrait size and month count; cheap when nothing changed */
  prepare(pw: number, ph: number, dpr: number, total: number, small: boolean) {
    const key = `${Math.round(pw)}x${Math.round(ph)}@${dpr}/${total}/${small}`
    if (key === this.key || !this.img.complete || !this.img.naturalWidth || pw < 2 || ph < 2) return
    this.key = key

    // Grey portrait at the page's crop (object-cover, 50% 30%), contrast 1.05
    const gw = Math.round(pw * dpr), gh = Math.round(ph * dpr)
    const gray = document.createElement('canvas')
    gray.width = gw; gray.height = gh
    const g = gray.getContext('2d', { willReadFrequently: true })
    if (!g) return
    const ia = this.img.naturalWidth / this.img.naturalHeight, ba = pw / ph
    let dw: number, dh: number
    if (ia < ba) { dw = gw; dh = gw / ia } else { dh = gh; dw = gh * ia }
    g.drawImage(this.img, (gw - dw) * 0.5, (gh - dh) * 0.3, dw, dh)
    const data = g.getImageData(0, 0, gw, gh), px = data.data
    for (let i = 0; i < px.length; i += 4) {
      const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]
      px[i] = px[i + 1] = px[i + 2] = Math.max(0, Math.min(255, (l - 128) * 1.05 + 128))
    }
    g.putImageData(data, 0, 0)
    this.gray = gray
    this.photo.width = gw; this.photo.height = gh
    const lumAt = (x: number, y: number) => px[(Math.min(gh - 1, Math.round(y * dpr)) * gw + Math.min(gw - 1, Math.round(x * dpr))) * 4] / 255

    // Threshold field: the up-wind side goes first, broken up by soft noise
    const corners = [[0, 0], [pw, 0], [0, ph], [pw, ph]].map(([x, y]) => x * WIND.x + y * WIND.y)
    const lo = Math.min(...corners), hi = Math.max(...corners)
    const thr = (x: number, y: number) => clamp01((1 - ((x * WIND.x + y * WIND.y) - lo) / (hi - lo)) * 0.78 + fbm(x / 70, y / 70) * 0.34 - 0.06)

    const mw = Math.ceil(pw / MS), mh = Math.ceil(ph / MS)
    this.mask.width = mw; this.mask.height = mh
    this.maskCtx = this.mask.getContext('2d')
    this.maskData = this.maskCtx?.createImageData(mw, mh) ?? null
    this.maskT = new Float32Array(mw * mh)
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) this.maskT[y * mw + x] = thr((x + 0.5) * MS, (y + 0.5) * MS)

    // Sand: one grain per few px, coloured from the photo; most of the pale background is skipped
    const sp = small ? 3.4 : 2.4
    const out: number[] = []
    const dark: { rx: number; ry: number; t: number }[] = []
    for (let y = sp / 2; y < ph; y += sp) for (let x = sp / 2; x < pw; x += sp) {
      const lum = lumAt(x, y)
      if (lum > 0.9 && hash(x, y) < 0.75) continue
      const rx = x + (hash(x * 3.1, y * 1.7) - 0.5) * sp, ry = y + (hash(x * 0.9, y * 2.3) - 0.5) * sp
      const t = thr(rx, ry)
      out.push(rx, ry, t, hash(x * 1.3, y * 0.7), Math.min(7, Math.floor(lum * 8)))
      if (lum < 0.28) dark.push({ rx, ry, t })
    }
    this.grains = Float32Array.from(out)

    // Birds condense from the darkest sand, spread across the whole break-up
    dark.sort((a, b) => a.t - b.t)
    const count = Math.min(dark.length, Math.max(total + 20, small ? 120 : 220))
    const step = dark.length / Math.max(count, 1)
    this.birds = Array.from({ length: count }, (_, i) => {
      const src = dark[Math.min(dark.length - 1, Math.floor(i * step + step * rnd(i + 3)))]
      const r = rnd(i + 11)
      return {
        rx: src.rx, ry: src.ry, pD: this.leaveAt(src.t), r,
        size: (small ? 6 : 7) + r * 7, rate: 0.011 + rnd(i + 13) * 0.006, phase: rnd(i + 17) * 6.28,
        orbitR: 0.25 + Math.sqrt(rnd(i + 19)) * 0.75, orbitA: rnd(i + 23) * 6.28, orbitSpeed: 0.00055 * (0.7 + rnd(i + 29) * 0.6),
        lift: 0.1 + rnd(i + 31) * 0.12, bank: 0, px: null, month: null,
      }
    })
    const mstep = this.birds.length / total
    for (let m = 0; m < total; m++) {
      const b = this.birds[Math.min(this.birds.length - 1, Math.floor(m * mstep + mstep / 2))]
      if (b && b.month === null) b.month = m
    }
  }

  get ready() { return this.gray !== null && this.birds.length > 0 }

  private orbit(f: Frame, b: Bird): Point {
    const a = b.orbitA + f.time * b.orbitSpeed + (f.pin + f.land) * 5, tt = f.time * 0.001
    const r = b.orbitR * (1 + 0.22 * Math.sin(a * 3 + tt * 1.3) + 0.12 * Math.sin(a * 5 - tt * 0.7 + b.orbitR * 4))
    const rx = f.vw < 700 ? 0.42 : 0.31
    return {
      x: f.center.x + Math.sin(tt * 0.6) * f.vw * 0.04 + Math.cos(a) * f.vw * rx * r,
      y: f.center.y + Math.sin(a) * f.vh * 0.13 * r + Math.sin(a * 2 + tt) * 24 * b.orbitR + Math.cos(tt * 0.8 + b.orbitR * 6) * 10,
    }
  }

  /** Draws one frame. Returns, per month, how far its bird has landed (0..1) and its touchdown squash (0..1) */
  draw(ctx: CanvasRenderingContext2D, f: Frame) {
    const total = f.targets.length
    const landAt = new Float32Array(total), squash = new Float32Array(total)
    for (let k = 0; k < total; k++) {
      const [a, b] = landWindow(k, total)
      landAt[k] = seg(f.land, a, b)
      squash[k] = seg(f.land, b, b + 0.04)
    }
    if (!this.ready || !this.gray || f.pin < ERODE_FROM) return { landAt, squash }
    const pr = f.portrait, fr = this.front(f.pin)

    // 1. What is left of the photo, behind a soft-edged mask that follows the front
    if (fr < 1 + BAND && this.maskCtx && this.maskData) {
      const md = this.maskData.data, mT = this.maskT
      for (let i = 0; i < mT.length; i++) md[i * 4 + 3] = 255 * smooth(fr, fr + BAND, mT[i])
      this.maskCtx.putImageData(this.maskData, 0, 0)
      const pc = this.photo.getContext('2d')
      if (pc) {
        pc.globalCompositeOperation = 'source-over'
        pc.clearRect(0, 0, this.photo.width, this.photo.height)
        pc.drawImage(this.gray, 0, 0)
        pc.globalCompositeOperation = 'destination-in'
        pc.imageSmoothingEnabled = true
        pc.imageSmoothingQuality = 'high'
        pc.drawImage(this.mask, 0, 0, this.photo.width, this.photo.height)
        ctx.save()
        ctx.beginPath(); ctx.roundRect(pr.x, pr.y, pr.w, pr.h, 4); ctx.clip()
        ctx.drawImage(this.photo, pr.x, pr.y, pr.w, pr.h)
        ctx.restore()
      }
    }

    // 2. Sand: grains leave as the front passes, speed up downwind, curl, shrink and fade.
    //    Batched by grey and fade level, so there are only a few fill calls per frame
    const batches = new Map<number, number[]>()
    const gr = this.grains
    for (let i = 0; i < gr.length; i += 5) {
      const t = gr[i + 2], r = gr[i + 3]
      if (fr < t + BAND * 0.5) continue
      const life = (fr - t - BAND * 0.5) / (0.2 + r * 0.12)
      if (life >= 1) continue
      const d = Math.pow(life, 1.6) * (140 + r * 320)
      const curl = (Math.sin(life * 5 + r * 20) * 34 + (r - 0.5) * 40) * life
      const x = pr.x + gr[i] + WIND.x * d - WIND.y * curl
      const y = pr.y + gr[i + 1] + WIND.y * d + WIND.x * curl - life * 26
      const a = Math.min(3, Math.floor((1 - smooth(0.45, 1, life)) * 4))
      if (a <= 0) continue
      const key = gr[i + 4] * 4 + a
      let list = batches.get(key)
      if (!list) batches.set(key, (list = []))
      const s = 1.7 * (1 - life * 0.45)
      list.push(x - s / 2, y - s / 2, s)
    }
    for (const [key, list] of batches) {
      ctx.globalAlpha = (key % 4) / 3
      ctx.fillStyle = this.buckets[Math.floor(key / 4)]
      ctx.beginPath()
      for (let i = 0; i < list.length; i += 3) ctx.rect(list[i], list[i + 1], list[i + 2], list[i + 2])
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // 3. Birds condense out of the sand, gather, then leave or glide into a bar
    for (const b of this.birds) {
      if (f.pin < b.pD) continue
      const born = smooth(b.pD + 0.012, b.pD + 0.05, f.pin)
      if (born <= 0) continue
      const O = { x: pr.x + b.rx, y: pr.y + b.ry }
      const G = this.orbit(f, b)
      const fly = easeInOut(seg(f.pin, b.pD, b.pD + 0.26 + b.r * 0.08))
      const C1 = { x: O.x + WIND.x * 240 - WIND.y * (b.r - 0.5) * 260, y: O.y + WIND.y * 240 - f.vh * b.lift }
      let pos = bez(O, C1, G, fly), scale = lerp(0.35, 1, born), alpha = born, color = f.ink, flapAmp = 1
      if (b.month !== null) {
        const land = landAt[b.month], tg = f.targets[b.month]
        if (land > 0 && tg) {
          const T = { x: tg.x + tg.w / 2, y: tg.y + tg.h / 2 }
          pos = bez(G, { x: (G.x + T.x) / 2, y: Math.min(G.y, T.y) - 90 }, T, easeInOut(land))
          flapAmp = 1 - smooth(0.35, 0.8, land) * 0.85
          scale *= lerp(1, 0.55, smooth(0.7, 1, land))
          if (tg.live && land > 0.4) color = f.up
          if (land >= 1) alpha = 0
        }
      } else {
        const leave = easeIn(seg(f.pin, 0.6 + b.r * 0.2, 0.82 + b.r * 0.18))
        if (leave > 0) {
          pos = bez(G, { x: G.x + 80, y: G.y - 240 }, { x: -f.vw * 0.2 - b.r * 300, y: -f.vh * 0.3 - b.r * 200 }, leave)
          scale *= lerp(1, 1.4, leave)
          alpha *= 1 - smooth(0.8, 1, leave)
        }
      }
      if (alpha <= 0.01) continue
      if (b.px !== null) { const dx = pos.x - b.px; b.bank += (Math.max(-0.45, Math.min(0.45, dx * 0.04)) - b.bank) * 0.15 }
      b.px = pos.x
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.fillStyle = color
      ctx.translate(pos.x, pos.y)
      ctx.rotate(b.bank)
      drawBird(ctx, b.size * scale, Math.sin(f.time * b.rate + b.phase) * flapAmp)
      ctx.restore()
    }

    // 4. A tiny dust puff where each bird touches down
    ctx.fillStyle = f.ink
    for (let k = 0; k < total; k++) {
      const puff = squash[k], tg = f.targets[k]
      if (puff <= 0 || puff >= 1 || !tg) continue
      ctx.globalAlpha = (1 - puff) * 0.7
      for (let j = 0; j < 5; j++) {
        const a = -Math.PI / 2 + (j - 2) * 0.55, s = 1.6 * (1 - puff * 0.5)
        ctx.fillRect(tg.x + tg.w / 2 + Math.cos(a) * 16 * easeOut(puff) - s / 2, tg.y + 2 + Math.sin(a) * 12 * easeOut(puff) - s / 2, s, s)
      }
    }
    ctx.globalAlpha = 1
    return { landAt, squash }
  }
}
