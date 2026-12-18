import React from 'react';
import { WifiOff } from 'lucide-react';
import { useBank } from '../context/BankContext.js';

export const OfflineBanner: React.FC = () => {
  const { isOnline } = useBank();

  if (isOnline) return null;

  return (
    <div className="bg-amber-600 text-white px-4 py-2 text-xs font-medium shadow-inner">
      <div className="flex items-center gap-2 max-w-4xl mx-auto w-full">
        <WifiOff className="w-4 h-4 shrink-0 animate-pulse text-amber-200" />
        <span>
          <strong>You are offline.</strong> Balances and transactions cannot be updated until your connection returns.
        </span>
      </div>
    </div>
  );
};
