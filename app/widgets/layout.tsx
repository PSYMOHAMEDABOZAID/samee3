import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'ودجت سميع',
  description: 'ودجت مواقيت الصلاة والأذكار لشاشتك الرئيسية.',
  alternates: { canonical: '/widgets' },
  openGraph: { title: 'ودجت سميع | مصحف سميع', description: 'ودجت مواقيت الصلاة والأذكار لشاشتك الرئيسية.', url: '/widgets' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
