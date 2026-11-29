'use client'

import { useRef } from 'react'
import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import { smoothScroll } from './RisingHeading'

// The oversized name that rises into view at the very end of the page, cropped by its bottom edge
export default function FooterWordmark({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const progress = useSpring(scrollYProgress, smoothScroll)
  const y = useTransform(progress, (v) => `${(1 - Math.min(Math.max(v, 0), 1)) * 75}%`)

  return (
    <div ref={ref} aria-hidden className="overflow-hidden select-none">
      <motion.svg viewBox="0 0 1000 150" className="w-full motion-reduce:![transform:none]" style={{ y }}>
        {/* textLength makes the word span the full width at every screen size */}
        <text
          x="0"
          y="172"
          textLength="1000"
          lengthAdjust="spacingAndGlyphs"
          fontSize="232"
          fontWeight="600"
          className="fill-[color-mix(in_srgb,var(--color-fg)_7%,transparent)] [font-family:var(--font-display-loaded,var(--font-display))]"
        >
          {text}
        </text>
      </motion.svg>
    </div>
  )
}
