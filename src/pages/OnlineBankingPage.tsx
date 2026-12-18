import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  CreditCard,
  ArrowUpRight,
  ArrowDownLeft,
  Repeat,
  DollarSign,
  Lock,
  Eye,
  EyeOff,
  Plus,
  TrendingUp,
  Download,
  Search,
  PieChart as PieIcon,
  Shield,
  ShieldCheck,
  CheckCircle,
  AlertTriangle,
  Fingerprint,
  RefreshCw,
  Sparkles,
  Building,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useBank } from '../context/BankContext.js';
import { AccountClosureRequest, Beneficiary, CurrencyCode, TransactionType, Account, LoanApplication, LoanProduct, TransferTemplate } from '../types/index.js';
import { api } from '../services/api.js';
import { SecurityPanel } from '../components/SecurityPanel.js';
import { PaystackModal } from '../components/PaystackModal.js';
import { WebAuthnService } from '../services/webauthn.js';
import { AccountOpeningPage } from './AccountOpeningPage.js';
import { BankingServicesPage } from './BankingServicesPage.js';
import { useLanguage } from '../context/LanguageContext.js';
import { PaginationControls } from '../components/PaginationControls.js';
import { RewardCodeRedeemer } from '../components/RewardCodeRedeemer.js';
import { countriesWithCallingCodes, phoneNumberForCountry } from '../utils/phone.js';
import type { CountryCode } from 'libphonenumber-js';

interface OnlineBankingAppProps {
  onNavigate: (view: 'landing' | 'banking' | 'admin' | 'business' | 'personal') => void;
}
const CUSTOMER_LIST_PAGE_SIZE = 25;

export const OnlineBankingApp: React.FC<OnlineBankingAppProps> = ({ onNavigate }) => {
  const { t } = useLanguage();
  const { user, login, verify2FA, biometricLogin, register, refreshUser, twoFactorChallenge, isLoading } = useAuth();
  const {
    accounts,
    activeAccount,
    accountsLoaded,
    setActiveAccount,
    transactions,
    cards,
    savingsGoals,
    rates,
    transferP2P,
    transferInternational,
    exchangeCurrency,
    withdrawFunds,
    createSavingsGoal,
    depositToSavings,
    toggleFreezeCard,
    refreshData,
    isOnline,
    notify,
  } = useBank();

  // Authentication form state
  const location = useLocation();
  const navigate = useNavigate();
  const authMode: 'login' | 'register' = location.pathname.startsWith('/online-banking/register') ? 'register' : 'login';
  const setAuthMode = (mode: 'login' | 'register') => navigate(`/online-banking/${mode}`);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regPhone, setRegPhone] = useState('');
  const [regCountry, setRegCountry] = useState<CountryCode | ''>('');
  const [regPhoneError, setRegPhoneError] = useState('');
  const [regCurrency, setRegCurrency] = useState<CurrencyCode>('USD');
  const [otpCode, setOtpCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [pendingDashboardSection, setPendingDashboardSection] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingDashboardSection || location.pathname !== '/online-banking') return;
    document.getElementById(pendingDashboardSection)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setPendingDashboardSection(null);
  }, [location.pathname, pendingDashboardSection]);

  // Modals & Panels
  const [showPaystackModal, setShowPaystackModal] = useState(false);
  type ModalName = 'none' | 'p2p' | 'swift' | 'exchange' | 'withdraw' | 'create_vault' | 'security';
  // Every dialog has its own URL, so a refresh keeps it open and the browser Back button closes it.
  const MODAL_PATHS: Record<Exclude<ModalName, 'none'>, string> = {
    p2p: 'transfer',
    swift: 'international-wire',
    exchange: 'exchange',
    withdraw: 'withdraw',
    create_vault: 'new-vault',
    security: 'security',
  };
  const subPath = location.pathname.replace(/^\/online-banking\/?/, '').replace(/\/+$/, '');
  const activeModal: ModalName =
    (Object.entries(MODAL_PATHS).find(([, path]) => path === subPath)?.[0] as ModalName | undefined) ?? 'none';
  const setActiveModal = (modal: ModalName) =>
    navigate(modal === 'none' ? '/online-banking' : `/online-banking/${MODAL_PATHS[modal]}`);
  const [modalBusy, setModalBusy] = useState(false);
  const [vaultDeposits, setVaultDeposits] = useState<Record<string, string>>({});
  const [vaultWithdrawals, setVaultWithdrawals] = useState<Record<string, string>>({});

  // Form states for modals
  const [p2pRecipient, setP2pRecipient] = useState('');
  const [p2pBeneficiaryId, setP2pBeneficiaryId] = useState('');
  const [p2pAmount, setP2pAmount] = useState('');
  const [p2pNote, setP2pNote] = useState('');

  const [swiftRecipient, setSwiftRecipient] = useState('');
  const [swiftIban, setSwiftIban] = useState('');
  const [swiftBic, setSwiftBic] = useState('');
  const [swiftBank, setSwiftBank] = useState('');
  const [swiftCountry, setSwiftCountry] = useState('');
  const [swiftAmount, setSwiftAmount] = useState('');
  const [swiftTargetCurrency, setSwiftTargetCurrency] = useState<CurrencyCode>('EUR');

  const [exchangeTargetAcc, setExchangeTargetAcc] = useState('');
  const [exchangeAmount, setExchangeAmount] = useState('');

  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawMethod, setWithdrawMethod] = useState('bank_account');
  const [withdrawDest, setWithdrawDest] = useState('');

  const [vaultTitle, setVaultTitle] = useState('');
  const [vaultTarget, setVaultTarget] = useState('');

  const [loanProducts, setLoanProducts] = useState<LoanProduct[]>([]);
  const [loanApplications, setLoanApplications] = useState<LoanApplication[]>([]);
  const [loanApplicationsTotal, setLoanApplicationsTotal] = useState(0);
  const [loanApplicationsPage, setLoanApplicationsPage] = useState(1);
  const [loanProductId, setLoanProductId] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanTermMonths, setLoanTermMonths] = useState('');
  const [loanPurpose, setLoanPurpose] = useState('');
  const [loanRepaymentAmounts, setLoanRepaymentAmounts] = useState<Record<string, string>>({});
  const [loanLoading, setLoanLoading] = useState(false);
  const [loanError, setLoanError] = useState('');
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [closureRequests, setClosureRequests] = useState<AccountClosureRequest[]>([]);
  const [closureRequestsTotal, setClosureRequestsTotal] = useState(0);
  const [closureRequestsPage, setClosureRequestsPage] = useState(1);
  const [beneficiaryForm, setBeneficiaryForm] = useState({
    displayName: '', accountName: '', accountNumber: '', bankName: '', bankCode: '', currency: 'KES' as CurrencyCode,
  });
  const [closureReason, setClosureReason] = useState('');
  const [accountServiceError, setAccountServiceError] = useState('');
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', currentPassword: '' });

  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [revealedSecurity, setRevealedSecurity] = useState<any>(null);
  const [revealingCard, setRevealingCard] = useState(false);

  useEffect(() => {
    if (!revealedCardId) return;
    const timer = window.setTimeout(() => {
      setRevealedCardId(null);
      setRevealedSecurity(null);
    }, 30_000);
    return () => window.clearTimeout(timer);
  }, [revealedCardId, revealedSecurity]);

  const toggleRevealCardSecurity = async (cardId: string) => {
    if (revealedCardId === cardId) {
      setRevealedCardId(null);
      setRevealedSecurity(null);
      return;
    }
    setRevealingCard(true);
    const assertion = await WebAuthnService.authenticateStepUp();
    if (!assertion.success || !assertion.response) {
      setRevealingCard(false);
      notify('Passkey verification required', assertion.error ?? 'Verify with your passkey to view card details.', 'security');
      return;
    }
    const data = await api.revealCardSecurity(cardId, assertion.response);
    setRevealingCard(false);
    if (data.error) {
      notify('Could not reveal card details', data.error, 'security');
      return;
    }
    setRevealedCardId(cardId);
    setRevealedSecurity(data);
  };

  // Filter state for transactions
  const [txFilter, setTxFilter] = useState<'all' | 'deposit' | 'transfer' | 'card'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activityPage, setActivityPage] = useState(() => {
    const page = Number(new URLSearchParams(location.search).get('txPage') ?? '1');
    return Number.isSafeInteger(page) && page > 0 ? page : 1;
  });
  const [activityTransactions, setActivityTransactions] = useState<typeof transactions>([]);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityError, setActivityError] = useState('');

  useEffect(() => {
    const page = Number(new URLSearchParams(location.search).get('txPage') ?? '1');
    setActivityPage(Number.isSafeInteger(page) && page > 0 ? page : 1);
  }, [location.search]);

  const changeActivityPage = (page: number) => {
    const params = new URLSearchParams(location.search);
    params.set('txPage', String(page));
    navigate({ pathname: location.pathname, search: `?${params.toString()}` }, { replace: true });
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    const type = txFilter === 'all' ? undefined : txFilter;
    api.getTransactionsPage(activityPage, 25, { type, search: searchQuery.trim() || undefined })
      .then((result) => {
        if (!active) return;
        setActivityTransactions(result.transactions);
        setActivityTotal(result.total);
        setActivityError('');
      })
      .catch((cause: unknown) => {
        if (active) setActivityError(cause instanceof Error ? cause.message : 'Unable to load transaction history.');
      });
    return () => { active = false; };
  }, [user, activityPage, txFilter, searchQuery]);

  const loadLoans = async (page = loanApplicationsPage) => {
    setLoanLoading(true);
    setLoanError('');
    try {
      const [products, applicationPage] = await Promise.all([
        api.getLoanProducts(),
        api.getLoanApplications(page, CUSTOMER_LIST_PAGE_SIZE),
      ]);
      setLoanProducts(products);
      setLoanApplications(applicationPage.applications);
      setLoanApplicationsTotal(applicationPage.total);
      const pageCount = Math.max(1, Math.ceil(applicationPage.total / CUSTOMER_LIST_PAGE_SIZE));
      if (page > pageCount) setLoanApplicationsPage(pageCount);
      setLoanProductId((current) => products.some((product) => product.id === current) ? current : products[0]?.id ?? '');
    } catch (err) {
      setLoanError(err instanceof Error ? err.message : 'Unable to load lending information.');
    } finally {
      setLoanLoading(false);
    }
  };

  useEffect(() => {
    if (user) void loadLoans(loanApplicationsPage);
  }, [user?.id, loanApplicationsPage]);

  const loadAccountServices = async (page = closureRequestsPage) => {
    try {
      const [saved, requests] = await Promise.all([
        api.getBeneficiaries(),
        api.getAccountClosureRequests(page, CUSTOMER_LIST_PAGE_SIZE),
      ]);
      setBeneficiaries(saved);
      setClosureRequests(requests.requests);
      setClosureRequestsTotal(requests.total);
      const pageCount = Math.max(1, Math.ceil(requests.total / CUSTOMER_LIST_PAGE_SIZE));
      if (page > pageCount) setClosureRequestsPage(pageCount);
      setAccountServiceError('');
    } catch (err) {
      setAccountServiceError(err instanceof Error ? err.message : 'Unable to load account services.');
    }
  };

  useEffect(() => {
    if (user) void loadAccountServices(closureRequestsPage);
  }, [user?.id, closureRequestsPage]);

  useEffect(() => {
    if (user) setProfileForm({ name: user.name, phone: user.phone, currentPassword: '' });
  }, [user?.id, user?.name, user?.phone]);

  const saveBeneficiary = async () => {
    const result = await api.createBeneficiary(beneficiaryForm);
    if (result.error) return setAccountServiceError(result.error);
    setBeneficiaryForm((current) => ({ ...current, displayName: '', accountName: '', accountNumber: '', bankName: '', bankCode: '' }));
    await loadAccountServices();
    notify('Beneficiary saved', 'The recipient is now available in your saved beneficiaries.', 'system');
  };

  const deleteSavedBeneficiary = async (beneficiaryId: string) => {
    const result = await api.deleteBeneficiary(beneficiaryId);
    if (result.error) return setAccountServiceError(result.error);
    await loadAccountServices();
  };

  const submitAccountClosure = async () => {
    if (!activeAccount) return setAccountServiceError('Choose an account first.');
    const result = await api.requestAccountClosure(activeAccount.id, closureReason);
    if (result.error) return setAccountServiceError(result.error);
    setClosureReason('');
    setAccountServiceError(result.message || 'Account closure request submitted.');
    await loadAccountServices();
  };

  const saveProfile = async () => {
    const result = await api.updateProfile(profileForm);
    if (result.error) return setAccountServiceError(result.error);
    setProfileForm((current) => ({ ...current, currentPassword: '' }));
    await Promise.all([refreshData(), refreshUser()]);
    notify('Profile updated', 'Your name and phone number were updated.', 'system');
  };

  const submitLoanApplication = async () => {
    const product = loanProducts.find((item) => item.id === loanProductId);
    const amount = Number(loanAmount);
    const termMonths = Number(loanTermMonths);
    if (!product) return setLoanError('Choose an available loan product.');
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(termMonths)) {
      return setLoanError('Enter a valid amount and whole-number term.');
    }
    const receivingAccount = accounts.find((account) => account.currency === product.currency && account.status === 'active');
    if (!receivingAccount) return setLoanError(`You need an active ${product.currency} account to apply.`);
    const result = await api.applyForLoan({
      productId: product.id,
      accountId: receivingAccount.id,
      amount,
      termMonths,
      purpose: loanPurpose,
    });
    if (result.error) return setLoanError(result.error);
    setLoanAmount('');
    setLoanTermMonths('');
    setLoanPurpose('');
    notify('Loan application submitted', 'Your application is awaiting a bank decision.', 'system');
    setLoanApplicationsPage(1);
    await loadLoans(1);
  };

  const submitLoanRepayment = async (loan: LoanApplication) => {
    const amount = Number(loanRepaymentAmounts[loan.id]);
    if (!Number.isFinite(amount) || amount <= 0) return setLoanError('Enter a repayment amount above zero.');
    const account = accounts.find((item) => item.currency === loan.currency && item.status === 'active');
    if (!account) return setLoanError(`You need an active ${loan.currency} account to repay this loan.`);
    const result = await api.repayLoan(loan.id, account.id, amount);
    if (result.error) return setLoanError(result.error);
    setLoanRepaymentAmounts((current) => ({ ...current, [loan.id]: '' }));
    await Promise.all([refreshData(), loadLoans()]);
    notify('Loan repayment posted', `Repayment of ${loan.currency} ${amount.toFixed(2)} was recorded.`, 'transaction');
  };

  // Spending Analytics Month Selection
  const [analyticsMonth, setAnalyticsMonth] = useState(() => new Date().toISOString().slice(0, 7));

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthLoading(true);
    const res = await login(loginEmail, loginPassword);
    setAuthLoading(false);
    if (!res.success && res.error) {
      setAuthError(res.error);
    }
  };

  // Handle 2FA verification
  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthLoading(true);
    const res = await verify2FA(otpCode);
    setAuthLoading(false);
    if (res.challengeUpdated) {
      setOtpCode('');
      setAuthNotice('Email verified. Enter the new security code sent to your email.');
    } else if (!res.success && res.error) {
      setAuthError(res.error);
    }
  };

  const [wireQuote, setWireQuote] = useState<any>(null);

  // Live quote for the international wire form, from the bank's published rates
  useEffect(() => {
    const amount = parseFloat(swiftAmount);
    if (activeModal !== 'swift' || !activeAccount || !(amount > 0)) {
      setWireQuote(null);
      return;
    }
    let cancelled = false;
    setWireQuote(null);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/rates/convert?amount=${amount}&from=${activeAccount.currency}&to=${swiftTargetCurrency}`);
        const data = await res.json();
        if (!cancelled) setWireQuote(res.ok ? data : { error: data.error || 'Could not get a quote' });
      } catch {
        if (!cancelled) setWireQuote({ error: 'Could not get a quote' });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeModal, activeAccount, swiftAmount, swiftTargetCurrency]);

  // Handle Biometric Login (real WebAuthn: fingerprint / face / device PIN)
  const handleBiometricLogin = async () => {
    setAuthError('');
    setAuthLoading(true);
    const res = await biometricLogin(loginEmail);
    setAuthLoading(false);
    if (!res.success && res.error) setAuthError(res.error);
  };

  // Shows the server's message when an action fails, and reports whether it worked
  const finish = (res: { success: boolean; message: string }, title: string) => {
    if (!res.success) notify(title, res.message, 'system');
    return res.success;
  };

  // Handle Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    if (!regCountry) {
      setRegPhoneError(t('Choose a country code before entering your phone number.'));
      return;
    }
    const formattedPhone = phoneNumberForCountry(regPhone, regCountry);
    if (!formattedPhone) {
      setRegPhoneError(t('Enter a valid phone number for the selected country.'));
      return;
    }
    setRegPhoneError('');
    setAuthLoading(true);
    const res = await register({
      name: regName,
      email: regEmail,
      password: regPassword,
      phone: formattedPhone,
      initialDepositCurrency: regCurrency,
    });
    setAuthLoading(false);
    if (!res.success && res.error) {
      setAuthError(res.error);
    }
  };

  // ----------------------------------------------------
  // RENDER: Unauthenticated Sign In / Registration Form
  // ----------------------------------------------------
  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">Loading your session…</div>
    );
  }

  if (user && !accountsLoaded) {
    return <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">Checking your account access…</div>;
  }

  if (user && user.role !== 'customer') {
    return <Navigate to="/manager" replace />;
  }

  if (user && (!accounts.some((account) => account.status === 'active') || subPath === 'open-account')) {
    return <AccountOpeningPage accounts={accounts} hasActiveAccount={accounts.some((account) => account.status === 'active')} onNavigate={onNavigate} />;
  }

  if (user && subPath === 'new-account') return <Navigate to="/online-banking/open-account" replace />;
  if (user && subPath === 'services') {
    return (
      <BankingServicesPage
        accounts={accounts}
        beneficiaries={beneficiaries}
        onBack={() => navigate('/online-banking')}
        onNavigateToSection={(sectionId) => {
          setPendingDashboardSection(sectionId);
          navigate('/online-banking');
        }}
        onOpenDeposit={() => {
          setShowPaystackModal(true);
          navigate('/online-banking');
        }}
        onOpenExchange={() => setActiveModal('exchange')}
        onOpenTransfer={() => setActiveModal('p2p')}
        onTransferTemplate={(template: TransferTemplate) => {
          const beneficiary = beneficiaries.find((item) => item.id === template.beneficiary_id);
          if (!beneficiary) {
            notify('Template unavailable', 'This saved beneficiary is no longer available.', 'system');
            return;
          }
          if (beneficiary.type !== 'internal') {
            notify('Transfer unavailable', 'This template uses an external beneficiary, but no external transfer provider is currently configured.', 'system');
            return;
          }
          const sourceAccount = accounts.find((item) => item.id === template.source_account_id && item.status === 'active')
            ?? accounts.find((item) => item.status === 'active' && item.currency === beneficiary.currency);
          if (!sourceAccount || sourceAccount.currency !== beneficiary.currency) {
            notify('Account required', 'Choose an active account in the beneficiary currency before using this template.', 'system');
            return;
          }
          setActiveAccount(sourceAccount);
          setP2pBeneficiaryId(beneficiary.id);
          setP2pRecipient('');
          setP2pAmount(template.amount ?? '');
          setP2pNote(template.note ?? '');
          setActiveModal('p2p');
        }}
      />
    );
  }
  if (user && subPath !== '' && !Object.values(MODAL_PATHS).includes(subPath) && subPath !== 'login' && subPath !== 'register' && subPath !== 'open-account') {
    return <Navigate to="/online-banking" replace />;
  }

  if (user && (location.pathname === '/online-banking/login' || location.pathname === '/online-banking/register')) {
    return <Navigate to="/online-banking" replace />;
  }

  if (!user && !(location.pathname === '/online-banking/login' || location.pathname === '/online-banking/register')) {
    return <Navigate to="/online-banking/login" replace state={{ from: location.pathname }} />;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <button onClick={() => onNavigate('landing')} className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-[#A32A29] text-white flex items-center justify-center shadow-md">
              <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
            </div>
            <span className="font-display text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
              GLOBAL<span className="text-[#A32A29]">BANK</span>
            </span>
          </button>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {twoFactorChallenge
              ? t(twoFactorChallenge.purpose === 'email_verification' ? 'Verify your email address' : 'Multi-Factor Authentication')
              : authMode === 'login'
              ? t('Client Online Banking')
              : t('Open Digital Banking Account')}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {twoFactorChallenge
              ? t(twoFactorChallenge.purpose === 'email_verification'
                ? 'Enter the 6-digit email verification code we emailed you'
                : 'Enter the 6-digit verification code we emailed you')
              : authMode === 'login'
              ? t('Sign in to access your multi-currency accounts and transfers')
              : t('Registration first. Your account application will be reviewed by the bank.')}
          </p>
        </div>

        <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white dark:bg-slate-900 py-8 px-6 shadow-xl border border-slate-200 dark:border-slate-800 rounded-3xl sm:px-10">
            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs border border-rose-200 dark:border-rose-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}
            {authNotice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{authNotice}</p>}

            {/* 2FA Verification Flow */}
            {twoFactorChallenge ? (
              <form onSubmit={handleVerify2FA} className="space-y-4">
                <div className="text-center py-2">
                  <span className="text-xs text-slate-500">
                    {t(twoFactorChallenge.purpose === 'email_verification' ? 'Verification code sent to' : 'Security code sent to')}
                  </span>
                  <div className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                    {twoFactorChallenge.destinationMasked}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t(twoFactorChallenge.purpose === 'email_verification' ? 'Email verification code' : 'Authentication Code')}
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full text-center tracking-widest text-xl font-mono py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 px-4 bg-[#A32A29] hover:bg-[#881337] active:bg-[#6E1616] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md disabled:opacity-50"
                >
                  {authLoading
                    ? t('Verifying...')
                    : t(twoFactorChallenge.purpose === 'email_verification' ? 'Verify email & continue' : 'Verify & Continue')}
                </button>
                {twoFactorChallenge.purpose === 'email_verification' && (
                  <button
                    type="button"
                    onClick={async () => {
                      setAuthError('');
                      setAuthNotice('');
                      const result = await api.resendEmailVerification(twoFactorChallenge.email);
                      setAuthNotice(result.error ? '' : result.message ?? 'A verification code has been requested.');
                      if (result.error) setAuthError(result.error);
                    }}
                    className="w-full text-xs font-semibold text-[#A32A29] hover:underline"
                  >
                    {t('Resend verification code')}
                  </button>
                )}
              </form>
            ) : authMode === 'login' ? (
              /* Client Login Form */
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Email Address')}
                  </label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                    placeholder="name@example.com"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="login-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t('Password')}</label>
                    <span className="text-[11px] text-[#A32A29] cursor-pointer hover:underline">{t('Forgot?')}</span>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                      placeholder="••••••••"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((visible) => !visible)}
                      aria-label={t(showLoginPassword ? 'Hide password' : 'Show password')}
                      aria-pressed={showLoginPassword}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-[#A32A29] dark:text-slate-400"
                    >
                      {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 px-4 bg-[#A32A29] hover:bg-[#881337] active:bg-[#6E1616] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md disabled:opacity-50 mt-2"
                >
                  {authLoading ? t('Signing In...') : t('Sign In to Banking')}
                </button>

                {/* Biometric One-Tap Sign In */}
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-[10px] uppercase">
                    <span className="bg-white dark:bg-slate-900 px-2 text-slate-400 font-bold">{t('OR USE A PASSKEY')}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleBiometricLogin}
                  disabled={authLoading || !WebAuthnService.isSupported()}
                  className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-200 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700"
                >
                  <Fingerprint className="w-4 h-4 text-[#A32A29]" />
                  <span>{t(WebAuthnService.isSupported() ? 'Sign in with passkey' : 'Passkeys not supported in this browser')}</span>
                </button>

                <div className="text-center pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  {t("Don't have an account?")}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError('');
                    }}
                    className="font-bold text-[#A32A29] hover:underline"
                  >
                    {t('Open Account')}
                  </button>
                </div>

              </form>
            ) : (
              /* Register Form */
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Full legal name')}
                  </label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Email Address')}
                  </label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                    placeholder="you@domain.com"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Phone Number (for 2FA)')}
                  </label>
                  <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-2">
                    <select
                      aria-label={t('Country code')}
                      value={regCountry}
                      onChange={(e) => {
                        setRegCountry(
                          countriesWithCallingCodes.find(({ country }) => country === e.target.value)?.country ?? ''
                        );
                        setRegPhoneError('');
                      }}
                      className="min-w-0 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      required
                    >
                      <option value="">{t('Select country code')}</option>
                      {countriesWithCallingCodes.map(({ country, name, callingCode }) => (
                        <option key={country} value={country}>{name} (+{callingCode})</option>
                      ))}
                    </select>
                    <div className="flex min-w-0 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:ring-2 focus-within:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800">
                      <span className="mr-2 shrink-0 text-xs text-slate-500 dark:text-slate-400">
                        {regCountry ? `+${countriesWithCallingCodes.find(({ country }) => country === regCountry)?.callingCode}` : '+'}
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        aria-label={t('Phone')}
                        aria-invalid={Boolean(regPhoneError)}
                        aria-describedby={regPhoneError ? 'registration-phone-error' : undefined}
                        value={regPhone}
                        onChange={(e) => {
                          setRegPhone(e.target.value);
                          setRegPhoneError('');
                        }}
                        onBlur={() => {
                          if (regCountry && regPhone.trim() && !phoneNumberForCountry(regPhone, regCountry)) {
                            setRegPhoneError(t('Enter a valid phone number for the selected country.'));
                          }
                        }}
                        placeholder={regCountry ? t('Phone') : t('Select country code')}
                        disabled={!regCountry}
                        className="min-w-0 w-full bg-transparent py-2.5 text-xs text-slate-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed dark:text-white"
                        required
                      />
                    </div>
                  </div>
                  {regPhoneError && (
                    <p id="registration-phone-error" role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {regPhoneError}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="registration-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Password')}
                  </label>
                  <div className="relative">
                    <input
                      id="registration-password"
                      type={showRegPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                      placeholder="••••••••"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((visible) => !visible)}
                      aria-label={t(showRegPassword ? 'Hide password' : 'Show password')}
                      aria-pressed={showRegPassword}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-[#A32A29] dark:text-slate-400"
                    >
                      {showRegPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Primary Currency
                  </label>
                  <select
                    value={regCurrency}
                    onChange={(e) => setRegCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                  >
                    <option value="USD">USD - US Dollar ($)</option>
                    <option value="EUR">EUR - Euro (€)</option>
                    <option value="GBP">GBP - British Pound (£)</option>
                    <option value="KES">KES - Kenya Shilling (KSh)</option>
                    <option value="CAD">CAD - Canadian Dollar (CA$)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 px-4 bg-[#A32A29] hover:bg-[#881337] active:bg-[#6E1616] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md disabled:opacity-50 mt-2"
                >
                  {authLoading ? 'Creating Account...' : 'Complete Registration'}
                </button>

                <div className="text-center pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                    }}
                    className="font-bold text-[#A32A29] hover:underline"
                  >
                    Sign In
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

      </div>
    );
  }

  // ----------------------------------------------------
  // RENDER: Authenticated Client Banking Dashboard
  // ----------------------------------------------------
  const filteredTransactions = activityTransactions.filter((tx) => {
    if (txFilter === 'deposit' && tx.type !== 'deposit') return false;
    if (txFilter === 'transfer' && !tx.type.includes('transfer')) return false;
    if (txFilter === 'card' && tx.type !== 'card_payment') return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        tx.reference.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q) ||
        (tx.recipientName && tx.recipientName.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Spending analytics: completed transactions of the selected account currency, for the chosen month
  const analyticsCurrency = activeAccount?.currency;
  const monthKeys = Array.from(
    new Set([new Date().toISOString().slice(0, 7), ...transactions.map((t) => t.createdAt.slice(0, 7))])
  )
    .sort()
    .reverse();
  const monthLabel = (key: string) =>
    new Date(`${key}-01T00:00:00Z`).toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthTx = transactions.filter(
    (t) => t.status === 'completed' && t.currency === analyticsCurrency && t.createdAt.slice(0, 7) === analyticsMonth
  );
  const totalInflow = monthTx
    .filter((t) => t.type === 'deposit' || t.type === 'loan_disbursement' || t.type === 'reward_credit')
    .reduce((sum, t) => sum + t.amount, 0);
  const outflowTx = monthTx.filter((t) => t.type !== 'deposit' && t.type !== 'loan_disbursement' && t.type !== 'reward_credit');
  const totalOutflow = outflowTx.reduce((sum, t) => sum + t.amount + t.fee, 0);
  const categoryTotals = Object.entries(
    outflowTx.reduce<Record<string, number>>((acc, t) => {
      acc[t.category] = (acc[t.category] ?? 0) + t.amount + t.fee;
      return acc;
    }, {})
  )
    .map(([name, amount]) => ({ name, amount, percent: totalOutflow > 0 ? Math.round((amount / totalOutflow) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);
  const categoryColors = ['bg-[#A32A29]', 'bg-indigo-600', 'bg-emerald-600', 'bg-amber-500', 'bg-slate-400'];
  const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24 transition-colors">
      
      {/* Top Banner / Welcome Ribbon */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 py-5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#A32A29] text-white font-bold flex items-center justify-center text-base shadow-md">
              {user.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  Welcome, {user.name}
                </h1>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                  KYC Level {user.kycLevel}
                </span>
                {!isOnline && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400">
                    Offline
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span>Internal account: {activeAccount?.accountNumber ?? 'No account yet'}</span>
                <span>·</span>
                <button
                  onClick={() => setActiveModal('security')}
                  className="text-[#A32A29] font-medium hover:underline"
                >
                  {user.biometricsEnabled ? 'Biometric sign-in on' : 'Security settings'}
                </button>
              </div>
            </div>
          </div>

          {/* Quick Currency Selector Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap hidden sm:inline">
              Currencies:
            </span>
            {accounts.map((acc) => (
              <button
                key={acc.id}
                onClick={() => setActiveAccount(acc)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  activeAccount?.id === acc.id
                    ? 'bg-[#A32A29] text-white shadow-md'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>{acc.currency}</span>
                <span className="font-mono font-medium opacity-90">
                  {acc.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </button>
            ))}

            <button
              onClick={() => navigate('/online-banking/open-account')}
              className="px-2.5 py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-500 hover:text-[#A32A29] hover:border-[#A32A29] transition-colors flex items-center gap-1"
              title="Add Currency Account"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </div>

      <nav
        aria-label="Banking services"
        className="sticky top-16 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto py-2">
          {[
            ['account-overview', 'Accounts'],
            ['cards', 'Cards'],
            ['analytics', 'Spending'],
            ['recipients', 'Recipients & profile'],
            ['loans', 'Loans'],
            ['savings', 'Savings'],
            ['rewards', t('Rewards')],
            ['activity', 'Transactions'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="shrink-0 rounded-full px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#A32A29] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A32A29]"
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => navigate('/online-banking/services')}
            className="shrink-0 rounded-full px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#A32A29] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A32A29]"
          >
            Services
          </button>
          <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            onClick={() => setShowPaystackModal(true)}
            className="shrink-0 rounded-full bg-[#A32A29] px-4 py-2 text-xs font-bold text-white hover:bg-[#881337]"
          >
            Deposit
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('p2p')}
            className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            Transfer
          </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        
        {/* ROW 1: Balance Hero Card + Primary Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          
          {/* Active Balance Card */}
          <div id="account-overview" className="scroll-mt-32 lg:col-span-7 bg-gradient-to-br from-slate-900 via-[#1C1F2E] to-slate-900 text-white rounded-3xl p-7 shadow-xl relative overflow-hidden border border-slate-800 flex flex-col justify-between">
            <div className="absolute top-0 right-0 w-80 h-80 bg-[#A32A29]/15 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex items-start justify-between">
              <div>
                <span className="text-xs uppercase font-bold tracking-widest text-[#A32A29]">
                  {activeAccount?.currency} {activeAccount?.accountType.toUpperCase()}
                </span>
                <div className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight mt-2 font-mono-numbers">
                  {activeAccount?.currency}{' '}
                  {activeAccount?.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
                </div>
                <div className="text-xs text-slate-400 mt-1 font-mono-numbers">
                  Available: {activeAccount?.currency} {activeAccount?.availableBalance.toFixed(2)}
                </div>
              </div>

              <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white">
                <Shield className="w-6 h-6" />
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-6 gap-3 pt-8">
              {/* Deposit via Paystack */}
              <button
                onClick={() => setShowPaystackModal(true)}
                className="p-3 rounded-2xl bg-[#A32A29] hover:bg-[#881337] active:bg-[#6E1616] text-white flex flex-col items-center justify-center gap-1.5 shadow-md transition-all text-xs font-bold"
              >
                <ArrowDownLeft className="w-5 h-5" />
                <span>Deposit</span>
              </button>

              {/* Transfer P2P */}
              <button
                onClick={() => setActiveModal('p2p')}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white flex flex-col items-center justify-center gap-1.5 transition-all text-xs font-bold"
              >
                <ArrowUpRight className="w-5 h-5 text-emerald-400" />
                <span>P2P Transfer</span>
              </button>

              {/* SWIFT International Wire */}
              <button
                onClick={() => setActiveModal('swift')}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white flex flex-col items-center justify-center gap-1.5 transition-all text-xs font-bold"
              >
                <Building className="w-5 h-5 text-blue-400" />
                <span>SWIFT Wire</span>
              </button>

              {/* Withdraw */}
              <button
                onClick={() => setActiveModal('withdraw')}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white flex flex-col items-center justify-center gap-1.5 text-xs font-bold"
              >
                <ArrowDownLeft className="w-5 h-5 text-rose-300 rotate-180" />
                <span>Withdraw</span>
              </button>

              {/* Currency Exchange */}
              <button
                onClick={() => setActiveModal('exchange')}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white flex flex-col items-center justify-center gap-1.5 transition-all text-xs font-bold"
              >
                <Repeat className="w-5 h-5 text-amber-400" />
                <span>Exchange FX</span>
              </button>

              <button
                onClick={async () => {
                  if (!activeAccount) return notify('No account selected', 'Select an account before downloading its statement.', 'system');
                  const result = await api.downloadStatement(activeAccount.id);
                  if (result.error) notify('Statement download failed', result.error, 'system');
                  else notify('Statement downloaded', 'Your account statement has been exported as a CSV file.', 'system');
                }}
                disabled={!activeAccount}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white flex flex-col items-center justify-center gap-1.5 transition-all text-xs font-bold disabled:opacity-50"
              >
                <Download className="w-5 h-5 text-sky-300" />
                <span>Statement</span>
              </button>
            </div>
          </div>

          {/* Virtual Card Widget */}
          <div id="cards" className="scroll-mt-32 lg:col-span-5 flex flex-col justify-between">
            {cards.length > 0 ? (
              <div className="bg-gradient-to-tr from-[#A32A29] via-[#881337] to-[#450A0A] text-white rounded-3xl p-6 shadow-xl border border-rose-900/40 relative overflow-hidden flex flex-col justify-between h-full min-h-[220px]">
                <div className="flex items-center justify-between">
                  <span className="font-display font-black tracking-widest text-sm uppercase">
                    GLOBAL {cards[0].cardType === 'debit_virtual' ? 'VIRTUAL' : 'DEBIT'}
                  </span>
                  <span className="text-xs font-mono font-bold bg-white/20 px-2 py-0.5 rounded uppercase">
                    {cards[0].brand}
                  </span>
                </div>

                <div className="my-4">
                  <div className="w-10 h-7 rounded bg-amber-400/80 mb-2 border border-amber-300" />
                  <div className="font-mono text-lg sm:text-xl font-bold tracking-widest">
                    {revealedCardId === cards[0].id && revealedSecurity
                      ? revealedSecurity.fullNumber
                      : cards[0].cardNumber}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-rose-200">Cardholder</div>
                    <div className="font-semibold tracking-wide">{cards[0].cardHolder}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div>
                      <div className="text-[9px] uppercase tracking-wider text-rose-200">Expires</div>
                      <div className="font-mono font-bold">
                        {cards[0].expiryMonth.toString().padStart(2, '0')}/{cards[0].expiryYear.toString().slice(-2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase tracking-wider text-rose-200">CVV</div>
                      <div className="font-mono font-bold">
                        {revealedCardId === cards[0].id && revealedSecurity ? revealedSecurity.cvv : '•••'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs">
                  <button
                    onClick={() => void toggleRevealCardSecurity(cards[0].id)}
                    disabled={revealingCard}
                    className="flex items-center gap-1.5 text-white/90 hover:text-white font-semibold disabled:opacity-60"
                  >
                    {revealedCardId === cards[0].id ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{revealingCard ? 'Verifying Passkey…' : revealedCardId === cards[0].id ? 'Hide CVV' : 'Verify Passkey to Reveal'}</span>
                  </button>

                  <button
                    onClick={() => toggleFreezeCard(cards[0].id)}
                    className="flex items-center gap-1.5 text-white/90 hover:text-white font-semibold"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{cards[0].status === 'active' ? 'Freeze Card' : 'Unfreeze Card'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                <p className="text-xs text-slate-500">Cards are unavailable until a licensed card issuer is connected.</p>
              </div>
            )}
          </div>
        </div>

        {/* ROW 2: Spending analytics, calculated from this customer's own transactions */}
        <div id="analytics" className="scroll-mt-32 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <PieIcon className="w-5 h-5 text-[#A32A29]" />
                <h2 className="font-bold text-lg text-slate-900 dark:text-white">Monthly Spending Analytics</h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Completed {analyticsCurrency ?? ''} transactions for the selected month
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-500">Period:</span>
              <select
                value={analyticsMonth}
                onChange={(e) => setAnalyticsMonth(e.target.value)}
                className="text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white outline-none"
              >
                {monthKeys.map((key) => (
                  <option key={key} value={key}>
                    {monthLabel(key)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500">Money in</span>
              <div className="text-xl font-bold font-mono-numbers text-emerald-600 dark:text-emerald-400 mt-1">
                +{analyticsCurrency} {money(totalInflow)}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500">Money out (including fees)</span>
              <div className="text-xl font-bold font-mono-numbers text-slate-900 dark:text-white mt-1">
                -{analyticsCurrency} {money(totalOutflow)}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500">Net for the month</span>
              <div className="text-xl font-bold font-mono-numbers text-indigo-600 dark:text-indigo-400 mt-1">
                {totalInflow - totalOutflow < 0 ? '-' : '+'}
                {analyticsCurrency} {money(Math.abs(totalInflow - totalOutflow))}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Where the money went</h4>
            {categoryTotals.length === 0 ? (
              <p className="text-xs text-slate-500">No outgoing transactions in this month yet.</p>
            ) : (
              <div className="space-y-2.5">
                {categoryTotals.map((cat, idx) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-700 dark:text-slate-300">{cat.name}</span>
                      <span className="font-mono-numbers font-bold text-slate-900 dark:text-white">
                        {analyticsCurrency} {money(cat.amount)} ({cat.percent}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${categoryColors[idx % categoryColors.length]}`} style={{ width: `${cat.percent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <section id="recipients" className="scroll-mt-32 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div>
            <h3 className="font-bold text-lg text-slate-900 dark:text-white">Recipients and account services</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Save transfer recipients and submit account closure requests for bank review.</p>
          </div>
          {accountServiceError && <p role="alert" className="rounded-xl bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">{accountServiceError}</p>}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Saved beneficiaries</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input aria-label="Beneficiary label" placeholder="Recipient label" value={beneficiaryForm.displayName} onChange={(event) => setBeneficiaryForm({ ...beneficiaryForm, displayName: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
                <input aria-label="Account holder" placeholder="Account holder name" value={beneficiaryForm.accountName} onChange={(event) => setBeneficiaryForm({ ...beneficiaryForm, accountName: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
                <input aria-label="Account number" placeholder="Account number" value={beneficiaryForm.accountNumber} onChange={(event) => setBeneficiaryForm({ ...beneficiaryForm, accountNumber: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
                <input aria-label="Bank name" placeholder="Bank name" value={beneficiaryForm.bankName} onChange={(event) => setBeneficiaryForm({ ...beneficiaryForm, bankName: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
                <input aria-label="Bank code optional" placeholder="Bank / branch code (optional)" value={beneficiaryForm.bankCode} onChange={(event) => setBeneficiaryForm({ ...beneficiaryForm, bankCode: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
                <select aria-label="Beneficiary currency" value={beneficiaryForm.currency} onChange={(event) => setBeneficiaryForm({ ...beneficiaryForm, currency: event.target.value as CurrencyCode })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs">
                  {['KES', 'USD', 'EUR', 'GBP', 'CAD', 'JPY', 'CNY', 'CHF', 'NZD', 'KRW'].map((currency) => <option key={currency}>{currency}</option>)}
                </select>
              </div>
              <button onClick={() => void saveBeneficiary()} className="rounded-xl bg-[#A32A29] px-4 py-2 text-xs font-bold text-white">Save recipient</button>
              {beneficiaries.length === 0 ? <p className="text-xs text-slate-500">No saved recipients.</p> : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {beneficiaries.map((beneficiary) => (
                    <div key={beneficiary.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-200">{beneficiary.displayName} · {beneficiary.currency}</div>
                        <div className="text-[11px] text-slate-500">{beneficiary.accountNumber} · {beneficiary.bankName} · {beneficiary.type}</div>
                      </div>
                      <button onClick={() => void deleteSavedBeneficiary(beneficiary.id)} className="text-rose-600 hover:underline">Remove</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Request account closure</h4>
              <p className="text-xs text-slate-500">Closure requires bank approval. Accounts must have zero ledger and available balance before staff can approve closure.</p>
              <label className="block text-xs text-slate-500">Account
                <select value={activeAccount?.id ?? ''} onChange={(event) => {
                  const next = accounts.find((account) => account.id === event.target.value);
                  if (next) setActiveAccount(next);
                }} className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white">
                  {accounts.filter((account) => account.status !== 'closed').map((account) => <option key={account.id} value={account.id}>{account.accountNumber} · {account.currency} · {account.status}</option>)}
                </select>
              </label>
              <textarea aria-label="Account closure reason" maxLength={500} placeholder="Reason for closure" value={closureReason} onChange={(event) => setClosureReason(event.target.value)} rows={2} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
              <button onClick={() => void submitAccountClosure()} disabled={!activeAccount || activeAccount.status !== 'active'} className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold disabled:opacity-50">Submit closure request</button>
              {closureRequestsTotal > 0 && <div className="space-y-2 pt-2">
                <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">Closure request history</h5>
                {closureRequests.map((request) => (
                  <div key={request.id} className="flex justify-between gap-2 text-[11px] text-slate-500">
                    <span>{request.reason}</span><span className="flex items-center gap-2 font-bold uppercase">
                      {request.status}{request.decisionReason ? ` · ${request.decisionReason}` : ''}
                      {request.status === 'pending' && <button onClick={async () => {
                        const result = await api.cancelAccountClosure(request.id);
                        if (result.error) setAccountServiceError(result.error);
                        else await loadAccountServices();
                      }} className="normal-case text-rose-600 hover:underline">Cancel</button>}
                    </span>
                  </div>
                ))}
                <PaginationControls page={closureRequestsPage} pageSize={CUSTOMER_LIST_PAGE_SIZE} total={closureRequestsTotal} onPageChange={setClosureRequestsPage} />
              </div>}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Personal details</h4>
              <p className="text-xs text-slate-500">Confirm changes with your current password. Email changes require a separate verified process.</p>
              <input aria-label="Full legal name" value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} placeholder="Full legal name" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
              <input aria-label="Phone number" value={profileForm.phone} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} placeholder="Phone number" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
              <input aria-label="Current password to confirm profile changes" type="password" value={profileForm.currentPassword} onChange={(event) => setProfileForm({ ...profileForm, currentPassword: event.target.value })} placeholder="Current password" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
              <button onClick={() => void saveProfile()} disabled={!profileForm.currentPassword} className="rounded-xl bg-slate-900 dark:bg-slate-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Update details</button>
            </div>
          </div>
        </section>

        {/* Lending products and the customer's loan lifecycle */}
        <section id="loans" className="scroll-mt-32 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Loans and lending</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Review bank-configured loan terms, apply, track decisions, and repay active loans. Interest is simple annual interest prorated by the loan term.
              </p>
            </div>
            <button onClick={() => void loadLoans()} disabled={loanLoading} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-50">
              {loanLoading ? 'Loading…' : 'Refresh'}
            </button>
          </div>

          {loanError && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">{loanError}</p>}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Apply for a loan</h4>
              {loanProducts.length === 0 ? (
                <p className="text-xs text-slate-500">There are no loan products currently available.</p>
              ) : (
                <>
                  <label className="block text-xs text-slate-500">
                    Loan product
                    <select value={loanProductId} onChange={(event) => setLoanProductId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white">
                      {loanProducts.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.currency} · {product.annualInterestRate}% p.a.</option>)}
                    </select>
                  </label>
                  {loanProducts.find((product) => product.id === loanProductId) && (() => {
                    const product = loanProducts.find((item) => item.id === loanProductId)!;
                    return <p className="text-[11px] text-slate-500">
                      {product.description || 'Bank-configured lending product'} · Amount {product.currency} {product.minimumAmount.toLocaleString()}–{product.maximumAmount.toLocaleString()} · Term {product.minimumTermMonths}–{product.maximumTermMonths} months
                    </p>;
                  })()}
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs text-slate-500">
                      Amount
                      <input type="number" min="0.01" step="0.01" value={loanAmount} onChange={(event) => setLoanAmount(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white" />
                    </label>
                    <label className="text-xs text-slate-500">
                      Term (months)
                      <input type="number" min="1" step="1" value={loanTermMonths} onChange={(event) => setLoanTermMonths(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white" />
                    </label>
                  </div>
                  <label className="block text-xs text-slate-500">
                    Loan purpose
                    <textarea maxLength={500} value={loanPurpose} onChange={(event) => setLoanPurpose(event.target.value)} rows={3} className="mt-1 w-full resize-y rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white" />
                  </label>
                  <button onClick={() => void submitLoanApplication()} disabled={loanLoading} className="w-full rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                    Submit application
                  </button>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Your loan applications</h4>
              {loanApplications.length === 0 ? (
                <p className="text-xs text-slate-500">{loanLoading ? 'Loading applications…' : 'No loan applications yet.'}</p>
              ) : (
                <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
                  {loanApplications.map((loan) => (
                    <article key={loan.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-sm text-slate-900 dark:text-white">{loan.reference}</p>
                          <p className="text-[11px] text-slate-500">{loan.currency} {loan.requestedAmount.toLocaleString()} · {loan.termMonths} months</p>
                        </div>
                        <span className="text-[10px] font-bold uppercase text-slate-500">{loan.status}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{loan.purpose}</p>
                      {loan.status === 'active' && loan.outstandingAmount !== null && (
                        <div className="flex items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-700 pt-2">
                          <span className="text-xs text-slate-500">Outstanding: {loan.currency} {loan.outstandingAmount.toLocaleString()}</span>
                          <div className="flex gap-2">
                            <input type="number" min="0.01" step="0.01" aria-label="Repayment amount" value={loanRepaymentAmounts[loan.id] ?? ''} onChange={(event) => setLoanRepaymentAmounts((current) => ({ ...current, [loan.id]: event.target.value }))} className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-white" />
                            <button onClick={() => void submitLoanRepayment(loan)} className="rounded-lg bg-slate-900 dark:bg-slate-700 px-3 py-1 text-xs font-bold text-white">Repay</button>
                          </div>
                        </div>
                      )}
                      {loan.status === 'rejected' && loan.decisionReason && <p className="text-[11px] text-rose-600 dark:text-rose-300">Decision: {loan.decisionReason}</p>}
                    </article>
                  ))}
                </div>
              )}
              {loanApplicationsTotal > 0 && (
                <PaginationControls page={loanApplicationsPage} pageSize={CUSTOMER_LIST_PAGE_SIZE} total={loanApplicationsTotal} onPageChange={setLoanApplicationsPage} />
              )}
            </div>
          </div>
        </section>

        {/* ROW 3: High-Yield Savings Vaults */}
        <div id="savings" className="scroll-mt-32 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <span>Savings Vaults</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Set aside money for a goal. Vault money is held in the same currency as the account you pay from.
              </p>
            </div>

            <button
              onClick={() => setActiveModal('create_vault')}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4 text-[#A32A29]" />
              <span>New Vault</span>
            </button>
          </div>

          {savingsGoals.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-6">You have no savings vaults yet. Create one to start saving toward a goal.</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {savingsGoals.map((g) => {
              const progress = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
              return (
                <div
                  key={g.id}
                  className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">{g.title}</h4>
                      <span className="text-[11px] text-slate-400">{g.targetDate ? `Target date: ${g.targetDate}` : 'No target date'}</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">{g.status.replace('_', ' ')}</span>
                  </div>

                  <div className="flex items-baseline justify-between font-mono-numbers">
                    <span className="text-xl font-bold text-slate-900 dark:text-white">
                      {g.currency} {g.currentAmount.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-500">
                      of {g.currency} {g.targetAmount.toLocaleString()} ({progress}%)
                    </span>
                  </div>

                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-[#A32A29] h-full rounded-full transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  {g.status === 'in_progress' && (
                    <div className="pt-2 flex items-center justify-end gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={`Amount (${g.currency})`}
                        value={vaultDeposits[g.id] ?? ''}
                        onChange={(e) => setVaultDeposits((prev) => ({ ...prev, [g.id]: e.target.value }))}
                        className="w-32 px-2.5 py-1.5 text-xs font-mono-numbers rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                      />
                      <button
                        onClick={async () => {
                          const num = parseFloat(vaultDeposits[g.id] ?? '');
                          if (!(num > 0)) return notify('Check the amount', 'Enter an amount above zero.', 'system');
                          const payFrom = accounts.find((account) => account.currency === g.currency && account.status === 'active');
                          if (!payFrom) return notify('No matching account', `You need an active ${g.currency} account to fund this vault.`, 'system');
                          if (finish(await depositToSavings(g.id, num, payFrom.id), 'Vault deposit failed')) {
                            setVaultDeposits((prev) => ({ ...prev, [g.id]: '' }));
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#A32A29] text-xs font-bold text-slate-700 dark:text-slate-200"
                      >
                        Add to vault
                      </button>
                    </div>
                  )}
                  {g.status !== 'cancelled' && g.currentAmount > 0 && (
                    <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-700">
                      <input
                        type="number"
                        min="0.01"
                        max={g.currentAmount}
                        step="0.01"
                        aria-label={`Withdraw from ${g.title}`}
                        placeholder={`Withdraw (${g.currency})`}
                        value={vaultWithdrawals[g.id] ?? ''}
                        onChange={(event) => setVaultWithdrawals((current) => ({ ...current, [g.id]: event.target.value }))}
                        className="w-32 px-2.5 py-1.5 text-xs font-mono-numbers rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                      />
                      <button
                        onClick={async () => {
                          const amount = Number(vaultWithdrawals[g.id]);
                          if (!(amount > 0)) return notify('Check the amount', 'Enter a withdrawal amount above zero.', 'system');
                          const receivingAccount = accounts.find((account) => account.currency === g.currency && account.status === 'active');
                          if (!receivingAccount) return notify('No matching account', `You need an active ${g.currency} account to receive this withdrawal.`, 'system');
                          const result = await api.withdrawFromSavings(g.id, receivingAccount.id, amount);
                          if (result.error) return notify('Vault withdrawal failed', result.error, 'system');
                          setVaultWithdrawals((current) => ({ ...current, [g.id]: '' }));
                          await refreshData();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#A32A29] text-xs font-bold text-slate-700 dark:text-slate-200"
                      >
                        Withdraw
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ROW 4: Real-time Transaction Ledger */}
        <div id="activity" className="scroll-mt-32 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Real-Time Account Activities</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Instant push-notified transaction ledger with cryptographic references
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Search input */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search reference or payee..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    changeActivityPage(1);
                  }}
                  className="pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none w-48 sm:w-60"
                />
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
                <button
                  onClick={() => {
                    setTxFilter('all');
                    changeActivityPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    txFilter === 'all'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => {
                    setTxFilter('deposit');
                    changeActivityPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    txFilter === 'deposit'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Deposits
                </button>
                <button
                  onClick={() => {
                    setTxFilter('transfer');
                    changeActivityPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    txFilter === 'transfer'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Transfers
                </button>
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          {activityError && <p role="alert" className="text-xs text-rose-600">{activityError}</p>}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-2">Transaction Details</th>
                  <th className="py-3 px-2">Category</th>
                  <th className="py-3 px-2">Reference</th>
                  <th className="py-3 px-2">Date / Time</th>
                  <th className="py-3 px-2 text-right">Amount</th>
                  <th className="py-3 px-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTransactions.map((tx) => {
                  const isCredit = tx.type === 'deposit' || tx.type === 'loan_disbursement' || tx.type === 'reward_credit';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3.5 px-2">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isCredit
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600'
                                : 'bg-[#A32A29]/10 text-[#A32A29]'
                            }`}
                          >
                            {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{tx.description}</div>
                            {tx.recipientName && (
                              <div className="text-[11px] text-slate-400">To: {tx.recipientName}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-2 text-slate-600 dark:text-slate-300 font-medium">{tx.category}</td>
                      <td className="py-3.5 px-2 font-mono text-[11px] text-slate-500">{tx.reference}</td>
                      <td className="py-3.5 px-2 text-slate-500 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}{' '}
                        {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3.5 px-2 text-right font-mono-numbers font-bold">
                        <span className={isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}>
                          {isCredit ? '+' : '-'}{tx.currency}{' '}
                          {tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-3.5 px-2 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            tx.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                              : tx.status === 'flagged_suspicious'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                          }`}
                        >
                          {tx.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
            <span>{activityTotal === 0 ? 'No records' : `${(activityPage - 1) * 25 + 1}-${Math.min(activityPage * 25, activityTotal)} of ${activityTotal}`}</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={activityPage <= 1} onClick={() => changeActivityPage(activityPage - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700">Previous</button>
              <span>Page {activityPage} of {Math.max(1, Math.ceil(activityTotal / 25))}</span>
              <button type="button" disabled={activityPage >= Math.max(1, Math.ceil(activityTotal / 25))} onClick={() => changeActivityPage(activityPage + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700">Next</button>
            </div>
          </div>
        </div>

      </div>

      {/* Paystack Deposit Modal */}
      <PaystackModal isOpen={showPaystackModal} onClose={() => setShowPaystackModal(false)} />


      {/* P2P Transfer Modal */}
      {activeModal === 'p2p' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Peer-to-Peer Instant Transfer</h3>
            <p className="text-xs text-slate-500">Transfer to a saved Global Bank recipient, or enter their email or phone.</p>

            {beneficiaries.some((beneficiary) => beneficiary.type === 'internal' && beneficiary.currency === activeAccount?.currency) && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Saved Global Bank recipient</label>
                <select
                  value={p2pBeneficiaryId}
                  onChange={(event) => {
                    setP2pBeneficiaryId(event.target.value);
                    if (event.target.value) setP2pRecipient('');
                  }}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="">Choose a saved recipient</option>
                  {beneficiaries.filter((beneficiary) => beneficiary.type === 'internal' && beneficiary.currency === activeAccount?.currency).map((beneficiary) => (
                    <option key={beneficiary.id} value={beneficiary.id}>{beneficiary.displayName} · {beneficiary.accountNumber}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Recipient Email or Phone {!p2pBeneficiaryId && '(required unless a saved recipient is selected)'}
              </label>
              <input
                type="text"
                value={p2pRecipient}
                onChange={(e) => setP2pRecipient(e.target.value)}
                disabled={!!p2pBeneficiaryId}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
                placeholder="name@example.com or phone number"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Amount ({activeAccount?.currency})
              </label>
              <input
                type="number"
                step="0.01"
                value={p2pAmount}
                onChange={(e) => setP2pAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold font-mono-numbers rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Note / Reference</label>
              <input
                type="text"
                value={p2pNote}
                onChange={(e) => setP2pNote(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A32A29]"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={async () => {
                  const num = parseFloat(p2pAmount);
                  if ((!p2pBeneficiaryId && !p2pRecipient.trim()) || !(num > 0)) return notify('Check the form', 'Choose a saved recipient or enter their contact, and enter an amount above zero.', 'system');
                  setModalBusy(true);
                  const ok = finish(await transferP2P(p2pRecipient.trim(), num, p2pNote, p2pBeneficiaryId || undefined), 'Transfer failed');
                  setModalBusy(false);
                  if (ok) {
                    setP2pRecipient('');
                    setP2pBeneficiaryId('');
                    setP2pAmount('');
                    setP2pNote('');
                    setActiveModal('none');
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-60 text-white text-xs font-bold"
              >
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SWIFT International Wire Modal */}
      {activeModal === 'swift' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">International SWIFT Wire Transfer</h3>
            <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              International bank transfers are currently unavailable because no approved transfer provider is configured. No funds will be moved or reserved.
            </p>

            <fieldset disabled className="space-y-4 opacity-50" aria-label="Unavailable international wire details">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Recipient Legal Name
                </label>
                <input
                  type="text"
                  value={swiftRecipient}
                  onChange={(e) => setSwiftRecipient(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Destination Country
                </label>
                <input
                  type="text"
                  value={swiftCountry}
                  onChange={(e) => setSwiftCountry(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  IBAN / Account Number
                </label>
                <input
                  type="text"
                  value={swiftIban}
                  onChange={(e) => setSwiftIban(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  SWIFT / BIC Code
                </label>
                <input
                  type="text"
                  value={swiftBic}
                  onChange={(e) => setSwiftBic(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Recipient Bank Name
              </label>
              <input
                type="text"
                value={swiftBank}
                onChange={(e) => setSwiftBank(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Send Amount ({activeAccount?.currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={swiftAmount}
                  onChange={(e) => setSwiftAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-bold font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Target Currency
                </label>
                <select
                  value={swiftTargetCurrency}
                  onChange={(e) => setSwiftTargetCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                >
                  {(['USD', 'EUR', 'GBP', 'KES', 'CAD', 'JPY', 'CNY', 'CHF', 'NZD', 'KRW'] as CurrencyCode[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-xl text-xs space-y-1 font-mono-numbers">
              {!(parseFloat(swiftAmount) > 0) ? (
                <div className="text-slate-500">Enter an amount to see the fee and payout.</div>
              ) : wireQuote?.error ? (
                <div className="text-amber-600">{wireQuote.error}</div>
              ) : wireQuote ? (
                <>
                  <div className="flex justify-between text-slate-500">
                    <span>Fee ({activeAccount?.currency}):</span>
                    <span>{Number(wireQuote.fee).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Rate:</span>
                    <span>{wireQuote.rate}</span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                    <span>Recipient receives:</span>
                    <span>
                      {swiftTargetCurrency} {Number(wireQuote.convertedAmount).toFixed(2)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-slate-500">Calculating…</div>
              )}
            </div>
            </fieldset>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled
                onClick={async () => {
                  const num = parseFloat(swiftAmount);
                  if (!(num > 0)) return notify('Check the form', 'Enter an amount above zero.', 'system');
                  setModalBusy(true);
                  const ok = finish(
                    await transferInternational({
                      recipientName: swiftRecipient,
                      recipientIban: swiftIban,
                      swiftBic: swiftBic,
                      recipientBank: swiftBank,
                      recipientCountry: swiftCountry,
                      amount: num,
                      targetCurrency: swiftTargetCurrency,
                    }),
                    'Wire not submitted'
                  );
                  setModalBusy(false);
                  if (ok) {
                    setSwiftRecipient('');
                    setSwiftIban('');
                    setSwiftBic('');
                    setSwiftBank('');
                    setSwiftCountry('');
                    setSwiftAmount('');
                    setActiveModal('none');
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-60 text-white text-xs font-bold"
              >
                Unavailable
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Currency Exchange Modal */}
      {activeModal === 'exchange' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Multi-Currency Sub-Account Exchange</h3>
            <p className="text-xs text-slate-500">Instant currency conversion between your verified local accounts.</p>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Source Account ({activeAccount?.currency})
              </label>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold">
                {activeAccount?.currency} - Balance: {activeAccount?.balance.toFixed(2)}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Destination Currency Account
              </label>
              <select
                value={exchangeTargetAcc}
                onChange={(e) => setExchangeTargetAcc(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              >
                <option value="">Select destination account...</option>
                {accounts
                  .filter((a) => a.id !== activeAccount?.id)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.currency} ({a.accountNumber}) - Balance: {a.balance.toFixed(2)}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Amount to Convert ({activeAccount?.currency})
              </label>
              <input
                type="number"
                step="0.01"
                value={exchangeAmount}
                onChange={(e) => setExchangeAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={async () => {
                  const num = parseFloat(exchangeAmount);
                  if (!(num > 0) || !exchangeTargetAcc) return notify('Check the form', 'Choose a destination account and an amount above zero.', 'system');
                  setModalBusy(true);
                  const ok = finish(await exchangeCurrency(exchangeTargetAcc, num), 'Exchange failed');
                  setModalBusy(false);
                  if (ok) {
                    setExchangeAmount('');
                    setActiveModal('none');
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-60 text-white text-xs font-bold"
              >
                Convert Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      {activeModal === 'withdraw' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Request a Withdrawal</h3>
            <p className="text-xs text-slate-500">
              The amount is reserved on your account right away and is paid out once a bank manager approves the request.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Amount ({activeAccount?.currency})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold font-mono-numbers rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Pay out to</label>
              <select
                value={withdrawMethod}
                onChange={(e) => setWithdrawMethod(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              >
                <option value="bank_account">Bank account</option>
                <option value="mobile_money">Mobile money</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {withdrawMethod === 'mobile_money' ? 'Mobile money number' : 'Bank name and account number'}
              </label>
              <input
                type="text"
                value={withdrawDest}
                onChange={(e) => setWithdrawDest(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={async () => {
                  const num = parseFloat(withdrawAmount);
                  if (!(num > 0) || !withdrawDest.trim()) return notify('Check the form', 'Enter an amount and where to pay it out.', 'system');
                  setModalBusy(true);
                  const ok = finish(await withdrawFunds(num, withdrawMethod, withdrawDest.trim()), 'Withdrawal not submitted');
                  setModalBusy(false);
                  if (ok) {
                    setWithdrawAmount('');
                    setWithdrawDest('');
                    setActiveModal('none');
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-60 text-white text-xs font-bold"
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Security Settings Modal */}
      {activeModal === 'security' && <SecurityPanel onClose={() => setActiveModal('none')} />}

      {/* Create Savings Vault Modal */}
      {activeModal === 'create_vault' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Create Savings Vault</h3>
            <p className="text-xs text-slate-500">Set a target and move money into it from your {activeAccount?.currency} account whenever you like.</p>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Goal Title</label>
              <input
                type="text"
                value={vaultTitle}
                onChange={(e) => setVaultTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Target Amount (${activeAccount?.currency})
              </label>
              <input
                type="number"
                value={vaultTarget}
                onChange={(e) => setVaultTarget(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={async () => {
                  const num = parseFloat(vaultTarget);
                  if (!vaultTitle.trim() || !(num > 0)) return notify('Check the form', 'Give the vault a name and a target above zero.', 'system');
                  setModalBusy(true);
                  const ok = finish(await createSavingsGoal(vaultTitle.trim(), num), 'Vault not created');
                  setModalBusy(false);
                  if (ok) {
                    setVaultTitle('');
                    setVaultTarget('');
                    setActiveModal('none');
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-60 text-white text-xs font-bold"
              >
                Start Vault
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
