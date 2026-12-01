// Timing for ScrollAutopilot's two legs, shared with the dev-only tuner (AutopilotTuner, open /?tune).
// Each leg is a list of waypoints: "by this share of the playing time (t), be here". Leg 1 places
// points by how far the hero dots have merged; leg 2 by how far About has dissolved (pin) or how far
// the birds have landed (land). A smooth monotone curve runs through them, so speed ramps between points.

import { remainingAtMerge } from '@/lib/aboutTiming'

export interface Leg1Point {
  /** Share of the leg's playing time, 0..1 */
  t: number
  /** Dot merge progress: 0 = dots start gathering, 1.1 = landed on About */
  merge: number
}
export interface Leg2Point {
  t: number
  /** pin: About's dissolve (0 = starts, 1 = About unpins) · land: bird landings (0 = first starts, 1 = all home) */
  anchor: 'pin' | 'land'
  v: number
}
export interface AutopilotConfig {
  leg1Ms: number
  leg2Ms: number
  /** Going back up plays this much faster (as a share of the time) */
  reverse: number
  leg1: Leg1Point[]
  leg2: Leg2Point[]
}

export const DEFAULT_CONFIG: AutopilotConfig = {
  leg1Ms: 6500,
  leg2Ms: 7500,
  reverse: 0.6,
  // Normal pace until the dots are a fifth of the way into the merge, slow motion to 0.6, then the final merge
  leg1: [{ t: 0.42, merge: 0.2 }, { t: 0.78, merge: 0.6 }],
  leg2: [{ t: 0.42, anchor: 'pin', v: 1 }, { t: 0.6, anchor: 'land', v: 0 }],
}

/** The live values. The tuner edits this object in place; the autopilot reads it at the start of each leg */
export const autopilotConfig: AutopilotConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG))

export interface Stops {
  vh: number
  s0: number
  /** About landed (and its pin starts) */
  s1: number
  pinStart: number
  pinDistance: number
  landStart: number
  /** Experience's uptime card landed */
  s2: number
}

export function measureStops(): Stops | null {
  const about = document.getElementById('about')
  const track = about?.parentElement
  const card = document.querySelector<HTMLElement>('[data-ax="card"]')
  if (!about || !track || !card) return null
  const y = window.scrollY, vh = window.innerHeight
  const margin = parseFloat(getComputedStyle(about).scrollMarginTop) || 0
  // About may be pinned (sticky), so measure from its track, which never moves
  const trackTop = track.getBoundingClientRect().top + y
  const pinTop = parseFloat(about.style.getPropertyValue('--ax-pin-top')) || 0
  const cardTop = card.getBoundingClientRect().top + y
  // Matches AboutToExperience: landing runs from card top at 90% of the screen to 40%
  return {
    vh, s0: 0,
    s1: Math.round(trackTop - margin),
    pinStart: Math.round(trackTop - pinTop),
    pinDistance: Math.max(0, track.offsetHeight - about.offsetHeight),
    landStart: Math.round(cardTop - vh * 0.9),
    s2: Math.round(cardTop - vh * 0.4),
  }
}

export type Points = [number, number][]

// Interior points sorted by time, kept strictly inside the leg and moving forward
function chain(start: number, end: number, inner: [number, number][]): Points {
  const pts: Points = [[0, start]]
  let last = start
  for (const [t, y] of [...inner].sort((a, b) => a[0] - b[0])) {
    const tt = Math.min(Math.max(t, 0.01), 0.99)
    const yy = Math.min(Math.max(y, last + 1), end - 1)
    if (tt > pts[pts.length - 1][0] && yy < end) { pts.push([tt, yy]); last = yy }
  }
  pts.push([1, end])
  return pts
}

export function leg1Points(s: Stops, cfg: AutopilotConfig = autopilotConfig): Points {
  return chain(s.s0, s.s1, cfg.leg1.map((p) => [p.t, s.s1 - remainingAtMerge(p.merge, s.vh)]))
}

export function leg2Points(s: Stops, cfg: AutopilotConfig = autopilotConfig): Points {
  return chain(s.s1, s.s2, cfg.leg2.map((p) => [
    p.t,
    p.anchor === 'pin' ? s.pinStart + p.v * s.pinDistance : s.landStart + p.v * (s.s2 - s.landStart),
  ]))
}

// Monotone cubic through the waypoints (Fritsch-Carlson), flat at both ends: smooth speed, no overshoot
export function spline(pts: Points, u: number) {
  const n = pts.length, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const d = xs.slice(0, -1).map((_, i) => (ys[i + 1] - ys[i]) / Math.max(xs[i + 1] - xs[i], 1e-6))
  const m = xs.map((_, i) => (i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2))
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] }
  }
  const uu = Math.min(Math.max(u, 0), 1)
  let i = 0
  while (i < n - 2 && uu > xs[i + 1]) i++
  const h = xs[i + 1] - xs[i], t = (uu - xs[i]) / Math.max(h, 1e-6), t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
}

/** Share of the leg's time at which the scroll passes y (the curve is monotone, so bisection works) */
export function invertSpline(pts: Points, y: number) {
  let lo = 0, hi = 1
  for (let k = 0; k < 32; k++) { const mid = (lo + hi) / 2; if (spline(pts, mid) < y) lo = mid; else hi = mid }
  return (lo + hi) / 2
}

/** Scroll speed (px/s) at evenly spaced moments through a leg, for the tuner's graph */
export function speedProfile(pts: Points, ms: number, samples = 120) {
  const out: number[] = []
  for (let i = 0; i < samples; i++) {
    const a = i / samples, b = (i + 1) / samples
    out.push((spline(pts, b) - spline(pts, a)) / ((b - a) * ms / 1000))
  }
  return out
}
