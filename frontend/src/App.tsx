import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { ErrorBoundary, LoadingSpinner } from "./components/ui/Feedback";
import { AppShell } from "./components/layout/AppShell";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { CustomersPage } from "./pages/CustomersPage";
import { VehiclesPage } from "./pages/VehiclesPage";
import { VehicleDetailPage } from "./pages/VehicleDetailPage";
import { WorkOrdersPage } from "./pages/WorkOrdersPage";
import { ServicesBaysPage } from "./pages/ServicesBaysPage";
import { InventoryPage } from "./pages/InventoryPage";
import { InvoicesPage } from "./pages/InvoicesPage";
import { PrintableInvoicePage } from "./pages/PrintableInvoicePage";
import { MaintenanceFuelPage } from "./pages/MaintenanceFuelPage";
import { AnalyticsAuditPage } from "./pages/AnalyticsAuditPage";

function ProtectedLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner label="Restoring session..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner /></div>;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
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
