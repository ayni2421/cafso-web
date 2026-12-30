import React from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

const ROLES = [
  { title: 'OrgAdmin', icon: '🏢', color: '#7c3aed', desc: 'Registers the organization, invites all team members, configures settings, sees all services and metrics.' },
  { title: 'Asset Manager', icon: '🏭', color: '#16a34a', desc: 'Registers assets, creates maintenance plans, monitors asset conditions and lifecycle history.' },
  { title: 'Maintenance Manager', icon: '🔧', color: '#9333ea', desc: 'Approves maintenance plans, oversees preventive maintenance schedules and compliance rates.' },
  { title: 'Dispatcher', icon: '📡', color: '#1e40af', desc: 'Reviews and prioritizes work orders, uses AI recommendations to assign qualified technicians.' },
  { title: 'Technician', icon: '👷', color: '#0d9488', desc: 'Receives assigned jobs, executes field work, records diagnosis, uploads photo evidence.' },
  { title: 'Inventory Manager', icon: '📦', color: '#dc2626', desc: 'Manages spare parts catalog, tracks stock levels, creates procurement requisitions.' },
  { title: 'Supervisor', icon: '🔍', color: '#b45309', desc: 'Verifies completed work, reviews evidence, approves or returns jobs, monitors SLA compliance.' },
  { title: 'Requester', icon: '📋', color: '#64748b', desc: 'Reports faults and equipment failures, tracks the status of their submitted requests.' },
];

const FEATURES = [
  { icon: '⚙', bg: '#dbeafe', title: 'Asset Lifecycle Management', desc: 'Register, track, and manage all your commercial assets from commissioning to retirement. Full hierarchy, condition history, and document management.' },
  { icon: '📅', bg: '#dcfce7', title: 'Preventive Maintenance', desc: 'Create recurring maintenance plans, generate inspection tasks automatically, track PM compliance rates. Never miss a scheduled service.' },
  { icon: '📋', bg: '#fef3c7', title: 'Work Order Orchestration', desc: 'Full work order lifecycle from fault report to verified closure. State machine with complete audit trail on every transition.' },
  { icon: '🤖', bg: '#ede9fe', title: 'AI-Assisted Dispatch', desc: 'Constraint-aware technician scoring. Hard constraints (qualifications, certification expiry) enforced automatically. Weighted soft scoring for optimization.' },
  { icon: '📦', bg: '#ffedd5', title: 'Inventory & Procurement', desc: 'Real-time stock levels, automatic reservations tied to work orders, reorder alerts, and purchase requisition workflows.' },
  { icon: '📊', bg: '#fce7f3', title: 'Analytics & Risk Scoring', desc: 'Rule-based maintenance risk scoring (0-100), MTTR, MTBF, SLA compliance, technician utilization — all with documented formulas.' },
];

const STATS = [
  { value: '7', label: 'Microservices', sub: 'Independently deployable' },
  { value: '15', label: 'Functional Modules', sub: 'Full SRS coverage' },
  { value: '9', label: 'User Roles', sub: 'Role-specific dashboards' },
  { value: '100%', label: 'Multi-tenant', sub: 'Org-scoped isolation' },
];

const STEPS = [
  { n: '1', title: 'Register Your Organization', desc: 'The first person to sign up becomes the OrgAdmin. Enter your organization name, a unique slug, and your real email address. You get full access immediately.', action: 'Register Now', link: '/register', color: '#1e40af' },
  { n: '2', title: 'Invite Your Team by Role', desc: 'After login, go to your dashboard and invite team members using their Gmail addresses. Assign each person exactly the role they need — Technician, Dispatcher, Supervisor, etc.', action: 'See All Roles', link: '#roles', color: '#0d9488' },
  { n: '3', title: 'Start Using the System', desc: 'Each role gets their own tailored dashboard. Register assets, create maintenance plans, submit work orders, dispatch technicians, and verify completions.', action: 'Sign In', link: '/login', color: '#7c3aed' },
];

const TECH = ['Node.js', 'Express.js', 'React.js', 'SQLite', 'JWT + RBAC', 'REST API', 'OpenAPI', 'Multi-tenant'];

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="lp">
      {/* Fixed Nav */}
      <nav className="lp-nav-top">
        <div className="lp-container lp-nav-inner">
          <div className="lp-nav-brand">
            <div className="lp-logo">C</div>
            <span className="lp-nav-name">CAFSO Network</span>
          </div>
          <div className="lp-nav-actions">
            <button className="lp-btn lp-btn-ghost lp-btn-sm" onClick={() => navigate('/login')}>Sign In</button>
            <button className="lp-btn lp-btn-teal lp-btn-sm" onClick={() => navigate('/register')}>Get Started</button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <div className="lp-grad-hero lp-hero">
        <div className="lp-container">
          <div className="lp-badge">
            <span className="lp-badge-dot" />
            <span className="lp-badge-text">Multi-tenant · Event-Driven · AI-Assisted</span>
          </div>
          <h1>Commercial Asset &amp;<br />Field-Service Orchestration</h1>
          <p className="lp-hero-sub">
            A multi-tenant, event-driven platform that coordinates assets, field technicians, spare parts, contracts and verification evidence — with AI-assisted dispatch and risk scoring.
          </p>
          <div className="lp-hero-actions">
            <button className="lp-btn lp-btn-teal lp-btn-lg" onClick={() => navigate('/register')}>Register Your Organization</button>
            <button className="lp-btn lp-btn-outline lp-btn-lg" onClick={() => navigate('/login')}>Sign In</button>
          </div>
          <div className="lp-tech">
            {TECH.map((t) => <span key={t}>{t}</span>)}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="lp-stats">
        <div className="lp-container">
          <div className="lp-grid4">
            {STATS.map((s) => (
              <div key={s.label} className="lp-stat">
                <div className="lp-stat-value">{s.value}</div>
                <div className="lp-stat-label">{s.label}</div>
                <div className="lp-stat-sub">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="lp-section" style={{ background: '#f8fafc' }}>
        <div className="lp-container">
          <div className="lp-head">
            <h2>Everything in one platform</h2>
            <p>From asset registration to work order closure — all connected, all audited, all real-time.</p>
          </div>
          <div className="lp-grid3">
            {FEATURES.map((f) => (
              <div key={f.title} className="lp-card lp-feature">
                <div className="lp-feature-icon" style={{ background: f.bg }}>{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* How to Get Started */}
      <div className="lp-section" style={{ background: '#fff' }}>
        <div className="lp-container">
          <div className="lp-head">
            <h2>How to get started</h2>
            <p>Set up your organization in 3 steps.</p>
          </div>
          <div className="lp-grid3" style={{ marginBottom: '3rem' }}>
            {STEPS.map((s) => (
              <div key={s.n} className="lp-card lp-step">
                <div className="lp-step-head">
                  <div className="lp-step-num" style={{ background: s.color }}>{s.n}</div>
                  <h3>{s.title}</h3>
                </div>
                <p>{s.desc}</p>
                {s.link.startsWith('#')
                  ? <a className="lp-btn lp-btn-primary lp-btn-sm" style={{ background: s.color }} href={s.link}>{s.action}</a>
                  : <button className="lp-btn lp-btn-primary lp-btn-sm" style={{ background: s.color }} onClick={() => navigate(s.link)}>{s.action}</button>}
              </div>
            ))}
          </div>

          {/* Role clarification callout */}
          <div className="lp-callout">
            <div className="lp-callout-icon">💡</div>
            <div>
              <div className="lp-callout-title">Understanding Roles</div>
              <p>
                <strong>Only the OrgAdmin registers directly.</strong> All other users (Technician, Dispatcher, Supervisor, Asset Manager, etc.) are <strong>invited by the OrgAdmin</strong> via email after registration.
                The OrgAdmin assigns each invited person their role. Each role sees a completely different dashboard with only the features relevant to their work.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Roles Section */}
      <div className="lp-section" style={{ background: '#f8fafc' }} id="roles">
        <div className="lp-container">
          <div className="lp-head">
            <h2>8 Role-Specific Dashboards</h2>
            <p>Each role sees only what they need. No clutter, no confusion.</p>
          </div>
          <div className="lp-grid4">
            {ROLES.map((r) => (
              <div key={r.title} className="lp-role">
                <div className="lp-role-head">
                  <div className="lp-role-icon" style={{ background: r.color + '18' }}>{r.icon}</div>
                  <div className="lp-role-title">{r.title}</div>
                </div>
                <p>{r.desc}</p>
                <div className="lp-role-tag">
                  {r.title === 'OrgAdmin'
                    ? <span className="lp-tag lp-tag-yellow">Registers first</span>
                    : <span className="lp-tag lp-tag-gray">Invited by OrgAdmin</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Platform Services */}
      <div className="lp-section lp-services">
        <div className="lp-container">
          <div className="lp-head lp-head-light" style={{ marginBottom: '2.5rem' }}>
            <h2>Platform Services</h2>
            <p>Asset management, maintenance, inventory, procurement and contracts — all in one integrated platform.</p>
          </div>
          <div className="lp-grid4" style={{ gap: '.75rem', marginBottom: '2rem' }}>
            <div className="lp-service">
              <div className="lp-service-head">
                <span className="lp-service-tag">Core</span>
                <span className="lp-service-name">Identity &amp; Access</span>
              </div>
              <p>Auth, JWT, RBAC, multi-tenancy, audit logs, invitations and organization management</p>
            </div>
            <div className="lp-service">
              <div className="lp-service-head">
                <span className="lp-service-tag">Ops</span>
                <span className="lp-service-name">Assets &amp; Work Orders</span>
              </div>
              <p>Asset register, maintenance plans, work order lifecycle, SLA enforcement and field activities</p>
            </div>
            <div className="lp-service">
              <div className="lp-service-head">
                <span className="lp-service-tag">Supply</span>
                <span className="lp-service-name">Inventory &amp; Procurement</span>
              </div>
              <p>Stock tracking, warehouses, reorder alerts, purchase orders and goods receipt</p>
            </div>
            <div className="lp-infra">
              <div className="lp-infra-title">Infrastructure</div>
              <div className="lp-infra-text">Node.js + Express<br />SQLite database<br />REST API + OpenAPI<br />Multi-tenant isolation</div>
            </div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="lp-section lp-cta">
        <div className="lp-container">
          <h2>Ready to get started?</h2>
          <p>Register your organization now. It takes less than 2 minutes.</p>
          <div className="lp-cta-actions">
            <button className="lp-btn lp-btn-white lp-btn-lg" onClick={() => navigate('/register')}>Register Organization</button>
            <button className="lp-btn lp-btn-outline lp-btn-lg" onClick={() => navigate('/login')}>Sign In</button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="lp-footer">
        CAFSO Network — Commercial Asset &amp; Field-Service Orchestration Network
      </div>
    </div>
  );
}
