import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Finance & CA Articleship Sub-Hub | EZapply',
  description:
    'Specialized Finance & CA sub-hub for verified CA Articleship (Form 102/103), Industrial Training (Form 104), and 5,000+ CA firm contacts.',
  path: '/articleship',
});

export default function ArticleshipLayout({ children }: { children: React.ReactNode }) {
  return children;
}

