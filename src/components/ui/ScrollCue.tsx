'use client'

import { type MouseEvent } from 'react'
import { AUTOPILOT_EVENT } from './ScrollAutopilot'

// Cascading chevrons that invite a scroll; clicking plays the same scripted transition as scrolling
export default function ScrollCue({ href, label }: { href: string; label: string }) {
  function play(e: MouseEvent<HTMLAnchorElement>) {
    // Reduced motion and new-tab clicks keep the normal link behaviour
    if (e.metaKey || e.ctrlKey || e.shiftKey || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    e.preventDefault()
    window.dispatchEvent(new Event(AUTOPILOT_EVENT))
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
