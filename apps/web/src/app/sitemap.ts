import type { MetadataRoute } from 'next';
import { CAREER_DOMAINS } from '@ca-career-os/shared';

export function domainToSlug(domainId: string): string {
  return domainId.toLowerCase().replace(/_/g, '-');
}

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ezapply.work';
  const currentDate = new Date().toISOString();

  const staticRoutes: Array<{ path: string; freq: 'daily' | 'weekly' | 'monthly'; priority: number }> = [
    { path: '', freq: 'daily', priority: 1.0 },
    { path: '/jobs', freq: 'daily', priority: 0.95 },
    { path: '/careers', freq: 'weekly', priority: 0.9 },
    { path: '/articleship', freq: 'daily', priority: 0.8 },
    { path: '/features', freq: 'monthly', priority: 0.8 },
    { path: '/pricing', freq: 'monthly', priority: 0.8 },
    { path: '/how-it-works', freq: 'monthly', priority: 0.7 },
    { path: '/about', freq: 'monthly', priority: 0.7 },
    { path: '/faq', freq: 'monthly', priority: 0.7 },
    { path: '/contact', freq: 'monthly', priority: 0.6 },
    { path: '/help', freq: 'monthly', priority: 0.5 },
    { path: '/privacy', freq: 'monthly', priority: 0.4 },
    { path: '/terms', freq: 'monthly', priority: 0.4 },
    { path: '/security', freq: 'monthly', priority: 0.4 },
    { path: '/cookies', freq: 'monthly', priority: 0.4 },
  ];

  const careerTrackRoutes = CAREER_DOMAINS.map((d) => ({
    url: `${siteUrl}/careers/${domainToSlug(d.id)}`,
    lastModified: currentDate,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  return [
    ...staticRoutes.map((r) => ({
      url: `${siteUrl}${r.path}`,
      lastModified: currentDate,
      changeFrequency: r.freq,
      priority: r.priority,
    })),
    ...careerTrackRoutes,
  ];
}
