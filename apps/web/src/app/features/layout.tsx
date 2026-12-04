import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Platform Features — Resume Studio, Cold Mailer & Interview Prep | EZapply',
  description:
    'Explore EZapply features: universal job discovery, ATS resume tailoring, 450/day Gmail cold outreach, and AI interview preparation across all careers.',
  path: '/features',
});

export default function FeaturesLayout({ children }: { children: React.ReactNode }) {
  return children;
}

