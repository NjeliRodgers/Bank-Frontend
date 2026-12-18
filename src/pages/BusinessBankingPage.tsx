import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Smartphone, MessageSquare, Globe2, Send } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

interface BusinessBankingProps {
  onNavigate: (view: 'landing' | 'banking' | 'admin' | 'business' | 'personal') => void;
}

export const BusinessBanking: React.FC<BusinessBankingProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const capabilities = [
    { name: 'Multi-currency accounts', icon: Globe2, desc: 'Hold balances in ten currencies and exchange between your own accounts.' },
    { name: 'International wires', icon: Send, desc: 'Unavailable until an approved bank-transfer provider is configured; no funds are sent or reserved.' },
    { name: 'Card deposits', icon: Smartphone, desc: 'Fund your account through Paystack checkout.' },
    { name: 'Withdrawal review', icon: Shield, desc: 'Withdrawal requests are reviewed by bank staff before payout.' },
    { name: 'Support chat', icon: MessageSquare, desc: 'Message the bank’s team from inside your account.' },
  ];

  return (
    <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen">
      {/* Hero Banner  */}
      <div className="relative bg-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <img
            src="/images/hero_banking_professional_1790663558841.jpg"
            alt="Business Banking"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-4xl mx-auto text-center space-y-3">
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight">{t('Business Banking')}</h1>
          <div className="text-xs text-slate-400 font-medium flex items-center justify-center gap-2">
            <button onClick={() => onNavigate('landing')} className="hover:text-white">{t('Home')}</button>
            <span>•</span>
            <span className="text-[#A32A29] font-bold">{t('Business Banking')}</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="space-y-4">
          <h3 className="font-display text-2xl font-black text-slate-900 dark:text-white">
            {t('Our Business Banking')}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
            Run your business finances from one place: hold several currencies, manage internal payments, and keep a clear record of every movement.
          </p>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300 mb-8">
            <li className="flex items-start gap-3">
              <span>•</span>
              <span>Multi-currency accounts with a statement for every account.</span>
            </li>
            <li className="flex items-start gap-3">
              <span>•</span>
              <span>External bank wires are unavailable until an approved transfer provider is configured.</span>
            </li>
            <li className="flex items-start gap-3">
              <span>•</span>
              <span>Currency exchange between your own accounts at the bank’s published rates.</span>
            </li>
          </ul>
          <button
            onClick={() => navigate('/online-banking/register')}
            className="px-6 py-3 rounded-xl bg-[#A32A29] hover:bg-[#881337] text-white text-xs font-bold uppercase tracking-wider"
          >
            {t('Open an account')}
          </button>
        </div>

        {/* Integration Grid  */}
        <div className="pt-6">
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-6 text-center">
            {t('WHAT YOU CAN DO')}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {capabilities.map((p, idx) => {
              const Icon = p.icon;
              return (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4 hover:border-[#A32A29] transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-900 dark:text-white shrink-0">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-slate-900 dark:text-white">{t(p.name)}</h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{t(p.desc)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
