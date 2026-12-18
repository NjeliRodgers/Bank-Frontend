import { describe, expect, it } from 'vitest';
import { AccountProductRequirements } from '../types/index.js';
import { createAccountProductFieldKey, validateAccountProductRequirements } from './accountRequirements.js';

describe('account product requirements', () => {
  it('creates valid unique field identifiers from customer-facing labels', () => {
    const first = createAccountProductFieldKey('Registered Business Name', []);
    const second = createAccountProductFieldKey('Registered Business Name', [{ key: first, label: '', type: 'text', required: true }]);

    expect(first).toBe('registered_business_name');
    expect(second).toBe('registered_business_name_2');
    expect(first).toMatch(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/);
  });

  it('rejects duplicate document labels and invalid dropdown choices before save', () => {
    const duplicateDocuments: AccountProductRequirements = {
      fields: [],
      documents: ['Proof of identity', 'proof of identity'],
    };
    const emptyDropdown: AccountProductRequirements = {
      fields: [{ key: 'account_type', label: 'Account type', type: 'select', required: true, options: [''] }],
      documents: [],
    };

    expect(validateAccountProductRequirements(duplicateDocuments)).toMatch(/unique/i);
    expect(validateAccountProductRequirements(emptyDropdown)).toMatch(/dropdown/i);
  });
});
