'use client'

import Image from 'next/image'
import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { cancelFrame, frame, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { site } from '@/content/site'
import { aboutLift, mergeProgress, remainingScroll } from '@/lib/aboutTiming'

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)
// 0 to 1, easing out, across one stretch of the merge
const stretch = (v: number, start: number, length: number) => 1 - Math.pow(1 - clamp01((v - start) / length), 3)
const still = 'motion-reduce:!opacity-100 motion-reduce:![transform:none]'

const zoom = {
  rest: { scale: 1 },
  hover: { scale: 1.04 },
}

const headline = [
  { text: 'Building systems quiet enough to', className: '' },
  { text: 'sleep through.', className: 'text-[var(--color-fg-faint)]' },
].flatMap(({ text, className }) => text.split(' ').map((word) => ({ word, className })))

// One headline word rising out of its mask
function Word({ progress, index, className, children }: {
  progress: MotionValue<number>
  index: number
  className: string
  children: string
}) {
  const start = -0.2 + index * 0.1
  const y = useTransform(progress, (v) => `${(1 - stretch(v, start, 0.35)) * 110}%`)
  const rotate = useTransform(progress, (v) => (1 - stretch(v, start, 0.35)) * 7)
  const opacity = useTransform(progress, (v) => stretch(v, start, 0.3))
  return (
    <span className="inline-block overflow-hidden align-bottom pb-[0.18em] -mb-[0.18em]">
      <motion.span className={`inline-block origin-bottom-left ${still} ${className}`} style={{ y, rotate, opacity }}>
        {children}
      </motion.span>
    </span>
  )
}

// A block of text that drifts into place as it fades in
function DriftIn({ progress, start, x = 0, y = 0, children }: {
  progress: MotionValue<number>
  start: number
  x?: number
  y?: number
  children: ReactNode
}) {
  const left = useTransform(progress, (v) => (1 - stretch(v, start, 0.4)) * x)
  const top = useTransform(progress, (v) => (1 - stretch(v, start, 0.4)) * y)
  const opacity = useTransform(progress, (v) => stretch(v, start, 0.35))
  return (
    <motion.div className={still} style={{ x: left, y: top, opacity }}>
      {children}
    </motion.div>
  )
}

export default function About() {
  const sectionRef = useRef<HTMLElement>(null)
  // Both start at "not there yet" and are measured as soon as the page is on screen
  const merge = useMotionValue(-1)
  const lift = useMotionValue(0)

  const measure = useCallback(() => {
    const section = sectionRef.current
    if (!section) return
    const remaining = remainingScroll(section)
    merge.set(mergeProgress(remaining, window.innerHeight))
    lift.set(aboutLift(remaining, window.innerHeight))
  }, [merge, lift])

  // Checked every frame, after any automatic scrolling and before styles are written, so the lift
  // is never a frame behind. Only a changed scroll position or screen size costs any layout work
  useEffect(() => {
    let seen = ''
    const check = () => {
      const now = `${window.scrollY} ${window.innerWidth} ${window.innerHeight}`
      if (now === seen) return
      seen = now
      measure()
    }
    frame.preRender(check, true)
    return () => cancelFrame(check)
  }, [measure])

  // The photo sharpens out of the merged dots
  const portraitOpacity = useTransform(merge, [0.66, 0.94], [0, 1])

  return (
    <section ref={sectionRef} className="ax-pin flex flex-col py-[clamp(100px,14vh,180px)] relative z-10" id="about">
      <motion.div
        className="max-w-[1440px] mx-auto px-[clamp(20px,5vw,80px)] flex flex-col flex-1 w-full motion-reduce:![transform:none]"
        style={{ y: lift }}
      >

        <div data-ax="about-fade" className="flex items-center justify-between font-[var(--font-mono-loaded,var(--font-mono))] text-[11px] text-[var(--color-fg-faint)]">
          <DriftIn progress={merge} start={-0.35} x={-60}>
            <span className="uppercase tracking-[0.1em]">about</span>
          </DriftIn>
          <DriftIn progress={merge} start={-0.35} x={60}>
            <span className="tracking-[0.04em]">est. 2021 - present</span>
          </DriftIn>
        </div>

        <div className="mt-14 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-[clamp(40px,6.25vw,80px)] items-stretch max-[900px]:grid-cols-1 max-[900px]:gap-10">

          <div data-ax="about-fade" className="flex flex-col">
            <h2
              className="font-[var(--font-display-loaded,var(--font-display))] font-medium tracking-[-0.045em] leading-[0.98] text-balance"
              style={{ fontSize: 'clamp(40px,5.94vw,76px)' }}
            >
              {headline.map(({ word, className }, i) => (
                <span key={i}>
                  <Word progress={merge} index={i} className={className}>{word}</Word>{' '}
                </span>
              ))}
            </h2>
            <div className="mt-10 flex flex-col gap-[18px] max-w-[560px] text-[17px] leading-[1.65] text-[var(--color-fg-soft)] text-pretty">
              {(site.bio as readonly string[]).map((para, i) => (
                <DriftIn key={i} progress={merge} start={0.34 + i * 0.16} y={48}>
                  <p
                    className="[&_strong]:font-semibold [&_strong]:text-[var(--color-fg)] [&_a]:underline [&_a]:underline-offset-4 [&_a]:decoration-1 hover:[&_a]:decoration-2"
                    dangerouslySetInnerHTML={{ __html: para }}
                  />
                </DriftIn>
              ))}
            </div>
          </div>

            <figure className="m-0 flex flex-col gap-3.5 max-[900px]:max-w-[420px]">
              <motion.div
                data-ax="portrait"
                initial="rest"
                whileHover="hover"
                className="relative aspect-[4/5] overflow-hidden rounded-[4px] bg-[var(--color-paper)] motion-reduce:!opacity-100"
                style={{ opacity: portraitOpacity }}
              >
                <motion.div
                  variants={zoom}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0"
                >
                  <Image
                    src="/me.png"
                    alt="Jagmeet Singh, black and white portrait"
                    // Fetched with the page, so it is not still loading when the dots reach it
                    loading="eager"
                    fill
                    sizes="(max-width: 900px) 420px, 600px"
                    className="object-cover object-[50%_30%] grayscale contrast-[1.05]"
                  />
                </motion.div>
              </motion.div>
            </figure>

        </div>
      </motion.div>
    </section>
  )
}
