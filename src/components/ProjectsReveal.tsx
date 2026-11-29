'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import ProjectCard from './ui/ProjectCard'
import { smoothScroll } from './ui/RisingHeading'

type Project = ComponentProps<typeof ProjectCard>['proj']

// A card that starts stacked in the middle of the grid and is dealt out to its own slot
function DealtCard({ proj, idx }: { proj: Project; idx: number }) {
  const ref = useRef<HTMLLIElement>(null)
  // Horizontal distance from this card's slot to the centre of the grid (0 in one column)
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    const el = ref.current
    const list = el?.parentElement
    if (!el || !list) return
    // offsetLeft ignores transforms, so this reads the resting position
    const measure = () => setOffset(list.offsetLeft + list.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2))
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [])

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.92', 'start 0.4'] })
  const progress = useSpring(scrollYProgress, smoothScroll)

  const side = Math.abs(offset) < 2 ? 0 : Math.sign(offset)
  const stacked = Math.abs(offset) < 2
  const tilt = side !== 0 ? side * -11 : idx % 2 === 0 ? -3 : 3

  // The cards stay stacked for the first part of the scroll so the fan-out is visible.
  // Function transforms read the latest offset after each measurement.
  const spread = (v: number) => Math.min(Math.max((v - 0.25) / 0.65, 0), 1)
  const x = useTransform(progress, (v) => offset * (1 - spread(v)))
  const y = useTransform(progress, (v) => 140 * (1 - spread(v)))
  const rotate = useTransform(progress, (v) => tilt * (1 - spread(v)))
  const scale = useTransform(progress, (v) => 0.84 + 0.16 * spread(v))
  const opacity = useTransform(progress, (v) => Math.min(v / 0.2, 1))

  return (
    <motion.li
      ref={ref}
      className="relative rounded-[14px] motion-reduce:!opacity-100 motion-reduce:![transform:none]"
      style={{ x, y, rotate, scale, opacity, zIndex: stacked ? 2 : 1 }}
    >
      <ProjectCard proj={proj} idx={idx} as="div" />
    </motion.li>
  )
}

export function ProjectsDeck({ projects }: { projects: Project[] }) {
  return (
    <ol className="grid grid-cols-3 gap-4 list-none p-0 m-0 max-[900px]:grid-cols-2 max-[600px]:grid-cols-1">
      {projects.map((proj, idx) => (
        <DealtCard key={proj.slug} proj={proj} idx={idx} />
      ))}
    </ol>
  )
}
