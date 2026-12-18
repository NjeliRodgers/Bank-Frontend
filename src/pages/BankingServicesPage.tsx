import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Check, Clock3, FileText, Heart, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../services/api.js';
import { Account, Beneficiary, BeneficiaryWhitelistRequest, ChequeStopRequest, ChequebookOrder, CustomerFavorite, TransferTemplate } from '../types/index.js';
import { PaginationControls } from '../components/PaginationControls.js';

interface BankingServicesPageProps {
  accounts: Account[];
  beneficiaries: Beneficiary[];
  onBack: () => void;
  onNavigateToSection: (sectionId: string) => void;
  onTransferTemplate: (template: TransferTemplate) => void;
  onOpenDeposit: () => void;
  onOpenExchange: () => void;
  onOpenTransfer: () => void;
}

const cardClass = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900';
const inputClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#A32A29] dark:border-slate-700 dark:bg-slate-800 dark:text-white';
const statusClass = 'rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300';
const prettyStatus = (value: string) => value.replaceAll('_', ' ');
const SERVICE_PAGE_SIZE = 25;

export const BankingServicesPage: React.FC<BankingServicesPageProps> = ({
  accounts, beneficiaries, onBack, onNavigateToSection, onTransferTemplate, onOpenDeposit, onOpenExchange, onOpenTransfer,
}) => {
  const [favorites, setFavorites] = useState<CustomerFavorite[]>([]);
  const [templates, setTemplates] = useState<TransferTemplate[]>([]);
  const [whitelist, setWhitelist] = useState<BeneficiaryWhitelistRequest[]>([]);
  const [whitelistTotal, setWhitelistTotal] = useState(0);
  const [whitelistPage, setWhitelistPage] = useState(1);
  const [orders, setOrders] = useState<ChequebookOrder[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [stopRequests, setStopRequests] = useState<ChequeStopRequest[]>([]);
  const [stopRequestsTotal, setStopRequestsTotal] = useState(0);
  const [stopRequestsPage, setStopRequestsPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [templateForm, setTemplateForm] = useState({ name: '', beneficiaryId: '', accountId: '', amount: '', note: '' });
  const [orderForm, setOrderForm] = useState({ accountId: '', leaves: '25', deliveryBranch: '' });
  const [stopForm, setStopForm] = useState({ accountId: '', chequeNumber: '', payee: '', amount: '', reason: '' });

  const reload = async () => {
    setLoading(true);
    setError('');
    try {
      const [savedFavorites, savedTemplates, savedWhitelist, savedOrders, savedStops] = await Promise.all([
        api.getFavorites(),
        api.getTransferTemplates(),
        api.getWhitelistRequests(whitelistPage, SERVICE_PAGE_SIZE),
        api.getChequebookOrders(ordersPage, SERVICE_PAGE_SIZE),
        api.getChequeStopRequests(stopRequestsPage, SERVICE_PAGE_SIZE),
      ]);
      setFavorites(savedFavorites);
      setTemplates(savedTemplates);
      setWhitelist(savedWhitelist.requests);
      setWhitelistTotal(savedWhitelist.total);
      setOrders(savedOrders.orders);
      setOrdersTotal(savedOrders.total);
      setStopRequests(savedStops.requests);
      setStopRequestsTotal(savedStops.total);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Banking services could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void reload(); }, [whitelistPage, ordersPage, stopRequestsPage]);

  const runAction = async (action: () => Promise<{ error?: string }>, successMessage: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await action();
      if (result.error) {
        setError(result.error);
        return false;
      }
      setNotice(successMessage);
      await reload();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The request could not be completed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const favoriteAccountIds = new Set(favorites.flatMap((item) => item.account_id ? [item.account_id] : []));
  const favoriteBeneficiaryIds = new Set(favorites.flatMap((item) => item.beneficiary_id ? [item.beneficiary_id] : []));
  const currentAccounts = accounts.filter((account) => account.status === 'active');
  const chequeAccounts = currentAccounts.filter((account) => account.accountType === 'checking' || account.accountType === 'business');

  return (
    <main className="min-h-[70vh] bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button type="button" onClick={onBack} aria-label="Back to account overview" className="mt-1 rounded-xl border border-slate-200 p-2 text-slate-600 hover:text-[#A32A29] dark:border-slate-700 dark:text-slate-300">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A32A29]">Global Bank</p>
              <h1 className="mt-1 text-2xl font-black">Banking services</h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-500">Manage shortcuts and submit account-service requests. Requests that require bank processing are tracked here.</p>
            </div>
          </div>
          <button type="button" onClick={() => void reload()} disabled={loading} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Refresh'}
          </button>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button type="button" onClick={() => onNavigateToSection('account-overview')} className={`${cardClass} text-left transition hover:border-[#A32A29]`}>
            <p className="text-xs font-bold text-slate-500">Accounts & statements</p><p className="mt-2 text-sm font-bold">Account overview <ArrowRight className="inline h-4 w-4" /></p>
          </button>
          <button type="button" onClick={onOpenDeposit} className={`${cardClass} text-left transition hover:border-[#A32A29]`}>
            <p className="text-xs font-bold text-slate-500">Payments</p><p className="mt-2 text-sm font-bold">Deposit funds <ArrowRight className="inline h-4 w-4" /></p>
          </button>
          <button type="button" onClick={() => onNavigateToSection('cards')} className={`${cardClass} text-left transition hover:border-[#A32A29]`}>
            <p className="text-xs font-bold text-slate-500">Cards & details</p><p className="mt-2 text-sm font-bold">View card summary and controls</p>
          </button>
          <button type="button" onClick={onOpenExchange} className={`${cardClass} text-left transition hover:border-[#A32A29]`}>
            <p className="text-xs font-bold text-slate-500">Exchange rates</p><p className="mt-2 text-sm font-bold">Published rates are in account overview</p>
          </button>
          <button type="button" onClick={onOpenTransfer} className={`${cardClass} text-left transition hover:border-[#A32A29]`}>
            <p className="text-xs font-bold text-slate-500">Transfers</p><p className="mt-2 text-sm font-bold">Make a bank transfer</p>
          </button>
        </section>

        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</p>}
        {loading && <div className="flex justify-center py-4 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading your service requests…</div>}

        <div className="grid gap-5 lg:grid-cols-2">
          <section className={`${cardClass} space-y-4`}>
            <div className="flex items-center gap-2"><Heart className="h-4 w-4 text-[#A32A29]" /><h2 className="text-sm font-bold">Favorites</h2></div>
            <p className="text-xs text-slate-500">Save your own accounts or saved beneficiaries for quick reference.</p>
            <div className="space-y-2">
              {accounts.map((account) => <div key={account.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
                <span>{account.accountNumber} · {account.currency}</span>
                {favoriteAccountIds.has(account.id)
                  ? <span className={statusClass}>Saved</span>
                  : <button disabled={busy} onClick={() => void runAction(() => api.createFavorite('account', account.id), 'Account added to favorites.')} className="font-bold text-[#A32A29]">Add favorite</button>}
              </div>)}
              {beneficiaries.map((beneficiary) => <div key={beneficiary.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
                <span>{beneficiary.displayName} · {beneficiary.bankName}</span>
                {favoriteBeneficiaryIds.has(beneficiary.id)
                  ? <span className={statusClass}>Saved</span>
                  : <button disabled={busy} onClick={() => void runAction(() => api.createFavorite('beneficiary', beneficiary.id), 'Beneficiary added to favorites.')} className="font-bold text-[#A32A29]">Add favorite</button>}
              </div>)}
              {favorites.map((favorite) => <div key={favorite.id} className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{favorite.account?.account_number ?? favorite.beneficiary?.display_name ?? favorite.label ?? 'Saved favorite'}</span>
                <button aria-label="Remove favorite" onClick={() => void runAction(() => api.deleteFavorite(favorite.id), 'Favorite removed.')} className="rounded-lg p-1 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>)}
            </div>
          </section>

          <section className={`${cardClass} space-y-4`}>
            <div className="flex items-center gap-2"><Bookmark className="h-4 w-4 text-[#A32A29]" /><h2 className="text-sm font-bold">Transfer templates</h2></div>
            <p className="text-xs text-slate-500">Templates save a beneficiary and optional amount/note. They never send a payment by themselves.</p>
            <div className="grid gap-2">
              <input aria-label="Template name" placeholder="Template name" value={templateForm.name} onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })} className={inputClass} />
              <select aria-label="Template beneficiary" value={templateForm.beneficiaryId} onChange={(e) => setTemplateForm({ ...templateForm, beneficiaryId: e.target.value })} className={inputClass}>
                <option value="">Choose a saved beneficiary</option>{beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.displayName} · {b.currency}</option>)}
              </select>
              <select aria-label="Template source account" value={templateForm.accountId} onChange={(e) => setTemplateForm({ ...templateForm, accountId: e.target.value })} className={inputClass}>
                <option value="">Use selected account</option>{currentAccounts.map((a) => <option key={a.id} value={a.id}>{a.accountNumber} · {a.currency}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Optional transfer amount" type="number" min="0.01" step="0.01" placeholder="Optional amount" value={templateForm.amount} onChange={(e) => setTemplateForm({ ...templateForm, amount: e.target.value })} className={inputClass} />
                <input aria-label="Optional transfer note" maxLength={200} placeholder="Optional note" value={templateForm.note} onChange={(e) => setTemplateForm({ ...templateForm, note: e.target.value })} className={inputClass} />
              </div>
              <button disabled={busy || !templateForm.name || !templateForm.beneficiaryId} onClick={async () => {
                const saved = await runAction(() => api.createTransferTemplate({
                  name: templateForm.name, beneficiaryId: templateForm.beneficiaryId,
                  sourceAccountId: templateForm.accountId || undefined,
                  amount: templateForm.amount ? Number(templateForm.amount) : null,
                  note: templateForm.note || undefined,
                }), 'Transfer template saved.');
                if (saved) setTemplateForm({ name: '', beneficiaryId: '', accountId: '', amount: '', note: '' });
              }} className="rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Save template</button>
            </div>
            {templates.map((template) => <div key={template.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
              <div><p className="font-bold">{template.name}</p><p className="mt-1 text-slate-500">{template.beneficiary?.display_name ?? 'Saved beneficiary'}{template.amount ? ` · ${template.amount}` : ''}</p></div>
              <div className="flex gap-2">
                <button onClick={() => onTransferTemplate(template)} className="rounded-lg bg-slate-900 px-3 py-2 text-[10px] font-bold text-white dark:bg-slate-700">Use template</button>
                <button aria-label="Delete transfer template" onClick={() => void runAction(() => api.deleteTransferTemplate(template.id), 'Transfer template removed.')} className="rounded-lg p-2 text-slate-500 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>)}
          </section>

          <section className={`${cardClass} space-y-4`}>
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#A32A29]" /><h2 className="text-sm font-bold">Whitelist beneficiaries</h2></div>
            <p className="text-xs text-slate-500">Submit a saved beneficiary for bank approval. This records approval status; it does not activate external payment rails.</p>
            <div className="flex gap-2">
              <select aria-label="Beneficiary to whitelist" id="whitelist-beneficiary" className={inputClass}><option value="">Choose beneficiary</option>{beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.displayName} · {b.bankName}</option>)}</select>
              <button disabled={busy} onClick={() => {
                const input = document.getElementById('whitelist-beneficiary') as HTMLSelectElement | null;
                if (input?.value) void runAction(() => api.requestBeneficiaryWhitelist(input.value), 'Whitelist request submitted for bank review.');
                else setError('Choose a saved beneficiary first.');
              }} className="shrink-0 rounded-xl bg-[#A32A29] px-3 text-xs font-bold text-white disabled:opacity-50">Request</button>
            </div>
            {whitelist.map((request) => <div key={request.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
              <span>{request.beneficiary?.display_name ?? request.beneficiary_id}{request.decision_reason ? ` · ${request.decision_reason}` : ''}</span><span className={statusClass}>{prettyStatus(request.status)}</span>
            </div>)}
            <PaginationControls page={whitelistPage} pageSize={SERVICE_PAGE_SIZE} total={whitelistTotal} onPageChange={setWhitelistPage} />
          </section>

          <section className={`${cardClass} space-y-4`}>
            <div className="flex items-center gap-2"><FileText className="h-4 w-4 text-[#A32A29]" /><h2 className="text-sm font-bold">Chequebook order</h2></div>
            <p className="text-xs text-slate-500">Request a chequebook for an active current/business account. Fulfilment is subject to bank processing.</p>
            <select aria-label="Chequebook account" value={orderForm.accountId} onChange={(e) => setOrderForm({ ...orderForm, accountId: e.target.value })} className={inputClass}>
              <option value="">Choose current/business account</option>{chequeAccounts.map((a) => <option key={a.id} value={a.id}>{a.accountNumber} · {a.currency}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Chequebook leaves" value={orderForm.leaves} onChange={(e) => setOrderForm({ ...orderForm, leaves: e.target.value })} className={inputClass}><option value="25">25 leaves</option><option value="50">50 leaves</option></select>
              <input aria-label="Delivery branch" maxLength={160} placeholder="Collection branch" value={orderForm.deliveryBranch} onChange={(e) => setOrderForm({ ...orderForm, deliveryBranch: e.target.value })} className={inputClass} />
            </div>
            <button disabled={busy || !orderForm.accountId || !orderForm.deliveryBranch} onClick={async () => {
              const saved = await runAction(() => api.requestChequebook({ accountId: orderForm.accountId, leaves: Number(orderForm.leaves) as 25 | 50, deliveryBranch: orderForm.deliveryBranch }), 'Chequebook request sent to the bank.');
              if (saved) setOrderForm({ accountId: '', leaves: '25', deliveryBranch: '' });
            }} className="rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Submit chequebook request</button>
            {orders.map((order) => <div key={order.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-500"><span>{order.leaves} leaves · {order.delivery_branch}</span><span className={statusClass}>{prettyStatus(order.status)}</span></div>)}
            <PaginationControls page={ordersPage} pageSize={SERVICE_PAGE_SIZE} total={ordersTotal} onPageChange={setOrdersPage} />
          </section>

          <section className={`${cardClass} space-y-4 lg:col-span-2`}>
            <div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-rose-700" /><h2 className="text-sm font-bold">Stop cheque payment</h2></div>
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Submitting a request does not stop a cheque immediately. The bank must review it and confirm action through its cheque-clearing operations.</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <select aria-label="Cheque account" value={stopForm.accountId} onChange={(e) => setStopForm({ ...stopForm, accountId: e.target.value })} className={inputClass}><option value="">Account</option>{chequeAccounts.map((a) => <option key={a.id} value={a.id}>{a.accountNumber}</option>)}</select>
              <input aria-label="Cheque number" maxLength={32} placeholder="Cheque number" value={stopForm.chequeNumber} onChange={(e) => setStopForm({ ...stopForm, chequeNumber: e.target.value })} className={inputClass} />
              <input aria-label="Cheque payee" maxLength={120} placeholder="Payee (optional)" value={stopForm.payee} onChange={(e) => setStopForm({ ...stopForm, payee: e.target.value })} className={inputClass} />
              <input aria-label="Cheque amount" type="number" min="0.01" step="0.01" placeholder="Amount (optional)" value={stopForm.amount} onChange={(e) => setStopForm({ ...stopForm, amount: e.target.value })} className={inputClass} />
              <input aria-label="Stop cheque reason" maxLength={500} placeholder="Reason" value={stopForm.reason} onChange={(e) => setStopForm({ ...stopForm, reason: e.target.value })} className={inputClass} />
            </div>
            <button disabled={busy || !stopForm.accountId || !stopForm.chequeNumber || stopForm.reason.trim().length < 5} onClick={async () => {
              const saved = await runAction(() => api.requestChequeStop({
                accountId: stopForm.accountId, chequeNumber: stopForm.chequeNumber,
                payee: stopForm.payee || undefined, amount: stopForm.amount ? Number(stopForm.amount) : null, reason: stopForm.reason,
              }), 'Stop-cheque request submitted for bank review.');
              if (saved) setStopForm({ accountId: '', chequeNumber: '', payee: '', amount: '', reason: '' });
            }} className="rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Submit stop-cheque request</button>
            {stopRequests.map((request) => <div key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
              <span>Cheque {request.cheque_number} · {request.payee ?? 'Payee not provided'} · {request.reason}</span><span className={statusClass}>{prettyStatus(request.status)}</span>
            </div>)}
            <PaginationControls page={stopRequestsPage} pageSize={SERVICE_PAGE_SIZE} total={stopRequestsTotal} onPageChange={setStopRequestsPage} />
          </section>
        </div>

        <footer className="flex items-start gap-2 text-[11px] text-slate-500"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />Statements, account details, card controls, transfers, payments, lending products, and exchange rates remain available from the main banking dashboard.</footer>
      </div>
    </main>
  );
};
