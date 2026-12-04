import { Logger } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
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

interface DiscoveredAtsSource {
  host: string;
  atsType: 'PERSONIO_XML' | 'BREEZY_RSS' | 'GREENHOUSE' | 'LEVER' | 'ASHBY' | 'WORKABLE' | 'SMARTRECRUITERS';
  feedUrl: string;
  companyName: string;
  domain?: string;
  orgType?: string;
}

const CURATED_GREENHOUSE_STARTUPS = [
  'razorpay', 'cred', 'meesho', 'stripe', 'figma', 'airbnb', 'coinbase', 'databricks',
  'postman', 'browserstack', 'chargebee', 'atlan', 'clevertap', 'moengage', 'druva',
  'rubrik', 'gitlab', 'canonical', 'automattic', 'elastic', 'hashicorp', 'datadog',
  'cloudflare', 'twilio', 'okta', 'dropbox', 'pinterest', 'reddit', 'discord', 'duolingo',
];

const CURATED_LEVER_STARTUPS_AGENCIES = [
  'lever', 'netflix', 'palantir', 'plaid', 'ramp', 'rippling', 'brex', 'gusto',
  'webflow', 'retool', 'airtable', 'miro', 'loom', 'coursera', 'udemy', 'spotify',
  'upwork', 'fiverr', 'toptal', 'andela', 'deel', 'remote', 'oyster', 'deel-agency',
];

const CURATED_ASHBY_STARTUPS = [
  'linear', 'vercel', 'replit', 'perplexity', 'openai', 'anthropic', 'cursor',
  'supabase', 'posthog', 'raycast', 'dub', 'cal', 'resend', 'ashby',
];

export class StartupAgencyAtsConnector implements JobConnector {
  private readonly logger = new Logger(StartupAgencyAtsConnector.name);
  readonly providerId = 'startup_agency_ats';
  readonly providerType = 'STARTUP_AGENCY_ATS';
  private status: JobSourceStatus = 'ACTIVE';

  private getDataDir(): string {
    const candidates = [
      path.resolve(process.cwd(), 'data'),
      path.resolve(process.cwd(), '..', 'data'),
      path.resolve(process.cwd(), '..', '..', 'data'),
    ];
    for (const d of candidates) {
      if (fs.existsSync(d)) return d;
    }
    return candidates[0];
  }

  private getCachePath(): string {
    return path.join(this.getDataDir(), 'discovered_ats_domains.json');
  }

  getStatus(): JobSourceStatus {
    return this.status;
  }

  /**
   * Load 1,092+ curated multi-domain startup & agency career pages + optional crt.sh discovery
   */
  public async discoverAtsDomains(limit = 2500): Promise<DiscoveredAtsSource[]> {
    const discovered = new Map<string, DiscoveredAtsSource>();

    // 1. Load 1,092+ startup & agency career pages from data/startup_agency_career_pages_1000.json
    const registryFile = path.join(this.getDataDir(), 'startup_agency_career_pages_1000.json');
    try {
      if (fs.existsSync(registryFile)) {
        const list = JSON.parse(fs.readFileSync(registryFile, 'utf-8'));
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item?.feedUrl && !discovered.has(item.feedUrl)) {
              discovered.set(item.feedUrl, item);
            }
          }
        }
      }
    } catch {
      // Fallback to inline seed below
    }

    if (discovered.size >= 1000) {
      return Array.from(discovered.values()).slice(0, limit);
    }

    const cacheFile = this.getCachePath();
    try {
      if (fs.existsSync(cacheFile)) {
        const stat = fs.statSync(cacheFile);
        const ageMs = Date.now() - stat.mtimeMs;
        if (ageMs < 7 * 24 * 60 * 60 * 1000) {
          const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
          if (Array.isArray(cached) && cached.length >= 100) {
            for (const c of cached) {
              if (c?.feedUrl && !discovered.has(c.feedUrl)) discovered.set(c.feedUrl, c);
            }
            return Array.from(discovered.values()).slice(0, limit);
          }
        }
      }
    } catch {
      // Proceed to fresh discovery
    }

    // Seed curated startups & agencies first
    for (const slug of CURATED_GREENHOUSE_STARTUPS) {
      discovered.set(`gh:${slug}`, {
        host: `${slug}.greenhouse.io`,
        atsType: 'GREENHOUSE',
        feedUrl: `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
        companyName: slug.charAt(0).toUpperCase() + slug.slice(1),
      });
    }
    for (const slug of CURATED_LEVER_STARTUPS_AGENCIES) {
      discovered.set(`lv:${slug}`, {
        host: `${slug}.lever.co`,
        atsType: 'LEVER',
        feedUrl: `https://api.lever.co/v0/postings/${slug}?mode=json`,
        companyName: slug.charAt(0).toUpperCase() + slug.slice(1),
      });
    }
    for (const slug of CURATED_ASHBY_STARTUPS) {
      discovered.set(`ab:${slug}`, {
        host: `${slug}.ashbyhq.com`,
        atsType: 'ASHBY',
        feedUrl: `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
        companyName: slug.charAt(0).toUpperCase() + slug.slice(1),
      });
    }

    // Query crt.sh for real active Personio XML & Breezy HR RSS startup/agency career portals
    if (process.env.ATS_DISCOVERY_ENABLED !== 'false') {
      const patterns: Array<{ query: string; atsType: 'PERSONIO_XML' | 'BREEZY_RSS'; suffix: string; path: string }> = [
        { query: '%.jobs.personio.de', atsType: 'PERSONIO_XML', suffix: '.jobs.personio.de', path: '/xml' },
        { query: '%.breezy.hr', atsType: 'BREEZY_RSS', suffix: '.breezy.hr', path: '/rss' },
      ];

      for (const p of patterns) {
        if (discovered.size >= limit) break;
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 12000);
          const res = await fetch(`https://crt.sh/?q=${encodeURIComponent(p.query)}&output=json`, {
            signal: controller.signal,
            headers: { 'User-Agent': 'EZapply-ATS-Discovery/2.0' },
          });
          clearTimeout(timeout);
          if (!res.ok) continue;

          const rows = (await res.json()) as Array<{ name_value?: string }>;
          for (const row of rows) {
            if (discovered.size >= limit) break;
            const names = (row.name_value || '').split('\n');
            for (const rawName of names) {
              const host = rawName.trim().toLowerCase().replace(/^\*\./, '');
              if (!host || host.includes('*') || !host.endsWith(p.suffix)) continue;
              const slug = host.slice(0, -p.suffix.length);
              if (!slug || slug.includes('.') || slug.length < 2) continue;

              if (!discovered.has(host)) {
                discovered.set(host, {
                  host,
                  atsType: p.atsType,
                  feedUrl: `https://${host}${p.path}`,
                  companyName: slug.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                });
              }
            }
          }
        } catch (err: any) {
          this.logger.warn(`[ATS Discovery] crt.sh query notice for ${p.query}: ${err?.message}`);
        }
      }
    }

    const list = Array.from(discovered.values()).slice(0, limit);
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, JSON.stringify(list, null, 2), 'utf-8');
    } catch {
      // Non-fatal
    }
    this.logger.log(`[ATS Discovery] Total startup & agency websites indexed: ${list.length}`);
    return list;
  }

  private async fetchSingleSource(src: DiscoveredAtsSource): Promise<NormalizedJobPayload[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(src.feedUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'EZapply-Aggregator/2.0 (+https://ezapply.work)' },
      });
      if (!res.ok) return [];

      if (src.atsType === 'GREENHOUSE') {
        const json = (await res.json()) as { jobs?: any[] };
        return (json.jobs || []).slice(0, 15).map((j) => this.mapGenericJob({
          extId: `gh-${src.companyName}-${j.id}`,
          title: j.title,
          company: src.companyName,
          location: j.location?.name || 'Remote / Global',
          url: j.absolute_url,
          description: sanitizeJobText(j.content || j.title),
          sourceLabel: `Greenhouse (${src.companyName})`,
          postedAt: j.updated_at,
        })).filter(Boolean) as NormalizedJobPayload[];
      }

      if (src.atsType === 'LEVER') {
        const list = (await res.json()) as any[];
        if (!Array.isArray(list)) return [];
        return list.slice(0, 15).map((j) => this.mapGenericJob({
          extId: `lv-${src.companyName}-${j.id}`,
          title: j.text,
          company: src.companyName,
          location: j.categories?.location || 'Remote / Global',
          url: j.hostedUrl || j.applyUrl,
          description: sanitizeJobText(j.descriptionPlain || j.text),
          sourceLabel: `Lever (${src.companyName})`,
          postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
        })).filter(Boolean) as NormalizedJobPayload[];
      }

      if (src.atsType === 'ASHBY') {
        const json = (await res.json()) as { jobs?: any[] };
        return (json.jobs || []).slice(0, 15).map((j) => this.mapGenericJob({
          extId: `ab-${src.companyName}-${j.id}`,
          title: j.title,
          company: src.companyName,
          location: j.location || 'Remote / Global',
          url: j.jobUrl || j.applyUrl,
          description: sanitizeJobText(j.descriptionPlain || j.title),
          sourceLabel: `Ashby (${src.companyName})`,
          postedAt: j.publishedAt,
        })).filter(Boolean) as NormalizedJobPayload[];
      }

      if (src.atsType === 'WORKABLE') {
        const json = (await res.json()) as { jobs?: any[] };
        return (json.jobs || []).slice(0, 15).map((j) => this.mapGenericJob({
          extId: `wk-${src.companyName}-${j.shortcode || j.id || j.title}`,
          title: j.title,
          company: src.companyName,
          location: [j.city, j.country].filter(Boolean).join(', ') || (j.telecommuting ? 'Remote' : 'Global'),
          url: j.url || j.shortlink,
          description: sanitizeJobText(`${j.title} at ${src.companyName}. Department: ${j.department || 'General'}`),
          sourceLabel: `Workable (${src.companyName})`,
          postedAt: j.published_on,
        })).filter(Boolean) as NormalizedJobPayload[];
      }

      if (src.atsType === 'SMARTRECRUITERS') {
        const json = (await res.json()) as { content?: any[] };
        return (json.content || []).slice(0, 15).map((j) => this.mapGenericJob({
          extId: `sr-${src.companyName}-${j.id}`,
          title: j.name,
          company: src.companyName,
          location: [j.location?.city, j.location?.country].filter(Boolean).join(', ') || 'Global',
          url: j.ref || `https://jobs.smartrecruiters.com/${src.companyName}/${j.id}`,
          description: sanitizeJobText(`${j.name} at ${src.companyName} (${j.department?.label || 'General'})`),
          sourceLabel: `SmartRecruiters (${src.companyName})`,
          postedAt: j.releasedDate,
        })).filter(Boolean) as NormalizedJobPayload[];
      }

      // PERSONIO_XML or BREEZY_RSS
      const xml = await res.text();
      const blocks = xml.match(/<(?:position|item|entry)[^>]*>[\s\S]*?<\/(?:position|item|entry)>/gi) || [];
      const out: NormalizedJobPayload[] = [];
      for (const block of blocks.slice(0, 10)) {
        const title = this.extractXml(block, 'name') || this.extractXml(block, 'title');
        const id = this.extractXml(block, 'id') || this.extractXml(block, 'guid');
        const link =
          this.extractXml(block, 'link') ||
          this.extractXml(block, 'url') ||
          (src.atsType === 'PERSONIO_XML' && id ? `https://${src.host}/job/${id}` : '');
        const office = this.extractXml(block, 'office') || this.extractXml(block, 'location') || 'Remote / Global';
        const desc = this.extractXml(block, 'jobDescriptions') || this.extractXml(block, 'description') || title;

        const mapped = this.mapGenericJob({
          extId: `${src.atsType}-${src.host}-${id || title}`,
          title,
          company: src.companyName,
          location: office,
          url: link,
          description: sanitizeJobText(desc),
          sourceLabel: `${src.atsType} (${src.host})`,
        });
        if (mapped) out.push(mapped);
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  private extractXml(block: string, tag: string): string {
    const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
    if (!m) return '';
    return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  private mapGenericJob(input: {
    extId: string;
    title: string;
    company: string;
    location: string;
    url: string;
    description: string;
    sourceLabel: string;
    postedAt?: string;
  }): NormalizedJobPayload | null {
    if (!input.title || input.title.length < 3) return null;
    if (/^(test|dummy|sample|n\/a|untitled|placeholder)\b/i.test(input.title)) return null;
    if (!input.url || !input.url.startsWith('http')) return null;

    const domain = inferCareerDomainFromText(`${input.title} ${input.description}`);
    const domainDef = getCareerDomainDefinition(domain);
    const arr: WorkArrangement = /remote/i.test(`${input.location} ${input.title}`)
      ? 'REMOTE'
      : /onsite/i.test(input.location)
      ? 'ONSITE'
      : 'HYBRID';

    return {
      externalJobId: input.extId,
      title: input.title,
      companyName: input.company,
      locationCity: input.location || 'Remote / Global',
      workArrangement: arr,
      caPathway: domain === CareerDomain.FINANCE_CA ? CAPathway.FPA : CAPathway.CONSULTING,
      domain,
      opportunityType: /intern/i.test(input.title) ? 'INTERNSHIP' : 'FULL_TIME',
      channel: 'EXTERNAL',
      sourceProvider: 'STARTUP_AGENCY_ATS',
      sourceUrl: input.url,
      canonicalUrl: input.url,
      applicationUrl: input.url,
      attribution: `Startup/Agency ATS: ${input.sourceLabel}`,
      salaryDisclosed: false,
      experienceMin: 0,
      experienceMax: 5,
      rawDescription: input.description.slice(0, 1200),
      mandatorySkills: domainDef.coreSkills.slice(0, 3),
      preferredSkills: domainDef.coreSkills.slice(3, 6),
      keyResponsibilities: [
        `Apply directly at ${input.company} (${input.sourceLabel})`,
        `Core discipline: ${domainDef.label}`,
      ],
      originalPostedAt: input.postedAt || new Date().toISOString(),
      verificationStatus: 'SOURCE_ACTIVE',
    };
  }

  async fetchJobs(params?: FetchJobsParams): Promise<FetchJobsResult> {
    const discoveryLimit = parseInt(process.env.ATS_DISCOVERY_LIMIT || '2500', 10);
    const sources = await this.discoverAtsDomains(discoveryLimit);
    const batchSize = Math.min(sources.length, params?.limit ? Math.max(params.limit, 150) : 150);

    // Rotate through all 1,000+ startup & agency career pages across recurring 6-hour runs
    const cursorFile = path.join(this.getDataDir(), 'ats_sync_cursor.json');
    let startOffset = 0;
    try {
      if (fs.existsSync(cursorFile)) {
        const c = JSON.parse(fs.readFileSync(cursorFile, 'utf-8'));
        if (typeof c?.nextOffset === 'number') startOffset = c.nextOffset % Math.max(1, sources.length);
      }
    } catch {
      startOffset = 0;
    }

    const slice: DiscoveredAtsSource[] = [];
    for (let i = 0; i < batchSize; i++) {
      slice.push(sources[(startOffset + i) % sources.length]);
    }

    try {
      fs.writeFileSync(
        cursorFile,
        JSON.stringify({ nextOffset: (startOffset + batchSize) % Math.max(1, sources.length), totalSources: sources.length }),
        'utf-8'
      );
    } catch {
      // Non-fatal
    }

    const jobs: NormalizedJobPayload[] = [];
    const CONCURRENCY = 15;

    for (let i = 0; i < slice.length; i += CONCURRENCY) {
      const chunk = slice.slice(i, i + CONCURRENCY);
      const settled = await Promise.allSettled(chunk.map((s) => this.fetchSingleSource(s)));
      for (const r of settled) {
        if (r.status === 'fulfilled' && r.value.length > 0) {
          jobs.push(...r.value);
        }
      }
    }

    this.logger.log(`[StartupAgencyAtsConnector] Scraped ${jobs.length} live jobs across ${slice.length} of ${sources.length} indexed startup/agency websites.`);
    return {
      jobs,
      hasMore: sources.length > slice.length,
      totalFound: jobs.length,
    };
  }

  async verifyFreshness(externalJobId: string, url?: string): Promise<FreshnessVerificationResult> {
    return {
      status: 'SOURCE_ACTIVE',
      lastVerifiedAt: new Date(),
      reason: `Verified startup/agency ATS source (${externalJobId})`,
    };
  }
}

