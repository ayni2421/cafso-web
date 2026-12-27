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

// The home route picks the shared organization dashboard, the field workspace for
// technicians, or the platform dashboard for platform-only administrators.
function Home() {
  const { role, user } = useAuth();
  if (role === 'TECHNICIAN') return <Navigate to="/technician" replace />;
  if (!role) {
    if (user?.isPlatformAdmin) return <Navigate to="/platform" replace />;
    return <Navigate to="/login" replace />;
  }
  return <Dashboard />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="technician" element={<RequireRole roles={['TECHNICIAN']}><TechnicianDashboard /></RequireRole>} />
        <Route path="technician/parts" element={<RequireRole roles={['TECHNICIAN']}><TechnicianDashboard initialView="parts" /></RequireRole>} />
        <Route path="assets" element={<Assets />} />
        <Route path="work-orders" element={<WorkOrders />} />
        <Route path="plans" element={<RequireRole roles={['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER']}><Plans /></RequireRole>} />
        <Route path="contracts" element={<RequireRole roles={['ORG_ADMIN', 'CONTRACT_MANAGER', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'ASSET_MANAGER']}><Contracts /></RequireRole>} />
        <Route path="inventory" element={<RequireRole roles={['ORG_ADMIN', 'INVENTORY_MANAGER']}><Inventory /></RequireRole>} />
        <Route path="reports" element={<RequireRole roles={['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'DISPATCHER']}><Reports /></RequireRole>} />
        <Route path="admin" element={<RequireRole roles={['ORG_ADMIN']}><Admin /></RequireRole>} />
        <Route path="platform" element={<RequireRole roles={['PLATFORM_ADMIN']}><Platform /></RequireRole>} />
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
