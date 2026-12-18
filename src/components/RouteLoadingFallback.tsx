import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext.js';

/**
 * Route-loading feedback: a thin brand-red top progress bar plus skeleton
 * blocks, shown only when loading exceeds 150ms so fast navigations feel
 * instant. Respects prefers-reduced-motion.
 */
export const RouteLoadingFallback: React.FC = () => {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div role="status" aria-live="polite" aria-label={t('Loading page…')}>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[90] h-0.5 overflow-hidden bg-[#A32A29]/15">
        <div className="gb-progress h-full w-2/5 rounded-full bg-[#A32A29]" />
      </div>
      <div aria-hidden="true" className="mx-auto w-full max-w-5xl space-y-4 px-4 py-10">
        <div className="gb-skeleton h-8 w-2/5 rounded-xl" />
        <div className="gb-skeleton h-28 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="gb-skeleton h-24 rounded-2xl" />
          <div className="gb-skeleton h-24 rounded-2xl" />
          <div className="gb-skeleton h-24 rounded-2xl" />
        </div>
        <div className="gb-skeleton h-64 rounded-2xl" />
      </div>
      <span className="sr-only">{t('Loading page…')}</span>
    </div>
  );
};
