'use client'

import { useEffect, useRef, type MouseEvent } from 'react'
import { cancelFrame, frame, type FrameData } from 'framer-motion'

const TOUR_MS = 5000
// Mostly steady, with a soft start and finish, so every stage of the transition gets time on screen
const ease = (t: number) => 0.4 * t + 0.6 * (0.5 - Math.cos(Math.PI * t) / 2)

// Cascading chevrons that invite a scroll; clicking plays the scroll to the target section
export default function ScrollCue({ href, label }: { href: string; label: string }) {
  const stopRef = useRef<() => void>(() => {})

  useEffect(() => () => stopRef.current(), [])

  function play(e: MouseEvent<HTMLAnchorElement>) {
    const target = document.querySelector<HTMLElement>(href)
    // Reduced motion, new-tab clicks and a missing target keep the normal link behaviour
    if (!target || e.metaKey || e.ctrlKey || e.shiftKey || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    e.preventDefault()
    stopRef.current()

    const from = window.scrollY
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
    let began = 0
    // Any input from the visitor hands control straight back to them
    const takeovers = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    const stop = () => {
      cancelFrame(step)
      takeovers.forEach((type) => window.removeEventListener(type, stop))
    }
    // Runs in the frame loop's "update" stage, ahead of About and the dots (see useGlideScroll)
    const step = ({ timestamp: now }: FrameData) => {
      began ||= now
      const t = Math.min((now - began) / TOUR_MS, 1)
      // Measured every frame, so a layout change mid-way cannot leave it short
      const to = window.scrollY + target.getBoundingClientRect().top - margin
      // "instant" overrides the page's smooth scrolling, which would fight a per-frame scroll
      window.scrollTo({ top: from + (to - from) * ease(t), behavior: 'instant' })
      if (t < 1) {
        frame.update(step)
        return
      }
      stop()
      history.replaceState(history.state, '', href)
      target.tabIndex = -1
      target.focus({ preventScroll: true })
    }

    stopRef.current = stop
    takeovers.forEach((type) => window.addEventListener(type, stop, { passive: true }))
    frame.update(step)
  }

  return (
    <a
      href={href}
      onClick={play}
      aria-label={label}
      className="group flex w-12 h-12 flex-col items-center justify-center rounded-full text-[var(--color-fg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-fg)]"
    >
      <span className="flex flex-col items-center transition-transform duration-[300ms] ease-[var(--ease)] group-hover:translate-y-1">
        {[0, 1].map((i) => (
          <svg
            key={i}
            aria-hidden
            width="22"
            height="12"
            viewBox="0 0 22 12"
            fill="none"
            className="-mt-0.5 animate-[cueDrop_1.8s_ease-in-out_infinite]"
            style={{ animationDelay: `${i * 0.22}s` }}
          >
            <path d="M2 2l9 8 9-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ))}
      </span>
    </a>
  )
}
