import React, { useCallback, useEffect, useState } from 'react';
import { Account, RewardGrant, RewardRedemption } from '../types/index.js';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';

interface RewardCodeRedeemerProps {
  accounts: Account[];
  onRedeemed?: () => void;
}

export const RewardCodeRedeemer: React.FC<RewardCodeRedeemerProps> = ({ accounts, onRedeemed }) => {
  const { t } = useLanguage();
  const [redemptionCode, setRedemptionCode] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [grants, setGrants] = useState<RewardGrant[]>([]);
  const [grantsError, setGrantsError] = useState('');
  const [redeemingGrantId, setRedeemingGrantId] = useState('');
  const activeAccounts = accounts.filter((account) => account.status === 'active');
  const accountId = activeAccounts.some((account) => account.id === selectedAccountId)
    ? selectedAccountId
    : activeAccounts[0]?.id ?? '';

  const loadGrants = useCallback(async () => {
    const result = await api.getMyRewards();
    if (result.error) {
      setGrantsError(result.error);
      return;
    }
    setGrantsError('');
    setGrants(result.rewards);
  }, []);

  useEffect(() => {
    void loadGrants();
  }, [loadGrants]);

  const redeemGrant = async (grant: RewardGrant) => {
    setError('');
    setNotice('');
    const targetAccount = activeAccounts.find((account) => account.currency === grant.currency);
    if (!targetAccount) {
      setError(`${t('An active account in this currency is required:')} ${grant.currency}`);
      return;
    }
    setRedeemingGrantId(grant.id);
    const result = await api.redeemRewardGrant(grant.id, targetAccount.id);
    setRedeemingGrantId('');
    if (result.error || !result.redemption) {
      setError(result.error ?? t('The reward could not be redeemed.'));
      return;
    }
    setNotice(`${t('Reward credit posted.')} ${result.redemption.currency} ${result.redemption.amount}`);
    void loadGrants();
    onRedeemed?.();
  };

  const redeem = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!accountId) {
      setError(t('Select an active account'));
      return;
    }

    setLoading(true);
    const result = await api.redeemRewardCode({
      redemptionCode: redemptionCode.trim().toUpperCase(),
      accountId,
    });
    setLoading(false);
    if (result.error || !result.redemption) {
      setError(result.error ?? t('The reward could not be redeemed.'));
      return;
    }

    const reward: RewardRedemption = result.redemption;
    setRedemptionCode('');
    setNotice(`${t('Reward credit posted.')} ${reward.currency} ${reward.amount}`);
    onRedeemed?.();
  };

  return (
    <section id="rewards" aria-labelledby="reward-code-heading" className="scroll-mt-32 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4">
        <h2 id="reward-code-heading" className="text-sm font-bold text-slate-900 dark:text-white">{t('Redeem reward code')}</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{t('A reward is credited once to an active account in its currency.')}</p>
      </div>

      {grants.length > 0 && (
        <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white">{t('My rewards')}</h3>
          <ul className="mt-3 space-y-2">
            {grants.map((grant) => (
              <li key={grant.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
                <span>
                  <span className="block text-xs font-bold text-slate-900 dark:text-white">{grant.label}</span>
                  <span className="block text-[11px] text-slate-500">
                    {grant.currency} {grant.amount}
                    {grant.expiresAt && grant.status === 'issued' ? ` · ${t('Expires')} ${new Date(grant.expiresAt).toLocaleDateString()}` : ''}
                  </span>
                </span>
                {grant.status === 'issued' ? (
                  <button
                    type="button"
                    disabled={redeemingGrantId === grant.id || !activeAccounts.length}
                    onClick={() => void redeemGrant(grant)}
                    className="rounded-lg bg-[#A32A29] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#881f1e] disabled:opacity-50"
                  >
                    {redeemingGrantId === grant.id ? t('Processing…') : t('Redeem')}
                  </button>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {t(grant.status === 'redeemed' ? 'Redeemed' : grant.status === 'expired' ? 'Expired' : 'Revoked')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {grantsError && <p role="alert" className="mb-3 text-xs text-rose-600 dark:text-rose-400">{grantsError}</p>}

      <form onSubmit={(event) => void redeem(event)} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Enter your reward code')}</span>
          <input
            value={redemptionCode}
            onChange={(event) => setRedemptionCode(event.target.value.toUpperCase())}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={64}
            required
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-sm uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Credit to account')}</span>
          <select
            value={accountId}
            onChange={(event) => setSelectedAccountId(event.target.value)}
            disabled={!activeAccounts.length}
            required
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {activeAccounts.map((account) => (
              <option key={account.id} value={account.id}>{account.currency} · {account.accountNumber}</option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={loading || !activeAccounts.length || !redemptionCode.trim()}
          className="rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#881337] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? t('Processing…') : t('Redeem reward')}
        </button>
      </form>
      {!activeAccounts.length && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">{t('An active account is required to redeem a reward.')}</p>}
      {error && <p role="alert" className="mt-3 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      {notice && <p role="status" aria-live="polite" className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p>}
    </section>
  );
};
