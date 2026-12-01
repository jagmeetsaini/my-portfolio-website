'use client'

import { useEffect } from 'react'
import { cancelFrame, frame, type FrameData } from 'framer-motion'
import { autopilotConfig, invertSpline, leg1Points, leg2Points, measureStops, spline, type Stops } from '@/lib/autopilotTiming'

// Plays the two home-page transitions on its own. One wheel, swipe or key press between the stops
// below starts a scripted scroll that runs to the next stop (or the previous one, going up); input is
// swallowed while it plays and for the momentum tail after it lands. Below the last stop, and with
// reduced motion, scrolling is completely native. Dragging the scrollbar hands control back.
//
// Stops: 0 = top of the hero · 1 = About landed · 2 = Experience's uptime card landed (birds home).
// Timing lives in src/lib/autopilotTiming.ts (waypoints through a smooth curve); tune it live at /?tune

/** Fired by ScrollCue (and anything else) to start the next leg down */
export const AUTOPILOT_EVENT = 'autopilot:down'
/** Fired by the tuner: replays one leg from its start. detail: 1 | 2 */
export const AUTOPILOT_PLAY_EVENT = 'autopilot:play'

export default function ScrollAutopilot() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let running = false
    let written = 0
    let holdUntil = 0, holdLimit = 0
    let touchY: number | null = null
    let step: ((d: FrameData) => void) | null = null

    const stop = () => { if (step) cancelFrame(step); step = null; running = false }

    // Plays one leg from the current position. dir: 1 down, -1 up
    const play = (leg: 1 | 2, dir: 1 | -1, focusAbout = false) => {
      const s0 = measureStops()
      if (!s0) return false
      const y = window.scrollY
      // Where along the leg we already are, so a part-way start does not jump
      const pointsFor = (s: Stops) => (leg === 1 ? leg1Points(s) : leg2Points(s))
      const tNow = invertSpline(pointsFor(s0), y)
      const cfg = autopilotConfig
      const total = (leg === 1 ? cfg.leg1Ms : cfg.leg2Ms) * (dir === 1 ? 1 : cfg.reverse)
      let began = 0
      running = true
      written = y
      step = ({ timestamp }: FrameData) => {
        if (Math.abs(window.scrollY - written) > 4) return stop()   // the scrollbar took over
        began ||= timestamp
        const t = clamp01(tNow + (dir * (timestamp - began)) / total)
        const s = measureStops()
        if (!s) return stop()
        // Positions are re-measured every frame, so layout changes cannot leave it short
        const target = spline(pointsFor(s), t)
        window.scrollTo({ top: target, behavior: 'instant' })
        written = window.scrollY
        const done = dir === 1 ? t >= 1 : t <= 0
        if (!done) { frame.update(step!); return }
        stop()
        const now = performance.now()
        holdUntil = now + 260; holdLimit = now + 1600
        if (focusAbout && leg === 1 && dir === 1) {
          const about = document.getElementById('about')
          history.replaceState(history.state, '', '#about')
          if (about) { about.tabIndex = -1; about.focus({ preventScroll: true }) }
        }
      }
      frame.update(step)
      return true
    }

    // Decides what an input in a direction should do. Returns true when it was taken over
    const route = (dir: 1 | -1) => {
      if (running) return true
      const s = measureStops()
      if (!s) return false
      const y = window.scrollY, eps = 3
      if (dir === 1) {
        if (y < s.s1 - eps) return play(1, 1)
        if (y < s.s2 - eps) return play(2, 1)
      } else {
        if (y > s.s1 + eps && y <= s.s2 + eps) return play(2, -1)
        if (y > s.s0 + eps && y <= s.s1 + eps) return play(1, -1)
      }
      return false
    }

    // Swallows the tail of a swipe after landing, so it does not start the next leg
    const holding = () => {
      const now = performance.now()
      if (now < holdUntil && now < holdLimit) { holdUntil = now + 200; return true }
      return false
    }

    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('[data-autopilot-ignore]')) return
      if (e.ctrlKey || !e.cancelable || Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.deltaY === 0) return
      if (running || holding()) { e.preventDefault(); return }
      if (route(e.deltaY > 0 ? 1 : -1)) e.preventDefault()
    }
    const onKey = (e: KeyboardEvent) => {
      // Only when the page itself has focus, so buttons, links and fields keep their keys
      const t = e.target as HTMLElement | null
      const onPage = t === document.body || t === document.documentElement || t?.id === 'about'
      if (!onPage || e.metaKey || e.ctrlKey || e.altKey) return
      const dir = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1
        : e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 0
      if (!dir) return
      if (running) { e.preventDefault(); return }
      if (route(dir)) e.preventDefault()
    }
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0]?.clientY ?? null }
    const onTouchMove = (e: TouchEvent) => {
      if (running) { if (e.cancelable) e.preventDefault(); return }
      if (touchY === null) return
      const dy = touchY - (e.touches[0]?.clientY ?? touchY)
      if (Math.abs(dy) < 8) return
      touchY = null
      if (route(dy > 0 ? 1 : -1) && e.cancelable) e.preventDefault()
    }
    const onCue = () => { if (!running) play(1, 1, true) }
    const onReplay = (e: Event) => {
      const leg = (e as CustomEvent<number>).detail === 2 ? 2 : 1
      stop()
      const s = measureStops()
      if (!s) return
      window.scrollTo({ top: leg === 1 ? s.s0 : s.s1, behavior: 'instant' })
      requestAnimationFrame(() => play(leg, 1))
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener(AUTOPILOT_EVENT, onCue)
    window.addEventListener(AUTOPILOT_PLAY_EVENT, onReplay)
    return () => {
      stop()
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener(AUTOPILOT_EVENT, onCue)
      window.removeEventListener(AUTOPILOT_PLAY_EVENT, onReplay)
    }
  }, [])

  return null
}

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)
