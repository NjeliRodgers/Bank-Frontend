import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, KeyRound, MailCheck, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { api } from '../services/api.js';
import {
  BankingCode,
  BankingCodeCustomer,
  BankingCodeDistribution,
  BankingCodePriceHistory,
  CurrencyCode,
} from '../types/index.js';

const PAGE_SIZE = 25;
const currencies: CurrencyCode[] = ['KES', 'USD', 'EUR', 'GBP', 'CAD', 'JPY', 'CNY', 'CHF', 'NZD', 'KRW'];

function formatDate(value: string): string {
  return new Date(value).toLocaleString();
}

function StatusPill({ status }: { status: 'queued' | 'sent' | 'failed' }) {
  const classes = status === 'sent'
    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
    : status === 'failed'
      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${classes}`}>{status}</span>;
}

export const AdminBankingCodesPanel: React.FC = () => {
  const { t } = useLanguage();
  const [codes, setCodes] = useState<BankingCode[]>([]);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0, issued: 0 });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [loadingCodes, setLoadingCodes] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedCode, setSelectedCode] = useState<BankingCode | null>(null);
  const [customers, setCustomers] = useState<BankingCodeCustomer[]>([]);
  const [customerTotal, setCustomerTotal] = useState(0);
  const [customerPage, setCustomerPage] = useState(1);
  const [customerSearchText, setCustomerSearchText] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<'all' | 'active' | 'frozen' | 'closed'>('all');
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<BankingCodeCustomer | null>(null);
  const [defaultMessage, setDefaultMessage] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [loadingEmailSettings, setLoadingEmailSettings] = useState(true);
  const [savingEmailSettings, setSavingEmailSettings] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [priceHistory, setPriceHistory] = useState<BankingCodePriceHistory[]>([]);
  const [showPriceHistory, setShowPriceHistory] = useState(false);
  const [distributions, setDistributions] = useState<BankingCodeDistribution[]>([]);
  const [distributionPage, setDistributionPage] = useState(1);
  const [distributionTotal, setDistributionTotal] = useState(0);
  const [distributionSearchText, setDistributionSearchText] = useState('');
  const [distributionSearch, setDistributionSearch] = useState('');
  const [loadingDistributions, setLoadingDistributions] = useState(false);
  const [retryingId, setRetryingId] = useState('');
  const [form, setForm] = useState({
    name: '',
    identifier: '',
    description: '',
    price: '',
    currency: 'KES' as CurrencyCode,
  });
  const [editForm, setEditForm] = useState({ name: '', identifier: '', description: '' });
  const [priceForm, setPriceForm] = useState({ price: '', currency: 'KES' as CurrencyCode });

  const loadCodes = useCallback(async () => {
    setLoadingCodes(true);
    const result = await api.getBankingCodes({
      page,
      pageSize: PAGE_SIZE,
      search,
      ...(statusFilter === 'all' ? {} : { status: statusFilter }),
    });
    setLoadingCodes(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError('');
    setCodes(result.codes);
    setTotal(result.total);
    setStats(result.stats);
    if (selectedCode) {
      const updated = result.codes.find((code) => code.id === selectedCode.id);
      if (updated && (
        updated.name !== selectedCode.name ||
        updated.identifier !== selectedCode.identifier ||
        updated.description !== selectedCode.description ||
        updated.price !== selectedCode.price ||
        updated.currency !== selectedCode.currency ||
        updated.isActive !== selectedCode.isActive ||
        updated.issuedCount !== selectedCode.issuedCount ||
        updated.updatedAt !== selectedCode.updatedAt
      )) setSelectedCode(updated);
    }
  }, [page, search, statusFilter, selectedCode]);

  const loadDistributions = useCallback(async () => {
    setLoadingDistributions(true);
    const result = await api.getBankingCodeDistributions(distributionPage, PAGE_SIZE, distributionSearch);
    setLoadingDistributions(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setDistributions(result.distributions);
    setDistributionTotal(result.total);
  }, [distributionPage, distributionSearch]);

  useEffect(() => { void loadCodes(); }, [loadCodes]);
  useEffect(() => { void loadDistributions(); }, [loadDistributions]);
  useEffect(() => {
    let cancelled = false;
    api.getBankingCodeEmailSettings().then((result) => {
      if (cancelled) return;
      setLoadingEmailSettings(false);
      if (result.error) {
        setError(result.error);
        return;
      }
      setDefaultMessage(result.defaultMessage);
      setEmailMessage(result.defaultMessage);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedCode) {
      setCustomers([]);
      setCustomerTotal(0);
      return;
    }
    let cancelled = false;
    setLoadingCustomers(true);
    api.getBankingCodeCustomers(
      selectedCode.id,
      customerSearch,
      customerPage,
      PAGE_SIZE,
      customerStatusFilter === 'all' ? undefined : customerStatusFilter
    ).then((result) => {
      if (cancelled) return;
      setLoadingCustomers(false);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError('');
      setCustomers(result.customers);
      setCustomerTotal(result.total);
    });
    return () => { cancelled = true; };
  }, [selectedCode?.id, customerSearch, customerPage, customerStatusFilter, selectedCode]);

  useEffect(() => {
    if (!selectedCode) return;
    setEditForm({ name: selectedCode.name, identifier: selectedCode.identifier, description: selectedCode.description });
    setPriceForm({ price: selectedCode.price, currency: selectedCode.currency });
    setSelectedCustomer(null);
    setConfirming(false);
    setShowPriceHistory(false);
  }, [selectedCode?.id]);

  const createCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setError('');
    setNotice('');
    const result = await api.createBankingCode(form);
    setCreating(false);
    if (result.error) {
      setError(String(result.error));
      return;
    }
    setForm({ name: '', identifier: '', description: '', price: '', currency: 'KES' });
    setNotice(t('Banking code created.'));
    setPage(1);
    if (page === 1) void loadCodes();
  };

  const saveEmailSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingEmailSettings(true);
    setError('');
    const result = await api.updateBankingCodeEmailSettings(defaultMessage.trim());
    setSavingEmailSettings(false);
    if (result.error) {
      setError(String(result.error));
      return;
    }
    const settings = result.settings as { defaultMessage?: unknown } | undefined;
    if (!settings || typeof settings.defaultMessage !== 'string') {
      setError(t('The bank server returned invalid code email settings.'));
      return;
    }
    setDefaultMessage(settings.defaultMessage);
    setEmailMessage(settings.defaultMessage);
    setNotice(t('Default email message saved.'));
  };

  const saveDetails = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedCode) return;
    setSaving(true);
    setError('');
    const result = await api.updateBankingCode(selectedCode.id, editForm);
    setSaving(false);
    if (result.error) {
      setError(String(result.error));
      return;
    }
    setNotice(t('Code details updated.'));
    setSelectedCode({ ...selectedCode, ...editForm });
    void loadCodes();
  };

  const savePrice = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedCode) return;
    setSaving(true);
    setError('');
    const result = await api.updateBankingCodePrice(selectedCode.id, priceForm.price, priceForm.currency);
    setSaving(false);
    if (result.error) {
      setError(String(result.error));
      return;
    }
    setSelectedCode({ ...selectedCode, price: priceForm.price, currency: priceForm.currency });
    setNotice(t('Code price updated.'));
    void loadCodes();
  };

  const toggleStatus = async () => {
    if (!selectedCode) return;
    setSaving(true);
    setError('');
    const result = await api.updateBankingCodeStatus(selectedCode.id, !selectedCode.isActive);
    setSaving(false);
    if (result.error) {
      setError(String(result.error));
      return;
    }
    setSelectedCode({ ...selectedCode, isActive: !selectedCode.isActive });
    setNotice(selectedCode.isActive ? t('Code deactivated.') : t('Code activated.'));
    void loadCodes();
  };

  const showHistory = async () => {
    if (!selectedCode) return;
    setError('');
    const result = await api.getBankingCodePriceHistory(selectedCode.id);
    if (result.error) {
      setError(result.error);
      return;
    }
    setPriceHistory(result.history);
    setShowPriceHistory(true);
  };

  const issueCode = async () => {
    if (!selectedCode || !selectedCustomer) return;
    setSending(true);
    setError('');
    const result = await api.issueBankingCode(selectedCode.id, {
      customerId: selectedCustomer.customerId,
      accountId: selectedCustomer.accountId,
      message: emailMessage.trim(),
    });
    setSending(false);
    if (result.error) {
      setError(String(result.error));
      setConfirming(false);
      return;
    }
    setNotice(t('Banking code issued and email queued for delivery.'));
    setSelectedCustomer(null);
    setEmailMessage(defaultMessage);
    setConfirming(false);
    void loadCodes();
    void loadDistributions();
  };

  const retryEmail = async (distributionId: string) => {
    setRetryingId(distributionId);
    setError('');
    const result = await api.retryBankingCodeEmail(distributionId);
    setRetryingId('');
    if (result.error) {
      setError(String(result.error));
      return;
    }
    setNotice(t('Email delivery retry queued.'));
    void loadDistributions();
  };

  const customerPages = Math.max(1, Math.ceil(customerTotal / PAGE_SIZE));
  const codePages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const distributionPages = Math.max(1, Math.ceil(distributionTotal / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <p role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
          <CheckCircle2 size={16} />{notice}
        </p>
      )}

      <section>
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-[#A32A29]/10 p-2.5 text-[#A32A29]"><KeyRound size={20} /></div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('Codes Management')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('Manage priced banking codes and customer distributions.')}</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            [t('Total codes'), stats.total],
            [t('Active codes'), stats.active],
            [t('Inactive codes'), stats.inactive],
            [t('Total issued'), stats.issued],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <form onSubmit={(event) => void saveEmailSettings(event)} className="space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('Default code email message')}</h3>
            <p className="mt-1 text-xs text-slate-500">{t('This saved message is used as the editable starting point for each distribution.')}</p>
          </div>
          <textarea required maxLength={1000} rows={3} disabled={loadingEmailSettings} value={defaultMessage} onChange={(event) => setDefaultMessage(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          <button disabled={loadingEmailSettings || savingEmailSettings || !defaultMessage.trim()} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold dark:border-slate-700 disabled:opacity-50">
            {savingEmailSettings ? t('Saving…') : t('Save default message')}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('Create banking code')}</h3>
          <p className="mt-1 text-xs text-slate-500">{t('Prices are versioned and captured with each customer issuance.')}</p>
        </div>
        <form onSubmit={(event) => void createCode(event)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('Code name')}
            <input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('Identifier')}
            <input required minLength={2} maxLength={64} pattern="[A-Za-z0-9][A-Za-z0-9_-]{1,63}" value={form.identifier} onChange={(event) => setForm({ ...form, identifier: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('Price')}
            <input required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('Currency')}
            <select value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value as CurrencyCode })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              {currencies.map((currency) => <option key={currency}>{currency}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2 xl:col-span-1">
            {t('Description')}
            <input required maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          </label>
          <div className="sm:col-span-2 xl:col-span-5">
            <button disabled={creating} className="rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">
              {creating ? t('Creating…') : t('Create code')}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('Banking codes')}</h3>
            <p className="mt-1 text-[11px] text-slate-500">{total} {t('codes')}</p>
          </div>
          <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchText.trim()); }} className="flex flex-wrap gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input aria-label={t('Search codes')} value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={t('Search codes')} className="w-full rounded-lg border border-slate-200 bg-transparent py-2 pl-8 pr-3 text-xs dark:border-slate-700 sm:w-48" />
            </div>
            <select aria-label={t('Filter by status')} value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value as typeof statusFilter); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="all">{t('All statuses')}</option><option value="active">{t('Active')}</option><option value="inactive">{t('Inactive')}</option>
            </select>
            <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">{t('Search')}</button>
          </form>
        </div>
        {loadingCodes ? (
          <p role="status" className="p-6 text-center text-xs text-slate-500">{t('Loading codes…')}</p>
        ) : codes.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">{t('No banking codes match this search.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">{t('Code')}</th><th className="px-4 py-3">{t('Identifier')}</th>
                  <th className="px-4 py-3">{t('Price')}</th><th className="px-4 py-3">{t('Status')}</th>
                  <th className="px-4 py-3">{t('Issued')}</th><th className="px-4 py-3">{t('Created')}</th><th className="px-4 py-3">{t('Updated')}</th>
                  <th className="px-4 py-3"><span className="sr-only">{t('Actions')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {codes.map((code) => (
                  <tr key={code.id} className={selectedCode?.id === code.id ? 'bg-rose-50/50 dark:bg-rose-950/10' : ''}>
                    <td className="px-4 py-3"><span className="block font-bold text-slate-900 dark:text-white">{code.name}</span><span className="mt-1 block max-w-xs truncate text-[10px] text-slate-500">{code.description}</span></td>
                    <td className="px-4 py-3 font-mono">{code.identifier}</td>
                    <td className="px-4 py-3 font-semibold">{code.currency} {code.price}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${code.isActive ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{code.isActive ? t('Active') : t('Inactive')}</span></td>
                    <td className="px-4 py-3">{code.issuedCount}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(code.createdAt)}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(code.updatedAt)}</td>
                    <td className="px-4 py-3"><button type="button" onClick={() => setSelectedCode(code)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-[#A32A29] dark:border-slate-700">{t('Manage')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <span className="text-[11px] text-slate-500">{t('Page')} {page} {t('of')} {codePages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1 || loadingCodes} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Previous')}</button>
            <button disabled={page >= codePages || loadingCodes} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Next')}</button>
          </div>
        </div>
      </section>

      {selectedCode && (
        <section className="space-y-4 rounded-2xl border border-[#A32A29]/20 bg-white p-5 shadow-sm dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#A32A29]">{t('Selected code')}</p>
              <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{selectedCode.name}</h3>
              <p className="mt-1 font-mono text-xs text-slate-500">{selectedCode.identifier} · {selectedCode.currency} {selectedCode.price}</p>
            </div>
            <button type="button" disabled={saving} onClick={() => void toggleStatus()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">
              {selectedCode.isActive ? t('Deactivate') : t('Activate')}
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <form onSubmit={(event) => void saveDetails(event)} className="space-y-3 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('Code details')}</h4>
              <label className="block text-[11px] font-semibold text-slate-500">{t('Name')}<input required maxLength={120} value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" /></label>
              <label className="block text-[11px] font-semibold text-slate-500">{t('Identifier')}<input required maxLength={64} pattern="[A-Za-z0-9][A-Za-z0-9_-]{1,63}" value={editForm.identifier} onChange={(event) => setEditForm({ ...editForm, identifier: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" /></label>
              <label className="block text-[11px] font-semibold text-slate-500">{t('Description')}<textarea required maxLength={2000} rows={3} value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" /></label>
              <button disabled={saving} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-slate-700">{t('Save details')}</button>
            </form>
            <div className="space-y-3 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
              <form onSubmit={(event) => void savePrice(event)} className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('Price management')}</h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-[11px] font-semibold text-slate-500">{t('Price')}<input required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={priceForm.price} onChange={(event) => setPriceForm({ ...priceForm, price: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" /></label>
                  <label className="text-[11px] font-semibold text-slate-500">{t('Currency')}<select value={priceForm.currency} onChange={(event) => setPriceForm({ ...priceForm, currency: event.target.value as CurrencyCode })} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button disabled={saving} className="rounded-lg bg-[#A32A29] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{t('Save price')}</button>
                  <button type="button" onClick={() => void showHistory()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">{t('Price history')}</button>
                </div>
              </form>
              {showPriceHistory && (
                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <h5 className="mb-2 text-[11px] font-bold">{t('Price history')}</h5>
                  {priceHistory.length ? priceHistory.map((entry) => (
                    <div key={entry.id} className="flex justify-between gap-3 py-1.5 text-[10px] text-slate-500">
                      <span>{entry.currency} {entry.price} · {entry.changedBy}</span><span>{formatDate(entry.changedAt)}</span>
                    </div>
                  )) : <p className="text-[10px] text-slate-500">{t('No price changes recorded.')}</p>}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div><h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('Select a customer account')}</h4><p className="mt-1 text-[10px] text-slate-500">{t('Search by customer name, email or account number.')}</p></div>
              <form onSubmit={(event) => { event.preventDefault(); setCustomerPage(1); setCustomerSearch(customerSearchText.trim()); }} className="flex gap-2">
                <input aria-label={t('Search customers')} value={customerSearchText} onChange={(event) => setCustomerSearchText(event.target.value)} placeholder={t('Search customers')} className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
                <select aria-label={t('Filter accounts by status')} value={customerStatusFilter} onChange={(event) => { setCustomerPage(1); setCustomerStatusFilter(event.target.value as typeof customerStatusFilter); }} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <option value="all">{t('All account statuses')}</option><option value="active">{t('Active')}</option><option value="frozen">{t('Frozen')}</option><option value="closed">{t('Closed')}</option>
                </select>
                <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">{t('Search')}</button>
              </form>
            </div>
            {loadingCustomers ? <p role="status" className="py-5 text-center text-xs text-slate-500">{t('Loading customers…')}</p> : customers.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">{t('No registered customer accounts match this search.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-2 py-2">{t('Customer')}</th><th className="px-2 py-2">{t('Account number')}</th><th className="px-2 py-2">{t('Account type')}</th><th className="px-2 py-2">{t('Account status')}</th><th className="px-2 py-2">{t('Currency')}</th><th className="px-2 py-2">{t('Select')}</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {customers.map((customer) => (
                      <tr key={customer.accountId}>
                        <td className="px-2 py-3"><span className="block font-semibold text-slate-900 dark:text-white">{customer.name}</span><span className="text-[10px] text-slate-500">{customer.email}</span></td>
                        <td className="px-2 py-3 font-mono">{customer.accountNumber}</td><td className="px-2 py-3">{customer.accountType}</td><td className="px-2 py-3">{customer.accountStatus}</td><td className="px-2 py-3">{customer.currency}</td>
                        <td className="px-2 py-3"><button type="button" disabled={!selectedCode.isActive || customer.accountStatus !== 'active'} onClick={() => { setSelectedCustomer(customer); setEmailMessage(defaultMessage); setConfirming(false); }} className={`rounded-lg px-3 py-1.5 text-[10px] font-bold ${selectedCustomer?.accountId === customer.accountId ? 'bg-emerald-600 text-white' : 'border border-slate-200 dark:border-slate-700'} disabled:opacity-40`}>{selectedCustomer?.accountId === customer.accountId ? t('Selected') : t('Select')}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
              <span>{t('Page')} {customerPage} {t('of')} {customerPages} · {customerTotal} {t('accounts')}</span>
              <div className="flex gap-2"><button disabled={customerPage <= 1 || loadingCustomers} onClick={() => setCustomerPage((value) => value - 1)} className="rounded border border-slate-200 px-2 py-1 disabled:opacity-40 dark:border-slate-700">{t('Previous')}</button><button disabled={customerPage >= customerPages || loadingCustomers} onClick={() => setCustomerPage((value) => value + 1)} className="rounded border border-slate-200 px-2 py-1 disabled:opacity-40 dark:border-slate-700">{t('Next')}</button></div>
            </div>
          </div>

          {selectedCustomer && (
            <div className="rounded-xl border border-[#A32A29]/20 bg-slate-50 p-4 dark:bg-slate-800/50">
              <div className="flex items-center gap-2"><ShieldCheck size={16} className="text-[#A32A29]" /><h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('Confirm code distribution')}</h4></div>
              <div className="mt-3 grid gap-3 text-[11px] sm:grid-cols-2">
                <p><span className="text-slate-500">{t('Code')}:</span> <b>{selectedCode.name} ({selectedCode.identifier})</b></p>
                <p><span className="text-slate-500">{t('Description')}:</span> {selectedCode.description}</p>
                <p><span className="text-slate-500">{t('Customer')}:</span> {selectedCustomer.name}</p>
                <p><span className="text-slate-500">{t('Account')}:</span> {selectedCustomer.accountNumber} · {selectedCustomer.accountType} · {selectedCustomer.accountStatus}</p>
                <p><span className="text-slate-500">{t('Email')}:</span> {selectedCustomer.email}</p>
                <p><span className="text-slate-500">{t('Price')}:</span> {selectedCode.currency} {selectedCode.price}</p>
              </div>
              <label className="mt-3 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">{t('Message from administrator')}
                <textarea maxLength={1000} rows={3} value={emailMessage} onChange={(event) => setEmailMessage(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
              </label>
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500"><MailCheck size={13} />{t('Email preview')}</p>
                <p className="text-xs font-bold">{t('Your banking code has been issued')}</p>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{t('Hello')} {selectedCustomer.name}, {emailMessage}</p>
                <p className="mt-2 text-[10px] text-slate-500">Global Bank · {selectedCode.name} · {selectedCode.identifier} · {selectedCode.currency} {selectedCode.price} · {selectedCustomer.accountNumber} · {t('Reference assigned after issuance')}</p>
              </div>
              {confirming ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={sending || loadingEmailSettings || !emailMessage.trim()} onClick={() => void issueCode()} className="rounded-lg bg-[#A32A29] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{sending ? t('Sending…') : t('Confirm and send code')}</button>
                  <button type="button" disabled={sending} onClick={() => setConfirming(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold dark:border-slate-600">{t('Back')}</button>
                </div>
              ) : (
                <button type="button" disabled={!emailMessage.trim()} onClick={() => setConfirming(true)} className="mt-3 rounded-lg bg-[#A32A29] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{t('Review and send')}</button>
              )}
            </div>
          )}
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div><h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('Distribution history')}</h3><p className="mt-1 text-[11px] text-slate-500">{distributionTotal} {t('issued codes')}</p></div>
          <form onSubmit={(event) => { event.preventDefault(); setDistributionPage(1); setDistributionSearch(distributionSearchText.trim()); }} className="flex gap-2">
            <input aria-label={t('Search distribution history')} value={distributionSearchText} onChange={(event) => setDistributionSearchText(event.target.value)} placeholder={t('Search history')} className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
            <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">{t('Search')}</button>
          </form>
        </div>
        {loadingDistributions ? <p role="status" className="p-6 text-center text-xs text-slate-500">{t('Loading distribution history…')}</p> : distributions.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">{t('No banking codes have been issued yet.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-800/60"><tr><th className="px-4 py-3">{t('Customer')}</th><th className="px-4 py-3">{t('Account')}</th><th className="px-4 py-3">{t('Code')}</th><th className="px-4 py-3">{t('Price at issue')}</th><th className="px-4 py-3">{t('Reference')}</th><th className="px-4 py-3">{t('Issued')}</th><th className="px-4 py-3">{t('Email')}</th><th className="px-4 py-3">{t('Issuer')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {distributions.map((distribution) => (
                  <tr key={distribution.id}>
                    <td className="px-4 py-3"><span className="block font-semibold">{distribution.customerName}</span><span className="text-[10px] text-slate-500">{distribution.customerEmail}</span></td>
                    <td className="px-4 py-3">{distribution.accountNumber}<span className="block text-[10px] text-slate-500">{distribution.accountType} · {distribution.accountStatus}</span></td>
                    <td className="px-4 py-3">{distribution.codeName}<span className="block font-mono text-[10px] text-slate-500">{distribution.codeIdentifier}</span></td>
                    <td className="px-4 py-3 font-semibold">{distribution.currency} {distribution.price}</td>
                    <td className="px-4 py-3 font-mono text-[10px]">{distribution.reference}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(distribution.issuedAt)}</td>
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><StatusPill status={distribution.emailStatus} />{distribution.emailStatus === 'failed' && <button type="button" title={distribution.emailError ?? t('Retry email')} aria-label={t('Retry email')} disabled={retryingId === distribution.id} onClick={() => void retryEmail(distribution.id)} className="rounded p-1 text-[#A32A29] disabled:opacity-50"><RefreshCw size={13} className={retryingId === distribution.id ? 'animate-spin' : ''} /></button>}</div>{distribution.emailError && <span className="mt-1 block max-w-[130px] truncate text-[9px] text-rose-600" title={distribution.emailError}>{distribution.emailError}</span>}</td>
                    <td className="px-4 py-3">{distribution.issuedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <span className="flex items-center gap-1.5 text-[11px] text-slate-500"><Clock3 size={13} />{t('Page')} {distributionPage} {t('of')} {distributionPages}</span>
          <div className="flex gap-2"><button disabled={distributionPage <= 1 || loadingDistributions} onClick={() => setDistributionPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Previous')}</button><button disabled={distributionPage >= distributionPages || loadingDistributions} onClick={() => setDistributionPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Next')}</button></div>
        </div>
      </section>
    </div>
  );
};
