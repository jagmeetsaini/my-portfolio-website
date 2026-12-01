'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  DEFAULT_CONFIG, autopilotConfig, leg1Points, leg2Points, measureStops, speedProfile,
  type AutopilotConfig, type Leg2Point,
} from '@/lib/autopilotTiming'
import { AUTOPILOT_PLAY_EVENT } from './ScrollAutopilot'

// Dev-only panel for tuning ScrollAutopilot's pacing on the real page: open /?tune. Edits apply live
// (the next leg played uses them) and are kept in localStorage; "Copy values" gives the JSON to paste
// into DEFAULT_CONFIG in src/lib/autopilotTiming.ts. Never shown in a production build.

const KEY = 'autopilot-tune'
const noSubscribe = () => () => {}
const clone = (c: AutopilotConfig): AutopilotConfig => JSON.parse(JSON.stringify(c))

function load(): AutopilotConfig {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...clone(DEFAULT_CONFIG), ...JSON.parse(raw) } } catch {}
  return clone(DEFAULT_CONFIG)
}

const row = 'flex items-center gap-2'
const label = 'w-16 flex-none text-[var(--color-fg-muted)]'
const btn = 'rounded-full border border-[var(--color-line)] px-2.5 py-1 hover:border-[var(--color-fg)] cursor-pointer'

function Slider({ value, min, max, step, onChange, fmt }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <>
      <input type="range" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-[var(--color-fg)]" />
      <span className="w-14 flex-none text-right tabular-nums">{fmt ? fmt(value) : value}</span>
    </>
  )
}

function Graph({ cfg, leg }: { cfg: AutopilotConfig; leg: 1 | 2 }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current, s = measureStops()
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx || !s) return
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight
    cv.width = w * dpr; cv.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const pts = leg === 1 ? leg1Points(s, cfg) : leg2Points(s, cfg)
    const ms = leg === 1 ? cfg.leg1Ms : cfg.leg2Ms
    const v = speedProfile(pts, ms)
    const max = Math.max(...v, 1)
    const fg = getComputedStyle(document.documentElement).getPropertyValue('--color-fg').trim() || '#000'
    ctx.strokeStyle = fg; ctx.lineWidth = 1.5
    ctx.beginPath()
    v.forEach((sp, i) => { const x = (i / (v.length - 1)) * w, y = h - 14 - (sp / max) * (h - 24); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) })
    ctx.stroke()
    ctx.fillStyle = fg; ctx.globalAlpha = 0.5
    pts.slice(1, -1).forEach(([t]) => ctx.fillRect(t * w - 0.5, 0, 1, h - 12))
    ctx.globalAlpha = 1
    ctx.font = '10px ui-monospace, monospace'
    ctx.fillText(`peak ${Math.round(max)} px/s · slowest ${Math.round(Math.min(...v.slice(4, -4)))} px/s`, 4, h - 2)
  }, [cfg, leg])
  return <canvas ref={ref} className="h-24 w-full rounded-md bg-[var(--color-paper)]" />
}

export default function AutopilotTuner() {
  const on = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).has('tune'), () => false)
  const [cfg, setCfg] = useState<AutopilotConfig>(() => (typeof window === 'undefined' ? clone(DEFAULT_CONFIG) : load()))
  const [open, setOpen] = useState(true)
  const [copied, setCopied] = useState(false)

  // Keep the live config in step with the panel
  useEffect(() => {
    if (!on) return
    Object.assign(autopilotConfig, clone(cfg))
    try { localStorage.setItem(KEY, JSON.stringify(cfg)) } catch {}
  }, [cfg, on])

  if (process.env.NODE_ENV === 'production' || !on) return null

  const update = (fn: (c: AutopilotConfig) => void) => setCfg((c) => { const n = clone(c); fn(n); return n })
  const play = (leg: 1 | 2) => window.dispatchEvent(new CustomEvent(AUTOPILOT_PLAY_EVENT, { detail: leg }))
  const json = JSON.stringify(cfg, null, 2)

  return (
    <div data-autopilot-ignore className="fixed bottom-4 right-4 z-[95] w-[380px] max-w-[calc(100vw-32px)] rounded-[14px] border border-[var(--color-line)] bg-[var(--color-bg)] text-[11px] text-[var(--color-fg)] shadow-[0_12px_40px_-12px_rgba(0,0,0,0.25)] font-[var(--font-mono-loaded,var(--font-mono))]">
      <div className="flex items-center justify-between border-b border-[var(--color-line)] px-3 py-2">
        <b className="font-medium">Autopilot tuner</b>
        <button type="button" className={btn} onClick={() => setOpen((v) => !v)}>{open ? 'Hide' : 'Show'}</button>
      </div>
      {open && (
        <div className="grid max-h-[75vh] gap-4 overflow-auto p-3">
          {/* Leg 1 */}
          <section className="grid gap-2">
            <div className="flex items-center justify-between"><b className="font-medium">1 · Hero → About</b><button type="button" className={btn} onClick={() => play(1)}>▶ Play</button></div>
            <p className="text-[var(--color-fg-muted)]">merge: below 0 = dots still loose · 0 = start gathering · 0.66 = photo appears · 1.1 = landed</p>
            <div className={row}><span className={label}>duration</span><Slider value={cfg.leg1Ms} min={2000} max={15000} step={100} onChange={(v) => update((c) => { c.leg1Ms = v })} fmt={(v) => `${(v / 1000).toFixed(1)}s`} /></div>
            {cfg.leg1.map((p, i) => (
              <div key={i} className="grid gap-1 rounded-md border border-[var(--color-line)] p-2">
                <div className={row}><span className={label}>point {i + 1} time</span><Slider value={p.t} min={0.02} max={0.98} step={0.01} onChange={(v) => update((c) => { c.leg1[i].t = v })} fmt={(v) => `${Math.round(v * 100)}%`} /></div>
                <div className={row}><span className={label}>merge</span><Slider value={p.merge} min={-1.5} max={1.05} step={0.05} onChange={(v) => update((c) => { c.leg1[i].merge = v })} fmt={(v) => v.toFixed(2)} /></div>
                <button type="button" className={`${btn} justify-self-end`} onClick={() => update((c) => { c.leg1.splice(i, 1) })}>Remove</button>
              </div>
            ))}
            <button type="button" className={`${btn} justify-self-start`} onClick={() => update((c) => { c.leg1.push({ t: 0.5, merge: 0.4 }) })}>+ Add point</button>
            <Graph cfg={cfg} leg={1} />
          </section>

          {/* Leg 2 */}
          <section className="grid gap-2">
            <div className="flex items-center justify-between"><b className="font-medium">2 · About → Experience</b><button type="button" className={btn} onClick={() => play(2)}>▶ Play</button></div>
            <p className="text-[var(--color-fg-muted)]">pin: 0 = dissolve starts · 1 = About unpins (birds circling) · land: 0 = first bird lands · 1 = all home</p>
            <div className={row}><span className={label}>duration</span><Slider value={cfg.leg2Ms} min={2000} max={18000} step={100} onChange={(v) => update((c) => { c.leg2Ms = v })} fmt={(v) => `${(v / 1000).toFixed(1)}s`} /></div>
            {cfg.leg2.map((p, i) => (
              <div key={i} className="grid gap-1 rounded-md border border-[var(--color-line)] p-2">
                <div className={row}><span className={label}>point {i + 1} time</span><Slider value={p.t} min={0.02} max={0.98} step={0.01} onChange={(v) => update((c) => { c.leg2[i].t = v })} fmt={(v) => `${Math.round(v * 100)}%`} /></div>
                <div className={row}>
                  <select value={p.anchor} onChange={(e) => update((c) => { c.leg2[i].anchor = e.target.value as Leg2Point['anchor'] })} className="w-16 flex-none rounded border border-[var(--color-line)] bg-[var(--color-bg)]">
                    <option value="pin">pin</option>
                    <option value="land">land</option>
                  </select>
                  <Slider value={p.v} min={0} max={1} step={0.01} onChange={(v) => update((c) => { c.leg2[i].v = v })} fmt={(v) => v.toFixed(2)} />
                </div>
                <button type="button" className={`${btn} justify-self-end`} onClick={() => update((c) => { c.leg2.splice(i, 1) })}>Remove</button>
              </div>
            ))}
            <button type="button" className={`${btn} justify-self-start`} onClick={() => update((c) => { c.leg2.push({ t: 0.5, anchor: 'pin', v: 0.5 }) })}>+ Add point</button>
            <Graph cfg={cfg} leg={2} />
          </section>

          <div className={row}><span className={label}>going up</span><Slider value={cfg.reverse} min={0.3} max={1} step={0.05} onChange={(v) => update((c) => { c.reverse = v })} fmt={(v) => `${Math.round(v * 100)}% time`} /></div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={btn}
              onClick={() => { navigator.clipboard?.writeText(json).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }, () => {}) }}
            >
              {copied ? 'Copied ✓' : 'Copy values'}
            </button>
            <button type="button" className={btn} onClick={() => setCfg(clone(DEFAULT_CONFIG))}>Reset to defaults</button>
          </div>
          <textarea readOnly value={json} rows={8} className="w-full resize-y rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-2 text-[10px]" />
        </div>
      )}
    </div>
  )
}
