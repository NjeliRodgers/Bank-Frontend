import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Account, Transaction, BankCard, SavingsGoal, ExchangeRateItem, PushNotification } from '../types/index.js';
import { api } from '../services/api.js';
import { useAuth } from './AuthContext.js';

interface BankContextType {
  accounts: Account[];
  accountsLoaded: boolean;
  activeAccount: Account | null;
  setActiveAccount: (account: Account) => void;
  transactions: Transaction[];
  cards: BankCard[];
  savingsGoals: SavingsGoal[];
  rates: ExchangeRateItem[];
  notifications: PushNotification[];
  markNotificationAsRead: (id: string) => void;
  clearAllNotifications: () => void;
  unreadCount: number;
  isOnline: boolean;
  lastSyncTime: string | null;
  refreshData: () => Promise<void>;
  // Actions
  transferP2P: (recipient: string, amount: number, note?: string, beneficiaryId?: string) => Promise<{ success: boolean; message: string }>;
  transferInternational: (payload: {
    recipientName: string;
    recipientIban: string;
    swiftBic: string;
    recipientBank: string;
    recipientCountry: string;
    amount: number;
    targetCurrency: string;
    reason?: string;
  }) => Promise<{ success: boolean; message: string }>;
  exchangeCurrency: (targetAccountId: string, amount: number) => Promise<{ success: boolean; message: string }>;
  withdrawFunds: (amount: number, method: string, details: string) => Promise<{ success: boolean; message: string }>;
  createSavingsGoal: (title: string, targetAmount: number, targetDate?: string) => Promise<{ success: boolean; message: string }>;
  depositToSavings: (goalId: string, amount: number, accountId?: string) => Promise<{ success: boolean; message: string }>;
  toggleFreezeCard: (cardId: string) => Promise<{ success: boolean; message: string }>;
  notify: (title: string, message: string, type?: 'transaction' | 'security' | 'system' | 'rate', amount?: string) => void;
}

const BankContext = createContext<BankContextType | undefined>(undefined);

export const BankProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [activeAccount, setActiveAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [cards, setCards] = useState<BankCard[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [rates, setRates] = useState<ExchangeRateItem[]>([]);
  const [notifications, setNotifications] = useState<PushNotification[]>([]);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const notify = useCallback(
    (title: string, message: string, type: 'transaction' | 'security' | 'system' | 'rate' = 'system', amount?: string) => {
      const newNotif: PushNotification = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
        title,
        message,
        type,
        timestamp: new Date().toISOString(),
        read: false,
        amount,
      };

      setNotifications((prev) => [newNotif, ...prev].slice(0, 30));

      // Browser Notification if permitted
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, { body: message, icon: '/favicon.ico' });
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const refreshData = useCallback(async () => {
    if (!token) return;
    try {
      const accs = await api.getAccounts();
      setAccounts(accs);
      setAccountsLoaded(true);
      if (!accs.some((account) => account.status === 'active')) {
        setActiveAccount(null);
        setTransactions([]);
        setCards([]);
        setSavingsGoals([]);
        setLastSyncTime(new Date().toISOString());
        return;
      }

      const [txns, crds, svgs, liveRates] = await Promise.all([
        api.getTransactions(),
        api.getCards(),
        api.getSavingsGoals(),
        api.getRates(),
      ]);

      setActiveAccount((prev) => {
        if (!prev) return accs.find((a) => a.isPrimary && a.status === 'active') || accs.find((a) => a.status === 'active')!;
        return accs.find((a) => a.id === prev.id && a.status === 'active') || accs.find((a) => a.isPrimary && a.status === 'active') || accs.find((a) => a.status === 'active')!;
      });
      setTransactions(txns);
      setCards(crds);
      setSavingsGoals(svgs);
      setRates(liveRates);
      setLastSyncTime(new Date().toISOString());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not refresh your banking data.';
      if (message === 'An active bank account is required to use this service.') {
        setAccounts([]);
        setActiveAccount(null);
        setTransactions([]);
        setCards([]);
        setSavingsGoals([]);
        setAccountsLoaded(true);
        setLastSyncTime(new Date().toISOString());
        return;
      }
      setAccountsLoaded(true);
      notify('Banking data could not be refreshed', message, 'system');
    }
  }, [token, notify]);

  // Listen for online/offline transitions using the current authenticated refresh function.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      notify('Back Online', 'Connection restored. Checking your latest data.', 'system');
      void refreshData();
    };
    const handleOffline = () => {
      setIsOnline(false);
      notify('You are offline', 'Balances will refresh when your connection returns. Transactions need an internet connection.', 'system');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [notify, refreshData]);

  useEffect(() => {
    if (token) {
      refreshData();
    } else {
      // Signed out: drop everything that belonged to the previous customer
      setAccounts([]);
      setActiveAccount(null);
      setTransactions([]);
      setCards([]);
      setSavingsGoals([]);
      setNotifications([]);
      setAccountsLoaded(false);
      // Rates are public, so the landing page can still show them
      api.getRates().then(setRates).catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Could not load exchange rates.';
        notify('Exchange rates unavailable', message, 'rate');
      });
    }
  }, [token, refreshData, notify]);

  // Actions implementation
  const transferP2P = async (recipient: string, amount: number, note?: string, beneficiaryId?: string) => {
    if (!activeAccount) return { success: false, message: 'No active account selected' };
    try {
      const res = await api.transferP2P({
        accountId: activeAccount.id,
        recipientEmailOrPhone: recipient,
        ...(beneficiaryId ? { beneficiaryId } : {}),
        amount,
        note,
      });
      if (res.error) return { success: false, message: res.error };

      await refreshData();
      notify(
        'P2P Transfer Sent',
        `Transferred ${activeAccount.currency} ${amount.toFixed(2)} to ${recipient}`,
        'transaction',
        `-${activeAccount.currency} ${amount.toFixed(2)}`
      );
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Transfer failed' };
    }
  };

  const transferInternational = async (payload: {
    recipientName: string;
    recipientIban: string;
    swiftBic: string;
    recipientBank: string;
    recipientCountry: string;
    amount: number;
    targetCurrency: string;
    reason?: string;
  }) => {
    if (!activeAccount) return { success: false, message: 'No active account selected' };
    try {
      const res = await api.transferInternational({
        accountId: activeAccount.id,
        ...payload,
      });
      if (res.error) return { success: false, message: res.error };

      await refreshData();
      notify(
        'International Wire Submitted',
        `SWIFT transfer of ${activeAccount.currency} ${payload.amount.toFixed(2)} to ${payload.recipientName} is awaiting manager approval`,
        'transaction',
        `-${activeAccount.currency} ${payload.amount.toFixed(2)}`
      );
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'International wire failed' };
    }
  };

  const exchangeCurrency = async (targetAccountId: string, amount: number) => {
    if (!activeAccount) return { success: false, message: 'No active account selected' };
    try {
      const res = await api.exchangeCurrency({
        sourceAccountId: activeAccount.id,
        targetAccountId,
        amount,
      });
      if (res.error) return { success: false, message: res.error };

      await refreshData();
      notify(
        'Currency Converted',
        res.message,
        'rate'
      );
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Currency conversion failed' };
    }
  };

  const withdrawFunds = async (amount: number, method: string, details: string) => {
    if (!activeAccount) return { success: false, message: 'No active account selected' };
    try {
      const res = await api.withdraw({
        accountId: activeAccount.id,
        amount,
        method,
        destinationDetails: details,
      });
      if (res.error) return { success: false, message: res.error };

      await refreshData();
      notify(
        'Withdrawal Initiated',
        `Withdrawal request of ${activeAccount.currency} ${amount.toFixed(2)} submitted for approval`,
        'transaction',
        `-${activeAccount.currency} ${amount.toFixed(2)}`
      );
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Withdrawal failed' };
    }
  };

  const createSavingsGoal = async (title: string, targetAmount: number, targetDate?: string) => {
    try {
      const res = await api.createSavingsGoal({
        title,
        targetAmount,
        targetDate,
        currency: activeAccount?.currency || 'USD',
      });
      if (res.error) return { success: false, message: res.error };

      await refreshData();
      notify('New Savings Vault Created', `Started goal "${title}"`, 'system');
      return { success: true, message: 'Savings goal created' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to create savings goal' };
    }
  };

  const depositToSavings = async (goalId: string, amount: number, accountId?: string) => {
    const source = accountId ? accounts.find((a) => a.id === accountId) : activeAccount;
    if (!source) return { success: false, message: 'No account selected to pay from' };
    try {
      const res = await api.depositToSavings(goalId, source.id, amount);
      if (res.error) return { success: false, message: res.error };

      await refreshData();
      notify('Vault Deposit', `Added ${source.currency} ${amount.toFixed(2)} to savings`, 'transaction');
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to deposit to savings' };
    }
  };

  const toggleFreezeCard = async (cardId: string) => {
    try {
      const res = await api.toggleFreezeCard(cardId);
      if (res.error) return { success: false, message: res.error };

      await refreshData();
      notify('Card Security Updated', res.message, 'security');
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to toggle card status' };
    }
  };

  return (
    <BankContext.Provider
      value={{
        accounts,
        accountsLoaded,
        activeAccount,
        setActiveAccount,
        transactions,
        cards,
        savingsGoals,
        rates,
        notifications,
        markNotificationAsRead,
        clearAllNotifications,
        unreadCount,
        isOnline,
        lastSyncTime,
        refreshData,
        transferP2P,
        transferInternational,
        exchangeCurrency,
        withdrawFunds,
        createSavingsGoal,
        depositToSavings,
        toggleFreezeCard,
        notify,
      }}
    >
      {children}
    </BankContext.Provider>
  );
};

export const useBank = () => {
  const context = useContext(BankContext);
  if (!context) {
    throw new Error('useBank must be used within a BankProvider');
  }
  return context;
};
