import React, { useEffect, useState } from 'react';
import { Lock, X, Loader2 } from 'lucide-react';
import { api } from '../services/api.js';
import { useBank } from '../context/BankContext.js';
import { useAuth } from '../context/AuthContext.js';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext.js';

interface PaystackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Starts a deposit. The customer is sent to Paystack's own secure checkout page to enter card,
 * mobile-money or bank details (this app never sees them) and is returned to
 * /online-banking/deposit/callback, where the payment is verified with Paystack.
 */
export const PaystackModal: React.FC<PaystackModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { accounts, activeAccount } = useBank();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [accountId, setAccountId] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [paystackStatus, setPaystackStatus] = useState<{ configured: boolean; supportedCurrencies: string[] } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setErrorMsg('');
    setPaystackStatus(null);
    api.getPaystackStatus().then((result) => {
      if (!active) return;
      if (result.error) {
        setErrorMsg(result.error);
        setPaystackStatus({ configured: false, supportedCurrencies: [] });
      } else {
        setPaystackStatus({
          configured: result.configured === true,
          supportedCurrencies: Array.isArray(result.supportedCurrencies) ? result.supportedCurrencies : [],
        });
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const eligibleAccounts = accounts.filter(
    (account) =>
      (account.status === 'active' ||
        (account.status === 'frozen' && account.frozenReason === 'awaiting_first_deposit')) &&
      paystackStatus?.supportedCurrencies.includes(account.currency)
  );
  const fallbackAccountId = eligibleAccounts.some((account) => account.id === activeAccount?.id)
    ? activeAccount?.id
    : eligibleAccounts[0]?.id;
  const targetId = eligibleAccounts.some((account) => account.id === accountId) ? accountId : fallbackAccountId ?? '';
  const target = eligibleAccounts.find((account) => account.id === targetId);

  if (!isOpen) return null;

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onClose();
      navigate('/online-banking/login');
      return;
    }
    const value = Number(amount);
    if (!target) return setErrorMsg('Choose the account to fund');
    if (!Number.isFinite(value) || value <= 0) return setErrorMsg('Enter an amount above zero');

    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await api.initializePaystack({ accountId: target.id, amount: value });
      if (res.error || !res.data?.authorizationUrl) {
        setErrorMsg(res.error || 'Could not start the payment. Please try again.');
        return;
      }
      window.location.assign(res.data.authorizationUrl);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-white" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        <div>
          <h3 className="font-bold text-base text-slate-900 dark:text-white">Deposit with Paystack</h3>
          <p className="text-xs text-slate-500 mt-1">
            You will finish the payment on Paystack’s secure page, then come straight back here.
          </p>
        </div>

        {!user ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">Sign in to deposit into your account.</p>
            <button
              onClick={() => {
                onClose();
                navigate('/online-banking/login');
              }}
              className="w-full py-2.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] text-white text-xs font-bold"
            >
              Go to sign in
            </button>
          </div>
        ) : paystackStatus === null ? (
          <div className="flex items-center gap-2 text-xs text-slate-500" role="status">
            <Loader2 className="w-4 h-4 animate-spin" /> Checking Paystack availability…
          </div>
        ) : !paystackStatus.configured ? (
          <p role="alert" className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
            Paystack deposits are currently unavailable. The bank administrator must configure the provider before you can continue.
          </p>
        ) : eligibleAccounts.length === 0 ? (
          <p className="text-xs text-slate-500">
            No active account is configured for Paystack deposits{paystackStatus.supportedCurrencies.length
              ? ` (${paystackStatus.supportedCurrencies.join(', ')})`
              : ''}.
          </p>
        ) : (
          <form onSubmit={handlePay} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Deposit into</label>
              <select
                value={targetId}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  setErrorMsg('');
                }}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              >
                {eligibleAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                  {a.currency} · {a.accountNumber}{a.frozenReason === 'awaiting_first_deposit' ? ` · ${t('Fund to activate')}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Amount ({target?.currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-bold font-mono-numbers rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
              {target && amount && Number(amount) > 0 && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Deposit total: {target.currency} {Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              )}
              {target?.frozenReason === 'awaiting_first_deposit' && (
                <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
                  {t('This new account will activate when its minimum opening deposit is met.')}
                  {target.minimumOpeningDeposit === null || target.minimumOpeningDeposit === undefined
                    ? ` ${t('No minimum has been configured; a successful first deposit is required.')}`
                    : ` ${t('Minimum')}: ${target.currency} ${Number(target.minimumOpeningDeposit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`}
                </p>
              )}
            </div>
            {errorMsg && <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>}
            <button
              type="submit"
              disabled={isLoading || !target}
              className="w-full py-3 rounded-xl bg-[#A32A29] hover:bg-[#881337] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              {isLoading ? 'Opening Paystack…' : 'Continue to Paystack'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
