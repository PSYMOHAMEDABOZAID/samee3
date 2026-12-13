import type { MetadataRoute } from 'next'

const BASE = process.env.SAMEE3_PUBLIC_ORIGIN || 'https://samee3.pmz-app.workers.dev'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/admin', '/messages', '/profile', '/teacher', '/report', '/auth'],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  }
}
