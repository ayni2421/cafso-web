export type SubItem = {
  label: string;
  to: string;
  roles?: string[];
};

export type NavItem = {
  key: string;
  label: string;
  icon: string;
  to?: string;
  roles?: string[];
  subItems?: SubItem[];
};

export type NavSection = {
  title?: string;
  items: NavItem[];
};

export const ALL_ORG_ROLES = [
  'ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','DISPATCHER',
  'TECHNICIAN','INVENTORY_MANAGER','CONTRACT_MANAGER','SUPERVISOR','REQUESTER',
] as const;

export type OrgRole = typeof ALL_ORG_ROLES[number];
export type AnyRole = OrgRole | 'PLATFORM_ADMIN';

export const NAV_CONFIG: NavSection[] = [
  // Dashboard (no submenu)
  {
    items: [
      {
        key: 'dashboard',
        label: 'Dashboard',
        icon: 'dashboard',
        to: '/',
        roles: [...ALL_ORG_ROLES],
      },
    ],
  },

  // Operations
  {
    title: 'Operations',
    items: [
      {
        key: 'operations',
        label: 'Work Orders & Operations',
        icon: 'workorders',
        roles: ['ORG_ADMIN', 'MAINTENANCE_MANAGER', 'DISPATCHER', 'SUPERVISOR', 'TECHNICIAN', 'ASSET_MANAGER', 'REQUESTER'],
        subItems: [
          { label: 'Work Orders', to: '/work-orders' },
          { label: 'Maintenance Requests', to: '/maintenance-requests' },
          { label: 'Dispatch & Scheduling', to: '/dispatch', roles: ['ORG_ADMIN', 'DISPATCHER', 'MAINTENANCE_MANAGER', 'SUPERVISOR'] },
          { label: 'Field Activities', to: '/field-activities' },
          { label: 'Work Order Calendar', to: '/work-orders/calendar' },
          { label: 'Work Order History', to: '/work-orders/history' },
        ],
      },
    ],
  },

  // Asset Management
  {
    title: 'Asset Management',
    items: [
      {
        key: 'assets',
        label: 'Asset Management',
        icon: 'assets',
        roles: ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER', 'SUPERVISOR', 'DISPATCHER', 'TECHNICIAN'],
        subItems: [
          { label: 'All Assets', to: '/assets' },
          { label: 'Asset Categories', to: '/assets/categories', roles: ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'] },
          { label: 'Asset Locations', to: '/assets/locations', roles: ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'] },
          { label: 'Maintenance Plans', to: '/plans', roles: ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'] },
          { label: 'Maintenance History', to: '/assets/maintenance-history' },
          { label: 'Asset Inspections', to: '/assets/inspections' },
          { label: 'Asset Lifecycle', to: '/assets/lifecycle', roles: ['ORG_ADMIN', 'ASSET_MANAGER'] },
        ],
      },
    ],
  },

  // Inventory Management
  {
    title: 'Inventory Management',
    items: [
      {
        key: 'inventory',
        label: 'Inventory Management',
        icon: 'inventory',
        roles: ['ORG_ADMIN', 'INVENTORY_MANAGER'],
        subItems: [
          { label: 'Inventory Overview', to: '/inventory' },
          { label: 'Stock Items', to: '/inventory/items' },
          { label: 'Warehouses', to: '/inventory/warehouses' },
          { label: 'Stock Movements', to: '/inventory/movements' },
          { label: 'Stock Reservations', to: '/inventory/reservations' },
          { label: 'Low Stock & Reorder Alerts', to: '/inventory/alerts' },
        ],
      },
    ],
  },

  // Procurement
  {
    title: 'Procurement',
    items: [
      {
        key: 'procurement',
        label: 'Procurement',
        icon: 'file',
        roles: ['ORG_ADMIN', 'INVENTORY_MANAGER'],
        subItems: [
          { label: 'Suppliers', to: '/procurement/suppliers' },
          { label: 'Purchase Requests', to: '/procurement/requests' },
          { label: 'Purchase Orders', to: '/procurement/orders' },
          { label: 'Goods Receipts', to: '/procurement/receipts' },
          { label: 'Procurement History', to: '/procurement/history' },
        ],
      },
    ],
  },

  // Contracts & SLA
  {
    title: 'Contracts & SLA',
    items: [
      {
        key: 'contracts',
        label: 'Contracts & SLA',
        icon: 'contracts',
        roles: ['ORG_ADMIN', 'CONTRACT_MANAGER', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'ASSET_MANAGER'],
        subItems: [
          { label: 'Contracts', to: '/contracts' },
          { label: 'Service Agreements', to: '/contracts/agreements' },
          { label: 'SLA Policies', to: '/contracts/sla-policies' },
          { label: 'SLA Monitoring', to: '/contracts/sla-monitoring' },
          { label: 'Contract Expiry', to: '/contracts/expiry' },
        ],
      },
    ],
  },

  // Reports & Analytics
  {
    title: 'Reports & Analytics',
    items: [
      {
        key: 'reports',
        label: 'Reports & Analytics',
        icon: 'reports',
        roles: ['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'DISPATCHER', 'ASSET_MANAGER', 'CONTRACT_MANAGER'],
        subItems: [
          { label: 'Operations Reports', to: '/reports/operations' },
          { label: 'Asset Reports', to: '/reports/assets' },
          { label: 'Maintenance Reports', to: '/reports/maintenance' },
          { label: 'Inventory Reports', to: '/reports/inventory', roles: ['ORG_ADMIN', 'INVENTORY_MANAGER', 'SUPERVISOR'] },
          { label: 'Procurement Reports', to: '/reports/procurement', roles: ['ORG_ADMIN', 'INVENTORY_MANAGER'] },
          { label: 'SLA Reports', to: '/reports/sla', roles: ['ORG_ADMIN', 'CONTRACT_MANAGER', 'SUPERVISOR', 'MAINTENANCE_MANAGER'] },
          { label: 'Custom Reports', to: '/reports/custom', roles: ['ORG_ADMIN'] },
        ],
      },
    ],
  },

  // Administration
  {
    title: 'Administration',
    items: [
      {
        key: 'admin',
        label: 'Administration',
        icon: 'admin',
        roles: ['ORG_ADMIN'],
        subItems: [
          { label: 'Users & Employees', to: '/admin/users' },
          { label: 'Roles & Permissions', to: '/admin/roles' },
          { label: 'Departments & Teams', to: '/admin/departments' },
          { label: 'Company Settings', to: '/admin/settings' },
          { label: 'Locations & Branches', to: '/admin/locations' },
          { label: 'Audit Logs', to: '/admin/audit' },
          { label: 'Integrations', to: '/admin/integrations' },
        ],
      },
    ],
  },

  // Smart Insights
  {
    title: 'Smart Insights',
    items: [
      {
        key: 'insights',
        label: 'Smart Insights',
        icon: 'sparkle',
        roles: ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER', 'SUPERVISOR'],
        subItems: [
          { label: 'AI Overview', to: '/insights' },
          { label: 'Maintenance Insights', to: '/insights/maintenance' },
          { label: 'Asset Risk Analysis', to: '/insights/asset-risk' },
          { label: 'Operational Recommendations', to: '/insights/recommendations' },
        ],
      },
    ],
  },
];

// Fixed bottom section — always rendered after all org nav sections
export const BOTTOM_NAV: NavSection = {
  items: [
    { key: 'help', label: 'Help & Support', icon: 'help', to: '/help' },
    { key: 'settings', label: 'Settings', icon: 'settings', to: '/settings' },
    // Sign Out is handled as a button in Layout, not a NavLink
  ],
};

// Platform administrator nav — shown when isPlatformAdmin is true
export const PLATFORM_NAV: NavSection = {
  items: [
    { key: 'platform', label: 'Platform Dashboard', icon: 'platform', to: '/platform' },
  ],
};
