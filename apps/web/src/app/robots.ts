import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ezapply.work';
  const disallowPrivate = [
    '/api/',
    '/dashboard',
    '/career',
    '/resumes',
    '/interviews',
    '/practice',
    '/growth',
    '/billing',
    '/settings',
    '/onboarding',
    '/admin',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: disallowPrivate,
      },
      {
        userAgent: ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'],
        allow: ['/', '/jobs', '/careers', '/features', '/pricing', '/faq', '/llms.txt'],
        disallow: disallowPrivate,
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
