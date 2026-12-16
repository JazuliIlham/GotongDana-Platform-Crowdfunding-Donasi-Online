import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import CampaignDetailPage from './pages/CampaignDetailPage';
import CheckoutPage from './pages/CheckoutPage';
import DonationStatusPage from './pages/DonationStatusPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import KycPage from './pages/KycPage';
import { DashboardPage, DisbursementPage, NewCampaignPage } from './pages/DashboardPage';
import { AdminPage, WebhookLogsPage } from './pages/AdminPage';
import { FaqPage, TermsPage } from './pages/InfoPages';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/campaign" element={<HomePage />} />
            <Route path="/kampanye/:slug" element={<CampaignDetailPage />} />
            <Route path="/kampanye/:slug/donasi" element={<CheckoutPage />} />
            <Route path="/donasi/:orderId" element={<DonationStatusPage />} />
            <Route path="/masuk" element={<LoginPage />} />
            <Route path="/daftar" element={<RegisterPage />} />
            <Route path="/kyc" element={<KycPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/kampanye/baru" element={<NewCampaignPage />} />
            <Route path="/dashboard/kampanye/:id/pencairan" element={<DisbursementPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/webhook" element={<WebhookLogsPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/syarat-ketentuan" element={<TermsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
