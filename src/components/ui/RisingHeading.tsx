'use client'

import { useRef } from 'react'
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'

export const smoothScroll = { stiffness: 140, damping: 26, mass: 0.6 }

// One headline word rising out of its mask during its slice of the scroll
function RisingWord({ progress, index, total, children }: {
  progress: MotionValue<number>
  index: number
  total: number
  children: string
}) {
  const start = (index / total) * 0.5
  const y = useTransform(progress, [start, start + 0.5], ['115%', '0%'])
  const rotate = useTransform(progress, [start, start + 0.5], [8, 0])
  return (
    <span className="inline-block overflow-hidden align-bottom pb-[0.18em] -mb-[0.18em]">
      <motion.span className="inline-block origin-bottom-left motion-reduce:![transform:none]" style={{ y, rotate }}>
        {children}
      </motion.span>
    </span>
  )
}

export default function RisingHeading({ text, className, fontSize }: {
  text: string
  className: string
  fontSize: string
}) {
  const ref = useRef<HTMLHeadingElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.98', 'start 0.55'] })
  const progress = useSpring(scrollYProgress, smoothScroll)
  const words = text.split(' ')

  return (
    <h2 ref={ref} className={className} style={{ fontSize }}>
      {words.map((word, i) => (
        <span key={i}>
          <RisingWord progress={progress} index={i} total={words.length}>{word}</RisingWord>{' '}
        </span>
      ))}
    </h2>
  )
}
