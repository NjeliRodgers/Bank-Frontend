import React, { useEffect, useRef, useState } from 'react';
import { Shield, ChevronRight, ChevronDown, User as UserIcon, Moon, Sun, Bell, Globe, Menu, X, ShieldAlert, CheckCircle2, Fingerprint } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useBank } from '../context/BankContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { languageOptions, useLanguage } from '../context/LanguageContext.js';

interface NavbarProps {
  currentView: 'landing' | 'banking' | 'admin' | 'business' | 'personal';
  onNavigate: (view: 'landing' | 'banking' | 'admin' | 'business' | 'personal') => void;
  onOpenNotifications: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, onNavigate, onOpenNotifications }) => {
  const { user, logout, isManager } = useAuth();
  const { unreadCount } = useBank();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userDropdownOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !profileRef.current?.contains(event.target)) {
        setUserDropdownOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setUserDropdownOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [userDropdownOpen]);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="mx-auto flex h-20 max-w-screen-2xl items-center justify-between gap-1 px-3 sm:gap-3 sm:px-6 2xl:gap-5 2xl:px-8">
        
        {/* Bank brand */}
        <div className="flex shrink-0 items-center">
          <button
            onClick={() => onNavigate('landing')}
            className="flex items-center gap-3 text-left focus:outline-none group"
          >
            <div aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#A32A29] to-[#6E1616] text-[10px] font-black tracking-tight text-white shadow-md shadow-[#A32A29]/20 transition-transform group-hover:scale-105 sm:h-10 sm:w-10 sm:text-xs">
              GB
            </div>
            <div>
              <span className="flex items-center gap-1 whitespace-nowrap font-display text-[15px] font-black tracking-tight text-slate-900 dark:text-white uppercase sm:gap-1.5 sm:text-xl 2xl:text-2xl">
                GLOBAL
                <span className="text-[#A32A29]">BANK</span>
              </span>
              <span className="mt-0.5 block whitespace-nowrap text-[8px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 sm:-mt-1 sm:text-[10px] sm:tracking-widest">
                DIGITAL BANKING PLATFORM
              </span>
            </div>
          </button>
        </div>

        {/* Zone 2: Navigation Links (single line text links) */}
        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-3 text-xs font-semibold xl:flex 2xl:gap-7 2xl:text-sm">
          <button
            onClick={() => onNavigate('landing')}
            className={`whitespace-nowrap transition-colors py-1 ${
              currentView === 'landing'
                ? 'text-[#A32A29] border-b-2 border-[#A32A29]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#A32A29]'
            }`}
          >
            {t('Home')}
          </button>
          <button
            onClick={() => onNavigate('business')}
            className={`whitespace-nowrap transition-colors py-1 ${
              currentView === 'business'
                ? 'text-[#A32A29] border-b-2 border-[#A32A29]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#A32A29]'
            }`}
          >
            {t('Business')}
          </button>
          <button
            onClick={() => onNavigate('personal')}
            className={`whitespace-nowrap transition-colors py-1 ${
              currentView === 'personal'
                ? 'text-[#A32A29] border-b-2 border-[#A32A29]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#A32A29]'
            }`}
          >
            {t('Personal')}
          </button>
          <button
            onClick={() => onNavigate('banking')}
            className={`whitespace-nowrap transition-colors py-1 ${
              currentView === 'banking'
                ? 'text-[#A32A29] border-b-2 border-[#A32A29]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#A32A29]'
            }`}
          >
            {t('Online Banking')}
          </button>
        </nav>

        {/* Zone 3: Actions & Online Banking Button */}
        <div className="flex shrink-0 items-center gap-0 sm:gap-2 2xl:gap-3">
          {/* Keep the language control separate from the brand and navigation links. */}
          <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 lg:flex xl:hidden 2xl:flex">
            <Globe className="h-3.5 w-3.5 text-[#A32A29]" />
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value as typeof language)}
              aria-label="Language selector"
              className="cursor-pointer bg-transparent text-xs font-medium text-slate-700 outline-none dark:text-slate-200"
            >
              {languageOptions.map((option) => (
                <option key={option.code} value={option.code} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Dark Mode Switcher */}
          <button
            onClick={toggleTheme}
            className="hidden rounded-xl p-2.5 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A32A29] dark:text-slate-300 dark:hover:bg-slate-800 md:block"
            title={t(theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme')}
            aria-label={t(theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme')}
            aria-pressed={theme === 'dark'}
          >
            {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
          </button>

          {/* Notifications Bell */}
          <button
            onClick={onOpenNotifications}
            className="relative hidden rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 md:block"
            title={t('Notifications')}
            aria-label={t('Notifications')}
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-[#A32A29] text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Mobile menu hamburger */}
          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 xl:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* Primary Action Button: ONLINE BANKING */}
          <button
            onClick={() => onNavigate('banking')}
            className="hidden items-center gap-2 whitespace-nowrap rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-md transition-all duration-150 hover:bg-[#881337] hover:shadow-lg active:bg-[#6E1616] xl:flex 2xl:px-5"
          >
            <span>{t('ONLINE BANKING')}</span>
            <ChevronRight className="h-4 w-4 stroke-[3]" />
          </button>

          {/* User Account / Profile dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setUserDropdownOpen((prev) => !prev)}
              className={`flex items-center gap-2 rounded-2xl border px-2 py-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A32A29] ${
                userDropdownOpen
                  ? 'border-[#A32A29]/30 bg-rose-50 dark:bg-rose-950/30'
                  : 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800'
              }`}
              aria-label={user ? `Open profile for ${user.name}` : 'Open account menu'}
              aria-expanded={userDropdownOpen}
              aria-haspopup="dialog"
            >
              {user ? (
                <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-[#A32A29] to-[#6E1616] text-white font-bold flex items-center justify-center text-xs overflow-hidden shadow-sm">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user.name.trim().charAt(0).toUpperCase()
                  )}
                </div>
              ) : (
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                  <UserIcon className="w-5 h-5" />
                </div>
              )}
              <span className="hidden max-w-36 text-left 2xl:block">
                <span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{user?.name ?? t('Your account')}</span>
                <span className="block truncate text-[10px] capitalize text-slate-500 dark:text-slate-400">{user ? user.role : t('Sign in')}</span>
              </span>
              <ChevronDown className={`hidden h-3.5 w-3.5 text-slate-400 transition-transform 2xl:block ${userDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {userDropdownOpen && (
              <div
                role="dialog"
                aria-label={user ? 'User profile details' : 'Account sign in options'}
                className="absolute right-0 mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 animate-in fade-in zoom-in-95 dark:border-slate-700 dark:bg-slate-900 z-50"
              >
                {user ? (
                  <>
                    <div className="bg-gradient-to-br from-rose-50 via-white to-white p-5 dark:from-rose-950/40 dark:via-slate-900 dark:to-slate-900">
                      <div className="flex items-start gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-[#A32A29] to-[#6E1616] text-lg font-bold text-white flex items-center justify-center shadow-md">
                          {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" /> : user.name.trim().charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          {isManager && (
                            <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#A32A29]">
                              {t('Global Bank Administration')}
                            </p>
                          )}
                          {isManager && <p className="text-[10px] text-slate-400">{t('Logged in as')}</p>}
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{user.name}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">{user.role}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              user.status === 'active'
                                ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                            }`}>{user.status.replace('_', ' ')}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 border-y border-slate-100 px-4 py-3 dark:border-slate-800">
                      <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{t('Phone')}</p>
                        <p className="mt-1 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">{user.phone || t('Not provided')}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{t('KYC level')}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Level {user.kycLevel}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{t('Two-factor')}</p>
                        <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <CheckCircle2 className={`h-3.5 w-3.5 ${user.twoFactorEnabled ? 'text-emerald-600' : 'text-slate-400'}`} />
                          {t(user.twoFactorEnabled ? 'Enabled' : 'Not enabled')}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{t('Passkey')}</p>
                        <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <Fingerprint className={`h-3.5 w-3.5 ${user.biometricsEnabled ? 'text-emerald-600' : 'text-slate-400'}`} />
                          {t(user.biometricsEnabled ? 'Enabled' : 'Not enabled')}
                        </p>
                      </div>
                    </div>
                    <div className="p-2">
                    {isManager && (
                      <button
                        onClick={() => {
                          onNavigate('landing');
                          setUserDropdownOpen(false);
                        }}
                        className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 flex items-center justify-between"
                      >
                        <span>{t('Public Site')}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        onNavigate('banking');
                        setUserDropdownOpen(false);
                      }}
                      className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span>{t('Client Dashboard')}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    {isManager && (
                      <button
                        onClick={() => {
                          onNavigate('admin');
                          setUserDropdownOpen(false);
                        }}
                        className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30 flex items-center justify-between"
                      >
                        <span>{t('Manager Admin Console')}</span>
                        <ShieldAlert className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={toggleTheme}
                      aria-pressed={theme === 'dark'}
                      className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-500" />}
                        {t(theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme')}
                      </span>
                      <span className={`relative h-5 w-9 rounded-full transition-colors ${theme === 'dark' ? 'bg-[#A32A29]' : 'bg-slate-300 dark:bg-slate-600'}`}>
                        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${theme === 'dark' ? 'translate-x-4' : 'translate-x-0.5'}`} />
                      </span>
                    </button>
                    <button
                      onClick={() => {
                        logout();
                        setUserDropdownOpen(false);
                      }}
                      className="mt-1 w-full rounded-xl border-t border-slate-100 px-3 py-3 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/30 flex items-center gap-2"
                    >
                      <span>{t('Sign out')}</span>
                    </button>
                    </div>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        onNavigate('banking');
                        setUserDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {t('Client Sign In / Register')}
                    </button>
                    <button
                      onClick={() => {
                        onNavigate('admin');
                        setUserDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-[#A32A29] hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1.5"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>{t('Manager Login')}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="border-b border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 dark:border-slate-800 dark:bg-slate-900 xl:hidden">
          <div className="flex flex-col space-y-2 text-sm font-semibold">
            <button
              onClick={() => {
                onNavigate('landing');
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t('Home')}
            </button>
            <button
              onClick={() => {
                onNavigate('business');
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t('Business Banking')}
            </button>
            <button
              onClick={() => {
                onNavigate('personal');
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t('Personal Banking')}
            </button>
            <button
              onClick={() => {
                onNavigate('banking');
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t('Online Banking')}
            </button>
          </div>
          <div className="flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              onClick={onOpenNotifications}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
              {t('Notifications')}{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
            <button
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              {t(theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme')}
            </button>
          </div>
          <label className="flex items-center gap-2 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <Globe className="h-4 w-4 text-[#A32A29]" />
            <span>{t('Language')}</span>
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value as typeof language)}
              aria-label={t('Language selector')}
              className="ml-auto rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              {languageOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
            </select>
          </label>
        </div>
      )}
    </header>
  );
};
