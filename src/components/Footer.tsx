import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone, ArrowUp } from 'lucide-react';
import { ViewName } from '../utils/routes.js';
import { useLanguage } from '../context/LanguageContext.js';

interface FooterProps {
  // Kept so App can pass it; footer links are real URLs handled by the router
  onNavigate?: (view: ViewName) => void;
}

// Contact details and social links come from Bankfrontend/.env (see .env.example).
// Anything left empty is simply not shown.
const contact = {
  address: import.meta.env.VITE_CONTACT_ADDRESS as string | undefined,
  email: import.meta.env.VITE_CONTACT_EMAIL as string | undefined,
  phone: import.meta.env.VITE_CONTACT_PHONE as string | undefined,
};
const socials = [
  { label: 'Facebook', short: 'f', url: import.meta.env.VITE_SOCIAL_FACEBOOK as string | undefined },
  { label: 'X (Twitter)', short: '𝕏', url: import.meta.env.VITE_SOCIAL_X as string | undefined },
  { label: 'Instagram', short: 'in', url: import.meta.env.VITE_SOCIAL_INSTAGRAM as string | undefined },
  { label: 'LinkedIn', short: 'L', url: import.meta.env.VITE_SOCIAL_LINKEDIN as string | undefined },
].filter((s) => !!s.url);

const linkClass = 'hover:text-white transition-colors';

export const Footer: React.FC<FooterProps> = () => {
  const { t } = useLanguage();
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const hasContact = contact.address || contact.email || contact.phone;

  return (
    <footer className="bg-[#0B0F17] text-white pt-16 pb-12 border-t border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-14 border-b border-slate-800">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div aria-hidden="true" className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#A32A29] to-[#6E1616] flex items-center justify-center text-xs font-black tracking-tight text-white shadow-lg shadow-[#A32A29]/20">
                GB
              </div>
              <span className="font-display text-2xl font-black tracking-tight text-white uppercase flex items-center gap-1.5">
                GLOBAL
                <span className="text-[#A32A29]">BANK</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              {t('Digital banking with multi-currency accounts, savings vaults, internal transfers and secure sign-in.')}
            </p>
            {socials.length > 0 && (
              <div className="flex items-center gap-3 pt-2">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="w-8 h-8 rounded-full bg-slate-800 hover:bg-[#A32A29] text-white flex items-center justify-center transition-colors text-xs font-bold"
                  >
                    {s.short}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wide border-b border-[#A32A29] pb-1 inline-block">{t('Company')}</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link to="/" className={linkClass}>{t('Home')}</Link></li>
              <li><Link to="/personal-banking" className={linkClass}>{t('Personal Banking')}</Link></li>
              <li><Link to="/business-banking" className={linkClass}>{t('Business Banking')}</Link></li>
              <li><Link to="/online-banking" className={linkClass}>{t('ONLINE BANKING')}</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wide border-b border-[#A32A29] pb-1 inline-block">{t('Banking')}</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link to="/online-banking/register" className={linkClass}>{t('Open an account')}</Link></li>
              <li><Link to="/online-banking/login" className={linkClass}>{t('Sign In')}</Link></li>
              <li><Link to="/online-banking/transfer" className={linkClass}>{t('Send Money')}</Link></li>
              <li><Link to="/online-banking/international-wire" className={linkClass}>International Transfers (Unavailable)</Link></li>
              <li><Link to="/online-banking/exchange" className={linkClass}>{t('Currency Exchange')}</Link></li>
            </ul>
          </div>
        </div>

        {hasContact && (
          <div className="py-8 border-b border-slate-800 flex flex-col sm:flex-row gap-4 sm:gap-10 text-xs text-slate-400">
            {contact.address && (
              <span className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#A32A29] shrink-0 mt-0.5" />
                <span>{contact.address}</span>
              </span>
            )}
            {contact.email && (
              <a href={`mailto:${contact.email}`} className="flex items-center gap-2.5 hover:text-white">
                <Mail className="w-4 h-4 text-[#A32A29] shrink-0" />
                <span>{contact.email}</span>
              </a>
            )}
            {contact.phone && (
              <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="flex items-center gap-2.5 hover:text-white">
                <Phone className="w-4 h-4 text-[#A32A29] shrink-0" />
                <span>{contact.phone}</span>
              </a>
            )}
          </div>
        )}

        <div className="pt-8 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Global Bank. {t('All rights reserved.')}</p>
        </div>
      </div>

      <button
        onClick={scrollToTop}
        className="absolute bottom-6 right-6 w-10 h-10 rounded-full bg-[#A32A29] hover:bg-[#881337] text-white flex items-center justify-center shadow-lg transition-transform hover:-translate-y-1"
        aria-label={t('Back to top')}
      >
        <ArrowUp className="w-5 h-5" />
      </button>
    </footer>
  );
};
