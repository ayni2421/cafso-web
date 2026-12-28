import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert } from '../components/ui';
import { Icon } from '../components/Icon';
import { roleLabel } from '../lib/format';

const TABS = [
  { key: 'account', label: 'Account', icon: 'users' },
  { key: 'security', label: 'Security & Password', icon: 'shield' },
  { key: 'sessions', label: 'Active Sessions', icon: 'clock' },
];

export default function Settings({ initialTab }: { initialTab?: string } = {}) {
  const navigate = useNavigate();
  const activeTab = TABS.some((t) => t.key === initialTab) ? initialTab! : 'account';

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Manage your account details, password and current browser session.</p>
        </div>
      </div>

      <div className="tabs tabs-card">
        {TABS.map((t) => (
          <button key={t.key} className={activeTab === t.key ? 'active' : ''} onClick={() => navigate('/settings/' + t.key)}>
            <Icon name={t.icon} size={16} /> {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'account' && <AccountTab />}
      {activeTab === 'security' && <SecurityTab />}
      {activeTab === 'sessions' && <SessionsTab />}
    </div>
  );
}

function AccountTab() {
  const { user, role, activeMembership, organization, switchOrg } = useAuth();
  const usable = (user?.memberships || []).filter((m) => !['SUSPENDED', 'REJECTED'].includes(m.orgStatus));

  return (
    <div className="form-stack">
      <section className="panel">
        <div className="panel-head">
          <div><h3>Your account</h3><p>Details from your sign-in account</p></div>
          <Link className="btn btn-outline btn-sm" to="/profile">My Profile</Link>
        </div>
        <div className="info-grid">
          <div><span>Full name</span><strong>{user?.fullName || '—'}</strong></div>
          <div><span>Email</span><strong>{user?.email || '—'}</strong></div>
          <div><span>Role in this organization</span><strong>{role ? roleLabel(role) : '—'}</strong></div>
          {user?.isPlatformAdmin && <div><span>Platform access</span><strong>Platform Administrator</strong></div>}
        </div>
        <p className="muted small" style={{ marginTop: 12 }}>
          To change your name or email, ask your Organization Administrator.
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Organization</h3><p>The active organization for your session</p></div>
        </div>
        {activeMembership ? (
          <>
            <div className="info-grid">
              <div><span>Organization</span><strong>{organization?.name || activeMembership.orgName}</strong></div>
              <div><span>Organization status</span><strong>{activeMembership.orgStatus.replace(/_/g, ' ')}</strong></div>
              <div><span>Role</span><strong>{roleLabel(activeMembership.role)}</strong></div>
            </div>
            {usable.length > 1 && (
              <label className="field" style={{ maxWidth: 340, marginTop: 12 }}>
                <span>Switch organization</span>
                <select
                  value={activeMembership.orgId}
                  onChange={(e) => switchOrg(e.target.value)}
                  aria-label="Switch organization"
                >
                  {usable.map((m) => <option key={m.orgId} value={m.orgId}>{m.orgName}</option>)}
                </select>
              </label>
            )}
          </>
        ) : (
          <p className="muted small">You have no active organization in this session.</p>
        )}
        {role === 'ORG_ADMIN' && activeMembership && (
          <div style={{ marginTop: 12 }}>
            <Link className="btn btn-outline btn-sm" to="/admin/settings"><Icon name="building" size={15} /> Company Settings</Link>
          </div>
        )}
      </section>
    </div>
  );
}

function SecurityTab() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [devResetUrl, setDevResetUrl] = useState('');

  async function sendReset() {
    if (!user?.email) return;
    setBusy(true); setMessage(''); setError(''); setDevResetUrl('');
    try {
      const res = await api('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: { email: user.email },
        auth: false,
      });
      setMessage(res.message || 'If an account exists for this email, a password reset link has been sent.');
      if (res.data?.devResetUrl) setDevResetUrl(res.data.devResetUrl);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <div className="form-stack">
      {error && <Alert kind="error">{error}</Alert>}
      {message && <Alert kind="success">{message}</Alert>}

      <section className="panel">
        <div className="panel-head">
          <div><h3>Change password</h3><p>Send a secure reset link to your email</p></div>
        </div>
        <p className="muted small" style={{ marginBottom: 12 }}>
          A reset link goes to <strong>{user?.email || 'your email'}</strong>. The link works one time and expires soon.
          Open the link, set a new password, then sign in with it.
        </p>
        <button className="btn btn-primary btn-sm" onClick={sendReset} disabled={busy || !user?.email}>
          <Icon name="shield" size={15} /> {busy ? 'Sending...' : 'Send Password Reset Link'}
        </button>
        {devResetUrl && (
          <div className="alert alert-warning" style={{ marginTop: 12 }}>
            Development mode: email is not sent. <a href={devResetUrl}>Open your reset link</a>.
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Password rules</h3><p>Use a password that is hard to guess</p></div>
        </div>
        <ul className="muted small" style={{ paddingLeft: 18, lineHeight: 1.8 }}>
          <li>Use at least 8 characters.</li>
          <li>Use a mix of letters and numbers, or a long passphrase.</li>
          <li>Do not reuse a password from another site.</li>
          <li>Never share your password with a co-worker. Invite them with their own account instead.</li>
        </ul>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Organization access</h3><p>How your permissions are set</p></div>
        </div>
        <p className="muted small">
          Your role in the organization decides which pages and actions you can use. Only an Organization Administrator
          can change your role. Each request to the server checks your role again, so changes take effect at once.
        </p>
      </section>
    </div>
  );
}

function SessionsTab() {
  const { user, activeMembership, organization, logout } = useAuth();
  const navigate = useNavigate();

  function signOut() {
    logout();
    navigate('/login');
  }

  return (
    <div className="form-stack">
      <section className="panel">
        <div className="panel-head">
          <div><h3>This browser</h3><p>Your current signed-in session</p></div>
        </div>
        <div className="info-grid">
          <div><span>User</span><strong>{user?.fullName || '—'}</strong></div>
          <div><span>Email</span><strong>{user?.email || '—'}</strong></div>
          <div><span>Organization</span><strong>{organization?.name || activeMembership?.orgName || 'Platform Administration'}</strong></div>
          <div><span>Role</span><strong>{activeMembership ? roleLabel(activeMembership.role) : user?.isPlatformAdmin ? 'Platform Administrator' : '—'}</strong></div>
        </div>
        <p className="muted small" style={{ marginTop: 12 }}>
          CAFSO keeps no list of other devices. Sign out on any shared or lost device to remove its access tokens.
        </p>
        <div style={{ marginTop: 12 }}>
          <button className="btn btn-outline btn-sm" onClick={signOut}><Icon name="logout" size={15} /> Sign Out on This Browser</button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Session lifetime</h3><p>When you must sign in again</p></div>
        </div>
        <div className="info-grid">
          <div><span>Access token</span><strong>8 hours</strong></div>
          <div><span>Refresh token</span><strong>7 days</strong></div>
          <div><span>Stored in</span><strong>This browser only</strong></div>
        </div>
        <p className="muted small" style={{ marginTop: 12 }}>
          When the access token expires, the app renews it without a new sign-in. After 7 days of no use, sign in again.
        </p>
      </section>
    </div>
  );
}
