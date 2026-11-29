'use client'

import { useRef, useState, type ReactNode } from 'react'
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { site } from '@/content/site'
import RevealOnScroll from './ui/RevealOnScroll'
import { smoothScroll } from './ui/RisingHeading'

const label = 'text-[12px] font-medium text-[var(--color-fg-muted)]'
const field = 'w-full rounded-[10px] border border-[var(--color-line)] bg-[var(--color-bg)] px-4 py-3.5 text-[15px] text-[var(--color-fg)] placeholder:text-[var(--color-fg-faint)] outline-none transition-[border-color,box-shadow] duration-[200ms] focus:border-[var(--color-fg)] focus:shadow-[0_0_0_1px_var(--color-fg)]'

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)
// 0 to 1 across one slice of a section's scroll progress
const slice = (v: number, start: number, length: number) => clamp01((v - start) / length)

// A headline line that rises out of its own mask
function RisingLine({ progress, start, children }: { progress: MotionValue<number>; start: number; children: ReactNode }) {
  const y = useTransform(progress, (v) => `${(1 - slice(v, start, 0.3)) * 115}%`)
  const rotate = useTransform(progress, (v) => (1 - slice(v, start, 0.3)) * 5)
  return (
    <span className="block overflow-hidden pb-[0.16em] -mb-[0.16em] pr-[0.12em]">
      <motion.span className="block origin-bottom-left motion-reduce:![transform:none]" style={{ y, rotate }}>
        {children}
      </motion.span>
    </span>
  )
}

// Content that glides in from the left during its slice
function GlideIn({ progress, start, className, children }: {
  progress: MotionValue<number>
  start: number
  className?: string
  children: ReactNode
}) {
  const x = useTransform(progress, (v) => (1 - slice(v, start, 0.25)) * -60)
  const opacity = useTransform(progress, (v) => slice(v, start, 0.2))
  return (
    <motion.div className={`motion-reduce:!opacity-100 motion-reduce:![transform:none] ${className ?? ''}`} style={{ x, opacity }}>
      {children}
    </motion.div>
  )
}

// Smoothed progress from "just entering" to "comfortably in view". The ref must stay untransformed.
function useEntrance() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.95', 'start 0.4'] })
  return [ref, useSpring(scrollYProgress, smoothScroll)] as const
}

export default function Contact() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  const [textRef, textProgress] = useEntrance()
  const [formRef, formProgress] = useEntrance()
  const formY = useTransform(formProgress, (v) => (1 - slice(v, 0.15, 0.75)) * 160)
  const formTilt = useTransform(formProgress, (v) => (1 - slice(v, 0.15, 0.75)) * -18)
  const formScale = useTransform(formProgress, (v) => 0.9 + 0.1 * slice(v, 0.15, 0.75))
  const formOpacity = useTransform(formProgress, (v) => slice(v, 0.15, 0.35))

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setStatus('sending')
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    try {
      const res = await fetch('https://formspree.io/f/placeholder', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (res.ok) { setStatus('sent'); form.reset() }
      else setStatus('error')
    } catch {
      setStatus('error')
    }
  }

  return (
    <section className="py-[clamp(100px,14vh,180px)]" id="contact">
      <div className="max-w-[1440px] mx-auto px-[clamp(20px,5vw,80px)]">

        <RevealOnScroll>
          <span className="block mb-8 font-[var(--font-mono-loaded,var(--font-mono))] text-[11px] text-[var(--color-fg-faint)] uppercase tracking-[0.1em]">
            contact
          </span>
        </RevealOnScroll>

        {/* Both columns stretch to the same height, so the form lines up with the text top and bottom */}
        <div className="grid grid-cols-2 gap-[clamp(48px,6vw,96px)] items-stretch max-[900px]:grid-cols-1 max-[900px]:gap-12">

          {/* Left: headline, one line of context, direct channels */}
          <div ref={textRef} className="flex h-full flex-col">
              <h2
                className="font-[var(--font-display-loaded,var(--font-display))] font-medium tracking-[-0.04em] leading-[1]"
                style={{ fontSize: 'clamp(38px,5.4vw,80px)' }}
              >
                <RisingLine progress={textProgress} start={0}>Got infra that</RisingLine>
                <RisingLine progress={textProgress} start={0.18}><em className="font-normal italic">keeps you up?</em></RisingLine>
                <RisingLine progress={textProgress} start={0.4}>Let&apos;s fix it.</RisingLine>
              </h2>

              <GlideIn progress={textProgress} start={0.45}>
              <p className="mt-8 mb-12 max-w-[44ch] text-[18px] leading-[1.6] text-[var(--color-fg-muted)] text-pretty">
                Always happy to talk reliability, automation and cloud architecture. Tell me what you&apos;re working on.
              </p>
              </GlideIn>

              <div className="mt-auto border-t border-[var(--color-line)]">
                {[
                  { k: 'Email', v: site.email, href: `mailto:${site.email}`, arr: '↗' },
                  { k: 'LinkedIn', v: '/in/jagmeet-singh-saini', href: site.linkedin, arr: '↗', target: '_blank' },
                  { k: 'Résumé', v: 'PDF · 120kb', href: site.resumePath, arr: '↓', download: true },
                ].map(({ k, v, href, arr, target, download }, i) => (
                  <GlideIn key={k} progress={textProgress} start={0.52 + i * 0.11}>
                  <a
                    href={href}
                    target={target}
                    download={download}
                    rel={target ? 'noopener noreferrer' : undefined}
                    className="flex justify-between items-center gap-4 py-5 border-b border-[var(--color-line)] hover:pl-3 transition-[padding-left] duration-[300ms] group"
                  >
                    <span className={label}>{k}</span>
                    <span className="min-w-0 text-[14px] text-[var(--color-fg)] inline-flex items-center gap-2.5">
                      <span className="min-w-0 [overflow-wrap:anywhere]">{v}</span>
                      <span className="inline-block group-hover:translate-x-1 group-hover:-translate-y-1 transition-[translate] duration-[300ms]">
                        {arr}
                      </span>
                    </span>
                  </a>
                  </GlideIn>
                ))}
              </div>
          </div>

          {/* Right: form, with the message box taking up the spare height */}
          <div ref={formRef} className="h-full">
            <motion.div
              className="h-full origin-bottom motion-reduce:!opacity-100 motion-reduce:![transform:none]"
              style={{ y: formY, rotateY: formTilt, scale: formScale, opacity: formOpacity, transformPerspective: 1100 }}
            >
            <form
              onSubmit={handleSubmit}
              className="flex h-full flex-col gap-6 rounded-[14px] border border-[var(--color-line-strong)] bg-[var(--color-paper)] p-[clamp(20px,3vw,40px)]"
            >
              <div className="grid grid-cols-2 gap-5 max-[540px]:grid-cols-1">
                <div className="flex flex-col gap-2">
                  <label htmlFor="contact-name" className={label}>Name</label>
                  <input id="contact-name" name="name" required type="text" autoComplete="name" placeholder="Your name" className={field} />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="contact-email" className={label}>Email</label>
                  <input id="contact-email" name="email" required type="email" autoComplete="email" placeholder="you@company.com" className={field} />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="contact-subject" className={label}>Subject</label>
                <input id="contact-subject" name="subject" type="text" placeholder="What’s this about?" className={field} />
              </div>

              <div className="flex flex-1 flex-col gap-2">
                <label htmlFor="contact-message" className={label}>Message</label>
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  placeholder="Tell me what’s going on…"
                  className={`${field} min-h-[180px] flex-1 resize-none leading-[1.6]`}
                />
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="submit"
                  disabled={status === 'sending' || status === 'sent'}
                  className="w-full rounded-full border border-[var(--color-fg)] bg-[var(--color-fg)] py-4 text-[14px] font-medium text-[var(--color-bg)] cursor-pointer transition-[background-color,color,opacity] duration-[250ms] hover:bg-[var(--color-bg)] hover:text-[var(--color-fg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-fg)] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {status === 'sending' ? 'Sending…' : status === 'sent' ? 'Sent ✓' : 'Send message'}
                </button>
                <p role="status" className="text-center text-[13px] text-red-500 empty:hidden">
                  {status === 'error' ? 'Something went wrong. Please email me directly instead.' : ''}
                </p>
              </div>
            </form>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}
