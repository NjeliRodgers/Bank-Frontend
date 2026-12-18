import { Account, AccountApplication, AccountApplicationDocument, AccountClosureRequest, AccountProduct, AdminAccount, AdminRewardCode, BankCard, BankingCode, BankingCodeCustomer, BankingCodeDistribution, BankingCodePriceHistory, Beneficiary, BeneficiaryWhitelistRequest, ChequeStopRequest, ChequebookOrder, CustomerFavorite, EligibleRewardCustomer, ExchangeRateItem, LoanApplication, LoanProduct, RewardGrant, RewardRedemption, SavingsGoal, StaffInvitation, StaffInvitationRole, Transaction, TransferTemplate, User } from '../types/index.js';

export const UNAUTHORIZED_EVENT = 'wmt:unauthorized';

// Keep the server error details available while exposing a string for existing screens.
type Json = Record<string, any>;

function csrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const value = document.cookie.split(';').map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith('bank_csrf='));
  if (!value) return undefined;
  try {
    return decodeURIComponent(value.slice('bank_csrf='.length));
  } catch {
    return undefined;
  }
}

function csrfHeaders(method: string): Record<string, string> {
  const csrf = csrfToken();
  return csrf && !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) ? { 'X-CSRF-Token': csrf } : {};
}

async function call(
  method: string,
  path: string,
  body?: unknown,
  auth = true,
  idempotencyKey?: string,
  retriedAfterRefresh = false
): Promise<Json> {
  try {
    const token: string | null = null;
    const res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...csrfHeaders(method),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const payload: unknown = await res.json().catch(() => ({}));
    const data: Json =
      payload && typeof payload === 'object' && !Array.isArray(payload) ? (payload as Json) : {};
    const publicAuthEndpoint = [
      '/auth/login',
      '/auth/register',
      '/auth/verify-email',
      '/auth/verify-2fa',
      '/auth/resend-email-verification',
      '/auth/webauthn/login/options',
      '/auth/webauthn/login/verify',
    ].includes(path);
    if (res.status === 401 && auth && !retriedAfterRefresh && !publicAuthEndpoint && path !== '/auth/refresh') {
      const refresh = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: csrfHeaders('POST'),
      });
      if (refresh.ok) return call(method, path, body, auth, idempotencyKey, true);
    }
    if (res.status === 401 && auth && !publicAuthEndpoint) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    if (!res.ok) {
      if (!data.error) data.error = `Request failed (${res.status})`;
      if (data.error && typeof data.error === 'object') {
        const details = data.error as { code?: string; message?: string; fields?: Record<string, string> };
        data.errorDetails = details;
        data.errorCode = details.code;
        data.fields = details.fields;
        data.error = details.message ?? `Request failed (${res.status})`;
      }
      data.status = res.status;
    }
    return data;
  } catch {
    return { error: 'Cannot reach the bank server. Check your connection and that Bankbackend is running.' };
  }
}

async function financialCall(path: string, body: unknown): Promise<Json> {
  let storageKey: string;
  let idempotencyKey: string;
  try {
    const request = JSON.stringify(body);
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`POST\n${path}\n${request}`)
    );
    const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    storageKey = `wmt:idempotency:${fingerprint}`;
    const savedKey = sessionStorage.getItem(storageKey);
    idempotencyKey = savedKey ?? '';
    if (!idempotencyKey) {
      idempotencyKey = crypto.randomUUID();
      sessionStorage.setItem(storageKey, idempotencyKey);
    }
  } catch {
    return { error: 'Secure transaction retry protection is unavailable; the transaction was not sent.' };
  }

  const result = await call('POST', path, body, true, idempotencyKey);
  if (!result.error && result.status === undefined) {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      return { error: 'The server response was received, but local retry protection could not be reset. Review transaction history before retrying.' };
    }
  }
  return result;
}

export class ApiClient {
  // --- Auth ---
  login = (email: string, password: string) => call('POST', '/auth/login', { email, password }, false);
  logout = () => call('POST', '/auth/logout', undefined, false);
  verify2FA = (userId: string, code: string) => call('POST', '/auth/verify-2fa', { userId, code }, false);
  verifyEmailAddress = (userId: string, code: string) => call('POST', '/auth/verify-email', { userId, code }, false);
  resendEmailVerification = (email: string) => call('POST', '/auth/resend-email-verification', { email }, false);
  register = (payload: { name: string; email: string; password: string; phone: string; initialDepositCurrency?: string }) =>
    call('POST', '/auth/register', payload, false);
  async previewStaffInvitation(token: string): Promise<{
    email: string; role: StaffInvitationRole; expiresAt: string; attemptsRemaining: number;
  }> {
    const data = await call('POST', '/auth/staff-invitations/preview', { token }, false);
    if (data.error) throw new Error(data.error);
    if (typeof data.email !== 'string' || (data.role !== 'admin' && data.role !== 'super_admin') || typeof data.expiresAt !== 'string' || typeof data.attemptsRemaining !== 'number') {
      throw new Error('The bank server returned an invalid invitation response.');
    }
    return {
      email: data.email,
      role: data.role,
      expiresAt: data.expiresAt,
      attemptsRemaining: data.attemptsRemaining,
    };
  }
  async acceptStaffInvitation(payload: {
    token: string; email: string; name: string; phone: string; password: string;
  }): Promise<{ userId: string; email: string; destinationMasked: string; requireEmailVerification: true }> {
    const data = await call('POST', '/auth/staff-invitations/accept', payload, false);
    if (data.error) throw new Error(data.error);
    if (typeof data.userId !== 'string' || typeof data.email !== 'string' || typeof data.destinationMasked !== 'string' || data.requireEmailVerification !== true) {
      throw new Error('The bank server returned an invalid invitation-acceptance response.');
    }
    return {
      userId: data.userId,
      email: data.email,
      destinationMasked: data.destinationMasked,
      requireEmailVerification: true,
    };
  }
  async getStaffInvitations(): Promise<StaffInvitation[]> {
    const data = await call('GET', '/admin/staff-invitations');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.invitations)) throw new Error('The bank server returned an invalid staff-invitation response.');
    return data.invitations as StaffInvitation[];
  }
  async createStaffInvitation(payload: { email: string; role: StaffInvitationRole }): Promise<{
    id: string; email: string; role: StaffInvitationRole; expiresAt: string; referralToken: string;
  }> {
    const data = await call('POST', '/admin/staff-invitations', payload);
    if (data.error) throw new Error(data.error);
    if (typeof data.id !== 'string' || typeof data.email !== 'string' || (data.role !== 'admin' && data.role !== 'super_admin') || typeof data.expiresAt !== 'string' || typeof data.referralToken !== 'string') {
      throw new Error('The bank server returned an invalid invitation-creation response.');
    }
    return {
      id: data.id,
      email: data.email,
      role: data.role,
      expiresAt: data.expiresAt,
      referralToken: data.referralToken,
    };
  }
  async revokeStaffInvitation(id: string): Promise<void> {
    const data = await call('DELETE', `/admin/staff-invitations/${encodeURIComponent(id)}`);
    if (data.error) throw new Error(data.error);
  }
  biometricLoginOptions = (email: string) => call('POST', '/auth/webauthn/login/options', { email }, false);
  biometricLoginVerify = (email: string, response: unknown) => call('POST', '/auth/webauthn/login/verify', { email, response }, false);
  biometricStepUpOptions = () => call('POST', '/auth/webauthn/step-up/options', {});
  biometricRegisterOptions = () => call('POST', '/auth/webauthn/register/options', {});
  biometricRegisterVerify = (response: unknown, deviceName?: string) =>
    call('POST', '/auth/webauthn/register/verify', { response, deviceName });
  getSecurity = () => call('GET', '/auth/security');
  beginTwoFactorEnrollment = (currentPassword: string) =>
    call('POST', '/auth/security/2fa/enroll', { currentPassword });
  verifyTwoFactorEnrollment = (code: string) =>
    call('POST', '/auth/security/2fa/verify-enrollment', { code });
  updateSecurity = (twoFactorEnabled: boolean, currentPassword: string) =>
    call('PATCH', '/auth/security', { twoFactorEnabled, currentPassword });
  removeBiometricDevice = (id: string) => call('DELETE', `/auth/webauthn/credentials/${encodeURIComponent(id)}`);

  async getCurrentUser(): Promise<{ user?: User; error?: string; status?: number }> {
    const data = await call('GET', '/auth/me');
    if (data.error) return { error: data.error, status: data.status };
    if (!data.id || !data.email) return { error: 'The bank server returned an invalid session response.' };
    return { user: data as User };
  }
  updateProfile = (payload: { name: string; phone: string; currentPassword: string }) =>
    call('PATCH', '/auth/profile', payload);

  // --- Accounts ---
  async getAccounts(): Promise<Account[]> {
    const data = await call('GET', '/accounts');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.accounts)) throw new Error('The bank server returned an invalid accounts response.');
    return data.accounts;
  }
  async getAccountProducts(): Promise<AccountProduct[]> {
    const data = await call('GET', '/accounts/products');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.products)) throw new Error('The bank server returned an invalid account-products response.');
    return data.products as AccountProduct[];
  }
  async getAccountApplications(page = 1, pageSize = 25): Promise<{ applications: AccountApplication[]; total: number }> {
    const data = await call('GET', `/accounts/applications?page=${page}&pageSize=${pageSize}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.applications) || typeof data.total !== 'number') throw new Error('The bank server returned an invalid account-applications response.');
    return { applications: data.applications as AccountApplication[], total: data.total };
  }
  createAccountApplication = (payload: { productId: string; currency: string; details: Record<string, string | boolean> }) =>
    call('POST', '/accounts/applications', payload);
  updateAccountApplication = (applicationId: string, payload: { currency: string; details: Record<string, string | boolean> }) =>
    call('PUT', `/accounts/applications/${encodeURIComponent(applicationId)}`, payload);
  submitAccountApplication = (applicationId: string) =>
    call('POST', `/accounts/applications/${encodeURIComponent(applicationId)}/submit`);
  async uploadAccountApplicationDocument(
    applicationId: string,
    documentType: string,
    file: File
  ): Promise<{ document?: AccountApplicationDocument; error?: string }> {
    try {
      const query = new URLSearchParams({ documentType, fileName: file.name });
      const response = await fetch(`/api/accounts/applications/${encodeURIComponent(applicationId)}/documents?${query}`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': file.type,
          ...csrfHeaders('PUT'),
        },
        body: file,
      });
      const payload: unknown = await response.json().catch(() => ({}));
      const data: Json = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload as Json : {};
      if (!response.ok) return { error: data.error || `Document upload failed (${response.status})` };
      return { document: data.document as AccountApplicationDocument | undefined };
    } catch {
      return { error: 'Could not upload the document. Check your connection and secure storage configuration.' };
    }
  }
  getStaffAccountApplicationDocumentUrl = async (applicationId: string, documentId: string): Promise<{ downloadUrl?: string; error?: string }> => {
    const data = await call('GET', `/accounts/staff/applications/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(documentId)}/download-url`);
    return { downloadUrl: typeof data.downloadUrl === 'string' ? data.downloadUrl : undefined, error: data.error };
  };
  async downloadStatement(accountId: string): Promise<{ error?: string }> {
    try {
      const response = await fetch(`/api/accounts/${encodeURIComponent(accountId)}/statement.csv`, {
        credentials: 'include',
        headers: csrfHeaders('GET'),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        return { error: payload.error || `Statement download failed (${response.status})` };
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `statement-${accountId}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      return {};
    } catch {
      return { error: 'Could not download the statement. Check your connection and try again.' };
    }
  }
  async getBeneficiaries(): Promise<Beneficiary[]> {
    const data = await call('GET', '/accounts/beneficiaries');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.beneficiaries)) throw new Error('The bank server returned an invalid beneficiaries response.');
    return data.beneficiaries;
  }
  createBeneficiary = (payload: {
    displayName: string; accountName: string; accountNumber: string; bankName: string; bankCode?: string; currency: string;
  }) => call('POST', '/accounts/beneficiaries', payload);
  deleteBeneficiary = (beneficiaryId: string) => call('DELETE', `/accounts/beneficiaries/${encodeURIComponent(beneficiaryId)}`);
  async getAccountClosureRequests(page = 1, pageSize = 25): Promise<{ requests: AccountClosureRequest[]; total: number }> {
    const data = await call('GET', `/accounts/closure-requests?page=${page}&pageSize=${pageSize}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.requests) || typeof data.total !== 'number') throw new Error('The bank server returned an invalid account-closure response.');
    return { requests: data.requests, total: data.total };
  }
  requestAccountClosure = (accountId: string, reason: string) =>
    call('POST', `/accounts/${encodeURIComponent(accountId)}/closure-request`, { reason });
  cancelAccountClosure = (requestId: string) =>
    call('DELETE', `/accounts/closure-requests/${encodeURIComponent(requestId)}`);
  getAccountClosureQueue = (page = 1, pageSize = 25) => call('GET', `/accounts/staff/closure-requests?page=${page}&pageSize=${pageSize}`);
  decideAccountClosure = (requestId: string, decision: 'approve' | 'reject', reason: string) =>
    call('POST', `/accounts/staff/closure-requests/${encodeURIComponent(requestId)}/decision`, { decision, reason });
  getStaffAccountApplications = async (page = 1, pageSize = 25): Promise<{ applications: AccountApplication[]; total: number }> => {
    const data = await call('GET', `/accounts/staff/applications?page=${page}&pageSize=${pageSize}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.applications) || typeof data.total !== 'number') throw new Error('The bank server returned an invalid account-applications queue.');
    return { applications: data.applications as AccountApplication[], total: data.total };
  };
  reviewAccountApplication = (applicationId: string) =>
    call('POST', `/accounts/staff/applications/${encodeURIComponent(applicationId)}/review`);
  decideAccountApplication = (applicationId: string, decision: 'approve' | 'reject' | 'request_information', reason: string) =>
    call('POST', `/accounts/staff/applications/${encodeURIComponent(applicationId)}/decision`, { decision, reason });
  openApprovedAccountApplication = (applicationId: string) =>
    call('POST', `/accounts/staff/applications/${encodeURIComponent(applicationId)}/open`);
  activateAccountApplication = (applicationId: string, reason: string) =>
    call('POST', `/accounts/staff/applications/${encodeURIComponent(applicationId)}/activate`, { reason });
  getAdminAccountProducts = async (): Promise<AccountProduct[]> => {
    const data = await call('GET', '/admin/account-products');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.products)) throw new Error('The bank server returned an invalid account-products response.');
    return data.products as AccountProduct[];
  };
  createAdminAccountProduct = (payload: Omit<AccountProduct, 'enabled'> & { enabled?: boolean }) =>
    call('POST', '/admin/account-products', payload);
  updateAdminAccountProduct = (productId: string, updates: Partial<AccountProduct>) =>
    call('PATCH', `/admin/account-products/${encodeURIComponent(productId)}`, updates);

  // --- Customer banking services ---
  async getFavorites(): Promise<CustomerFavorite[]> {
    const data = await call('GET', '/services/favorites');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.favorites)) throw new Error('The bank server returned an invalid favorites response.');
    return data.favorites as CustomerFavorite[];
  }
  createFavorite = (targetType: 'account' | 'beneficiary', targetId: string, label?: string) =>
    call('POST', '/services/favorites', { targetType, targetId, label });
  deleteFavorite = (favoriteId: string) => call('DELETE', `/services/favorites/${encodeURIComponent(favoriteId)}`);
  async getTransferTemplates(): Promise<TransferTemplate[]> {
    const data = await call('GET', '/services/transfer-templates');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.templates)) throw new Error('The bank server returned an invalid transfer-template response.');
    return data.templates as TransferTemplate[];
  }
  createTransferTemplate = (payload: {
    name: string; beneficiaryId: string; sourceAccountId?: string; amount?: number | null; note?: string;
  }) => call('POST', '/services/transfer-templates', payload);
  deleteTransferTemplate = (templateId: string) =>
    call('DELETE', `/services/transfer-templates/${encodeURIComponent(templateId)}`);
  async getWhitelistRequests(page = 1, pageSize = 25): Promise<{ requests: BeneficiaryWhitelistRequest[]; total: number }> {
    const data = await call('GET', `/services/whitelist?page=${page}&pageSize=${pageSize}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.requests) || typeof data.total !== 'number') throw new Error('The bank server returned an invalid whitelist response.');
    return { requests: data.requests as BeneficiaryWhitelistRequest[], total: data.total };
  }
  requestBeneficiaryWhitelist = (beneficiaryId: string) =>
    call('POST', '/services/whitelist', { beneficiaryId });
  async getChequebookOrders(page = 1, pageSize = 25): Promise<{ orders: ChequebookOrder[]; total: number }> {
    const data = await call('GET', `/services/chequebooks?page=${page}&pageSize=${pageSize}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.orders) || typeof data.total !== 'number') throw new Error('The bank server returned an invalid chequebook response.');
    return { orders: data.orders as ChequebookOrder[], total: data.total };
  }
  requestChequebook = (payload: { accountId: string; leaves: 25 | 50; deliveryBranch: string }) =>
    call('POST', '/services/chequebooks', payload);
  async getChequeStopRequests(page = 1, pageSize = 25): Promise<{ requests: ChequeStopRequest[]; total: number }> {
    const data = await call('GET', `/services/cheque-stops?page=${page}&pageSize=${pageSize}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.requests) || typeof data.total !== 'number') throw new Error('The bank server returned an invalid stop-cheque response.');
    return { requests: data.requests as ChequeStopRequest[], total: data.total };
  }
  requestChequeStop = (payload: {
    accountId: string; chequeNumber: string; payee?: string; amount?: number | null; reason: string;
  }) => call('POST', '/services/cheque-stops', payload);

  // --- Transactions ---
  async getTransactions(): Promise<Transaction[]> {
    const firstPage = await this.getTransactionsPage(1, 100);
    const pageCount = Math.min(5, Math.ceil(firstPage.total / firstPage.pageSize));
    const remaining = await Promise.all(
      Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
        this.getTransactionsPage(index + 2, firstPage.pageSize)
      )
    );
    return [firstPage.transactions, ...remaining.map((page) => page.transactions)].flat();
  }
  async getTransactionsPage(
    page: number,
    pageSize = 25,
    query?: { type?: 'deposit' | 'transfer' | 'card'; search?: string }
  ): Promise<{ transactions: Transaction[]; page: number; pageSize: number; total: number }> {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (query?.type) params.set('type', query.type);
    if (query?.search) params.set('search', query.search);
    const data = await call('GET', `/transactions?${params.toString()}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.transactions) || typeof data.total !== 'number') {
      throw new Error('The bank server returned an invalid paginated transactions response.');
    }
    return { transactions: data.transactions, page: data.page, pageSize: data.pageSize, total: data.total };
  }
  transferP2P = (payload: { accountId: string; recipientEmailOrPhone: string; beneficiaryId?: string; amount: number; note?: string }) =>
    financialCall('/transactions/transfer-p2p', payload);
  transferInternational = (payload: {
    accountId: string; recipientName: string; recipientIban: string; swiftBic: string; recipientBank: string;
    recipientCountry: string; amount: number; targetCurrency: string; reason?: string;
  }) => financialCall('/transactions/transfer-international', payload);
  exchangeCurrency = (payload: { sourceAccountId: string; targetAccountId: string; amount: number }) =>
    financialCall('/transactions/exchange', payload);
  withdraw = (payload: { accountId: string; amount: number; method: string; destinationDetails: string }) =>
    financialCall('/transactions/withdraw', payload);

  // --- Paystack ---
  getPaystackStatus = () => call('GET', '/paystack/status', undefined, false);
  initializePaystack = (payload: { accountId: string; amount: number }) => financialCall('/paystack/initialize', payload);
  verifyPaystack = (reference: string) => call('POST', '/paystack/verify', { reference });

  // --- Cards ---
  async getCards(): Promise<BankCard[]> {
    const data = await call('GET', '/cards');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.cards)) throw new Error('The bank server returned an invalid cards response.');
    return data.cards;
  }
  toggleFreezeCard = (cardId: string) => call('POST', `/cards/${cardId}/toggle-freeze`);
  updateCardLimits = (cardId: string, payload: { dailyLimit?: number; internationalEnabled?: boolean }) =>
    call('POST', `/cards/${cardId}/limits`, payload);
  revealCardSecurity = (cardId: string, response: unknown) =>
    call('POST', `/cards/${cardId}/reveal-security`, { response });

  // --- Savings ---
  async getSavingsGoals(): Promise<SavingsGoal[]> {
    const data = await call('GET', '/savings');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.goals)) throw new Error('The bank server returned an invalid savings response.');
    return data.goals;
  }
  createSavingsGoal = (payload: { title: string; targetAmount: number; targetDate?: string; currency?: string }) =>
    call('POST', '/savings/create', payload);
  depositToSavings = (goalId: string, accountId: string, amount: number) =>
    financialCall(`/savings/${goalId}/deposit`, { accountId, amount });
  withdrawFromSavings = (goalId: string, accountId: string, amount: number) =>
    financialCall(`/savings/${encodeURIComponent(goalId)}/withdraw`, { accountId, amount });

  // --- Lending ---
  async getLoanProducts(): Promise<LoanProduct[]> {
    const data = await call('GET', '/lending/products');
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.products)) throw new Error('The bank server returned an invalid lending-products response.');
    return data.products;
  }
  async getLoanApplications(page = 1, pageSize = 25): Promise<{ applications: LoanApplication[]; total: number }> {
    const data = await call('GET', `/lending/applications?page=${page}&pageSize=${pageSize}`);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.applications) || typeof data.total !== 'number') throw new Error('The bank server returned an invalid loan-applications response.');
    return { applications: data.applications, total: data.total };
  }
  applyForLoan = (payload: { productId: string; accountId: string; amount: number; termMonths: number; purpose: string }) =>
    call('POST', '/lending/applications', payload);
  repayLoan = (loanId: string, accountId: string, amount: number) =>
    financialCall(`/lending/applications/${encodeURIComponent(loanId)}/repay`, { accountId, amount });

  async redeemRewardCode(payload: { redemptionCode: string; accountId: string }): Promise<{ redemption?: RewardRedemption; error?: string }> {
    const data = await financialCall('/rewards/redeem', payload);
    if (data.error) return { error: String(data.error) };
    const redemption = data.redemption;
    if (
      !redemption ||
      typeof redemption !== 'object' ||
      Array.isArray(redemption) ||
      typeof redemption.redemptionId !== 'string' ||
      typeof redemption.transactionId !== 'string' ||
      typeof redemption.reference !== 'string' ||
      typeof redemption.label !== 'string' ||
      typeof redemption.amount !== 'string' ||
      typeof redemption.currency !== 'string' ||
      typeof redemption.accountId !== 'string'
    ) {
      return { error: 'The bank server returned an invalid reward-redemption response.' };
    }
    return { redemption: redemption as RewardRedemption };
  }

  async getMyRewards(): Promise<{ rewards: RewardGrant[]; error?: string }> {
    const data = await call('GET', '/rewards/mine');
    if (data.error) return { rewards: [], error: String(data.error) };
    if (!Array.isArray(data.rewards)) return { rewards: [], error: 'The bank server returned an invalid rewards response.' };
    return { rewards: data.rewards as RewardGrant[] };
  }
  async redeemRewardGrant(grantId: string, accountId: string): Promise<{ redemption?: RewardRedemption; error?: string }> {
    const data = await financialCall(`/rewards/grants/${encodeURIComponent(grantId)}/redeem`, { accountId });
    if (data.error) return { error: String(data.error) };
    const redemption = data.redemption;
    if (!redemption || typeof redemption !== 'object' || Array.isArray(redemption) || typeof redemption.transactionId !== 'string') {
      return { error: 'The bank server returned an invalid reward-redemption response.' };
    }
    return { redemption: redemption as RewardRedemption };
  }
  async getEligibleRewardCustomers(codeId: string, search = '', page = 1, pageSize = 25): Promise<{ customers: EligibleRewardCustomer[]; total: number; currency?: string; error?: string }> {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize), ...(search ? { search } : {}) });
    const data = await call('GET', `/rewards/admin/codes/${encodeURIComponent(codeId)}/eligible-customers?${query}`);
    if (data.error) return { customers: [], total: 0, error: String(data.error) };
    if (!Array.isArray(data.customers) || typeof data.total !== 'number') {
      return { customers: [], total: 0, error: 'The bank server returned an invalid eligible-customer response.' };
    }
    return { customers: data.customers as EligibleRewardCustomer[], total: data.total, currency: typeof data.currency === 'string' ? data.currency : undefined };
  }
  sendRewardGrants = (codeId: string, userIds: string[]) =>
    financialCall(`/rewards/admin/codes/${encodeURIComponent(codeId)}/grants`, { userIds });

  // --- Rates (public) ---
  async getRates(): Promise<ExchangeRateItem[]> {
    const data = await call('GET', '/rates', undefined, false);
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.rates)) throw new Error('The bank server returned an invalid exchange-rates response.');
    return data.rates;
  }

  // --- Support chat (customer) ---
  getSupportMessages = (page = 1, pageSize = 25) => call('GET', `/support/messages?page=${page}&pageSize=${pageSize}`);
  sendSupportMessage = (message: string) => call('POST', '/support/send', { message });

  // --- Admin ---
  getAdminOverview = () => call('GET', '/admin/overview');
  async getAdminRewardCodes(page = 1, pageSize = 25): Promise<{ codes: AdminRewardCode[]; total: number; error?: string }> {
    const data = await call('GET', `/rewards/admin/codes?page=${page}&pageSize=${pageSize}`);
    if (data.error) return { codes: [], total: 0, error: String(data.error) };
    if (!Array.isArray(data.codes) || typeof data.total !== 'number') {
      return { codes: [], total: 0, error: 'The bank server returned an invalid reward-code response.' };
    }
    return { codes: data.codes as AdminRewardCode[], total: data.total };
  }
  createAdminRewardCode = (payload: { label: string; amount: string; currency: string; expiresAt: string | null }) =>
    call('POST', '/rewards/admin/codes', payload);
  async getBankingCodes(query: { page?: number; pageSize?: number; search?: string; status?: 'active' | 'inactive' } = {}): Promise<{
    codes: BankingCode[];
    total: number;
    stats: { total: number; active: number; inactive: number; issued: number };
    error?: string;
  }> {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.search) params.set('search', query.search);
    if (query.status) params.set('status', query.status);
    const data = await call('GET', `/codes?${params}`);
    if (data.error) return { codes: [], total: 0, stats: { total: 0, active: 0, inactive: 0, issued: 0 }, error: String(data.error) };
    if (!Array.isArray(data.codes) || typeof data.total !== 'number' || !data.stats) {
      return { codes: [], total: 0, stats: { total: 0, active: 0, inactive: 0, issued: 0 }, error: 'The bank server returned an invalid codes response.' };
    }
    return { codes: data.codes as BankingCode[], total: data.total, stats: data.stats as { total: number; active: number; inactive: number; issued: number } };
  }
  createBankingCode = (payload: Pick<BankingCode, 'name' | 'identifier' | 'description' | 'price' | 'currency'>) =>
    call('POST', '/codes', payload);
  async getBankingCodeEmailSettings(): Promise<{ defaultMessage: string; error?: string }> {
    const data = await call('GET', '/codes/settings/email');
    const settings = data.settings as { defaultMessage?: unknown } | undefined;
    if (data.error) return { defaultMessage: '', error: String(data.error) };
    if (!settings || typeof settings.defaultMessage !== 'string') {
      return { defaultMessage: '', error: 'The bank server returned invalid code email settings.' };
    }
    return { defaultMessage: settings.defaultMessage };
  }
  updateBankingCodeEmailSettings = (defaultMessage: string) =>
    call('PATCH', '/codes/settings/email', { defaultMessage });
  updateBankingCode = (codeId: string, payload: Partial<Pick<BankingCode, 'name' | 'identifier' | 'description'>>) =>
    call('PATCH', `/codes/${encodeURIComponent(codeId)}`, payload);
  updateBankingCodePrice = (codeId: string, price: string, currency: string) =>
    call('PATCH', `/codes/${encodeURIComponent(codeId)}/price`, { price, currency });
  updateBankingCodeStatus = (codeId: string, isActive: boolean) =>
    call('PATCH', `/codes/${encodeURIComponent(codeId)}/status`, { isActive });
  async getBankingCodeCustomers(
    codeId: string,
    search = '',
    page = 1,
    pageSize = 25,
    accountStatus?: 'active' | 'frozen' | 'closed'
  ): Promise<{
    customers: BankingCodeCustomer[];
    total: number;
    error?: string;
  }> {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      ...(search ? { search } : {}),
      ...(accountStatus ? { accountStatus } : {}),
    });
    const data = await call('GET', `/codes/${encodeURIComponent(codeId)}/customers?${params}`);
    if (data.error) return { customers: [], total: 0, error: String(data.error) };
    if (!Array.isArray(data.customers) || typeof data.total !== 'number') {
      return { customers: [], total: 0, error: 'The bank server returned an invalid customer response.' };
    }
    return { customers: data.customers as BankingCodeCustomer[], total: data.total };
  }
  issueBankingCode = (codeId: string, payload: { customerId: string; accountId: string; message: string }) =>
    financialCall(`/codes/${encodeURIComponent(codeId)}/distributions`, payload);
  async getBankingCodeDistributions(page = 1, pageSize = 25, search = ''): Promise<{
    distributions: BankingCodeDistribution[];
    total: number;
    error?: string;
  }> {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), ...(search ? { search } : {}) });
    const data = await call('GET', `/codes/distributions?${params}`);
    if (data.error) return { distributions: [], total: 0, error: String(data.error) };
    if (!Array.isArray(data.distributions) || typeof data.total !== 'number') {
      return { distributions: [], total: 0, error: 'The bank server returned an invalid distribution-history response.' };
    }
    return { distributions: data.distributions as BankingCodeDistribution[], total: data.total };
  }
  async getBankingCodePriceHistory(codeId: string): Promise<{ history: BankingCodePriceHistory[]; error?: string }> {
    const data = await call('GET', `/codes/${encodeURIComponent(codeId)}/prices`);
    if (data.error) return { history: [], error: String(data.error) };
    if (!Array.isArray(data.history)) return { history: [], error: 'The bank server returned an invalid price-history response.' };
    return { history: data.history as BankingCodePriceHistory[] };
  }
  retryBankingCodeEmail = (distributionId: string) =>
    financialCall(`/codes/distributions/${encodeURIComponent(distributionId)}/retry`, { distributionId });
  updateAdminAccountStatus = (
    accountId: string,
    action: 'freeze' | 'release',
    reason: string,
    frozenReason?: 'admin_hold' | 'compliance_hold'
  ) => call('PATCH', `/admin/accounts/${encodeURIComponent(accountId)}/status`, { action, reason, frozenReason });
  async getAdminAccounts(query?: {
    page?: number;
    pageSize?: number;
    status?: 'active' | 'frozen' | 'closed';
    frozenReason?: string;
    currency?: string;
    productId?: string;
    search?: string;
  }): Promise<{ accounts: AdminAccount[]; total: number; error?: string }> {
    const params = new URLSearchParams();
    if (query?.page) params.set('page', String(query.page));
    if (query?.pageSize) params.set('pageSize', String(query.pageSize));
    if (query?.status) params.set('status', query.status);
    if (query?.frozenReason) params.set('frozenReason', query.frozenReason);
    if (query?.currency) params.set('currency', query.currency);
    if (query?.productId) params.set('productId', query.productId);
    if (query?.search) params.set('search', query.search);
    const data = await call('GET', `/admin/accounts?${params.toString()}`);
    if (data.error) return { accounts: [], total: 0, error: data.error };
    if (!Array.isArray(data.accounts) || typeof data.total !== 'number') {
      return { accounts: [], total: 0, error: 'The bank server returned an invalid accounts response.' };
    }
    return { accounts: data.accounts as AdminAccount[], total: data.total };
  }
  getAdminUsers(query?: { page?: number; pageSize?: number; status?: string; search?: string }) {
    const params = new URLSearchParams();
    if (query?.page) params.set('page', String(query.page));
    if (query?.pageSize) params.set('pageSize', String(query.pageSize));
    if (query?.status) params.set('status', query.status);
    if (query?.search) params.set('search', query.search);
    return call('GET', `/admin/users?${params.toString()}`);
  }
  updateAdminUserStatus = (userId: string, status: string, reason: string) =>
    call('PATCH', `/admin/users/${userId}/status`, { status, reason });
  getAdminTransactions(query?: {
    page?: number; pageSize?: number; status?: string; type?: string; currency?: string; search?: string;
    dateFrom?: string; dateTo?: string; minAmount?: number; maxAmount?: number;
  }) {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', String(query.page));
    if (query?.pageSize) params.append('pageSize', String(query.pageSize));
    if (query?.status) params.append('status', query.status);
    if (query?.type) params.append('type', query.type);
    if (query?.currency) params.append('currency', query.currency);
    if (query?.search) params.append('search', query.search);
    if (query?.dateFrom) params.append('dateFrom', query.dateFrom);
    if (query?.dateTo) params.append('dateTo', query.dateTo);
    if (query?.minAmount !== undefined) params.append('minAmount', String(query.minAmount));
    if (query?.maxAmount !== undefined) params.append('maxAmount', String(query.maxAmount));
    return call('GET', `/admin/transactions?${params.toString()}`);
  }
  decideTransaction = (txId: string, action: 'flag' | 'clear' | 'reverse', reason: string) =>
    financialCall(`/admin/transactions/${txId}/decision`, { action, reason });
  getAdminReports = () => call('GET', '/admin/reports');
  getLedgerReconciliation = () => call('GET', '/admin/reconciliation/ledger');
  getAdminAuditLogs = (query?: { page?: number; pageSize?: number; search?: string; dateFrom?: string; dateTo?: string }) => {
    const params = new URLSearchParams();
    if (query?.page) params.set('page', String(query.page));
    if (query?.pageSize) params.set('pageSize', String(query.pageSize));
    if (query?.search) params.set('search', query.search);
    if (query?.dateFrom) params.set('dateFrom', query.dateFrom);
    if (query?.dateTo) params.set('dateTo', query.dateTo);
    return call('GET', `/admin/audit-logs?${params.toString()}`);
  };
  getAdminRates = () => call('GET', '/admin/rates');
  setAdminRate = (currency: string, rateToUsd: number) => call('PUT', `/admin/rates/${currency}`, { rateToUsd });
  getSupportThreads = (query?: { page?: number; pageSize?: number }) => {
    const params = new URLSearchParams();
    if (query?.page) params.set('page', String(query.page));
    if (query?.pageSize) params.set('pageSize', String(query.pageSize));
    return call('GET', `/admin/support/threads?${params.toString()}`);
  };
  getSupportThread = (userId: string) => call('GET', `/admin/support/threads/${userId}`);
  replySupportThread = (userId: string, message: string) => call('POST', `/admin/support/threads/${userId}/reply`, { message });
  getSupportCustomerDetails = (userId: string) => call('GET', `/admin/support/customers/${encodeURIComponent(userId)}`);
  getStaffLoanApplications = (page = 1, pageSize = 25) => call('GET', `/lending/staff/applications?page=${page}&pageSize=${pageSize}`);
  decideLoanApplication = (loanId: string, decision: 'approve' | 'reject', reason: string) =>
    financialCall(`/lending/staff/applications/${encodeURIComponent(loanId)}/decision`, { decision, reason });
  createLoanProduct = (payload: {
    name: string; description: string; currency: string; minimumAmount: number; maximumAmount: number;
    annualInterestRate: number; minimumTermMonths: number; maximumTermMonths: number;
  }) => call('POST', '/lending/products', payload);
  setLoanProductActive = (productId: string, active: boolean) =>
    call('PATCH', `/lending/products/${encodeURIComponent(productId)}`, { active });
  getStaffWhitelistRequests = async (page = 1, pageSize = 25): Promise<{ requests?: BeneficiaryWhitelistRequest[]; total?: number; error?: string }> =>
    call('GET', `/services/staff/whitelist?page=${page}&pageSize=${pageSize}`) as Promise<{ requests?: BeneficiaryWhitelistRequest[]; total?: number; error?: string }>;
  decideStaffWhitelistRequest = (requestId: string, decision: 'approved' | 'rejected', reason: string) =>
    call('POST', `/services/staff/whitelist/${encodeURIComponent(requestId)}/decision`, { decision, reason });
  getStaffChequebookOrders = async (page = 1, pageSize = 25): Promise<{ orders?: ChequebookOrder[]; total?: number; error?: string }> =>
    call('GET', `/services/staff/chequebooks?page=${page}&pageSize=${pageSize}`) as Promise<{ orders?: ChequebookOrder[]; total?: number; error?: string }>;
  updateStaffChequebookOrder = (
    requestId: string,
    status: 'approved' | 'rejected' | 'processing' | 'fulfilled',
    reason: string
  ) => call('PATCH', `/services/staff/chequebooks/${encodeURIComponent(requestId)}`, { status, reason });
  getStaffChequeStopRequests = async (page = 1, pageSize = 25): Promise<{ requests?: ChequeStopRequest[]; total?: number; error?: string }> =>
    call('GET', `/services/staff/cheque-stops?page=${page}&pageSize=${pageSize}`) as Promise<{ requests?: ChequeStopRequest[]; total?: number; error?: string }>;
  decideStaffChequeStop = (requestId: string, decision: 'approved' | 'rejected', reason: string) =>
    call('POST', `/services/staff/cheque-stops/${encodeURIComponent(requestId)}/decision`, { decision, reason });
}

export const api = new ApiClient();
