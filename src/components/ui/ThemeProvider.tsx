'use client'

import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { inertInBrowser } from './InlineScript'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange={false} scriptProps={inertInBrowser}>
      {children}
    </NextThemesProvider>
  )
}
