'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { CrowScatter, ERODE_FROM, clamp01, easeBack, easeIn, easeOut, lerp, seg, type Target } from '@/lib/crowScatter'

// About → Experience. About stays pinned (.ax-pin inside .ax-track, see globals.css) while its text
// drifts off and the portrait turns to sand and birds. About then scrolls away as usual, the birds keep
// circling on a fixed canvas, and as the uptime card rises each month's bird lands in its bar.
// The DOM hooks it reads are data-ax attributes in About.tsx and ExperienceUptime.tsx.
/** Height of the fixed nav: content below it counts as on screen */
const NAV = 80

export default function AboutToExperience({ children }: { children: ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const track = trackRef.current, canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!track || !canvas || !ctx) return

    const img = new Image()
    img.src = '/me.png'
    const fx = new CrowScatter(img)
    let raf = 0, frameNo = 0, ink = '#0a0a0a', up = '#16a34a', cleared = false
    let pinTopSet = NaN
    const styled = new WeakMap<HTMLElement, string>()
    // Writes a style only when it changed, so idle frames touch nothing
    const put = (el: HTMLElement, key: string, apply: () => void) => {
      if (styled.get(el) === key) return
      styled.set(el, key)
      apply()
    }

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop)
      const about = document.getElementById('about')
      const portrait = about?.querySelector<HTMLElement>('[data-ax="portrait"]')
      const card = document.querySelector<HTMLElement>('[data-ax="card"]')
      if (!about || !portrait || !card) return
      const vw = window.innerWidth, vh = window.innerHeight

      // About lands and pins with its content centred in the space below the nav, but never with its
      // top tucked under the nav or its bottom cut off when it can fit. This is also About's scroll
      // landing (scroll-margin-top), so the hero's dot merge, ScrollAutopilot and #about links all agree
      const content = about.firstElementChild as HTMLElement | null
      const aboutH = about.offsetHeight
      const centred = content ? (vh + NAV) / 2 - (content.offsetTop + content.offsetHeight / 2) : NAV
      const lo = Math.min(NAV, vh - aboutH), hi = Math.max(NAV, vh - aboutH)
      const pinTop = Math.round(Math.min(hi, Math.max(lo, centred)))
      if (pinTop !== pinTopSet) {
        about.style.setProperty('--ax-pin-top', `${pinTop}px`)
        about.style.scrollMarginTop = `${pinTop}px`
        pinTopSet = pinTop
      }
      const distance = Math.max(1, track.offsetHeight - about.offsetHeight)
      const pin = clamp01((pinTop - track.getBoundingClientRect().top) / distance)
      const cardTop = card.getBoundingClientRect().top
      // Landing runs from card top at 90% of the screen to 40%, so it ends with the whole card in view.
      // ScrollAutopilot stops exactly there (keep the two in step)
      const land = clamp01((vh * 0.9 - cardTop) / (vh * 0.5))

      // About's text leaves with the wind; the real portrait hides while the canvas copy dissolves
      const out = seg(pin, 0, 0.22)
      about.querySelectorAll<HTMLElement>('[data-ax="about-fade"]').forEach((el) => put(el, out.toFixed(3), () => {
        if (out === 0) { el.style.opacity = ''; el.style.transform = ''; return }
        el.style.opacity = String(1 - out)
        el.style.transform = `translate(${-40 * easeIn(out)}px, ${-14 * easeIn(out)}px)`
      }))
      const hide = pin >= ERODE_FROM
      put(portrait, hide ? 'h' : 's', () => { portrait.style.visibility = hide ? 'hidden' : '' })

      // One target per month: the bar in the row that owns that month
      const bars = [...card.querySelectorAll<HTMLElement>('[data-ax-bar]')]
      const owners = bars.filter((b) => b.dataset.own === '1')
      const total = owners.length
      const targets: Target[] = new Array(total)
      owners.forEach((b) => {
        const r = b.getBoundingClientRect()
        targets[Number(b.dataset.k)] = { x: r.left, y: r.top, w: r.width, h: r.height, live: b.dataset.live === '1' }
      })

      // Sub-pixel rounding can stop the scroll a hair short of land = 1; that still counts as done
      const idle = pin < ERODE_FROM || land >= 0.995
      if (frameNo++ % 30 === 0) {
        const cs = getComputedStyle(document.documentElement)
        ink = cs.getPropertyValue('--color-fg').trim() || ink
        up = cs.getPropertyValue('--up').trim() || up
      }

      // Canvas sized to the screen
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
        canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr)
        cleared = false
      }

      let landAt = new Float32Array(total), squash = new Float32Array(total)
      if (idle) {
        if (!cleared) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); cleared = true }
        const done = land >= 0.995 ? 1 : 0
        landAt = landAt.fill(done); squash = squash.fill(done)
      } else {
        cleared = false
        const pr = portrait.getBoundingClientRect()
        fx.prepare(pr.width, pr.height, dpr, total, vw < 700)
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        const center = { x: vw * 0.56, y: Math.min(vh * 0.5, Math.max(vh * 0.16, cardTop - vh * 0.06)) }
        const res = fx.draw(ctx, { time, vw, vh, pin, land, portrait: { x: pr.left, y: pr.top, w: pr.width, h: pr.height }, center, targets, ink, up })
        landAt = res.landAt; squash = res.squash
      }

      // Bars wait as empty slots until their bird lands, then settle with a squash
      bars.forEach((b) => {
        const k = Number(b.dataset.k)
        const own = b.dataset.own === '1'
        const landed = own ? landAt[k] >= 0.92 : land >= 0.99
        const sq = own ? squash[k] : landed ? 1 : 0
        const state = !landed ? 'wait' : sq > 0 && sq < 1 ? `sq${sq.toFixed(2)}` : 'done'
        put(b, state, () => {
          if (state === 'wait') { b.style.background = 'var(--color-line)'; b.style.transform = ''; return }
          b.style.background = ''
          if (state === 'done') { b.style.transform = ''; b.style.transformOrigin = ''; return }
          b.style.transformOrigin = '50% 100%'
          b.style.transform = `scale(${lerp(1.25, 1, easeOut(sq))}, ${lerp(0.55, 1, easeBack(sq))})`
        })
      })
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      document.querySelectorAll<HTMLElement>('[data-ax-bar], [data-ax="about-fade"], [data-ax="portrait"]').forEach((el) => {
        el.style.background = ''; el.style.transform = ''; el.style.transformOrigin = ''; el.style.opacity = ''; el.style.visibility = ''
      })
      document.getElementById('about')?.style.removeProperty('scroll-margin-top')
    }
  }, [])

  return (
    // about-rise (the pull-up over the hero) lives here, not on About: a sticky element with a large
    // negative margin never sticks
    <div ref={trackRef} className="about-rise ax-track">
      {children}
      <div aria-hidden className="ax-spacer" />
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-40 h-full w-full motion-reduce:hidden" />
    </div>
  )
}
