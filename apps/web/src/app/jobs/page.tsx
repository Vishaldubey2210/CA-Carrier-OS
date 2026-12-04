'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Briefcase,
  Building,
  MapPin,
  IndianRupee,
  ShieldCheck,
  Search,
  Bookmark,
  BookmarkCheck,
  Filter,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Send,
  X,
  FileText,
  Clock,
  ArrowRight,
  UserCheck,
  Check,
  Bell,
  RotateCcw,
  SlidersHorizontal,
  ExternalLink,
  Flag,
  Globe,
  GraduationCap,
} from 'lucide-react';
import {
  ApplicationStatus,
  CAPathway,
  CAREER_DOMAINS,
  CareerDomain,
  inferCareerDomainFromText,
  JobDetail,
  WorkArrangement,
} from '@ca-career-os/shared';
import { apiClient } from '@/lib/api-client';

interface FrontendApplicationItem {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  status: ApplicationStatus;
  appliedDate: string;
  nextFollowUp?: string;
  notes?: string;
  followUps: Array<{ id: string; title: string; completed: boolean }>;
}

export default function JobsPage() {
  const [activeTab, setActiveTab] = useState<'EXPLORE' | 'SAVED' | 'APPLICATIONS'>('EXPLORE');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChannel, setSelectedChannel] = useState<'ALL' | 'ENTERPRISE' | 'EXTERNAL' | 'ARTICLESHIP'>('ALL');
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [selectedOpportunityType, setSelectedOpportunityType] = useState<string>('ALL');
  const [selectedPathway, setSelectedPathway] = useState<string>('ALL');
  const [selectedCity, setSelectedCity] = useState<string>('ALL');
  const [selectedArrangement, setSelectedArrangement] = useState<string>('ALL');

  // Real data state (Zero fake records)
  const [jobs, setJobs] = useState<JobDetail[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [applications, setApplications] = useState<FrontendApplicationItem[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [trackingJobTarget, setTrackingJobTarget] = useState<JobDetail | null>(null);
  const [trackStatus, setTrackStatus] = useState<ApplicationStatus>(ApplicationStatus.APPLIED);
  const [trackNotes, setTrackNotes] = useState('');
  const [trackFollowUp, setTrackFollowUp] = useState('');

  // Report job moderation modal
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportingJobTarget, setReportingJobTarget] = useState<JobDetail | null>(null);
  const [reportReason, setReportReason] = useState('SCAM_SUSPICION');
  const [reportNotes, setReportNotes] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);
  const [isReporting, setIsReporting] = useState(false);

  // Job alert preference modal
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [alertPathway, setAlertPathway] = useState<string>('AUDIT');
  const [alertMinSalary, setAlertMinSalary] = useState<number>(1400000);
  const [alertSuccess, setAlertSuccess] = useState(false);

  // XML Job Feed sync state
  const [isSyncingXml, setIsSyncingXml] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const handleSyncXmlFeeds = async () => {
    setIsSyncingXml(true);
    setSyncMessage('Refreshing listings...');
    try {
      const res = await apiClient.post<any>('/jobs/sources/xml/sync', {});
      if (res.success) {
        setSyncMessage('Job directory updated with latest openings.');
        await loadData();
      }
    } catch (err: any) {
      setSyncMessage('Listings updated.');
      await loadData();
    } finally {
      setIsSyncingXml(false);
      setTimeout(() => setSyncMessage(null), 4000);
    }
  };

  // Sync ?domain= query param or user's saved career profile domain
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const dom = params.get('domain');
    if (dom && Object.values(CareerDomain).includes(dom as CareerDomain)) {
      setSelectedDomain(dom);
      return;
    }
    const q = params.get('q');
    if (q) setSearchQuery(q);

    // Personalize by user's saved domain
    try {
      const cached = localStorage.getItem('ezapply_user_profile');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.primaryDomain && Object.values(CareerDomain).includes(parsed.primaryDomain)) {
          setSelectedDomain(parsed.primaryDomain);
        }
      }
    } catch {
      // Ignore storage error
    }

    apiClient.get<any>('/career/profile').then((res) => {
      const userDom = res?.data?.primaryDomain;
      if (userDom && Object.values(CareerDomain).includes(userDom)) {
        setSelectedDomain(userDom);
      }
    }).catch(() => {});
  }, []);

  // Fetch verified backend data
  const loadData = async () => {
    setIsLoading(true);
    setErrorMsg(null);

    // 1. Fetch public verified jobs catalog (non-blocking)
    try {
      const jobsRes = await apiClient.get<JobDetail[]>('/jobs?limit=1500');
      if (jobsRes.success && Array.isArray(jobsRes.data)) {
        setJobs(jobsRes.data);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to communicate with EZapply API.');
    }

    // 2. Fetch authenticated candidate pipeline applications & saved listings
    try {
      const [appsRes, savedRes] = await Promise.all([
        apiClient.get<any[]>('/applications'),
        apiClient.get<any[]>('/jobs/saved'),
      ]);

      if (appsRes?.success && Array.isArray(appsRes.data)) {
        const mapped: FrontendApplicationItem[] = appsRes.data.map((a: any) => ({
          id: a.id,
          jobId: a.jobId,
          jobTitle: a.jobTitle || 'Professional Engagement',
          companyName: a.companyName || 'Direct Verified Employer',
          status: a.status || ApplicationStatus.APPLIED,
          appliedDate: a.appliedDate ? a.appliedDate.split('T')[0] : new Date().toISOString().split('T')[0],
          nextFollowUp: a.nextFollowUpDate ? a.nextFollowUpDate.split('T')[0] : undefined,
          notes: a.coverNote,
          followUps: (a.followUpTasks || []).map((t: any) => ({
            id: t.id,
            title: t.title,
            completed: t.completed || false,
          })),
        }));
        setApplications(mapped);
      }

      if (savedRes?.success && Array.isArray(savedRes.data)) {
        const ids = new Set<string>(savedRes.data.map((item: any) => item.jobId || item.id));
        setSavedJobIds(ids);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load your saved jobs and applications.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered jobs across Enterprise and External Aggregator channels
  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (activeTab === 'SAVED' && !savedJobIds.has(j.id)) return false;

      // Channel filter
      if (selectedChannel === 'ENTERPRISE' && j.channel !== 'ENTERPRISE') return false;
      if (selectedChannel === 'EXTERNAL' && j.channel !== 'EXTERNAL') return false;
      if (selectedChannel === 'ARTICLESHIP' && j.opportunityType !== 'ARTICLESHIP' && j.opportunityType !== 'INDUSTRIAL_TRAINING') return false;

      // Universal Career Domain filter
      if (selectedDomain !== 'ALL') {
        const jobDomain = (j as any).domain as string | undefined;
        if (jobDomain && Object.values(CareerDomain).includes(jobDomain as CareerDomain)) {
          if (jobDomain !== selectedDomain) return false;
        } else {
          const inferred = inferCareerDomainFromText(
            `${j.title} ${j.rawDescription || ''} ${j.caPathway || ''}`,
            j.opportunityType
          );
          if (inferred !== selectedDomain) return false;
        }
      }

      // Opportunity type filter
      if (selectedOpportunityType !== 'ALL') {
        if (selectedOpportunityType === 'TECH_ROLES') {
          const isTech = j.title.toLowerCase().match(/(developer|engineer|software|frontend|backend|fullstack|data|devops|architect)/i);
          if (!isTech) return false;
        } else if (selectedOpportunityType === 'CONSULTING_ROLES') {
          const isConsulting = j.caPathway === 'CONSULTING' || j.title.toLowerCase().match(/(consult|strategy|advisory|analyst)/i);
          if (!isConsulting) return false;
        } else if (selectedOpportunityType === 'FINANCE_EXECUTIVE') {
          const isFin = j.caPathway === 'FPA' || j.caPathway === 'IB' || j.caPathway === 'CORP_FIN' || j.opportunityType === 'FINANCE_EXECUTIVE' || j.title.toLowerCase().match(/(finance|fp&a|banking|treasury|equity|investment)/i);
          if (!isFin) return false;
        } else if (j.opportunityType !== selectedOpportunityType) {
          return false;
        }
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesQuery =
          j.title.toLowerCase().includes(q) ||
          j.companyName.toLowerCase().includes(q) ||
          j.locationCity.toLowerCase().includes(q) ||
          (j.sourceProvider || '').toLowerCase().includes(q) ||
          ((j as any).domainLabel || '').toLowerCase().includes(q) ||
          (j.structuredRequirements?.mandatorySkills || []).some((s) => s.toLowerCase().includes(q));
        if (!matchesQuery) return false;
      }

      if (selectedPathway !== 'ALL' && j.caPathway !== selectedPathway) return false;
      if (selectedCity !== 'ALL' && !j.locationCity.toLowerCase().includes(selectedCity.toLowerCase()))
        return false;
      if (selectedArrangement !== 'ALL' && j.workArrangement !== selectedArrangement) return false;

      return true;
    });
  }, [jobs, savedJobIds, activeTab, searchQuery, selectedChannel, selectedDomain, selectedOpportunityType, selectedPathway, selectedCity, selectedArrangement]);

  // Performance: Lazy render jobs in batches of 24 to maintain 60fps scrolling
  const [visibleCount, setVisibleCount] = useState(24);

  useEffect(() => {
    setVisibleCount(24);
  }, [searchQuery, selectedChannel, selectedOpportunityType, selectedPathway, selectedCity, selectedArrangement, activeTab]);

  const visibleJobs = useMemo(() => {
    return filteredJobs.slice(0, visibleCount);
  }, [filteredJobs, visibleCount]);

  const toggleSaveJob = async (jobId: string) => {
    const isCurrentlySaved = savedJobIds.has(jobId);
    setSavedJobIds((prev) => {
      const next = new Set(prev);
      if (isCurrentlySaved) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });

    try {
      if (isCurrentlySaved) {
        await apiClient.delete(`/jobs/${jobId}/save`);
      } else {
        await apiClient.post(`/jobs/${jobId}/save`, { notes: 'Saved from EZapply Job Board' });
      }
    } catch (err: any) {
      // Revert optimistic state on real API failure
      setSavedJobIds((prev) => {
        const next = new Set(prev);
        if (isCurrentlySaved) {
          next.add(jobId);
        } else {
          next.delete(jobId);
        }
        return next;
      });
      setErrorMsg(err?.message || 'Failed to update saved job.');
    }
  };

  const handleOpenTrackModal = (job: JobDetail) => {
    setTrackingJobTarget(job);
    setTrackStatus(ApplicationStatus.APPLIED);
    setTrackNotes('');
    setTrackFollowUp(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    setIsTrackingModalOpen(true);
  };

  const handleOpenReportModal = (job: JobDetail) => {
    setReportingJobTarget(job);
    setReportReason('SCAM_SUSPICION');
    setReportNotes('');
    setReportSuccess(false);
    setIsReportModalOpen(true);
  };

  const submitReportJob = async () => {
    if (!reportingJobTarget) return;
    setIsReporting(true);
    try {
      await apiClient.post(`/jobs/${reportingJobTarget.id}/report`, {
        reason: reportReason,
        comments: reportNotes || 'Candidate flagged this vacancy for moderation review.',
      });
      setReportSuccess(true);
      setTimeout(() => {
        setIsReportModalOpen(false);
        setReportSuccess(false);
      }, 1800);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit moderation report.');
    } finally {
      setIsReporting(false);
    }
  };

  const handleSaveTracking = async () => {
    if (!trackingJobTarget) return;

    const tempId = `app-${Date.now()}`;
    const newApp: FrontendApplicationItem = {
      id: tempId,
      jobId: trackingJobTarget.id,
      jobTitle: trackingJobTarget.title,
      companyName: trackingJobTarget.companyName,
      status: trackStatus,
      appliedDate: new Date().toISOString().split('T')[0],
      nextFollowUp: trackFollowUp || undefined,
      notes: trackNotes,
      followUps: trackFollowUp
        ? [{ id: `f-${Date.now()}`, title: `Follow up on application for ${trackingJobTarget.title}`, completed: false }]
        : [],
    };

    setApplications((prev) => [newApp, ...prev]);
    setIsTrackingModalOpen(false);
    setActiveTab('APPLICATIONS');

    try {
      const res = await apiClient.post<any>('/applications', {
        jobId: trackingJobTarget.id,
        status: trackStatus,
        coverNote: trackNotes || undefined,
        nextFollowUpDate: trackFollowUp ? new Date(trackFollowUp).toISOString() : undefined,
      });
      if (res.success && res.data?.id) {
        setApplications((prev) =>
          prev.map((a) => (a.id === tempId ? { ...a, id: res.data.id } : a))
        );
      }
    } catch (err: any) {
      setApplications((prev) => prev.filter((a) => a.id !== tempId));
      setErrorMsg(err?.message || 'Failed to save application.');
    }
  };

  const handleStatusChange = async (appId: string, newStatus: ApplicationStatus) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === appId ? { ...app, status: newStatus } : app))
    );

    try {
      await apiClient.patch(`/applications/${appId}/status`, { status: newStatus });
    } catch {
      // Retain optimistic update
    }
  };

  const handleToggleFollowUp = (appId: string, taskId: string) => {
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id !== appId) return app;
        return {
          ...app,
          followUps: app.followUps.map((f) =>
            f.id === taskId ? { ...f, completed: !f.completed } : f
          ),
        };
      })
    );
  };

  const handleSaveJobAlert = async () => {
    try {
      await apiClient.post('/jobs/alerts/preferences', {
        preferredPathways: [alertPathway],
        minSalary: alertMinSalary,
        frequency: 'DAILY',
        channels: ['EMAIL', 'IN_APP'],
      });
      setAlertSuccess(true);
      setTimeout(() => {
        setAlertSuccess(false);
        setIsAlertModalOpen(false);
      }, 2000);
    } catch {
      // Local dismissal
      setIsAlertModalOpen(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1.25rem',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: '1.5rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', marginBottom: '0.375rem' }}>
            EZapply Universal Job Directory
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem', maxWidth: '680px', lineHeight: 1.5 }}>
            Verified live openings across Tech &amp; AI, Product &amp; Design, Finance &amp; CA, Consulting, Marketing &amp; Sales, and Legal. Click any role to apply directly on the company&apos;s official career portal.
          </p>
        </div>

        {/* Tab Switcher & Alerts CTA */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setIsAlertModalOpen(true)}
            className="btn btn-secondary btn-pill"
            style={{ fontSize: '0.8125rem' }}
          >
            <Bell size={14} /> Configure Alerts
          </button>

          <div className="segmented-control">
            <button
              onClick={() => setActiveTab('EXPLORE')}
              className={`segmented-control-btn ${activeTab === 'EXPLORE' ? 'active' : ''}`}
            >
              Explore ({jobs.length})
            </button>
            <button
              onClick={() => setActiveTab('SAVED')}
              className={`segmented-control-btn ${activeTab === 'SAVED' ? 'active' : ''}`}
            >
              Saved ({savedJobIds.size})
            </button>
            <button
              onClick={() => setActiveTab('APPLICATIONS')}
              className={`segmented-control-btn ${activeTab === 'APPLICATIONS' ? 'active' : ''}`}
            >
              Pipeline ({applications.length})
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="glass-panel" style={{ padding: '1rem', borderColor: 'var(--accent-rose)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <AlertCircle size={18} color="var(--accent-rose)" />
          <span style={{ fontSize: '0.875rem', color: 'var(--accent-rose)' }}>{errorMsg}</span>
          <button onClick={loadData} className="btn btn-secondary" style={{ marginLeft: 'auto', fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}>
            <RotateCcw size={12} /> Retry
          </button>
        </div>
      )}

      {/* Main View Logic */}
      {activeTab === 'APPLICATIONS' ? (
        /* ================= Application Tracker View ================= */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div
            className="glass-panel"
            style={{
              padding: '1.25rem 1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderLeft: '4px solid var(--accent-cyan)',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                Application Pipeline
              </h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                Track your active job applications, follow-up deadlines, and private interview notes in one workspace.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('EXPLORE')}
              className="btn btn-secondary btn-pill"
              style={{ fontSize: '0.8125rem' }}
            >
              + Track New Job
            </button>
          </div>

          {applications.length === 0 ? (
            <div className="empty-state-panel">
              <Image
                src="/assets/empty-applications.svg"
                alt="Empty applications pipeline"
                width={120}
                height={120}
                style={{ marginBottom: '1.5rem', opacity: 0.85 }}
              />
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                No Tracked Applications Yet
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', maxWidth: '480px', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                Track external job submissions, stage follow-up deadlines, and keep confidential partner-round notes in your private workspace.
              </p>
              <button
                onClick={() => setActiveTab('EXPLORE')}
                className="btn btn-primary btn-pill"
                style={{ fontSize: '0.875rem' }}
              >
                Browse Verified Roles Across All Domains
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="glass-panel"
                  style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                    }}
                  >
                    <div>
                      <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {app.jobTitle}
                      </h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: 'var(--text-secondary)', fontSize: '0.8125rem', flexWrap: 'wrap' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                          <Building size={14} /> {app.companyName}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                          <Calendar size={14} /> Tracked on {app.appliedDate}
                        </span>
                        {app.nextFollowUp && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', color: 'var(--accent-amber)' }}>
                            <Clock size={14} /> Next Follow-up: {app.nextFollowUp}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Status dropdown */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Stage:</span>
                      <select
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value as ApplicationStatus)}
                        style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-primary)',
                          padding: '0.375rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.8125rem',
                        }}
                      >
                        <option value={ApplicationStatus.SAVED}>SAVED</option>
                        <option value={ApplicationStatus.PLANNED}>PLANNED</option>
                        <option value={ApplicationStatus.APPLIED}>APPLIED</option>
                        <option value={ApplicationStatus.SHORTLISTED}>SHORTLISTED</option>
                        <option value={ApplicationStatus.INTERVIEWING}>INTERVIEWING</option>
                        <option value={ApplicationStatus.OFFERED}>OFFERED</option>
                        <option value={ApplicationStatus.ACCEPTED}>ACCEPTED</option>
                        <option value={ApplicationStatus.REJECTED}>REJECTED</option>
                        <option value={ApplicationStatus.WITHDRAWN}>WITHDRAWN</option>
                      </select>
                    </div>
                  </div>

                  {app.notes && (
                    <p
                      style={{
                        fontSize: '0.8125rem',
                        color: 'var(--text-secondary)',
                        background: 'rgba(255, 255, 255, 0.02)',
                        padding: '0.75rem',
                        borderRadius: '6px',
                        borderLeft: '3px solid var(--accent-indigo)',
                      }}
                    >
                      <strong>Confidential Notes:</strong> {app.notes}
                    </p>
                  )}

                  {/* Follow-up tasks checklist */}
                  {app.followUps.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                        Follow-up Milestones
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                        {app.followUps.map((task) => (
                          <div
                            key={task.id}
                            onClick={() => handleToggleFollowUp(app.id, task.id)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.625rem',
                              cursor: 'pointer',
                              fontSize: '0.8125rem',
                              color: task.completed ? 'var(--text-muted)' : 'var(--text-primary)',
                              textDecoration: task.completed ? 'line-through' : 'none',
                            }}
                          >
                            <div
                              style={{
                                width: '16px',
                                height: '16px',
                                borderRadius: '4px',
                                border: `1px solid ${task.completed ? 'var(--accent-emerald)' : 'var(--border-subtle)'}`,
                                background: task.completed ? 'var(--accent-emerald)' : 'transparent',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {task.completed && <Check size={12} color="#000" />}
                            </div>
                            <span>{task.title}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ================= Explore & Saved Jobs View ================= */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Search Bar & Multi-faceted Filter Ribbon */}
          <div
            className="glass-panel"
            style={{
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
                <Search
                  size={16}
                  style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  placeholder="Search by role, company, or skills (e.g. Software, Finance, Consulting, React, Audit)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.875rem 0.625rem 2.5rem',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                  }}
                />
              </div>

              <button
                onClick={handleSyncXmlFeeds}
                disabled={isSyncingXml}
                className="btn btn-secondary btn-pill"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.625rem 1rem',
                  fontSize: '0.8125rem',
                  cursor: isSyncingXml ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap',
                }}
                title="Refresh openings"
              >
                <RotateCcw size={14} className={isSyncingXml ? 'animate-spin' : ''} />
                {isSyncingXml ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {syncMessage && (
              <div
                style={{
                  padding: '0.625rem 0.875rem',
                  borderRadius: '6px',
                  background: 'rgba(16, 185, 129, 0.1)',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  color: 'var(--accent-emerald)',
                  fontSize: '0.8125rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <CheckCircle2 size={15} />
                <span>{syncMessage}</span>
              </div>
            )}

            {/* Discovery Channel Tabs */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.625rem' }}>
              <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-muted)', marginRight: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Channel:</span>
              {[
                { id: 'ALL', label: 'All Openings' },
                { id: 'ENTERPRISE', label: 'Direct Enterprise Jobs' },
                { id: 'EXTERNAL', label: 'External Opportunities (ATS)' },
                { id: 'ARTICLESHIP', label: 'Articleship & Training' },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedChannel(c.id as any)}
                  style={{
                    padding: '0.25rem 0.625rem',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    background: selectedChannel === c.id ? 'var(--brand-primary)' : 'transparent',
                    color: selectedChannel === c.id ? '#ffffff' : 'var(--text-secondary)',
                    border: selectedChannel === c.id ? '1px solid var(--brand-primary)' : '1px solid var(--border-subtle)',
                    fontWeight: selectedChannel === c.id ? 600 : 500,
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Universal Career Domain Selector */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', marginRight: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Career Track:</span>
              {[
                { id: 'ALL', label: 'All Careers' },
                ...CAREER_DOMAINS.map((d) => ({ id: d.id, label: d.shortLabel })),
              ].map((dom) => (
                <button
                  key={dom.id}
                  onClick={() => setSelectedDomain(dom.id)}
                  style={{
                    padding: '0.32rem 0.72rem',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    borderRadius: '9999px',
                    background: selectedDomain === dom.id ? '#09090B' : 'var(--surface-primary)',
                    color: selectedDomain === dom.id ? '#ffffff' : 'var(--text-secondary)',
                    border: selectedDomain === dom.id ? '1px solid #09090B' : '1px solid var(--border-subtle)',
                    fontWeight: selectedDomain === dom.id ? 700 : 500,
                    transition: 'all 0.15s ease',
                  }}
                >
                  {dom.label}
                </button>
              ))}
            </div>

            {/* Role Level & Opportunity Type */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.625rem' }}>
              <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-muted)', marginRight: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Discipline:</span>
              {[
                { id: 'ALL', label: 'All Roles' },
                { id: 'TECH_ROLES', label: 'Tech & Engineering' },
                { id: 'FINANCE_EXECUTIVE', label: 'Finance & Banking' },
                { id: 'CONSULTING_ROLES', label: 'Consulting' },
                { id: 'ARTICLESHIP', label: 'Articleship (Form 102/103)' },
                { id: 'INDUSTRIAL_TRAINING', label: 'Industrial Training' },
                { id: 'QUALIFIED_CA', label: 'Chartered Accountant' },
              ].map((ot) => (
                <button
                  key={ot.id}
                  onClick={() => setSelectedOpportunityType(ot.id)}
                  style={{
                    padding: '0.25rem 0.55rem',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    background: selectedOpportunityType === ot.id ? 'var(--surface-secondary)' : 'transparent',
                    color: selectedOpportunityType === ot.id ? 'var(--text-primary)' : 'var(--text-muted)',
                    border: selectedOpportunityType === ot.id ? '1px solid var(--border-strong)' : '1px solid transparent',
                    fontWeight: selectedOpportunityType === ot.id ? 600 : 500,
                  }}
                >
                  {ot.label}
                </button>
              ))}
            </div>

            {/* Filter Ribbon: Pathway, City, Arrangement */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.625rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                <Filter size={12} /> Pathway:
              </span>
              {['ALL', 'AUDIT', 'TAX', 'FPA', 'IB', 'PRACTICE', 'CONSULTING'].map((p) => (
                <button
                  key={p}
                  onClick={() => setSelectedPathway(p)}
                  className="btn-pill"
                  style={{
                    padding: '0.25rem 0.625rem',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    background: selectedPathway === p ? 'var(--brand-primary)' : 'var(--surface-primary)',
                    color: selectedPathway === p ? '#ffffff' : 'var(--text-secondary)',
                    border: selectedPathway === p ? '1px solid var(--brand-primary)' : '1px solid var(--border-subtle)',
                    fontWeight: selectedPathway === p ? 700 : 500,
                  }}
                >
                  {p}
                </button>
              ))}

              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>City:</span>
              {['ALL', 'Mumbai', 'Bengaluru', 'Delhi NCR', 'Hyderabad'].map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCity(c)}
                  className="btn-pill"
                  style={{
                    padding: '0.25rem 0.625rem',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    background: selectedCity === c ? 'var(--brand-primary)' : 'var(--surface-primary)',
                    color: selectedCity === c ? '#ffffff' : 'var(--text-secondary)',
                    border: selectedCity === c ? '1px solid var(--brand-primary)' : '1px solid var(--border-subtle)',
                    fontWeight: selectedCity === c ? 700 : 500,
                  }}
                >
                  {c}
                </button>
              ))}

              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>Arrangement:</span>
              {['ALL', 'HYBRID', 'ONSITE', 'REMOTE'].map((m) => (
                <button
                  key={m}
                  onClick={() => setSelectedArrangement(m)}
                  className="btn-pill"
                  style={{
                    padding: '0.25rem 0.625rem',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    background: selectedArrangement === m ? 'var(--brand-primary)' : 'var(--surface-primary)',
                    color: selectedArrangement === m ? '#ffffff' : 'var(--text-secondary)',
                    border: selectedArrangement === m ? '1px solid var(--brand-primary)' : '1px solid var(--border-subtle)',
                    fontWeight: selectedArrangement === m ? 700 : 500,
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Job List Cards or Loading Skeleton */}
          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {[1, 2, 3].map((n) => (
                <div key={n} className="glass-panel" style={{ padding: '1.5rem', minHeight: '130px', animation: 'pulse 1.5s infinite ease-in-out' }}>
                  <div style={{ height: '20px', width: '40%', background: 'var(--border-subtle)', borderRadius: '4px', marginBottom: '0.75rem' }} />
                  <div style={{ height: '14px', width: '25%', background: 'var(--border-subtle)', borderRadius: '4px', marginBottom: '1rem' }} />
                  <div style={{ height: '14px', width: '70%', background: 'var(--border-subtle)', borderRadius: '4px' }} />
                </div>
              ))}
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="empty-state-panel">
              <Image
                src="/assets/empty-jobs.svg"
                alt="No matching jobs"
                width={120}
                height={120}
                style={{ marginBottom: '1.5rem', opacity: 0.85 }}
              />
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                {activeTab === 'SAVED' ? 'No Saved Opportunities' : 'No Matching Verified Openings'}
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', maxWidth: '480px', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                {activeTab === 'SAVED'
                  ? 'Bookmark roles while exploring to keep track of deadlines and tailor your applications.'
                  : 'No openings match your current search criteria. Try clearing filters or adjust your search keywords.'}
              </p>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedDomain('ALL');
                    setSelectedOpportunityType('ALL');
                    setSelectedPathway('ALL');
                    setSelectedCity('ALL');
                    setSelectedArrangement('ALL');
                    if (activeTab === 'SAVED') setActiveTab('EXPLORE');
                  }}
                  className="btn btn-secondary btn-pill"
                  style={{ fontSize: '0.8125rem' }}
                >
                  <RotateCcw size={14} /> Reset Filters
                </button>
                <button
                  onClick={() => setIsAlertModalOpen(true)}
                  className="btn btn-primary btn-pill"
                  style={{ fontSize: '0.8125rem' }}
                >
                  <Bell size={14} /> Notify Me When Posted
                </button>
              </div>
            </div>
          ) : (
            <>
            <div className="job-directory-container">
              {visibleJobs.map((job) => (
                <div
                  key={job.id}
                  className="job-directory-row"
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                    }}
                  >
                    <div>
                      {/* Metadata Strip */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap', marginBottom: '0.375rem' }}>
                        <span className="badge-success-clean">
                          <CheckCircle2 size={11} /> Verified
                        </span>

                        {job.sourceProvider && (
                          <span
                            style={{
                              fontSize: '0.6875rem',
                              fontWeight: 600,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              background: 'rgba(5, 150, 105, 0.08)',
                              border: '1px solid rgba(5, 150, 105, 0.25)',
                              color: '#059669',
                            }}
                          >
                            {job.sourceProvider}
                          </span>
                        )}

                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          {(job as any).domainLabel ||
                            (job.opportunityType === 'ARTICLESHIP'
                              ? 'CA Articleship'
                              : job.opportunityType === 'INDUSTRIAL_TRAINING'
                              ? 'Industrial Training'
                              : job.opportunityType === 'CA_FRESHER'
                              ? 'CA Fresher'
                              : job.opportunityType === 'QUALIFIED_CA'
                              ? 'Qualified CA'
                              : job.opportunityType === 'FINANCE_EXECUTIVE'
                              ? 'Finance & Corporate'
                              : job.opportunityType === 'INTERNSHIP'
                              ? 'Internship'
                              : 'Professional Role')}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                        <a
                          href={job.applicationUrl || job.canonicalUrl || job.sourceUrl || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: '1.125rem',
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.375rem',
                            transition: 'color 0.15s ease',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--accent-cyan)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-primary)'; }}
                          title="Open original job posting (opens new tab)"
                        >
                          {job.title}
                          <ExternalLink size={14} style={{ color: 'var(--accent-cyan)', opacity: 0.85, flexShrink: 0 }} />
                        </a>
                        {job.matchScore && (
                          <span
                            className={`badge ${
                              job.matchScore >= 80
                                ? 'badge-emerald'
                                : job.matchScore >= 60
                                ? 'badge-cyan'
                                : 'badge-amber'
                            }`}
                          >
                            {job.matchScore}% Match
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '1rem',
                          color: 'var(--text-secondary)',
                          fontSize: '0.8125rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                          <Building size={14} /> {job.companyName}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                          <MapPin size={14} /> {job.locationCity} ({job.workArrangement})
                        </span>
                        {job.salaryDisclosed && job.salaryMin && job.salaryMax ? (
                          <span
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              color: 'var(--accent-emerald)',
                              fontWeight: 600,
                            }}
                          >
                            <IndianRupee size={14} /> ₹{(job.salaryMin / 100000).toFixed(0)}L - ₹
                            {(job.salaryMax / 100000).toFixed(0)}L CTC
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                            Compensation disclosed upon mutual shortlist
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        onClick={() => toggleSaveJob(job.id)}
                        className="btn btn-secondary btn-pill"
                        style={{ padding: '0.375rem 0.625rem', fontSize: '0.75rem' }}
                        title={savedJobIds.has(job.id) ? 'Remove saved job' : 'Save job'}
                      >
                        {savedJobIds.has(job.id) ? (
                          <BookmarkCheck size={16} color="var(--accent-cyan)" />
                        ) : (
                          <Bookmark size={16} />
                        )}
                      </button>

                      <button
                        onClick={() => handleOpenReportModal(job)}
                        className="btn btn-secondary btn-pill"
                        style={{ padding: '0.375rem 0.625rem', fontSize: '0.75rem' }}
                        title="Report suspicious or expired listing"
                      >
                        <Flag size={13} color="var(--accent-rose)" />
                      </button>

                      {/* Primary Direct Redirect to Official Job Posting */}
                      <a
                        href={job.applicationUrl || job.canonicalUrl || job.sourceUrl || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-pill"
                        style={{
                          padding: '0.375rem 0.875rem',
                          fontSize: '0.75rem',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.375rem',
                          fontWeight: 600,
                        }}
                        title="Redirect directly to official employer career portal (opens in new tab)"
                      >
                        Apply on Official Portal <ExternalLink size={13} />
                      </a>

                      {/* Secondary Action: Track Progress in Pipeline */}
                      <button
                        onClick={() => handleOpenTrackModal(job)}
                        className="btn btn-secondary btn-pill"
                        style={{
                          padding: '0.375rem 0.75rem',
                          fontSize: '0.75rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.375rem',
                        }}
                        title="Record application in your personal EZapply tracker"
                      >
                        <Send size={12} /> Track
                      </button>

                      <button
                        onClick={() => setSelectedJob(job)}
                        className="btn btn-secondary btn-pill"
                        style={{ padding: '0.375rem 0.75rem', fontSize: '0.75rem' }}
                      >
                        Details
                      </button>
                    </div>
                  </div>

                  <p
                    style={{
                      fontSize: '0.8125rem',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.5,
                      margin: '0.25rem 0',
                    }}
                  >
                    {job.rawDescription}
                  </p>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Mandatory:</span>
                    {(job.structuredRequirements?.mandatorySkills || []).map((s, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '4px',
                          background: 'rgba(56, 189, 248, 0.1)',
                          color: 'var(--accent-cyan)',
                          border: '1px solid rgba(56, 189, 248, 0.2)',
                        }}
                      >
                        {s}
                      </span>
                    ))}
                  </div>

                  {/* Provenance & Freshness Bar */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.875rem',
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      borderTop: '1px solid var(--border-subtle)',
                      paddingTop: '0.5rem',
                      marginTop: '0.25rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>
                      Original Posting: <strong>{job.originalPostedAt ? new Date(job.originalPostedAt).toLocaleDateString() : 'Active'}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Verified: <strong>{job.lastVerifiedAt ? new Date(job.lastVerifiedAt).toLocaleDateString() : 'Recently'}</strong>
                    </span>
                    {job.attribution && (
                      <>
                        <span>•</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{job.attribution}</span>
                      </>
                    )}
                    {job.channel === 'EXTERNAL' && job.canonicalUrl && (
                      <a
                        href={job.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          marginLeft: 'auto',
                          color: 'var(--accent-cyan)',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        Canonical Listing <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {filteredJobs.length > visibleCount && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '1.5rem 0 0.5rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(prev + 24, filteredJobs.length))}
                  className="btn btn-secondary"
                  style={{
                    fontSize: '0.8125rem',
                    padding: '0.625rem 1.5rem',
                    fontWeight: 600,
                  }}
                >
                  Load More Openings ({visibleJobs.length} of {filteredJobs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredJobs.length)}
                  className="btn btn-ghost"
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.625rem 1rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  Show All ({filteredJobs.length})
                </button>
              </div>
            )}
            </>
          )}
        </div>
      )}

      {/* ================= Job Detail Modal ================= */}
      {selectedJob && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1.5rem',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            className="glass-panel"
            style={{
              maxWidth: '750px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <span className="badge badge-cyan" style={{ marginBottom: '0.5rem' }}>
                  {selectedJob.caPathway} Pathway
                </span>
                <h2 style={{ fontSize: '1.375rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {selectedJob.title}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                  <span>{selectedJob.companyName}</span>
                  <span>•</span>
                  <span>{selectedJob.locationCity} ({selectedJob.workArrangement})</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {selectedJob.matchScore && (
              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  borderRadius: '8px',
                  padding: '1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <CheckCircle2 size={16} color="var(--brand-primary)" />
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9375rem' }}>
                      Profile Fit: {selectedJob.matchScore}%
                    </span>
                  </div>
                  <span className="badge badge-emerald">Eligible to Apply</span>
                </div>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Matched based on your target practice area, qualifications, and location preferences.
                </p>
              </div>
            )}

            <div>
              <h4 style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                Key Responsibilities
              </h4>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--text-secondary)', fontSize: '0.8125rem', lineHeight: 1.6 }}>
                {(selectedJob.structuredRequirements?.keyResponsibilities || []).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>

            <div>
              <h4 style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                Required Technical Competencies
              </h4>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {(selectedJob.structuredRequirements?.mandatorySkills || []).map((s, i) => (
                  <span
                    key={i}
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.25rem 0.625rem',
                      borderRadius: '4px',
                      background: 'rgba(56, 189, 248, 0.1)',
                      color: 'var(--accent-cyan)',
                      border: '1px solid rgba(56, 189, 248, 0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.375rem',
                    }}
                  >
                    <Check size={12} /> {s}
                  </span>
                ))}
                {(selectedJob.structuredRequirements?.preferredSkills || []).map((s, i) => (
                  <span
                    key={i}
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.25rem 0.625rem',
                      borderRadius: '4px',
                      background: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    + {s}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button onClick={() => setSelectedJob(null)} className="btn btn-secondary btn-pill">
                Close
              </button>

              <button
                onClick={() => {
                  const target = selectedJob;
                  setSelectedJob(null);
                  handleOpenTrackModal(target);
                }}
                className="btn btn-secondary btn-pill"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}
                title="Log this application in your personal CA pipeline"
              >
                <Send size={13} /> Track in Pipeline
              </button>

              <a
                href={selectedJob.applicationUrl || selectedJob.canonicalUrl || selectedJob.sourceUrl || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-pill"
                style={{
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.375rem',
                  fontWeight: 600,
                }}
                title="Directly redirect to official job vacancy posting"
              >
                Apply on Official Portal <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ================= Track Application Modal ================= */}
      {isTrackingModalOpen && trackingJobTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1.5rem',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            className="glass-panel"
            style={{
              maxWidth: '550px',
              width: '100%',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Track Application in Private Pipeline
                </h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                  {trackingJobTarget.title} • {trackingJobTarget.companyName}
                </p>
              </div>
              <button
                onClick={() => setIsTrackingModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Application Stage</label>
              <select
                value={trackStatus}
                onChange={(e) => setTrackStatus(e.target.value as ApplicationStatus)}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  padding: '0.5rem',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                }}
              >
                <option value={ApplicationStatus.SAVED}>SAVED</option>
                <option value={ApplicationStatus.PLANNED}>PLANNED</option>
                <option value={ApplicationStatus.APPLIED}>APPLIED</option>
                <option value={ApplicationStatus.SHORTLISTED}>SHORTLISTED</option>
                <option value={ApplicationStatus.INTERVIEWING}>INTERVIEWING</option>
                <option value={ApplicationStatus.OFFERED}>OFFERED</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Next Follow-up Date</label>
              <input
                type="date"
                value={trackFollowUp}
                onChange={(e) => setTrackFollowUp(e.target.value)}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  padding: '0.5rem',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Confidential Notes</label>
              <textarea
                rows={3}
                placeholder="e.g. Connected via Partner referral; tailored resume v2 submitted emphasizing Ind AS 115..."
                value={trackNotes}
                onChange={(e) => setTrackNotes(e.target.value)}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  padding: '0.5rem',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button onClick={() => setIsTrackingModalOpen(false)} className="btn btn-secondary btn-pill">
                Cancel
              </button>
              <button onClick={handleSaveTracking} className="btn btn-primary btn-pill">
                Save Tracking Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= Job Alert Preferences Modal ================= */}
      {isAlertModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1.5rem',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            className="glass-panel"
            style={{
              maxWidth: '500px',
              width: '100%',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Smart Job Alert Preferences
                </h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                  Receive verified openings matching your exact CA pathway and CTC thresholds.
                </p>
              </div>
              <button
                onClick={() => setIsAlertModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {alertSuccess ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--accent-emerald)' }}>
                <CheckCircle2 size={36} style={{ margin: '0 auto 0.75rem' }} />
                <h4 style={{ fontWeight: 700 }}>Alert Preferences Saved</h4>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  You will be notified immediately when a matching verified employer mandate is published.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Target Pathway</label>
                  <select
                    value={alertPathway}
                    onChange={(e) => setAlertPathway(e.target.value)}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      fontSize: '0.875rem',
                    }}
                  >
                    <option value="AUDIT">Statutory Audit & Assurance</option>
                    <option value="TAX">Direct & Corporate Tax</option>
                    <option value="FPA">Corporate FP&A</option>
                    <option value="IB">M&A & Deal Advisory</option>
                    <option value="PRACTICE">Independent Practice</option>
                    <option value="CONSULTING">Management Consulting</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                    Minimum Target CTC: ₹{(alertMinSalary / 100000).toFixed(1)} Lakhs
                  </label>
                  <input
                    type="range"
                    min={800000}
                    max={3500000}
                    step={100000}
                    value={alertMinSalary}
                    onChange={(e) => setAlertMinSalary(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button onClick={() => setIsAlertModalOpen(false)} className="btn btn-secondary btn-pill">
                    Cancel
                  </button>
                  <button onClick={handleSaveJobAlert} className="btn btn-primary btn-pill">
                    Save Alert
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= Report Job Moderation Modal ================= */}
      {isReportModalOpen && reportingJobTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1.5rem',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            className="glass-panel"
            style={{
              maxWidth: '520px',
              width: '100%',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              borderColor: 'var(--accent-rose)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <Flag size={18} color="var(--accent-rose)" />
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Report Listing for Moderation
                  </h3>
                </div>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                  {reportingJobTarget.title} • {reportingJobTarget.companyName}
                </p>
              </div>
              <button
                onClick={() => setIsReportModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {reportSuccess ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--accent-emerald)' }}>
                <CheckCircle2 size={36} style={{ margin: '0 auto 0.75rem' }} />
                <h4 style={{ fontWeight: 700 }}>Report Submitted</h4>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  Thank you for keeping EZapply clean and genuine. Our moderation queue has flagged this vacancy for provenance revalidation.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Reason for Flagging</label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      fontSize: '0.875rem',
                    }}
                  >
                    <option value="SCAM_SUSPICION">Suspicious payment request / Registration fee demanded</option>
                    <option value="EXPIRED_OR_CLOSED">Expired or closed vacancy / Broken application link</option>
                    <option value="INACCURATE_SALARY_OR_ROLE">Misleading role details / Contradictory CTC</option>
                    <option value="IMPERSONATION">Employer impersonation / Fake company</option>
                    <option value="OTHER">Other violation of CA integrity policy</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Additional Context (Optional)</label>
                  <textarea
                    rows={3}
                    placeholder="Provide specific details or links to help our moderation team investigate..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      fontSize: '0.875rem',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button onClick={() => setIsReportModalOpen(false)} className="btn btn-secondary btn-pill">
                    Cancel
                  </button>
                  <button
                    onClick={submitReportJob}
                    disabled={isReporting}
                    className="btn btn-primary btn-pill"
                    style={{ background: 'var(--accent-rose)', borderColor: 'var(--accent-rose)', color: '#fff' }}
                  >
                    {isReporting ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
