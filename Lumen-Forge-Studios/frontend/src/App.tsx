import React from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';

// Public Pages
import HomePage from './pages/public/HomePage';
import TemplatesPage from './pages/public/TemplatesPage';
import TemplateDetailPage from './pages/public/TemplateDetailPage';
import PortfolioPage from './pages/public/PortfolioPage';
import ProjectDetailPage from './pages/public/ProjectDetailPage';
import PricingPage from './pages/public/PricingPage';
import ContactPage from './pages/public/ContactPage';
import { TournamentsPage } from './pages/tournaments/TournamentsPage';
import { TournamentDetailPage } from './pages/tournaments/TournamentDetailPage';
import { TeamRegistrationPage } from './pages/tournaments/TeamRegistrationPage';
import { PlayerHubPage } from './pages/player/PlayerHubPage';
import { OrgConsolePage } from './pages/org/OrgConsolePage';
import { UserProfilePage } from './pages/user/UserProfilePage';
import PrivacyPolicyPage from './pages/public/PrivacyPolicyPage';
import TermsPage from './pages/public/TermsPage';
import CookiePolicyPage from './pages/public/CookiePolicyPage';

// Auth Pages
import AdminLoginPage from './pages/auth/AdminLoginPage';
import LoginPage from './pages/auth/LoginPage';
import SignupPage from './pages/auth/SignupPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import AuthCallbackPage from './pages/auth/AuthCallbackPage';
import { AuthProvider } from './contexts/AuthContext';

// Client Product Dashboard
import DashboardLayout from './pages/dashboard/DashboardLayout';

// Admin Pages
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminTemplates from './pages/admin/AdminTemplates';
import AdminPortfolio from './pages/admin/AdminPortfolio';
import AdminPricing from './pages/admin/AdminPricing';
import AdminClients from './pages/admin/AdminClients';
import AdminServices from './pages/admin/AdminServices';
import AdminEnquiries from './pages/admin/AdminEnquiries';
import AdminMedia from './pages/admin/AdminMedia';
import AdminSettings from './pages/admin/AdminSettings';
import AdminUsers from './pages/admin/AdminUsers';
import AdminGmail from './pages/admin/AdminGmail';
import AdminKnowledge from './pages/admin/AdminKnowledge';
import AdminTournaments from './pages/admin/AdminTournaments';
import AdminOrganizations from './pages/admin/AdminOrganizations';
import AdminTmsAnalytics from './pages/admin/AdminTmsAnalytics';
import AdminLumenIntelligence from './pages/admin/AdminLumenIntelligence';
import { AdminCrmWorkspace } from './pages/admin/AdminCrmWorkspace';
import { AdminFinanceWorkspace } from './pages/admin/AdminFinanceWorkspace';
import AdminRegistrations from './pages/admin/AdminRegistrations';
import AdminPlayers from './pages/admin/AdminPlayers';
import AdminBackups from './pages/admin/AdminBackups';
import { AdminSystemHealth } from './pages/admin/AdminSystemHealth';
import AdminLogs from './pages/admin/AdminLogs';
import { StaffConsolePage } from './pages/staff/StaffConsolePage';
import LumenAiChatModal from './components/lumen-ai/LumenAiChatModal';

// Broadcast Operator Studio
import SessionControlPage from './pages/operator/SessionControlPage';

// 404 Fallback
const NotFoundPage = () => (
  <main className="min-h-screen flex items-center justify-center flex-col gap-4 bg-[#08080D] text-white p-6">
    <span className="font-mono text-7xl font-extrabold text-[#7028E8]/30">404</span>
    <h1 className="text-2xl font-bold text-white">Broadcast Signal Lost</h1>
    <p className="text-xs text-[#96939F]">The page you requested does not exist on this channel.</p>
    <a
      href="/"
      className="mt-2 px-6 py-2.5 rounded-full text-xs font-semibold bg-[#7028E8] text-white hover:bg-[#8B5CF6] transition-colors"
    >
      Return to Studio Home
    </a>
  </main>
);

// App Router with selective public layout
function AppContent() {
  const location = useLocation();
  const isConsoleLogin = location.pathname === '/console' || location.pathname === '/admin/login';
  const isAdmin = location.pathname.startsWith('/admin') && !isConsoleLogin;
  const isOperator = location.pathname.startsWith('/operator');
  const isStaff = location.pathname.startsWith('/staff');
  const isDashboard = location.pathname.startsWith('/dashboard');

  const hideNavbar = isAdmin || isOperator || isStaff || isConsoleLogin;
  const hideFooter = isAdmin || isOperator || isStaff || isDashboard || isConsoleLogin;

  return (
    <>
      {!hideNavbar && <Navbar />}
      <Routes>
        {/* Public Website */}
        <Route path="/" element={<HomePage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/templates/:slug" element={<TemplateDetailPage />} />
        <Route path="/portfolio" element={<PortfolioPage />} />
        <Route path="/portfolio/:slug" element={<ProjectDetailPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/tournaments/:slug" element={<TournamentDetailPage />} />
        <Route path="/tournaments/:slug/register" element={<TeamRegistrationPage />} />
        <Route path="/player/hub" element={<PlayerHubPage />} />
        <Route path="/profile" element={<UserProfilePage />} />
        <Route path="/org/:orgSlug/console" element={<OrgConsolePage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/cookies" element={<CookiePolicyPage />} />

        {/* Client Authentication */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        {/* Client Product Dashboard */}
        <Route path="/dashboard/*" element={<DashboardLayout />} />

        {/* Staff & Admin Console Authentication */}
        <Route path="/console" element={<AdminLoginPage />} />
        <Route path="/admin/login" element={<Navigate to="/console" replace />} />

        {/* Admin Control Panel */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="intelligence" element={<AdminLumenIntelligence />} />
          <Route path="crm" element={<AdminCrmWorkspace />} />
          <Route path="finance" element={<AdminFinanceWorkspace />} />
          <Route path="tms-analytics" element={<AdminLumenIntelligence />} />
          <Route path="tournaments" element={<AdminTournaments />} />
          <Route path="organizations" element={<AdminOrganizations />} />
          <Route path="templates" element={<AdminTemplates />} />
          <Route path="portfolio" element={<AdminPortfolio />} />
          <Route path="pricing" element={<AdminPricing />} />
          <Route path="clients" element={<AdminClients />} />
          <Route path="services" element={<AdminServices />} />
          <Route path="enquiries" element={<AdminEnquiries />} />
          <Route path="media" element={<AdminMedia />} />
          <Route path="gmail" element={<AdminGmail />} />
          <Route path="knowledge" element={<AdminKnowledge />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="registrations" element={<AdminRegistrations />} />
          <Route path="players" element={<AdminPlayers />} />
          <Route path="backups" element={<AdminBackups />} />
          <Route path="system-health" element={<AdminSystemHealth />} />
          <Route path="logs" element={<AdminLogs />} />
        </Route>

        {/* Broadcast Operator Studio */}
        <Route path="/operator/:sessionId" element={<SessionControlPage />} />

        {/* Staff Quick-Console */}
        <Route path="/staff/console" element={<StaffConsolePage />} />

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {!isOperator && !isStaff && <LumenAiChatModal />}
      {!hideFooter && <Footer />}
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
