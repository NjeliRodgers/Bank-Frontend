import React, { useCallback, useEffect, useState } from 'react';
import { AdminRewardCode, CurrencyCode, EligibleRewardCustomer } from '../types/index.js';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';

const currencies: CurrencyCode[] = ['KES', 'USD', 'EUR', 'GBP', 'CAD', 'JPY', 'CNY', 'CHF', 'NZD', 'KRW'];
const PAGE_SIZE = 25;

const SendRewardPanel: React.FC<{ code: AdminRewardCode; onClose: () => void; onSent: () => void }> = ({ code, onClose, onSent }) => {
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<EligibleRewardCustomer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sentNames, setSentNames] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.getEligibleRewardCustomers(code.id, query, page, PAGE_SIZE).then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError('');
      setCustomers(result.customers);
      setTotal(result.total);
    });
    return () => {
      cancelled = true;
    };
  }, [code.id, query, page]);

  const selectedIds = Object.keys(selected);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const send = async () => {
    setSending(true);
    setError('');
    const result = await api.sendRewardGrants(code.id, selectedIds);
    setSending(false);
    if (result.error) {
      setError(String(result.error));
      setConfirming(false);
      return;
    }
    setSentNames(selectedIds.map((id) => selected[id]));
    setSelected({});
    setConfirming(false);
    onSent();
  };

  return (
    <section aria-label={t('Send reward to customers')} className="rounded-2xl border-2 border-[#A32A29]/30 bg-white p-5 dark:bg-slate-900">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('Send reward to customers')}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {code.label} · {code.currency} {code.amount}
            {code.expiresAt ? ` · ${t('Expires')} ${new Date(code.expiresAt).toLocaleString()}` : ''}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">{t('Only active customers with an active account in this currency are listed.')}</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold dark:border-slate-700">{t('Close')}</button>
      </div>

      {sentNames.length > 0 && (
        <p role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
          {t('Reward sent to')}: {sentNames.join(', ')}
        </p>
      )}
      {error && <p role="alert" className="mb-3 text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="mb-3 flex gap-2">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              setPage(1);
              setQuery(search);
            }
          }}
          placeholder={t('Search by name or email')}
          className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700"
        />
        <button type="button" onClick={() => { setPage(1); setQuery(search); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">{t('Search')}</button>
      </div>

      {loading ? (
        <p role="status" className="py-6 text-center text-xs text-slate-500">{t('Loading eligible customers…')}</p>
      ) : customers.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">{t('No customers with an active account are eligible for this code.')}</p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
          {customers.map((customer) => (
            <li key={customer.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                <input
                  type="checkbox"
                  checked={customer.id in selected}
                  onChange={(event) => {
                    setSelected((current) => {
                      const next = { ...current };
                      if (event.target.checked) next[customer.id] = customer.name;
                      else delete next[customer.id];
                      return next;
                    });
                  }}
                  className="accent-[#A32A29]"
                />
                <span className="flex-1">
                  <span className="block text-xs font-bold text-slate-900 dark:text-white">{customer.name}</span>
                  <span className="block text-[11px] text-slate-500">{customer.email}</span>
                </span>
                <span className="text-[10px] text-slate-400">{customer.activeAccountsInCurrency} {t('active account(s)')}</span>
              </label>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-between">
        <span className="text-[11px] text-slate-500">{t('Page')} {page} {t('of')} {totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Previous')}</button>
          <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Next')}</button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
          <p className="text-xs font-bold text-slate-900 dark:text-white">
            {t('Send')} {code.label} ({code.currency} {code.amount}) {t('to')} {selectedIds.length} {t('customer(s)')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {t('Total value')}: {code.currency} {(Number(code.amount) * selectedIds.length).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          {confirming ? (
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={sending} onClick={() => void send()} className="rounded-xl bg-[#A32A29] px-4 py-2 text-xs font-bold text-white hover:bg-[#881f1e] disabled:opacity-50">
                {sending ? t('Sending…') : t('Confirm and send')}
              </button>
              <button type="button" disabled={sending} onClick={() => setConfirming(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold dark:border-slate-600">{t('Back')}</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="mt-3 rounded-xl bg-[#A32A29] px-4 py-2 text-xs font-bold text-white hover:bg-[#881f1e]">
              {t('Review and send')}
            </button>
          )}
        </div>
      )}
    </section>
  );
};

export const AdminRewardCodesPanel: React.FC = () => {
  const { t } = useLanguage();
  const [codes, setCodes] = useState<AdminRewardCode[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [expiresAt, setExpiresAt] = useState('');
  const [createdCode, setCreatedCode] = useState('');
  const [copyError, setCopyError] = useState('');
  const [sendCode, setSendCode] = useState<AdminRewardCode | null>(null);

  const loadCodes = useCallback(async () => {
    setLoading(true);
    const result = await api.getAdminRewardCodes(page, PAGE_SIZE);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError('');
    setCodes(result.codes);
    setTotal(result.total);
  }, [page]);

  useEffect(() => {
    void loadCodes();
  }, [loadCodes]);

  const createCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setCopyError('');
    setSubmitting(true);
    const result = await api.createAdminRewardCode({
      label: label.trim(),
      amount: amount.trim(),
      currency,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    });
    setSubmitting(false);
    if (result.error) {
      setError(String(result.error));
      return;
    }
    const created = result.rewardCode as Record<string, unknown> | undefined;
    if (!created || typeof created.redemptionCode !== 'string') {
      setError(t('The bank server returned an invalid reward-code response.'));
      return;
    }
    setCreatedCode(created.redemptionCode);
    setLabel('');
    setAmount('');
    setExpiresAt('');
    setPage(1);
    if (page === 1) void loadCodes();
    else setNotice(t('Reward code created.'));
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(createdCode);
      setCopyError('');
      setNotice(t('Code copied.'));
    } catch {
      setCopyError(t('Copy failed. Select the code and copy it manually.'));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('Create reward code')}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('Each generated code can be redeemed once globally. The code is stored as a hash.')}</p>
        </div>
        <form onSubmit={(event) => void createCode(event)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Reward label')}</span>
            <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={120} required className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Reward amount')}</span>
            <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" placeholder="0.00" required className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Currency')}</span>
            <select value={currency} onChange={(event) => setCurrency(event.target.value as CurrencyCode)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              {currencies.map((code) => <option key={code} value={code}>{code}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Expires at (optional)')}</span>
            <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
          </label>
          <div className="sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={submitting} className="rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#881337] disabled:opacity-50">
              {submitting ? t('Creating…') : t('Generate reward code')}
            </button>
          </div>
        </form>
        {createdCode && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
            <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-100">{t('Your code is shown only once. Copy and share it securely.')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="select-all rounded-lg bg-white px-3 py-2 font-mono text-sm font-bold tracking-wider dark:bg-slate-900">{createdCode}</code>
              <button type="button" onClick={() => void copyCode()} className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-900 dark:border-emerald-800 dark:text-emerald-100">{t('Copy code')}</button>
            </div>
            {copyError && <p role="alert" className="mt-2 text-xs text-rose-700 dark:text-rose-300">{copyError}</p>}
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        {notice && <p role="status" aria-live="polite" className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('Reward codes')}</h2>
          <span className="text-xs text-slate-500">{total} {t('total')}</span>
        </div>
        {loading ? (
          <p role="status" className="p-5 text-xs text-slate-500">{t('Loading reward codes…')}</p>
        ) : codes.length === 0 ? (
          <p className="p-5 text-xs text-slate-500">{t('No reward codes have been created.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-5 py-3">{t('Reward label')}</th>
                  <th className="px-5 py-3">{t('Reward amount')}</th>
                  <th className="px-5 py-3">{t('Status')}</th>
                  <th className="px-5 py-3">{t('Redeemed by')}</th>
                  <th className="px-5 py-3">{t('Expires at')}</th>
                  <th className="px-5 py-3"><span className="sr-only">{t('Actions')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {codes.map((code) => (
                  <tr key={code.id}>
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{code.label}</td>
                    <td className="px-5 py-3">{code.currency} {code.amount}</td>
                    <td className="px-5 py-3">{t(code.status === 'available' ? 'Available' : code.status === 'redeemed' ? 'Redeemed' : 'Expired')}</td>
                    <td className="px-5 py-3 text-slate-500">{code.redeemedBy ? `${code.redeemedBy.name} · ${code.redeemedBy.email}` : '—'}</td>
                    <td className="px-5 py-3 text-slate-500">{code.expiresAt ? new Date(code.expiresAt).toLocaleString() : '—'}</td>
                    <td className="px-5 py-3">
                      {code.status === 'available' && (
                        <button type="button" onClick={() => setSendCode(code)} className="rounded-lg bg-[#A32A29] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#881f1e]">
                          {t('Send to customers')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 dark:border-slate-800">
          <span className="text-[11px] text-slate-500">{t('Page')} {page} {t('of')} {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Previous')}</button>
            <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700">{t('Next')}</button>
          </div>
        </div>
      </section>

      {sendCode && (
        <SendRewardPanel
          code={sendCode}
          onClose={() => setSendCode(null)}
          onSent={() => void loadCodes()}
        />
      )}
    </div>
  );
};
