'use client';

import React from 'react';
import Link from 'next/link';
import {
  CAREER_DOMAINS,
  CareerDomain,
} from '@ca-career-os/shared';
import {
  Cpu,
  Scale,
  Briefcase,
  Landmark,
  Stethoscope,
  Palette,
  FlaskConical,
  Globe2,
  ArrowRight,
} from 'lucide-react';

const DOMAIN_ICONS: Record<CareerDomain, React.ComponentType<{ size?: number; className?: string }>> = {
  [CareerDomain.ENGINEERING_TECH]: Cpu,
  [CareerDomain.LAW_POLICY]: Scale,
  [CareerDomain.BUSINESS_MANAGEMENT]: Briefcase,
  [CareerDomain.FINANCE_CA]: Landmark,
  [CareerDomain.HEALTHCARE_LIFE_SCIENCES]: Stethoscope,
  [CareerDomain.DESIGN_MEDIA]: Palette,
  [CareerDomain.SCIENCE_ACADEMIA]: FlaskConical,
  [CareerDomain.PUBLIC_SECTOR_GLOBAL]: Globe2,
};

export function CareerTracksDirectory() {
  return (
    <section
      id="careers"
      className="w-full max-w-[1120px] mx-auto px-4 sm:px-6 py-14 sm:py-16"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div className="max-w-[660px]">
          <h2 className="text-[clamp(1.65rem,2.4vw,2.15rem)] font-extrabold text-[#09090B] tracking-tight leading-snug mb-2">
            Universal Career Directory
          </h2>
          <p className="text-[15px] text-neutral-600 leading-relaxed m-0">
            Select your discipline to browse verified openings, tailored resume blueprints, and interview prep. Chartered Accountancy is included as a specialized track under Finance &amp; Accounting.
          </p>
        </div>
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#09090B] hover:text-neutral-600 transition-colors no-underline shrink-0"
        >
          <span>Browse all open roles</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {CAREER_DOMAINS.map((domain) => {
          const Icon = DOMAIN_ICONS[domain.id] || Briefcase;
          const slug = domain.id.toLowerCase().replace(/_/g, '-');
          return (
            <Link
              key={domain.id}
              href={`/careers/${slug}`}
              className="group glass-card p-5 flex flex-col justify-between transition-all hover:border-neutral-900/50 no-underline"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-neutral-900 text-white flex items-center justify-center shrink-0">
                    <Icon size={17} />
                  </div>
                  <ArrowRight
                    size={15}
                    className="text-neutral-400 group-hover:text-neutral-900 group-hover:translate-x-0.5 transition-all"
                  />
                </div>

                <h3 className="text-[15.5px] font-bold text-[#09090B] mb-1.5">
                  {domain.label}
                </h3>

                <p className="text-[12.5px] text-neutral-600 leading-relaxed mb-3">
                  {domain.description}
                </p>
              </div>

              <div className="pt-3 border-t border-black/5 flex flex-wrap gap-1.5">
                {domain.degreesAndCredentials.slice(0, 3).map((cred) => (
                  <span
                    key={cred}
                    className="text-[11px] font-medium px-2 py-0.5 rounded bg-black/5 text-neutral-700"
                  >
                    {cred}
                  </span>
                ))}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

