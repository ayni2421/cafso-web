import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Icon } from '../components/Icon';

const GUIDE_STEPS = [
  {
    icon: 'building',
    title: '1. Set up your organization',
    text: 'An Organization Administrator adds locations, teams, users and assets. Invite each person with the role that matches their job.',
    link: { label: 'Administration', to: '/admin/users', roles: ['ORG_ADMIN'] },
  },
  {
    icon: 'assets',
    title: '2. Register your assets',
    text: 'Add each asset with a code, location, category and photo. Add a maintenance plan to schedule recurring checks and service.',
    link: { label: 'Assets', to: '/assets' },
  },
  {
    icon: 'workorders',
    title: '3. Report and dispatch work',
    text: 'Any user can report a fault. A dispatcher assigns a technician. The technician records work and a photo. A supervisor verifies the job.',
    link: { label: 'Work Orders', to: '/work-orders' },
  },
  {
    icon: 'reports',
    title: '4. Track stock, contracts and results',
    text: 'Keep spare parts in stock, order from suppliers, watch SLA deadlines, and use reports and Smart Insights to find risks.',
    link: { label: 'Reports', to: '/reports/operations', roles: ['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'DISPATCHER', 'ASSET_MANAGER', 'CONTRACT_MANAGER'] },
  },
];

const COMMON_TASKS = [
  { task: 'Report a broken asset or a fault', roles: 'All users', to: '/work-orders', action: 'Open Work Orders, then select Report Fault.' },
  { task: 'Assign a job to a technician', roles: 'Dispatcher, Operations Manager, Org Admin', to: '/dispatch', action: 'Open Dispatch & Scheduling and pick a technician.' },
  { task: 'Record work and send it for verification', roles: 'Technician', to: '/my-tasks', action: 'Open My Tasks, then accept, start and submit the job.' },
  { task: 'Verify completed work', roles: 'Supervisor, Org Admin', to: '/work-orders', action: 'Open the submitted job and approve or return it.' },
  { task: 'Add stock or approve a spare part request', roles: 'Inventory Officer, Org Admin', to: '/inventory', action: 'Use Inventory Overview and the requisition list.' },
  { task: 'Create a purchase order', roles: 'Inventory Officer, Org Admin', to: '/procurement/orders', action: 'Add a supplier, then create a purchase order.' },
  { task: 'Check contract dates and SLA health', roles: 'Contract Manager, Supervisor, Org Admin', to: '/contracts', action: 'Open Contracts & SLA and use SLA Monitoring.' },
  { task: 'Invite a team member', roles: 'Org Admin', to: '/admin/users', action: 'Open Administration, then send an invitation by role.' },
];

const FAQ = [
  {
    q: 'Why can I not see a menu item?',
    a: 'Each menu item is shown only for roles that can use it. Ask your Organization Administrator if you need a different role in your organization.',
  },
  {
    q: 'How do I switch to another organization?',
    a: 'If you belong to more than one organization, use the organization picker in the top bar. Each organization keeps its own data.',
  },
  {
    q: 'A job is waiting for my review. What do I do?',
    a: 'Open Work Orders, find the job with status Submitted, and select Approve & Complete or Return for Correction. A note is needed when you return a job.',
  },
  {
    q: 'The SLA timer is counting down but work is blocked.',
    a: 'A Supervisor, Operations Manager, Contract Manager or Org Admin can pause the SLA timer on the job. Resume it when work starts again.',
  },
  {
    q: 'I forgot my password.',
    a: 'Sign out, open the sign-in page, and select Forgot password. You can also send yourself a reset link from Settings, then Security & Password.',
  },
  {
    q: 'Can I download data for a spreadsheet?',
    a: 'Yes. Work Orders has Export CSV on the lists and history with filters. Reports also has export options for many tables.',
  },
  {
    q: 'Why does an organization stay pending?',
    a: 'A new organization needs verification by a Platform Administrator before its users can sign in. The Platform Admin can verify, reject, suspend or activate an organization.',
  },
  {
    q: 'My photo upload failed.',
    a: 'Evidence and asset photos must be JPEG, PNG or WebP and 2 MB or smaller. Choose a smaller image and try again.',
  },
];

const ROLE_GUIDE = [
  { role: 'Organization Administrator', focus: 'Full access. Manage users, company settings, audit logs and all modules.' },
  { role: 'Asset Officer', focus: 'Register assets, keep asset details current, and review asset risk.' },
  { role: 'Operations Manager', focus: 'Plan maintenance, watch plan compliance and oversee daily operations.' },
  { role: 'Dispatch Officer', focus: 'Assign new fault reports to technicians and balance their workload.' },
  { role: 'Technician', focus: 'Accept assigned jobs, do the work, add a photo, and submit for verification.' },
  { role: 'Inventory Officer', focus: 'Manage stock, spare parts, suppliers, purchase orders and goods receipts.' },
  { role: 'Contract Manager', focus: 'Track contracts, expiry dates and SLA policy coverage.' },
  { role: 'Maintenance Supervisor', focus: 'Verify completed work, approve requests and protect SLA compliance.' },
  { role: 'Requester', focus: 'Report faults on your equipment and follow the repair progress.' },
];

export default function Help() {
  const { role } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const visibleSteps = GUIDE_STEPS.map((s) => ({
    ...s,
    link: s.link && (!s.link.roles || s.link.roles.includes(role)) ? s.link : undefined,
  }));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Help &amp; Support</h1>
          <p>Short guides for daily work in CAFSO, common questions, and where to get help.</p>
        </div>
        <div className="page-head-actions">
          <a className="btn btn-outline btn-sm" href={API_BASE + '/api/docs'} target="_blank" rel="noreferrer">
            <Icon name="file" size={15} /> API Docs
          </a>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Getting started</h3><p>Four steps from setup to daily work</p></div>
        </div>
        <div className="form-grid-2">
          {visibleSteps.map((s) => (
            <div className="sub-card" key={s.title}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Icon name={s.icon} size={18} />
                <h4 style={{ margin: 0 }}>{s.title}</h4>
              </div>
              <p className="muted small" style={{ marginBottom: 8 }}>{s.text}</p>
              {s.link && <Link className="link-btn" to={s.link.to}>{s.link.label} →</Link>}
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Common tasks</h3><p>Where to go for the work you do most</p></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Task</th><th className="hide-sm">Who can do it</th><th>Where</th></tr>
            </thead>
            <tbody>
              {COMMON_TASKS.map((t) => (
                <tr key={t.task}>
                  <td><strong>{t.task}</strong><div className="muted small">{t.action}</div></td>
                  <td className="hide-sm">{t.roles}</td>
                  <td><Link className="link-btn" to={t.to}>Open →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Role guide</h3><p>What each role sees and does</p></div>
        </div>
        <div className="info-grid">
          {ROLE_GUIDE.map((r) => (
            <div key={r.role}>
              <span>{r.role}</span>
              <strong style={{ fontWeight: 500 }}>{r.focus}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Frequently asked questions</h3><p>Select a question to see the answer</p></div>
        </div>
        <div className="form-stack">
          {FAQ.map((f, idx) => (
            <div className="sub-card" key={f.q}>
              <button
                className="link-btn"
                style={{ fontWeight: 600, color: 'inherit', textAlign: 'left', width: '100%' }}
                aria-expanded={openFaq === idx}
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              >
                {f.q}
              </button>
              {openFaq === idx && <p className="muted small" style={{ marginTop: 8 }}>{f.a}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h3>Need more help?</h3><p>Contact your organization team or the platform team</p></div>
        </div>
        <div className="form-stack">
          <p className="muted small">
            For access, role changes or company data, ask your Organization Administrator.
            For sign-in or organization verification problems, ask the CAFSO platform team.
          </p>
          <div className="row-actions">
            <Link className="btn btn-outline btn-sm" to="/settings/account"><Icon name="settings" size={15} /> Account Settings</Link>
            <Link className="btn btn-outline btn-sm" to="/settings/security"><Icon name="shield" size={15} /> Security &amp; Password</Link>
            {role === 'ORG_ADMIN' && <Link className="btn btn-outline btn-sm" to="/admin/users"><Icon name="users" size={15} /> Manage Team</Link>}
          </div>
        </div>
      </section>
    </div>
  );
}
