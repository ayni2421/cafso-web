import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

const PROBLEMS = [
  { icon: '📞', text: 'Technicians miss jobs because dispatch happens over WhatsApp and phone calls.' },
  { icon: '📄', text: 'Maintenance records live in spreadsheets — if they exist at all.' },
  { icon: '🔩', text: 'Parts run out in the middle of a job because nobody tracked stock levels.' },
  { icon: '⏰', text: 'SLA deadlines are missed and nobody is notified until the customer complains.' },
  { icon: '🗂️', text: 'Asset history is scattered across emails, notebooks and old work orders.' },
  { icon: '👁️', text: 'Managers have no live view of what their field teams are actually doing.' },
];

const BENEFITS = [
  {
    icon: '⚡',
    color: '#f59e0b',
    title: 'Dispatch in seconds, not minutes',
    desc: 'Open jobs are assigned to the right technician automatically based on availability, skills and location. No more calling around.',
  },
  {
    icon: '📍',
    color: '#3b82f6',
    title: 'Know where every asset stands',
    desc: 'Every machine, vehicle or facility asset has a live status, full maintenance history and risk score — always up to date.',
  },
  {
    icon: '🛠️',
    color: '#16a34a',
    title: 'Preventive maintenance that actually runs',
    desc: 'Set a maintenance schedule once. The platform generates work orders automatically and tracks whether they were completed on time.',
  },
  {
    icon: '📦',
    color: '#dc2626',
    title: 'Parts when you need them',
    desc: 'Real-time stock levels across all warehouses. Low-stock alerts fire before you run out. Purchase orders raised in one click.',
  },
  {
    icon: '📋',
    color: '#7c3aed',
    title: 'Full audit trail, zero paperwork',
    desc: 'Every work order, approval, parts request and status change is logged automatically. Compliance reports generate themselves.',
  },
  {
    icon: '📊',
    color: '#0d9488',
    title: 'Live operations dashboard',
    desc: 'Managers see open jobs, overdue work orders, SLA breaches and technician utilization — all on one screen, in real time.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Register your organization',
    desc: 'Takes two minutes. Enter your company name and you get full access immediately — no credit card, no setup fees.',
    color: '#1e40af',
  },
  {
    n: '02',
    title: 'Invite your team',
    desc: 'Send email invitations to your technicians, dispatchers and managers. They join with one click and see only what their role needs.',
    color: '#0d9488',
  },
  {
    n: '03',
    title: 'Start working',
    desc: 'Register your first asset, raise a work order, dispatch a technician. Everything is tracked from that moment forward.',
    color: '#7c3aed',
  },
];

const QUOTES = [
  {
    text: 'Before this, our technicians would show up to jobs without parts. Now the system flags low stock before it becomes a problem.',
    name: 'Operations Manager',
    company: 'Industrial Services',
  },
  {
    text: 'We used to spend Monday mornings just figuring out what happened last week. Now the report is there when we open the dashboard.',
    name: 'Maintenance Supervisor',
    company: 'Facilities Management',
  },
  {
    text: 'Dispatch used to mean a lot of phone calls. Now I assign 20 jobs in the time it used to take to assign five.',
    name: 'Field Dispatcher',
    company: 'Equipment Services',
  },
];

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
              <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
                <circle cx="18" cy="18" r="17" fill="none" stroke="#38bdf8" strokeWidth="2" />
                <path d="M18 7l3 6.2 6.8.9-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.8-.9z" fill="#38bdf8" />
                <path d="M11 28c2.5 1.8 5.2 2.7 7 2.7s4.5-.9 7-2.7" stroke="#22c55e" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="lp-nav-name">CAFSO</div>
              <div className="lp-nav-sub">Field Service Operations</div>
            </div>
          </div>
          <div className="lp-nav-links lp-hide-mobile">
            <a href="#why">Why CAFSO</a>
            <a href="#benefits">Benefits</a>
            <a href="#how">How it works</a>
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
            Built for field service operations teams
          </div>
          <h1 className="lp-hero-title">
            Stop managing your<br className="lp-hide-mobile" /> field team with<br className="lp-hide-mobile" />
            <span className="lp-hero-accent"> spreadsheets and WhatsApp.</span>
          </h1>
          <p className="lp-hero-sub">
            CAFSO gives your operations team one place to manage assets, dispatch technicians, track work orders,
            control spare parts stock and enforce service contracts — with every action logged automatically.
          </p>
          <div className="lp-hero-cta">
            <button className="lp-btn lp-btn-teal lp-btn-lg" onClick={() => navigate('/register')}>
              Start for free — no credit card
            </button>
            <button className="lp-btn lp-btn-ghost lp-btn-lg" onClick={() => navigate('/login')}>
              Sign in to your workspace
            </button>
          </div>
          <div className="lp-hero-note">
            Your team can be up and running in under 10 minutes
          </div>
        </div>
      </section>

      {/* ── Problem ── */}
      <section className="lp-section lp-section-white" id="why">
        <div className="lp-container">
          <div className="lp-section-head">
            <div className="lp-section-pill">Sound familiar?</div>
            <h2>Field operations teams waste hours every day on problems the right software solves.</h2>
          </div>
          <div className="lp-problems-grid">
            {PROBLEMS.map(p => (
              <div key={p.text} className="lp-problem-card">
                <span className="lp-problem-icon">{p.icon}</span>
                <p>{p.text}</p>
              </div>
            ))}
          </div>
          <div className="lp-problem-cta">
            <p className="lp-problem-cta-text">If any of these describe your team, CAFSO fixes them — all of them.</p>
            <button className="lp-btn lp-btn-primary lp-btn-lg" onClick={() => navigate('/register')}>
              See it for yourself →
            </button>
          </div>
        </div>
      </section>

      {/* ── Benefits ── */}
      <section className="lp-section lp-section-light" id="benefits">
        <div className="lp-container">
          <div className="lp-section-head">
            <div className="lp-section-pill">What you get</div>
            <h2>Everything your operations team needs to run smoothly.</h2>
            <p>Not a list of features — real outcomes your team will feel on day one.</p>
          </div>
          <div className="lp-benefits-grid">
            {BENEFITS.map(b => (
              <div key={b.title} className="lp-benefit-card">
                <div className="lp-benefit-icon" style={{ background: b.color + '18', color: b.color }}>{b.icon}</div>
                <h3>{b.title}</h3>
                <p>{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Social proof ── */}
      <section className="lp-section lp-section-dark">
        <div className="lp-container">
          <div className="lp-section-head lp-section-head-light">
            <h2>What operations teams say</h2>
          </div>
          <div className="lp-quotes-grid">
            {QUOTES.map(q => (
              <div key={q.name} className="lp-quote-card">
                <div className="lp-quote-marks">"</div>
                <p className="lp-quote-text">{q.text}</p>
                <div className="lp-quote-author">
                  <div className="lp-quote-name">{q.name}</div>
                  <div className="lp-quote-company">{q.company}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="lp-section lp-section-white" id="how">
        <div className="lp-container">
          <div className="lp-section-head">
            <div className="lp-section-pill">Getting started</div>
            <h2>Your team is up and running in 3 steps.</h2>
            <p>No IT department required. No setup fees. No long onboarding.</p>
          </div>
          <div className="lp-steps-grid">
            {STEPS.map((s, i) => (
              <div key={s.n} className="lp-step-card">
                <div className="lp-step-number" style={{ background: s.color }}>{s.n}</div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
                {i === 0 && (
                  <button className="lp-step-link" style={{ color: s.color }} onClick={() => navigate('/register')}>
                    Register now →
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="lp-callout">
            <div className="lp-callout-icon">💡</div>
            <div>
              <strong>How team access works</strong>
              <p>
                The person who registers becomes the Organization Admin and has full access.
                Everyone else — technicians, dispatchers, managers, supervisors — receives a secure email invitation.
                Each person joins with one click and sees only the tools relevant to their job.
                No shared passwords. No manual configuration.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="lp-cta-section">
        <div className="lp-container lp-cta-inner">
          <div className="lp-cta-text">
            <h2>Ready to bring order to your operations?</h2>
            <p>
              Register your organization in two minutes. Invite your team. Start dispatching, tracking
              and reporting from day one — no credit card, no setup fees.
            </p>
          </div>
          <div className="lp-cta-actions">
            <button className="lp-btn lp-btn-teal lp-btn-lg" onClick={() => navigate('/register')}>
              Register for free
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
              <svg viewBox="0 0 36 36" width="26" height="26" aria-hidden="true">
                <circle cx="18" cy="18" r="17" fill="none" stroke="#38bdf8" strokeWidth="2" />
                <path d="M18 7l3 6.2 6.8.9-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.8-.9z" fill="#38bdf8" />
              </svg>
            </div>
            <div>
              <div className="lp-footer-name">CAFSO</div>
              <div className="lp-footer-tagline">Field Service Operations Platform</div>
            </div>
          </div>
          <nav className="lp-footer-links" aria-label="Footer navigation">
            <button onClick={() => navigate('/register')}>Register</button>
            <button onClick={() => navigate('/login')}>Sign In</button>
            <a href="#why">Why CAFSO</a>
            <a href="#benefits">Benefits</a>
            <a href="#how">How it works</a>
          </nav>
          <div className="lp-footer-copy">© {new Date().getFullYear()} CAFSO. All rights reserved.</div>
        </div>
      </footer>

    </div>
  );
}
