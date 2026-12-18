import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.js';
import { LanguageProvider } from './context/LanguageContext.js';
import { AuthProvider } from './context/AuthContext.js';
import { BankProvider } from './context/BankContext.js';
import { useAuth } from './context/AuthContext.js';
import { useBank } from './context/BankContext.js';
import { Navbar } from './components/Navbar.js';
import { Footer } from './components/Footer.js';
import { OfflineBanner } from './components/OfflineBanner.js';
import { NotificationDrawer, LiveToastAlert } from './components/NotificationToast.js';
import { LiveChatWidget } from './components/LiveChatWidget.js';
import { PaystackModal } from './components/PaystackModal.js';
import { RouteLoadingFallback } from './components/RouteLoadingFallback.js';
import { useLanguage } from './context/LanguageContext.js';
import { pathForView, viewForPath, ViewName } from './utils/routes.js';

const LandingPage = lazy(() => import('./pages/LandingPage.js').then((module) => ({ default: module.LandingPage })));
const OnlineBankingApp = lazy(() => import('./pages/OnlineBankingPage.js').then((module) => ({ default: module.OnlineBankingApp })));
const DepositCallback = lazy(() => import('./pages/DepositCallbackPage.js').then((module) => ({ default: module.DepositCallback })));
const BusinessBanking = lazy(() => import('./pages/BusinessBankingPage.js').then((module) => ({ default: module.BusinessBanking })));
const PersonalBanking = lazy(() => import('./pages/PersonalBankingPage.js').then((module) => ({ default: module.PersonalBanking })));
const AdminPortal = lazy(() => import('./pages/AdminPortalPage.js').then((module) => ({ default: module.AdminPortal })));
const StaffInvitation = lazy(() => import('./pages/StaffInvitationPage.js').then((module) => ({ default: module.StaffInvitationPage })));

const NotFound: React.FC = () => {
  const { t } = useLanguage();

  return (
    <div className="max-w-md mx-auto py-24 px-4 text-center space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('Page not found')}</h1>
      <p className="text-sm text-slate-500">{t('The page you are looking for does not exist.')}</p>
      <Link to="/" className="inline-block px-5 py-2.5 rounded-xl bg-[#A32A29] text-white text-xs font-bold">
        {t('Go to the home page')}
      </Link>
    </div>
  );
};

const Shell: React.FC = () => {
  const { sessionError, refreshUser, user } = useAuth();
  const { accounts, accountsLoaded } = useBank();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);

  const currentView = viewForPath(location.pathname);
  const accountOpeningOnly = Boolean(
    user?.role === 'customer' &&
    accountsLoaded &&
    !accounts.some((account) => account.status === 'active') &&
    location.pathname.startsWith('/online-banking')
  );

  // Every page change starts at the top, except moving inside the same page (dialogs, tabs)
  const section = location.pathname.split('/')[1] ?? '';
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [section]);

  const onNavigate = (view: ViewName) => navigate(pathForView(view));

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <OfflineBanner />
      {sessionError && (
        <div role="alert" className="flex items-center justify-center gap-3 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <span>Unable to verify your saved session: {sessionError}</span>
          <button onClick={() => void refreshUser()} className="font-bold underline underline-offset-2">
            Retry
          </button>
        </div>
      )}

      <Navbar
        currentView={currentView === 'other' ? 'landing' : currentView}
        onNavigate={onNavigate}
        onOpenNotifications={() => setNotificationsOpen(true)}
      />

      <main className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage onNavigate={onNavigate} onOpenDeposit={() => setDepositModalOpen(true)} />} />
            <Route path="/personal-banking" element={<PersonalBanking onNavigate={onNavigate} />} />
            <Route path="/business-banking" element={<BusinessBanking onNavigate={onNavigate} />} />
            <Route path="/online-banking/deposit/callback" element={<DepositCallback />} />
            <Route path="/online-banking/*" element={<OnlineBankingApp onNavigate={onNavigate} />} />
            <Route path="/manager/invite/:token" element={<StaffInvitation />} />
            <Route path="/manager/*" element={<AdminPortal onNavigate={onNavigate} />} />
            <Route path="/login" element={<Navigate to="/online-banking/login" replace />} />
            <Route path="/register" element={<Navigate to="/online-banking/register" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      {currentView !== 'admin' && !accountOpeningOnly && <Footer onNavigate={onNavigate} />}

      <NotificationDrawer isOpen={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <LiveToastAlert />
      <PaystackModal isOpen={depositModalOpen && !accountOpeningOnly} onClose={() => setDepositModalOpen(false)} />
      {!accountOpeningOnly && <LiveChatWidget />}
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <BankProvider>
              <Shell />
            </BankProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
