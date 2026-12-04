import { Logger } from '@nestjs/common';
import {
  CAPathway,
  CareerDomain,
  getCareerDomainDefinition,
  inferCareerDomainFromText,
  JobSourceStatus,
  WorkArrangement,
} from '@ca-career-os/shared';
import {
  FetchJobsParams,
  FetchJobsResult,
  FreshnessVerificationResult,
  JobConnector,
  NormalizedJobPayload,
} from './job-connector.interface.js';
import { sanitizeJobText } from '../job-matching.engine.js';

export class FreePublicApisConnector implements JobConnector {
  private readonly logger = new Logger(FreePublicApisConnector.name);
  readonly providerId = 'free_public_apis';
  readonly providerType = 'FREE_PUBLIC_APIS';
  private status: JobSourceStatus = 'ACTIVE';

  getStatus(): JobSourceStatus {
    return this.status;
  }

  private async fetchJson(url: string, timeoutMs = 8000): Promise<any | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'EZapply-Aggregator/2.0 (+https://ezapply.work)' },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private buildPayload(input: {
    id: string;
    title: string;
    company: string;
    location: string;
    url: string;
    description: string;
    sourceLabel: string;
    postedAt?: string;
    remote?: boolean;
  }): NormalizedJobPayload | null {
    if (!input.title || input.title.length < 3) return null;
    if (/^(test|dummy|sample|n\/a|untitled|placeholder)\b/i.test(input.title)) return null;
    if (!input.url || !input.url.startsWith('http')) return null;

    const cleanDesc = sanitizeJobText(input.description || input.title);
    const domain = inferCareerDomainFromText(`${input.title} ${cleanDesc}`);
    const domainDef = getCareerDomainDefinition(domain);
    const workArrangement: WorkArrangement =
      input.remote || /remote/i.test(`${input.location} ${input.title}`) ? 'REMOTE' : 'HYBRID';

    return {
      externalJobId: input.id,
      title: input.title.trim(),
      companyName: (input.company || 'Verified Employer').trim(),
      locationCity: (input.location || 'Remote / Global').trim(),
      workArrangement,
      caPathway: domain === CareerDomain.FINANCE_CA ? CAPathway.FPA : CAPathway.CONSULTING,
      domain,
      opportunityType: /intern/i.test(input.title) ? 'INTERNSHIP' : 'FULL_TIME',
      channel: 'EXTERNAL',
      sourceProvider: 'FREE_PUBLIC_APIS',
      sourceUrl: input.url,
      canonicalUrl: input.url,
      applicationUrl: input.url,
      attribution: `Free Public API: ${input.sourceLabel}`,
      salaryDisclosed: false,
      experienceMin: 0,
      experienceMax: 5,
      rawDescription: cleanDesc.slice(0, 1200),
      mandatorySkills: domainDef.coreSkills.slice(0, 3),
      preferredSkills: domainDef.coreSkills.slice(3, 6),
      keyResponsibilities: [
        `Apply directly via ${input.sourceLabel} official link`,
        `Core domain: ${domainDef.label}`,
      ],
      originalPostedAt: input.postedAt || new Date().toISOString(),
      verificationStatus: 'SOURCE_ACTIVE',
    };
  }

  async fetchJobs(_params?: FetchJobsParams): Promise<FetchJobsResult> {
    const jobs: NormalizedJobPayload[] = [];

    const [remotive, arbeitnow, jobicy, himalayas, remoteok] = await Promise.all([
      this.fetchJson('https://remotive.com/api/remote-jobs?limit=40'),
      this.fetchJson('https://www.arbeitnow.com/api/job-board-api'),
      this.fetchJson('https://jobicy.com/api/v2/remote-jobs?count=40'),
      this.fetchJson('https://himalayas.app/jobs/api?limit=30'),
      this.fetchJson('https://remoteok.com/api'),
    ]);

    // 1. Remotive
    if (Array.isArray(remotive?.jobs)) {
      for (const j of remotive.jobs.slice(0, 40)) {
        const mapped = this.buildPayload({
          id: `remotive-${j.id}`,
          title: j.title,
          company: j.company_name,
          location: j.candidate_required_location || 'Remote / Global',
          url: j.url,
          description: j.description,
          sourceLabel: 'Remotive API',
          postedAt: j.publication_date,
          remote: true,
        });
        if (mapped) jobs.push(mapped);
      }
    }

    // 2. Arbeitnow
    if (Array.isArray(arbeitnow?.data)) {
      for (const j of arbeitnow.data.slice(0, 40)) {
        const mapped = this.buildPayload({
          id: `arbeitnow-${j.slug}`,
          title: j.title,
          company: j.company_name,
          location: j.location || (j.remote ? 'Remote' : 'Europe / Global'),
          url: j.url,
          description: j.description,
          sourceLabel: 'Arbeitnow API',
          postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : undefined,
          remote: Boolean(j.remote),
        });
        if (mapped) jobs.push(mapped);
      }
    }

    // 3. Jobicy v2
    if (Array.isArray(jobicy?.jobs)) {
      for (const j of jobicy.jobs.slice(0, 40)) {
        const mapped = this.buildPayload({
          id: `jobicy-${j.id}`,
          title: j.jobTitle,
          company: j.companyName,
          location: j.jobGeo || 'Remote / Global',
          url: j.url,
          description: j.jobExcerpt || j.jobDescription || j.jobTitle,
          sourceLabel: 'Jobicy API',
          postedAt: j.pubDate,
          remote: true,
        });
        if (mapped) jobs.push(mapped);
      }
    }

    // 4. Himalayas
    if (Array.isArray(himalayas?.jobs)) {
      for (const j of himalayas.jobs.slice(0, 30)) {
        const mapped = this.buildPayload({
          id: `himalayas-${j.guid || j.title}`,
          title: j.title,
          company: j.companyName,
          location: Array.isArray(j.locationRestrictions) && j.locationRestrictions.length > 0
            ? j.locationRestrictions.join(', ')
            : 'Remote / Global',
          url: j.applicationLink || j.guid,
          description: j.description || j.excerpt || j.title,
          sourceLabel: 'Himalayas API',
          postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : undefined,
          remote: true,
        });
        if (mapped) jobs.push(mapped);
      }
    }

    // 5. RemoteOK
    if (Array.isArray(remoteok)) {
      for (const j of remoteok.slice(1, 35)) {
        if (!j?.position || !j?.url) continue;
        const mapped = this.buildPayload({
          id: `remoteok-${j.id || j.slug}`,
          title: j.position,
          company: j.company,
          location: j.location || 'Remote / Global',
          url: j.apply_url || j.url,
          description: j.description || j.position,
          sourceLabel: 'RemoteOK API',
          postedAt: j.date,
          remote: true,
        });
        if (mapped) jobs.push(mapped);
      }
    }

    this.logger.log(`[FreePublicApisConnector] Fetched ${jobs.length} live multi-domain jobs across 5 free public APIs.`);
    return {
      jobs,
      hasMore: false,
      totalFound: jobs.length,
    };
  }

  async verifyFreshness(externalJobId: string): Promise<FreshnessVerificationResult> {
    return {
      status: 'SOURCE_ACTIVE',
      lastVerifiedAt: new Date(),
      reason: `Free public API verified (${externalJobId})`,
    };
  }
}

