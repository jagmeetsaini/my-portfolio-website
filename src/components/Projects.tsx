import Link from 'next/link'
import { getFeaturedProjects } from '@/lib/projects'
import RevealOnScroll from './ui/RevealOnScroll'
import { ProjectsDeck } from './ProjectsReveal'
import RisingHeading from './ui/RisingHeading'

export default function Projects() {
  // Send only what the cards show to the client, not each project's full body
  const projects = getFeaturedProjects().map(({ slug, title, summary, tags }) => ({ slug, title, summary, tags }))

  return (
    <section className="py-[clamp(100px,14vh,180px)]" id="projects">
      <div className="max-w-[1440px] mx-auto px-[clamp(20px,5vw,80px)]">
        <div className="mb-16">
          <div className="flex items-center justify-between mb-3.5">
            <span className="font-[var(--font-mono-loaded,var(--font-mono))] text-[11px] text-[var(--color-fg-faint)] uppercase tracking-[0.1em]">
              projects
            </span>
            <span className="font-[var(--font-mono-loaded,var(--font-mono))] text-[12px] text-[var(--color-fg-muted)] tracking-[0.04em]">
              work & side projects
            </span>
          </div>
          <RisingHeading
            text="Things I've shipped."
            className="font-[var(--font-display-loaded,var(--font-display))] font-medium tracking-[-0.035em] leading-none max-w-[16ch]"
            fontSize="clamp(36px,5.5vw,72px)"
          />
        </div>

        <ProjectsDeck projects={projects} />

        <RevealOnScroll delay={120}>
          <div className="flex items-center justify-between mt-8">
            <span className="font-[var(--font-mono-loaded,var(--font-mono))] text-[11px] text-[var(--color-fg-faint)] tracking-[0.04em]">{'// explore more of my projects'}</span>
            <Link
              href="/projects"
              className="font-[var(--font-mono-loaded,var(--font-mono))] text-[13px] tracking-[0.04em] border border-[var(--color-fg)] rounded-full px-6 py-3 hover:bg-[var(--color-fg)] hover:text-[var(--color-bg)] transition-colors duration-[300ms] shrink-0"
            >
              See all projects ↗
            </Link>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  )
}
