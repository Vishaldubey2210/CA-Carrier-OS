'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../lib/api-client';
import {
  GraduationCap,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Clock,
  ArrowRight,
  Mail,
  Zap,
  LayoutDashboard,
  Send,
} from 'lucide-react';
import { CareerDomain, inferCareerDomainFromText, JobDetail } from '@ca-career-os/shared';
import { MassMailerSection } from '../../components/articleship/MassMailerSection';

function DashboardContent() {
  const { user, activeWorkspace, isAuthenticated, isLoading } = useAuth();
  const searchParams = useSearchParams();

  const [mainView, setMainView] = useState<'OVERVIEW' | 'OUTREACH'>('OVERVIEW');
  const [applications, setApplications] = useState<any[]>([]);
  const [jobs, setJobs] = useState<JobDetail[]>([]);
  const [selectedJobFilter, setSelectedJobFilter] = useState<'ALL' | CareerDomain>('ALL');
  const [isLoadingData, setIsLoadingData] = useState(true);

  // Sync query param tab
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'outreach') {
      setMainView('OUTREACH');
    }
  }, [searchParams]);

  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      try {
        const [appRes, jobRes, profileRes] = await Promise.all([
          isAuthenticated ? apiClient.get('/applications').catch(() => null) : Promise.resolve(null),
          apiClient.get<JobDetail[]>('/jobs?limit=300').catch(() => null),
          isAuthenticated ? apiClient.get<any>('/career/profile').catch(() => null) : Promise.resolve(null),
        ]);

        if (isMounted) {
          if (appRes?.success && Array.isArray(appRes.data)) setApplications(appRes.data);
          if (jobRes?.success && Array.isArray(jobRes.data)) setJobs(jobRes.data);
          const userDomain = profileRes?.data?.primaryDomain;
          if (userDomain && Object.values(CareerDomain).includes(userDomain)) {
            setSelectedJobFilter(userDomain as CareerDomain);
          }
        }
      } catch {
        // Fallback gracefully
      } finally {
        if (isMounted) setIsLoadingData(false);
      }
    }
    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-neutral-500 text-sm">
        Loading dashboard...
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const candidateName = user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Professional';
  const articleships = jobs.filter(
    (j) =>
      j.opportunityType === 'ARTICLESHIP' ||
      j.opportunityType === 'INDUSTRIAL_TRAINING' ||
      j.title.toLowerCase().includes('article') ||
      j.title.toLowerCase().includes('trainee')
  );
  const techJobs = jobs.filter((j: any) => j.domain === 'TECH' || j.domain === 'DATA_AI' || /(engineer|developer|software|data|ai |ml )/i.test(j.title));
  const productJobs = jobs.filter((j: any) => j.domain === 'PRODUCT_DESIGN' || j.domain === 'MARKETING_SALES' || /(product|design|marketing|growth|sales)/i.test(j.title));
  const financeJobs = jobs.filter(
    (j: any) =>
      j.domain === 'FINANCE_CA' ||
      j.domain === 'CONSULTING' ||
      (!techJobs.includes(j) && !productJobs.includes(j) && !articleships.includes(j))
  );

  const displayedJobs =
    selectedJobFilter === 'ALL'
      ? jobs
      : jobs.filter(
          (j: any) =>
            (j.domain ||
              inferCareerDomainFromText(`${j.title} ${j.rawDescription || ''} ${j.caPathway || ''}`, j.opportunityType)) ===
            selectedJobFilter
        );

  return (
    <div className="flex flex-col gap-6 max-w-[1140px] mx-auto w-full text-black">
      {/* 1. Dashboard Masthead & Tab Switcher */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-white/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-[22px] font-bold text-black tracking-tight m-0">
              Welcome, {candidateName}
            </h1>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full glass-pill text-neutral-800">
              {activeWorkspace?.name || 'EZapply Workspace'}
            </span>
          </div>
          <p className="text-[13px] text-neutral-600 m-0">
            Apply across Tech, Product, Finance, Consulting, Legal &amp; CA — or launch 1-Click Cold Outreach from your own Gmail.
          </p>
        </div>

        {/* View Toggle Tabs - Frosted Glass Container */}
        <div className="inline-flex items-center gap-1 glass-pill p-1 text-[13px]">
          <button
            type="button"
            onClick={() => setMainView('OVERVIEW')}
            className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              mainView === 'OVERVIEW'
                ? 'bg-black text-white shadow-xs'
                : 'text-neutral-700 hover:text-black'
            }`}
          >
            <LayoutDashboard size={14} />
            <span>Openings &amp; Tracker</span>
          </button>
          <button
            type="button"
            onClick={() => setMainView('OUTREACH')}
            className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              mainView === 'OUTREACH'
                ? 'bg-black text-white shadow-xs'
                : 'text-neutral-700 hover:text-black'
            }`}
          >
            <Mail size={14} className="text-emerald-400" />
            <span>⚡ Mass Outreach (450/day)</span>
          </button>
        </div>
      </div>

      {/* 2. Dynamic View Rendering */}
      {mainView === 'OUTREACH' ? (
        /* Dedicated Mass Mailing View */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-neutral-500">
              Dashboard &gt; <strong>Automated Outreach Studio</strong>
            </span>
            <button
              type="button"
              onClick={() => setMainView('OVERVIEW')}
              className="text-[12px] font-semibold text-neutral-600 hover:text-black flex items-center gap-1"
            >
              <span>← Back to Openings</span>
            </button>
          </div>
          <MassMailerSection />
        </div>
      ) : (
        /* Overview: Opportunities & Tracker */
        <div className="flex flex-col gap-6">
          {/* Prominent Frosted Glass Teaser Card */}
          <div className="p-4 sm:p-5 glass-card rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#09090B] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Send size={18} className="text-emerald-400" />
              </div>
              <div>
                <div className="text-[15px] font-bold text-black flex items-center gap-2 flex-wrap">
                  <span>Automated 1-Click Mass Mailing &amp; Outreach</span>
                  <span className="text-[11px] font-extrabold bg-emerald-50/80 text-emerald-800 border border-emerald-300/70 px-2.5 py-0.5 rounded-full glass-pill">
                    450 Emails / Day Safe Limit
                  </span>
                </div>
                <div className="text-[13px] text-neutral-600 mt-0.5">
                  Connect your Gmail App Password and dispatch personalized pitches to verified firms or custom recruiter lists in 1 click.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMainView('OUTREACH')}
              className="px-4 py-2 bg-black text-white text-[13px] font-semibold rounded-lg hover:bg-neutral-800 transition-colors shrink-0 shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <span>Open Cold Mailer</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {/* Key Metrics Strip - Frosted Glass Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 glass-card rounded-xl overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-white/60">
            <Link
              href="/jobs"
              className="p-5 hover:bg-white/60 transition-colors no-underline text-inherit"
            >
              <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                All Professional Roles
              </span>
              <div className="text-[26px] font-extrabold text-black tracking-tight tabular-nums">
                {jobs.length > 0 ? `${jobs.length}+ Verified` : '1,200+ Verified'}
              </div>
              <span className="text-[12px] text-neutral-600 font-medium">
                Tech, AI, Product, Finance, Consulting &amp; Legal
              </span>
            </Link>

            <Link
              href="/articleship"
              className="p-5 hover:bg-white/60 transition-colors no-underline text-inherit"
            >
              <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                Articleship &amp; Traineeships
              </span>
              <div className="text-[26px] font-extrabold text-black tracking-tight tabular-nums">
                {articleships.length > 0 ? `${articleships.length} Openings` : '120+ Openings'}
              </div>
              <span className="text-[12px] text-neutral-600 font-medium">
                Form 102/103 &amp; Form 104 Industrial Training
              </span>
            </Link>

            <div className="p-5 hover:bg-white/60 transition-colors">
              <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                Tracked Applications
              </span>
              <div className="text-[26px] font-extrabold text-black tracking-tight tabular-nums">
                {applications.length} Active
              </div>
              <span className="text-[12px] text-neutral-600 font-medium">
                Direct portal &amp; cold outreach pipeline
              </span>
            </div>
          </div>

          {/* Split Section: Opportunities & Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (8 cols): Opportunities List */}
            <div className="lg:col-span-8 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                  <h2 className="text-[16px] font-bold text-black m-0">
                    Verified Live Opportunities
                  </h2>
                  <span className="text-[12px] text-neutral-500">
                    Direct postings from company ATS &amp; official portals
                  </span>
                </div>

                {/* Filter Tabs */}
                <div className="inline-flex items-center gap-1 glass-pill p-1 text-[12px] flex-wrap">
                  {[
                    { id: 'ALL', label: 'All Careers' },
                    { id: CareerDomain.ENGINEERING_TECH, label: 'Engineering' },
                    { id: CareerDomain.LAW_POLICY, label: 'Law (LLB/LLM)' },
                    { id: CareerDomain.BUSINESS_MANAGEMENT, label: 'BBA / MBA' },
                    { id: CareerDomain.FINANCE_CA, label: 'Finance & CA' },
                    { id: CareerDomain.HEALTHCARE_LIFE_SCIENCES, label: 'Healthcare' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedJobFilter(tab.id as any)}
                      className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${
                        selectedJobFilter === tab.id
                          ? 'bg-black text-white shadow-xs'
                          : 'text-neutral-700 hover:text-black'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {displayedJobs.length === 0 ? (
                <div className="glass-card rounded-xl p-8 text-center text-neutral-500 text-[13px]">
                  No listings currently match this filter.
                </div>
              ) : (
                <div className="glass-card rounded-xl overflow-hidden divide-y divide-white/50">
                  {displayedJobs.slice(0, 10).map((job: any) => {
                    const targetUrl = job.applicationUrl || job.canonicalUrl || job.sourceUrl || '#';
                    const isTrainee =
                      job.opportunityType === 'ARTICLESHIP' ||
                      job.opportunityType === 'INDUSTRIAL_TRAINING' ||
                      job.title.toLowerCase().includes('article');
                    const badgeLabel = job.domainLabel || (isTrainee ? 'Articleship' : 'Professional');

                    return (
                      <div
                        key={job.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/60 backdrop-blur-xs transition-colors"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                                isTrainee
                                  ? 'border-emerald-200/80 bg-emerald-50/80 text-emerald-800'
                                  : 'border-neutral-200/80 bg-neutral-100/80 text-neutral-800'
                              }`}
                            >
                              {badgeLabel}
                            </span>
                            <span className="text-[13px] font-semibold text-black flex items-center gap-1">
                              {job.companyName}
                              <CheckCircle2 size={13} className="text-emerald-600 inline-block" />
                            </span>
                            <span className="text-neutral-300">•</span>
                            <span className="text-[12px] text-neutral-500 flex items-center gap-1">
                              <MapPin size={11} /> {job.locationCity || 'India'}
                            </span>
                          </div>

                          <h3 className="text-[14px] font-bold text-black leading-snug m-0">
                            {job.title}
                          </h3>

                          {job.caPathway && (
                            <div className="text-[12px] text-neutral-500">
                              Pathway: {job.caPathway.replace(/_/g, ' ')}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center sm:flex-col sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/50">
                          {job.salaryDisclosed && job.salaryMin && job.salaryMax && (
                            <span className="text-[13px] font-bold text-black">
                              ₹{(job.salaryMin / 100000).toFixed(0)}L – ₹{(job.salaryMax / 100000).toFixed(0)}L
                            </span>
                          )}

                          <a
                            href={targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-md bg-black text-white hover:bg-neutral-800 transition-colors no-underline"
                          >
                            <span>Apply</span>
                            <ExternalLink size={11} />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column (4 cols): Application Tracker & Quick Portals */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              {/* Quick Hub Navigation */}
              <div className="glass-card rounded-xl p-4">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-neutral-500 mb-3 m-0">
                  Quick Portals
                </h3>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setMainView('OUTREACH')}
                    className="flex items-center justify-between p-2.5 rounded-lg glass-pill hover:bg-white transition-colors text-black no-underline text-[13px] font-bold cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2">
                      <Mail size={16} className="text-emerald-600" />
                      <span>⚡ Mass Outreach (450/day)</span>
                    </div>
                    <ArrowRight size={13} className="text-neutral-400" />
                  </button>

                  <Link
                    href="/jobs"
                    className="flex items-center justify-between p-2.5 rounded-lg glass-pill hover:bg-white transition-colors text-black no-underline text-[13px] font-semibold"
                  >
                    <div className="flex items-center gap-2">
                      <Briefcase size={15} />
                      <span>Jobs Directory (All Domains)</span>
                    </div>
                    <ArrowRight size={13} className="text-neutral-400" />
                  </Link>

                  <Link
                    href="/resumes"
                    className="flex items-center justify-between p-2.5 rounded-lg glass-pill hover:bg-white transition-colors text-black no-underline text-[13px] font-semibold"
                  >
                    <div className="flex items-center gap-2">
                      <Zap size={15} />
                      <span>Resume &amp; Cover Letter Studio</span>
                    </div>
                    <ArrowRight size={13} className="text-neutral-400" />
                  </Link>

                  <Link
                    href="/interviews"
                    className="flex items-center justify-between p-2.5 rounded-lg glass-pill hover:bg-white transition-colors text-black no-underline text-[13px] font-semibold"
                  >
                    <div className="flex items-center gap-2">
                      <Clock size={15} />
                      <span>Interview Prep Studio</span>
                    </div>
                    <ArrowRight size={13} className="text-neutral-400" />
                  </Link>

                  <Link
                    href="/articleship"
                    className="flex items-center justify-between p-2.5 rounded-lg glass-pill hover:bg-white transition-colors text-black no-underline text-[13px] font-semibold"
                  >
                    <div className="flex items-center gap-2">
                      <GraduationCap size={16} />
                      <span>Articleship Hub (Form 102/103)</span>
                    </div>
                    <ArrowRight size={13} className="text-neutral-400" />
                  </Link>
                </div>
              </div>

              {/* Applications Card */}
              <div className="glass-card rounded-xl p-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-[12px] font-bold uppercase tracking-wider text-neutral-500 m-0">
                    Your Applications
                  </h3>
                  <span className="text-[11px] font-semibold text-neutral-500">
                    {applications.length} Tracked
                  </span>
                </div>

                {applications.length === 0 ? (
                  <div className="p-4 text-center text-neutral-500 text-[13px] glass-pill rounded-lg">
                    <p className="m-0 mb-2">No active applications tracked yet.</p>
                    <Link
                      href="/jobs"
                      className="text-black font-semibold text-[12px] hover:underline"
                    >
                      Explore Jobs →
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {applications.slice(0, 4).map((app) => (
                      <div key={app.id} className="p-2.5 glass-pill rounded-lg text-[12px]">
                        <div className="font-bold text-black">{app.roleTitle || 'Application'}</div>
                        <div className="text-neutral-500">{app.companyName || 'Employer'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CandidateDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[50vh] text-neutral-500 text-sm">
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
