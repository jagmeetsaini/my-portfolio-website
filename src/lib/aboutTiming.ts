// Shared timing for the hero to About transition. The bouncing dots and the About section both read
// these, so they stay in step. Everything is measured from the section itself, which never moves;
// only its contents are lifted.

/** How far ahead of landing About starts rising early, in screen heights */
const LIFT_RANGE = 1.5
/** Scroll distance over which the dots merge into the portrait, in screen heights */
const MERGE_SPAN = 0.75

/** Pixels of scroll left before the page rests on the section; negative once past it */
export function remainingScroll(section: HTMLElement) {
  const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0
  return section.getBoundingClientRect().top - margin
}

/** 0 as the dots start to gather, 1.1 when the page rests on About */
export function mergeProgress(remaining: number, screen: number) {
  return 1.1 - remaining / (MERGE_SPAN * screen)
}

/** Inverse of mergeProgress: scroll left before landing at which the merge reaches `merge` */
export function remainingAtMerge(merge: number, screen: number) {
  return (1.1 - merge) * MERGE_SPAN * screen
}

/**
 * Upward offset (zero or negative) for About's contents. They rush up early and then barely move,
 * so the portrait forms high on the screen. Zero, with no jump in speed, at both ends
 */
export function aboutLift(remaining: number, screen: number) {
  const range = LIFT_RANGE * screen
  if (remaining <= 0 || remaining >= range) return 0
  const t = remaining / range
  return range * (t * t * t * (3 - 2 * t) - t)
}
