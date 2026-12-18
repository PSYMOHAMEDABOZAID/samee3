import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'اختبارات قرآنية',
  description: 'اختبر معلوماتك في القرآن الكريم والسنة النبوية.',
  alternates: { canonical: '/quiz' },
  openGraph: { title: 'اختبارات قرآنية | مصحف سميع', description: 'اختبر معلوماتك في القرآن الكريم والسنة النبوية.', url: '/quiz' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
