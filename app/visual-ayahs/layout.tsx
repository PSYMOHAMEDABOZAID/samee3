import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'آيات مصوّرة',
  description: 'آيات قرآنية مصوّرة بخلفيات جميلة للمشاركة والحفظ.',
  alternates: { canonical: '/visual-ayahs' },
  openGraph: { title: 'آيات مصوّرة | مصحف سميع', description: 'آيات قرآنية مصوّرة بخلفيات جميلة للمشاركة والحفظ.', url: '/visual-ayahs' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
