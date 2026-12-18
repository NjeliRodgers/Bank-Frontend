import React, { useState, useEffect, useCallback } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  CreditCard,
  AlertTriangle,
  FileText,
  Activity,
  Coins,
  Headset,
  Lock,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Download,
  RefreshCw,
  Eye,
  Mail,
  UserCheck,
  TrendingUp,
  Building,
  Scale,
  Gift,
  KeyRound,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { PaginationControls } from '../components/PaginationControls.js';
import { AccountStatusBadge } from '../components/AccountStatusBadge.js';
import { AdminRewardCodesPanel } from '../components/AdminRewardCodesPanel.js';
import { AdminBankingCodesPanel } from '../components/AdminBankingCodesPanel.js';
import { AdminStaffInvitationsPanel } from '../components/AdminStaffInvitationsPanel.js';
import { AccountProductRequirementsEditor } from '../components/AccountProductRequirementsEditor.js';
import { useLanguage } from '../context/LanguageContext.js';
import {
  AccountApplication, AccountProduct, AccountProductRequirements, BeneficiaryWhitelistRequest, ChequeStopRequest,
  AdminAccount, ChequebookOrder, ExchangeRateItem,
} from '../types/index.js';
import { validateAccountProductRequirements } from '../utils/accountRequirements.js';

interface AdminPortalProps {
  onNavigate: (view: 'landing' | 'banking' | 'admin' | 'business' | 'personal') => void;
}

const LIST_PAGE_SIZE = 25;

export const AdminPortal: React.FC<AdminPortalProps> = ({ onNavigate }) => {
  const { user, login, verify2FA, twoFactorChallenge, isManager, isLoading } = useAuth();
  const { t } = useLanguage();
  const canManageLoans = user?.role === 'manager' || user?.role === 'admin' || user?.role === 'super_admin';
  const canReviewServiceRequests = canManageLoans || user?.role === 'compliance';
  const location = useLocation();
  const navigate = useNavigate();

  // Manager sign-in form
  const [managerEmail, setManagerEmail] = useState('');
  const [managerPassword, setManagerPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [notice, setNotice] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Admin Dashboard Tabs
  type TabId = 'overview' | 'users' | 'transactions' | 'reports' | 'audit' | 'rates' | 'support' | 'loans' | 'accounts' | 'reconciliation' | 'service-requests' | 'rewards' | 'codes' | 'staff-invitations';
  const TAB_IDS: TabId[] = ['overview', 'users', 'transactions', 'reports', 'audit', 'rates', 'support', 'loans', 'accounts', 'reconciliation', 'service-requests', 'rewards', 'codes', 'staff-invitations'];
  const tabFromUrl = location.pathname.split('/')[2] as TabId | undefined;
  const activeTab: TabId = tabFromUrl && TAB_IDS.includes(tabFromUrl) && (tabFromUrl !== 'staff-invitations' || user?.role === 'super_admin') ? tabFromUrl : 'overview';
  const setActiveTab = (tab: TabId) => navigate(`/manager/${tab}?page=1`);

  // Dashboard Data
  const [overviewMetrics, setOverviewMetrics] = useState<any>(null);
  const [userList, setUserList] = useState<any[]>([]);
  const [adminTxns, setAdminTxns] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [reportData, setReportData] = useState<any>(null);
  const [reconciliation, setReconciliation] = useState<any>(null);
  const [reconciliationLoading, setReconciliationLoading] = useState(false);
  const [rateRows, setRateRows] = useState<ExchangeRateItem[]>([]);
  const [rateInputs, setRateInputs] = useState<Record<string, string>>({});
  const [threads, setThreads] = useState<any[]>([]);
  const [openThread, setOpenThread] = useState<any>(null);
  const [threadMessages, setThreadMessages] = useState<any[]>([]);
  const [customerDetails, setCustomerDetails] = useState<any>(null);
  const [staffLoanApplications, setStaffLoanApplications] = useState<any[]>([]);
  const [closureQueue, setClosureQueue] = useState<any[]>([]);
  const [accountApplications, setAccountApplications] = useState<AccountApplication[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [accountStatusFilter, setAccountStatusFilter] = useState<'all' | 'active' | 'frozen' | 'closed'>('all');
  const [selectedAdminAccount, setSelectedAdminAccount] = useState<AdminAccount | null>(null);
  const [accountHoldReason, setAccountHoldReason] = useState<'admin_hold' | 'compliance_hold'>('admin_hold');
  const [accountStatusReason, setAccountStatusReason] = useState('');
  const [accountRefresh, setAccountRefresh] = useState(0);
  const [serviceWhitelistRequests, setServiceWhitelistRequests] = useState<BeneficiaryWhitelistRequest[]>([]);
  const [serviceChequebookOrders, setServiceChequebookOrders] = useState<ChequebookOrder[]>([]);
  const [serviceChequeStops, setServiceChequeStops] = useState<ChequeStopRequest[]>([]);
  const [serviceReasons, setServiceReasons] = useState<Record<string, string>>({});
  const [adminAccountProducts, setAdminAccountProducts] = useState<AccountProduct[]>([]);
  const [newAccountProduct, setNewAccountProduct] = useState({
    id: '',
    category: 'personal' as AccountProduct['category'],
    name: '',
    description: '',
    eligibility: '',
    minimum_opening_deposit: '',
    monthly_fee: '',
    daily_transfer_limit: '',
    requirements: { fields: [], documents: [] } as AccountProductRequirements,
  });
  const [loanProductForm, setLoanProductForm] = useState({
    name: '', description: '', currency: 'KES', minimumAmount: '', maximumAmount: '',
    annualInterestRate: '', minimumTermMonths: '1', maximumTermMonths: '12',
  });
  const [replyText, setReplyText] = useState('');
  const [dbHealth, setDbHealth] = useState<'checking' | 'connected' | 'unreachable'>('checking');
  const [searchQuery, setSearchQuery] = useState('');
  const [listPage, setListPage] = useState(() => {
    const page = Number(new URLSearchParams(location.search).get('page') ?? '1');
    return Number.isSafeInteger(page) && page > 0 ? page : 1;
  });
  const [listTotals, setListTotals] = useState({
    users: 0, transactions: 0, audit: 0, support: 0, loans: 0, closureRequests: 0, accountRecords: 0,
    accountApplications: 0, whitelist: 0, chequebooks: 0, chequeStops: 0,
  });

  useEffect(() => {
    const page = Number(new URLSearchParams(location.search).get('page') ?? '1');
    setListPage(Number.isSafeInteger(page) && page > 0 ? page : 1);
  }, [location.search]);

  const changeListPage = (page: number) => {
    const params = new URLSearchParams(location.search);
    params.set('page', String(page));
    navigate({ pathname: location.pathname, search: `?${params.toString()}` }, { replace: true });
  };

  // Status Action Modal
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [newStatus, setNewStatus] = useState<string>('active');
  const [statusReason, setStatusReason] = useState<string>('');

  const navigationGroups: {
    title: string;
    items: Array<{ id: TabId; label: string; icon: React.ElementType; badge?: string }>;
  }[] = [
    {
      title: 'Workspace',
      items: [
        { id: 'overview', label: 'Overview', icon: Activity },
        { id: 'users', label: 'Customers', icon: Users, badge: String(listTotals.users) },
        { id: 'accounts', label: 'Accounts & requests', icon: Building, badge: String(listTotals.accountRecords + closureQueue.length) },
      ],
    },
    {
      title: 'Banking operations',
      items: [
        { id: 'transactions', label: 'Transactions', icon: CreditCard, badge: String(listTotals.transactions) },
        {
          id: 'loans',
          label: 'Loans & lending',
          icon: Coins,
          badge: String(staffLoanApplications.filter((loan) => loan.status === 'pending').length),
        },
        ...(canManageLoans ? [{ id: 'rewards' as TabId, label: t('Reward codes'), icon: Gift }] : []),
        ...(canManageLoans ? [{ id: 'codes' as TabId, label: t('Codes Management'), icon: KeyRound }] : []),
        { id: 'rates', label: 'Exchange rates', icon: TrendingUp },
      ],
    },
    {
      title: 'Risk & customer care',
      items: [
        {
          id: 'support',
          label: 'Support inbox',
          icon: Headset,
          badge: String(threads.filter((thread) => thread.awaitingReply).length),
        },
        { id: 'reports', label: 'Financial & AML reports', icon: FileText },
        { id: 'reconciliation', label: 'Ledger reconciliation', icon: Scale },
        { id: 'service-requests', label: 'Customer service requests', icon: FileText },
        { id: 'audit', label: 'Audit logs', icon: ShieldCheck },
      ],
    },
    ...(user?.role === 'super_admin'
      ? [{
          title: 'Access management',
          items: [{ id: 'staff-invitations' as TabId, label: 'Staff invitations', icon: UserCheck }],
        }]
      : []),
  ];

  const loadAdminData = useCallback(async () => {
    const [ov, usersRes, txsRes, logsRes, ratesRes, threadsRes] = await Promise.all([
      api.getAdminOverview(),
      api.getAdminUsers({ page: listPage, pageSize: LIST_PAGE_SIZE }),
      api.getAdminTransactions({ page: listPage, pageSize: LIST_PAGE_SIZE, search: searchQuery.trim() || undefined }),
      api.getAdminAuditLogs({ page: listPage, pageSize: LIST_PAGE_SIZE }),
      api.getAdminRates(),
      api.getSupportThreads({ page: listPage, pageSize: LIST_PAGE_SIZE }),
    ]);
    const firstError = [ov, usersRes, txsRes, logsRes, ratesRes, threadsRes].find((r) => r.error);
    if (firstError) setNotice(firstError.error);
    if (ov.metrics) setOverviewMetrics(ov.metrics);
    if (usersRes.users) setUserList(usersRes.users);
    if (txsRes.transactions) setAdminTxns(txsRes.transactions);
    if (logsRes.auditLogs) setAuditLogs(logsRes.auditLogs);
    if (ratesRes.rates) setRateRows(ratesRes.rates);
    if (threadsRes.threads) setThreads(threadsRes.threads);
    setListTotals((current) => ({
      ...current,
      users: Number(usersRes.total ?? 0),
      transactions: Number(txsRes.total ?? 0),
      audit: Number(logsRes.total ?? 0),
      support: Number(threadsRes.total ?? 0),
    }));
    fetch('/api/health')
      .then((r) => setDbHealth(r.ok ? 'connected' : 'unreachable'))
      .catch(() => setDbHealth('unreachable'));
  }, [listPage, searchQuery]);

  const loadServiceQueues = useCallback(async () => {
    const [whitelist, chequebooks, chequeStops] = await Promise.all([
      api.getStaffWhitelistRequests(listPage, LIST_PAGE_SIZE),
      api.getStaffChequebookOrders(listPage, LIST_PAGE_SIZE),
      api.getStaffChequeStopRequests(listPage, LIST_PAGE_SIZE),
    ]);
    const firstError = [whitelist, chequebooks, chequeStops].find((result) => result.error);
    if (firstError) setNotice(firstError.error ?? 'Unable to load customer service queues.');
    if (whitelist.requests) setServiceWhitelistRequests(whitelist.requests);
    if (chequebooks.orders) setServiceChequebookOrders(chequebooks.orders);
    if (chequeStops.requests) setServiceChequeStops(chequeStops.requests);
    setListTotals((current) => ({
      ...current,
      whitelist: Number(whitelist.total ?? 0),
      chequebooks: Number(chequebooks.total ?? 0),
      chequeStops: Number(chequeStops.total ?? 0),
    }));
  }, [listPage]);

  useEffect(() => {
    if (user && isManager) loadAdminData();
  }, [user, isManager, loadAdminData]);

  useEffect(() => {
    if (user && isManager && activeTab === 'service-requests') {
      loadServiceQueues().catch((cause: unknown) =>
        setNotice(cause instanceof Error ? cause.message : 'Unable to load customer service queues.')
      );
    }
  }, [user, isManager, activeTab, loadServiceQueues]);

  const decideCustomerServiceRequest = async (
    requestId: string,
    decision: 'approved' | 'rejected',
    service: 'whitelist' | 'cheque-stop'
  ) => {
    const reason = (serviceReasons[requestId] ?? '').trim();
    if (reason.length < 5 || reason.length > 300) {
      setNotice('Enter a review reason between 5 and 300 characters.');
      return;
    }
    const result = service === 'whitelist'
      ? await api.decideStaffWhitelistRequest(requestId, decision, reason)
      : await api.decideStaffChequeStop(requestId, decision, reason);
    if (result.error) {
      setNotice(result.error);
      return;
    }
    setNotice(decision === 'approved' ? 'Request approved.' : 'Request rejected.');
    setServiceReasons((current) => ({ ...current, [requestId]: '' }));
    await loadServiceQueues();
  };

  const updateCustomerChequebookOrder = async (
    requestId: string,
    status: 'approved' | 'rejected' | 'processing' | 'fulfilled'
  ) => {
    const reason = (serviceReasons[requestId] ?? '').trim();
    if (reason.length < 5 || reason.length > 300) {
      setNotice('Enter an update reason between 5 and 300 characters.');
      return;
    }
    const result = await api.updateStaffChequebookOrder(requestId, status, reason);
    if (result.error) {
      setNotice(result.error);
      return;
    }
    setNotice(`Chequebook order updated to ${status}.`);
    setServiceReasons((current) => ({ ...current, [requestId]: '' }));
    await loadServiceQueues();
  };

  useEffect(() => {
    if (user && isManager && activeTab === 'reports' && !reportData) generateReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isManager, activeTab]);

  useEffect(() => {
    if (!(user && isManager) || activeTab !== 'reconciliation') return;
    loadReconciliation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isManager, activeTab]);

  useEffect(() => {
    if (!(user && isManager) || activeTab !== 'loans') return;
    api.getStaffLoanApplications(listPage, LIST_PAGE_SIZE).then((result) => {
      if (result.error) setNotice(result.error);
      else setStaffLoanApplications(result.applications ?? []);
      setListTotals((current) => ({ ...current, loans: Number(result.total ?? 0) }));
    });
  }, [user, isManager, activeTab, listPage]);

  useEffect(() => {
    if (!(user && isManager) || activeTab !== 'accounts') return;
    Promise.all([
      api.getAccountClosureQueue(listPage, LIST_PAGE_SIZE),
      api.getStaffAccountApplications(listPage, LIST_PAGE_SIZE),
      api.getAdminAccountProducts(),
      api.getAdminAccounts({
        page: listPage,
        pageSize: LIST_PAGE_SIZE,
        status: accountStatusFilter === 'all' ? undefined : accountStatusFilter,
        search: searchQuery.trim() || undefined,
      }),
    ]).then(([closures, applications, products, accounts]) => {
      if (closures.error) setNotice(closures.error);
      else setClosureQueue(closures.requests ?? []);
      if (accounts.error) setNotice(accounts.error);
      else setAdminAccounts(accounts.accounts);
      setAccountApplications(applications.applications);
      setListTotals((current) => ({
        ...current,
        closureRequests: Number(closures.total ?? 0),
        accountApplications: Number(applications.total ?? 0),
        accountRecords: Number(accounts.total ?? 0),
      }));
      setAdminAccountProducts(products);
    }).catch((cause: unknown) => setNotice(cause instanceof Error ? cause.message : 'Could not load account administration data.'));
  }, [user, isManager, activeTab, listPage, accountStatusFilter, searchQuery, accountRefresh]);

  // Keep the support inbox fresh while it is open
  useEffect(() => {
    if (!(user && isManager) || activeTab !== 'support') return;
    const timer = setInterval(async () => {
      const t = await api.getSupportThreads({ page: listPage, pageSize: LIST_PAGE_SIZE });
      if (t.threads) setThreads(t.threads);
      if (openThread) {
        const m = await api.getSupportThread(openThread.userId);
        if (m.messages) setThreadMessages(m.messages);
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [user, isManager, activeTab, openThread, listPage]);

  const handleManagerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginNotice('');
    setLoginLoading(true);
    const res = twoFactorChallenge ? await verify2FA(otpCode) : await login(managerEmail, managerPassword);
    setLoginLoading(false);
    if ('challengeUpdated' in res && res.challengeUpdated) {
      setOtpCode('');
      setLoginNotice('Email verified. Enter the new security code sent to your email.');
    } else if (!res.success) setLoginError(res.error || 'Sign in failed');
  };

  const handleUpdateUserStatus = async () => {
    if (!selectedUser) return;
    const reason = statusReason.trim();
    if (reason.length < 5 || reason.length > 300) {
      setNotice('Enter a status-change reason between 5 and 300 characters.');
      return;
    }
    const res = await api.updateAdminUserStatus(selectedUser.id, newStatus, reason);
    if (res.error) return setNotice(res.error);
    setNotice(res.message);
    setSelectedUser(null);
    setStatusReason('');
    await loadAdminData();
  };

  const handleUpdateAccountStatus = async () => {
    if (!selectedAdminAccount) return;
    const action = selectedAdminAccount.status === 'active' ? 'freeze' : 'release';
    const reason = accountStatusReason.trim();
    if (reason.length < 5 || reason.length > 300) {
      setNotice(t('Enter a reason between 5 and 300 characters.'));
      return;
    }
    const response = await api.updateAdminAccountStatus(
      selectedAdminAccount.id,
      action,
      reason,
      action === 'freeze' ? accountHoldReason : undefined
    );
    if (response.error) {
      setNotice(response.error);
      return;
    }
    setNotice(t('Account status updated. An audit event has been recorded.'));
    setSelectedAdminAccount(null);
    setAccountStatusReason('');
    setAccountRefresh((current) => current + 1);
  };

  const openAccountStatusDialog = (account: AdminAccount) => {
    setSelectedAdminAccount(account);
    setAccountHoldReason(user?.role === 'compliance' ? 'compliance_hold' : 'admin_hold');
    setAccountStatusReason('');
  };

  const handleFlagTxn = async (txId: string, action: 'flag' | 'clear' | 'reverse') => {
    const reason = window.prompt(
      action === 'flag' ? 'Why are you flagging this transaction? (5–300 characters)' : action === 'clear' ? 'Reason for approving this transaction (5–300 characters)' : 'Why are you rejecting and reversing this transaction? (5–300 characters)',
      ''
    );
    if (reason === null) return; // cancelled
    const cleanReason = reason.trim();
    if (cleanReason.length < 5 || cleanReason.length > 300) {
      setNotice('Enter a transaction-decision reason between 5 and 300 characters.');
      return;
    }
    const res = await api.decideTransaction(txId, action, cleanReason);
    setNotice(res.error ?? res.message);
    await loadAdminData();
  };

  const generateReport = async () => {
    const data = await api.getAdminReports();
    if (data.error) return setNotice(data.error);
    setReportData(data.report);
  };

  const loadReconciliation = async () => {
    setReconciliationLoading(true);
    const data = await api.getLedgerReconciliation();
    setReconciliationLoading(false);
    if (data.error) return setNotice(data.error);
    setReconciliation(data.report);
  };

  const saveRate = async (currency: string) => {
    const value = parseFloat(rateInputs[currency] ?? '');
    if (!(value > 0)) return setNotice('Enter a rate above zero (units of the currency per 1 USD).');
    const res = await api.setAdminRate(currency, value);
    if (res.error) return setNotice(res.error);
    setNotice(`${currency} rate saved.`);
    setRateRows(res.rates);
    setRateInputs((prev) => ({ ...prev, [currency]: '' }));
  };

  const openSupportThread = async (thread: any) => {
    setOpenThread(thread);
    setCustomerDetails(null);
    const [m, details] = await Promise.all([
      api.getSupportThread(thread.userId),
      api.getSupportCustomerDetails(thread.userId),
    ]);
    if (m.error || details.error) {
      setNotice(m.error ?? details.error);
      return;
    }
    setThreadMessages(m.messages ?? []);
    setCustomerDetails(details);
  };

  const sendReply = async () => {
    if (!openThread || !replyText.trim()) return;
    const res = await api.replySupportThread(openThread.userId, replyText.trim());
    if (res.error) return setNotice(res.error);
    setReplyText('');
    const m = await api.getSupportThread(openThread.userId);
    setThreadMessages(m.messages ?? []);
    const t = await api.getSupportThreads({ page: listPage, pageSize: LIST_PAGE_SIZE });
    if (t.threads) setThreads(t.threads);
  };

  const decideLoan = async (loanId: string, decision: 'approve' | 'reject') => {
    const reason = window.prompt(`Enter the reason to ${decision} this loan application (5–500 characters):`, '');
    if (reason === null) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 5 || cleanReason.length > 500) {
      return setNotice('Enter a loan-decision reason between 5 and 500 characters.');
    }
    const result = await api.decideLoanApplication(loanId, decision, cleanReason);
    if (result.error) return setNotice(result.error);
    setNotice(result.message);
    const updated = await api.getStaffLoanApplications(listPage, LIST_PAGE_SIZE);
    if (updated.applications) setStaffLoanApplications(updated.applications);
  };

  const createLoanProduct = async () => {
    const form = loanProductForm;
    const result = await api.createLoanProduct({
      name: form.name,
      description: form.description,
      currency: form.currency,
      minimumAmount: Number(form.minimumAmount),
      maximumAmount: Number(form.maximumAmount),
      annualInterestRate: Number(form.annualInterestRate),
      minimumTermMonths: Number(form.minimumTermMonths),
      maximumTermMonths: Number(form.maximumTermMonths),
    });
    if (result.error) return setNotice(result.error);
    setNotice('Loan product created and made available to eligible customers.');
    setLoanProductForm({ name: '', description: '', currency: form.currency, minimumAmount: '', maximumAmount: '', annualInterestRate: '', minimumTermMonths: '1', maximumTermMonths: '12' });
  };

  const decideAccountClosure = async (requestId: string, decision: 'approve' | 'reject') => {
    const reason = window.prompt(`Reason to ${decision} this account closure request (5–500 characters):`, '');
    if (reason === null) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 5 || cleanReason.length > 500) {
      return setNotice('Enter an account-closure decision reason between 5 and 500 characters.');
    }
    const result = await api.decideAccountClosure(requestId, decision, cleanReason);
    if (result.error) return setNotice(result.error);
    setNotice(result.message);
    const refreshed = await api.getAccountClosureQueue(listPage, LIST_PAGE_SIZE);
    if (refreshed.requests) setClosureQueue(refreshed.requests);
  };

  const refreshAccountApplications = async () => {
    try {
      const [applications, products] = await Promise.all([
        api.getStaffAccountApplications(listPage, LIST_PAGE_SIZE),
        api.getAdminAccountProducts(),
      ]);
      setAccountApplications(applications.applications);
      setAdminAccountProducts(products);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Could not refresh account applications.');
    }
  };

  const startAccountApplicationReview = async (applicationId: string) => {
    const result = await api.reviewAccountApplication(applicationId);
    if (result.error) return setNotice(result.error);
    setNotice('Application assigned for review.');
    await refreshAccountApplications();
  };

  const decideAccountApplication = async (
    applicationId: string,
    decision: 'approve' | 'reject' | 'request_information'
  ) => {
    const prompt = decision === 'request_information' ? 'Information requested from the customer' : `Reason to ${decision} this account application`;
    const reason = window.prompt(`${prompt} (5–500 characters):`, '');
    if (reason === null) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 5 || cleanReason.length > 500) {
      return setNotice('Decision reason must be between 5 and 500 characters.');
    }
    const result = await api.decideAccountApplication(applicationId, decision, cleanReason);
    if (result.error) return setNotice(result.error);
    setNotice(`Account application ${decision === 'request_information' ? 'returned for more information' : `${decision}d`}.`);
    await refreshAccountApplications();
  };

  const openAccountApplication = async (applicationId: string) => {
    const result = await api.openApprovedAccountApplication(applicationId);
    if (result.error) return setNotice(result.error);
    setNotice('Account opened with a zero balance; activation is still required.');
    await refreshAccountApplications();
  };

  const activateAccountApplication = async (applicationId: string) => {
    const reason = window.prompt('Enter the reason for manually activating this account (5–500 characters):', '');
    if (reason === null) return;
    if (reason.trim().length < 5 || reason.trim().length > 500) {
      return setNotice('Enter an account-activation reason between 5 and 500 characters.');
    }
    const result = await api.activateAccountApplication(applicationId, reason.trim());
    if (result.error) return setNotice(result.error);
    setNotice('Account activated.');
    await refreshAccountApplications();
  };

  const saveAccountProduct = async (product: AccountProduct) => {
    const requirementsError = validateAccountProductRequirements(product.requirements);
    if (requirementsError) return setNotice(`${product.name}: ${requirementsError}`);
    const result = await api.updateAdminAccountProduct(product.id, {
      category: product.category,
      name: product.name,
      description: product.description,
      eligibility: product.eligibility,
      enabled: product.enabled,
      minimum_opening_deposit: product.minimum_opening_deposit,
      monthly_fee: product.monthly_fee,
      daily_transfer_limit: product.daily_transfer_limit,
      requirements: product.requirements,
    });
    if (result.error) return setNotice(result.error);
    setNotice(`${product.name} settings saved.`);
    await refreshAccountApplications();
  };

  const createAccountProductEntry = async () => {
    const requirementsError = validateAccountProductRequirements(newAccountProduct.requirements);
    if (requirementsError) return setNotice(requirementsError);
    const result = await api.createAdminAccountProduct({
      id: newAccountProduct.id.trim().toLowerCase(),
      category: newAccountProduct.category,
      name: newAccountProduct.name.trim(),
      description: newAccountProduct.description.trim(),
      eligibility: newAccountProduct.eligibility.trim() || null,
      minimum_opening_deposit: newAccountProduct.minimum_opening_deposit || null,
      monthly_fee: newAccountProduct.monthly_fee || null,
      daily_transfer_limit: newAccountProduct.daily_transfer_limit || null,
      requirements: newAccountProduct.requirements,
      enabled: false,
    });
    if (result.error) return setNotice(result.error);
    setNotice('Account product created as unavailable. Review its settings before enabling it.');
    setNewAccountProduct({
      id: '',
      category: 'personal',
      name: '',
      description: '',
      eligibility: '',
      minimum_opening_deposit: '',
      monthly_fee: '',
      daily_transfer_limit: '',
      requirements: { fields: [], documents: [] },
    });
    await refreshAccountApplications();
  };

  const setAccountProductAvailability = async (product: AccountProduct, enabled: boolean) => {
    const result = await api.updateAdminAccountProduct(product.id, { enabled });
    if (result.error) return setNotice(result.error);
    setNotice(enabled ? `${product.name} is available for applications.` : `${product.name} was archived from new applications.`);
    await refreshAccountApplications();
  };

  // ----------------------------------------------------
  // RENDER: Manager Login Page
  // ----------------------------------------------------
  if (isLoading) {
    return <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">Loading your session…</div>;
  }

  if (user && isManager && (location.pathname === '/manager' || location.pathname === '/manager/' || location.pathname === '/manager/login')) {
    return <Navigate to="/manager/overview" replace />;
  }

  if ((!user || !isManager) && location.pathname !== '/manager/login') {
    return <Navigate to="/manager/login" replace />;
  }

  if (!user || !isManager) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col justify-center items-center p-4">
        {/* Card Box */}
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden border border-slate-200 dark:border-slate-800">
          {/* Header in Equity Burgundy / Brand Primary */}
          <div className="bg-[#A32A29] text-white p-7 text-center">
            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center mx-auto mb-3 text-white">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold">Manager Login</h2>
            <p className="text-xs text-rose-100 mt-1">Secure access to your banking administration</p>
          </div>

          {/* Form */}
          <form onSubmit={handleManagerLogin} className="p-7 space-y-4">
            {loginError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs border border-rose-200 dark:border-rose-900">
                {loginError}
              </div>
            )}

            {user && !isManager && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs border border-amber-200 dark:border-amber-900">
                You are signed in as a customer ({user.email}). Use the sign-out option in your profile menu before signing in with a staff account.
              </div>
            )}

            {twoFactorChallenge ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {twoFactorChallenge.purpose === 'email_verification'
                    ? `Email verification code sent to ${twoFactorChallenge.destinationMasked}`
                    : `6-digit security code sent to ${twoFactorChallenge.destinationMasked}`}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tracking-widest text-slate-900 dark:text-white outline-none"
                  required
                />
                {twoFactorChallenge.purpose === 'email_verification' && (
                  <button
                    type="button"
                    onClick={async () => {
                      setLoginError('');
                      const result = await api.resendEmailVerification(twoFactorChallenge.email);
                      setLoginNotice(result.error ? '' : result.message ?? 'A verification code has been requested.');
                      if (result.error) setLoginError(result.error);
                    }}
                    className="mt-2 text-xs font-semibold text-[#A32A29] hover:underline"
                  >
                    Resend verification code
                  </button>
                )}
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      value={managerEmail}
                      onChange={(e) => setManagerEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none"
                      placeholder="name@example.com"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      value={managerPassword}
                      onChange={(e) => setManagerPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none"
                      placeholder="••••••••"
                      required
                    />
                  </div>
                </div>
              </>
            )}
            {loginNotice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{loginNotice}</p>}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 px-4 bg-[#A32A29] hover:bg-[#881337] active:bg-[#6E1616] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md disabled:opacity-50 mt-2"
            >
              {loginLoading ? (twoFactorChallenge ? 'Verifying…' : 'Signing in…') : twoFactorChallenge?.purpose === 'email_verification' ? 'Verify email' : twoFactorChallenge ? 'Verify code' : 'Sign in'}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => onNavigate('landing')}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                ← Return to Public Website
              </button>
            </div>
          </form>

          {/* Copyright Sub-bar */}
          <div className="py-3 px-6 bg-slate-50 dark:bg-slate-800 text-center border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
            © {new Date().getFullYear()} Global Bank. All Rights Reserved.
          </div>
        </div>

        {/* Footer Sub-indicator */}
        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldAlert className="w-4 h-4 text-emerald-600" />
          <span>Secure Banking Administration Portal</span>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDER: Manager / Admin Operations Portal
  // ----------------------------------------------------
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20">
      
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="lg:hidden sticky top-0 z-30 mb-4">
          <button
            type="button"
            onClick={() => setMobileNavOpen((open) => !open)}
            aria-expanded={mobileNavOpen}
            aria-controls="manager-service-sidebar"
            className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-bold shadow-sm"
          >
            <span className="flex items-center gap-2">
              <Menu className="w-4 h-4 text-[#A32A29]" />
              Manager services
            </span>
            <span className="text-xs font-medium text-slate-500">Current: {navigationGroups.flatMap((group) => group.items).find((item) => item.id === activeTab)?.label}</span>
          </button>
        </div>

        {mobileNavOpen && (
          <button
            type="button"
            aria-label="Close manager navigation"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          />
        )}

        <aside
          id="manager-service-sidebar"
          aria-label="Manager services"
          className={`${mobileNavOpen ? 'block' : 'hidden'} fixed inset-y-0 left-0 z-50 w-[min(20rem,85vw)] overflow-y-auto border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xl lg:sticky lg:top-6 lg:z-auto lg:block lg:w-auto lg:max-h-[calc(100vh-3rem)] lg:rounded-2xl lg:border lg:shadow-sm`}
        >
          <div className="mb-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 lg:hidden">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Manager services</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Navigate bank operations</p>
            </div>
            <button type="button" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mb-5 hidden rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70 lg:block">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Administration</p>
            <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">{user.name}</p>
            <p className="truncate text-[11px] text-slate-500">{user.role}</p>
          </div>

          <nav className="space-y-5">
            {navigationGroups.map((group) => (
              <section key={group.title} aria-label={group.title}>
                <h2 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">{group.title}</h2>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const selected = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={selected ? 'page' : undefined}
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileNavOpen(false);
                          if (item.id === 'reports' && !reportData) generateReport();
                        }}
                        className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A32A29] ${
                          selected
                            ? 'bg-[#A32A29]/10 text-[#A32A29] dark:bg-rose-950/40 dark:text-rose-300'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${selected ? 'text-[#A32A29] dark:text-rose-300' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'}`} />
                        <span className="min-w-0 flex-1">{item.label}</span>
                        {item.badge && (
                          <span className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold tabular-nums ${
                            selected
                              ? 'bg-[#A32A29] text-white'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                          }`}>
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </nav>

          <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-2 px-3 text-[11px]">
              <span className={`h-2 w-2 rounded-full ${dbHealth === 'connected' ? 'bg-emerald-500' : dbHealth === 'unreachable' ? 'bg-rose-500' : 'bg-amber-400'}`} />
              <span className="text-slate-500 dark:text-slate-400">
                {dbHealth === 'connected' ? 'Bank services online' : dbHealth === 'unreachable' ? 'Service connection issue' : 'Checking services…'}
              </span>
            </div>
          </div>
        </aside>

        <main className="min-w-0 pt-2 lg:pt-0">
        {notice && (
          <div className="mb-4 p-3 rounded-xl bg-slate-900 text-white text-xs flex items-center justify-between">
            <span>{notice}</span>
            <button onClick={() => setNotice('')} className="ml-4 text-slate-300 hover:text-white font-bold">Dismiss</button>
          </div>
        )}

        {activeTab === 'staff-invitations' && user?.role === 'super_admin' && <AdminStaffInvitationsPanel />}

        {activeTab === 'service-requests' && (
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Customer service requests</h2>
                  <p className="mt-1 text-[11px] text-slate-500">Review customer requests and record a reason for every decision or fulfilment update.</p>
                </div>
                <button onClick={() => void loadServiceQueues().catch((cause: unknown) => setNotice(cause instanceof Error ? cause.message : 'Unable to refresh queues.'))} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Refresh queues</button>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">Beneficiary whitelist</h3>
              <p className="mt-1 text-[11px] text-slate-500">Approval records bank review only; it does not enable a payment provider.</p>
              <div className="mt-4 space-y-3">
                {serviceWhitelistRequests.length === 0 && <p className="text-xs text-slate-500">No pending whitelist requests.</p>}
                {serviceWhitelistRequests.map((request) => (
                  <article key={request.id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold">{request.beneficiary?.display_name ?? 'Beneficiary'} · {request.beneficiary?.bank_name}</p>
                        <p className="mt-1 text-slate-500">{request.user?.name} · {request.user?.email} · {request.beneficiary?.currency} · account ending {request.beneficiary?.account_number_last4}</p>
                      </div>
                      <span className="h-fit rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-950 dark:text-amber-200">Pending</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input aria-label={`Review reason for whitelist request ${request.id}`} value={serviceReasons[request.id] ?? ''} onChange={(event) => setServiceReasons((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Review reason (required)" maxLength={300} className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
                      <button disabled={!canReviewServiceRequests} onClick={() => void decideCustomerServiceRequest(request.id, 'approved', 'whitelist')} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50">Approve</button>
                      <button disabled={!canReviewServiceRequests} onClick={() => void decideCustomerServiceRequest(request.id, 'rejected', 'whitelist')} className="rounded-lg bg-rose-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50">Reject</button>
                    </div>
                  </article>
                ))}
              </div>
              <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.whitelist} onPageChange={changeListPage} />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">Chequebook orders</h3>
              <p className="mt-1 text-[11px] text-slate-500">Advance an order through approved → processing → fulfilled. This workflow does not print or clear cheques.</p>
              <div className="mt-4 space-y-3">
                {serviceChequebookOrders.length === 0 && <p className="text-xs text-slate-500">No active chequebook orders.</p>}
                {serviceChequebookOrders.map((order) => {
                  const nextStatuses: Array<'approved' | 'rejected' | 'processing' | 'fulfilled'> =
                    order.status === 'pending' ? ['approved', 'rejected']
                      : order.status === 'approved' ? ['processing']
                        : order.status === 'processing' ? ['fulfilled'] : [];
                  return (
                    <article key={order.id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                      <div className="flex flex-wrap justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold">{order.leaves} leaves · {order.delivery_branch}</p>
                          <p className="mt-1 text-slate-500">{order.user?.name} · {order.user?.email} · {order.account?.account_number} ({order.account?.currency})</p>
                        </div>
                        <span className="h-fit rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{order.status}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <input aria-label={`Update reason for chequebook order ${order.id}`} value={serviceReasons[order.id] ?? ''} onChange={(event) => setServiceReasons((current) => ({ ...current, [order.id]: event.target.value }))} placeholder="Update reason (required)" maxLength={300} className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
                        {nextStatuses.map((status) => <button key={status} disabled={!canManageLoans} onClick={() => void updateCustomerChequebookOrder(order.id, status)} className={`rounded-lg px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50 ${status === 'rejected' ? 'bg-rose-700' : 'bg-[#A32A29]'}`}>{status === 'processing' ? 'Mark processing' : status === 'fulfilled' ? 'Mark fulfilled' : status === 'approved' ? 'Approve' : 'Reject'}</button>)}
                      </div>
                    </article>
                  );
                })}
              </div>
              <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.chequebooks} onPageChange={changeListPage} />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">Stop-cheque requests</h3>
              <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">Approval records a bank decision only; no cheque-clearing system is connected to execute the stop.</p>
              <div className="mt-4 space-y-3">
                {serviceChequeStops.length === 0 && <p className="text-xs text-slate-500">No pending stop-cheque requests.</p>}
                {serviceChequeStops.map((request) => (
                  <article key={request.id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold">Cheque {request.cheque_number} · {request.payee ?? 'Payee not provided'}{request.amount ? ` · ${request.amount} ${request.account?.currency ?? ''}` : ''}</p>
                        <p className="mt-1 text-slate-500">{request.user?.name} · {request.user?.email} · account {request.account?.account_number}</p>
                        <p className="mt-1 text-slate-600 dark:text-slate-300">Reason: {request.reason}</p>
                      </div>
                      <span className="h-fit rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-950 dark:text-amber-200">Pending</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input aria-label={`Decision reason for stop-cheque request ${request.id}`} value={serviceReasons[request.id] ?? ''} onChange={(event) => setServiceReasons((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Decision reason (required)" maxLength={300} className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
                      <button disabled={!canReviewServiceRequests} onClick={() => void decideCustomerServiceRequest(request.id, 'approved', 'cheque-stop')} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50">Approve request</button>
                      <button disabled={!canReviewServiceRequests} onClick={() => void decideCustomerServiceRequest(request.id, 'rejected', 'cheque-stop')} className="rounded-lg bg-rose-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50">Reject request</button>
                    </div>
                  </article>
                ))}
              </div>
              <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.chequeStops} onPageChange={changeListPage} />
            </section>
          </div>
        )}
        
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Total Customer Deposits</span>
                <div className="text-2xl font-bold font-mono-numbers text-slate-900 dark:text-white mt-1">
                  ${(overviewMetrics?.totalDepositsUSD ?? 0).toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>
                    {overviewMetrics?.currenciesWithoutRate?.length
                      ? `Excludes ${overviewMetrics.currenciesWithoutRate.join(', ')} (no FX rate set)`
                      : 'All balances converted at your published rates'}
                  </span>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Processed Transaction Volume</span>
                <div className="text-2xl font-bold font-mono-numbers text-slate-900 dark:text-white mt-1">
                  ${(overviewMetrics?.totalVolumeUSD ?? 0).toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  Completed transactions · {overviewMetrics?.activityDateRange?.dateFrom ?? '—'} to {overviewMetrics?.activityDateRange?.dateTo ?? '—'}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Active Accounts</span>
                <div className="text-2xl font-bold font-mono-numbers text-slate-900 dark:text-white mt-1">
                  {overviewMetrics?.activeUsers ?? 0} Active / {overviewMetrics?.frozenUsers ?? 0} Frozen
                </div>
                <div className="text-[10px] text-slate-400 mt-1">{overviewMetrics?.pendingKycUsers ?? 0} awaiting KYC</div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Flagged AML Suspicious Alarms</span>
                <div className="text-2xl font-bold font-mono-numbers text-rose-600 dark:text-rose-400 mt-1">
                  {overviewMetrics?.flaggedTransactions ?? 0} Held
                </div>
                <div className="text-[10px] text-rose-500 mt-1">Requires compliance manager triage</div>
              </div>
            </div>

            {/* Quick Actions & System Health */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Latest Transactions</h3>
                <div className="space-y-3">
                  {adminTxns.length === 0 && <p className="text-xs text-slate-500">No transactions yet.</p>}
                  {adminTxns.slice(0, 5).map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{t.description}</div>
                        <div className="text-[11px] text-slate-400 font-mono">Ref: {t.reference}</div>
                      </div>
                      <div className="text-right font-mono-numbers">
                        <div className="font-bold">{t.currency} {t.amount.toLocaleString()}</div>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded uppercase ${
                            t.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-400'
                          }`}
                        >
                          {t.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">System status</h3>
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500">MySQL database:</span>
                    <span className={`font-bold ${dbHealth === 'connected' ? 'text-emerald-600' : dbHealth === 'checking' ? 'text-slate-500' : 'text-rose-600'}`}>
                      {dbHealth === 'connected' ? 'Connected' : dbHealth === 'checking' ? 'Checking…' : 'Unreachable'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Awaiting your decision:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{overviewMetrics?.pendingTransactions ?? 0} pending</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: USERS MANAGEMENT */}
        {activeTab === 'users' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">All Client Accounts</h3>
                <p className="text-xs text-slate-500">Manage user account statuses, KYC tiers, and active balances.</p>
              </div>
              <button
                onClick={loadAdminData}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RefreshCw className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-2">Client Details</th>
                    <th className="py-3 px-2">Primary Account</th>
                    <th className="py-3 px-2">Role</th>
                    <th className="py-3 px-2">Total Balance (USD)</th>
                    <th className="py-3 px-2">Status</th>
                    <th className="py-3 px-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {userList.length === 0 && (
                    <tr><td colSpan={6} className="py-6 text-center text-slate-500">No users yet.</td></tr>
                  )}
                  {userList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50">
                      <td className="py-3.5 px-2">
                        <div className="font-bold text-slate-900 dark:text-white">{u.name}</div>
                        <div className="text-[11px] text-slate-400">{u.email} · {u.phone}</div>
                      </td>
                      <td className="py-3.5 px-2 font-mono text-[11px] text-slate-500">{u.primaryAccountNumber ?? '—'}</td>
                      <td className="py-3.5 px-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-2 font-mono-numbers font-bold">
                        ${u.totalBalanceUSD?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            u.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : u.status === 'frozen'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-400'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-2 text-right">
                        <button
                          onClick={() => {
                            setSelectedUser(u);
                            setNewStatus(u.status);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#A32A29] hover:text-white text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                        >
                          Change Status
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.users} onPageChange={changeListPage} />
          </div>
        )}

        {/* TAB 3: TRANSACTIONS & AML ALERTS */}
        {activeTab === 'transactions' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Transactions</h3>
                <p className="text-xs text-slate-500">Review withdrawal requests and flag completed transactions. International bank-wire settlement is unavailable until an approved provider is configured.</p>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter by ref or beneficiary..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none w-64"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-2">Reference</th>
                    <th className="py-3 px-2">Type / Payee</th>
                    <th className="py-3 px-2">Amount</th>
                    <th className="py-3 px-2">IP / Device</th>
                    <th className="py-3 px-2">Status</th>
                    <th className="py-3 px-2 text-right">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminTxns.map((t) => (
                    <tr
                      key={t.id}
                      className={
                        t.status === 'flagged_suspicious'
                          ? 'bg-rose-50/50 dark:bg-rose-950/20'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/50'
                      }
                    >
                      <td className="py-3 px-2 font-mono text-[11px] font-bold">{t.reference}</td>
                      <td className="py-3 px-2">
                        <div className="font-semibold text-slate-900 dark:text-white">{t.description}</div>
                        {t.customerName && <div className="text-[10px] text-slate-400">{t.customerName} · {t.customerEmail}</div>}
                        {t.recipientBank && <div className="text-[10px] text-slate-400">{t.recipientBank}</div>}
                      </td>
                      <td className="py-3 px-2 font-mono-numbers font-bold">
                        {t.currency} {t.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-2 font-mono text-[10px] text-slate-500">
                        {t.ipAddress || '—'}
                      </td>
                      <td className="py-3 px-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            t.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : t.status === 'flagged_suspicious'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-400 animate-pulse'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400'
                          }`}
                        >
                          {t.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right space-x-2">
                        {t.status === 'pending' || t.status === 'flagged_suspicious' ? (
                          <>
                            <button
                              onClick={() => handleFlagTxn(t.id, 'clear')}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            >
                              Approve
                            </button>
                            {(t.heldAmount ?? 0) > 0 && (
                              <button
                                onClick={() => handleFlagTxn(t.id, 'reverse')}
                                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                              >
                                Reject
                              </button>
                            )}
                          </>
                        ) : t.status === 'completed' ? (
                          <button
                            onClick={() => handleFlagTxn(t.id, 'flag')}
                            className="px-2.5 py-1 rounded border border-rose-200 dark:border-rose-800 text-rose-600 hover:bg-rose-50 text-[11px] font-semibold"
                          >
                            Flag
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 uppercase">{t.status}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.transactions} onPageChange={changeListPage} />
          </div>
        )}

        {/* TAB 4: FINANCIAL REPORT (calculated live from the database) */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Financial summary</h3>
                <p className="text-xs text-slate-500">
                  Calculated from the ledger at the moment you generate it. USD totals use the rates set under FX Rates.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={generateReport}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Regenerate</span>
                </button>
                <button
                  disabled={!reportData}
                  onClick={() => {
                    const rows = [
                      ['Currency', 'Completed volume', 'Completed transactions', 'Fees collected', 'Balances held'],
                      ...Object.entries(reportData.currencyBreakdown).map(([c, v]: any) => [c, v.totalVolume, v.count, v.fees, v.balance]),
                    ];
                    const csv = rows.map((r) => r.join(',')).join('\n');
                    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `global-bank-report-${reportData.reportId}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
                >
                  <Download className="w-4 h-4" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {reportData && (
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
                <div className="text-[11px] text-slate-400">
                  Report {reportData.reportId} · generated {new Date(reportData.generatedAt).toLocaleString()} by {reportData.generatedBy}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono-numbers">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800">
                    <span className="text-[11px] text-slate-500">Customer balances (USD)</span>
                    <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                      ${reportData.metrics.totalReserveDepositsUSD.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800">
                    <span className="text-[11px] text-slate-500">Fees collected (USD)</span>
                    <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                      ${reportData.metrics.totalFeeCollectedUSD.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800">
                    <span className="text-[11px] text-slate-500">Transactions</span>
                    <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">{reportData.metrics.totalTransactions}</div>
                    <span className="text-[10px] text-slate-400">
                      {reportData.metrics.completedTransactions} completed · {reportData.metrics.pendingTransactions} pending
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800">
                    <span className="text-[11px] text-slate-500">Flagged / reversed</span>
                    <div className="text-xl font-bold text-rose-600 mt-1">
                      {reportData.metrics.flaggedSuspiciousCount} / {reportData.metrics.reversedTransactions}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">By currency</h4>
                  {Object.keys(reportData.currencyBreakdown).length === 0 ? (
                    <p className="text-xs text-slate-500">No activity yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {Object.entries(reportData.currencyBreakdown).map(([curr, item]: any) => (
                        <div key={curr} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                          <div className="font-bold text-sm text-slate-900 dark:text-white">{curr}</div>
                          <div className="text-slate-500 mt-1">
                            Completed volume: <strong className="font-mono text-slate-800 dark:text-slate-200">{item.totalVolume.toLocaleString()}</strong>
                          </div>
                          <div className="text-slate-500">
                            Balances held: <strong className="font-mono text-slate-800 dark:text-slate-200">{item.balance.toLocaleString()}</strong>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {item.count} transactions · fees {item.fees.toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reconciliation' && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Ledger reconciliation</h3>
                <p className="mt-1 text-xs text-slate-500">Read-only comparison of customer account balances to posted journal balances. This report never changes money.</p>
              </div>
              <button type="button" onClick={loadReconciliation} disabled={reconciliationLoading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold disabled:opacity-50 dark:border-slate-700">
                <RefreshCw className={`h-4 w-4 ${reconciliationLoading ? 'animate-spin' : ''}`} />Refresh report
              </button>
            </div>
            {reconciliation && <>
              <div className={`rounded-2xl border p-5 ${reconciliation.status === 'BALANCED' ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200' : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2"><strong>{reconciliation.status === 'BALANCED' ? 'No discrepancies found' : 'Review required'}</strong><span className="text-xs">Generated {new Date(reconciliation.generatedAt).toLocaleString()}</span></div>
                <p className="mt-2 text-xs">{reconciliation.accountMismatchCount} account mismatch(es) · {reconciliation.unbalancedJournalEntryCount} unbalanced journal entry(ies)</p>
                <p className="mt-2 text-[11px] opacity-80">{reconciliation.note}</p>
              </div>
              {reconciliation.accountMismatches?.length > 0 && <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-slate-50 text-slate-500 dark:bg-slate-800"><tr><th className="p-3">Account ID</th><th className="p-3">Currency</th><th className="p-3">Account balance</th><th className="p-3">Journal balance</th><th className="p-3">Difference</th><th className="p-3">Issue</th></tr></thead><tbody>{reconciliation.accountMismatches.map((row: any) => <tr key={row.accountId} className="border-t border-slate-100 dark:border-slate-800"><td className="p-3 font-mono">{row.accountId}</td><td className="p-3">{row.currency}</td><td className="p-3 font-mono">{row.projectionBalance}</td><td className="p-3 font-mono">{row.ledgerBalance}</td><td className="p-3 font-mono">{row.difference}</td><td className="p-3">{row.issue}</td></tr>)}</tbody></table></div>}
              {reconciliation.unbalancedJournalEntries?.length > 0 && <div className="rounded-2xl border border-rose-200 bg-white p-4 dark:border-rose-900 dark:bg-slate-900"><h4 className="font-bold text-rose-800 dark:text-rose-300">Unbalanced journal entries</h4><ul className="mt-3 space-y-2 text-xs">{reconciliation.unbalancedJournalEntries.map((row: any) => <li key={row.entry_id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800"><span className="font-mono">{row.entry_id} · {row.source_type} · {row.currency}</span><span>Debit {row.debit_total} / Credit {row.credit_total}</span></li>)}</ul></div>}
              {(reconciliation.accountMismatchesTruncated || reconciliation.unbalancedEntriesTruncated) && <p className="text-xs font-semibold text-amber-700">The report is limited to the first 200 account issues and 100 journal issues. Use the database reconciliation runbook for full investigation.</p>}
            </>}
          </section>
        )}

        {/* TAB 5: AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Audit log</h3>
                <p className="text-xs text-slate-500">Cryptographically ordered records of all supervisory events.</p>
              </div>
            </div>

            <div className="space-y-3">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-start justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white font-mono">{log.action}</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                          log.severity === 'critical'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-400'
                            : log.severity === 'warning'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400'
                        }`}
                      >
                        {log.severity}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{log.details || 'No additional details'}</p>
                    <div className="text-[10px] text-slate-400 flex items-center gap-2">
                      <span>Actor: {log.actorName} ({log.actorRole})</span>
                      <span>·</span>
                      <span>Target: {log.targetType}</span>
                      <span>·</span>
                      <span>IP: {log.ipAddress}</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
            <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.audit} onPageChange={changeListPage} />
          </div>
        )}

        {/* TAB 6: FX RATES (entered by bank staff) */}
        {activeTab === 'rates' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Exchange rates</h3>
              <p className="text-xs text-slate-500">
                Enter how many units of each currency equal 1 USD. Customers cannot exchange or wire into a currency until its rate is set,
                and every change is recorded in the audit log.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-2 pr-4">Currency</th>
                    <th className="py-2 pr-4">Current (per 1 USD)</th>
                    <th className="py-2 pr-4">Last updated</th>
                    <th className="py-2">New rate</th>
                  </tr>
                </thead>
                <tbody>
                  {rateRows
                    .filter((r) => r.currency !== 'USD')
                    .map((r) => (
                      <tr key={r.currency} className="border-b border-slate-50 dark:border-slate-800/60">
                        <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white">
                          {r.flag} {r.currency} <span className="font-normal text-slate-400">{r.name}</span>
                        </td>
                        <td className="py-3 pr-4 font-mono-numbers">{r.rateToUSD ?? <span className="text-amber-600">Not set</span>}</td>
                        <td className="py-3 pr-4 text-slate-500">{r.updatedAt ? new Date(r.updatedAt).toLocaleString() : '—'}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={rateInputs[r.currency] ?? ''}
                              onChange={(e) => setRateInputs((prev) => ({ ...prev, [r.currency]: e.target.value }))}
                              className="w-32 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono-numbers outline-none text-slate-900 dark:text-white"
                            />
                            <button onClick={() => saveRate(r.currency)} className="px-3 py-1.5 rounded-lg bg-[#A32A29] text-white font-bold">
                              Save
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 7: SUPPORT INBOX */}
        {activeTab === 'support' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 space-y-2 max-h-[32rem] overflow-y-auto">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white px-1">Conversations</h3>
              {threads.length === 0 && <p className="text-xs text-slate-500 px-1">No customer has written in yet.</p>}
              {threads.map((t) => (
                <button
                  key={t.userId}
                  onClick={() => openSupportThread(t)}
                  className={`w-full text-left p-3 rounded-xl text-xs border ${
                    openThread?.userId === t.userId ? 'border-[#A32A29] bg-rose-50 dark:bg-rose-950/20' : 'border-slate-100 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">{t.name}</span>
                    {t.awaitingReply && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#A32A29] text-white">NEEDS REPLY</span>}
                  </div>
                  <div className="text-slate-500 truncate mt-0.5">{t.lastMessage}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{new Date(t.lastAt).toLocaleString()}</div>
                </button>
              ))}
              <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.support} onPageChange={changeListPage} />
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 flex flex-col min-h-[24rem]">
              {!openThread ? (
                <p className="text-xs text-slate-500 m-auto">Choose a conversation to read and reply.</p>
              ) : (
                <>
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="font-bold text-sm text-slate-900 dark:text-white">{openThread.name}</div>
                    <div className="text-[11px] text-slate-500">{openThread.email}</div>
                  </div>
                  {customerDetails?.customer && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3 border-b border-slate-100 dark:border-slate-800 text-[11px]">
                      <div className="space-y-1">
                        <div className="font-bold text-slate-700 dark:text-slate-200">Customer profile</div>
                        <div className="text-slate-500">Phone: {customerDetails.customer.phone}</div>
                        <div className="text-slate-500">Status: {customerDetails.customer.status} · KYC level {customerDetails.customer.kycLevel}</div>
                        <div className="text-slate-500">Customer since: {new Date(customerDetails.customer.createdAt).toLocaleDateString()}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-bold text-slate-700 dark:text-slate-200">Accounts</div>
                        {customerDetails.accounts?.length ? customerDetails.accounts.map((account: any) => (
                          <div key={account.id} className="text-slate-500">
                            {account.accountNumber} · {account.currency} {Number(account.balance).toLocaleString()} · {account.status}
                          </div>
                        )) : <div className="text-slate-500">No accounts found.</div>}
                      </div>
                    </div>
                  )}
                  {customerDetails?.recentTransactions?.length > 0 && (
                    <details className="py-2 border-b border-slate-100 dark:border-slate-800">
                      <summary className="cursor-pointer text-[11px] font-bold text-slate-700 dark:text-slate-200">Recent transactions ({customerDetails.recentTransactions.length})</summary>
                      <div className="mt-2 max-h-32 overflow-y-auto space-y-1">
                        {customerDetails.recentTransactions.map((transaction: any) => (
                          <div key={transaction.id} className="flex justify-between gap-2 text-[10px] text-slate-500">
                            <span className="truncate">{transaction.createdAt ? new Date(transaction.createdAt).toLocaleString() : transaction.reference} · {transaction.type}</span>
                            <span className="shrink-0">{transaction.currency} {Number(transaction.amount).toLocaleString()} · {transaction.status}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  <div className="flex-1 overflow-y-auto py-3 space-y-2 max-h-96">
                    {threadMessages.map((m) => (
                      <div key={m.id} className={`flex ${m.sender === 'agent' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] px-3 py-2 rounded-2xl text-xs ${m.sender === 'agent' ? 'bg-[#A32A29] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'}`}>
                          {m.sender === 'agent' && m.agentName && <div className="text-[10px] font-bold text-rose-100 mb-0.5">{m.agentName}</div>}
                          <div className="whitespace-pre-wrap break-words">{m.message}</div>
                          <div className="text-[9px] opacity-70 mt-1">{new Date(m.timestamp).toLocaleString()}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendReply()}
                      placeholder="Write a reply…"
                      className="flex-1 px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                    />
                    <button onClick={sendReply} className="px-4 py-2 rounded-xl bg-[#A32A29] text-white text-xs font-bold">
                      Send
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'loans' && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <section className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">Loan applications</h3>
                  <p className="text-[11px] text-slate-500 mt-1">Review applications. Approval immediately disburses funds to the selected customer account.</p>
                </div>
                <button onClick={async () => {
                  const result = await api.getStaffLoanApplications(listPage, LIST_PAGE_SIZE);
                  if (result.error) setNotice(result.error);
                  else setStaffLoanApplications(result.applications ?? []);
                }} className="text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">Refresh</button>
              </div>
              {staffLoanApplications.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No loan applications have been submitted.</p>
              ) : (
                <div className="space-y-3">
                  {staffLoanApplications.map((loan) => (
                    <article key={loan.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-4 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="font-bold text-sm text-slate-900 dark:text-white">{loan.customerName} · {loan.productName}</div>
                          <div className="text-[11px] text-slate-500">{loan.customerEmail} · {loan.reference}</div>
                        </div>
                        <span className="text-[10px] font-bold uppercase text-slate-500">{loan.status}</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300">{loan.currency} {Number(loan.requestedAmount).toLocaleString()} for {loan.termMonths} months at {Number(loan.annualInterestRate)}% p.a.</p>
                      <p className="text-xs text-slate-500">{loan.purpose}</p>
                      {loan.status === 'pending' && canManageLoans && (
                        <div className="flex gap-2 pt-1">
                          <button onClick={() => void decideLoan(loan.id, 'approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white">Approve & disburse</button>
                          <button onClick={() => void decideLoan(loan.id, 'reject')} className="rounded-lg bg-rose-700 px-3 py-2 text-[11px] font-bold text-white">Reject</button>
                        </div>
                      )}
                      {loan.status !== 'pending' && <p className="text-[10px] text-slate-500">Outstanding: {loan.currency} {Number(loan.outstandingAmount ?? 0).toLocaleString()} {loan.decisionReason ? `· ${loan.decisionReason}` : ''}</p>}
                    </article>
                  ))}
                </div>
              )}
              <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.loans} onPageChange={changeListPage} />
            </section>

            {canManageLoans && <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Configure lending product</h3>
              <p className="text-[11px] text-slate-500">Set explicit terms approved by your institution. No default rates or limits are assumed.</p>
              <input aria-label="Product name" placeholder="Product name" value={loanProductForm.name} onChange={(event) => setLoanProductForm({ ...loanProductForm, name: event.target.value })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
              <textarea aria-label="Description" placeholder="Description" value={loanProductForm.description} onChange={(event) => setLoanProductForm({ ...loanProductForm, description: event.target.value })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <select aria-label="Currency" value={loanProductForm.currency} onChange={(event) => setLoanProductForm({ ...loanProductForm, currency: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs">
                  {['KES', 'USD', 'EUR', 'GBP', 'CAD', 'JPY', 'CNY', 'CHF', 'NZD', 'KRW'].map((currency) => <option key={currency}>{currency}</option>)}
                </select>
                <input aria-label="Annual interest percent" type="number" min="0" max="100" step="0.0001" placeholder="Interest % p.a." value={loanProductForm.annualInterestRate} onChange={(event) => setLoanProductForm({ ...loanProductForm, annualInterestRate: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-2 text-xs" />
                <input aria-label="Minimum amount" type="number" min="0.01" step="0.01" placeholder="Minimum amount" value={loanProductForm.minimumAmount} onChange={(event) => setLoanProductForm({ ...loanProductForm, minimumAmount: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-2 text-xs" />
                <input aria-label="Maximum amount" type="number" min="0.01" step="0.01" placeholder="Maximum amount" value={loanProductForm.maximumAmount} onChange={(event) => setLoanProductForm({ ...loanProductForm, maximumAmount: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-2 text-xs" />
                <input aria-label="Minimum term months" type="number" min="1" step="1" placeholder="Min months" value={loanProductForm.minimumTermMonths} onChange={(event) => setLoanProductForm({ ...loanProductForm, minimumTermMonths: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-2 text-xs" />
                <input aria-label="Maximum term months" type="number" min="1" step="1" placeholder="Max months" value={loanProductForm.maximumTermMonths} onChange={(event) => setLoanProductForm({ ...loanProductForm, maximumTermMonths: event.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-2 text-xs" />
              </div>
              <button onClick={() => void createLoanProduct()} className="w-full rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white">Create product</button>
            </section>}
          </div>
        )}

        {activeTab === 'rewards' && canManageLoans && <AdminRewardCodesPanel />}
        {activeTab === 'codes' && canManageLoans && <AdminBankingCodesPanel />}

        {activeTab === 'accounts' && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">{t('All bank accounts')}</h3>
                  <p className="mt-1 text-[11px] text-slate-500">{t('Includes active, frozen, first-deposit, hold, and closed accounts.')}</p>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">{listTotals.accountRecords} {t('accounts')}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <label className="min-w-[220px] flex-1">
                  <span className="sr-only">{t('Search name, email, or account number')}</span>
                  <input
                    value={searchQuery}
                    onChange={(event) => {
                      setListPage(1);
                      setSearchQuery(event.target.value);
                    }}
                    placeholder={t('Search name, email, or account number')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
                <label className="text-xs">
                  <span className="sr-only">{t('Filter accounts by status')}</span>
                  <select
                    value={accountStatusFilter}
                    onChange={(event) => {
                      setListPage(1);
                      setAccountStatusFilter(event.target.value as typeof accountStatusFilter);
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="all">{t('All statuses')}</option>
                    <option value="active">{t('Active')}</option>
                    <option value="frozen">{t('Frozen')}</option>
                    <option value="closed">{t('Closed')}</option>
                  </select>
                </label>
              </div>
              {adminAccounts.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">{t('No accounts match these filters.')}</p>
              ) : (
                <>
                  <div className="mt-4 hidden overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 md:block">
                    <table className="w-full min-w-[800px] text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800">
                        <tr>
                          <th className="p-3">{t('Customer')}</th>
                          <th className="p-3">{t('Account')}</th>
                          <th className="p-3">{t('Product')}</th>
                          <th className="p-3">{t('Balance')}</th>
                          <th className="p-3">{t('Status')}</th>
                          <th className="p-3">{t('Opened')}</th>
                          <th className="p-3">{t('Actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminAccounts.map((account) => (
                          <tr key={account.id} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-3"><span className="block font-semibold text-slate-900 dark:text-white">{account.ownerName}</span><span className="text-slate-500">{account.ownerEmail}</span></td>
                            <td className="p-3 font-mono">{account.accountNumber}<span className="ml-2 text-slate-500">{account.currency}</span></td>
                            <td className="p-3">{account.productName ?? account.accountType}</td>
                            <td className="p-3 font-mono">{account.currency} {account.balance.toFixed(2)}</td>
                            <td className="p-3"><AccountStatusBadge status={account.status} reason={account.frozenReason} /></td>
                            <td className="p-3 text-slate-500">{new Date(account.createdAt).toLocaleDateString()}</td>
                            <td className="p-3">
                              {account.status === 'active' && ['manager', 'admin', 'compliance', 'super_admin'].includes(user?.role ?? '') && (
                                <button onClick={() => openAccountStatusDialog(account)} className="rounded-lg border border-amber-300 px-2.5 py-1.5 text-[10px] font-bold text-amber-800 dark:border-amber-800 dark:text-amber-200">{t('Place hold')}</button>
                              )}
                              {account.status === 'frozen' && ['admin_hold', 'compliance_hold'].includes(account.frozenReason ?? '') && ['manager', 'admin', 'super_admin'].includes(user?.role ?? '') && (
                                <button onClick={() => openAccountStatusDialog(account)} className="rounded-lg border border-emerald-300 px-2.5 py-1.5 text-[10px] font-bold text-emerald-800 dark:border-emerald-800 dark:text-emerald-200">{t('Release hold')}</button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-4 space-y-3 md:hidden">
                    {adminAccounts.map((account) => (
                      <article key={account.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <div className="flex items-start justify-between gap-2">
                          <div><h4 className="text-xs font-bold text-slate-900 dark:text-white">{account.ownerName}</h4><p className="text-[10px] text-slate-500">{account.ownerEmail}</p></div>
                          <AccountStatusBadge status={account.status} reason={account.frozenReason} />
                        </div>
                        <p className="mt-3 font-mono text-xs">{account.currency} · {account.accountNumber}</p>
                        <p className="mt-1 text-xs text-slate-500">{account.productName ?? account.accountType}</p>
                        <p className="mt-2 text-sm font-bold">{account.currency} {account.balance.toFixed(2)}</p>
                        {account.status === 'active' && ['manager', 'admin', 'compliance', 'super_admin'].includes(user?.role ?? '') && (
                          <button onClick={() => openAccountStatusDialog(account)} className="mt-3 rounded-lg border border-amber-300 px-2.5 py-1.5 text-[10px] font-bold text-amber-800 dark:border-amber-800 dark:text-amber-200">{t('Place hold')}</button>
                        )}
                        {account.status === 'frozen' && ['admin_hold', 'compliance_hold'].includes(account.frozenReason ?? '') && ['manager', 'admin', 'super_admin'].includes(user?.role ?? '') && (
                          <button onClick={() => openAccountStatusDialog(account)} className="mt-3 rounded-lg border border-emerald-300 px-2.5 py-1.5 text-[10px] font-bold text-emerald-800 dark:border-emerald-800 dark:text-emerald-200">{t('Release hold')}</button>
                        )}
                      </article>
                    ))}
                  </div>
                  <div className="mt-4">
                    <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.accountRecords} onPageChange={changeListPage} />
                  </div>
                </>
              )}
            </section>
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">Account applications</h3>
                  <p className="text-[11px] text-slate-500 mt-1">Review applications, record a decision, then open and activate approved accounts in separate steps.</p>
                </div>
                <button onClick={() => void refreshAccountApplications()} className="text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">Refresh</button>
              </div>
              {accountApplications.length === 0 ? <p className="py-6 text-center text-xs text-slate-500">No account applications are waiting for action.</p> : (
                <div className="space-y-3">
                  {accountApplications.map((application) => (
                    <article key={application.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-4 space-y-3">
                      <div className="flex flex-wrap justify-between gap-3">
                        <div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{application.product?.name ?? application.product_id} · {application.customer?.name ?? 'Customer'}</h4>
                          <p className="text-[11px] text-slate-500">{application.customer?.email} · {application.currency} · {application.status.replaceAll('_', ' ')}</p>
                          <p className="mt-1 text-[10px] text-slate-400">Application {application.id} · submitted {new Date(application.created_at).toLocaleString()}</p>
                        </div>
                        {application.account_id && <span className="text-[10px] font-semibold text-slate-500">Account {application.account_id}</span>}
                      </div>
                      <details className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                        <summary className="cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">Application information</summary>
                        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                          {Object.entries(application.details).map(([key, value]) => (
                            <div key={key} className="min-w-0">
                              <dt className="text-[10px] font-semibold capitalize text-slate-400">{key.replace(/[A-Z]/g, (letter) => ` ${letter}`).replaceAll('_', ' ')}</dt>
                              <dd className="break-words text-xs text-slate-700 dark:text-slate-200">{typeof value === 'boolean' ? value ? 'Yes' : 'No' : value}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                      {application.documents?.some((document) => document.status === 'uploaded') && (
                        <section aria-label="Submitted supporting documents" className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200">Supporting documents</h5>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {application.documents.filter((document) => document.status === 'uploaded').map((document) => (
                              <button key={document.id} type="button" onClick={async () => {
                                const result = await api.getStaffAccountApplicationDocumentUrl(application.id, document.id);
                                if (result.error || !result.downloadUrl) {
                                  setNotice(result.error ?? 'Could not create a secure document link.');
                                  return;
                                }
                                const anchor = window.document.createElement('a');
                                anchor.href = result.downloadUrl;
                                anchor.download = document.original_name;
                                anchor.rel = 'noreferrer';
                                window.document.body.appendChild(anchor);
                                anchor.click();
                                anchor.remove();
                              }} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">
                                <Download className="h-3.5 w-3.5" />{document.document_type}: {document.original_name}
                              </button>
                            ))}
                          </div>
                        </section>
                      )}
                      {application.decision_reason && <p className="text-xs text-slate-600 dark:text-slate-300">Last decision: {application.decision_reason}</p>}
                      <div className="flex flex-wrap gap-2">
                        {application.status === 'submitted' && (
                          <button onClick={() => void startAccountApplicationReview(application.id)} className="rounded-lg bg-blue-700 px-3 py-2 text-[11px] font-bold text-white">Start review</button>
                        )}
                        {canManageLoans && application.status === 'under_review' && (
                          <>
                            <button onClick={() => void decideAccountApplication(application.id, 'request_information')} className="rounded-lg bg-amber-600 px-3 py-2 text-[11px] font-bold text-white">Request information</button>
                            <button onClick={() => void decideAccountApplication(application.id, 'reject')} className="rounded-lg bg-rose-700 px-3 py-2 text-[11px] font-bold text-white">Reject</button>
                            {application.reviewer_id !== user?.id
                              ? <button onClick={() => void decideAccountApplication(application.id, 'approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white">Approve</button>
                              : <span className="self-center text-[10px] text-amber-700 dark:text-amber-300">A different staff member must approve this application.</span>}
                          </>
                        )}
                        {canManageLoans && application.status === 'approved' && (
                          <button onClick={() => void openAccountApplication(application.id)} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white">Open account (zero balance)</button>
                        )}
                        {canManageLoans && application.status === 'account_opened' && (
                          <button onClick={() => void activateAccountApplication(application.id)} className="rounded-lg bg-[#A32A29] px-3 py-2 text-[11px] font-bold text-white">Activate account</button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.accountApplications} onPageChange={changeListPage} />
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Account product configuration</h3>
                <p className="text-[11px] text-slate-500 mt-1">Configure the customer-facing catalog. New products start unavailable until reviewed and enabled.</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white">Create account product</h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-[10px] font-semibold text-slate-500">Product ID (lowercase letters, numbers, hyphens)
                    <input value={newAccountProduct.id} onChange={(event) => setNewAccountProduct((current) => ({ ...current, id: event.target.value }))} maxLength={64} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">Category
                    <select value={newAccountProduct.category} onChange={(event) => setNewAccountProduct((current) => ({ ...current, category: event.target.value as AccountProduct['category'] }))} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700">
                      <option value="personal">Personal</option>
                      <option value="business">Business</option>
                      <option value="institutional">Institutional</option>
                      <option value="specialized">Specialized</option>
                    </select>
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">Name
                    <input value={newAccountProduct.name} onChange={(event) => setNewAccountProduct((current) => ({ ...current, name: event.target.value }))} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">Eligibility
                    <input value={newAccountProduct.eligibility} onChange={(event) => setNewAccountProduct((current) => ({ ...current, eligibility: event.target.value }))} maxLength={1000} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                  </label>
                </div>
                <label className="block text-[10px] font-semibold text-slate-500">Description
                  <textarea value={newAccountProduct.description} onChange={(event) => setNewAccountProduct((current) => ({ ...current, description: event.target.value }))} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                </label>
                <div className="grid gap-2 sm:grid-cols-3">
                  {([
                    ['minimum_opening_deposit', 'Minimum opening deposit'],
                    ['monthly_fee', 'Monthly fee'],
                    ['daily_transfer_limit', 'Daily transfer limit'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="text-[10px] font-semibold text-slate-500">{label}
                      <input type="number" min="0" step="0.01" value={newAccountProduct[key]} onChange={(event) => setNewAccountProduct((current) => ({ ...current, [key]: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                    </label>
                  ))}
                </div>
                <AccountProductRequirementsEditor
                  idPrefix="new-account-product"
                  value={newAccountProduct.requirements}
                  onChange={(requirements) => setNewAccountProduct((current) => ({ ...current, requirements }))}
                  disabled={!canManageLoans}
                />
                <button disabled={!canManageLoans} onClick={() => void createAccountProductEntry()} className="rounded-lg bg-[#A32A29] px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50">Create unavailable product</button>
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                {adminAccountProducts.map((product) => (
                  <article key={product.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{product.name}</h4>
                        <p className="text-[10px] uppercase tracking-wide text-slate-500">{product.category} · {product.id}</p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={product.enabled === true}
                          onChange={(event) => setAdminAccountProducts((current) => current.map((item) => item.id === product.id ? { ...item, enabled: event.target.checked } : item))}
                          className="accent-[#A32A29]"
                        />
                        Available to new applications
                      </label>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="text-[10px] font-semibold text-slate-500">Name
                        <input value={product.name} onChange={(event) => setAdminAccountProducts((current) => current.map((item) => item.id === product.id ? { ...item, name: event.target.value } : item))} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                      </label>
                      <label className="text-[10px] font-semibold text-slate-500">Category
                        <select value={product.category} onChange={(event) => setAdminAccountProducts((current) => current.map((item) => item.id === product.id ? { ...item, category: event.target.value as AccountProduct['category'] } : item))} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700">
                          <option value="personal">Personal</option>
                          <option value="business">Business</option>
                          <option value="institutional">Institutional</option>
                          <option value="specialized">Specialized</option>
                        </select>
                      </label>
                    </div>
                    <label className="block text-[10px] font-semibold text-slate-500">Description
                      <textarea value={product.description} onChange={(event) => setAdminAccountProducts((current) => current.map((item) => item.id === product.id ? { ...item, description: event.target.value } : item))} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                    </label>
                    <label className="block text-[10px] font-semibold text-slate-500">Eligibility
                      <input value={product.eligibility ?? ''} onChange={(event) => setAdminAccountProducts((current) => current.map((item) => item.id === product.id ? { ...item, eligibility: event.target.value || null } : item))} maxLength={1000} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700" />
                    </label>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {([
                        ['minimum_opening_deposit', 'Minimum opening deposit'],
                        ['monthly_fee', 'Monthly fee'],
                        ['daily_transfer_limit', 'Daily transfer limit'],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="text-[10px] font-semibold text-slate-500">
                          {label}
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={product[key] ?? ''}
                            onChange={(event) => setAdminAccountProducts((current) => current.map((item) => item.id === product.id ? { ...item, [key]: event.target.value || null } : item))}
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-2 text-xs dark:border-slate-700"
                          />
                        </label>
                      ))}
                    </div>
                    <AccountProductRequirementsEditor
                      idPrefix={`account-product-${product.id}`}
                      value={product.requirements}
                      onChange={(requirements) => setAdminAccountProducts((current) => current.map((item) => item.id === product.id ? { ...item, requirements } : item))}
                      disabled={!canManageLoans}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button disabled={!canManageLoans} onClick={() => void saveAccountProduct(product)} className="rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50 dark:bg-slate-700">Save product settings</button>
                      <button disabled={!canManageLoans} onClick={() => void setAccountProductAvailability(product, product.enabled !== true)} className="rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">
                        {product.enabled === true ? 'Archive product' : 'Enable product'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Account closure requests</h3>
                <p className="text-[11px] text-slate-500 mt-1">Approve only after confirming the account is eligible and has no remaining funds.</p>
              </div>
              <button onClick={async () => {
                const result = await api.getAccountClosureQueue(listPage, LIST_PAGE_SIZE);
                if (result.error) setNotice(result.error);
                else setClosureQueue(result.requests ?? []);
              }} className="text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">Refresh</button>
            </div>
            {closureQueue.length === 0 ? <p className="py-8 text-center text-xs text-slate-500">No pending account closure requests.</p> : (
              <div className="space-y-3">
                {closureQueue.map((request) => (
                  <article key={request.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-4 space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">{request.customerName} · {request.customerEmail}</div>
                        <div className="text-[11px] text-slate-500">{request.accountNumber} · status {request.accountStatus}</div>
                      </div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Balance {Number(request.balance).toLocaleString()} · Available {Number(request.availableBalance).toLocaleString()}</div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">Reason: {request.reason}</p>
                    <p className="text-[10px] text-slate-400">Requested {new Date(request.createdAt).toLocaleString()}</p>
                    {canManageLoans && <div className="flex gap-2">
                      <button onClick={() => void decideAccountClosure(request.id, 'approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white">Approve closure</button>
                      <button onClick={() => void decideAccountClosure(request.id, 'reject')} className="rounded-lg bg-rose-700 px-3 py-2 text-[11px] font-bold text-white">Reject</button>
                    </div>}
                  </article>
                ))}
              </div>
            )}
            <PaginationControls page={listPage} pageSize={LIST_PAGE_SIZE} total={listTotals.closureRequests} onPageChange={changeListPage} />
            </section>
          </div>
        )}

        </main>
      </div>

      {/* User Status Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Modify Client Status</h3>
            <p className="text-xs text-slate-500">
              Updating account status for <strong>{selectedUser.name}</strong> ({selectedUser.email}).
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">New Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              >
                <option value="active">Active (Full access)</option>
                <option value="frozen">Frozen (Transfers blocked)</option>
                <option value="suspended">Suspended (Login disabled)</option>
                <option value="pending_kyc">Pending KYC verification</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Audit Justification / Reason
              </label>
              <input
                type="text"
                value={statusReason}
                maxLength={300}
                onChange={(e) => setStatusReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                placeholder="e.g. Periodic KYC review approved"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdateUserStatus}
                disabled={statusReason.trim().length < 5}
                className="flex-1 py-2.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold"
              >
                Apply Change
              </button>
            </div>
          </div>
        </div>
      )}
      {selectedAdminAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {selectedAdminAccount.status === 'active' ? t('Place account hold') : t('Release account hold')}
            </h3>
            <p className="text-xs text-slate-500">
              {selectedAdminAccount.ownerName} · {selectedAdminAccount.accountNumber}
            </p>
            {selectedAdminAccount.status === 'active' && (
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t('Account hold reason')}
                <select
                  value={accountHoldReason}
                  onChange={(event) => setAccountHoldReason(event.target.value as typeof accountHoldReason)}
                  disabled={user?.role === 'compliance'}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {user?.role !== 'compliance' && <option value="admin_hold">{t('Administrative hold')}</option>}
                  {(user?.role === 'admin' || user?.role === 'super_admin') && <option value="compliance_hold">{t('Compliance hold')}</option>}
                  {user?.role === 'compliance' && <option value="compliance_hold">{t('Compliance hold')}</option>}
                </select>
              </label>
            )}
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t('Reason for this action (5–300 characters)')}
              <textarea
                value={accountStatusReason}
                maxLength={300}
                rows={3}
                onChange={(event) => setAccountStatusReason(event.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSelectedAdminAccount(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                {t('Cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleUpdateAccountStatus()}
                disabled={accountStatusReason.trim().length < 5}
                className="flex-1 rounded-xl bg-[#A32A29] py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('Apply status change')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
