'use client'

/**
 * Props for a script that must run while the HTML is first read. If React ever has to rebuild the
 * page in the browser, it would not run the script again and warns about it, unless the tag is marked
 * as plain data. The server sends no type (so it runs); the browser's copy is marked "text/plain"
 */
export const inertInBrowser = typeof window === 'undefined' ? undefined : { type: 'text/plain' }

export default function InlineScript({ html }: { html: string }) {
  return <script {...inertInBrowser} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
}
