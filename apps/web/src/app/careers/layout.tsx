import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Career Tracks & Open Positions | EZapply',
  description:
    'Browse all 8 universal career tracks on EZapply: Engineering, Law (LLB/LLM), Business (BBA/MBA), Finance & CA, Healthcare, Design, Science, and Public Sector.',
  path: '/careers',
});

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return children;
}

