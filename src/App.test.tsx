import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

const mockAuth: any = {};

vi.mock('./lib/auth', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => mockAuth,
}));

vi.mock('./lib/api', () => ({
  API_BASE: 'http://localhost:4000',
  api: vi.fn().mockResolvedValue({ success: true, data: [] }),
  tokenStore: { access: () => null, refresh: () => null, orgId: () => null, set: vi.fn(), clear: vi.fn() },
}));

vi.mock('./pages/Dashboard', () => ({
  default: () => <div>Dashboard content</div>,
}));

import App from './App';

function setAuth(value: Record<string, any>) {
  Object.keys(mockAuth).forEach((k) => delete mockAuth[k]);
  Object.assign(mockAuth, {
    user: null,
    loading: false,
    activeOrgId: null,
    activeMembership: null,
    role: '',
    organization: null,
    login: vi.fn(),
    register: vi.fn(),
    acceptInvite: vi.fn(),
    switchOrg: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    reloadOrganization: vi.fn(),
    ...value,
  });
}

describe('Home route', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    cleanup();
  });

  it('shows the landing page to a signed-out guest', () => {
    setAuth({ user: null, role: '' });
    render(<App />);

    expect(screen.getByRole('heading', { name: /Commercial Asset.*Field-Service Orchestration/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Register Your Organization/i })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Sign In$/i }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Dashboard content')).not.toBeInTheDocument();
  });

  it('sends a signed-in user to their dashboard', () => {
    const membership = { orgId: 'o1', orgName: 'Test Org', orgStatus: 'VERIFIED', role: 'ORG_ADMIN' };
    setAuth({
      user: { id: 'u1', email: 'admin@test.com', fullName: 'Test Admin', isPlatformAdmin: false, memberships: [membership] },
      activeOrgId: 'o1',
      activeMembership: membership,
      role: 'ORG_ADMIN',
      organization: { id: 'o1', name: 'Test Org' },
    });
    render(<App />);

    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Commercial Asset.*Field-Service Orchestration/i })).not.toBeInTheDocument();
  });
});
