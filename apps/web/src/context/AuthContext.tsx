'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { logger } from '@/lib/logger';
import {
  AuthUserPayload,
  WorkspaceSummary,
  UserRole,
  WorkspaceType,
  MemberRole,
} from '@ca-career-os/shared';

export interface LoginResult {
  success: boolean;
  requiresOtp?: boolean;
  challengeId?: string;
  maskedEmail?: string;
  expiresInSeconds?: number;
  resendCooldownSeconds?: number;
  deliveryNote?: string;
  error?: string;
}

interface AuthContextType {
  user: AuthUserPayload | null;
  activeWorkspace: WorkspaceSummary | null;
  workspaces: WorkspaceSummary[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass?: string) => Promise<LoginResult>;
  verifyOtp: (challengeId: string, code: string) => Promise<{ success: boolean; error?: string }>;
  resendOtp: (challengeId: string) => Promise<{
    success: boolean;
    message?: string;
    deliveryNote?: string;
    error?: string;
  }>;
  verifyEmail: (token: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    organizationName?: string;
  }) => Promise<LoginResult>;
  logout: () => Promise<void>;
  switchWorkspace: (workspaceId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserPayload | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const clearStoredSession = () => {
      localStorage.removeItem('ca_os_user');
      localStorage.removeItem('ca_os_workspaces');
      localStorage.removeItem('ca_os_active_ws');
      localStorage.removeItem('ca_os_token');
    };

    const validateSession = async () => {
      try {
        const storedUser = localStorage.getItem('ca_os_user');
        const storedToken = localStorage.getItem('ca_os_token');
        const storedWorkspaces = localStorage.getItem('ca_os_workspaces');
        const storedActiveWs = localStorage.getItem('ca_os_active_ws');

        if (!storedUser || !storedToken) {
          clearStoredSession();
          return;
        }

        const parsed = JSON.parse(storedUser);
        const meRes = await fetch('/api/v1/auth/me', {
          headers: { Authorization: `Bearer ${storedToken}` },
          credentials: 'include',
        });

        if (meRes.ok) {
          const meJson = await meRes.json().catch(() => null);
          const serverUser = meJson?.data || parsed;
          if (!active) return;
          setUser(serverUser);
          if (storedWorkspaces) setWorkspaces(JSON.parse(storedWorkspaces));
          if (storedActiveWs) setActiveWorkspace(JSON.parse(storedActiveWs));
          logger.info('AuthContext', `Verified authenticated session for ${serverUser.email}`, { userId: serverUser.id });
          return;
        }

        // Try refresh token once before clearing
        const refreshRes = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({}),
        });

        if (refreshRes.ok) {
          const refreshJson = await refreshRes.json().catch(() => null);
          const refreshedToken = refreshJson?.data?.accessToken;
          if (refreshedToken && active) {
            localStorage.setItem('ca_os_token', refreshedToken);
            setUser(parsed);
            if (storedWorkspaces) setWorkspaces(JSON.parse(storedWorkspaces));
            if (storedActiveWs) setActiveWorkspace(JSON.parse(storedActiveWs));
            return;
          }
        }

        clearStoredSession();
      } catch {
        clearStoredSession();
      } finally {
        if (active) setIsLoading(false);
      }
    };

    validateSession();
    return () => {
      active = false;
    };
  }, []);

  /**
   * Step 1 of Authentication: Validate credentials and receive OTP challenge
   */
  const login = async (email: string, pass?: string): Promise<LoginResult> => {
    setIsLoading(true);
    logger.info('AuthContext', `Initiating sign in for ${email}`);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password: pass }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const message = errorData?.error?.message || errorData?.message || 'Authentication failed. Please verify your details.';
        logger.warn('AuthContext', `Sign in failed for ${email}: ${message}`);
        setIsLoading(false);
        return { success: false, error: message };
      }

      const envelope = await res.json();
      const authData = envelope.data;

      setIsLoading(false);

      if (authData?.requiresOtp) {
        logger.info('AuthContext', `OTP challenge issued for ${email}`, { challengeId: authData.challengeId });
        return {
          success: true,
          requiresOtp: true,
          challengeId: authData.challengeId,
          maskedEmail: authData.maskedEmail,
          expiresInSeconds: authData.expiresInSeconds,
          resendCooldownSeconds: authData.resendCooldownSeconds,
          deliveryNote: authData.deliveryNote,
        };
      }

      // If backend direct-authenticated
      const newUser: AuthUserPayload = authData.user;
      const userWorkspaces: WorkspaceSummary[] = [
        {
          id: authData.defaultWorkspaceId,
          name: `${newUser.firstName}'s Personal Workspace`,
          slug: `personal-${newUser.id.slice(0, 8)}`,
          type: WorkspaceType.PERSONAL,
          ownerId: newUser.id,
          role: MemberRole.OWNER,
          isDefault: true,
          createdAt: new Date().toISOString(),
        },
      ];

      setUser(newUser);
      setWorkspaces(userWorkspaces);
      setActiveWorkspace(userWorkspaces[0]);

      localStorage.setItem('ca_os_user', JSON.stringify(newUser));
      localStorage.setItem('ca_os_workspaces', JSON.stringify(userWorkspaces));
      localStorage.setItem('ca_os_active_ws', JSON.stringify(userWorkspaces[0]));
      if (authData?.accessToken) {
        localStorage.setItem('ca_os_token', authData.accessToken);
      }

      logger.info('AuthContext', `User successfully authenticated: ${newUser.email}`);
      return { success: true };
    } catch (err: any) {
      logger.error('AuthContext', `Network error connecting to auth server: ${err?.message}`);
      setIsLoading(false);
      return { success: false, error: 'Network error connecting to authentication server. Please check your connection.' };
    }
  };

  /**
   * Step 2 of Authentication: Verify OTP and establish authenticated session
   */
  const verifyOtp = async (challengeId: string, code: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ challengeId, code }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const message = errorData?.error?.message || errorData?.message || 'Verification failed. Please check the code.';
        setIsLoading(false);
        return { success: false, error: message };
      }

      const envelope = await res.json();
      const authData = envelope.data;

      const newUser: AuthUserPayload = authData.user;
      const userWorkspaces: WorkspaceSummary[] = [
        {
          id: authData.defaultWorkspaceId,
          name: `${newUser.firstName}'s Personal Workspace`,
          slug: `personal-${newUser.id.slice(0, 8)}`,
          type: WorkspaceType.PERSONAL,
          ownerId: newUser.id,
          role: MemberRole.OWNER,
          isDefault: true,
          createdAt: new Date().toISOString(),
        },
      ];

      setUser(newUser);
      setWorkspaces(userWorkspaces);
      setActiveWorkspace(userWorkspaces[0]);

      localStorage.setItem('ca_os_user', JSON.stringify(newUser));
      localStorage.setItem('ca_os_workspaces', JSON.stringify(userWorkspaces));
      localStorage.setItem('ca_os_active_ws', JSON.stringify(userWorkspaces[0]));
      if (authData?.accessToken) {
        localStorage.setItem('ca_os_token', authData.accessToken);
      }

      setIsLoading(false);
      return { success: true };
    } catch (err: any) {
      setIsLoading(false);
      return { success: false, error: 'Connection error while verifying security code.' };
    }
  };

  /**
   * Resend login OTP
   */
  const resendOtp = async (challengeId: string): Promise<{
    success: boolean;
    message?: string;
    deliveryNote?: string;
    error?: string;
  }> => {
    try {
      const res = await fetch('/api/v1/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const message = errorData?.error?.message || errorData?.message || 'Failed to resend code.';
        return { success: false, error: message };
      }

      const envelope = await res.json();
      return {
        success: true,
        message: envelope?.data?.message || envelope?.message || 'Verification code resent.',
        deliveryNote: envelope?.data?.deliveryNote,
      };
    } catch {
      return { success: false, error: 'Network error requesting fresh verification code.' };
    }
  };

  /**
   * Verify email on registration
   */
  const verifyEmail = async (token: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const res = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const message = errorData?.error?.message || errorData?.message || 'Invalid or expired email verification link.';
        return { success: false, error: message };
      }

      const envelope = await res.json();
      return { success: true, message: envelope?.data?.message || 'Email verified successfully.' };
    } catch {
      return { success: false, error: 'Network error verifying email address.' };
    }
  };

  const register = async (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    organizationName?: string;
  }): Promise<LoginResult> => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const message = errorData?.error?.message || errorData?.message || 'Registration failed';
        setIsLoading(false);
        return { success: false, error: message };
      }

      const envelope = await res.json();
      const authData = envelope.data;

      setIsLoading(false);

      if (authData?.requiresOtp) {
        logger.info('AuthContext', `OTP challenge issued on registration for ${data.email}`, { challengeId: authData.challengeId });
        return {
          success: true,
          requiresOtp: true,
          challengeId: authData.challengeId,
          maskedEmail: authData.maskedEmail,
          expiresInSeconds: authData.expiresInSeconds,
          resendCooldownSeconds: authData.resendCooldownSeconds,
          deliveryNote: authData.deliveryNote,
        };
      }

      if (authData?.user) {
        const newUser: AuthUserPayload = authData.user;
        const userWorkspaces: WorkspaceSummary[] = [
          {
            id: authData.defaultWorkspaceId || `ws-${newUser.id}`,
            name: `${newUser.firstName}'s Personal Workspace`,
            slug: `personal-${newUser.id.slice(0, 8)}`,
            type: WorkspaceType.PERSONAL,
            ownerId: newUser.id,
            role: MemberRole.OWNER,
            isDefault: true,
            createdAt: new Date().toISOString(),
          },
        ];

        setUser(newUser);
        setWorkspaces(userWorkspaces);
        setActiveWorkspace(userWorkspaces[0]);

        localStorage.setItem('ca_os_user', JSON.stringify(newUser));
        localStorage.setItem('ca_os_workspaces', JSON.stringify(userWorkspaces));
        localStorage.setItem('ca_os_active_ws', JSON.stringify(userWorkspaces[0]));
        if (authData?.accessToken) {
          localStorage.setItem('ca_os_token', authData.accessToken);
        }

        return { success: true };
      }

      return { success: true };
    } catch (err: any) {
      logger.error('AuthContext', `Registration error: ${err?.message}`);
      setIsLoading(false);
      return { success: false, error: 'Network error connecting to registration server.' };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    } finally {
      setUser(null);
      setWorkspaces([]);
      setActiveWorkspace(null);
      localStorage.removeItem('ca_os_user');
      localStorage.removeItem('ca_os_workspaces');
      localStorage.removeItem('ca_os_active_ws');
      localStorage.removeItem('ca_os_token');
      localStorage.removeItem('ezapply_user_profile');
    }
  };

  const switchWorkspace = (workspaceId: string) => {
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (ws) {
      setActiveWorkspace(ws);
      localStorage.setItem('ca_os_active_ws', JSON.stringify(ws));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activeWorkspace,
        workspaces,
        isAuthenticated: !!user,
        isLoading,
        login,
        verifyOtp,
        resendOtp,
        verifyEmail,
        register,
        logout,
        switchWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
