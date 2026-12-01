'use client'

import { useEffect, useId, useMemo, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from 'react'
import { companies, experience, type Job } from '@/content/experience'
import { cn } from '@/lib/utils'
import { monthIndex } from '@/lib/months'
import CompanyLogo from './ui/CompanyLogo'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const parseMonth = (s: string) => {
  const [mo, y] = s.split(' ')
  return Number(y) * 12 + MONTHS.indexOf(mo)
}
const monthLabel = (i: number) => `${MONTHS[i % 12]} ${Math.floor(i / 12)}`
const duration = (n: number) => {
  const y = Math.floor(n / 12)
  const m = n % 12
  return [y && `${y}y`, m && `${m}m`].filter(Boolean).join(' ')
}

// The current month, read from the visitor's clock. During hydration React uses the month the page
// was built in, so the HTML matches; straight after, it switches to today. This is what moves the
// section forward every month without a rebuild.
const noSubscribe = () => () => {}

interface Role extends Job {
  s: number
  e: number
  live: boolean
}

interface Group {
  name: string
  /** Oldest first */
  roles: Role[]
  s: number
  e: number
  live: boolean
  expandable: boolean
}

const mono = 'font-[var(--font-mono-loaded,var(--font-mono))] tabular-nums'
const cols = 'grid-cols-[minmax(240px,320px)_1fr_150px] max-[860px]:grid-cols-[1fr_auto]'
const tick = (
  <svg aria-hidden viewBox="0 0 14 14" fill="none" className="mt-1 h-3.5 w-3.5 text-[var(--up)]">
    <path d="M2.5 7.4 5.6 10.3 11.5 3.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

function Dot() {
  return (
    <span aria-hidden className="relative h-2 w-2 flex-none">
      <span className="status-ping absolute inset-0 rounded-full bg-[var(--up)]" />
      <span className="absolute inset-0 rounded-full bg-[var(--up)]" />
    </span>
  )
}

function Row({ group, start, total, owners, dimmed, onHover, onTip }: {
  group: Group
  start: number
  total: number
  /** Company that owns each month (the newest one, where two overlap) */
  owners: string[]
  dimmed: boolean
  onHover: (name: string | null) => void
  onTip: (e: PointerEvent<HTMLElement> | null, month?: number) => void
}) {
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  const company = companies[group.name]
  const multi = group.roles.length > 1
  const newest = group.roles[group.roles.length - 1]
  const roleLine = group.roles.map((r) => r.role).join(' → ')
  const span = `${group.roles[0].start} to ${newest.end ?? 'present'}`

  // Each month's owner within this company (the newer role wins an overlapping month)
  const months = Array.from({ length: total }, (_, k) => {
    const m = start + k
    const role = [...group.roles].reverse().find((r) => m >= r.s && m <= r.e)
    return role ? { role, soft: multi && role !== newest } : null
  })
  const promotedAt = multi ? group.roles[1].s - start : null

  return (
    <li
      className="border-t border-[var(--color-line)] first:border-t-0"
      onPointerEnter={() => onHover(group.name)}
      onPointerLeave={() => onHover(null)}
    >
      <div
        className={cn(
          'relative grid items-center gap-x-6 px-[22px] py-5 transition-colors duration-[250ms] max-[520px]:px-4',
          cols,
          group.expandable && 'cursor-pointer hover:bg-[var(--color-paper)]'
        )}
      >
        <div className="flex min-w-0 items-center gap-3.5">
          {company && (
            <a
              href={company.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${group.name} website (opens in a new tab)`}
              title={group.name}
              className="co-logo relative z-10 grid h-12 w-12 flex-none place-items-center overflow-hidden rounded-[8px] transition-[background-color,scale] duration-[350ms] ease-[var(--ease-spring)] hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-fg)]"
              style={{ '--brand': company.brand } as CSSProperties}
            >
              <CompanyLogo company={group.name} />
            </a>
          )}
          <div className="min-w-0">
            <h3 className="text-[17px] font-medium leading-snug tracking-[-0.02em]">{group.name}</h3>
            <p className="text-[13px] text-[var(--color-fg-muted)]">
              {roleLine}
              <span className={cn(mono, 'text-[12px]')}> · {duration(group.e - group.s + 1)}</span>
            </p>
          </div>
        </div>

        <div
          className="relative z-10 max-[860px]:col-span-full max-[860px]:row-start-2 max-[860px]:mt-4"
          onClick={group.expandable ? () => setOpen((v) => !v) : undefined}
        >
          {promotedAt !== null && (
            <span
              aria-hidden
              className={cn(mono, 'absolute -top-[18px] flex -translate-x-1/2 flex-col items-center whitespace-nowrap text-[10px] text-[var(--color-fg-muted)] after:mt-0.5 after:h-1.5 after:w-px after:bg-[var(--color-fg-muted)]')}
              style={{ left: `${(promotedAt / total) * 100}%` }}
            >
              promoted
            </span>
          )}
          <div aria-hidden className="flex h-[34px] items-stretch gap-[2px] max-[520px]:gap-[1.5px]">
            {months.map((slot, k) => (
              <i
                key={k}
                // Hooks for the About → Experience birds (AboutToExperience.tsx)
                data-ax-bar={slot ? '' : undefined}
                data-k={slot ? k : undefined}
                data-own={slot ? (owners[k] === group.name ? '1' : '0') : undefined}
                data-live={slot ? (slot.role.live ? '1' : '0') : undefined}
                onPointerEnter={(e) => onTip(e, start + k)}
                onPointerLeave={() => onTip(null)}
                className={cn(
                  'min-w-0 flex-1 origin-bottom rounded-[2px] transition-[background-color,opacity,scale] duration-[350ms] ease-[var(--ease)] hover:scale-y-[1.2]',
                  !slot
                    ? 'bg-[var(--color-line)]'
                    : slot.role.live
                      ? 'bg-[var(--up)]'
                      : slot.soft
                        ? 'bg-[var(--bar-soft)]'
                        : 'bg-[var(--color-fg)]',
                  slot?.role.live && k === total - 1 && 'bar-now',
                  slot && dimmed && 'opacity-25'
                )}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3.5 whitespace-nowrap">
          {group.live ? (
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--up-text)]">
              <Dot />
              <span className="max-[520px]:hidden">Operational</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 text-[13px] text-[var(--color-fg-muted)]">
              <span aria-hidden className="h-2 w-2 flex-none rounded-full border border-[var(--color-fg-faint)]" />
              <span className="max-[520px]:hidden">Completed</span>
            </span>
          )}
          {group.expandable && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={detailsId}
              aria-label={`${open ? 'Hide' : 'Show'} what shipped at ${group.name}, ${span}`}
              onClick={() => setOpen((v) => !v)}
              className={cn(
                'inline-flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-full border transition-[rotate,background-color,color,border-color] duration-[450ms] ease-[var(--ease-spring)] after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-fg)]',
                open
                  ? 'rotate-45 border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-bg)]'
                  : 'border-[var(--color-line)] text-[var(--color-fg)]'
              )}
            >
              <svg aria-hidden width="12" height="12" viewBox="0 0 14 14" fill="none">
                <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {group.expandable && (
        <div
          id={detailsId}
          inert={!open}
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-[520ms] ease-[var(--ease)]',
            open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className={cn('grid gap-6 px-[22px] pb-7 max-[520px]:px-4', 'grid-cols-[minmax(240px,320px)_1fr] max-[860px]:grid-cols-1')}>
              <p className={cn(mono, 'text-[12px] leading-[1.8] text-[var(--color-fg-muted)]')}>
                {[newest.location, [...new Set(group.roles.map((r) => r.type).filter(Boolean))].join(' → ')]
                  .filter(Boolean)
                  .map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                <span className="block">{group.roles[0].start} → {newest.end ?? 'present'}</span>
              </p>
              <div className="grid gap-4">
                {[...group.roles].reverse().map((role) => (
                  <div key={role.start} className="grid gap-3 [&+&]:border-t [&+&]:border-dashed [&+&]:border-[var(--color-line)] [&+&]:pt-[18px]">
                    {multi && (
                      <h4 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] font-medium">
                        <span aria-hidden className={cn('h-2.5 w-2.5 rounded-[2px]', role === newest ? 'bg-[var(--color-fg)]' : 'bg-[var(--bar-soft)]')} />
                        {role.role}
                        <span className={cn(mono, 'text-[11px] font-normal text-[var(--color-fg-muted)]')}>
                          {role.start} → {role.end ?? 'present'} · {duration(role.e - role.s + 1)}
                        </span>
                      </h4>
                    )}
                    {role.lede && <p className="max-w-[62ch] text-[16px] leading-[1.6] text-[var(--color-fg-soft)]">{role.lede}</p>}
                    <ul className="grid list-none gap-2.5 p-0">
                      {role.bullets.map((bullet) => (
                        <li key={bullet} className="grid max-w-[70ch] grid-cols-[18px_1fr] gap-2.5 text-[14px] leading-[1.55] text-[var(--color-fg-soft)]">
                          {role.live ? <span className="mt-2 ml-[3px]"><Dot /></span> : tick}
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                    {role.stack.length > 0 && (
                      <ul aria-label="Tools" className="flex list-none flex-wrap gap-1.5 p-0">
                        {role.stack.map((chip) => (
                          <li key={chip} className="rounded-full border border-[var(--color-line)] bg-[var(--color-bg)] px-2.5 py-1 text-[11px] text-[var(--color-fg-muted)]">
                            {chip}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </li>
  )
}

export default function ExperienceUptime({ builtAt }: { builtAt: number }) {
  const now = useSyncExternalStore(noSubscribe, () => monthIndex(new Date()), () => builtAt)

  const { groups, start, total, covered, owners } = useMemo(() => {
    const roles: Role[] = experience.map((job) => {
      const s = parseMonth(job.start)
      return { ...job, s, e: job.end ? parseMonth(job.end) : now, live: job.end === null }
    })
    const first = Math.min(...roles.map((r) => r.s))
    const count = now - first + 1
    const byName = new Map<string, Role[]>()
    roles.forEach((r) => byName.set(r.company, [...(byName.get(r.company) ?? []), r]))
    const list: Group[] = [...byName].map(([name, rs]) => {
      const sorted = [...rs].sort((a, b) => a.s - b.s)
      return {
        name,
        roles: sorted,
        s: sorted[0].s,
        e: Math.max(...sorted.map((r) => r.e)),
        live: sorted.some((r) => r.live),
        expandable: sorted.some((r) => r.bullets.length > 0),
      }
    })
    const busy = Array.from({ length: count }, (_, k) => roles.some((r) => first + k >= r.s && first + k <= r.e)).filter(Boolean).length
    const owners = Array.from({ length: count }, (_, k) => list.find((g) => g.roles.some((r) => first + k >= r.s && first + k <= r.e))?.name ?? '')
    return { groups: list, start: first, total: count, covered: busy, owners }
  }, [now])


  const [hovered, setHovered] = useState<string | null>(null)
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null)
  useEffect(() => {
    const hide = () => setTip(null)
    window.addEventListener('scroll', hide, { passive: true })
    return () => window.removeEventListener('scroll', hide)
  }, [])
  const showTip = (e: PointerEvent<HTMLElement> | null, month?: number) => {
    if (!e || month === undefined) return setTip(null)
    const here = experience.filter((job) => {
      const s = parseMonth(job.start)
      const end = job.end ? parseMonth(job.end) : now
      return month >= s && month <= end
    })
    const r = e.currentTarget.getBoundingClientRect()
    setTip({
      text: `${monthLabel(month)} · ${here.map((j) => `${j.company} · ${j.role}`).join(' + ') || '-'}`,
      x: r.left + r.width / 2,
      y: r.top,
    })
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-3.5 gap-y-2.5 rounded-[14px] border border-[var(--color-line)] px-[22px] py-[18px] text-[15px] max-[520px]:px-4">
        <Dot />
        <b className="font-medium">All systems operational</b>
        <span className={cn(mono, 'ml-auto text-[12px] text-[var(--color-fg-muted)] max-[520px]:ml-[22px] max-[520px]:basis-full')}>
          Updated {monthLabel(now)}
        </span>
      </div>

      <div data-ax="card" className="relative overflow-hidden rounded-[14px] border border-[var(--color-line)]">
        <ol className="m-0 list-none p-0">
          {groups.map((group) => (
            <Row
              key={group.name}
              group={group}
              start={start}
              total={total}
              owners={owners}
              dimmed={hovered !== null && hovered !== group.name}
              onHover={setHovered}
              onTip={showTip}
            />
          ))}
        </ol>
        <div className={cn(mono, 'grid gap-x-6 border-t border-[var(--color-line)] bg-[var(--color-paper)] px-[22px] py-3.5 text-[11px] text-[var(--color-fg-muted)] max-[520px]:px-4', cols)}>
          <span className="max-[860px]:hidden" />
          <div className="flex items-center gap-3 whitespace-nowrap max-[860px]:col-span-full">
            <span>{total} months ago</span>
            <i aria-hidden className="h-px flex-1 bg-[var(--color-line)]" />
            <span>{((covered / total) * 100).toFixed(1)}% uptime</span>
            <i aria-hidden className="h-px flex-1 bg-[var(--color-line)]" />
            <span>Today</span>
          </div>
        </div>
      </div>

      {tip && (
        <div
          role="tooltip"
          className={cn(mono, 'pointer-events-none fixed z-[80] -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-md bg-[var(--color-fg)] px-2.5 py-1.5 text-[11px] text-[var(--color-bg)]')}
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.text}
        </div>
      )}
    </>
  )
}
