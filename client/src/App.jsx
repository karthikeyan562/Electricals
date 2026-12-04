import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import AuthPage from './pages/AuthPage';
import CustomersPage from './pages/CustomersPage';
import CustomerDetailPage from './pages/CustomerDetailPage';
import StockPage from './pages/StockPage';
import PurchaseStockPage from './pages/PurchaseStockPage';
import NewBillPage from './pages/NewBillPage';
import BillHistoryPage from './pages/BillHistoryPage';
import InvoicePage from './pages/InvoicePage';
import ReportsPage from './pages/ReportsPage';
import AssistantPage from './pages/AssistantPage';

function RequireAuth({ children }) {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (isLoading) {
    return <div className="empty-card">{t.common.loading}</div>;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route
                path="/customers"
                element={
                  <RequireAuth>
                    <CustomersPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/customers/:id"
                element={
                  <RequireAuth>
                    <CustomerDetailPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/billing/new"
                element={
                  <RequireAuth>
                    <NewBillPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/stock"
                element={
                  <RequireAuth>
                    <StockPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/stock/purchase"
                element={
                  <RequireAuth>
                    <PurchaseStockPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/bills"
                element={
                  <RequireAuth>
                    <BillHistoryPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/bills/:id"
                element={
                  <RequireAuth>
                    <InvoicePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/reports"
                element={
                  <RequireAuth>
                    <ReportsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/assistant"
                element={
                  <RequireAuth>
                    <AssistantPage />
                  </RequireAuth>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
