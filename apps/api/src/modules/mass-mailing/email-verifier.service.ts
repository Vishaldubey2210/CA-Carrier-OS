import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as dns from 'node:dns/promises';
import * as net from 'node:net';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { domainToASCII } from 'node:url';
import { randomUUID } from 'node:crypto';

export type EmailVerificationStatus =
  | 'SAFE_TO_SEND'
  | 'RISKY_CATCH_ALL'
  | 'INVALID_SYNTAX'
  | 'INVALID_TYPO'
  | 'DISPOSABLE'
  | 'BLOCKED_ROLE'
  | 'INVALID_DOMAIN'
  | 'INVALID_MAILBOX'
  | 'UNVERIFIABLE'
  | 'SUPPRESSED';

export interface EmailVerificationResult {
  email: string;
  verificationStatus: EmailVerificationStatus;
  confidenceScore: number;
  isCatchAll: boolean;
  isHiringRole: boolean;
  mxProvider: string;
  verificationMethod: string;
  verificationReason: string;
  suggestedCorrection?: string;
  verifiedAt: string;
}

interface DomainCacheEntry {
  domain: string;
  hasMx: boolean;
  mxRecords: string[];
  mxProvider: string;
  isCatchAll: boolean;
  cachedAt: number;
}

const DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
};

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'sharklasers.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
  'maildrop.cc',
  'dispostable.com',
  'fakeinbox.com',
  'mintemail.com',
]);

const BLOCKED_ROLE_LOCALS = new Set([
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
]);

const HIRING_ROLE_REGEX =
  /^(hr|careers|career|jobs|job|talent|recruiting|recruitment|hiring|founders|founder|team|hello|internships|internship|articleship|people|apply)\b/i;

const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

@Injectable()
export class EmailVerifierService implements OnModuleInit {
  private readonly logger = new Logger(EmailVerifierService.name);
  private readonly domainCache = new Map<string, DomainCacheEntry>();
  private readonly emailCache = new Map<string, EmailVerificationResult>();
  private readonly suppressedEmails = new Map<string, { email: string; reason: string; suppressedAt: string }>();
  private port25Open: boolean | null = null;

  private readonly DOMAIN_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  private readonly EMAIL_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

  async onModuleInit() {
    this.loadSuppressedFromDisk();
    this.probePort25().catch(() => {
      this.port25Open = false;
    });
  }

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

  private getSuppressedPath(): string {
    return path.join(this.getDataDir(), 'suppressed_emails.json');
  }

  private loadSuppressedFromDisk(): void {
    try {
      const p = this.getSuppressedPath();
      if (fs.existsSync(p)) {
        const list = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item?.email) this.suppressedEmails.set(item.email.toLowerCase(), item);
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  private saveSuppressedToDisk(): void {
    try {
      const p = this.getSuppressedPath();
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, JSON.stringify(Array.from(this.suppressedEmails.values()), null, 2), 'utf-8');
    } catch {
      // Non-fatal
    }
  }

  public markEmailBounced(email: string, reason: string): void {
    const clean = this.sanitizeEmail(email);
    if (!clean) return;
    const entry = {
      email: clean,
      reason: reason || 'Bounced / Address not found',
      suppressedAt: new Date().toISOString(),
    };
    this.suppressedEmails.set(clean, entry);
    this.emailCache.delete(clean);
    this.saveSuppressedToDisk();
    this.logger.warn(`Permanently suppressed bounced email: ${clean} (${entry.reason})`);
  }

  public isSuppressed(email: string): boolean {
    const clean = this.sanitizeEmail(email);
    return this.suppressedEmails.has(clean);
  }

  public sanitizeEmail(raw: string): string {
    return (raw || '')
      .replace(/^mailto:/i, '')
      .replace(/[<>"'()\[\]\s]/g, '')
      .replace(/[.,;:!?]+$/g, '')
      .trim()
      .toLowerCase();
  }

  private async probePort25(): Promise<boolean> {
    if (this.port25Open !== null) return this.port25Open;
    this.port25Open = await new Promise<boolean>((resolve) => {
      const socket = net.connect({ host: 'gmail-smtp-in.l.google.com', port: 25, timeout: 2500 });
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
      socket.once('timeout', () => {
        socket.destroy();
        resolve(false);
      });
    });
    this.logger.log(`[EmailVerifier] Outbound Port 25 probe: ${this.port25Open ? 'OPEN (Live SMTP active)' : 'BLOCKED (Using DNS MX + Cache mode)'}`);
    return this.port25Open;
  }

  private detectMxProvider(mxHost: string): string {
    const h = mxHost.toLowerCase();
    if (h.includes('google') || h.includes('aspmx.l.google')) return 'Google Workspace';
    if (h.includes('outlook') || h.includes('protection.outlook')) return 'Microsoft 365';
    if (h.includes('zoho')) return 'Zoho';
    if (h.includes('pphosted') || h.includes('proofpoint')) return 'Proofpoint';
    if (h.includes('mimecast')) return 'Mimecast';
    if (h.includes('yahoodns')) return 'Yahoo';
    if (h.includes('protonmail')) return 'Proton';
    return 'Custom';
  }

  private async checkDomainDns(domain: string): Promise<DomainCacheEntry> {
    const cached = this.domainCache.get(domain);
    if (cached && Date.now() - cached.cachedAt < this.DOMAIN_CACHE_TTL_MS) {
      return cached;
    }

    try {
      const mx = await Promise.race([
        dns.resolveMx(domain),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('DNS timeout')), 3500)),
      ]);
      const validMx = mx
        .filter((r) => r.exchange && r.exchange !== '.' && r.exchange.trim().length > 0)
        .sort((a, b) => a.priority - b.priority);

      if (validMx.length > 0) {
        const entry: DomainCacheEntry = {
          domain,
          hasMx: true,
          mxRecords: validMx.map((r) => r.exchange),
          mxProvider: this.detectMxProvider(validMx[0].exchange),
          isCatchAll: false,
          cachedAt: Date.now(),
        };
        this.domainCache.set(domain, entry);
        return entry;
      }
    } catch {
      // Fallback to A record check
    }

    try {
      const aRecords = await Promise.race([
        dns.resolve4(domain),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('DNS timeout')), 2500)),
      ]);
      if (aRecords && aRecords.length > 0) {
        const entry: DomainCacheEntry = {
          domain,
          hasMx: false,
          mxRecords: [],
          mxProvider: 'A-Record Fallback (No MX)',
          isCatchAll: false,
          cachedAt: Date.now(),
        };
        this.domainCache.set(domain, entry);
        return entry;
      }
    } catch {
      // No DNS records
    }

    const deadEntry: DomainCacheEntry = {
      domain,
      hasMx: false,
      mxRecords: [],
      mxProvider: 'None',
      isCatchAll: false,
      cachedAt: Date.now(),
    };
    this.domainCache.set(domain, deadEntry);
    return deadEntry;
  }

  private async smtpRcptProbe(mxHost: string, targetEmail: string): Promise<'OK' | 'REJECT' | 'AMBIGUOUS'> {
    return new Promise((resolve) => {
      const socket = net.connect({ host: mxHost, port: 25, timeout: 4000 });
      let step = 0;
      let buffer = '';

      const finish = (res: 'OK' | 'REJECT' | 'AMBIGUOUS') => {
        try {
          socket.write('QUIT\r\n');
          socket.destroy();
        } catch {
          // ignore
        }
        resolve(res);
      };

      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        if (!buffer.endsWith('\n')) return;
        const lines = buffer.trim().split('\n');
        const lastLine = lines[lines.length - 1] || '';
        const code = parseInt(lastLine.slice(0, 3), 10);
        buffer = '';

        if (step === 0 && code === 220) {
          step = 1;
          socket.write('EHLO ezapply.work\r\n');
        } else if (step === 1 && code >= 200 && code < 300) {
          step = 2;
          socket.write('MAIL FROM:<verify@ezapply.work>\r\n');
        } else if (step === 2 && code >= 200 && code < 300) {
          step = 3;
          socket.write(`RCPT TO:<${targetEmail}>\r\n`);
        } else if (step === 3) {
          if (code === 250 || code === 251) finish('OK');
          else if (code >= 550 && code < 560) finish('REJECT');
          else finish('AMBIGUOUS');
        } else if (code >= 400) {
          finish('AMBIGUOUS');
        }
      });

      socket.on('error', () => finish('AMBIGUOUS'));
      socket.on('timeout', () => finish('AMBIGUOUS'));
    });
  }

  public async verifyEmail(rawEmail: string): Promise<EmailVerificationResult> {
    const email = this.sanitizeEmail(rawEmail);
    const nowIso = new Date().toISOString();

    // 1. Suppression check
    if (this.suppressedEmails.has(email)) {
      return {
        email,
        verificationStatus: 'SUPPRESSED',
        confidenceScore: 0,
        isCatchAll: false,
        isHiringRole: false,
        mxProvider: 'None',
        verificationMethod: 'cache',
        verificationReason: 'Permanently blacklisted from previous bounce report.',
        verifiedAt: nowIso,
      };
    }

    // 2. Email cache check (30 days)
    const cachedEmail = this.emailCache.get(email);
    if (cachedEmail && Date.now() - new Date(cachedEmail.verifiedAt).getTime() < this.EMAIL_CACHE_TTL_MS) {
      return cachedEmail;
    }

    // 3. Layer 1: Syntax & Typo Shield
    if (!email || !STRICT_EMAIL_REGEX.test(email)) {
      return {
        email,
        verificationStatus: 'INVALID_SYNTAX',
        confidenceScore: 0,
        isCatchAll: false,
        isHiringRole: false,
        mxProvider: 'None',
        verificationMethod: 'syntax',
        verificationReason: 'Invalid RFC 5322 email syntax.',
        verifiedAt: nowIso,
      };
    }

    const [localPart, rawDomain] = email.split('@');
    const asciiDomain = domainToASCII(rawDomain) || rawDomain;

    if (DOMAIN_TYPOS[asciiDomain]) {
      return {
        email,
        verificationStatus: 'INVALID_TYPO',
        confidenceScore: 10,
        isCatchAll: false,
        isHiringRole: false,
        mxProvider: 'None',
        verificationMethod: 'syntax',
        verificationReason: `Common domain typo detected (${asciiDomain}).`,
        suggestedCorrection: `${localPart}@${DOMAIN_TYPOS[asciiDomain]}`,
        verifiedAt: nowIso,
      };
    }

    // 4. Layer 2: Disposable & Role Filtering
    if (DISPOSABLE_DOMAINS.has(asciiDomain)) {
      return {
        email,
        verificationStatus: 'DISPOSABLE',
        confidenceScore: 0,
        isCatchAll: false,
        isHiringRole: false,
        mxProvider: 'None',
        verificationMethod: 'syntax',
        verificationReason: 'Disposable / temporary email domain blocked.',
        verifiedAt: nowIso,
      };
    }

    if (BLOCKED_ROLE_LOCALS.has(localPart)) {
      return {
        email,
        verificationStatus: 'BLOCKED_ROLE',
        confidenceScore: 5,
        isCatchAll: false,
        isHiringRole: false,
        mxProvider: 'None',
        verificationMethod: 'syntax',
        verificationReason: 'Dead-end system/no-reply address blocked.',
        verifiedAt: nowIso,
      };
    }

    const isHiringRole = HIRING_ROLE_REGEX.test(localPart);

    // 5. Layer 3: Async DNS MX Check
    const dnsInfo = await this.checkDomainDns(asciiDomain);
    if (!dnsInfo.hasMx && dnsInfo.mxRecords.length === 0) {
      const invalidDomain: EmailVerificationResult = {
        email,
        verificationStatus: 'INVALID_DOMAIN',
        confidenceScore: 10,
        isCatchAll: false,
        isHiringRole,
        mxProvider: dnsInfo.mxProvider,
        verificationMethod: 'dns',
        verificationReason: 'Domain has no valid MX mail exchange servers.',
        verifiedAt: nowIso,
      };
      this.emailCache.set(email, invalidDomain);
      return invalidDomain;
    }

    // 6. Layer 4: Live SMTP Handshake + Catch-All Test (when Port 25 is reachable)
    const p25 = await this.probePort25();
    if (p25 && dnsInfo.mxRecords.length > 0) {
      const mxHost = dnsInfo.mxRecords[0];
      const probeTarget = await this.smtpRcptProbe(mxHost, email);
      if (probeTarget === 'REJECT') {
        const badBox: EmailVerificationResult = {
          email,
          verificationStatus: 'INVALID_MAILBOX',
          confidenceScore: 0,
          isCatchAll: false,
          isHiringRole,
          mxProvider: dnsInfo.mxProvider,
          verificationMethod: 'smtp',
          verificationReason: 'MX server rejected mailbox (550 User Unknown).',
          verifiedAt: nowIso,
        };
        this.emailCache.set(email, badBox);
        return badBox;
      }

      if (probeTarget === 'OK') {
        const fakeProbe = await this.smtpRcptProbe(mxHost, `verify_nonexistent_${randomUUID().slice(0, 8)}@${asciiDomain}`);
        if (fakeProbe === 'OK') {
          const catchAllRes: EmailVerificationResult = {
            email,
            verificationStatus: 'RISKY_CATCH_ALL',
            confidenceScore: 65,
            isCatchAll: true,
            isHiringRole,
            mxProvider: dnsInfo.mxProvider,
            verificationMethod: 'smtp',
            verificationReason: 'Domain accepts all addresses (catch-all).',
            verifiedAt: nowIso,
          };
          this.emailCache.set(email, catchAllRes);
          return catchAllRes;
        }

        const verifiedRes: EmailVerificationResult = {
          email,
          verificationStatus: 'SAFE_TO_SEND',
          confidenceScore: 98,
          isCatchAll: false,
          isHiringRole,
          mxProvider: dnsInfo.mxProvider,
          verificationMethod: 'smtp',
          verificationReason: 'Live SMTP RCPT TO verified and not catch-all.',
          verifiedAt: nowIso,
        };
        this.emailCache.set(email, verifiedRes);
        return verifiedRes;
      }
    }

    // Port 25 blocked or ambiguous MX: DNS MX verified
    const dnsVerified: EmailVerificationResult = {
      email,
      verificationStatus: 'SAFE_TO_SEND',
      confidenceScore: isHiringRole ? 92 : 90,
      isCatchAll: false,
      isHiringRole,
      mxProvider: dnsInfo.mxProvider,
      verificationMethod: 'dns',
      verificationReason: `Valid MX (${dnsInfo.mxProvider}) verified; syntax and domain clean.`,
      verifiedAt: nowIso,
    };
    this.emailCache.set(email, dnsVerified);
    return dnsVerified;
  }
}

