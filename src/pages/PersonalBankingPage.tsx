import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Check, CreditCard, Smartphone, PiggyBank, Globe, Lock, ArrowRight, Zap } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

interface PersonalBankingProps {
  onNavigate: (view: 'landing' | 'banking' | 'admin' | 'business' | 'personal') => void;
}

export const PersonalBanking: React.FC<PersonalBankingProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const { t: translate } = useLanguage();
  const tiers = [
    {
      name: 'Personal Digital Account',
      price: 'Free',
      period: 'Open an account in minutes',
      features: [
        'Accounts in USD, EUR, GBP, KES, CAD, JPY, CNY, CHF, NZD and KRW',
        'Virtual debit card with freeze and limit controls',
        'Deposits through Paystack',
        'Instant transfers to other Global Bank customers',
        'External bank transfers are currently unavailable until an approved provider is configured',
        'Savings vaults for your goals',
        'Biometric sign-in and optional email verification codes',
      ],
      recommended: true,
    },
  ];

  return (
    <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen">
      {/* Banner */}
      <div className="relative bg-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <img
            src="/images/hero_banking_professional_1790663558841.jpg"
            alt="Personal Banking"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-4xl mx-auto text-center space-y-3">
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight">{translate('Personal Banking')}</h1>
          <div className="text-xs text-slate-400 font-medium flex items-center justify-center gap-2">
            <button onClick={() => onNavigate('landing')} className="hover:text-white">{translate('Home')}</button>
            <span>•</span>
            <span className="text-[#A32A29] font-bold">{translate('Personal Banking')}</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
        {/* Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#A32A29]/10 text-[#A32A29] flex items-center justify-center mb-4">
              <Globe className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">{translate('Borderless Daily Spending')}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Open accounts in the currencies you use and move money between them at the exchange rates the bank publishes.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#A32A29]/10 text-[#A32A29] flex items-center justify-center mb-4">
              <PiggyBank className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">{translate('Savings Vaults')}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Create a vault for a goal, set a target, and add to it whenever you like.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#A32A29]/10 text-[#A32A29] flex items-center justify-center mb-4">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">{translate('Secure Access')}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Sign in with your fingerprint, face or device PIN, and turn on email verification codes for extra protection.
            </p>
          </div>
        </div>

        {/* Pricing & Account Tiers */}
        <div className="space-y-8">
          <div className="text-center max-w-xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-widest text-[#A32A29]">{translate('YOUR ACCOUNT')}</span>
            <h2 className="font-display text-3xl font-black text-slate-900 dark:text-white mt-1">
              {translate('Everything Included In Your Account')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
            {tiers.map((t, idx) => (
              <div
                key={idx}
                className={`p-7 rounded-3xl border flex flex-col justify-between transition-all ${
                  t.recommended
                    ? 'border-[#A32A29] shadow-xl bg-white dark:bg-slate-900 relative'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs'
                }`}
              >

                <div>
                  <h4 className="font-bold text-lg text-slate-900 dark:text-white mb-2">{translate(t.name)}</h4>
                  <div className="flex items-baseline gap-1 my-3 font-mono-numbers">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">{translate(t.price)}</span>
                    <span className="text-xs text-slate-500">{translate('/mo')}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-6">{translate(t.period)}</p>

                  <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 mb-8">
                    {t.features.map((f, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{translate(f)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => navigate('/online-banking/register')}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all ${
                    t.recommended
                      ? 'bg-[#A32A29] hover:bg-[#881337] text-white shadow-md'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  {translate('Open an account')}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
