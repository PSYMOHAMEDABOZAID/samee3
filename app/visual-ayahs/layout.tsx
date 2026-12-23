import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'آيات مرئية',
  description: 'آيات قرآنية مصوّرة بخلفيات جميلة للمشاركة والحفظ.',
  alternates: { canonical: '/visual-ayahs' },
  openGraph: { title: 'آيات مرئية | مصحف سميع', description: 'آيات قرآنية مصوّرة بخلفيات جميلة للمشاركة والحفظ.', url: '/visual-ayahs' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
