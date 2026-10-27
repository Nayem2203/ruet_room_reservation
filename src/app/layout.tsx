import type { Metadata } from 'next'
import './globals.css'
import { Suspense } from 'react'
import { Navbar } from '@/components/layout/Navbar'

export const metadata: Metadata = {
  title: 'RUET Room Reservation System | Rajshahi University of Engineering & Technology',
  description: 'Official academic and central room booking portal for students, faculties, departments, and university clubs at RUET.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F1F5F9]">
        <Suspense fallback={<div className="h-16 border-b border-slate-200 dark:border-slate-800" />}>
          <Navbar />
        </Suspense>
        <main className="flex-1 w-full">
          {children}
        </main>
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-8 px-4 text-center text-xs text-slate-500">
          <p>© 2026 Rajshahi University of Engineering & Technology (RUET). All rights reserved.</p>
          <p className="mt-1">Kazla, Rajshahi-6204, Bangladesh • Directorate of Students Welfare (DSW)</p>
        </footer>
      </body>
    </html>
  )
}
