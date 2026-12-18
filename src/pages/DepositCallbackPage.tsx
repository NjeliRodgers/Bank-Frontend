import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2, RefreshCw } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useBank } from '../context/BankContext.js';

/** Paystack sends the customer back here. We ask Paystack (via our server) whether the payment worked. */
export const DepositCallback: React.FC = () => {
  const [params] = useSearchParams();
  const reference = params.get('reference') || params.get('trxref');
  const { user, isLoading } = useAuth();
  const { refreshData, notify } = useBank();
  const navigate = useNavigate();
  const [state, setState] = useState<'checking' | 'success' | 'failed' | 'pending'>('checking');
  const [message, setMessage] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const verifyPayment = useCallback(async () => {
    if (!reference) {
      setState('failed');
      setMessage('No payment reference was provided.');
      return;
    }
    setIsVerifying(true);
    setState('checking');
    setMessage('');
    try {
      const res = await api.verifyPaystack(reference);
      if (res.error) {
        setState('pending');
        setMessage(`We could not confirm the payment yet. ${res.error}`);
        return;
      }
      setMessage(res.message || '');
      if (res.status === 'success' || res.status === true) {
        setState('success');
        await refreshData();
        if (res.credited) notify('Deposit received', `${res.currency} ${Number(res.amount).toFixed(2)} was added to your account.`, 'transaction');
        if (res.activation?.activated) {
          navigate('/online-banking', { replace: true });
          return;
        }
      } else if (res.status === 'pending') {
        setState('pending');
      } else {
        setState('failed');
      }
    } finally {
      setIsVerifying(false);
    }
  }, [reference, refreshData, notify, navigate]);

  useEffect(() => {
    if (isLoading || !user) return;
    void verifyPayment();
  }, [isLoading, user, verifyPayment]);

  if (!isLoading && !user) {
    return (
      <div className="max-w-md mx-auto py-24 px-4 text-center space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">Sign in to confirm your deposit.</p>
        <Link to="/online-banking/login" className="inline-block px-5 py-2.5 rounded-xl bg-[#A32A29] text-white text-xs font-bold">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto py-24 px-4 text-center space-y-4">
      {state === 'checking' && (
        <>
          <Loader2 className="w-10 h-10 mx-auto animate-spin text-[#A32A29]" />
          <p className="text-sm text-slate-600 dark:text-slate-300">Confirming your payment with Paystack…</p>
        </>
      )}
      {state === 'success' && (
        <>
          <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Deposit successful</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
        </>
      )}
      {state === 'pending' && (
        <>
          <Loader2 className="w-10 h-10 mx-auto text-amber-500" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Payment still processing</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Paystack has not confirmed this payment yet. Your balance updates automatically once it does.
          </p>
          {message && <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">{message}</p>}
        </>
      )}
      {state === 'failed' && (
        <>
          <XCircle className="w-12 h-12 mx-auto text-red-600" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Deposit not completed</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{message || 'The payment did not go through.'}</p>
        </>
      )}
      {reference && (
        <p className="text-xs text-slate-500 break-all">Payment reference: {reference}</p>
      )}
      {(state === 'pending' || state === 'failed') && (
        <button
          type="button"
          onClick={() => void verifyPayment()}
          disabled={isVerifying}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50"
        >
          {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {isVerifying ? 'Checking with Paystack…' : 'Check payment again'}
        </button>
      )}
      <Link to="/online-banking" className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 text-white text-xs font-bold">
        Back to my dashboard
      </Link>
    </div>
  );
};
