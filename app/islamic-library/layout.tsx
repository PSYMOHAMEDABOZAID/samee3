import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'المكتبة الإسلامية',
  description: 'كتب إسلامية موثوقة في العقيدة والفقه والحديث والسيرة للقراءة والتحميل.',
  alternates: { canonical: '/islamic-library' },
  openGraph: { title: 'المكتبة الإسلامية | مصحف سميع', description: 'كتب إسلامية موثوقة في العقيدة والفقه والحديث والسيرة للقراءة والتحميل.', url: '/islamic-library' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
