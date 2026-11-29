'use client'

import { useEffect } from 'react'
import { cancelFrame, frame, type FrameData } from 'framer-motion'

/** The fastest the transition may play: shortest time, in seconds, to scroll all the way through it */
const MIN_SECONDS = 3

/**
 * Speed limit for wheel, trackpad and scroll-key input between the top of the page and `selector`.
 * Input moves a goal; the page glides towards it at a capped speed. Past that section, and for
 * touch, scrollbar dragging, links and reduced motion, scrolling stays completely native.
 */
export function useGlideScroll(selector: string) {
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let running = false
    let current = 0
    let goal = 0
    let written = 0
    let before = 0
    // After landing, the tail of the same swipe is soaked up so the page rests on the section
    let holdUntil = 0
    let holdLimit = 0

    const landing = () => {
      const el = document.querySelector<HTMLElement>(selector)
      if (!el) return 0
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
      return Math.round(el.getBoundingClientRect().top + window.scrollY - margin)
    }

    const stop = () => {
      cancelFrame(step)
      running = false
    }

    // Scrolls in the frame loop's "update" stage, so About moves and the dots are drawn after it,
    // all within the same frame
    function step({ timestamp: now }: FrameData) {
      // Something else moved the page (a link, the scrollbar): let it have control
      if (Math.abs(window.scrollY - written) > 4) return stop()
      const dt = Math.min((now - (before || now - 16)) / 1000, 0.05)
      before = now
      const end = landing()
      const maxStep = (end / MIN_SECONDS) * dt
      const wanted = (goal - current) * (1 - Math.exp(-dt * 6))
      current += Math.max(-maxStep, Math.min(maxStep, wanted))
      const arrived = Math.abs(goal - current) < 0.6
      if (arrived) current = goal
      window.scrollTo({ top: current, behavior: 'instant' })
      written = window.scrollY
      if (!arrived) {
        frame.update(step)
        return
      }
      if (Math.abs(current - end) < 1) {
        holdUntil = performance.now() + 220
        holdLimit = performance.now() + 900
      }
      stop()
    }

    // Returns true when the input was taken over
    const push = (delta: number) => {
      const end = landing()
      const wasRunning = running
      const y = wasRunning ? current : window.scrollY
      const inZone = delta > 0 ? y < end - 1 : y + delta < end
      if (!inZone) return false
      if (!wasRunning) {
        current = goal = window.scrollY
        written = window.scrollY
        before = 0
      }
      // A change of direction answers at once instead of unwinding the old goal first
      const from = Math.sign(goal - current) === Math.sign(delta) ? goal : current
      // The goal may only run a little ahead, so scrolling stops soon after the input does
      const lead = window.innerHeight * 0.3
      goal = Math.max(current - lead, Math.min(current + lead, from + delta))
      goal = Math.max(0, delta > 0 ? Math.min(goal, end) : goal)
      if (!wasRunning) {
        running = true
        frame.update(step)
      }
      return true
    }

    const onWheel = (e: WheelEvent) => {
      // Zoom gestures, sideways swipes and uncancellable events stay native
      if (reducedMotion.matches || e.ctrlKey || !e.cancelable || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1
      const delta = e.deltaY * unit
      if (delta === 0) return
      const now = performance.now()
      if (delta > 0 && now < holdUntil && now < holdLimit) {
        holdUntil = now + 180
        e.preventDefault()
        return
      }
      if (push(delta)) e.preventDefault()
      else stop()
    }

    const onKey = (e: KeyboardEvent) => {
      // Only when the page itself has focus, so buttons, links and fields keep their keys
      const onPage = e.target === document.body || e.target === document.documentElement
      if (reducedMotion.matches || !onPage || e.metaKey || e.ctrlKey || e.altKey) return stop()
      const screen = window.innerHeight * 0.85
      const delta =
        e.key === 'ArrowDown' ? 90 : e.key === 'ArrowUp' ? -90
        : e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? screen
        : e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -screen
        : 0
      if (delta && push(delta)) e.preventDefault()
      else stop()
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', stop, { passive: true })
    window.addEventListener('touchstart', stop, { passive: true })
    return () => {
      stop()
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', stop)
      window.removeEventListener('touchstart', stop)
    }
  }, [selector])
}
