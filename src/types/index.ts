export type UserRole = 'customer' | 'manager' | 'admin' | 'compliance' | 'super_admin';
export type StaffInvitationRole = 'admin' | 'super_admin';

export interface StaffInvitation {
  id: string;
  email: string;
  role: StaffInvitationRole;
  attemptsUsed: number;
  attemptsLimit: number;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}
export type AccountStatus = 'active' | 'pending_kyc' | 'frozen' | 'suspended';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  avatarUrl?: string;
  twoFactorEnabled: boolean;
  biometricsEnabled: boolean;
  kycLevel: number;
  createdAt?: string;
}

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'KES' | 'CAD' | 'JPY' | 'CNY' | 'CHF' | 'NZD' | 'KRW';

export interface Account {
  id: string;
  userId: string;
  productId?: string | null;
  productName?: string | null;
  accountNumber: string;
  accountType: 'checking' | 'savings' | 'multi_currency' | 'business';
  currency: CurrencyCode;
  balance: number;
  availableBalance: number;
  isPrimary: boolean;
  status: 'active' | 'frozen' | 'closed';
  minimumOpeningDeposit?: string | null;
  frozenReason?: 'awaiting_first_deposit' | 'admin_hold' | 'compliance_hold' | 'user_frozen' | null;
  frozenAt?: string | null;
  activatedAt?: string | null;
  createdAt: string;
}

export interface AdminAccount extends Omit<Account, 'minimumOpeningDeposit'> {
  ownerName: string;
  ownerEmail: string;
  minimumOpeningDeposit: number | string | null;
}

export type AccountProductField = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'email' | 'tel' | 'date' | 'number' | 'select' | 'checkbox';
  required: boolean;
  options?: string[];
  helpText?: string;
};

export interface AccountProductRequirements {
  fields: AccountProductField[];
  documents: string[];
}

export interface AccountProduct {
  id: string;
  category: 'personal' | 'business' | 'institutional' | 'specialized';
  name: string;
  description: string;
  eligibility: string | null;
  requirements: AccountProductRequirements;
  minimum_opening_deposit: string | null;
  monthly_fee: string | null;
  daily_transfer_limit: string | null;
  enabled?: boolean;
}

export type AccountApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'additional_information_required'
  | 'approved'
  | 'rejected'
  | 'account_opened'
  | 'active'
  | 'suspended'
  | 'closed';

export interface AccountApplicationDocument {
  id: string;
  document_type: string;
  original_name: string;
  content_type: string;
  size_bytes: number;
  status: 'pending_upload' | 'uploaded';
  created_at: string;
}

export interface AccountApplication {
  id: string;
  user_id: string;
  product_id: string;
  currency: string;
  details: Record<string, string | boolean>;
  status: AccountApplicationStatus;
  decision_reason: string | null;
  reviewer_id: string | null;
  approved_by: string | null;
  activated_by: string | null;
  account_id: string | null;
  created_at: string;
  updated_at: string;
  product?: { name: string; category: string };
  customer?: { name: string; email: string; phone: string };
  documents?: AccountApplicationDocument[];
}

export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'transfer_p2p'
  | 'transfer_international'
  | 'currency_exchange'
  | 'card_payment'
  | 'savings_deposit'
  | 'savings_withdrawal'
  | 'loan_disbursement'
  | 'loan_repayment'
  | 'reward_credit';

export type TransactionStatus = 'completed' | 'pending' | 'flagged_suspicious' | 'failed' | 'reversed';

export interface Transaction {
  id: string;
  reference: string;
  userId: string;
  accountId: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
  fee: number;
  heldAmount?: number;
  recipientName?: string;
  recipientAccount?: string;
  recipientBank?: string;
  exchangeRate?: number;
  targetCurrency?: CurrencyCode;
  targetAmount?: number;
  status: TransactionStatus;
  category: string;
  description: string;
  ipAddress?: string;
  createdAt: string;
  customerName?: string;
  customerEmail?: string;
}

export interface AdminRewardCode {
  id: string;
  label: string;
  amount: string;
  currency: CurrencyCode;
  expiresAt: string | null;
  createdAt: string;
  status: 'available' | 'redeemed' | 'expired';
  redeemedAt: string | null;
  redeemedBy: { name: string; email: string } | null;
}

export interface RewardRedemption {
  redemptionId: string;
  transactionId: string;
  reference: string;
  label: string;
  amount: string;
  currency: CurrencyCode;
  accountId: string;
}

export interface RewardGrant {
  id: string;
  label: string;
  amount: string;
  currency: CurrencyCode;
  status: 'issued' | 'redeemed' | 'revoked' | 'expired';
  expiresAt: string | null;
  redeemedAt: string | null;
  issuedAt: string;
}

export interface EligibleRewardCustomer {
  id: string;
  name: string;
  email: string;
  activeAccountsInCurrency: number;
}

export interface BankingCode {
  id: string;
  name: string;
  identifier: string;
  description: string;
  price: string;
  currency: CurrencyCode;
  isActive: boolean;
  issuedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BankingCodeCustomer {
  customerId: string;
  name: string;
  email: string;
  accountId: string;
  accountNumber: string;
  accountType: string;
  accountStatus: string;
  currency: CurrencyCode;
}

export interface BankingCodeDistribution {
  id: string;
  reference: string;
  codeId: string;
  codeName: string;
  codeIdentifier: string;
  description: string;
  price: string;
  currency: CurrencyCode;
  customerName: string;
  customerEmail: string;
  accountNumber: string;
  accountType: string;
  accountStatus: string;
  issuedBy: string;
  adminMessage: string;
  emailStatus: 'queued' | 'sent' | 'failed';
  emailError: string | null;
  retryCount: number;
  issuedAt: string;
}

export interface BankingCodePriceHistory {
  id: string;
  price: string;
  currency: CurrencyCode;
  changedBy: string;
  changedAt: string;
}

/** Cards always arrive masked. The full number and CVV are only fetched on demand (reveal-security). */
export interface BankCard {
  id: string;
  userId: string;
  accountId: string;
  cardNumber: string;
  last4: string;
  cardHolder: string;
  expiryMonth: number;
  expiryYear: number;
  cardType: 'debit_virtual' | 'debit_physical' | 'credit_platinum';
  brand: 'visa' | 'mastercard';
  status: 'active' | 'frozen' | 'cancelled';
  dailyLimit: number;
  internationalEnabled: boolean;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  currency: CurrencyCode;
  interestRateApy: number;
  targetDate: string;
  status: 'in_progress' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface LoanProduct {
  id: string;
  name: string;
  description: string;
  currency: CurrencyCode;
  minimumAmount: number;
  maximumAmount: number;
  annualInterestRate: number;
  minimumTermMonths: number;
  maximumTermMonths: number;
  active: boolean;
}

export interface LoanApplication {
  id: string;
  reference: string;
  userId: string;
  productId: string;
  accountId: string;
  currency: CurrencyCode;
  requestedAmount: number;
  approvedAmount: number | null;
  annualInterestRate: number;
  termMonths: number;
  totalRepayment: number | null;
  outstandingAmount: number | null;
  purpose: string;
  status: 'pending' | 'rejected' | 'active' | 'repaid';
  decisionReason?: string;
  decidedAt?: string;
  disbursedAt?: string;
  createdAt: string;
  customerName?: string;
  customerEmail?: string;
  productName?: string;
}

export interface Beneficiary {
  id: string;
  displayName: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
  bankCode?: string;
  currency: CurrencyCode;
  type: 'internal' | 'external';
  createdAt: string;
}

export interface CustomerFavorite {
  id: string;
  user_id: string;
  account_id: string | null;
  beneficiary_id: string | null;
  label: string | null;
  created_at: string;
  account?: { id: string; account_number: string; currency: CurrencyCode; status: Account['status'] } | null;
  beneficiary?: {
    id: string; display_name: string; account_name: string; account_number_last4: string;
    bank_name: string; currency: CurrencyCode;
  } | null;
}

export interface TransferTemplate {
  id: string;
  user_id: string;
  name: string;
  beneficiary_id: string;
  source_account_id: string | null;
  amount: string | null;
  note: string | null;
  created_at: string;
  beneficiary?: {
    id: string; display_name: string; account_name: string; account_number_last4: string;
    bank_name: string; currency: CurrencyCode;
  } | null;
  sourceAccount?: { id: string; account_number: string; currency: CurrencyCode; status: Account['status'] } | null;
}

export interface BeneficiaryWhitelistRequest {
  id: string;
  user_id: string;
  beneficiary_id: string;
  status: 'pending' | 'approved' | 'rejected';
  decision_reason: string | null;
  reviewed_by: string | null;
  created_at: string;
  beneficiary?: {
    id: string; display_name: string; account_name: string; account_number_last4: string;
    bank_name: string; currency: CurrencyCode; beneficiary_type?: string;
  } | null;
  user?: Pick<User, 'id' | 'name' | 'email'>;
}

export interface ChequebookOrder {
  id: string;
  account_id: string;
  leaves: 25 | 50;
  delivery_branch: string;
  status: 'pending' | 'approved' | 'rejected' | 'processing' | 'fulfilled';
  decision_reason: string | null;
  created_at: string;
  account?: { id: string; account_number: string; currency: CurrencyCode };
  user?: Pick<User, 'id' | 'name' | 'email' | 'phone'>;
}

export interface ChequeStopRequest {
  id: string;
  account_id: string;
  cheque_number: string;
  payee: string | null;
  amount: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  decision_reason: string | null;
  created_at: string;
  account?: { id: string; account_number: string; currency: CurrencyCode };
  user?: Pick<User, 'id' | 'name' | 'email' | 'phone'>;
}

export interface AccountClosureRequest {
  id: string;
  accountId: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  decisionReason?: string;
  createdAt: string;
  decidedAt?: string;
}

/** Rates are published by bank staff. rateToUSD is null until a rate has been entered. */
export interface ExchangeRateItem {
  currency: CurrencyCode;
  name: string;
  symbol: string;
  flag: string;
  rateToUSD: number | null;
  inverseRate: number | null;
  change24h: number;
  sparkline: number[];
  updatedAt: string | null;
}

export interface PushNotification {
  id: string;
  title: string;
  message: string;
  type: 'transaction' | 'security' | 'system' | 'rate';
  timestamp: string;
  read: boolean;
  amount?: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string;
  ipAddress?: string;
  details?: string;
  severity: 'info' | 'warning' | 'critical';
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  sender: 'user' | 'agent';
  agentName?: string;
  message: string;
  timestamp: string;
}
