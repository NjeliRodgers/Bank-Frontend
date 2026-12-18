import React, { useState, useEffect } from 'react';
import { Bell, Check, Shield, ArrowUpRight, ArrowDownLeft, X, ExternalLink } from 'lucide-react';
import { useBank } from '../context/BankContext.js';
import { PushNotification } from '../types/index.js';

interface NotificationToastProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationDrawer: React.FC<NotificationToastProps> = ({ isOpen, onClose }) => {
  const { notifications, markNotificationAsRead, clearAllNotifications } = useBank();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#A32A29]" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">Push Notifications</h3>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#A32A29]/10 text-[#A32A29]">
              {notifications.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {notifications.length > 0 && (
              <button
                onClick={clearAllNotifications}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-medium"
              >
                Clear all
              </button>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <Bell className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-xs">No new notifications</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => markNotificationAsRead(n.id)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                  n.read
                    ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 opacity-75'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      n.type === 'transaction'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600'
                        : n.type === 'security'
                        ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600'
                        : 'bg-[#A32A29]/10 text-[#A32A29]'
                    }`}
                  >
                    {n.type === 'transaction' ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : n.type === 'security' ? (
                      <Shield className="w-4 h-4" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {n.title}
                      </span>
                      {n.amount && (
                        <span className="text-xs font-bold font-mono-numbers text-emerald-600 dark:text-emerald-400">
                          {n.amount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{n.message}</p>
                    <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400">
                      <span>{new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {!n.read && <span className="text-[#A32A29] font-medium">New</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// Global Floating Live Push Toast Banner
export const LiveToastAlert: React.FC = () => {
  const { notifications } = useBank();
  const [activeToast, setActiveToast] = useState<PushNotification | null>(null);

  useEffect(() => {
    if (notifications.length > 0) {
      const latest = notifications[0];
      // Only pop up if created within last 4 seconds
      const delta = Date.now() - new Date(latest.timestamp).getTime();
      if (delta < 4000) {
        setActiveToast(latest);
        const timer = setTimeout(() => setActiveToast(null), 4500);
        return () => clearTimeout(timer);
      }
    }
  }, [notifications]);

  if (!activeToast) return null;

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm w-full animate-in slide-in-from-top-4 duration-300">
      <div className="bg-slate-900 text-white rounded-xl p-4 shadow-2xl border border-slate-700 flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#A32A29] flex items-center justify-center shrink-0 text-white">
          <Bell className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">{activeToast.title}</span>
            <button onClick={() => setActiveToast(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-slate-300 mt-1">{activeToast.message}</p>
          {activeToast.amount && (
            <div className="mt-1 text-xs font-mono font-bold text-emerald-400">{activeToast.amount}</div>
          )}
        </div>
      </div>
    </div>
  );
};
