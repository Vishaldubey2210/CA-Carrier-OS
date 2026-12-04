import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CAREER_DOMAINS, CareerDomain } from '@ca-career-os/shared';
import { ArrowRight, Briefcase, CheckCircle2, GraduationCap } from 'lucide-react';
import { buildPageMetadata, SITE_URL } from '../../../lib/seo';

function domainToSlug(domainId: string): string {
  return domainId.toLowerCase().replace(/_/g, '-');
}

function findDomainBySlug(slug: string) {
  return CAREER_DOMAINS.find((d) => domainToSlug(d.id) === slug);
}

export function generateStaticParams() {
  return CAREER_DOMAINS.map((d) => ({ slug: domainToSlug(d.id) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const domain = findDomainBySlug(slug);
  if (!domain) {
    return buildPageMetadata({
      title: 'Career Track Not Found | EZapply',
      description: 'Explore all verified career tracks on EZapply.',
      path: `/careers/${slug}`,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: `${domain.label} Jobs, Skills & Career Track | EZapply`,
    description: `${domain.description} Explore verified ${domain.label} openings, degrees (${domain.degreesAndCredentials.slice(0, 4).join(', ')}), and top hiring roles on EZapply.`,
    path: `/careers/${slug}`,
    keywords: [domain.label, ...domain.degreesAndCredentials, ...domain.sampleRoles, ...domain.coreSkills],
  });
}

export default async function CareerTrackDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const domain = findDomainBySlug(slug);
  if (!domain) {
    notFound();
  }

  const pageUrl = `${SITE_URL}/careers/${slug}`;
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Career Tracks', item: `${SITE_URL}/careers` },
      { '@type': 'ListItem', position: 3, name: domain.label, item: pageUrl },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${domain.label} Career Track`,
    description: domain.description,
    url: pageUrl,
    about: domain.sampleRoles.map((role) => ({ '@type': 'Occupation', name: role })),
  };

  return (
    <main className="w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-12 text-[#09090B]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbJsonLd, collectionJsonLd]) }}
      />

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-[12.5px] text-neutral-600 mb-6 flex items-center gap-2">
        <Link href="/" className="hover:text-black no-underline text-neutral-600">Home</Link>
        <span>/</span>
        <Link href="/careers" className="hover:text-black no-underline text-neutral-600">Careers</Link>
        <span>/</span>
        <span className="font-semibold text-black">{domain.label}</span>
      </nav>

      {/* Hero Header */}
      <header className="glass-card p-7 sm:p-9 mb-8">
        <h1 className="text-[clamp(1.9rem,3vw,2.65rem)] font-extrabold tracking-tight text-[#09090B] leading-tight mb-3">
          {domain.label} Careers &amp; Verified Jobs
        </h1>
        <p className="text-[15.5px] text-neutral-600 leading-relaxed max-w-[720px] mb-6">
          {domain.description} Discover direct employer openings, tailor your resume, and connect with hiring managers without agency middlemen.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/jobs?domain=${domain.id}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#09090B] hover:bg-neutral-800 text-white text-[14px] font-semibold transition-all no-underline"
          >
            <Briefcase size={16} />
            <span>Browse {domain.shortLabel} Jobs</span>
            <ArrowRight size={14} />
          </Link>

          <Link
            href="/onboarding"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg glass-pill text-[#09090B] hover:bg-white text-[14px] font-semibold transition-all no-underline"
          >
            <GraduationCap size={15} />
            <span>Create {domain.shortLabel} Profile</span>
          </Link>

          {domain.id === CareerDomain.FINANCE_CA && (
            <Link
              href="/articleship"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg glass-pill text-emerald-800 hover:bg-white text-[13.5px] font-semibold transition-all no-underline"
            >
              <span>CA Articleship Sub-Hub</span>
              <ArrowRight size={13} />
            </Link>
          )}
        </div>
      </header>

      {/* Structured Sections */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <section className="glass-card p-6">
          <h2 className="text-[16px] font-bold mb-3">Degrees &amp; Credentials</h2>
          <ul className="space-y-2 text-[13.5px] text-neutral-700 m-0 p-0 list-none">
            {domain.degreesAndCredentials.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-card p-6">
          <h2 className="text-[16px] font-bold mb-3">Popular Job Roles</h2>
          <ul className="space-y-2 text-[13.5px] text-neutral-700 m-0 p-0 list-none">
            {domain.sampleRoles.map((role) => (
              <li key={role} className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                <span>{role}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-card p-6">
          <h2 className="text-[16px] font-bold mb-3">In-Demand Skills</h2>
          <div className="flex flex-wrap gap-2">
            {domain.coreSkills.map((skill) => (
              <span
                key={skill}
                className="text-[12px] font-medium px-2.5 py-1 rounded-md bg-black/5 text-neutral-800"
              >
                {skill}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Internal Links to Other Tracks */}
      <section className="glass-card p-6">
        <h2 className="text-[15px] font-bold mb-3">Explore Other Career Tracks</h2>
        <div className="flex flex-wrap gap-2">
          {CAREER_DOMAINS.filter((d) => d.id !== domain.id).map((other) => (
            <Link
              key={other.id}
              href={`/careers/${domainToSlug(other.id)}`}
              className="text-[12.5px] font-medium px-3 py-1.5 rounded-lg glass-pill text-neutral-800 hover:text-black no-underline"
            >
              {other.label}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

