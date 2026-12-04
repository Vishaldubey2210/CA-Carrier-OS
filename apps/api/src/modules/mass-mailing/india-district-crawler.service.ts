import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Optional } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  CareerDomain,
  findStateByCityOrDistrict,
  INDIA_STATES_AND_DISTRICTS,
  inferCareerDomainFromText,
} from '@ca-career-os/shared';
import { EmailVerifierService } from './email-verifier.service.js';

export interface IndiaCompanyRecord {
  id: string;
  companyName: string;
  state: string;
  district: string;
  domain: CareerDomain;
  orgType: 'SMALL_AGENCY' | 'STARTUP' | 'COMPANY' | 'FIRM';
  website?: string;
  careerPageUrl?: string;
  verifiedEmails: string[];
  source: string;
  discoveredAt: string;
}

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

@Injectable()
export class IndiaDistrictCrawlerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(IndiaDistrictCrawlerService.name);
  private readonly companies = new Map<string, IndiaCompanyRecord>();
  private cursorIndex = 0;
  private timer: NodeJS.Timeout | null = null;
  private isCrawling = false;
  private lastCrawlAt: string | null = null;

  private readonly flatDistricts: Array<{ state: string; district: string }> = [];

  constructor(@Optional() private readonly emailVerifier?: EmailVerifierService) {
    for (const st of INDIA_STATES_AND_DISTRICTS) {
      for (const dist of st.districts) {
        this.flatDistricts.push({ state: st.name, district: dist });
      }
    }
  }

  onApplicationBootstrap() {
    this.loadFromDisk();
    this.seedFromExistingCsv();

    // 24x7 Pan-India State -> District crawler: advances 1 district every 15 minutes
    const intervalMs = 15 * 60 * 1000;
    this.timer = setInterval(() => {
      this.crawlNextDistrictBatch().catch((err) =>
        this.logger.warn(`[IndiaCrawler] Scheduled cycle notice: ${err?.message}`)
      );
    }, intervalMs);
    this.timer.unref();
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

  private getDirectoryPath(): string {
    return path.join(this.getDataDir(), 'india_companies_directory.json');
  }

  private getCursorPath(): string {
    return path.join(this.getDataDir(), 'india_crawl_cursor.json');
  }

  private loadFromDisk(): void {
    try {
      const dirPath = this.getDirectoryPath();
      if (fs.existsSync(dirPath)) {
        const parsed = JSON.parse(fs.readFileSync(dirPath, 'utf-8'));
        if (Array.isArray(parsed?.companies)) {
          for (const c of parsed.companies) {
            if (c?.id) this.companies.set(c.id, c);
          }
          this.lastCrawlAt = parsed.lastCrawlAt || null;
        }
      }
      const curPath = this.getCursorPath();
      if (fs.existsSync(curPath)) {
        const cur = JSON.parse(fs.readFileSync(curPath, 'utf-8'));
        if (typeof cur?.cursorIndex === 'number') {
          this.cursorIndex = cur.cursorIndex % Math.max(1, this.flatDistricts.length);
        }
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  private saveToDisk(): void {
    try {
      const dirPath = this.getDirectoryPath();
      fs.mkdirSync(path.dirname(dirPath), { recursive: true });
      fs.writeFileSync(
        dirPath,
        JSON.stringify(
          {
            lastCrawlAt: this.lastCrawlAt,
            totalCompanies: this.companies.size,
            companies: Array.from(this.companies.values()),
          },
          null,
          2
        ),
        'utf-8'
      );
      fs.writeFileSync(
        this.getCursorPath(),
        JSON.stringify(
          {
            cursorIndex: this.cursorIndex,
            totalDistricts: this.flatDistricts.length,
            lastCrawlAt: this.lastCrawlAt,
          },
          null,
          2
        ),
        'utf-8'
      );
    } catch {
      // Non-fatal
    }
  }

  private seedFromExistingCsv(): void {
    const csvPath = path.join(this.getDataDir(), 'ca_articleship_firms_5000.csv');
    if (!fs.existsSync(csvPath)) return;

    try {
      const lines = fs.readFileSync(csvPath, 'utf-8').split('\n').filter((l) => l.trim().length > 0);
      const seenEmails = new Set<string>();
      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(',');
        if (parts.length < 9) continue;
        const firmName = parts[0]?.replace(/^"|"$/g, '').trim();
        const city = parts[4]?.replace(/^"|"$/g, '').trim() || 'Mumbai';
        const email = parts[5]?.replace(/^"|"$/g, '').trim().toLowerCase();
        const website = parts[8]?.replace(/^"|"$/g, '').trim();
        if (!firmName || !email || !email.includes('@') || seenEmails.has(email)) continue;
        seenEmails.add(email);

        const id = `csv-${Buffer.from(email).toString('base64url').slice(0, 16)}`;
        if (!this.companies.has(id)) {
          this.companies.set(id, {
            id,
            companyName: firmName,
            state: findStateByCityOrDistrict(city),
            district: city,
            domain: CareerDomain.FINANCE_CA,
            orgType: 'FIRM',
            website: website?.startsWith('http') ? website : undefined,
            careerPageUrl: website?.startsWith('http') ? `${website.replace(/\/+$/, '')}/careers` : undefined,
            verifiedEmails: [email],
            source: 'ICAI_DIRECTORY_CSV',
            discoveredAt: new Date().toISOString(),
          });
        }
      }
    } catch {
      // Non-fatal
    }
  }

  private async probeWebsiteForCareerOrEmails(
    baseUrl: string,
    seedEmails: string[]
  ): Promise<{ careerPageUrl?: string; verifiedEmails: string[] }> {
    const cleanBase = baseUrl.startsWith('http') ? baseUrl.replace(/\/+$/, '') : `https://${baseUrl}`;
    const candidateEmails = new Set<string>(seedEmails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes('@')));
    let careerPageUrl: string | undefined;

    const pathsToProbe = ['/careers', '/jobs', '/contact', ''];
    for (const p of pathsToProbe) {
      const url = `${cleanBase}${p}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'EZapply-IndiaCrawler/2.0 (+https://ezapply.work)' },
        });
        if (!res.ok) continue;
        const html = await res.text();
        if ((p === '/careers' || p === '/jobs') && /(career|job|hiring|opening|position|apply)/i.test(html)) {
          careerPageUrl = careerPageUrl || url;
        }
        const found = html.match(EMAIL_REGEX) || [];
        for (const e of found.slice(0, 10)) {
          candidateEmails.add(e.toLowerCase());
        }
        if (careerPageUrl && candidateEmails.size > 0) break;
      } catch {
        // Ignore unreachable subpath
      } finally {
        clearTimeout(timeout);
      }
    }

    const verifiedEmails: string[] = [];
    for (const rawEmail of candidateEmails) {
      if (this.emailVerifier) {
        const v = await this.emailVerifier.verifyEmail(rawEmail);
        if (v.verificationStatus === 'SAFE_TO_SEND' || v.verificationStatus === 'RISKY_CATCH_ALL') {
          verifiedEmails.push(v.email);
        }
      } else {
        verifiedEmails.push(rawEmail);
      }
    }

    return { careerPageUrl, verifiedEmails };
  }

  public async crawlDistrict(state: string, district: string): Promise<{
    state: string;
    district: string;
    discovered: number;
    verifiedEmailsAdded: number;
  }> {
    let discovered = 0;
    let verifiedEmailsAdded = 0;

    // Query OpenStreetMap Overpass API for real offices, agencies, startups, law firms, clinics in this Indian district
    const overpassQuery = `
      [out:json][timeout:12];
      area["name"="${district}"]->.searchArea;
      (
        node["office"]["name"](area.searchArea);
        way["office"]["name"](area.searchArea);
      );
      out tags center 40;
    `;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(overpassQuery)}`,
      });
      clearTimeout(timeout);

      if (res.ok) {
        const json = (await res.json()) as { elements?: Array<{ id: number; tags?: Record<string, string> }> };
        const elements = (json.elements || []).filter(
          (el) => el.tags?.name && (el.tags.website || el.tags['contact:website'] || el.tags.email || el.tags['contact:email'])
        );

        const CONCURRENCY = 6;
        for (let i = 0; i < Math.min(elements.length, 24); i += CONCURRENCY) {
          const chunk = elements.slice(i, i + CONCURRENCY);
          await Promise.allSettled(
            chunk.map(async (el) => {
              const tags = el.tags || {};
              const companyName = tags.name || 'Local Agency';
              const website = tags.website || tags['contact:website'];
              const rawEmail = tags.email || tags['contact:email'];
              const seedEmails = rawEmail ? [rawEmail] : [];

              const probe = website
                ? await this.probeWebsiteForCareerOrEmails(website, seedEmails)
                : await this.probeWebsiteForCareerOrEmails('', seedEmails);

              if (!probe.careerPageUrl && probe.verifiedEmails.length === 0) {
                return; // Skip if neither career page nor verified email exists
              }

              const officeTag = `${tags.office || ''} ${companyName} ${tags.description || ''}`;
              const domain = inferCareerDomainFromText(officeTag);
              const orgType: IndiaCompanyRecord['orgType'] = /agency|studio|digital|marketing|consult/i.test(officeTag)
                ? 'SMALL_AGENCY'
                : /tech|software|labs|ai|startup/i.test(officeTag)
                ? 'STARTUP'
                : 'COMPANY';

              const id = `osm-${state}-${district}-${el.id}`.toLowerCase().replace(/\s+/g, '-');
              this.companies.set(id, {
                id,
                companyName,
                state,
                district,
                domain,
                orgType,
                website,
                careerPageUrl: probe.careerPageUrl,
                verifiedEmails: probe.verifiedEmails,
                source: `OSM_OVERPASS (${district}, ${state})`,
                discoveredAt: new Date().toISOString(),
              });
              discovered++;
              verifiedEmailsAdded += probe.verifiedEmails.length;
            })
          );
        }
      }
    } catch (err: any) {
      this.logger.warn(`[IndiaCrawler] Overpass notice for ${district}, ${state}: ${err?.message}`);
    }

    this.lastCrawlAt = new Date().toISOString();
    this.saveToDisk();
    return { state, district, discovered, verifiedEmailsAdded };
  }

  public async crawlNextDistrictBatch(): Promise<{
    state: string;
    district: string;
    discovered: number;
    verifiedEmailsAdded: number;
    totalCompanies: number;
  }> {
    if (this.isCrawling) {
      const current = this.flatDistricts[this.cursorIndex] || { state: 'Maharashtra', district: 'Mumbai' };
      return { ...current, discovered: 0, verifiedEmailsAdded: 0, totalCompanies: this.companies.size };
    }

    this.isCrawling = true;
    try {
      const target = this.flatDistricts[this.cursorIndex] || { state: 'Maharashtra', district: 'Mumbai' };
      this.cursorIndex = (this.cursorIndex + 1) % Math.max(1, this.flatDistricts.length);
      const res = await this.crawlDistrict(target.state, target.district);
      this.logger.log(
        `[IndiaCrawler] ${res.district}, ${res.state}: +${res.discovered} agencies/companies, +${res.verifiedEmailsAdded} verified emails (Total: ${this.companies.size})`
      );
      return { ...res, totalCompanies: this.companies.size };
    } finally {
      this.isCrawling = false;
    }
  }

  public listCompanies(filters?: { state?: string; district?: string; domain?: string; limit?: number }) {
    let items = Array.from(this.companies.values());
    if (filters?.state && filters.state !== 'ALL') {
      items = items.filter((c) => c.state.toLowerCase() === filters.state!.toLowerCase());
    }
    if (filters?.district && filters.district !== 'ALL') {
      items = items.filter((c) => c.district.toLowerCase() === filters.district!.toLowerCase());
    }
    if (filters?.domain && filters.domain !== 'ALL') {
      items = items.filter((c) => c.domain === filters.domain);
    }

    const total = items.length;
    const withCareerPage = items.filter((c) => Boolean(c.careerPageUrl)).length;
    const totalVerifiedEmails = items.reduce((acc, c) => acc + c.verifiedEmails.length, 0);
    return {
      total,
      withCareerPage,
      totalVerifiedEmails,
      companies: items.slice(0, filters?.limit || 100),
    };
  }

  public getGeoTreeStats() {
    const all = Array.from(this.companies.values());
    const stateCounts: Record<string, { companies: number; emails: number; careerPages: number }> = {};
    for (const st of INDIA_STATES_AND_DISTRICTS) {
      stateCounts[st.name] = { companies: 0, emails: 0, careerPages: 0 };
    }
    for (const c of all) {
      if (!stateCounts[c.state]) stateCounts[c.state] = { companies: 0, emails: 0, careerPages: 0 };
      stateCounts[c.state].companies += 1;
      stateCounts[c.state].emails += c.verifiedEmails.length;
      if (c.careerPageUrl) stateCounts[c.state].careerPages += 1;
    }

    return {
      totalStates: INDIA_STATES_AND_DISTRICTS.length,
      totalDistricts: this.flatDistricts.length,
      totalCompanies: all.length,
      lastCrawlAt: this.lastCrawlAt,
      states: INDIA_STATES_AND_DISTRICTS.map((st) => ({
        ...st,
        stats: stateCounts[st.name] || { companies: 0, emails: 0, careerPages: 0 },
      })),
    };
  }
}
