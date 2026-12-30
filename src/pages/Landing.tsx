import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

const FEATURES = [
  {
    icon: '🏭',
    color: '#3b82f6',
    bg: '#eff6ff',
    title: 'Asset Lifecycle Management',
    desc: 'Register every asset from commissioning to retirement. Track condition grades, maintenance history, risk scores, and location — all in one place.',
  },
  {
    icon: '🗓️',
    color: '#16a34a',
    bg: '#f0fdf4',
    title: 'Preventive Maintenance',
    desc: 'Build recurring maintenance plans and let the system generate tasks automatically. Track PM compliance and never miss a scheduled service again.',
  },
  {
    icon: '📋',
    color: '#7c3aed',
    bg: '#faf5ff',
    title: 'Work Order Lifecycle',
    desc: 'Report a fault, dispatch a technician, record evidence, and verify completion — all in a single audited workflow with real-time status tracking.',
  },
  {
    icon: '🤖',
    color: '#0d9488',
    bg: '#f0fdfa',
    title: 'AI-Assisted Dispatch',
    desc: 'The system scores available technicians against each job: qualifications, workload, proximity and SLA urgency. Best match rises to the top automatically.',
  },
  {
    icon: '📦',
    color: '#dc2626',
    bg: '#fef2f2',
    title: 'Inventory & Procurement',
    desc: 'Real-time stock levels per warehouse, automatic low-stock alerts, purchase requisitions, supplier management and goods-receipt confirmation in one flow.',
  },
  {
    icon: '📊',
    color: '#b45309',
    bg: '#fffbeb',
    title: 'Reports, SLA & Insights',
    desc: 'Contract SLA deadlines are enforced on work orders automatically. Breach alerts fire in real time. Reports cover operations, assets, maintenance and inventory.',
  },
];

const ROLES = [
  { icon: '🏢', color: '#7c3aed', title: 'Organization Admin', tag: 'Registers first', tagColor: 'gold', desc: 'Full access to all modules. Invites team members, assigns roles, configures settings and reviews organization-wide metrics.' },
  { icon: '🏭', color: '#16a34a', title: 'Asset Manager', tag: 'Invited', tagColor: 'gray', desc: 'Registers and classifies assets, creates maintenance plans, monitors condition grades and manages asset lifecycle events.' },
  { icon: '🔧', color: '#9333ea', title: 'Maintenance Manager', tag: 'Invited', tagColor: 'gray', desc: 'Oversees preventive maintenance schedules, approves plans, tracks PM compliance rates and coordinates with dispatchers.' },
  { icon: '📡', color: '#1e40af', title: 'Dispatcher', tag: 'Invited', tagColor: 'gray', desc: 'Reviews open work orders, uses AI scoring to assign the best-fit technicians, and monitors live dispatch queue.' },
  { icon: '👷', color: '#0d9488', title: 'Technician', tag: 'Invited', tagColor: 'gray', desc: 'Receives assigned jobs on a personal dashboard, executes field work, records diagnosis notes and uploads photo evidence.' },
  { icon: '📦', color: '#dc2626', title: 'Inventory Manager', tag: 'Invited', tagColor: 'gray', desc: 'Manages spare parts catalog, tracks stock levels across warehouses, raises purchase orders and receives goods.' },
  { icon: '🔍', color: '#b45309', title: 'Supervisor', tag: 'Invited', tagColor: 'gray', desc: 'Verifies completed work, reviews technician evidence, approves or returns jobs, and monitors SLA compliance across the team.' },
  { icon: '📋', color: '#64748b', title: 'Requester', tag: 'Invited', tagColor: 'gray', desc: 'Reports equipment faults and service requests, then tracks the status of their submissions through to resolution.' },
];

const STEPS = [
  {
    n: '1',
    color: '#1e40af',
    title: 'Register Your Organization',
    desc: 'The first person to sign up becomes the Organization Admin. Enter your company name, choose a unique workspace ID, and you get full platform access immediately.',
    action: 'Register Now',
    link: '/register',
  },
  {
    n: '2',
    color: '#0d9488',
    title: 'Invite Your Team',
    desc: 'From the Admin panel, send email invitations to your team members. Assign each person the right role — Technician, Dispatcher, Asset Manager, and more. They join with one click.',
    action: 'Learn About Roles',
    link: '#roles',
  },
  {
    n: '3',
    color: '#7c3aed',
    title: 'Start Operating',
    desc: 'Register your assets, create maintenance plans, dispatch technicians to faults, and track everything from one unified dashboard. No configuration headaches.',
    action: 'Sign In',
    link: '/login',
  },
];

const STATS = [
  { value: '9', label: 'User Roles', sub: 'Each with a tailored dashboard' },
  { value: '7+', label: 'Modules', sub: 'Assets, Ops, Inventory, Procurement, Contracts, Reports, Admin' },
  { value: '100%', label: 'Multi-tenant', sub: 'Complete data isolation per organization' },
  { value: 'Real-time', label: 'SLA Enforcement', sub: 'Breach alerts and compliance tracking live' },
];

const MODULES = [
  { tag: 'Core', name: 'Identity & Access', desc: 'Organization registration, JWT authentication, role-based access control, invitations and full audit trail.' },
  { tag: 'Ops', name: 'Assets & Maintenance', desc: 'Asset register, maintenance plans, work order lifecycle, photo evidence, supervisor verification and SLA enforcement.' },
  { tag: 'Supply', name: 'Inventory & Procurement', desc: 'Stock items, warehouses, low-stock alerts, purchase requests, purchase orders and goods receipt.' },
  { tag: 'Finance', name: 'Contracts & SLA', desc: 'Service contracts with per-priority SLA policies, deadline tracking, breach notifications and compliance reports.' },
  { tag: 'People', name: 'Departments & Locations', desc: 'Team groupings, branch locations, member management, role assignments and org-wide directory.' },
  { tag: 'Connect', name: 'Integrations & API', desc: 'Named API keys for read-only integrations, webhook-ready architecture and OpenAPI documentation.' },
];

function AnimatedCount({ target, suffix = '' }: { target: string; suffix?: string }) {
  const [display, setDisplay] = useState('0');
  useEffect(() => {
    const num = parseFloat(target);
    if (isNaN(num)) { setDisplay(target); return; }
    let start = 0;
    const duration = 1200;
    const step = 16;
    const increment = num / (duration / step);
    const timer = setInterval(() => {
      start += increment;
      if (start >= num) { setDisplay(String(num % 1 === 0 ? num : num.toFixed(1))); clearInterval(timer); }
      else setDisplay(String(Math.floor(start)));
    }, step);
    return () => clearInterval(timer);
  }, [target]);
  return <>{display}{suffix}</>;
}

export default function Landing() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="lp">
      {/* ── Navbar ── */}
      <nav className={'lp-nav' + (scrolled ? ' lp-nav-scrolled' : '')}>
        <div className="lp-container lp-nav-inner">
          <div className="lp-nav-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} style={{ cursor: 'pointer' }}>
            <div className="lp-logo-mark">
              <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
                <circle cx="18" cy="18" r="17" fill="none" stroke="#38bdf8" strokeWidth="2" />
                <path d="M18 7l3 6.2 6.8.9-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.8-.9z" fill="#38bdf8" />
                <path d="M11 28c2.5 1.8 5.2 2.7 7 2.7s4.5-.9 7-2.7" stroke="#22c55e" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="lp-nav-name">CAFSO</div>
              <div className="lp-nav-sub">Asset &amp; Field Service Operations</div>
            </div>
          </div>
          <div className="lp-nav-links lp-hide-mobile">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#roles">Roles</a>
            <a href="#modules">Modules</a>
          </div>
          <div className="lp-nav-actions">
            <button className="lp-btn lp-btn-ghost" onClick={() => navigate('/login')}>Sign In</button>
            <button className="lp-btn lp-btn-teal" onClick={() => navigate('/register')}>Get Started →</button>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="lp-hero">
        <div className="lp-hero-bg" aria-hidden="true">
          <div className="lp-hero-orb lp-hero-orb-1" />
          <div className="lp-hero-orb lp-hero-orb-2" />
          <div className="lp-hero-grid" />
        </div>
        <div className="lp-container lp-hero-inner">
          <div className="lp-pill">
            <span className="lp-pill-dot" />
            End-to-end field service management
          </div>
          <h1 className="lp-hero-title">
            Manage assets, teams<br className="lp-hide-mobile" /> and field operations —<br className="lp-hide-mobile" />
            <span className="lp-hero-accent"> all in one platform.</span>
          </h1>
          <p className="lp-hero-sub">
            CAFSO gives your organization a single source of truth for every asset, work order, maintenance plan,
            spare part and service contract. Real-time SLA enforcement. AI-assisted dispatch.
            Role-specific dashboards for every team member.
          </p>
          <div className="lp-hero-cta">
            <button className="lp-btn lp-btn-teal lp-btn-lg" onClick={() => navigate('/register')}>
              Register Your Organization — it's free
            </button>
            <button className="lp-btn lp-btn-ghost lp-btn-lg" onClick={() => navigate('/login')}>
              Sign in to your workspace
            </button>
          </div>
          <div className="lp-hero-note">
            No credit card required · Organization Admin gets full access immediately · Invite your team in minutes
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="lp-stats-bar">
        <div className="lp-container">
          <div className="lp-stats-grid">
            {STATS.map(s => (
              <div key={s.label} className="lp-stat">
                <div className="lp-stat-value">{s.value}</div>
                <div className="lp-stat-label">{s.label}</div>
                <div className="lp-stat-sub">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="lp-section lp-section-light" id="features">
        <div className="lp-container">
          <div className="lp-section-head">
            <div className="lp-section-pill">Core Capabilities</div>
            <h2>Everything your operations team needs</h2>
            <p>From the first asset registration to a closed work order — every step is tracked, audited, and connected.</p>
          </div>
          <div className="lp-features-grid">
            {FEATURES.map(f => (
              <div key={f.title} className="lp-feature-card">
                <div className="lp-feature-icon" style={{ background: f.bg, color: f.color }}>
                  <span>{f.icon}</span>
                </div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="lp-section lp-section-white" id="how-it-works">
        <div className="lp-container">
          <div className="lp-section-head">
            <div className="lp-section-pill">Quick Start</div>
            <h2>Up and running in 3 steps</h2>
            <p>Your team will be operating inside CAFSO in under 10 minutes.</p>
          </div>
          <div className="lp-steps-grid">
            {STEPS.map((s, i) => (
              <div key={s.n} className="lp-step-card">
                <div className="lp-step-number" style={{ background: s.color }}>{s.n}</div>
                {i < STEPS.length - 1 && <div className="lp-step-connector" />}
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
                {s.link.startsWith('#')
                  ? <a className="lp-step-link" href={s.link} style={{ color: s.color }}>{s.action} ↓</a>
                  : <button className="lp-step-link" style={{ color: s.color }} onClick={() => navigate(s.link)}>{s.action} →</button>}
              </div>
            ))}
          </div>
          <div className="lp-callout">
            <div className="lp-callout-icon">💡</div>
            <div>
              <strong>How team access works</strong>
              <p>
                Only the Organization Admin registers directly. Everyone else — Technicians, Dispatchers, Asset Managers, Supervisors — receives a secure email invitation from the Admin.
                Each invitee joins with one click and immediately sees a dashboard tailored to their role. No shared passwords, no manual setup.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Roles ── */}
      <section className="lp-section lp-section-light" id="roles">
        <div className="lp-container">
          <div className="lp-section-head">
            <div className="lp-section-pill">Role-Based Access</div>
            <h2>9 dashboards, one platform</h2>
            <p>Each role sees exactly the tools and data they need — nothing more, nothing less.</p>
          </div>
          <div className="lp-roles-grid">
            {ROLES.map(r => (
              <div key={r.title} className="lp-role-card">
                <div className="lp-role-top">
                  <div className="lp-role-icon" style={{ background: r.color + '15', color: r.color }}>{r.icon}</div>
                  <div>
                    <div className="lp-role-name">{r.title}</div>
                    <span className={'lp-role-tag lp-role-tag-' + r.tagColor}>{r.tag}</span>
                  </div>
                </div>
                <p>{r.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Modules ── */}
      <section className="lp-section lp-section-dark" id="modules">
        <div className="lp-container">
          <div className="lp-section-head lp-section-head-light">
            <div className="lp-section-pill lp-section-pill-light">Platform Modules</div>
            <h2>Six integrated modules, one unified API</h2>
            <p>Every module shares the same multi-tenant data layer, audit trail and role system.</p>
          </div>
          <div className="lp-modules-grid">
            {MODULES.map(m => (
              <div key={m.name} className="lp-module-card">
                <div className="lp-module-tag">{m.tag}</div>
                <div className="lp-module-name">{m.name}</div>
                <p>{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="lp-cta-section">
        <div className="lp-container lp-cta-inner">
          <div className="lp-cta-text">
            <h2>Ready to take control of your operations?</h2>
            <p>Register your organization now. The first person to join becomes the Admin and can invite the full team immediately.</p>
          </div>
          <div className="lp-cta-actions">
            <button className="lp-btn lp-btn-white lp-btn-lg" onClick={() => navigate('/register')}>
              Register Your Organization
            </button>
            <button className="lp-btn lp-btn-ghost lp-btn-lg" onClick={() => navigate('/login')}>
              Sign in →
            </button>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div className="lp-footer-brand">
            <div className="lp-logo-mark lp-logo-mark-sm">
              <svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
                <circle cx="18" cy="18" r="17" fill="none" stroke="#38bdf8" strokeWidth="2" />
                <path d="M18 7l3 6.2 6.8.9-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.8-.9z" fill="#38bdf8" />
              </svg>
            </div>
            <div>
              <div className="lp-footer-name">CAFSO</div>
              <div className="lp-footer-tagline">Commercial Asset &amp; Field Service Operations</div>
            </div>
          </div>
          <nav className="lp-footer-links" aria-label="Footer navigation">
            <button onClick={() => navigate('/register')}>Register</button>
            <button onClick={() => navigate('/login')}>Sign In</button>
            <a href="#features">Features</a>
            <a href="#roles">Roles</a>
            <a href="#modules">Modules</a>
          </nav>
          <div className="lp-footer-copy">
            © {new Date().getFullYear()} CAFSO. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
