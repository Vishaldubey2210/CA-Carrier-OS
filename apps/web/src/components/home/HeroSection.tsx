'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GraduationCap,
  Briefcase,
  Search,
  MapPin,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  Sparkles,
  Building,
  Mail,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SampleJob {
  id: string;
  firm: string;
  role: string;
  category: 'ENGINEERING' | 'LAW' | 'MANAGEMENT' | 'FINANCE_CA' | 'HEALTHCARE' | 'DESIGN';
  typeLabel: string;
  location: string;
  compensation: string;
  exposure: string;
  url: string;
}

const FEATURED_OPPORTUNITIES: SampleJob[] = [
  {
    id: 'google-swe-01',
    firm: 'Google India',
    role: 'Software Engineer — Distributed Systems & Cloud Infrastructure',
    category: 'ENGINEERING',
    typeLabel: 'Engineering & Tech',
    location: 'Bengaluru (Hybrid)',
    compensation: '₹42L – ₹62L / yr',
    exposure: 'Distributed APIs, Kubernetes, Go, TypeScript, Cloud Scale',
    url: 'https://careers.google.com',
  },
  {
    id: 'khaitan-law-02',
    firm: 'Khaitan & Co',
    role: 'Associate — Corporate M&A & Regulatory Practice (LLB / LLM)',
    category: 'LAW',
    typeLabel: 'Law (LLB / LLM)',
    location: 'Mumbai / New Delhi',
    compensation: '₹18L – ₹26L / yr',
    exposure: 'M&A Structuring, Commercial Contracts, SEBI & Competition Law',
    url: 'https://www.khaitanco.com/careers',
  },
  {
    id: 'mckinsey-mba-03',
    firm: 'McKinsey & Company',
    role: 'Management Associate — Strategy & Operations (MBA / BBA)',
    category: 'MANAGEMENT',
    typeLabel: 'BBA / MBA & Consulting',
    location: 'Mumbai / Gurugram (Hybrid)',
    compensation: '₹30L – ₹42L / yr',
    exposure: 'Growth Strategy, P&L Transformation, Commercial Due Diligence',
    url: 'https://www.mckinsey.com/careers',
  },
  {
    id: 'gs-fin-04',
    firm: 'Goldman Sachs',
    role: 'Financial Analyst & Investment Banking Associate (CFA / MBA / CA)',
    category: 'FINANCE_CA',
    typeLabel: 'Finance & CA',
    location: 'Bengaluru (Hybrid)',
    compensation: '₹26L – ₹38L / yr',
    exposure: 'Valuation, LBO Modeling, Capital Markets, Financial Risk',
    url: 'https://www.goldmansachs.com/careers',
  },
  {
    id: 'drreddys-med-05',
    firm: "Dr. Reddy's Laboratories",
    role: 'Clinical Research & Regulatory Affairs Specialist (MBBS / M.Pharm)',
    category: 'HEALTHCARE',
    typeLabel: 'Healthcare & Life Sciences',
    location: 'Hyderabad (Onsite)',
    compensation: '₹14L – ₹22L / yr',
    exposure: 'Clinical Trials (GCP), Pharmacovigilance, Global Regulatory Filings',
    url: 'https://careers.drreddys.com',
  },
  {
    id: 'razorpay-des-06',
    firm: 'Razorpay',
    role: 'Senior Product Designer — Fintech Core & Design Systems',
    category: 'DESIGN',
    typeLabel: 'Design & Media',
    location: 'Bengaluru (Hybrid)',
    compensation: '₹28L – ₹40L / yr',
    exposure: 'Design Systems, Figma, User Research, Merchant Checkout UX',
    url: 'https://boards.greenhouse.io/razorpay',
  },
  {
    id: 'gt-ca-07',
    firm: 'Grant Thornton Bharat LLP',
    role: 'CA Article Assistant / Audit Associate (Finance & CA Track)',
    category: 'FINANCE_CA',
    typeLabel: 'Finance & CA',
    location: 'Mumbai / Delhi NCR',
    compensation: '₹18,000/mo – ₹16L/yr',
    exposure: 'Ind AS, Statutory Audit, Direct & Indirect Tax, Risk Advisory',
    url: 'https://www.grantthornton.in/careers',
  },
];

export function HeroSection() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<
    'ALL' | 'ENGINEERING' | 'LAW' | 'MANAGEMENT' | 'FINANCE_CA' | 'HEALTHCARE' | 'DESIGN'
  >('ALL');

  const filteredList = useMemo(() => {
    return FEATURED_OPPORTUNITIES.filter((item) => {
      if (selectedFilter !== 'ALL' && item.category !== selectedFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.firm.toLowerCase().includes(q) ||
          item.role.toLowerCase().includes(q) ||
          item.exposure.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          item.typeLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [searchQuery, selectedFilter]);

  return (
    <section className="w-full max-w-[1080px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-16">
      {/* 1. Masthead */}
      <div className="max-w-[780px] mx-auto text-center mb-10">
        {/* Status Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-pill text-[12px] font-medium text-neutral-800 mb-5">
          <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
          <span className="font-semibold text-neutral-900">EZapply</span>
          <span className="text-neutral-400">•</span>
          <span className="text-neutral-600">One Career OS for Every Profession Worldwide</span>
        </div>

        <h1 className="text-[clamp(2.1rem,3.6vw,3.25rem)] font-extrabold text-[#09090B] tracking-tight leading-[1.14] mb-4">
          Every Career. One Intelligent Application Engine.
        </h1>

        <p className="text-[clamp(1rem,1.15vw,1.125rem)] text-neutral-600 leading-relaxed max-w-[680px] mx-auto mb-6 font-normal">
          Built for Engineering, Law (LLB/LLM), Management (BBA/MBA), Finance &amp; CA, Healthcare, Design, Science, and Public Sector—discover verified roles, tailor resumes, and reach hiring teams directly.
        </p>

        {/* Discipline Badges */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8 text-[12px] text-neutral-700">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill">
            <CheckCircle2 size={13} className="text-emerald-600" />
            <span>Engineering &amp; Tech</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill">
            <CheckCircle2 size={13} className="text-emerald-600" />
            <span>Law (LLB / LLM)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill">
            <CheckCircle2 size={13} className="text-emerald-600" />
            <span>BBA / MBA &amp; Consulting</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill">
            <CheckCircle2 size={13} className="text-emerald-600" />
            <span>Finance &amp; CA</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill">
            <CheckCircle2 size={13} className="text-emerald-600" />
            <span>Healthcare, Design &amp; Govt</span>
          </span>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href={isAuthenticated ? '/jobs' : '/register?returnUrl=/jobs'}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#09090B] hover:bg-neutral-800 text-white text-[14px] font-semibold transition-all shadow-md no-underline"
          >
            <Briefcase size={16} />
            <span>{isAuthenticated ? 'Explore All Careers' : 'Create Account & Explore'}</span>
          </Link>

          <Link
            href={isAuthenticated ? '/onboarding' : '/register?returnUrl=/onboarding'}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg glass-pill text-[#09090B] hover:bg-white text-[14px] font-semibold transition-all no-underline"
          >
            <GraduationCap size={15} />
            <span>Set Your Career Track</span>
          </Link>

          <Link
            href={isAuthenticated ? '/dashboard?tab=outreach' : '/register?returnUrl=/dashboard?tab=outreach'}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg glass-pill text-neutral-700 hover:text-black text-[13px] font-semibold transition-all no-underline"
          >
            <Mail size={14} />
            <span>Cold Mailer</span>
          </Link>

          {!isAuthenticated && (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] text-neutral-600 hover:text-black transition-colors cursor-pointer no-underline"
            >
              <span>Sign In</span>
              <ArrowRight size={13} />
            </Link>
          )}
        </div>
      </div>

      {/* 2. Opportunity Board */}
      <div className="w-full glass-card overflow-hidden">
        {/* Search & Filter Strip */}
        <div className="p-4 sm:p-5 border-b border-white/60 bg-white/40 backdrop-blur-md flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-[360px]">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              type="text"
              placeholder="Search by role, degree (LLB, MBA, B.Tech, CA), or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-[13px] text-black glass-input rounded-lg placeholder:text-neutral-400"
            />
          </div>

          <div className="inline-flex items-center gap-1 bg-black/5 backdrop-blur-md p-1 rounded-lg border border-white/50 self-start sm:self-auto text-[12px] flex-wrap">
            {(
              [
                { id: 'ALL', label: 'All Careers' },
                { id: 'ENGINEERING', label: 'Engineering' },
                { id: 'LAW', label: 'Law (LLB/LLM)' },
                { id: 'MANAGEMENT', label: 'BBA / MBA' },
                { id: 'FINANCE_CA', label: 'Finance & CA' },
                { id: 'HEALTHCARE', label: 'Healthcare' },
                { id: 'DESIGN', label: 'Design' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium ${
                  selectedFilter === tab.id
                    ? 'bg-black text-white shadow-xs'
                    : 'text-neutral-700 hover:text-black'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Opportunity Rows */}
        <div className="divide-y divide-white/50">
          {filteredList.map((job) => {
            const isFinanceCa = job.category === 'FINANCE_CA';
            return (
              <div
                key={job.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/60 backdrop-blur-xs transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                        isFinanceCa
                          ? 'border-emerald-200/80 bg-emerald-50/80 text-emerald-800'
                          : 'border-neutral-200/80 bg-neutral-100/80 text-neutral-800'
                      }`}
                    >
                      {job.typeLabel}
                    </span>
                    <span className="text-[13px] font-semibold text-black flex items-center gap-1">
                      {job.firm}
                      <CheckCircle2 size={13} className="text-emerald-600 inline-block" />
                    </span>
                    <span className="text-[12px] text-neutral-400">•</span>
                    <span className="text-[12px] text-neutral-600 flex items-center gap-1">
                      <MapPin size={11} /> {job.location}
                    </span>
                  </div>

                  <h3 className="text-[15px] font-semibold text-[#09090B] leading-snug">
                    {job.role}
                  </h3>

                  <div className="text-[12px] text-neutral-500">
                    <span>Exposure: {job.exposure}</span>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/50">
                  <span className="text-[13px] font-bold text-black">
                    {job.compensation}
                  </span>

                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
                  >
                    <span>Apply Direct</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Link Strip */}
        <div className="p-3.5 bg-white/40 backdrop-blur-md border-t border-white/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[12px] text-neutral-600">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-emerald-600" />
            <span>5,000 CA Firms Indexed via Schema.org &amp; Direct Career Portals</span>
          </span>
          <div className="flex gap-4">
            <Link
              href="/articleship"
              className="text-black hover:underline font-semibold inline-flex items-center gap-1 no-underline"
            >
              <span>View Articleships</span>
              <ArrowRight size={12} />
            </Link>
            <Link
              href="/jobs"
              className="text-black hover:underline font-semibold inline-flex items-center gap-1 no-underline"
            >
              <span>View CA Jobs</span>
              <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
