import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/admin', '/messages', '/profile', '/teacher', '/report', '/auth'],
      },
    ],
    sitemap: 'https://samee3.psymohamedabozaid.workers.dev/sitemap.xml',
    host: 'https://samee3.psymohamedabozaid.workers.dev',
  }
}
