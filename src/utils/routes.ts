export type ViewName = 'landing' | 'banking' | 'admin' | 'business' | 'personal';

/** One URL per page. Everything else in the app is reached through these. */
export const ROUTES = {
  landing: '/',
  personal: '/personal-banking',
  business: '/business-banking',
  banking: '/online-banking',
  bankingLogin: '/online-banking/login',
  bankingRegister: '/online-banking/register',
  bankingTransfer: '/online-banking/transfer',
  bankingWire: '/online-banking/international-wire',
  bankingExchange: '/online-banking/exchange',
  admin: '/manager',
  adminLogin: '/manager/login',
} as const;

export const pathForView = (view: ViewName): string => {
  switch (view) {
    case 'landing':
      return ROUTES.landing;
    case 'personal':
      return ROUTES.personal;
    case 'business':
      return ROUTES.business;
    case 'banking':
      return ROUTES.banking;
    case 'admin':
      return ROUTES.admin;
  }
};

export const viewForPath = (pathname: string): ViewName | 'other' => {
  if (pathname === '/') return 'landing';
  if (pathname.startsWith('/personal-banking')) return 'personal';
  if (pathname.startsWith('/business-banking')) return 'business';
  if (pathname.startsWith('/online-banking')) return 'banking';
  if (pathname.startsWith('/manager')) return 'admin';
  return 'other';
};
