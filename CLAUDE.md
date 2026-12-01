# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev       # Start dev server at localhost:3000
npm run build     # Static export to /out (output: 'export')
npm run lint      # ESLint (no test suite exists)
```

No test framework is configured.

## Architecture

This is a **statically exported** Next.js 16 portfolio site (`output: 'export'`). All pages are pre-rendered at build time — there is no server runtime. `next/image` optimization is disabled (`images: { unoptimized: true }`) because static export has no image server.

### Content layer

All site content lives in `src/content/`:
- `site.ts` — personal info, bio, stats, roles (used across multiple components)
- `experience.ts` — typed `Job[]` array, plus a `companies` map (website URL and logo-tile brand colour, keyed by `Job.company`). Rendered by `Experience.tsx` → `ExperienceUptime.tsx` as a status page: one row per company, one bar per month. Jobs with the same `company` share a row. The logo artwork lives in `ui/CompanyLogo.tsx`; the LeadSquared mark and colour there are approximations until an official SVG is supplied. "Now" comes from the visitor's clock (`useSyncExternalStore`, with the build month as the server snapshot), so the bars, durations and uptime footer move forward every month without a rebuild.
- `skills.ts` — skills data rendered by `Skills.tsx`
- `projects/*.mdx` — one MDX file per project with gray-matter frontmatter (`title`, `slug`, `date`, `tags`, `featured`, `order`, `summary`)

Some copy is hardcoded in components, including the Hero tagline, section headings, Contact text, Nav and Footer. The LinkedIn handle and résumé size label in `Contact.tsx` are also typed out by hand. Search `src/components/` too when changing copy.

**To add a project:** create a new `.mdx` file in `src/content/projects/` with the required frontmatter fields. The `order` field controls sort order; `featured: true` surfaces it on the homepage. Card illustrations are matched by slug in the `ILLUSTRATIONS` map in `ui/ProjectCard.tsx`; a new or renamed slug gets the generic dot-grid image unless you add it there.

### Project data flow

`src/lib/projects.ts` reads MDX files at build time using `fs` + `gray-matter`. This module is **Node.js only** (uses `fs`) — do not import it in client components. The dynamic route `src/app/projects/[slug]/page.tsx` uses `generateStaticParams()` to pre-render all project pages.

**MDX gotcha:** `gray-matter` returns the file body as a raw string, and `src/app/projects/[slug]/page.tsx` injects it **as-is** via `dangerouslySetInnerHTML`. Nothing converts Markdown to HTML. The `@mdx-js`/`@next/mdx` packages only handle `.mdx` files used as pages (`pageExtensions`), not project bodies. So Markdown syntax (`##`, `-` lists) in project files is not rendered as formatting; only raw HTML is. JSX components won't work either. Adding a Markdown→HTML step (e.g. in `getAllProjects()`) would require a new dependency. All three current project files use Markdown headings and lists, so this affects their detail pages. The page also uses `prose` classes, but the Tailwind typography plugin is not in `package.json`.

### Routing

- `/` — single-page portfolio with all sections (Hero, About, Experience, Projects, Skills, Contact)
- `/projects` — project listing
- `/projects/[slug]` — individual project detail page (MDX content rendered via `dangerouslySetInnerHTML`)

### SEO & analytics

- `src/app/sitemap.ts` and `src/app/robots.ts` are metadata routes. Each **must** export `dynamic = 'force-static'`, because Next 16 won't emit `sitemap.xml`/`robots.txt` under `output: 'export'` without it. The sitemap gets project URLs from `getAllProjects()`, so new MDX files show up in it automatically.
- Site-wide metadata (title template `%s | <name>`, OpenGraph, Twitter, canonical) lives in `src/app/layout.tsx`. The base URL `https://jagmeet.cloud` is hardcoded separately in `layout.tsx`, `sitemap.ts`, and `robots.ts`. If the domain changes, update all three. No `og:image` is set yet.
- `GoogleAnalytics.tsx` loads gtag through `next/script` and renders `null` when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is empty. `.env.production` is committed with the variable left blank as a placeholder. The real ID is injected only by the prod CI build (see Deployment), so analytics never runs locally or on staging.

### Styling

Tailwind CSS v4 with CSS custom properties for theming. Design tokens (`--color-fg`, `--color-fg-muted`, `--color-line`, etc.) are defined in `globals.css` and used throughout via inline Tailwind classes. Fonts are referenced via CSS variables (`--font-display`, `--font-mono`).

Dark mode is toggled by `next-themes`, which adds/removes `class="dark"` on `<html>`. Every page load opens in light mode: an inline script in `layout.tsx` (it must stay above `ThemeProvider`) clears the saved choice, and the OS setting is ignored. A dark choice lasts only until a full reload, so use `next/link` for in-site navigation. Dark mode overrides are defined as `html.dark { ... }` in `globals.css` — not via `@media (prefers-color-scheme)`.

Font variables follow a two-step pattern: Next.js injects `--font-display-loaded` / `--font-mono-loaded` once fonts are ready; CSS falls back to the stack in `--font-display` / `--font-mono` to avoid FOUT.

Use `cn()` from `src/lib/utils.ts` (a `clsx` wrapper) for conditional Tailwind classes throughout the codebase.

### Client boundary

Any component using Framer Motion, `next-themes`, or browser APIs must be a Client Component (`'use client'`). `src/lib/projects.ts` uses Node.js `fs` — never import it from a Client Component.

### UI primitives

`src/components/ui/` contains reusable interactive primitives:
- `RevealOnScroll.tsx` — Framer Motion scroll-triggered entrance animation
- `MagneticButton.tsx` — cursor-attracted button using Framer Motion
- `Cursor.tsx` — custom cursor implementation (currently unused: nothing imports it)
- `ProjectCard.tsx` — project card used by the homepage and `/projects` listing
- `dotted-surface.tsx` (exports `DottedSurface`) — Three.js animated particle grid used as the Hero section background

`three` is used only by `dotted-surface.tsx`.

`InlineScript.tsx` renders a `<script>` that runs during the first HTML parse but is marked `type="text/plain"` in the browser copy, so hydration neither re-runs it nor warns. `ThemeProvider` passes the same `inertInBrowser` props to next-themes' own script. Use it for any new pre-hydration inline script.

### Scroll-driven home page

The homepage transitions are tied to scroll position, not triggered once on entry. Several files must stay in sync:

- **Autoplay between sections.** `ui/ScrollAutopilot.tsx` (mounted in `page.tsx`) takes over scrolling between three stops: the top of the hero, About landed, and Experience's uptime card landed. One wheel, swipe or arrow/space press between two stops plays a scripted scroll to the next stop (6.5s down to About, 7.5s down to Experience). Each leg follows waypoints through a smooth monotone curve, defined in `src/lib/autopilotTiming.ts` (`DEFAULT_CONFIG`). Hero → About goes into slow motion while the dots converge (points set by merge progress, via `remainingAtMerge` in `aboutTiming.ts`), then speeds back up for the final merge. Tune it live at `/?tune` in dev: `ui/AutopilotTuner.tsx` has sliders, speed graphs, Play buttons and Copy values, and is never rendered in production. Scrolling up plays the same leg back, faster. Input is swallowed while a leg plays and for the momentum tail after it lands. Dragging the scrollbar cancels it. Below the last stop, and with reduced motion, scrolling is native. The second leg follows waypoints (pin end, landing start), so the dissolve, the murmuration and the landings each get their share of the time. Its last stop must match the landing range in `AboutToExperience.tsx` (card top 90% → 40% of the screen). `ScrollCue` just fires `AUTOPILOT_EVENT`.
- **Hero → About.** The `DottedSurface` dots merge into the About portrait while About's contents lift. Both read their timing from `src/lib/aboutTiming.ts` (`remainingScroll`, `mergeProgress`, `aboutLift`). Change the timing there, not in either component.
- **Frame ordering.** These run in Framer Motion's frame loop in a deliberate order: scrolling in `frame.update` (ScrollAutopilot), About's lift in `frame.preRender`, the dots in `frame.postRender`. That keeps the scroll, About and the dots in the same frame. Keep new per-frame scroll code in the matching stage, and scroll with `behavior: 'instant'`.
- **Landing offset.** Every landing calculation subtracts the section's `scroll-margin-top`, which comes from `section[id] { scroll-margin-top: 80px }` in `globals.css`. If you change that value, all of them move together.
- **About → Experience.** `AboutToExperience.tsx` wraps About in `.ax-track`. About pins (`.ax-pin`, sticky, `--ax-pin-top` set in JS so its bottom stays on screen) over a real `.ax-spacer` element. Padding or `::after` don't give a sticky element room to travel. The wrapper also carries `about-rise`, because a sticky element with that −100vh margin never sticks. While About is pinned, a fixed canvas runs `src/lib/crowScatter.ts`: the portrait (`/me.png`, read through canvas, so it must stay same-origin) dissolves into sand and birds. The birds circle, then land in the bars as the uptime card rises. Hooks are `data-ax` attributes in `About.tsx` and `data-ax-bar`/`data-k`/`data-own`/`data-live` on the bars in `ExperienceUptime.tsx`. Everything is driven by scroll position plus the clock, so it reverses on scroll up. Reduced motion turns off the pin, the canvas and the bar styling.
- **Other sections** use scroll-linked springs that share `smoothScroll` from `RisingHeading.tsx`. These are `RisingHeading` (word-by-word headings in Projects/Skills), `ProjectsDeck` in `ProjectsReveal.tsx` (cards dealt out from a stack), and `FooterPanel`/`FooterItem` in `FooterReveal.tsx` (the footer opens to full width as the page ends). `RevealOnScroll` is the simpler one-shot entrance used elsewhere.
- **Reduced motion.** Each motion element opts out with `motion-reduce:![transform:none]` / `!opacity-100` classes (or a `prefers-reduced-motion` check in JS). Do the same for new ones.

### Skills rack

`Skills.tsx` (server) passes `skillGroups` from `src/content/skills.ts` to `SkillsRack.tsx` (client), which draws each group as a server-rack unit and each pill as a drive bay. Unit height is `ceil(pills / 4)` U. Adding a group or pill needs no component changes; `slug` and `blurb` are optional. Per-unit LED colours come from the `--spec-*` tokens by index (dark mode only). Light vs dark LED styling lives in the `.rack-*` classes at the bottom of `globals.css`, driven by `html.dark`, so the component never reads the theme in JS.

### Design docs

`docs/superpowers/specs/` and `docs/superpowers/plans/` hold dated design specs and implementation plans for past redesigns (the old skills constellation, project cards). The constellation docs are historical; it has been replaced by the rack. Check them before changing those features.

### Path alias

`@/*` resolves to `src/*` (configured in `tsconfig.json`). Use `@/` for all internal imports.

### Content with embedded HTML

`site.bio` in `src/content/site.ts` contains HTML string fragments (e.g. `<strong>`, `<a>` tags) rendered via `dangerouslySetInnerHTML` in `About.tsx`. When editing bio copy, write valid HTML, not JSX.

### Contact form

`Contact.tsx` posts to `https://formspree.io/f/placeholder`. This is a placeholder; the form needs a real Formspree form ID to work.

## Deployment

GitHub Actions (`.github/workflows/deploy.yml`) deploys on **manual trigger only** (`workflow_dispatch` — pushing to `main` or `development` does *not* auto-deploy; run it from the Actions tab):
- `main` → production S3 bucket + CloudFront invalidation (`/*`); build gets `NEXT_PUBLIC_GA_MEASUREMENT_ID` from the `Production` environment's `NEXT_PUBLIC_GA_MEASUREMENT_ID` variable (GA4 only runs in prod)
- `development` → staging S3 bucket + CloudFront invalidation (`/*`); no GA4 var, so analytics stays off there

**Caching differs by environment.** Staging uploads everything with `max-age=0,must-revalidate`. Prod first uploads everything except `*.html` and `*.json` as `max-age=31536000,immutable`, then uploads the rest with `max-age=0,must-revalidate`. So in prod, `sitemap.xml`, `robots.txt`, the `.txt` page data files Next generates, and unhashed `public/` files such as `resume.pdf` and `me.png` are also `immutable`. A CloudFront invalidation doesn't clear browser caches, so give a replaced public file a new name and update the references to it. The second sync's `--include` flags have no filtering effect without a preceding `--exclude "*"`; it uploads the right files only because the first sync has already uploaded the others.

Auth uses OIDC (no stored access keys). Config comes from repo/environment variables (`AWS_REGION`, `S3_BUCKET`, `CLOUDFRONT_DIST_ID`) plus the `AWS_OIDC_ROLE_ARN` secret, scoped per GitHub Environment (`Development` / `Production`).
