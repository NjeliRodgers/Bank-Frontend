import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Building2, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { Account, AccountApplication, AccountProduct, AccountProductField } from '../types/index.js';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { PaginationControls } from '../components/PaginationControls.js';
import { PaystackModal } from '../components/PaystackModal.js';
import { FrozenBadge } from '../components/AccountStatusBadge.js';

interface AccountOpeningPageProps {
  accounts: Account[];
  hasActiveAccount?: boolean;
  onNavigate: (view: 'landing' | 'banking' | 'admin' | 'business' | 'personal') => void;
}

const statusLabels: Record<AccountApplication['status'], string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under review',
  additional_information_required: 'Additional information required',
  approved: 'Approved',
  rejected: 'Rejected',
  account_opened: 'Account opened — activation pending',
  active: 'Active',
  suspended: 'Suspended',
  closed: 'Closed',
};

const moneyLabel = (value: string | null, currency: string) =>
  value === null ? 'Not configured by the bank' : `${currency} ${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const APPLICATION_PAGE_SIZE = 25;

export const AccountOpeningPage: React.FC<AccountOpeningPageProps> = ({ accounts, hasActiveAccount = false, onNavigate }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [products, setProducts] = useState<AccountProduct[]>([]);
  const [applications, setApplications] = useState<AccountApplication[]>([]);
  const [applicationTotal, setApplicationTotal] = useState(0);
  const [applicationPage, setApplicationPage] = useState(1);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [details, setDetails] = useState<Record<string, string | boolean>>({});
  const [documentFiles, setDocumentFiles] = useState<Record<string, File>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showCatalog, setShowCatalog] = useState(hasActiveAccount);
  const [depositOpen, setDepositOpen] = useState(false);

  const selectedProduct = products.find((product) => product.id === selectedProductId) ?? null;
  const activationAccounts = accounts.filter(
    (account) => account.status === 'frozen' && account.frozenReason === 'awaiting_first_deposit'
  );
  const heldAccounts = accounts.filter(
    (account) => account.status === 'frozen' && account.frozenReason !== 'awaiting_first_deposit'
  );
  const editableApplication = applications.find(
    (application) =>
      application.product_id === selectedProductId &&
      ['draft', 'additional_information_required'].includes(application.status)
  );
  const productCategories = useMemo(() => [
    { id: 'personal', title: 'Personal / individual banking', description: 'Accounts for individuals, families, students, and personal financial needs.' },
    { id: 'business', title: 'Business / commercial banking', description: 'Accounts for sole proprietors, partnerships, companies, and commercial operations.' },
    { id: 'institutional', title: 'Institutional / organization accounts', description: 'Accounts for registered organizations, public institutions, and member-based groups.' },
    { id: 'specialized', title: 'Specialized banking accounts', description: 'Purpose-specific accounts subject to the bank’s product, eligibility, and compliance rules.' },
  ] as const, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([api.getAccountProducts(), api.getAccountApplications(applicationPage, APPLICATION_PAGE_SIZE)])
      .then(([availableProducts, customerApplications]) => {
        if (cancelled) return;
        setProducts(availableProducts);
        setApplications(customerApplications.applications);
        setApplicationTotal(customerApplications.total);
        const pageCount = Math.max(1, Math.ceil(customerApplications.total / APPLICATION_PAGE_SIZE));
        if (applicationPage > pageCount) setApplicationPage(pageCount);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not load account-opening information.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applicationPage]);

  const selectProduct = (product: AccountProduct) => {
    setSelectedProductId(product.id);
    setDocumentFiles({});
    setNotice('');
    setError('');
    const existing = applications.find(
      (application) =>
        application.product_id === product.id &&
        ['draft', 'additional_information_required'].includes(application.status)
    );
    setDetails(existing?.details ?? {
      legalName: user?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      currency: 'KES',
    });
  };

  const saveApplication = async (submit: boolean) => {
    if (!selectedProduct) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const currency = typeof details.currency === 'string' ? details.currency : '';
      const payload = { currency, details };
      const saved = editableApplication
        ? await api.updateAccountApplication(editableApplication.id, payload)
        : await api.createAccountApplication({ productId: selectedProduct.id, ...payload });
      if (saved.error || !saved.application) {
        setError(saved.error ?? 'The application could not be saved.');
        return;
      }

      let application = saved.application as AccountApplication;
      setApplicationPage(1);
      setApplications((current) => [application, ...current.filter((item) => item.id !== application.id)]);
      if (submit) {
        const alreadyUploaded = new Set(
          editableApplication?.documents?.filter((document) => document.status === 'uploaded').map((document) => document.document_type) ?? []
        );
        for (const documentType of selectedProduct.requirements.documents) {
          const file = documentFiles[documentType];
          if (alreadyUploaded.has(documentType) && !file) continue;
          if (!file) {
            setError(`Choose the required document: ${documentType}`);
            return;
          }
          const uploaded = await api.uploadAccountApplicationDocument(application.id, documentType, file);
          if (uploaded.error) {
            setError(uploaded.error);
            return;
          }
        }
        if (selectedProduct.requirements.documents.length) {
          const refreshed = await api.getAccountApplications(1, APPLICATION_PAGE_SIZE);
          setApplications(refreshed.applications);
          setApplicationTotal(refreshed.total);
        }
        const result = await api.submitAccountApplication(application.id);
        if (result.error || !result.application) {
          setError(result.error ?? 'The draft was saved, but it could not be submitted.');
          return;
        }
        application = result.application as AccountApplication;
        if (selectedProduct.requirements.documents.length) {
          const refreshed = await api.getAccountApplications(1, APPLICATION_PAGE_SIZE);
          setApplications(refreshed.applications);
          setApplicationTotal(refreshed.total);
        }
      }
      setApplications((current) => [application, ...current.filter((item) => item.id !== application.id)]);
      setNotice(submit ? 'Your account application was submitted for bank review.' : 'Your application draft was saved.');
      if (submit) {
        setSelectedProductId('');
        setDocumentFiles({});
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The application could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const setFieldValue = (field: AccountProductField, value: string | boolean) => {
    setDetails((current) => ({ ...current, [field.key]: value }));
  };

  const renderField = (field: AccountProductField) => {
    const value = details[field.key];
    const commonClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#A32A29] focus:ring-2 focus:ring-[#A32A29]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white';
    const label = (
      <label htmlFor={`application-${field.key}`} className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
        {t(field.label)}{field.required && <span className="text-[#A32A29]"> *</span>}
      </label>
    );
    const helpText = field.helpText?.trim()
      ? <p id={`application-${field.key}-help`} className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{t(field.helpText)}</p>
      : null;
    if (field.type === 'checkbox') {
      return (
        <label key={field.key} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-xs leading-5 text-slate-700 dark:border-slate-700 dark:text-slate-300">
          <input
            id={`application-${field.key}`}
            type="checkbox"
            checked={value === true}
            onChange={(event) => setFieldValue(field, event.target.checked)}
            required={field.required}
            className="mt-1 accent-[#A32A29]"
          />
          <span>
            <span>{t(field.label)}</span>
            {helpText}
          </span>
        </label>
      );
    }
    if (field.type === 'select') {
      return (
        <div key={field.key}>
          {label}
          <select
            id={`application-${field.key}`}
            value={typeof value === 'string' ? value : ''}
            required={field.required}
            aria-describedby={helpText ? `application-${field.key}-help` : undefined}
            onChange={(event) => setFieldValue(field, event.target.value)}
            className={commonClass}
          >
            <option value="">{t('Select…')}</option>
            {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          {helpText}
        </div>
      );
    }
    if (field.type === 'textarea') {
      return (
        <div key={field.key}>
          {label}
          <textarea
            id={`application-${field.key}`}
            value={typeof value === 'string' ? value : ''}
            required={field.required}
            maxLength={2000}
            aria-describedby={helpText ? `application-${field.key}-help` : undefined}
            onChange={(event) => setFieldValue(field, event.target.value)}
            className={`${commonClass} min-h-24`}
          />
          {helpText}
        </div>
      );
    }
    return (
      <div key={field.key}>
        {label}
        <input
          id={`application-${field.key}`}
          type={field.type}
          value={typeof value === 'string' ? value : ''}
          required={field.required}
          min={field.type === 'number' ? '0' : undefined}
          step={field.type === 'number' ? '0.01' : undefined}
          maxLength={field.type === 'text' || field.type === 'email' || field.type === 'tel' ? 200 : undefined}
          aria-describedby={helpText ? `application-${field.key}-help` : undefined}
          onChange={(event) => setFieldValue(field, event.target.value)}
          className={commonClass}
        />
        {helpText}
      </div>
    );
  };

  return (
    <div className="min-h-[70vh] bg-slate-50 px-4 py-10 dark:bg-slate-950 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {!hasActiveAccount && !showCatalog ? (
          <section className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A32A29]">{t('Welcome to Global Bank')}</p>
            <h1 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{t('Welcome')}{user?.name ? `, ${user.name}` : ''}</h1>
            {activationAccounts.length > 0 ? (
              <section className="mt-5 space-y-4" aria-labelledby="activation-heading">
                <div>
                  <h2 id="activation-heading" className="text-lg font-bold text-slate-900 dark:text-white">
                    {t('Fund Your Account to Activate It')}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {t('Your account is ready for its first deposit. It will activate after the required minimum is met.')}
                  </p>
                </div>
                {activationAccounts.map((account) => {
                  const minimum = account.minimumOpeningDeposit === null || account.minimumOpeningDeposit === undefined
                    ? null
                    : Number(account.minimumOpeningDeposit);
                  const remaining = minimum === null ? null : Math.max(0, minimum - account.balance);
                  return (
                    <article key={account.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                      <p className="text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
                        {t(account.productName ?? account.accountType)} · {account.currency}
                      </p>
                      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div><dt className="text-slate-500">{t('Account number')}</dt><dd className="font-mono font-bold text-slate-900 dark:text-white">{account.accountNumber}</dd></div>
                        <div><dt className="text-slate-500">{t('Current balance')}</dt><dd className="font-bold text-slate-900 dark:text-white">{account.currency} {account.balance.toFixed(2)}</dd></div>
                        <div><dt className="text-slate-500">{t('Minimum opening deposit')}</dt><dd className="font-semibold text-slate-900 dark:text-white">{minimum === null ? t('No minimum opening deposit has been configured.') : `${account.currency} ${minimum.toFixed(2)}`}</dd></div>
                        <div><dt className="text-slate-500">{t('Additional amount needed')}</dt><dd className="font-semibold text-slate-900 dark:text-white">{remaining === null ? t('A successful first deposit is required to activate this account.') : `${account.currency} ${remaining.toFixed(2)}`}</dd></div>
                      </dl>
                      <ol className="mt-4 grid gap-2 text-[11px] sm:grid-cols-3">
                        <li className="rounded-lg bg-white/70 p-2 text-slate-700 dark:bg-slate-900/60 dark:text-slate-300">1. {t('Application submitted')}</li>
                        <li className="rounded-lg bg-white/70 p-2 text-slate-700 dark:bg-slate-900/60 dark:text-slate-300">2. {t('Application approved and account opened')}</li>
                        <li className="rounded-lg bg-white/70 p-2 font-semibold text-slate-900 dark:bg-slate-900/60 dark:text-white">3. {t('First deposit completed and account activated')}</li>
                      </ol>
                    </article>
                  );
                })}
                <button type="button" onClick={() => setDepositOpen(true)} className="inline-flex w-full items-center justify-center rounded-xl bg-[#A32A29] px-5 py-3 text-sm font-bold text-white hover:bg-[#881f1e]">
                  {t('Fund account')}
                </button>
              </section>
            ) : (
              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{t('You do not have an active bank account yet. Choose an account product to apply. Your banking dashboard will become available after the bank opens and activates your account.')}</p>
            )}
            {heldAccounts.length > 0 && (
              <section className="mt-5 space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30" aria-labelledby="account-hold-heading">
                <div>
                  <h2 id="account-hold-heading" className="text-sm font-bold text-amber-950 dark:text-amber-100">{t('One or more accounts are on hold')}</h2>
                  <p className="mt-1 text-xs leading-5 text-amber-900 dark:text-amber-200">{t('Contact customer support before attempting account activity.')}</p>
                </div>
                {heldAccounts.map((account) => (
                  <article key={account.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/70 p-3 dark:bg-slate-900/60">
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-900 dark:text-white">{account.accountNumber}</p>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{account.currency} {account.balance.toFixed(2)}</p>
                    </div>
                    <FrozenBadge reason={account.frozenReason} />
                  </article>
                ))}
              </section>
            )}
            {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
            {loading ? (
              <p className="mt-5 flex items-center text-xs text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('Checking your account application status…')}</p>
            ) : applications.length > 0 ? (
              <div className="mt-6 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('Application status')}</h2>
                {applications.map((application) => (
                  <article key={application.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{t(application.product?.name ?? application.product_id)}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{t(statusLabels[application.status])}{application.decision_reason ? ` · ${application.decision_reason}` : ''}</p>
                    </div>
                    {['draft', 'additional_information_required'].includes(application.status) && products.some((product) => product.id === application.product_id) && (
                      <button type="button" onClick={() => {
                        const product = products.find((item) => item.id === application.product_id);
                        if (product) selectProduct(product);
                        setShowCatalog(true);
                      }} className="text-xs font-bold text-[#A32A29]">{t('Continue application')}</button>
                    )}
                  </article>
                ))}
                <PaginationControls page={applicationPage} pageSize={APPLICATION_PAGE_SIZE} total={applicationTotal} onPageChange={setApplicationPage} />
              </div>
            ) : null}
            <button type="button" disabled={loading || products.length === 0} onClick={() => setShowCatalog(true)} className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#A32A29] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
              {t('Open a Bank Account')} <ArrowRight className="h-4 w-4" />
            </button>
            {products.length === 0 && !loading && <p className="mt-3 text-center text-xs text-slate-500">{t('No account products are currently available. Contact customer support.')}</p>}
          </section>
        ) : (
          <>
        <div className="mb-8 rounded-3xl bg-gradient-to-br from-[#7d1d1c] to-[#a32a29] p-6 text-white shadow-xl sm:p-9">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-white/15 p-3"><ShieldCheck className="h-7 w-7" /></div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-100">{t('Welcome to Global Bank')}</p>
              <h1 className="mt-2 text-2xl font-black sm:text-3xl">{t(hasActiveAccount ? 'Apply for another bank account' : 'Open your first bank account')}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-rose-100">
                {t(hasActiveAccount
                  ? 'Choose a product and submit an application. Every new account is reviewed and activated by the bank before it can be used.'
                  : 'Complete an application to begin. Banking balances and transactions remain unavailable until the bank reviews, opens, and activates an account.')}
              </p>
            </div>
            <PaystackModal isOpen={depositOpen} onClose={() => setDepositOpen(false)} />
          </div>
        </div>

        {!loading && accounts.some((account) => account.status !== 'active') && (
          <section className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
            <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200">{t('Your existing account access is not active')}</h2>
            <div className="mt-3 space-y-2">
              {accounts.filter((account) => account.status !== 'active').map((account) => (
                <p key={account.id} className="text-xs text-amber-800 dark:text-amber-300">
                  {t(account.productName ?? account.accountType)} · {account.currency} · {t(account.status)}
                </p>
              ))}
            </div>
            <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">{t('Contact customer support if you believe an account should already be active.')}</p>
          </section>
        )}

        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" /> {notice}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16 text-sm text-slate-500"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> {t('Loading account products…')}</div>
        ) : (
          <>
            {applications.length > 0 && (
              <section className="mb-8">
                <h2 className="mb-3 text-lg font-bold text-slate-900 dark:text-white">{t('Application status')}</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {applications.map((application) => (
                    <article key={application.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t(application.product?.name ?? application.product_id)}</h3>
                          <p className="mt-1 text-[11px] text-slate-500">{application.currency} · {new Date(application.created_at).toLocaleDateString()}</p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {t(statusLabels[application.status])}
                        </span>
                      </div>
                      {application.decision_reason && <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{application.decision_reason}</p>}
                      {['draft', 'additional_information_required'].includes(application.status) && products.some((product) => product.id === application.product_id) && (
                        <button onClick={() => {
                          const product = products.find((item) => item.id === application.product_id);
                          if (product) selectProduct(product);
                        }} className="mt-3 text-xs font-bold text-[#A32A29]">
                          {t('Continue application')} <ArrowRight className="inline h-3.5 w-3.5" />
                        </button>
                      )}
                    </article>
                  ))}
                </div>
                <PaginationControls page={applicationPage} pageSize={APPLICATION_PAGE_SIZE} total={applicationTotal} onPageChange={setApplicationPage} />
              </section>
            )}

            {selectedProduct ? (
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                <button onClick={() => setSelectedProductId('')} className="mb-5 inline-flex items-center gap-1 text-xs font-bold text-slate-500">
                  <ArrowLeft className="h-4 w-4" /> {t('Choose a different account')}
                </button>
                <div className="mb-6">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32A29]">{selectedProduct.category} account</p>
                  <h2 className="mt-1 text-xl font-black text-slate-900 dark:text-white">{t(selectedProduct.name)}</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{t(selectedProduct.description)}</p>
                  <p className="mt-2 text-xs text-slate-500">{t(selectedProduct.eligibility ?? 'Eligibility subject to bank review.')}</p>
                  <div className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:grid-cols-3">
                    <p>{t('Minimum opening deposit')}: {moneyLabel(selectedProduct.minimum_opening_deposit, typeof details.currency === 'string' ? details.currency : '—')}</p>
                    <p>{t('Monthly fee')}: {moneyLabel(selectedProduct.monthly_fee, typeof details.currency === 'string' ? details.currency : '—')}</p>
                    <p>{t('Daily transfer limit')}: {moneyLabel(selectedProduct.daily_transfer_limit, typeof details.currency === 'string' ? details.currency : '—')}</p>
                  </div>
                </div>

                {selectedProduct.requirements.documents.length > 0 && (
                  <section className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                    <h3 className="text-xs font-bold text-slate-800 dark:text-white">{t('Required supporting documents')}</h3>
                    <p className="mt-1 text-[11px] text-slate-500">{t('PDF, JPEG, or PNG files up to 10 MB. Files are stored privately and are only available to authorized bank staff.')}</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {selectedProduct.requirements.documents.map((documentType, index) => {
                        const existingDocuments = editableApplication?.documents?.filter(
                          (document) => document.document_type === documentType && document.status === 'uploaded'
                        ) ?? [];
                        const selectedFile = documentFiles[documentType];
                        return (
                          <label key={documentType} htmlFor={`application-document-${index}`} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">{t(documentType)} <span className="text-[#A32A29]">*</span></span>
                            {existingDocuments.map((document) => (
                              <span key={document.id} className="mt-2 block text-[10px] text-emerald-700 dark:text-emerald-300">
                                Uploaded: {document.original_name}
                              </span>
                            ))}
                            <input
                              id={`application-document-${index}`}
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                              disabled={saving}
                              onChange={(event) => {
                                const file = event.currentTarget.files?.[0];
                                if (file && (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
                                  setError('Choose a PDF, JPEG, or PNG file no larger than 10 MB.');
                                  event.currentTarget.value = '';
                                  return;
                                }
                                setDocumentFiles((current) => {
                                  const next = { ...current };
                                  if (file) next[documentType] = file;
                                  else delete next[documentType];
                                  return next;
                                });
                              }}
                              className="mt-2 block w-full text-[11px] text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-[11px] file:font-semibold dark:file:bg-slate-800 dark:file:text-slate-200"
                            />
                            {selectedFile && <span className="mt-1 block text-[10px] text-slate-500">{selectedFile.name} · {(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>}
                          </label>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-[10px] text-slate-500">{t('Files upload when you submit the application. Saving a draft does not upload files.')}</p>
                  </section>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  {selectedProduct.requirements.fields.map(renderField)}
                </div>
                <div className="mt-6 flex flex-wrap justify-end gap-3">
                  <button disabled={saving} onClick={() => void saveApplication(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">
                    {t('Save draft')}
                  </button>
                  <button
                    disabled={saving}
                    onClick={() => void saveApplication(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                    {t('Submit for review')}
                  </button>
                </div>
              </section>
            ) : (
              <div className="space-y-8">
                {productCategories.map((category) => (
                  <section key={category.id}>
                    <div className="mb-3 flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-[#A32A29]" />
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t(category.title)}</h2>
                    </div>
                    <p className="mb-3 text-xs text-slate-500">{t(category.description)}</p>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {products.filter((product) => product.category === category.id && product.enabled !== false).map((product) => (
                        <article key={product.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t(product.name)}</h3>
                          <p className="mt-2 flex-1 text-xs leading-5 text-slate-500">{t(product.description)}</p>
                          <p className="mt-3 text-[10px] text-slate-500">{t('Minimum deposit')}: {moneyLabel(product.minimum_opening_deposit, 'KES')}</p>
                          <button onClick={() => selectProduct(product)} className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#A32A29] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#881f1e]">
                            {t('Apply for account')} <ArrowRight className="h-4 w-4" />
                          </button>
                        </article>
                      ))}
                      {products.every((product) => product.category !== category.id) && (
                        <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">{t('No products in this category are currently configured by the bank.')}</p>
                      )}
                    </div>
                    {products.some((product) => product.category === category.id && product.enabled === false) && (
                      <details className="mt-3 rounded-2xl border border-dashed border-slate-300 p-3 dark:border-slate-700">
                        <summary className="cursor-pointer text-xs font-bold text-slate-600 dark:text-slate-300">
                          {t('Coming soon')} ({products.filter((product) => product.category === category.id && product.enabled === false).length})
                        </summary>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {products.filter((product) => product.category === category.id && product.enabled === false).map((product) => (
                            <span key={product.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {t(product.name)}
                            </span>
                          ))}
                        </div>
                      </details>
                    )}
                  </section>
                ))}
                {products.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">{t('No account products are currently available. Contact customer support.')}</p>}
              </div>
            )}
          </>
        )}
          </>
        )}
      </div>
    </div>
  );
};
