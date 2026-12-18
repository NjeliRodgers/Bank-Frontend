import React from 'react';
import { CheckCircle2, LockKeyhole, ShieldAlert, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { Account } from '../types/index.js';

type AccountFreezeReason = NonNullable<Account['frozenReason']>;

const freezeLabels: Record<AccountFreezeReason, string> = {
  awaiting_first_deposit: 'Awaiting first deposit',
  admin_hold: 'Administrative hold',
  compliance_hold: 'Compliance hold',
  user_frozen: 'Customer access frozen',
};

export const FrozenBadge: React.FC<{ reason?: AccountFreezeReason | null }> = ({ reason }) => {
  const { t } = useLanguage();
  const label = reason ? freezeLabels[reason] : 'Frozen';
  return (
    <span
      title={t(label)}
      aria-label={t(label)}
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
    >
      {reason === 'compliance_hold' ? <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> : <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />}
      {t(label)}
    </span>
  );
};

export const AccountStatusBadge: React.FC<{
  status: Account['status'];
  reason?: AccountFreezeReason | null;
}> = ({ status, reason }) => {
  const { t } = useLanguage();
  if (status === 'frozen') return <FrozenBadge reason={reason} />;
  const label = status === 'active' ? 'Active' : 'Closed';
  return (
    <span
      aria-label={t(label)}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${
        status === 'active'
          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
          : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
      }`}
    >
      {status === 'active' ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
      {t(label)}
    </span>
  );
};
