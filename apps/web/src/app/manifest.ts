import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'EZapply — Universal Career OS',
    short_name: 'EZapply',
    description:
      'Universal job discovery, AI resume tailoring, and direct outreach across Engineering, Law, Management, Finance & CA, Healthcare, Design, Science, and Public Sector.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#09090b',
  };
}

