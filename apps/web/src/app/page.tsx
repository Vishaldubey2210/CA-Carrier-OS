import React from 'react';
import type { Metadata } from 'next';
import { HeroSection } from '../components/home/HeroSection';
import { CareerTracksDirectory } from '../components/home/CareerTracksDirectory';
import { CoreCapabilities } from '../components/home/CoreCapabilities';
import { PricingSection } from '../components/home/PricingSection';
import { FAQSection } from '../components/home/FAQSection';
import { FinalCTA } from '../components/home/FinalCTA';
import { BackToTop } from '../components/home/BackToTop';
import { buildPageMetadata, SITE_URL } from '../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'EZapply — Universal Career OS & Smart Job Applications for Every Profession',
  description:
    'Discover verified jobs, tailor resumes, and automate direct outreach across Engineering, Law (LLB/LLM), Management (BBA/MBA), Finance & CA, Healthcare, Design, Science, and Public Sector.',
  path: '/',
  keywords: [
    'EZapply',
    'Universal Career OS',
    'Job Portal',
    'Engineering Jobs',
    'Law LLB LLM Jobs',
    'MBA BBA Jobs',
    'Finance & CA Jobs',
    'Healthcare Jobs',
  ],
});

export default function RootHomePage() {
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'EZapply',
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    description:
      'Universal Career OS for verified job openings, resume tailoring, and direct outreach across all professions worldwide.',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'IN',
    },
  };

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'EZapply',
    url: SITE_URL,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/jobs?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <>
      {/* Organization & WebSite SearchAction JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([organizationJsonLd, websiteJsonLd]) }}
      />

      {/* Skip to Content Link (Accessibility) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-black focus:text-white focus:rounded-md focus:shadow-md focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Main Home Page Sections */}
      <div id="main-content" className="flex flex-col w-full overflow-x-clip bg-transparent text-[#09090B]">
        <HeroSection />

        <div className="border-t border-white/60">
          <CareerTracksDirectory />
        </div>

        <div className="border-t border-white/60">
          <CoreCapabilities />
        </div>

        <div className="border-t border-white/60">
          <PricingSection />
        </div>

        <div className="border-t border-white/60">
          <FAQSection />
        </div>

        <div className="border-t border-white/60">
          <FinalCTA />
        </div>

        <BackToTop />
      </div>
    </>
  );
}
