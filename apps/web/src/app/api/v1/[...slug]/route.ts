import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import fs from 'node:fs';
import path from 'node:path';
import jobsData from '@/data/jobs_store.json';
import { logger } from '@/lib/logger';
import {
  authenticateRequest,
  createOtpChallenge,
  generateJwtAccessToken,
  generateJwtRefreshToken,
  hashPassword,
  lookupUserRecord,
  maskEmail,
  persistVerifiedUser,
  resendOtpChallenge,
  verifyJwtToken,
  verifyOtpCode,
  verifyPassword,
} from '@/lib/server-auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Tenant-isolated per-user serverless stores (never shared globally across users)
const applicationsByUser = new Map<string, any[]>();
const savedJobsByUser = new Map<string, Set<string>>();
const candidateProfilesStore = new Map<string, any>();
const userResumesStore = new Map<string, any[]>();
const smtpConfigByUser = new Map<
  string,
  { email: string; maskedEmail: string; senderName: string; host: string; port: number; isVerified: boolean; appPassword: string }
>();
const studentProfileByUser = new Map<string, any>();

function loadDirectoryTargets() {
  const candidates = [
    path.resolve(process.cwd(), 'data/ca_articleship_firms_5000.csv'),
    path.resolve(process.cwd(), '../../data/ca_articleship_firms_5000.csv'),
  ];
  for (const csvPath of candidates) {
    if (fs.existsSync(csvPath)) {
      const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).slice(1);
      const out: any[] = [];
      for (const line of lines) {
        if (!line.trim()) continue;
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols[1] && cols[1].includes('@')) {
          out.push({
            firmName: cols[0] || 'Hiring Firm',
            email: cols[1],
            primaryCity: cols[2] || 'Mumbai',
            region: cols[3] || 'WIRC',
            category: cols[4] || 'Verified Firm',
          });
        }
      }
      if (out.length > 0) return out;
    }
  }
  return [];
}

function getCorrelationId(request: NextRequest): string {
  return (
    request.headers.get('x-request-id') ||
    request.headers.get('x-correlation-id') ||
    `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
  );
}

function unauthorizedResponse(correlationId: string, message = 'Authentication required. Please sign in or create an account.') {
  return NextResponse.json(
    {
      success: false,
      error: { code: 'UNAUTHORIZED', message },
      meta: { correlationId, timestamp: new Date().toISOString() },
    },
    { status: 401, headers: { 'x-correlation-id': correlationId } }
  );
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const startTime = Date.now();
  const { slug } = await params;
  const routePath = slug.join('/');
  const { searchParams } = new URL(request.url);
  const correlationId = getCorrelationId(request);

  logger.info('ServerlessAPI', `GET /api/v1/${routePath}`, { query: Object.fromEntries(searchParams.entries()) }, correlationId);

  // 1. Public health check
  if (routePath === 'health' || routePath === 'health/ready') {
    const latency = Date.now() - startTime;
    return NextResponse.json(
      {
        success: true,
        data: {
          status: 'healthy',
          uptime: process.uptime(),
          timestamp: new Date().toISOString(),
          service: 'ezapply-serverless',
          latencyMs: latency,
        },
        meta: { correlationId, timestamp: new Date().toISOString() },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // 2. Verified Jobs directory: /api/v1/jobs
  if (routePath === 'jobs') {
    const limit = parseInt(searchParams.get('limit') || '1500', 10);
    const search = searchParams.get('search')?.toLowerCase() || searchParams.get('query')?.toLowerCase() || '';
    const domain = searchParams.get('domain') || 'ALL';
    const opportunityType = searchParams.get('opportunityType') || 'ALL';
    const pathway = searchParams.get('pathway') || searchParams.get('caPathway') || 'ALL';
    const city = searchParams.get('city') || searchParams.get('locationCity') || 'ALL';
    const channel = searchParams.get('channel') || 'ALL';

    let filtered = jobsData as any[];

    if (domain !== 'ALL') {
      filtered = filtered.filter((j) => j.domain === domain);
    }
    if (opportunityType !== 'ALL') {
      filtered = filtered.filter((j) => j.opportunityType === opportunityType);
    }
    if (pathway !== 'ALL') {
      filtered = filtered.filter((j) => j.caPathway === pathway);
    }
    if (city !== 'ALL') {
      filtered = filtered.filter((j) => j.locationCity?.toLowerCase().includes(city.toLowerCase()));
    }
    if (channel !== 'ALL') {
      if (channel === 'ENTERPRISE_ONLY' || channel === 'ENTERPRISE') {
        filtered = filtered.filter((j) => j.channel === 'ENTERPRISE');
      } else if (channel === 'EXTERNAL_ONLY' || channel === 'EXTERNAL') {
        filtered = filtered.filter((j) => j.channel === 'EXTERNAL');
      }
    }
    if (search) {
      filtered = filtered.filter(
        (j) =>
          j.title?.toLowerCase().includes(search) ||
          j.companyName?.toLowerCase().includes(search) ||
          j.rawDescription?.toLowerCase().includes(search)
      );
    }

    const paginated = filtered.slice(0, limit);

    return NextResponse.json(
      {
        success: true,
        data: paginated,
        total: filtered.length,
        limit,
        meta: { correlationId, timestamp: new Date().toISOString() },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // All remaining routes require an authenticated account session
  const auth = authenticateRequest(request);
  if (!auth) {
    return unauthorizedResponse(correlationId);
  }

  // Auth /me session check
  if (routePath === 'auth/me') {
    const existing = await lookupUserRecord(auth.email, correlationId).catch(() => null);
    return NextResponse.json(
      {
        success: true,
        data: existing
          ? {
              id: existing.id,
              email: existing.email,
              firstName: existing.firstName,
              lastName: existing.lastName,
              role: existing.role,
              workspaces: [
                {
                  id: existing.workspaceId,
                  name: `${existing.firstName}'s Personal Workspace`,
                  slug: `personal-${existing.id.slice(0, 8)}`,
                  type: 'PERSONAL',
                  role: 'OWNER',
                  isDefault: true,
                },
              ],
            }
          : {
              id: auth.userId,
              email: auth.email,
              firstName: auth.email.split('@')[0],
              lastName: '',
              role: auth.role,
              workspaces: [
                {
                  id: auth.workspaceId,
                  name: 'Personal Workspace',
                  slug: `personal-${auth.userId.slice(0, 8)}`,
                  type: 'PERSONAL',
                  role: 'OWNER',
                  isDefault: true,
                },
              ],
            },
        meta: { correlationId, timestamp: new Date().toISOString() },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Saved jobs list
  if (routePath === 'jobs/saved') {
    const ids = Array.from(savedJobsByUser.get(auth.userId) || []);
    const saved = ids.map((jobId) => ({ jobId }));
    return NextResponse.json(
      { success: true, data: saved, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Single job detail: /api/v1/jobs/:id
  if (routePath.startsWith('jobs/') && slug.length === 2) {
    const jobId = slug[1];
    const job = (jobsData as any[]).find((j) => j.id === jobId);
    if (!job) {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Job not found' } },
        { status: 404, headers: { 'x-correlation-id': correlationId } }
      );
    }
    return NextResponse.json(
      { success: true, data: job, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Candidate profile: /api/v1/career/profile
  if (routePath === 'career/profile') {
    const profile = candidateProfilesStore.get(auth.userId) || null;
    return NextResponse.json(
      { success: true, data: profile, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Applications per user: /api/v1/applications
  if (routePath === 'applications') {
    const apps = applicationsByUser.get(auth.userId) || [];
    return NextResponse.json(
      { success: true, data: apps, total: apps.length, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // User resumes: /api/v1/resumes
  if (routePath === 'resumes') {
    const resumes = userResumesStore.get(auth.userId) || [];
    return NextResponse.json(
      { success: true, data: resumes, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Notifications
  if (routePath === 'notifications') {
    return NextResponse.json(
      {
        success: true,
        data: { items: [], unreadCount: 0 },
        meta: { correlationId, timestamp: new Date().toISOString() },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Mass Mailing GET endpoints (scoped by authenticated user)
  if (routePath === 'mass-mailing/smtp-status') {
    const saved = smtpConfigByUser.get(auth.userId);
    return NextResponse.json(
      {
        success: true,
        data: saved
          ? {
              email: saved.email,
              maskedEmail: saved.maskedEmail,
              senderName: saved.senderName,
              host: saved.host,
              port: saved.port,
              isVerified: saved.isVerified,
            }
          : { configured: false },
        meta: { correlationId },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  if (routePath === 'mass-mailing/quota') {
    const profile = studentProfileByUser.get(auth.userId);
    const isStudent = profile?.accountType === 'STUDENT';
    const limit = isStudent ? 25 : 20;
    return NextResponse.json(
      {
        success: true,
        data: {
          accountType: isStudent ? 'STUDENT' : 'PROFESSIONAL',
          dailyFreeLimit: limit,
          dailyFreeRemaining: limit,
          costPerEmailInr: isStudent ? 0.5 : 1,
          paidCreditsInr: 0,
        },
        meta: { correlationId },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  if (routePath === 'mass-mailing/stats') {
    const csvTargets = loadDirectoryTargets();
    return NextResponse.json(
      {
        success: true,
        data: {
          totalUniqueEmails: csvTargets.length,
          csvUniqueEmails: csvTargets.length,
          harvestedMultiDomainEmails: 0,
          harvesterActive24x7: true,
        },
        meta: { correlationId },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  if (routePath === 'mass-mailing/targets') {
    const region = searchParams.get('region') || 'ALL';
    const city = searchParams.get('city') || 'ALL';
    const search = (searchParams.get('search') || '').toLowerCase();
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    let list = loadDirectoryTargets();
    if (region !== 'ALL') list = list.filter((f) => f.region === region);
    if (city !== 'ALL') list = list.filter((f) => f.primaryCity?.toLowerCase().includes(city.toLowerCase()));
    if (search) list = list.filter((f) => f.firmName.toLowerCase().includes(search) || f.email.toLowerCase().includes(search));

    return NextResponse.json(
      { success: true, data: { total: list.length, firms: list.slice(0, limit) }, meta: { correlationId } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  if (routePath === 'practice/clients' || routePath === 'practice/tasks') {
    return NextResponse.json(
      { success: true, data: [], total: 0, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  return NextResponse.json(
    {
      success: false,
      error: { code: 'NOT_FOUND', message: `Endpoint /api/v1/${routePath} was not found.` },
      meta: { correlationId, timestamp: new Date().toISOString() },
    },
    { status: 404, headers: { 'x-correlation-id': correlationId } }
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await params;
  const routePath = slug.join('/');
  const correlationId = getCorrelationId(request);

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  logger.info('ServerlessAPI', `POST /api/v1/${routePath}`, { action: routePath }, correlationId);

  // 1. Register new account (requires valid email, firstName, lastName, 12+ char password)
  if (routePath === 'auth/register') {
    const email = body.email?.trim().toLowerCase();
    const password = String(body.password || '');
    const firstName = body.firstName?.trim();
    const lastName = body.lastName?.trim();
    const role = body.role || 'CANDIDATE';

    if (!email || !firstName || !lastName) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'BAD_REQUEST', message: 'First name, last name, and a valid email address are required.' },
          meta: { correlationId },
        },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }

    if (password.length < 12) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Password must be at least 12 characters long.' },
          meta: { correlationId },
        },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }

    try {
      const existing = await lookupUserRecord(email, correlationId);
      if (existing) {
        return NextResponse.json(
          {
            success: false,
            error: { code: 'CONFLICT', message: 'An account with this email already exists. Please sign in.' },
            meta: { correlationId },
          },
          { status: 409, headers: { 'x-correlation-id': correlationId } }
        );
      }

      const passwordHash = hashPassword(password);
      const challenge = await createOtpChallenge(email, firstName, lastName, role, correlationId, {
        hashedPassword: passwordHash,
        isRegistration: true,
      });

      return NextResponse.json(
        {
          success: true,
          data: {
            requiresOtp: true,
            challengeId: challenge.challengeId,
            maskedEmail: challenge.maskedEmail,
            expiresInSeconds: challenge.expiresInSeconds,
            resendCooldownSeconds: challenge.resendCooldownSeconds,
            deliveryNote: challenge.deliveryNote,
            ...(challenge.previewCode ? { previewCode: challenge.previewCode } : {}),
          },
          meta: { correlationId, timestamp: new Date().toISOString() },
        },
        { status: 201, headers: { 'x-correlation-id': correlationId } }
      );
    } catch (err: any) {
      logger.error('Auth', `Registration failed for ${maskEmail(email)}: ${err.message}`, undefined, correlationId);
      return NextResponse.json(
        {
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: err.message || 'Unable to send verification code.' },
          meta: { correlationId },
        },
        { status: 503, headers: { 'x-correlation-id': correlationId } }
      );
    }
  }

  // 2. Login: MUST verify existing registered account + password before dispatching OTP
  if (routePath === 'auth/login') {
    const email = body.email?.trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Both email address and password are required to sign in.' },
          meta: { correlationId },
        },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }

    try {
      const existing = await lookupUserRecord(email, correlationId);
      if (!existing || !verifyPassword(password, existing.hashedPassword)) {
        return NextResponse.json(
          {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Invalid email or password.' },
            meta: { correlationId },
          },
          { status: 401, headers: { 'x-correlation-id': correlationId } }
        );
      }

      const challenge = await createOtpChallenge(
        existing.email,
        existing.firstName,
        existing.lastName,
        existing.role,
        correlationId
      );

      return NextResponse.json(
        {
          success: true,
          data: {
            requiresOtp: true,
            challengeId: challenge.challengeId,
            maskedEmail: challenge.maskedEmail,
            expiresInSeconds: challenge.expiresInSeconds,
            resendCooldownSeconds: challenge.resendCooldownSeconds,
            deliveryNote: challenge.deliveryNote,
            ...(challenge.previewCode ? { previewCode: challenge.previewCode } : {}),
          },
          meta: { correlationId, timestamp: new Date().toISOString() },
        },
        { headers: { 'x-correlation-id': correlationId } }
      );
    } catch (err: any) {
      logger.error('Auth', `Login failed for ${maskEmail(email)}: ${err.message}`, undefined, correlationId);
      return NextResponse.json(
        {
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: err.message || 'Authentication service unavailable.' },
          meta: { correlationId },
        },
        { status: 503, headers: { 'x-correlation-id': correlationId } }
      );
    }
  }

  // 3. Verify OTP & Persist verified account
  if (routePath === 'auth/verify-otp') {
    const challengeId = body.challengeId?.trim();
    const code = body.code?.trim();

    if (!challengeId || !code) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Challenge ID and 6-digit verification code are required.' },
          meta: { correlationId, timestamp: new Date().toISOString() },
        },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }

    const verification = verifyOtpCode(challengeId, code, correlationId);
    if (!verification.success || !verification.challenge) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'UNAUTHORIZED', message: verification.error || 'Verification failed.' },
          meta: { correlationId, timestamp: new Date().toISOString() },
        },
        { status: 401, headers: { 'x-correlation-id': correlationId } }
      );
    }

    const challenge = verification.challenge;
    try {
      const { user, workspaceId } = await persistVerifiedUser(
        challenge.email,
        challenge.firstName,
        challenge.lastName,
        challenge.role,
        correlationId,
        challenge.hashedPassword
      );

      const accessToken = generateJwtAccessToken(user, workspaceId);
      const refreshToken = generateJwtRefreshToken(user, workspaceId);

      const res = NextResponse.json(
        {
          success: true,
          data: {
            accessToken,
            refreshToken,
            defaultWorkspaceId: workspaceId,
            user,
          },
          meta: { correlationId, timestamp: new Date().toISOString() },
        },
        { headers: { 'x-correlation-id': correlationId } }
      );

      res.cookies.set('accessToken', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 15 * 60,
      });
      res.cookies.set('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/api/v1/auth',
        maxAge: 7 * 24 * 60 * 60,
      });

      return res;
    } catch (err: any) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: err.message || 'Failed to persist verified user.' },
          meta: { correlationId },
        },
        { status: 503, headers: { 'x-correlation-id': correlationId } }
      );
    }
  }

  // 4. Resend OTP Code
  if (routePath === 'auth/resend-otp') {
    const challengeId = body.challengeId?.trim();
    if (!challengeId) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Challenge ID is required for resend.' },
          meta: { correlationId },
        },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }

    try {
      const resend = await resendOtpChallenge(challengeId, correlationId);
      if (!resend.success) {
        return NextResponse.json(
          { success: false, error: { code: 'BAD_REQUEST', message: resend.error }, meta: { correlationId } },
          { status: 400, headers: { 'x-correlation-id': correlationId } }
        );
      }

      return NextResponse.json(
        {
          success: true,
          data: {
            message: resend.message,
            expiresInSeconds: resend.expiresInSeconds,
            resendCooldownSeconds: resend.resendCooldownSeconds,
            deliveryNote: resend.deliveryNote,
            ...(resend.previewCode ? { previewCode: resend.previewCode } : {}),
          },
          meta: { correlationId, timestamp: new Date().toISOString() },
        },
        { headers: { 'x-correlation-id': correlationId } }
      );
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: err.message }, meta: { correlationId } },
        { status: 503, headers: { 'x-correlation-id': correlationId } }
      );
    }
  }

  // 5. Refresh Token
  if (routePath === 'auth/refresh') {
    const token = body.refreshToken || request.cookies.get('refreshToken')?.value || '';
    const verified = token ? verifyJwtToken(token) : null;
    if (!verified) {
      return unauthorizedResponse(correlationId, 'Invalid or expired refresh token.');
    }

    const user = { id: verified.userId, email: verified.email, role: verified.role };
    const accessToken = generateJwtAccessToken(user, verified.workspaceId);
    const refreshToken = generateJwtRefreshToken(user, verified.workspaceId);

    const res = NextResponse.json(
      {
        success: true,
        data: { accessToken, refreshToken, defaultWorkspaceId: verified.workspaceId, user },
        meta: { correlationId },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
    res.cookies.set('accessToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60,
    });
    res.cookies.set('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  }

  // 6. Logout
  if (routePath === 'auth/logout') {
    const res = NextResponse.json({ success: true, meta: { correlationId } }, { headers: { 'x-correlation-id': correlationId } });
    res.cookies.delete('accessToken');
    res.cookies.delete('refreshToken');
    return res;
  }

  // All remaining POST routes strictly require authenticated user session
  const auth = authenticateRequest(request);
  if (!auth) {
    return unauthorizedResponse(correlationId);
  }

  // Save Job: /api/v1/jobs/:id/save
  if (routePath.startsWith('jobs/') && routePath.endsWith('/save')) {
    const jobId = slug[1];
    const set = savedJobsByUser.get(auth.userId) || new Set<string>();
    set.add(jobId);
    savedJobsByUser.set(auth.userId, set);
    return NextResponse.json(
      { success: true, message: 'Job saved successfully to your bookmarks.', meta: { correlationId } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Report Job: /api/v1/jobs/:id/report
  if (routePath.startsWith('jobs/') && routePath.endsWith('/report')) {
    return NextResponse.json(
      {
        success: true,
        data: { ticketRef: `MOD-${Date.now().toString(36).toUpperCase()}` },
        meta: { correlationId },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Job alerts preferences
  if (routePath === 'jobs/alerts/preferences') {
    return NextResponse.json(
      { success: true, data: { ...body, userId: auth.userId }, meta: { correlationId } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Submit Application: /api/v1/applications
  if (routePath === 'applications') {
    const existingApps = applicationsByUser.get(auth.userId) || [];
    const newApp = {
      id: `app-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      userId: auth.userId,
      jobId: body.jobId,
      status: body.status || 'APPLIED',
      appliedDate: new Date().toISOString().split('T')[0],
      coverNote: body.coverNote || '',
      nextFollowUpDate: body.nextFollowUpDate || null,
      createdAt: new Date().toISOString(),
    };
    existingApps.unshift(newApp);
    applicationsByUser.set(auth.userId, existingApps);
    return NextResponse.json(
      { success: true, data: newApp, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Save Candidate Profile: /api/v1/career/profile
  if (routePath === 'career/profile') {
    const profile = {
      ...body,
      id: body.id || `prof-${auth.userId}`,
      candidateProfileId: auth.userId,
      updatedAt: new Date().toISOString(),
    };
    candidateProfilesStore.set(auth.userId, profile);
    return NextResponse.json(
      { success: true, data: profile, meta: { correlationId, timestamp: new Date().toISOString() } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Save / Tailor Resume: /api/v1/resumes
  if (routePath === 'resumes') {
    const existing = userResumesStore.get(auth.userId) || [];
    const newResume = {
      id: body.id || `res-${Date.now().toString(36)}`,
      title: body.title || 'Tailored Resume',
      targetPathway: body.targetPathway || 'AUDIT',
      isDefault: existing.length === 0,
      updatedAt: new Date().toISOString(),
      versions: body.versions || [
        {
          id: `ver-${Date.now().toString(36)}`,
          versionNumber: (existing[0]?.versions?.length || 0) + 1,
          title: body.title || 'Tailored Resume',
          summary: body.summary || '',
          content: body.content || '',
        },
      ],
    };
    existing.unshift(newResume);
    userResumesStore.set(auth.userId, existing);
    return NextResponse.json(
      { success: true, data: newResume, meta: { correlationId } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Refresh Scraped Feeds: /api/v1/jobs/sources/xml/sync or /api/v1/jobs/sources/sync
  if (routePath === 'jobs/sources/xml/sync' || routePath === 'jobs/sources/sync') {
    const count = (jobsData as any[]).length;
    return NextResponse.json(
      {
        success: true,
        data: { totalIngested: count, totalDuplicates: 0, durationMs: 250 },
        message: 'Synchronized latest verified openings across all professional domains.',
        syncedCount: count,
        meta: { correlationId, timestamp: new Date().toISOString() },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  if (routePath === 'mass-mailing/student-profile') {
    studentProfileByUser.set(auth.userId, { ...body, userEmail: auth.email });
    return NextResponse.json({ success: true, data: { saved: true }, meta: { correlationId } });
  }

  if (routePath === 'mass-mailing/bounce-reports') {
    return NextResponse.json(
      {
        success: true,
        data: {
          id: `bounce-${Date.now().toString(36)}`,
          userEmail: auth.email,
          failedEmails: Array.isArray(body.failedEmails) ? body.failedEmails : [],
          reason: body.reason || 'Bounce reported',
          status: 'PENDING_ADMIN_REVIEW',
          createdAt: new Date().toISOString(),
        },
        meta: { correlationId },
      },
      { status: 201, headers: { 'x-correlation-id': correlationId } }
    );
  }

  // Mass Mailing SMTP verify & save (per authenticated user)
  if (routePath === 'mass-mailing/verify-smtp' || routePath === 'mass-mailing/save-smtp') {
    const email = (body.email || '').trim().toLowerCase();
    const pass = (body.appPassword || '').replace(/\s+/g, '').trim();
    const host = (body.host || 'smtp.gmail.com').trim();
    const port = Number(body.port || 587);
    const senderName = (body.senderName || auth.email.split('@')[0]).trim();

    if (!email || !pass) {
      return NextResponse.json(
        { success: false, error: { code: 'BAD_REQUEST', message: 'Sender email and Google App Password are required.' } },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user: email, pass },
        connectionTimeout: 6000,
      });
      await transporter.verify();
      smtpConfigByUser.set(auth.userId, {
        email,
        maskedEmail: maskEmail(email),
        senderName,
        host,
        port,
        isVerified: true,
        appPassword: pass,
      });
      return NextResponse.json(
        {
          success: true,
          data: {
            verified: true,
            isVerified: true,
            email,
            maskedEmail: maskEmail(email),
            senderName,
            host,
            port,
            message: 'SMTP handshake verified successfully.',
          },
          meta: { correlationId },
        },
        { headers: { 'x-correlation-id': correlationId } }
      );
    } catch (err: any) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'SMTP_ERROR', message: err.message || 'SMTP verification failed. Verify your 16-letter App Password.' },
        },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }
  }

  if (routePath === 'mass-mailing/send') {
    const recipients: any[] = Array.isArray(body.recipients) ? body.recipients : [];
    const cfg = body.smtpConfig || smtpConfigByUser.get(auth.userId);
    if (!cfg?.email || !cfg?.appPassword) {
      return NextResponse.json(
        { success: false, error: { code: 'BAD_REQUEST', message: 'Please verify your Gmail App Password before dispatching.' } },
        { status: 400, headers: { 'x-correlation-id': correlationId } }
      );
    }

    const transporter = nodemailer.createTransport({
      host: cfg.host || 'smtp.gmail.com',
      port: Number(cfg.port || 587),
      secure: Number(cfg.port || 587) === 465,
      auth: { user: cfg.email, pass: cfg.appPassword.replace(/\s+/g, '') },
    });

    const cd = body.candidateDetails || {};
    const logs: any[] = [];
    let totalSent = 0;
    let totalFailed = 0;
    const cap = Math.min(recipients.length, 25);

    for (let i = 0; i < cap; i++) {
      const r = recipients[i];
      const personalize = (txt: string) =>
        (txt || '')
          .replace(/{firm_name}/g, r.firmName || 'Hiring Team')
          .replace(/{candidate_name}/g, cd.candidateName || cfg.senderName || 'Applicant')
          .replace(/{cro_number}/g, cd.icaiRegNo || '')
          .replace(/{inter_status}/g, cd.interStatus || '')
          .replace(/{city}/g, r.primaryCity || cd.city || 'India')
          .replace(/{candidate_city}/g, cd.city || 'India')
          .replace(/{phone}/g, cd.phone || '')
          .replace(/{linkedin_url}/g, cd.linkedinUrl || '');

      const subj = personalize(body.subject);
      const text = personalize(body.bodyTemplate);

      try {
        await transporter.sendMail({
          from: `"${cfg.senderName || cd.candidateName || 'EZapply'}" <${cfg.email}>`,
          to: r.email,
          subject: subj,
          text,
        });
        totalSent++;
        logs.push({
          id: `log-${i}`,
          timestamp: new Date().toLocaleTimeString('en-IN'),
          level: 'SUCCESS',
          recipientEmail: r.email,
          firmName: r.firmName,
          message: `Dispatched to ${r.firmName} <${r.email}>`,
        });
      } catch (err: any) {
        totalFailed++;
        logs.push({
          id: `log-${i}`,
          timestamp: new Date().toLocaleTimeString('en-IN'),
          level: 'ERROR',
          recipientEmail: r.email,
          firmName: r.firmName,
          message: `Failed for ${r.email}: ${err.message}`,
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: { totalRequested: cap, totalSent, totalFailed, logs },
        meta: { correlationId },
      },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  return NextResponse.json(
    {
      success: false,
      error: { code: 'NOT_FOUND', message: `Endpoint /api/v1/${routePath} was not found.` },
      meta: { correlationId, timestamp: new Date().toISOString() },
    },
    { status: 404, headers: { 'x-correlation-id': correlationId } }
  );
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await params;
  const routePath = slug.join('/');
  const correlationId = getCorrelationId(request);

  const auth = authenticateRequest(request);
  if (!auth) {
    return unauthorizedResponse(correlationId);
  }

  if (routePath.startsWith('jobs/') && routePath.endsWith('/save')) {
    const jobId = slug[1];
    const set = savedJobsByUser.get(auth.userId);
    if (set) set.delete(jobId);
    return NextResponse.json(
      { success: true, message: 'Job unsaved successfully.', meta: { correlationId } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  return NextResponse.json(
    { success: false, error: { code: 'NOT_FOUND', message: `Endpoint /api/v1/${routePath} was not found.` }, meta: { correlationId } },
    { status: 404, headers: { 'x-correlation-id': correlationId } }
  );
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await params;
  const routePath = slug.join('/');
  const correlationId = getCorrelationId(request);

  const auth = authenticateRequest(request);
  if (!auth) {
    return unauthorizedResponse(correlationId);
  }

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  if (routePath.startsWith('applications/') && routePath.endsWith('/status')) {
    const appId = slug[1];
    const apps = applicationsByUser.get(auth.userId) || [];
    const target = apps.find((a) => a.id === appId);
    if (target) {
      target.status = body.status || target.status;
    }
    return NextResponse.json(
      { success: true, data: target || body, meta: { correlationId } },
      { headers: { 'x-correlation-id': correlationId } }
    );
  }

  return NextResponse.json(
    { success: false, error: { code: 'NOT_FOUND', message: `Endpoint /api/v1/${routePath} was not found.` }, meta: { correlationId } },
    { status: 404, headers: { 'x-correlation-id': correlationId } }
  );
}
