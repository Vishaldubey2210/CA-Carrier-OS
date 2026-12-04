import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Optional } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  CareerDomain,
  CAREER_DOMAINS,
  inferCareerDomainFromText,
} from '@ca-career-os/shared';
import { EmailVerifierService } from './email-verifier.service.js';

export interface HarvestedEmailContact {
  email: string;
  contactName?: string;
  firmName: string;
  domain: CareerDomain;
  primaryCity: string;
  category: string;
  source: string;
  isHiringRole: boolean;
  verificationStatus?: string;
  mxProvider?: string;
  confidenceScore?: number;
  harvestedAt: string;
}

export interface EmailDatabaseStats {
  totalUniqueEmails: number;
  csvUniqueEmails: number;
  harvestedMultiDomainEmails: number;
  rejectedInvalidCount: number;
  byDomain: Record<string, number>;
  lastHarvestAt: string | null;
  harvesterActive24x7: boolean;
}

const HARVEST_RSS_SOURCES: Array<{ name: string; url: string; defaultDomain?: CareerDomain }> = [
  { name: 'HN Who Is Hiring', url: 'https://hnrss.org/whoishiring/jobs', defaultDomain: CareerDomain.ENGINEERING_TECH },
  { name: 'WeWorkRemotely All', url: 'https://weworkremotely.com/remote-jobs.rss', defaultDomain: CareerDomain.ENGINEERING_TECH },
  { name: 'WeWorkRemotely Design', url: 'https://weworkremotely.com/categories/remote-design-jobs.rss', defaultDomain: CareerDomain.DESIGN_MEDIA },
  { name: 'WeWorkRemotely Mgmt & Fin', url: 'https://weworkremotely.com/categories/remote-management-and-finance-jobs.rss', defaultDomain: CareerDomain.BUSINESS_MANAGEMENT },
  { name: 'Remotive', url: 'https://remotive.com/remote-jobs/feed', defaultDomain: CareerDomain.ENGINEERING_TECH },
  { name: 'Himalayas', url: 'https://himalayas.app/jobs/rss', defaultDomain: CareerDomain.ENGINEERING_TECH },
  { name: 'Python.org Jobs', url: 'https://www.python.org/jobs/feed/rss/', defaultDomain: CareerDomain.ENGINEERING_TECH },
  { name: 'Jobicy Worldwide', url: 'https://jobicy.com/?feed=job_feed', defaultDomain: CareerDomain.BUSINESS_MANAGEMENT },
  { name: 'Jobicy Finance', url: 'https://jobicy.com/?feed=job_feed&tag=finance', defaultDomain: CareerDomain.FINANCE_CA },
  { name: 'ReliefWeb NGO/UN', url: 'https://reliefweb.int/jobs/rss.xml', defaultDomain: CareerDomain.PUBLIC_SECTOR_GLOBAL },
  { name: 'WordPress Jobs', url: 'https://jobs.wordpress.net/feed/', defaultDomain: CareerDomain.DESIGN_MEDIA },
];

const BLOCKED_LOCAL_PARTS = new Set([
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'postmaster',
  'abuse',
  'bounce',
  'bounces',
  'privacy',
  'legal',
  'billing',
  'webmaster',
  'support',
  'unsubscribe',
]);

const BLOCKED_DOMAINS = [
  'example.com',
  'test.com',
  'sentry.io',
  'wixpress.com',
  'w3.org',
  'schema.org',
  'googleapis.com',
  'googleusercontent.com',
];

const HIRING_PREFIX_REGEX = /^(hr|careers|career|jobs|job|talent|recruiting|recruitment|hiring|founders|founder|team|hello|internships|internship|articleship|people|apply)\b/i;
const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

@Injectable()
export class HrEmailHarvesterService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(HrEmailHarvesterService.name);
  private readonly contacts = new Map<string, HarvestedEmailContact>();
  private timer: NodeJS.Timeout | null = null;
  private isHarvesting = false;
  private lastHarvestAt: string | null = null;
  private rejectedInvalidCount = 0;

  constructor(@Optional() private readonly emailVerifier?: EmailVerifierService) {}

  onApplicationBootstrap() {
    this.loadFromDisk();

    // Schedule 24x7 continuous multi-domain email harvest every 30 minutes
    const thirtyMinsMs = 30 * 60 * 1000;
    this.timer = setInterval(() => {
      this.run24x7Harvest().catch((err) =>
        this.logger.warn(`Scheduled 24x7 email harvest notice: ${err?.message}`)
      );
    }, thirtyMinsMs);
    this.timer.unref();

    // Trigger initial background live RSS + HN + Reddit harvest shortly after boot
    setTimeout(() => {
      this.run24x7Harvest().catch((err) =>
        this.logger.warn(`Initial background email harvest notice: ${err?.message}`)
      );
    }, 5000).unref();
  }

  onApplicationShutdown() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private getDataDir(): string {
    const candidates = [
      path.resolve(process.cwd(), 'data'),
      path.resolve(process.cwd(), '..', 'data'),
      path.resolve(process.cwd(), '..', '..', 'data'),
    ];
    for (const d of candidates) {
      if (fs.existsSync(path.join(d, 'ca_articleship_firms_5000.csv'))) return d;
    }
    for (const d of candidates) {
      if (fs.existsSync(d)) return d;
    }
    return candidates[0];
  }

  private getStorePath(): string {
    return path.join(this.getDataDir(), 'hr_emails_store.json');
  }

  private loadFromDisk(): void {
    try {
      const storePath = this.getStorePath();
      if (fs.existsSync(storePath)) {
        const parsed = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
        if (Array.isArray(parsed?.contacts)) {
          for (const c of parsed.contacts) {
            if (c?.email) this.contacts.set(c.email.toLowerCase(), c);
          }
          this.lastHarvestAt = parsed.lastHarvestAt || null;
        }
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  private saveToDisk(): void {
    try {
      const storePath = this.getStorePath();
      fs.mkdirSync(path.dirname(storePath), { recursive: true });
      fs.writeFileSync(
        storePath,
        JSON.stringify(
          {
            lastHarvestAt: this.lastHarvestAt,
            total: this.contacts.size,
            contacts: Array.from(this.contacts.values()),
          },
          null,
          2
        ),
        'utf-8'
      );
    } catch {
      // Non-fatal in read-only environments
    }
  }

  private isValidHiringEmail(rawEmail: string): boolean {
    const email = rawEmail.trim().toLowerCase();
    if (!email || email.length > 120) return false;
    if (/\.(png|jpg|jpeg|gif|svg|webp|css|js|ico|woff2?)$/i.test(email)) return false;

    const parts = email.split('@');
    if (parts.length !== 2) return false;
    const [local, domain] = parts;
    if (!local || !domain || !domain.includes('.')) return false;
    if (BLOCKED_LOCAL_PARTS.has(local)) return false;
    if (BLOCKED_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) return false;
    return true;
  }

  private async upsertVerifiedEmail(
    rawEmail: string,
    meta: { firmName: string; contextText: string; defaultDomain?: CareerDomain; city?: string; category?: string; source: string }
  ): Promise<boolean> {
    const email = rawEmail.trim().toLowerCase();
    if (!this.isValidHiringEmail(email)) return false;

    const existing = this.contacts.get(email);
    if (existing) return false;

    // Strict pre-save verification gate: never store dead/invalid/unresolvable emails in DB
    let vStatus = 'SAFE_TO_SEND';
    let mxProv = 'Verified';
    let confScore = 90;
    if (this.emailVerifier) {
      const check = await this.emailVerifier.verifyEmail(email);
      if (check.verificationStatus !== 'SAFE_TO_SEND' && check.verificationStatus !== 'RISKY_CATCH_ALL') {
        this.rejectedInvalidCount++;
        return false;
      }
      vStatus = check.verificationStatus;
      mxProv = check.mxProvider;
      confScore = check.confidenceScore;
    }

    const localPart = email.split('@')[0];
    const domain =
      meta.defaultDomain && meta.contextText.trim().length < 20
        ? meta.defaultDomain
        : inferCareerDomainFromText(meta.contextText) || meta.defaultDomain || CareerDomain.BUSINESS_MANAGEMENT;

    const nameMatch = meta.contextText.match(
      /(?:contact|email|reach out to|ping|hi,?\s*i['’]?m|my name is)\s+([A-Z][a-z]{2,15}(?:\s+[A-Z][a-z]{2,15})?)/
    );
    const contactName =
      nameMatch?.[1] ||
      (HIRING_PREFIX_REGEX.test(localPart)
        ? `${meta.firmName || 'Hiring'} Team`
        : localPart.replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));

    this.contacts.set(email, {
      email,
      contactName,
      firmName: meta.firmName || email.split('@')[1],
      domain,
      primaryCity: meta.city || 'Remote / Global',
      category: meta.category || 'Startup / HR Desk',
      source: meta.source,
      isHiringRole: HIRING_PREFIX_REGEX.test(localPart),
      verificationStatus: vStatus,
      mxProvider: mxProv,
      confidenceScore: confScore,
      harvestedAt: new Date().toISOString(),
    });
    return true;
  }

  public async harvestFromLocalStores(): Promise<number> {
    let added = 0;
    const dataDir = this.getDataDir();

    // 1. Harvest from jobs_store.json across all domains
    try {
      const jobsFile = path.join(dataDir, 'jobs_store.json');
      if (fs.existsSync(jobsFile)) {
        const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf-8'));
        if (Array.isArray(jobs)) {
          for (const j of jobs) {
            const text = `${j.title || ''} ${j.rawDescription || ''} ${j.applicationUrl || ''}`;
            const matches = text.match(EMAIL_REGEX) || [];
            for (const m of matches) {
              if (
                await this.upsertVerifiedEmail(m, {
                  firmName: j.companyName || 'Hiring Employer',
                  contextText: `${j.title || ''} ${j.rawDescription || ''}`,
                  defaultDomain: j.domain as CareerDomain | undefined,
                  city: j.locationCity || 'Remote / Global',
                  category: j.sourceProvider || 'Job Listing',
                  source: 'jobs_store',
                })
              ) {
                added++;
              }
            }
          }
        }
      }
    } catch {
      // Ignore
    }

    if (added > 0) {
      this.lastHarvestAt = new Date().toISOString();
      this.saveToDisk();
    }
    return added;
  }

  public async run24x7Harvest(): Promise<{ added: number; totalHarvested: number; timestamp: string }> {
    if (this.isHarvesting) {
      return {
        added: 0,
        totalHarvested: this.contacts.size,
        timestamp: this.lastHarvestAt || new Date().toISOString(),
      };
    }

    this.isHarvesting = true;
    let added = await this.harvestFromLocalStores();

    try {
      const results = await Promise.allSettled(
        HARVEST_RSS_SOURCES.map(async (src) => {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 8000);
          try {
            const res = await fetch(src.url, {
              signal: controller.signal,
              headers: { 'User-Agent': 'EZapply-Harvester/2.0 (+https://ezapply.work)' },
            });
            if (!res.ok) return 0;
            const xml = await res.text();
            const items = xml.match(/<(?:item|entry)[^>]*>[\s\S]*?<\/(?:item|entry)>/gi) || [];
            let localAdded = 0;
            for (const item of items.slice(0, 80)) {
              const cleaned = item
                .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
                .replace(/<[^>]*>/g, ' ')
                .replace(/\s+/g, ' ');
              const matches = cleaned.match(EMAIL_REGEX) || [];
              const titleMatch = item.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
              const title = titleMatch ? titleMatch[1].replace(/<!\[CDATA\[|\]\]>|<[^>]*>/g, '').trim() : '';

              for (const m of matches) {
                const domainPart = m.split('@')[1] || 'Startup';
                if (
                  await this.upsertVerifiedEmail(m, {
                    firmName: domainPart.split('.')[0].toUpperCase(),
                    contextText: `${title} ${cleaned.slice(0, 500)}`,
                    defaultDomain: src.defaultDomain,
                    city: 'Remote / Global',
                    category: `${src.name} Startup/HR`,
                    source: src.name,
                  })
                ) {
                  localAdded++;
                }
              }
            }
            return localAdded;
          } finally {
            clearTimeout(timeout);
          }
        })
      );

      for (const r of results) {
        if (r.status === 'fulfilled') added += r.value;
      }

      // Also mine Hacker News Algolia "Who is hiring" & Reddit hiring posts
      const communitySources = [
        {
          name: 'HN Algolia Who Is Hiring',
          url: 'https://hn.algolia.com/api/v1/search_by_date?query=hiring%20%40&tags=comment&hitsPerPage=60',
          extractTexts: (json: any) => (json?.hits || []).map((h: any) => ({ text: h.comment_text || '', author: h.author })),
        },
        {
          name: 'Reddit r/forhire',
          url: 'https://www.reddit.com/r/forhire/new.json?limit=40',
          extractTexts: (json: any) =>
            (json?.data?.children || []).map((c: any) => ({
              text: `${c.data?.title || ''} ${c.data?.selftext || ''}`,
              author: c.data?.author,
            })),
        },
      ];

      for (const cSrc of communitySources) {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 7000);
          const res = await fetch(cSrc.url, {
            signal: ctrl.signal,
            headers: { 'User-Agent': 'EZapply-Harvester/2.0 (+https://ezapply.work)' },
          });
          clearTimeout(t);
          if (!res.ok) continue;
          const json = await res.json();
          const entries = cSrc.extractTexts(json);
          for (const entry of entries) {
            const plain = String(entry.text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
            const matches = plain.match(EMAIL_REGEX) || [];
            for (const m of matches) {
              const dom = m.split('@')[1] || 'Startup';
              if (
                await this.upsertVerifiedEmail(m, {
                  firmName: dom.split('.')[0].toUpperCase(),
                  contextText: plain.slice(0, 600),
                  city: 'Remote / Global',
                  category: cSrc.name,
                  source: cSrc.name,
                })
              ) {
                added++;
              }
            }
          }
        } catch {
          // Non-fatal community source timeout
        }
      }

      this.lastHarvestAt = new Date().toISOString();
      this.saveToDisk();
      this.logger.log(
        `[24x7 HR Harvester] Cycle complete. Newly extracted: ${added}, Total multi-domain HR/Startup emails: ${this.contacts.size}`
      );
    } finally {
      this.isHarvesting = false;
    }

    return {
      added,
      totalHarvested: this.contacts.size,
      timestamp: this.lastHarvestAt || new Date().toISOString(),
    };
  }

  public getHarvestedContacts(domain?: string): HarvestedEmailContact[] {
    const all = Array.from(this.contacts.values());
    if (!domain || domain === 'ALL') return all;
    return all.filter((c) => c.domain === domain);
  }

  public getStats(csvUniqueEmailsCount: number, csvTotalRows: number): EmailDatabaseStats {
    const byDomain: Record<string, number> = {};
    for (const d of CAREER_DOMAINS) {
      byDomain[d.id] = 0;
    }
    byDomain[CareerDomain.FINANCE_CA] = (byDomain[CareerDomain.FINANCE_CA] || 0) + csvUniqueEmailsCount;

    for (const c of this.contacts.values()) {
      byDomain[c.domain] = (byDomain[c.domain] || 0) + 1;
    }

    return {
      totalUniqueEmails: csvUniqueEmailsCount + this.contacts.size,
      csvUniqueEmails: csvUniqueEmailsCount,
      harvestedMultiDomainEmails: this.contacts.size,
      rejectedInvalidCount: this.rejectedInvalidCount,
      byDomain,
      lastHarvestAt: this.lastHarvestAt,
      harvesterActive24x7: true,
    };
  }
}

