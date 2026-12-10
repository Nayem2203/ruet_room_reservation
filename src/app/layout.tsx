import type { Metadata } from 'next'
import './globals.css'
import { Suspense } from 'react'
import { Plus_Jakarta_Sans, Space_Grotesk, JetBrains_Mono, Noto_Sans_Bengali } from 'next/font/google'
import { Navbar } from '@/frontend/components/layout/Navbar'
import { MobileBottomNav } from '@/frontend/components/layout/MobileBottomNav'
import { SiteFooter } from '@/frontend/components/layout/SiteFooter'
import { ThemeProvider } from '@/frontend/components/theme/ThemeProvider'
import { LocaleProvider } from '@/frontend/components/i18n/LocaleProvider'

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-bn',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'RUET Room Reservation System | Rajshahi University of Engineering & Technology',
  description:
    'Official academic and central room booking portal for students, faculties, departments, and university clubs at RUET.',
}

const themeInitScript = `
(function(){
  try {
    var t = localStorage.getItem('ruet_theme_preference');
    var d = t === 'dark' || ((!t || t === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (d) document.documentElement.classList.add('dark');
  } catch(e) {}
})();
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`h-full ${plusJakartaSans.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${notoSansBengali.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)]">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <ThemeProvider>
          <LocaleProvider>
            <Suspense
              fallback={
                <div className="h-[52px] border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              }
            >
              <Navbar />
            </Suspense>
            <main id="main-content" className="flex-1 w-full pb-20 md:pb-0">
              {children}
            </main>
            <SiteFooter />
            <MobileBottomNav />
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
