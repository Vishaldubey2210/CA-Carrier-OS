import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Explore Verified Jobs Across All Careers | EZapply',
  description:
    'Search and filter verified job openings across Engineering, Law (LLB/LLM), Management (BBA/MBA), Finance & CA, Healthcare, Design, Science, and Government/NGOs.',
  path: '/jobs',
  keywords: ['Verified Jobs', 'Engineering Jobs', 'Law Jobs', 'MBA Jobs', 'Finance Jobs', 'Remote Jobs'],
});

export default function JobsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

