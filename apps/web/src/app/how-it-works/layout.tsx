import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'How EZapply Works — From Career Profile to Direct Outreach',
  description:
    'Step-by-step guide to discovering verified jobs, tailoring resumes, and sending direct applications on EZapply.',
  path: '/how-it-works',
});

export default function HowItWorksLayout({ children }: { children: React.ReactNode }) {
  return children;
}

