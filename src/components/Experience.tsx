'use client'

import { useId, useRef, useState } from 'react'
import { motion, useInView, useScroll, useTransform, type Variants } from 'framer-motion'
import { experience, type Job } from '@/content/experience'
import { cn } from '@/lib/utils'
import RevealOnScroll from './ui/RevealOnScroll'

const spring = { type: 'spring', stiffness: 220, damping: 20 } as const

// The card springs up first, then its contents pop in one after another
const card: Variants = {
  hidden: { opacity: 0, y: 90, scale: 0.82 },
  shown: { opacity: 1, y: 0, scale: 1, transition: { ...spring, staggerChildren: 0.08, delayChildren: 0.12 } },
}
const pop: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.7 },
  shown: { opacity: 1, y: 0, scale: 1, transition: spring },
}
const still = 'motion-reduce:!opacity-100 motion-reduce:![transform:none]'

function TimelineItem({ job, index }: { job: Job; index: number }) {
  // Observe the untransformed row so the pop animation cannot retrigger itself
  const ref = useRef<HTMLLIElement>(null)
  const inView = useInView(ref, { margin: '0px 0px -20% 0px' })
  const state = inView ? 'shown' : 'hidden'
  const onLeft = index % 2 === 0
  const current = job.end === null
  const meta = [job.location, job.type].filter(Boolean).join(' · ')
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  const expandable = job.bullets.length > 0

  return (
    <li
      ref={ref}
      className={cn(
        'relative pl-12 min-[900px]:w-1/2 min-[900px]:pl-0',
        onLeft ? 'min-[900px]:pr-14' : 'min-[900px]:ml-auto min-[900px]:pl-14',
        index > 0 && 'mt-8 min-[900px]:-mt-10'
      )}
    >
      {/* Spine marker and the connector to the card */}
      <span
        aria-hidden
        className={cn(
          'absolute top-14 z-10 left-1 w-4 h-4 rounded-full border-2 transition-[background-color,scale] duration-[500ms] ease-[var(--ease-spring)]',
          onLeft ? 'min-[900px]:left-auto min-[900px]:-right-2' : 'min-[900px]:-left-2',
          // Only the current role's marker radiates
          current
            ? ['border-[var(--color-fg)]', inView ? 'bg-[var(--color-fg)] scale-125' : 'bg-[var(--color-bg)] scale-100']
            : [
                'border-[var(--color-fg)]',
                inView
                  ? 'bg-[var(--color-fg)] scale-125'
                  : 'bg-[var(--color-bg)] scale-100',
              ]
        )}
      >
        {current && inView && <span className="status-ping absolute -inset-0.5 rounded-full bg-[var(--color-fg)]" />}
      </span>
      <span
        aria-hidden
        className={cn(
          'absolute top-[63px] left-5 w-7 h-px bg-[var(--color-fg)] transition-[scale] duration-[500ms] ease-[var(--ease)]',
          onLeft ? 'min-[900px]:left-auto min-[900px]:right-0 min-[900px]:w-14 origin-left min-[900px]:origin-right' : 'min-[900px]:left-0 min-[900px]:w-14 origin-left',
          inView ? 'scale-x-100' : 'scale-x-0'
        )}
      />

      <motion.article
        variants={card}
        initial="hidden"
        animate={state}
        className={cn(
          'overflow-hidden rounded-[14px] border bg-[var(--color-bg)] transition-colors duration-[350ms]',
          // The current role is marked by a dark outline alone
          current ? 'border-[var(--color-fg)]' : 'border-[var(--color-line)]',
          onLeft ? 'origin-left min-[900px]:origin-right' : 'origin-left',
          still
        )}
      >
        {/* Summary: the toggle button stretches over this block, so all of it is clickable */}
        {/* Only this strip takes the solid fill; the details below keep the page colours */}
        <div
          data-filled={open}
          data-interactive={expandable || current}
          className="timeline-card flex items-center gap-4 p-5 min-[900px]:p-7"
        >
          <div className="min-w-0 flex-1">
            <motion.div variants={pop} className={cn('flex flex-wrap items-center gap-2.5 text-[12px] text-[var(--color-fg-muted)] tracking-[0.04em]', still)}>
              <span className="whitespace-nowrap">{job.start} - {job.end ?? 'Present'}</span>
              {current && (
                <span className="text-[11px] uppercase tracking-widest px-2 py-[3px] rounded-full bg-[var(--color-fg)] text-[var(--color-bg)]">
                  ● Now
                </span>
              )}
            </motion.div>

            <motion.div variants={pop} className={cn('mt-3', still)}>
              <h3 className="font-medium tracking-[-0.03em] leading-[1.1]" style={{ fontSize: 'clamp(24px,2.4vw,32px)' }}>
                {job.company}
              </h3>
              <p className="mt-1.5 text-[15px] text-[var(--color-fg-muted)]">{job.role}</p>
            </motion.div>
          </div>

          {expandable && (
            <motion.div variants={pop} className={cn('flex-none', still)}>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={detailsId}
                aria-label={`${open ? 'Hide' : 'Show'} details: ${job.role} at ${job.company}`}
                onClick={() => setOpen((v) => !v)}
                className={cn(
                  'inline-flex h-11 w-11 items-center justify-center rounded-full border cursor-pointer transition-[rotate,background-color,color,border-color] duration-[450ms] ease-[var(--ease-spring)] after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-fg)]',
                  open
                    ? 'rotate-45 border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-bg)]'
                    : 'border-[var(--color-line)] text-[var(--color-fg)]'
                )}
              >
                <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </motion.div>
          )}
        </div>

        {expandable && (
          <div
            id={detailsId}
            inert={!open}
            className={cn(
              'grid transition-[grid-template-rows,opacity] duration-[520ms] ease-[var(--ease)]',
              open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="grid gap-4 border-t border-[var(--color-line)] px-5 pt-5 pb-6 min-[900px]:px-7">
                {meta && <p className="text-[12px] text-[var(--color-fg-muted)]">{meta}</p>}
                {job.lede && <p className="text-[15px] leading-[1.6] text-[var(--color-fg-soft)]">{job.lede}</p>}
                <ul className="grid gap-2 list-none p-0">
                  {job.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="relative pl-[22px] text-[14px] leading-[1.55] text-[var(--color-fg-soft)] before:content-[''] before:absolute before:left-0 before:top-[10px] before:w-3 before:h-px before:bg-[var(--color-fg-faint)]"
                    >
                      {bullet}
                    </li>
                  ))}
                </ul>
                <ul aria-label="Tools" className="flex flex-wrap gap-1.5 pt-1 list-none p-0">
                  {job.stack.map((chip) => (
                    <li key={chip} className="text-[11px] text-[var(--color-fg-muted)] border border-[var(--color-line)] px-2.5 py-1 rounded-full bg-[var(--color-bg)]">
                      {chip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </motion.article>
    </li>
  )
}

export default function Experience() {
  const listRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start 0.75', 'end 0.75'] })
  // Function pass-through avoids Framer's native ScrollTimeline (see Hero.tsx)
  const lineProgress = useTransform(scrollYProgress, (v) => v)

  return (
    <section className="py-[clamp(100px,14vh,180px)]" id="experience">
      <div className="max-w-[1440px] mx-auto px-[clamp(20px,5vw,80px)]">
        <RevealOnScroll>
          <div className="mb-16">
            <div className="flex items-center justify-between mb-3.5">
              <span className="font-[var(--font-mono-loaded,var(--font-mono))] text-[11px] text-[var(--color-fg-faint)] uppercase tracking-[0.1em]">
                experience
              </span>
              <span className="font-[var(--font-mono-loaded,var(--font-mono))] text-[12px] text-[var(--color-fg-muted)] tracking-[0.04em]">
                2021 → now
              </span>
            </div>
            <h2
              className="font-[var(--font-display-loaded,var(--font-display))] font-medium tracking-[-0.035em] leading-none"
              style={{ fontSize: 'clamp(36px,5.5vw,72px)' }}
            >
              Five years making production behave.
            </h2>
          </div>
        </RevealOnScroll>

        <div ref={listRef} className="relative">
          {/* Spine: a faint track, filled in as you scroll */}
          <span aria-hidden className="absolute top-0 bottom-0 left-[11px] w-px bg-[var(--color-line)] min-[900px]:left-1/2" />
          <motion.span
            aria-hidden
            className="absolute top-0 bottom-0 left-[10px] w-[3px] rounded-full bg-[var(--color-fg)] origin-top min-[900px]:left-[calc(50%-1px)] motion-reduce:![transform:none]"
            style={{ scaleY: lineProgress }}
          />
          <ol className="list-none p-0 m-0">
            {experience.map((job, index) => (
              <TimelineItem key={`${job.company}-${job.start}`} job={job} index={index} />
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
