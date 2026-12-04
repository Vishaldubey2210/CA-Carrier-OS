import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'About EZapply — Universal Career OS',
  description:
    'Learn how EZapply helps professionals across Engineering, Law, Management, Finance & CA, Healthcare, Design, and Public Sector find verified roles.',
  path: '/about',
});

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}

