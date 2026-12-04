import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Frequently Asked Questions | EZapply',
  description:
    'Answers about verified job listings, one-time pricing, cold email outreach, and supported career tracks on EZapply.',
  path: '/faq',
});

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return children;
}

