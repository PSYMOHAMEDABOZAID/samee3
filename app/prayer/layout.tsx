import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'مواقيت الصلاة',
  description: 'مواقيت الصلاة اليومية حسب موقعك مع الأذان والتنبيهات.',
  alternates: { canonical: '/prayer' },
  openGraph: { title: 'مواقيت الصلاة | مصحف سميع', description: 'مواقيت الصلاة اليومية حسب موقعك مع الأذان والتنبيهات.', url: '/prayer' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
