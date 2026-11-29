import Link from 'next/link'
import { site } from '@/content/site'
import { getFeaturedProjects } from '@/lib/projects'
import FooterWordmark from './ui/FooterWordmark'
import { FooterItem, FooterPanel } from './ui/FooterReveal'

const linkClass = 'text-[15px] text-[var(--color-fg-soft)] transition-colors duration-[200ms] hover:text-[var(--color-fg)] hover:underline underline-offset-4'

const iconClass = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--color-line)] bg-[var(--color-bg)] text-[var(--color-fg)] transition-[background-color,color,border-color,translate] duration-[250ms] hover:-translate-y-0.5 hover:border-[var(--color-fg)] hover:bg-[var(--color-fg)] hover:text-[var(--color-bg)]'

// Root-relative so they also work from the project pages
const sections = ['About', 'Experience', 'Projects', 'Skills', 'Contact'].map((label) => ({
  label,
  href: `/#${label.toLowerCase()}`,
}))

export default function Footer() {
  const year = new Date().getFullYear()
  const columns = [
    { title: 'Explore', links: sections },
    {
      title: 'Work',
      links: [
        ...getFeaturedProjects().map((p) => ({ label: p.title, href: `/projects/${p.slug}` })),
        { label: 'All projects', href: '/projects' },
      ],
    },
  ]

  return (
    <FooterPanel className="bg-[var(--color-paper)] pt-20">
      <div className="max-w-[1440px] mx-auto px-[clamp(20px,5vw,80px)]">

        <div className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-x-8 gap-y-14 max-[900px]:grid-cols-3 max-[600px]:grid-cols-2">
          {/* Brand */}
          <FooterItem start={0.08} className="max-[900px]:col-span-full">
            <Link href="/" className="inline-flex items-center gap-3">
              <span aria-hidden className="relative h-3 w-3 flex-none">
                <span className="status-ping absolute inset-0 rounded-full bg-[#22c55e]" />
                <span className="absolute inset-0 rounded-full bg-[#22c55e]" />
              </span>
              <span className="flex items-baseline text-[26px] leading-none">
                <span className="font-semibold tracking-[-0.01em]">JAGMEET</span>
                <span className="italic text-[var(--color-fg-muted)]">.cloud</span>
              </span>
            </Link>
            <p className="mt-5 max-w-[30ch] text-[18px] leading-[1.45] text-[var(--color-fg-soft)] text-balance">
              {site.pitch}
            </p>
            <div className="mt-7 flex gap-3">
              <a href={`mailto:${site.email}`} aria-label="Email" className={iconClass}>
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7.5 8 6 8-6" />
                </svg>
              </a>
              <a href={site.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className={iconClass}>
                <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3V9.75zM9.5 9.75h3.8v1.54h.05c.53-.95 1.82-1.95 3.75-1.95 4.01 0 4.75 2.5 4.75 5.76V21h-3.99v-5.23c0-1.25-.02-2.85-1.82-2.85-1.82 0-2.1 1.36-2.1 2.76V21H9.5V9.75z" />
                </svg>
              </a>
              <a href={site.resumePath} download aria-label="Download résumé" className={iconClass}>
                <svg aria-hidden width="17" height="17" viewBox="0 0 14 14" fill="none">
                  <path d="M7 2v8m0 0L3.5 6.5M7 10l3.5-3.5M2 12h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </div>
          </FooterItem>

          {columns.map((column, i) => (
            <FooterItem key={column.title} start={0.18 + i * 0.09}>
            <nav aria-label={column.title}>
              <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--color-fg)]">{column.title}</h2>
              <ul className="mt-6 grid gap-4 list-none p-0">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
            </FooterItem>
          ))}

          <FooterItem start={0.36}>
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--color-fg)]">Connect</h2>
            <ul className="mt-6 grid gap-4 list-none p-0">
              <li><a href={`mailto:${site.email}`} className={linkClass}>Email</a></li>
              <li><a href={site.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>LinkedIn</a></li>
              <li><a href={site.resumePath} download className={linkClass}>Résumé</a></li>
            </ul>
          </FooterItem>
        </div>

        <div className="mt-20 mb-10 flex flex-wrap items-center justify-between gap-4 text-[14px] text-[var(--color-fg-muted)]">
          <p>© {year} {site.name}. All rights reserved.</p>
          <a href="#" className="transition-colors duration-[200ms] hover:text-[var(--color-fg)]">Back to top ↑</a>
        </div>

        <FooterWordmark text="JAGMEET" />
      </div>
    </FooterPanel>
  )
}
