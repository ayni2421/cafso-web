import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import TechnicianDashboard from './pages/TechnicianDashboard';
import Assets from './pages/Assets';
import Plans from './pages/Plans';
import WorkOrders from './pages/WorkOrders';
import Inventory from './pages/Inventory';
import Contracts from './pages/Contracts';
import Reports from './pages/Reports';
import Admin from './pages/Admin';
import Platform from './pages/Platform';
import { AcceptInvitePage, ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/Auth';
import Procurement from './pages/Procurement';
import Insights from './pages/Insights';
import Profile from './pages/Profile';
import MyTasks from './pages/MyTasks';
import Help from './pages/Help';
import Settings from './pages/Settings';
import Landing from './pages/Landing';

function FullPageLoading() {
  return (
    <div className="full-loader">
      <span className="spinner spinner-dark" />
      <span>Loading CAFSO...</span>
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoading />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function RequireRole({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { role, user } = useAuth();
  if (roles.includes('PLATFORM_ADMIN') && user?.isPlatformAdmin) return <>{children}</>;
  if (!roles.includes(role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

// The home route shows the public landing page to guests. Signed-in users go to
// the shared organization dashboard, the field workspace for technicians, or the
// platform dashboard for platform-only administrators.
function RootRoute() {
  const { role, user, loading } = useAuth();
  if (loading) return <FullPageLoading />;
  if (!user) return <Landing />;
  if (role === 'TECHNICIAN') return <Navigate to="/technician" replace />;
  if (!role) {
    if (user.isPlatformAdmin) return <Navigate to="/platform" replace />;
    return <Navigate to="/login" replace />;
  }
  return <Layout />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />
      <Route path="/" element={<RootRoute />}>
        <Route index element={<Dashboard />} />
      </Route>
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="technician" element={<RequireRole roles={['TECHNICIAN']}><TechnicianDashboard /></RequireRole>} />
        <Route path="technician/parts" element={<RequireRole roles={['TECHNICIAN']}><TechnicianDashboard initialView="parts" /></RequireRole>} />
        <Route path="assets" element={<Assets />} />
        <Route path="assets/categories" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER']}><Assets initialTab="categories" /></RequireRole>} />
        <Route path="assets/locations" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER']}><Assets initialTab="locations" /></RequireRole>} />
        <Route path="assets/maintenance-history" element={<Assets initialTab="maintenance-history" />} />
        <Route path="assets/inspections" element={<Assets initialTab="inspections" />} />
        <Route path="assets/lifecycle" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER']}><Assets initialTab="lifecycle" /></RequireRole>} />
        <Route path="assets/risk" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','SUPERVISOR']}><Assets initialTab="risk" /></RequireRole>} />
        <Route path="work-orders" element={<WorkOrders />} />
        <Route path="maintenance-requests" element={<WorkOrders initialTab="maintenance-requests" />} />
        <Route path="dispatch" element={<RequireRole roles={['ORG_ADMIN','DISPATCHER','MAINTENANCE_MANAGER','SUPERVISOR']}><WorkOrders initialTab="dispatch" /></RequireRole>} />
        <Route path="field-activities" element={<WorkOrders initialTab="field-activities" />} />
        <Route path="work-orders/calendar" element={<WorkOrders initialTab="calendar" />} />
        <Route path="work-orders/history" element={<WorkOrders initialTab="history" />} />
        <Route path="plans" element={<RequireRole roles={['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER']}><Plans /></RequireRole>} />
        <Route path="contracts" element={<RequireRole roles={['ORG_ADMIN', 'CONTRACT_MANAGER', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'ASSET_MANAGER']}><Contracts /></RequireRole>} />
        <Route path="contracts/agreements" element={<RequireRole roles={['ORG_ADMIN','CONTRACT_MANAGER','SUPERVISOR','MAINTENANCE_MANAGER','ASSET_MANAGER']}><Contracts initialTab="agreements" /></RequireRole>} />
        <Route path="contracts/sla-policies" element={<RequireRole roles={['ORG_ADMIN','CONTRACT_MANAGER','SUPERVISOR','MAINTENANCE_MANAGER','ASSET_MANAGER']}><Contracts initialTab="sla-policies" /></RequireRole>} />
        <Route path="contracts/sla-monitoring" element={<RequireRole roles={['ORG_ADMIN','CONTRACT_MANAGER','SUPERVISOR','MAINTENANCE_MANAGER','ASSET_MANAGER']}><Contracts initialTab="sla-monitoring" /></RequireRole>} />
        <Route path="contracts/expiry" element={<RequireRole roles={['ORG_ADMIN','CONTRACT_MANAGER','SUPERVISOR','MAINTENANCE_MANAGER','ASSET_MANAGER']}><Contracts initialTab="expiry" /></RequireRole>} />
        <Route path="inventory" element={<RequireRole roles={['ORG_ADMIN', 'INVENTORY_MANAGER']}><Inventory /></RequireRole>} />
        <Route path="inventory/items" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Inventory initialTab="items" /></RequireRole>} />
        <Route path="inventory/warehouses" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Inventory initialTab="warehouses" /></RequireRole>} />
        <Route path="inventory/movements" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Inventory initialTab="movements" /></RequireRole>} />
        <Route path="inventory/reservations" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Inventory initialTab="reservations" /></RequireRole>} />
        <Route path="inventory/alerts" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Inventory initialTab="alerts" /></RequireRole>} />
        <Route path="inventory/forecast" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Inventory initialTab="forecast" /></RequireRole>} />
        <Route path="reports" element={<RequireRole roles={['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'DISPATCHER']}><Reports /></RequireRole>} />
        <Route path="reports/operations" element={<RequireRole roles={['ORG_ADMIN','SUPERVISOR','MAINTENANCE_MANAGER','DISPATCHER','ASSET_MANAGER','CONTRACT_MANAGER']}><Reports initialTab="operations" /></RequireRole>} />
        <Route path="reports/assets" element={<RequireRole roles={['ORG_ADMIN','SUPERVISOR','MAINTENANCE_MANAGER','DISPATCHER','ASSET_MANAGER','CONTRACT_MANAGER']}><Reports initialTab="assets" /></RequireRole>} />
        <Route path="reports/maintenance" element={<RequireRole roles={['ORG_ADMIN','SUPERVISOR','MAINTENANCE_MANAGER','DISPATCHER','ASSET_MANAGER','CONTRACT_MANAGER']}><Reports initialTab="maintenance" /></RequireRole>} />
        <Route path="reports/inventory" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER','SUPERVISOR']}><Reports initialTab="inventory" /></RequireRole>} />
        <Route path="reports/procurement" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Reports initialTab="procurement" /></RequireRole>} />
        <Route path="reports/sla" element={<RequireRole roles={['ORG_ADMIN','CONTRACT_MANAGER','SUPERVISOR','MAINTENANCE_MANAGER']}><Reports initialTab="sla" /></RequireRole>} />
        <Route path="reports/custom" element={<RequireRole roles={['ORG_ADMIN']}><Reports initialTab="custom" /></RequireRole>} />
        <Route path="admin" element={<RequireRole roles={['ORG_ADMIN']}><Admin /></RequireRole>} />
        <Route path="admin/users" element={<RequireRole roles={['ORG_ADMIN']}><Admin initialTab="users" /></RequireRole>} />
        <Route path="admin/roles" element={<RequireRole roles={['ORG_ADMIN']}><Admin initialTab="roles" /></RequireRole>} />
        <Route path="admin/departments" element={<RequireRole roles={['ORG_ADMIN']}><Admin initialTab="departments" /></RequireRole>} />
        <Route path="admin/settings" element={<RequireRole roles={['ORG_ADMIN']}><Admin initialTab="settings" /></RequireRole>} />
        <Route path="admin/locations" element={<RequireRole roles={['ORG_ADMIN']}><Admin initialTab="locations" /></RequireRole>} />
        <Route path="admin/audit" element={<RequireRole roles={['ORG_ADMIN']}><Admin initialTab="audit" /></RequireRole>} />
        <Route path="admin/integrations" element={<RequireRole roles={['ORG_ADMIN']}><Admin initialTab="integrations" /></RequireRole>} />
        <Route path="platform" element={<RequireRole roles={['PLATFORM_ADMIN']}><Platform /></RequireRole>} />
        {/* Procurement */}
        <Route path="procurement" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Procurement /></RequireRole>} />
        <Route path="procurement/suppliers" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Procurement initialTab="suppliers" /></RequireRole>} />
        <Route path="procurement/requests" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Procurement initialTab="requests" /></RequireRole>} />
        <Route path="procurement/orders" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Procurement initialTab="orders" /></RequireRole>} />
        <Route path="procurement/receipts" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Procurement initialTab="receipts" /></RequireRole>} />
        <Route path="procurement/history" element={<RequireRole roles={['ORG_ADMIN','INVENTORY_MANAGER']}><Procurement initialTab="history" /></RequireRole>} />
        {/* Smart Insights */}
        <Route path="insights" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','SUPERVISOR']}><Insights /></RequireRole>} />
        <Route path="insights/maintenance" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','SUPERVISOR']}><Insights initialTab="maintenance" /></RequireRole>} />
        <Route path="insights/asset-risk" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','SUPERVISOR']}><Insights initialTab="asset-risk" /></RequireRole>} />
        <Route path="insights/recommendations" element={<RequireRole roles={['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','SUPERVISOR']}><Insights initialTab="recommendations" /></RequireRole>} />
        {/* Profile & account pages — all authenticated roles */}
        <Route path="profile" element={<Profile />} />
        <Route path="my-tasks" element={<RequireRole roles={['TECHNICIAN','DISPATCHER','MAINTENANCE_MANAGER','SUPERVISOR']}><MyTasks /></RequireRole>} />
        <Route path="help" element={<Help />} />
        <Route path="settings" element={<Settings />} />
        <Route path="settings/account" element={<Settings initialTab="account" />} />
        <Route path="settings/security" element={<Settings initialTab="security" />} />
        <Route path="settings/sessions" element={<Settings initialTab="sessions" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
