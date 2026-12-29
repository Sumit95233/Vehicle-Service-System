import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { ErrorBoundary, LoadingSpinner } from "./components/ui/Feedback";
import { AppShell } from "./components/layout/AppShell";

const LoginPage = lazy(() => import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const CustomersPage = lazy(() => import("./pages/CustomersPage").then((m) => ({ default: m.CustomersPage })));
const VehiclesPage = lazy(() => import("./pages/VehiclesPage").then((m) => ({ default: m.VehiclesPage })));
const VehicleDetailPage = lazy(() => import("./pages/VehicleDetailPage").then((m) => ({ default: m.VehicleDetailPage })));
const WorkOrdersPage = lazy(() => import("./pages/WorkOrdersPage").then((m) => ({ default: m.WorkOrdersPage })));
const ServicesBaysPage = lazy(() => import("./pages/ServicesBaysPage").then((m) => ({ default: m.ServicesBaysPage })));
const InventoryPage = lazy(() => import("./pages/InventoryPage").then((m) => ({ default: m.InventoryPage })));
const InvoicesPage = lazy(() => import("./pages/InvoicesPage").then((m) => ({ default: m.InvoicesPage })));
const PrintableInvoicePage = lazy(() => import("./pages/PrintableInvoicePage").then((m) => ({ default: m.PrintableInvoicePage })));
const MaintenanceFuelPage = lazy(() => import("./pages/MaintenanceFuelPage").then((m) => ({ default: m.MaintenanceFuelPage })));
const AnalyticsAuditPage = lazy(() => import("./pages/AnalyticsAuditPage").then((m) => ({ default: m.AnalyticsAuditPage })));

function ProtectedLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner label="Restoring session..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <AppShell>
      <Suspense fallback={<LoadingSpinner label="Loading module..." />}>{children}</Suspense>
    </AppShell>
  );
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner /></div>;
  if (user) return <Navigate to="/" replace />;
  return <Suspense fallback={<LoadingSpinner />}>{children}</Suspense>;
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
                <Route path="/" element={<ProtectedLayout><DashboardPage /></ProtectedLayout>} />
                <Route path="/work-orders" element={<ProtectedLayout><WorkOrdersPage /></ProtectedLayout>} />
                <Route path="/vehicles" element={<ProtectedLayout><VehiclesPage /></ProtectedLayout>} />
                <Route path="/vehicles/:id" element={<ProtectedLayout><VehicleDetailPage /></ProtectedLayout>} />
                <Route path="/customers" element={<ProtectedLayout><CustomersPage /></ProtectedLayout>} />
                <Route path="/services" element={<ProtectedLayout><ServicesBaysPage /></ProtectedLayout>} />
                <Route path="/inventory" element={<ProtectedLayout><InventoryPage /></ProtectedLayout>} />
                <Route path="/invoices" element={<ProtectedLayout><InvoicesPage /></ProtectedLayout>} />
                <Route path="/invoices/:id" element={<ProtectedLayout><PrintableInvoicePage /></ProtectedLayout>} />
                <Route path="/maintenance" element={<ProtectedLayout><MaintenanceFuelPage /></ProtectedLayout>} />
                <Route path="/analytics" element={<ProtectedLayout><AnalyticsAuditPage /></ProtectedLayout>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
