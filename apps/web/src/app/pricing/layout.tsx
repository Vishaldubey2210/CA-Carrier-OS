import type { Metadata } from 'next';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Pricing — Simple One-Time Career Passes (₹99 & ₹199) | EZapply',
  description:
    'Transparent one-time pricing with zero auto-renewals. Get the ₹99 Student & Intern Pass or ₹199 Professional Pro Pass across all career tracks.',
  path: '/pricing',
});

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}

