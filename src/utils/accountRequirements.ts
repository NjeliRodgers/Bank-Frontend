import { AccountProductField, AccountProductRequirements } from '../types/index.js';

const fieldTypes = new Set<AccountProductField['type']>([
  'text',
  'textarea',
  'email',
  'tel',
  'date',
  'number',
  'select',
  'checkbox',
]);

export function createAccountProductFieldKey(label: string, fields: AccountProductField[]): string {
  const normalized = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'question';
  const base = (/^[a-z]/.test(normalized) ? normalized : `field_${normalized}`).slice(0, 64);
  const existing = new Set(fields.map((field) => field.key.toLowerCase()));
  let candidate = base;
  let suffix = 2;
  while (existing.has(candidate.toLowerCase())) {
    const ending = `_${suffix}`;
    candidate = `${base.slice(0, 64 - ending.length)}${ending}`;
    suffix += 1;
  }
  return candidate;
}

export function validateAccountProductRequirements(requirements: AccountProductRequirements): string | null {
  if (requirements.fields.length > 80) return 'Add no more than 80 application questions.';
  if (requirements.documents.length > 20) return 'Add no more than 20 supporting documents.';

  const keys = new Set<string>();
  for (const field of requirements.fields) {
    const key = field.key.toLowerCase();
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(field.key) || keys.has(key)) {
      return 'Each question needs a unique field identifier. Remove and add the question again if needed.';
    }
    keys.add(key);
    if (!field.label.trim() || field.label !== field.label.trim() || field.label.length > 160) {
      return 'Question labels must be 1–160 characters without leading or trailing spaces.';
    }
    if (!fieldTypes.has(field.type)) return 'Choose a supported question type.';
    if (field.helpText !== undefined && field.helpText.length > 500) return 'Question guidance must be no more than 500 characters.';
    if (field.type === 'select') {
      const options = field.options ?? [];
      if (!options.length || options.length > 50 || options.some((option) => !option.trim() || option !== option.trim() || option.length > 120)) {
        return 'Each dropdown question needs 1–50 non-empty choices, each no longer than 120 characters.';
      }
      if (new Set(options.map((option) => option.trim().toLowerCase())).size !== options.length) {
        return 'Dropdown choices must be unique.';
      }
    }
  }

  const documentNames = new Set<string>();
  for (const document of requirements.documents) {
    const normalized = document.trim().toLowerCase();
    if (!normalized || document !== document.trim() || document.length > 160) {
      return 'Document names must be 1–160 characters without leading or trailing spaces.';
    }
    if (documentNames.has(normalized)) return 'Supporting document names must be unique.';
    documentNames.add(normalized);
  }
  return null;
}
