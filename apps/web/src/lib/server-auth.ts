import nodemailer from 'nodemailer';
import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

// High-performance Zero-PII structured logger for auth operations
const logStructured = (
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG',
  context: string,
  message: string,
  meta?: Record<string, any>,
  correlationId?: string
) => {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    context,
    message,
    ...(correlationId ? { correlationId } : {}),
    ...(meta ? { meta } : {}),
  };
  if (level === 'ERROR') {
    console.error(JSON.stringify(payload));
  } else if (level === 'WARN') {
    console.warn(JSON.stringify(payload));
  } else {
    console.log(JSON.stringify(payload));
  }
};

const logger = {
  info: (ctx: string, msg: string, meta?: any, corr?: string) => logStructured('INFO', ctx, msg, meta, corr),
  warn: (ctx: string, msg: string, meta?: any, corr?: string) => logStructured('WARN', ctx, msg, meta, corr),
  error: (ctx: string, msg: string, meta?: any, corr?: string) => logStructured('ERROR', ctx, msg, meta, corr),
  debug: (ctx: string, msg: string, meta?: any, corr?: string) => logStructured('DEBUG', ctx, msg, meta, corr),
};

export interface ChallengeRecord {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  hashedPassword?: string;
  isRegistration?: boolean;
  otpCode: string;
  codeHash: string;
  salt: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  resendAfter: Date;
  verifiedAt: Date | null;
  createdAt: Date;
}

export interface AuthenticatedSession {
  userId: string;
  email: string;
  role: string;
  workspaceId: string;
}

const challengesStore = new Map<string, ChallengeRecord>();
const memoryUsers = new Map<string, { user: any; workspaceId: string; hashedPassword: string }>();

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }
  return 'ezapply-local-dev-jwt-secret-key-9f8a32b14c7e60d9';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;
  if (storedHash.startsWith('scrypt$')) {
    const [, salt, hexDigest] = storedHash.split('$');
    if (!salt || !hexDigest) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexDigest, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }
  return false;
}

export function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return email;
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER?.replace(/^["']|["']$/g, '').trim() || '';
  const pass = process.env.SMTP_PASS?.replace(/^["']|["']$/g, '').trim() || '';
  const fromEmail = process.env.SMTP_FROM_EMAIL?.replace(/^["']|["']$/g, '').trim() || user;
  const fromName = process.env.SMTP_FROM_NAME?.replace(/^["']|["']$/g, '').trim() || 'EZapply';

  return { host, port, secure, user, pass, fromEmail, fromName };
}

export async function sendOtpViaSmtp(
  to: string,
  otpCode: string,
  firstName?: string,
  correlationId?: string
): Promise<{ success: boolean; messageId: string; simulated?: boolean; note?: string }> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtp = getSmtpConfig();
  const greeting = firstName ? `Hello ${firstName},` : 'Hello,';
  const fromAddress = `"${smtp.fromName}" <${smtp.fromEmail}>`;

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Sign-In Verification Code</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
        .card { max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
        .logo { font-size: 18px; font-weight: 700; color: #0284c7; margin-bottom: 24px; letter-spacing: -0.02em; }
        h1 { font-size: 20px; font-weight: 700; color: #0f172a; margin-top: 0; margin-bottom: 12px; }
        p { font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 16px; }
        .otp-container { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 20px; text-align: center; margin: 24px 0; }
        .otp-badge { font-size: 11px; text-transform: uppercase; font-weight: 600; letter-spacing: 0.05em; color: #0284c7; margin-bottom: 8px; }
        .otp-code { font-family: "SF Mono", Monaco, Consolas, monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #0369a1; padding: 4px 0; }
        .otp-expiry { font-size: 12px; color: #64748b; margin-top: 8px; }
        .footer { font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; line-height: 1.5; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="logo">EZapply &bull; Career Operating System</div>
        <h1>Your Security Verification Code</h1>
        <p>${greeting}</p>
        <p>A sign-in request was initiated for your EZapply account. Enter the 6-digit verification code below to verify your email address and access your workspace:</p>
        <div class="otp-container">
          <div class="otp-badge">Single-Use Verification Code</div>
          <div class="otp-code">${otpCode}</div>
          <div class="otp-expiry">Valid for <strong>5 minutes</strong> &bull; Do not disclose to anyone</div>
        </div>
        <p>If you did not request this verification code, please ignore this email or review your account security settings.</p>
        <div class="footer">
          EZapply &bull; Career Operating System for All Professionals<br>
          Automated system email &bull; Zero-PII protected &bull; Tenant-isolated
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `${greeting}\n\nYour EZapply sign-in verification code is: ${otpCode}\n\nThis code is valid for 5 minutes and expires automatically. Do not share this code with anyone.\n\nIf you did not request this code, you can safely disregard this message.`;

  if (process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `test-msg-${Date.now()}`,
      simulated: true,
    };
  }

  // 1. Direct HTTPS Resend API dispatch if RESEND_API_KEY is available
  if (resendApiKey) {
    try {
      logger.info('ResendAPI', `Dispatching OTP via Resend HTTPS API to ${maskEmail(to)}`, undefined, correlationId);
      const resendFrom = process.env.RESEND_FROM || 'EZapply <onboarding@resend.dev>';
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [to],
          subject: `[EZapply] ${otpCode} is your verification code`,
          html,
          text,
        }),
      });

      if (resendRes.ok) {
        const resendData = await resendRes.json();
        logger.info('ResendAPI', `OTP email dispatched successfully via Resend to ${maskEmail(to)}`, { id: resendData.id }, correlationId);
        return { success: true, messageId: resendData.id, simulated: false };
      } else {
        const errPayload = await resendRes.text();
        logger.warn('ResendAPI', `Resend API returned non-200: ${errPayload}`, undefined, correlationId);
      }
    } catch (resendErr: any) {
      logger.warn('ResendAPI', `Resend API error: ${resendErr.message}`, undefined, correlationId);
    }
  }

  if (!smtp.user || !smtp.pass) {
    throw new Error('Email delivery service is not configured. Configure RESEND_API_KEY or SMTP credentials.');
  }

  logger.info(
    'SMTP',
    `Attempting SMTP email dispatch to ${maskEmail(to)} via ${smtp.host}:${smtp.port}`,
    { host: smtp.host, port: smtp.port, from: fromAddress },
    correlationId
  );

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
    tls: {
      rejectUnauthorized: process.env.NODE_ENV === 'production',
    },
    connectionTimeout: 4000,
    greetingTimeout: 3000,
    socketTimeout: 5000,
  });

  const sendPromise = transporter.sendMail({
    from: fromAddress,
    to,
    subject: `[EZapply] ${otpCode} is your verification code`,
    html,
    text,
  });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('SMTP socket connection/dispatch timeout (exceeded 4.5s)')), 4500);
  });

  const info: any = await Promise.race([sendPromise, timeoutPromise]);

  logger.info(
    'SMTP',
    `OTP email dispatched successfully via SMTP to ${maskEmail(to)}`,
    { messageId: info.messageId },
    correlationId
  );

  return { success: true, messageId: info.messageId, simulated: false };
}

function getSupabaseRestConfig() {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const key = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || '';
  return { url, key, isConfigured: Boolean(url && key) };
}

export async function lookupUserRecord(rawEmail: string, correlationId?: string): Promise<{
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  hashedPassword: string;
  workspaceId: string;
} | null> {
  const email = rawEmail.trim().toLowerCase();
  const sb = getSupabaseRestConfig();

  if (sb.isConfigured) {
    const headers = {
      apikey: sb.key,
      Authorization: `Bearer ${sb.key}`,
      'Content-Type': 'application/json',
    };

    const lookupRes = await fetch(`${sb.url}/rest/v1/users?email=eq.${encodeURIComponent(email)}&select=*`, { headers });
    if (!lookupRes.ok) {
      throw new Error(`Database lookup failed (${lookupRes.status})`);
    }
    const rows = await lookupRes.json();
    if (Array.isArray(rows) && rows.length > 0) {
      const existing = rows[0];
      let wsId = `ws-${existing.id.slice(0, 8)}`;
      const wsRes = await fetch(
        `${sb.url}/rest/v1/workspace_memberships?userId=eq.${existing.id}&isDefault=eq.true&select=workspaceId`,
        { headers }
      );
      if (wsRes.ok) {
        const wsRows = await wsRes.json();
        if (Array.isArray(wsRows) && wsRows.length > 0 && wsRows[0].workspaceId) {
          wsId = wsRows[0].workspaceId;
        }
      }
      return {
        id: existing.id,
        email: existing.email,
        firstName: existing.firstName,
        lastName: existing.lastName,
        role: existing.role,
        hashedPassword: existing.hashedPassword,
        workspaceId: wsId,
      };
    }
    return null;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Database persistence is required in production (SUPABASE_URL and SUPABASE_SECRET_KEY missing).');
  }

  const mem = memoryUsers.get(email);
  if (!mem) return null;
  return {
    id: mem.user.id,
    email: mem.user.email,
    firstName: mem.user.firstName,
    lastName: mem.user.lastName,
    role: mem.user.role,
    hashedPassword: mem.hashedPassword,
    workspaceId: mem.workspaceId,
  };
}

export async function createOtpChallenge(
  rawEmail: string,
  firstName?: string,
  lastName?: string,
  role = 'CANDIDATE',
  correlationId?: string,
  options?: { hashedPassword?: string; isRegistration?: boolean }
): Promise<{
  challengeId: string;
  maskedEmail: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  deliveryNote?: string;
  previewCode?: string;
}> {
  const email = rawEmail.trim().toLowerCase();
  const challengeId = crypto.randomUUID();
  const otpCode = crypto.randomInt(100000, 1000000).toString();
  const salt = crypto.randomBytes(16).toString('hex');
  const jwtSecret = getJwtSecret();
  const codeHash = crypto.createHmac('sha256', jwtSecret + salt).update(otpCode).digest('hex');

  const now = new Date();
  const expiresInSeconds = 300;
  const resendCooldownSeconds = 60;
  const expiresAt = new Date(now.getTime() + expiresInSeconds * 1000);
  const resendAfter = new Date(now.getTime() + resendCooldownSeconds * 1000);

  for (const c of challengesStore.values()) {
    if (c.email === email && !c.verifiedAt) {
      c.expiresAt = now;
    }
  }

  const record: ChallengeRecord = {
    id: challengeId,
    email,
    firstName: firstName || email.split('@')[0],
    lastName: lastName || '',
    role,
    hashedPassword: options?.hashedPassword,
    isRegistration: options?.isRegistration,
    otpCode,
    codeHash,
    salt,
    attempts: 0,
    maxAttempts: 5,
    expiresAt,
    resendAfter,
    verifiedAt: null,
    createdAt: now,
  };

  challengesStore.set(challengeId, record);

  try {
    const dispatch = await sendOtpViaSmtp(email, otpCode, record.firstName, correlationId);
    return {
      challengeId,
      maskedEmail: maskEmail(email),
      expiresInSeconds,
      resendCooldownSeconds,
      deliveryNote: dispatch.note || undefined,
      previewCode: process.env.NODE_ENV === 'test' ? otpCode : undefined,
    };
  } catch (err) {
    challengesStore.delete(challengeId);
    throw err;
  }
}

export async function resendOtpChallenge(
  challengeId: string,
  correlationId?: string
): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  expiresInSeconds?: number;
  resendCooldownSeconds?: number;
  deliveryNote?: string;
  previewCode?: string;
}> {
  const challenge = challengesStore.get(challengeId);
  const now = new Date();

  if (!challenge) {
    return { success: false, error: 'Verification session expired. Please request a new code.' };
  }

  if (now < challenge.resendAfter) {
    const remaining = Math.ceil((challenge.resendAfter.getTime() - now.getTime()) / 1000);
    return { success: false, error: `Please wait ${remaining}s before requesting a new code.` };
  }

  const otpCode = crypto.randomInt(100000, 1000000).toString();
  const salt = crypto.randomBytes(16).toString('hex');
  const jwtSecret = getJwtSecret();
  const codeHash = crypto.createHmac('sha256', jwtSecret + salt).update(otpCode).digest('hex');

  challenge.otpCode = otpCode;
  challenge.codeHash = codeHash;
  challenge.salt = salt;
  challenge.attempts = 0;
  challenge.expiresAt = new Date(now.getTime() + 300 * 1000);
  challenge.resendAfter = new Date(now.getTime() + 60 * 1000);

  const dispatch = await sendOtpViaSmtp(challenge.email, otpCode, challenge.firstName, correlationId);

  return {
    success: true,
    message: 'A fresh verification code has been dispatched.',
    expiresInSeconds: 300,
    resendCooldownSeconds: 60,
    deliveryNote: dispatch.note || undefined,
    previewCode: process.env.NODE_ENV === 'test' ? otpCode : undefined,
  };
}

export function verifyOtpCode(
  challengeId: string,
  code: string,
  correlationId?: string
): { success: boolean; error?: string; challenge?: ChallengeRecord } {
  const challenge = challengesStore.get(challengeId);
  const now = new Date();

  if (!challenge) {
    logger.warn('Auth', `Verification attempt for invalid challenge: ${challengeId}`, undefined, correlationId);
    return { success: false, error: 'Invalid or expired verification session. Please request a new code.' };
  }

  if (challenge.verifiedAt !== null) {
    logger.warn('Auth', `Attempt to reuse verified challenge: ${challengeId}`, undefined, correlationId);
    return { success: false, error: 'This verification code has already been used.' };
  }

  if (now > challenge.expiresAt) {
    logger.warn('Auth', `Expired OTP submission for challenge: ${challengeId}`, undefined, correlationId);
    return { success: false, error: 'Verification code has expired. Please request a new code.' };
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    logger.warn('Auth', `Max verification attempts exceeded for challenge: ${challengeId}`, undefined, correlationId);
    return { success: false, error: 'Maximum attempts exceeded. Please request a new code.' };
  }

  const jwtSecret = getJwtSecret();
  const expectedHash = crypto.createHmac('sha256', jwtSecret + challenge.salt).update(code.trim()).digest('hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  const actualBuf = Buffer.from(challenge.codeHash, 'hex');
  const isMatch = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!isMatch) {
    challenge.attempts += 1;
    const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
    logger.warn('Auth', `Invalid OTP submitted for ${maskEmail(challenge.email)}. ${remaining} attempts left.`, undefined, correlationId);
    if (remaining === 0) {
      return { success: false, error: 'Maximum verification attempts exceeded. Please request a new code.' };
    }
    return { success: false, error: `Invalid verification code. ${remaining} attempt(s) remaining.` };
  }

  challenge.verifiedAt = now;
  logger.info('Auth', `OTP verified successfully for ${maskEmail(challenge.email)}`, undefined, correlationId);

  return { success: true, challenge };
}

/**
 * Persist verified user and default workspace directly to Supabase PostgreSQL database
 */
export async function persistVerifiedUser(
  email: string,
  firstName: string,
  lastName: string,
  role = 'CANDIDATE',
  correlationId?: string,
  hashedPassword?: string
): Promise<{ user: any; workspaceId: string }> {
  const sb = getSupabaseRestConfig();
  const normalizedEmail = email.toLowerCase().trim();

  if (sb.isConfigured) {
    const headers = {
      apikey: sb.key,
      Authorization: `Bearer ${sb.key}`,
      'Content-Type': 'application/json',
    };

    logger.info('Database', `Querying Supabase PostgreSQL for user: ${maskEmail(normalizedEmail)}`, undefined, correlationId);
    const lookupRes = await fetch(`${sb.url}/rest/v1/users?email=eq.${encodeURIComponent(normalizedEmail)}&select=*`, {
      headers,
    });

    if (lookupRes.ok) {
      const existingRows = await lookupRes.json();
      if (Array.isArray(existingRows) && existingRows.length > 0) {
        const existingUser = existingRows[0];
        await fetch(`${sb.url}/rest/v1/users?id=eq.${existingUser.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ emailVerified: true, updatedAt: new Date().toISOString() }),
        });

        const wsRes = await fetch(
          `${sb.url}/rest/v1/workspace_memberships?userId=eq.${existingUser.id}&isDefault=eq.true&select=workspaceId`,
          { headers }
        );
        let wsId = `ws-${existingUser.id.slice(0, 8)}`;
        if (wsRes.ok) {
          const wsRows = await wsRes.json();
          if (Array.isArray(wsRows) && wsRows.length > 0 && wsRows[0].workspaceId) {
            wsId = wsRows[0].workspaceId;
          }
        }

        return {
          user: {
            id: existingUser.id,
            email: existingUser.email,
            firstName: existingUser.firstName,
            lastName: existingUser.lastName,
            role: existingUser.role,
          },
          workspaceId: wsId,
        };
      }
    }

    const newUserId = crypto.randomUUID();
    const newWsId = crypto.randomUUID();
    const newMemId = crypto.randomUUID();
    const userFirstName = firstName || normalizedEmail.split('@')[0];
    const userLastName = lastName || '';
    const passwordDigest = hashedPassword || hashPassword(crypto.randomBytes(32).toString('hex'));

    const userInsertRes = await fetch(`${sb.url}/rest/v1/users`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        id: newUserId,
        email: normalizedEmail,
        hashedPassword: passwordDigest,
        firstName: userFirstName,
        lastName: userLastName,
        role,
        emailVerified: true,
        updatedAt: new Date().toISOString(),
      }),
    });

    if (!userInsertRes.ok) {
      const errText = await userInsertRes.text();
      throw new Error(`Failed to persist user record in database: ${errText}`);
    }

    await fetch(`${sb.url}/rest/v1/workspaces`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: newWsId,
        type: 'PERSONAL',
        name: `${userFirstName}'s Personal Workspace`,
        slug: `ws-${newUserId.slice(0, 8)}`,
        ownerId: newUserId,
        settings: {},
      }),
    });

    await fetch(`${sb.url}/rest/v1/workspace_memberships`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: newMemId,
        workspaceId: newWsId,
        userId: newUserId,
        memberRole: 'OWNER',
        isDefault: true,
      }),
    });

    const userObj = {
      id: newUserId,
      email: normalizedEmail,
      firstName: userFirstName,
      lastName: userLastName,
      role,
    };
    memoryUsers.set(normalizedEmail, { user: userObj, workspaceId: newWsId, hashedPassword: passwordDigest });
    return { user: userObj, workspaceId: newWsId };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Database connection required in production to persist verified accounts.');
  }

  const existingMem = memoryUsers.get(normalizedEmail);
  if (existingMem) {
    return { user: existingMem.user, workspaceId: existingMem.workspaceId };
  }

  const fallbackId = crypto.randomUUID();
  const fallbackWsId = crypto.randomUUID();
  const passwordDigest = hashedPassword || hashPassword(crypto.randomBytes(32).toString('hex'));
  const userObj = {
    id: fallbackId,
    email: normalizedEmail,
    firstName: firstName || normalizedEmail.split('@')[0],
    lastName: lastName || '',
    role,
  };
  memoryUsers.set(normalizedEmail, { user: userObj, workspaceId: fallbackWsId, hashedPassword: passwordDigest });
  return { user: userObj, workspaceId: fallbackWsId };
}

export function generateJwtAccessToken(user: any, workspaceId: string, ttlSeconds = 15 * 60): string {
  const secret = getJwtSecret();
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: user.role,
      workspaceId,
      iat: nowSec,
      exp: nowSec + ttlSeconds,
    })
  ).toString('base64url');

  const signature = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

export function generateJwtRefreshToken(user: any, workspaceId: string): string {
  return generateJwtAccessToken({ ...user, tokenType: 'refresh' }, workspaceId, 7 * 24 * 60 * 60);
}

export function verifyJwtToken(token: string): AuthenticatedSession | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, signatureB64] = parts;
    const secret = getJwtSecret();
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');

    const actualBuf = Buffer.from(signatureB64, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload?.sub || !payload?.email) return null;
    if (typeof payload.exp === 'number' && Math.floor(Date.now() / 1000) > payload.exp) {
      return null;
    }

    return {
      userId: String(payload.sub),
      email: String(payload.email),
      role: String(payload.role || 'CANDIDATE'),
      workspaceId: String(payload.workspaceId || ''),
    };
  } catch {
    return null;
  }
}

export function authenticateRequest(request: NextRequest): AuthenticatedSession | null {
  const authHeader = request.headers.get('authorization');
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    token = request.cookies.get('accessToken')?.value || '';
  }
  if (!token) return null;
  return verifyJwtToken(token);
}
