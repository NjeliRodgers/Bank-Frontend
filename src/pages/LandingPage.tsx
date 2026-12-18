import React, { useState } from 'react';
import {
  Shield,
  ArrowRight,
  Play,
  CheckCircle,
  Globe2,
  TrendingUp,
  CreditCard,
  Bell,
  Lock,
  Zap,
  Users,
  Building,
  Smartphone,
  Repeat,
  DollarSign,
  ChevronRight,
  PieChart,
} from 'lucide-react';
import { useBank } from '../context/BankContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { ExchangeRateItem, CurrencyCode } from '../types/index.js';

interface LandingPageProps {
  onNavigate: (view: 'landing' | 'banking' | 'admin' | 'business' | 'personal') => void;
  onOpenDeposit: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onOpenDeposit }) => {
  const { rates } = useBank();
  const { t } = useLanguage();
  const publishedRates = rates.filter((r) => r.currency !== 'USD' && r.rateToUSD !== null);
  const [inverseRates, setInverseRates] = useState(false);

  // Benefits list (matching screenshot 090141)
  const benefits = [
    {
      title: 'Multi-Currency Accounts',
      desc: 'Open accounts in the currencies you use and move money between them.',
      icon: Globe2,
    },
    {
      title: 'Easy Transfer Methods',
      desc: 'Paystack deposits when configured and instant transfers to other Global Bank customers. External bank transfers are unavailable.',
      icon: Repeat,
    },
    {
      title: 'Support When You Need It',
      desc: 'Message our team from inside your account and get replies in the same chat.',
      icon: Bell,
    },
    {
      title: 'Clear Fees',
      desc: 'Exchange fees are shown before you confirm. External bank transfers are currently unavailable.',
      icon: DollarSign,
    },
    {
      title: 'Immediate Ledger Updates',
      desc: 'Transfers between customers and currency exchanges settle straight away.',
      icon: Zap,
    },
    {
      title: 'Account Security',
      desc: 'Biometric sign-in, email verification codes, and a full audit trail of account activity.',
      icon: Lock,
    },
  ];

  return (
    <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      
      {/* 1. HERO SECTION (Screenshot 085931 & 091306) */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-[#A32A29]">
                  {t('SIMPLE, QUICK, SECURED')}
                </span>
                <span className="text-lg">🪙</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.1] text-balance">
                {t('Transfer Money Across The World In')} <span className="text-[#A32A29]">{t('Real Time')}</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {t('Global Bank brings everyday banking tools together in one secure digital experience, with multi-currency accounts, savings, cards, and internal transfers.')}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={() => onNavigate('banking')}
                  className="px-8 py-3.5 rounded-xl bg-[#A32A29] hover:bg-[#881337] active:bg-[#6E1616] text-white font-bold text-sm tracking-wide flex items-center gap-2 shadow-lg shadow-[#A32A29]/25 hover:shadow-xl transition-all"
                >
                  <span>{t('ONLINE BANKING')}</span>
                  <ChevronRight className="w-4 h-4 stroke-[3]" />
                </button>

                <button
                  onClick={() => onNavigate('personal')}
                  className="px-6 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-semibold text-sm flex items-center gap-2.5 transition-colors shadow-xs"
                >
                  <div className="w-6 h-6 rounded-full bg-[#A32A29] text-white flex items-center justify-center text-xs">
                    <Play className="w-3 h-3 fill-current ml-0.5" />
                  </div>
                  <span>{t('Explore Features')}</span>
                </button>
              </div>

            </div>

            {/* Right Hero Image Card */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <img
                  src="/images/hero_banking_professional_1790663558841.jpg"
                  alt="Global Bank digital banking"
                  className="w-full h-[420px] object-cover"
                  referrerPolicy="no-referrer"
                />

                {/* Floating Metric Pill */}
                <div className="absolute bottom-5 left-5 right-5 p-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center font-bold">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('Real-time Settlement')}</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white font-mono-numbers">{t('0.4s Instant Clearing')}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => onNavigate('banking')}
                    className="text-xs font-bold text-[#A32A29] hover:underline"
                  >
                    {t('View Rates')} →
                  </button>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. GLOBAL INSTITUTIONS & REVOLUTIONIZED DIGITAL BANKING */}
      <section className="py-14 bg-slate-50 dark:bg-slate-900/50 border-y border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              {t('GLOBAL FINANCIAL INSTITUTIONS')}
            </span>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {t('These are examples of global institutions and do not imply affiliation, endorsement, or partnership.')}
            </p>
          </div>

          <div
            className="banking-tools-marquee"
            role="region"
            aria-label="Examples of global financial institutions"
          >
            <div className="banking-tools-track">
              {[0, 1].map((copy) => (
                <ul
                  key={copy}
                  className="banking-tools-group"
                  aria-hidden={copy === 1}
                >
                  {[
                    'HSBC',
                    'JPMorgan Chase',
                    'Bank of America',
                    'Citi',
                    'Barclays',
                    'Standard Chartered',
                    'BNP Paribas',
                    'Deutsche Bank',
                    'Santander',
                    'UBS',
                    'African Development Bank',
                    'World Bank Group',
                  ].map((institution) => (
                    <li
                      key={institution}
                      className="whitespace-nowrap font-display text-base font-extrabold tracking-wide text-slate-700 dark:text-slate-300 sm:text-lg"
                    >
                      {institution}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. ABOUT US: WE REVOLUTIONIZED DIGITAL BANKING */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            <div className="lg:col-span-5 order-2 lg:order-1">
              <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl">
                <img
                  src="/images/digital_mobile_banking_app_1790663580734.jpg"
                  alt="Revolutionizing Digital Banking"
                  className="w-full h-[400px] object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2 space-y-6">
              <div className="text-xs font-bold uppercase tracking-widest text-[#A32A29]">
                ABOUT US
              </div>

              <h2 className="font-display text-3xl sm:text-4xl font-black text-slate-900 dark:text-white leading-tight">
                We Revolutionized Digital Banking
              </h2>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                We have grown to become one of the largest digital banking providers, committed to inventing, simplifying, and humanizing the banking experience for personal and enterprise accounts alike.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                  <div className="w-10 h-10 rounded-xl bg-[#A32A29]/10 text-[#A32A29] flex items-center justify-center mb-3">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                    Powerful Mobile & Online App
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Seamless biometric access, cardless ATM code generation, and live spending insights.
                  </p>
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                  <div className="w-10 h-10 rounded-xl bg-[#A32A29]/10 text-[#A32A29] flex items-center justify-center mb-3">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                    Paystack Instant Funding
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Start a Paystack hosted deposit when enabled; funds are credited only after the server verifies payment.
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 4. POPULAR CURRENCY TOOLS (Screenshot 090036) */}
      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-[#A32A29]">
              POPULAR CURRENCY TOOLS
            </span>
            <h2 className="font-display text-3xl font-black text-slate-900 dark:text-white mt-2">
              Send, Exchange and Save From One Account
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Tool 1: Money Transfer */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center mb-4">
                <Repeat className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">Money Transfer</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                Send money instantly to other Global Bank customers by email or phone. External bank transfers are currently unavailable.
              </p>
              <button
                onClick={() => onNavigate('banking')}
                className="text-xs font-bold text-[#A32A29] flex items-center gap-1 hover:gap-2 transition-all"
              >
                <span>SEND MONEY</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Tool 2: Currency Charts */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-4">
                <PieChart className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">Currency Exchange</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                Move money between your own currency accounts at the exchange rates published by the bank.
              </p>
              <button
                onClick={() => onNavigate('banking')}
                className="text-xs font-bold text-[#A32A29] flex items-center gap-1 hover:gap-2 transition-all"
              >
                <span>EXCHANGE MONEY</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Tool 3: Rate Alerts */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mb-4">
                <Bell className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">Savings Vaults</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                Set a savings target and put money aside for it whenever you like.
              </p>
              <button
                onClick={() => onNavigate('banking')}
                className="text-xs font-bold text-[#A32A29] flex items-center gap-1 hover:gap-2 transition-all"
              >
                <span>CREATE A VAULT</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE US: WE ARE INNOVATIVE AND DIGITAL (Screenshot 090053) */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            <div className="lg:col-span-7 space-y-6">
              <div className="text-xs font-bold uppercase tracking-widest text-[#A32A29]">
                WHY CHOOSE US
              </div>

              <h2 className="font-display text-3xl sm:text-4xl font-black text-slate-900 dark:text-white leading-tight">
                We Are Innovative And Digital
              </h2>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Manage cards and supported currencies with straightforward digital banking tools designed to make everyday money management easier.
              </p>

              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Historical Currency Rates with 24-Hour Sparklines
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Multi-Currency Travel & Expense Calculator
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Real-Time Currency Push & Email Updates
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl">
                <img
                  src="/images/banking_handshake_deal_1790663569688.jpg"
                  alt="Business Partnership"
                  className="w-full h-[380px] object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 6. EXCHANGE RATES TABLE (Screenshot 090126 & 090110) */}
      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-[#A32A29]">
              LIVE EXCHANGE RATES
            </span>
            <h2 className="font-display text-3xl font-black text-slate-900 dark:text-white mt-2">
              Our Published Exchange Rates
            </h2>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden">
            {/* Table Header Bar */}
            <div className="bg-slate-950 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-400">Inverse</span>
                <button
                  onClick={() => setInverseRates(!inverseRates)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    inverseRates ? 'bg-[#A32A29]' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      inverseRates ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="hidden sm:grid grid-cols-3 gap-8 text-xs font-semibold text-slate-400 text-right pr-28">
                <span>Amount</span>
                <span>Change(24h)</span>
                <span>Chart(24h)</span>
              </div>

              <div className="text-xs text-slate-400">
                <span className="font-bold text-white">Set by Global Bank</span>
              </div>
            </div>

            {/* Rates Table Rows */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {publishedRates.length === 0 && (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  Exchange rates have not been published yet. Please check back soon.
                </div>
              )}
              {publishedRates.map((item) => {
                const isPositive = item.change24h >= 0;
                const displayRate = (inverseRates ? item.inverseRate : item.rateToUSD) as number;
                const hasHistory = item.sparkline.length >= 2;

                return (
                  <div
                    key={item.currency}
                    className="px-6 py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    {/* Currency Name & Flag */}
                    <div className="flex items-center gap-3.5 min-w-[200px]">
                      <span className="text-2xl">{item.flag}</span>
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{item.name}</span>
                          <span className="text-xs text-slate-400 font-mono font-medium">({item.currency})</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-numbers">
                          1 USD = {(item.rateToUSD as number).toFixed(4)} {item.currency}
                        </div>
                      </div>
                    </div>

                    {/* Numeric Columns */}
                    <div className="flex items-center justify-between sm:justify-end gap-6 sm:gap-12 flex-1 font-mono-numbers">
                      <div className="text-right">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {displayRate.toFixed(4)}
                        </div>
                        <div className="text-[10px] text-slate-400 sm:hidden">Rate</div>
                      </div>

                      <div className="text-right min-w-[70px]">
                        <span
                          className={`text-xs font-bold inline-block px-1.5 py-0.5 rounded ${
                            isPositive
                              ? 'text-emerald-700 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/40'
                              : 'text-rose-700 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/40'
                          }`}
                        >
                          {hasHistory ? (isPositive ? `+${item.change24h}%` : `${item.change24h}%`) : '—'}
                        </span>
                      </div>

                      {/* Mini Sparkline Chart */}
                      <div className="hidden md:block w-28 h-8">
                        {hasHistory && <svg className="w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                          <polyline
                            fill="none"
                            stroke={isPositive ? '#10B981' : '#F43F5E'}
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={item.sparkline
                              .map((val, idx) => {
                                const min = Math.min(...item.sparkline);
                                const max = Math.max(...item.sparkline);
                                const range = max - min || 1;
                                const x = (idx / (item.sparkline.length - 1)) * 100;
                                const y = 28 - ((val - min) / range) * 24;
                                return `${x},${y}`;
                              })
                              .join(' ')}
                          />
                        </svg>}
                      </div>

                      {/* Send Button */}
                      <button
                        onClick={() => onNavigate('banking')}
                        className="px-4 py-2 rounded-xl bg-[#A32A29] hover:bg-[#881337] active:bg-[#6E1616] text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. YOUR BENEFITS: ONE-STOP DIGITAL BANKING (Screenshot 090141) */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-[#A32A29]">
              YOUR BENEFITS
            </span>
            <h2 className="font-display text-3xl font-black text-slate-900 dark:text-white mt-2">
              Your One-Stop Digital Banking Platform
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {benefits.map((b, idx) => {
              const Icon = b.icon;
              return (
                <div
                  key={idx}
                  className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:border-[#A32A29]/40 hover:shadow-md transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#A32A29]/10 text-[#A32A29] flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">{b.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

    </div>
  );
};
