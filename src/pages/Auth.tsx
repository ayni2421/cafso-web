import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Icon } from '../components/Icon';
import { Alert } from '../components/ui';
import { roleLabel } from '../lib/format';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const points = [
    'Connected assets, work orders and field execution',
    'Technician workspace with photo evidence and verification',
    'Inventory, SLA tracking, audit logs and operational reports',
  ];
  return (
    <div className="auth-page">
      <section className="auth-brand">
        <div className="auth-logo">
          <svg viewBox="0 0 32 32" width="42" height="42" aria-hidden="true">
            <circle cx="16" cy="16" r="15" fill="rgba(255,255,255,.1)" />
            <path d="M16 5l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L16 5z" fill="#38bdf8" />
            <path d="M9 24c2.2 1.6 4.6 2.4 7 2.4s4.8-.8 7-2.4" stroke="#22c55e" strokeWidth="2" fill="none" strokeLinecap="round" />
          </svg>
          <div>
            <strong>CAFSO</strong>
            <span>Company Asset &amp; Field Service Operations</span>
          </div>
        </div>
        <h1>One connected platform for assets, maintenance and field teams.</h1>
        <p>Report a fault, dispatch a technician, record the work and measure the result in one workflow.</p>
        <ul>
          {points.map((p) => <li key={p}><Icon name="check" size={17} /> {p}</li>)}
        </ul>
        <div className="auth-brand-foot">Multi-tenant · Role-based access · Organization isolation</div>
      </section>
      <section className="auth-form-wrap">
        <div className="auth-card">
          <h2>{title}</h2>
          <p className="auth-sub">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>
  );
}

function PasswordInput({ value, onChange, placeholder = 'Password', autoComplete = 'current-password', name }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  name?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-wrap">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        name={name}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
      />
      <button type="button" className="icon-btn password-toggle" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
        <Icon name="eye" size={17} />
      </button>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (location.pathname !== '/login') return;
    const params = new URLSearchParams(location.search);
    if (params.get('reset') === '1') setNotice('Your password was changed. Sign in with the new password.');
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    }
    setBusy(false);
  }

  return (
    <AuthShell title="Sign in to CAFSO" subtitle="Use your work email and password.">
      {notice && <Alert kind="success">{notice}</Alert>}
      {error && <Alert kind="error">{error}</Alert>}
      <form className="form-stack" onSubmit={submit}>
        <label className="field">
          <span>Email address</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" autoComplete="email" required />
        </label>
        <label className="field">
          <span>Password</span>
          <PasswordInput value={password} onChange={setPassword} />
        </label>
        <div className="form-row-between">
          <Link to="/forgot-password" className="link-btn">Forgot password?</Link>
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      </form>
      <p className="auth-switch">New company? <Link to="/register">Register organization</Link></p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ orgName: '', orgSlug: '', fullName: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const message = await register({
        orgName: form.orgName, orgSlug: form.orgSlug, fullName: form.fullName,
        email: form.email, password: form.password,
      });
      navigate('/login', { state: { registered: message } });
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    }
    setBusy(false);
  }

  return (
    <AuthShell title="Register your organization" subtitle="Create a company workspace and the first administrator account.">
      {error && <Alert kind="error">{error}</Alert>}
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid-2">
          <label className="field">
            <span>Organization name</span>
            <input value={form.orgName} onChange={(e) => {
              const v = e.target.value;
              set('orgName', v);
              if (!slugEdited) set('orgSlug', v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60));
            }} placeholder="ABC Engineering" required minLength={2} />
          </label>
          <label className="field">
            <span>Organization slug</span>
            <input value={form.orgSlug} onChange={(e) => { setSlugEdited(true); set('orgSlug', e.target.value.toLowerCase()); }} placeholder="abc-engineering" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title="Lowercase letters, numbers and hyphens" />
          </label>
        </div>
        <label className="field">
          <span>Your full name</span>
          <input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Aynadis Temesgen" required minLength={2} />
        </label>
        <label className="field">
          <span>Work email</span>
          <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="admin@company.com" required />
        </label>
        <div className="form-grid-2">
          <label className="field">
            <span>Password</span>
            <PasswordInput value={form.password} onChange={(v) => set('password', v)} autoComplete="new-password" />
          </label>
          <label className="field">
            <span>Confirm password</span>
            <PasswordInput value={form.confirm} onChange={(v) => set('confirm', v)} autoComplete="new-password" />
          </label>
        </div>
        <small className="hint">Password needs 10+ characters with uppercase, lowercase, number and special character.</small>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating...' : 'Create organization'}</button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [devLink, setDevLink] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setMessage(''); setDevLink(''); setBusy(true);
    try {
      const res = await api('/api/v1/auth/forgot-password', { method: 'POST', body: { email }, auth: false });
      setMessage(res.message);
      if (res.data?.devResetUrl) setDevLink(res.data.devResetUrl);
    } catch (err: any) {
      setError(err.message || 'Could not send the reset link.');
    }
    setBusy(false);
  }

  return (
    <AuthShell title="Forgot password" subtitle="We will send a single-use reset link to your email.">
      {error && <Alert kind="error">{error}</Alert>}
      {message && <Alert kind="success">{message}</Alert>}
      {devLink && (
        <Alert kind="info">
          Development mode: email delivery is not configured. <a href={devLink.replace(/^https?:\/\/[^/]+/, '')}>Open the reset link</a>.
        </Alert>
      )}
      <form className="form-stack" onSubmit={submit}>
        <label className="field">
          <span>Email address</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" required />
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</button>
      </form>
      <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try {
      await api('/api/v1/auth/reset-password', { method: 'POST', body: { token, password }, auth: false });
      navigate('/login?reset=1');
    } catch (err: any) {
      setError(err.message || 'Could not reset the password.');
    }
    setBusy(false);
  }

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password for your account.">
      {!token && <Alert kind="error">This link has no reset token. Ask for a new reset link.</Alert>}
      {error && <Alert kind="error">{error}</Alert>}
      <form className="form-stack" onSubmit={submit}>
        <label className="field">
          <span>New password</span>
          <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
        </label>
        <label className="field">
          <span>Confirm new password</span>
          <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" />
        </label>
        <small className="hint">Password needs 10+ characters with uppercase, lowercase, number and special character.</small>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy || !token}>{busy ? 'Saving...' : 'Change password'}</button>
      </form>
      <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { acceptInvite } = useAuth();
  const token = params.get('token') || '';
  const [invite, setInvite] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({ fullName: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) { setLoadError('This invitation link has no token.'); return; }
    api('/api/v1/invitations/' + encodeURIComponent(token), { auth: false })
      .then((res) => setInvite(res.data))
      .catch((err) => setLoadError(err.message || 'This invitation is not valid.'));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try {
      await acceptInvite(token, { fullName: form.fullName, password: form.password });
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Could not accept the invitation.');
    }
    setBusy(false);
  }

  return (
    <AuthShell
      title="Join your team on CAFSO"
      subtitle={invite ? `You are invited to ${invite.orgName} as ${roleLabel(invite.role)}.` : 'Loading invitation...'}
    >
      {loadError && <Alert kind="error">{loadError}</Alert>}
      {error && <Alert kind="error">{error}</Alert>}
      {invite && (
        <form className="form-stack" onSubmit={submit}>
          <label className="field">
            <span>Email</span>
            <input value={invite.email} disabled />
          </label>
          <label className="field">
            <span>Full name</span>
            <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={2} />
          </label>
          <label className="field">
            <span>Create password</span>
            <PasswordInput value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete="new-password" />
          </label>
          <label className="field">
            <span>Confirm password</span>
            <PasswordInput value={form.confirm} onChange={(v) => setForm({ ...form, confirm: v })} autoComplete="new-password" />
          </label>
          <small className="hint">Password needs 10+ characters with uppercase, lowercase, number and special character.</small>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Joining...' : 'Accept invitation'}</button>
        </form>
      )}
      {!invite && !loadError && <div className="loading"><span className="spinner" /> Loading invitation...</div>}
      <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function AuthRouter() {
  const loc = useLocation();
  if (loc.pathname === '/register') return <RegisterPage />;
  if (loc.pathname === '/forgot-password') return <ForgotPasswordPage />;
  if (loc.pathname === '/reset-password') return <ResetPasswordPage />;
  if (loc.pathname === '/accept-invite') return <AcceptInvitePage />;
  return <LoginPage />;
}
