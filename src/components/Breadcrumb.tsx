import React from 'react';
import { Link, useLocation } from 'react-router-dom';

type Segment = { label: string; to?: string };
type BreadcrumbEntry = { segments: Segment[] };
type BreadcrumbMap = Record<string, BreadcrumbEntry>;

export const BREADCRUMB_MAP: BreadcrumbMap = {
  // Operations
  '/work-orders': { segments: [{ label: 'Home', to: '/' }, { label: 'Work Orders' }] },
  '/maintenance-requests': { segments: [{ label: 'Home', to: '/' }, { label: 'Operations', to: '/work-orders' }, { label: 'Maintenance Requests' }] },
  '/dispatch': { segments: [{ label: 'Home', to: '/' }, { label: 'Operations', to: '/work-orders' }, { label: 'Dispatch & Scheduling' }] },
  '/field-activities': { segments: [{ label: 'Home', to: '/' }, { label: 'Operations', to: '/work-orders' }, { label: 'Field Activities' }] },
  '/work-orders/calendar': { segments: [{ label: 'Home', to: '/' }, { label: 'Operations', to: '/work-orders' }, { label: 'Work Order Calendar' }] },
  '/work-orders/history': { segments: [{ label: 'Home', to: '/' }, { label: 'Operations', to: '/work-orders' }, { label: 'Work Order History' }] },
  // Assets
  '/assets': { segments: [{ label: 'Home', to: '/' }, { label: 'Asset Management' }, { label: 'All Assets' }] },
  '/assets/categories': { segments: [{ label: 'Home', to: '/' }, { label: 'Asset Management', to: '/assets' }, { label: 'Asset Categories' }] },
  '/assets/locations': { segments: [{ label: 'Home', to: '/' }, { label: 'Asset Management', to: '/assets' }, { label: 'Asset Locations' }] },
  '/assets/maintenance-history': { segments: [{ label: 'Home', to: '/' }, { label: 'Asset Management', to: '/assets' }, { label: 'Maintenance History' }] },
  '/assets/inspections': { segments: [{ label: 'Home', to: '/' }, { label: 'Asset Management', to: '/assets' }, { label: 'Asset Inspections' }] },
  '/assets/lifecycle': { segments: [{ label: 'Home', to: '/' }, { label: 'Asset Management', to: '/assets' }, { label: 'Asset Lifecycle' }] },
  '/plans': { segments: [{ label: 'Home', to: '/' }, { label: 'Asset Management', to: '/assets' }, { label: 'Maintenance Plans' }] },
  // Inventory
  '/inventory': { segments: [{ label: 'Home', to: '/' }, { label: 'Inventory Management' }, { label: 'Overview' }] },
  '/inventory/items': { segments: [{ label: 'Home', to: '/' }, { label: 'Inventory Management', to: '/inventory' }, { label: 'Stock Items' }] },
  '/inventory/warehouses': { segments: [{ label: 'Home', to: '/' }, { label: 'Inventory Management', to: '/inventory' }, { label: 'Warehouses' }] },
  '/inventory/movements': { segments: [{ label: 'Home', to: '/' }, { label: 'Inventory Management', to: '/inventory' }, { label: 'Stock Movements' }] },
  '/inventory/reservations': { segments: [{ label: 'Home', to: '/' }, { label: 'Inventory Management', to: '/inventory' }, { label: 'Stock Reservations' }] },
  '/inventory/alerts': { segments: [{ label: 'Home', to: '/' }, { label: 'Inventory Management', to: '/inventory' }, { label: 'Low Stock & Reorder Alerts' }] },
  // Procurement
  '/procurement': { segments: [{ label: 'Home', to: '/' }, { label: 'Procurement' }, { label: 'Overview' }] },
  '/procurement/suppliers': { segments: [{ label: 'Home', to: '/' }, { label: 'Procurement', to: '/procurement' }, { label: 'Suppliers' }] },
  '/procurement/requests': { segments: [{ label: 'Home', to: '/' }, { label: 'Procurement', to: '/procurement' }, { label: 'Purchase Requests' }] },
  '/procurement/orders': { segments: [{ label: 'Home', to: '/' }, { label: 'Procurement', to: '/procurement' }, { label: 'Purchase Orders' }] },
  '/procurement/receipts': { segments: [{ label: 'Home', to: '/' }, { label: 'Procurement', to: '/procurement' }, { label: 'Goods Receipts' }] },
  '/procurement/history': { segments: [{ label: 'Home', to: '/' }, { label: 'Procurement', to: '/procurement' }, { label: 'Procurement History' }] },
  // Contracts
  '/contracts': { segments: [{ label: 'Home', to: '/' }, { label: 'Contracts & SLA' }, { label: 'Contracts' }] },
  '/contracts/agreements': { segments: [{ label: 'Home', to: '/' }, { label: 'Contracts & SLA', to: '/contracts' }, { label: 'Service Agreements' }] },
  '/contracts/sla-policies': { segments: [{ label: 'Home', to: '/' }, { label: 'Contracts & SLA', to: '/contracts' }, { label: 'SLA Policies' }] },
  '/contracts/sla-monitoring': { segments: [{ label: 'Home', to: '/' }, { label: 'Contracts & SLA', to: '/contracts' }, { label: 'SLA Monitoring' }] },
  '/contracts/expiry': { segments: [{ label: 'Home', to: '/' }, { label: 'Contracts & SLA', to: '/contracts' }, { label: 'Contract Expiry' }] },
  // Reports
  '/reports': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics' }, { label: 'Overview' }] },
  '/reports/operations': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics', to: '/reports' }, { label: 'Operations Reports' }] },
  '/reports/assets': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics', to: '/reports' }, { label: 'Asset Reports' }] },
  '/reports/maintenance': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics', to: '/reports' }, { label: 'Maintenance Reports' }] },
  '/reports/inventory': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics', to: '/reports' }, { label: 'Inventory Reports' }] },
  '/reports/procurement': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics', to: '/reports' }, { label: 'Procurement Reports' }] },
  '/reports/sla': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics', to: '/reports' }, { label: 'SLA Reports' }] },
  '/reports/custom': { segments: [{ label: 'Home', to: '/' }, { label: 'Reports & Analytics', to: '/reports' }, { label: 'Custom Reports' }] },
  // Administration
  '/admin': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration' }, { label: 'Overview' }] },
  '/admin/users': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration', to: '/admin' }, { label: 'Users & Employees' }] },
  '/admin/roles': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration', to: '/admin' }, { label: 'Roles & Permissions' }] },
  '/admin/departments': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration', to: '/admin' }, { label: 'Departments & Teams' }] },
  '/admin/settings': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration', to: '/admin' }, { label: 'Company Settings' }] },
  '/admin/locations': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration', to: '/admin' }, { label: 'Locations & Branches' }] },
  '/admin/audit': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration', to: '/admin' }, { label: 'Audit Logs' }] },
  '/admin/integrations': { segments: [{ label: 'Home', to: '/' }, { label: 'Administration', to: '/admin' }, { label: 'Integrations' }] },
  // Smart Insights
  '/insights': { segments: [{ label: 'Home', to: '/' }, { label: 'Smart Insights' }, { label: 'AI Overview' }] },
  '/insights/maintenance': { segments: [{ label: 'Home', to: '/' }, { label: 'Smart Insights', to: '/insights' }, { label: 'Maintenance Insights' }] },
  '/insights/asset-risk': { segments: [{ label: 'Home', to: '/' }, { label: 'Smart Insights', to: '/insights' }, { label: 'Asset Risk Analysis' }] },
  '/insights/recommendations': { segments: [{ label: 'Home', to: '/' }, { label: 'Smart Insights', to: '/insights' }, { label: 'Operational Recommendations' }] },
  // Profile & account
  '/profile': { segments: [{ label: 'Home', to: '/' }, { label: 'My Profile' }] },
  '/my-tasks': { segments: [{ label: 'Home', to: '/' }, { label: 'My Tasks' }] },
  '/help': { segments: [{ label: 'Home', to: '/' }, { label: 'Help & Support' }] },
  '/settings': { segments: [{ label: 'Home', to: '/' }, { label: 'Settings' }] },
  '/settings/account': { segments: [{ label: 'Home', to: '/' }, { label: 'Settings', to: '/settings' }, { label: 'Account Settings' }] },
  '/settings/security': { segments: [{ label: 'Home', to: '/' }, { label: 'Settings', to: '/settings' }, { label: 'Security & Password' }] },
  '/settings/sessions': { segments: [{ label: 'Home', to: '/' }, { label: 'Settings', to: '/settings' }, { label: 'Active Sessions' }] },
  // Technician workspace
  '/technician': { segments: [{ label: 'Field Workspace' }] },
  '/technician/parts': { segments: [{ label: 'Field Workspace', to: '/technician' }, { label: 'My Part Requests' }] },
};

const ROOT_PATHS = new Set(['/', '/technician', '/platform']);

export function Breadcrumb() {
  const location = useLocation();
  const path = location.pathname;

  if (ROOT_PATHS.has(path)) return null;

  const entry = BREADCRUMB_MAP[path];
  if (!entry) {
    if (import.meta.env.DEV) {
      console.warn('[Breadcrumb] No entry for path:', path);
    }
    return null;
  }

  const { segments } = entry;

  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {segments.map((seg, i) => {
        const isLast = i === segments.length - 1;
        return (
          <React.Fragment key={i}>
            {i > 0 && <span className="breadcrumb-sep" aria-hidden="true">/</span>}
            {isLast || !seg.to
              ? <span className="breadcrumb-current">{seg.label}</span>
              : <Link to={seg.to} className="breadcrumb-link">{seg.label}</Link>
            }
          </React.Fragment>
        );
      })}
    </nav>
  );
}
