import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'بطاقات قرآنية',
  description: 'بطاقات آيات وأحاديث وأذكار للمشاركة.',
  alternates: { canonical: '/cards' },
  openGraph: { title: 'بطاقات قرآنية | مصحف سميع', description: 'بطاقات آيات وأحاديث وأذكار للمشاركة.', url: '/cards' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
