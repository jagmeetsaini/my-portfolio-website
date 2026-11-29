'use client'

import { createContext, useContext, useRef, type ReactNode } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { smoothScroll } from './RisingHeading'

const FooterProgress = createContext<MotionValue<number> | null>(null)
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)

// The footer panel opens from an inset rounded card to full width as the page reaches its end.
// Progress finishes exactly at the bottom of the page, whatever the screen height.
export function FooterPanel({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const progress = useSpring(scrollYProgress, smoothScroll)
  const clipPath = useTransform(progress, (v) => {
    const closed = 1 - clamp01(v / 0.65)
    const radius = closed * 56
    return `inset(0% ${closed * 6}% 0% ${closed * 6}% round ${radius}px ${radius}px 0px 0px)`
  })

  return (
    <motion.footer ref={ref} className={`motion-reduce:![clip-path:none] ${className}`} style={{ clipPath }}>
      <FooterProgress.Provider value={progress}>{children}</FooterProgress.Provider>
    </motion.footer>
  )
}

// One block of the footer, rising into place during its slice of the same scroll
export function FooterItem({ start, className, children }: { start: number; className?: string; children: ReactNode }) {
  const shared = useContext(FooterProgress)
  const settled = useMotionValue(1)
  const progress = shared ?? settled
  const y = useTransform(progress, (v) => (1 - clamp01((v - start) / 0.35)) * 90)
  const opacity = useTransform(progress, (v) => clamp01((v - start) / 0.25))

  return (
    <motion.div className={`motion-reduce:!opacity-100 motion-reduce:![transform:none] ${className ?? ''}`} style={{ y, opacity }}>
      {children}
    </motion.div>
  )
}
