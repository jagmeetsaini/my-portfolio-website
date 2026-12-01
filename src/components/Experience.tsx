import RevealOnScroll from './ui/RevealOnScroll'
import ExperienceUptime from './ExperienceUptime'
import { monthIndex } from '@/lib/months'

// Experience as a status page: one component per company, one bar per month since the first role.
// The month the page was built in is only the starting point; the browser moves it to today.
export default function Experience() {
  const builtAt = monthIndex(new Date())

  return (
    <section className="py-[clamp(100px,14vh,180px)]" id="experience">
      <div className="max-w-[1440px] mx-auto px-[clamp(20px,5vw,80px)]">
        <RevealOnScroll>
          <div className="mb-14">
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
              Five years making
              <br />
              production behave.
            </h2>
          </div>
        </RevealOnScroll>

        <ExperienceUptime builtAt={builtAt} />
      </div>
    </section>
  )
}
