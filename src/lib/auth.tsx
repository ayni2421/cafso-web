import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from './api';

export type Membership = { orgId: string; orgName: string; orgStatus: string; role: string };
export type User = {
  id: string;
  email: string;
  fullName: string;
  isPlatformAdmin: boolean;
  memberships: Membership[];
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  activeOrgId: string | null;
  activeMembership: Membership | null;
  role: string;
  organization: any | null;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: any) => Promise<string>;
  acceptInvite: (token: string, payload: { fullName: string; password: string }) => Promise<User>;
  switchOrg: (orgId: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  reloadOrganization: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({} as AuthContextValue);

const usableMemberships = (user: User | null) =>
  (user?.memberships || []).filter((m) => !['SUSPENDED', 'REJECTED'].includes(m.orgStatus));

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(tokenStore.orgId());
  const [organization, setOrganization] = useState<any | null>(null);

  const loadOrganization = useCallback(async (orgId: string | null) => {
    if (!orgId) {
      setOrganization(null);
      return;
    }
    try {
      const res = await api('/api/v1/organizations/' + orgId);
      setOrganization(res.data);
    } catch {
      setOrganization(null);
    }
  }, []);

  const applySession = useCallback((data: { tokens: any; user: User }, preferredOrg?: string | null) => {
    const usable = usableMemberships(data.user);
    const orgId = preferredOrg && usable.some((m) => m.orgId === preferredOrg)
      ? preferredOrg
      : usable[0]?.orgId || data.user.memberships[0]?.orgId || null;
    tokenStore.set(data.tokens, orgId);
    setUser(data.user);
    setActiveOrgId(orgId);
    loadOrganization(orgId);
    return data.user;
  }, [loadOrganization]);

  useEffect(() => {
    (async () => {
      if (!tokenStore.access()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api('/api/v1/auth/me');
        const u: User = res.data;
        const current = tokenStore.orgId();
        const usable = usableMemberships(u);
        const orgId = current && usable.some((m) => m.orgId === current) ? current : usable[0]?.orgId || null;
        if (orgId) tokenStore.set(undefined, orgId);
        setUser(u);
        setActiveOrgId(orgId);
        await loadOrganization(orgId);
      } catch {
        tokenStore.clear();
        setUser(null);
      }
      setLoading(false);
    })();
  }, [loadOrganization]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api('/api/v1/auth/login', { method: 'POST', body: { email, password }, auth: false });
    return applySession(res.data);
  }, [applySession]);

  const register = useCallback(async (payload: any) => {
    const res = await api('/api/v1/auth/register', { method: 'POST', body: payload, auth: false });
    return res.message || 'Organization registered.';
  }, []);

  const acceptInvite = useCallback(async (token: string, payload: { fullName: string; password: string }) => {
    const res = await api('/api/v1/invitations/' + encodeURIComponent(token) + '/accept', { method: 'POST', body: payload, auth: false });
    return applySession(res.data);
  }, [applySession]);

  const switchOrg = useCallback(async (orgId: string) => {
    const res = await api('/api/v1/auth/switch-org', { method: 'POST', body: { orgId } });
    applySession(res.data, orgId);
  }, [applySession]);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setActiveOrgId(null);
    setOrganization(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await api('/api/v1/auth/me');
    const u: User = res.data;
    setUser(u);
    const usable = usableMemberships(u);
    const orgId = activeOrgId && usable.some((m) => m.orgId === activeOrgId) ? activeOrgId : usable[0]?.orgId || null;
    if (orgId !== activeOrgId) {
      setActiveOrgId(orgId);
      if (orgId) tokenStore.set(undefined, orgId);
    }
    await loadOrganization(orgId);
  }, [activeOrgId, loadOrganization]);

  const activeMembership = useMemo(
    () => (user?.memberships || []).find((m) => m.orgId === activeOrgId) || null,
    [user, activeOrgId]
  );

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    activeOrgId,
    activeMembership,
    role: activeMembership?.role || '',
    organization,
    login,
    register,
    acceptInvite,
    switchOrg,
    logout,
    refreshUser,
    reloadOrganization: () => loadOrganization(activeOrgId),
  }), [user, loading, activeOrgId, activeMembership, organization, login, register, acceptInvite, switchOrg, logout, refreshUser, loadOrganization]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
