import React, { useState } from 'react';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { AccountProductField, AccountProductRequirements } from '../types/index.js';
import { createAccountProductFieldKey, validateAccountProductRequirements } from '../utils/accountRequirements.js';

const fieldTypes: Array<{ value: AccountProductField['type']; label: string }> = [
  { value: 'text', label: 'Short answer' },
  { value: 'textarea', label: 'Long answer' },
  { value: 'email', label: 'Email address' },
  { value: 'tel', label: 'Phone number' },
  { value: 'date', label: 'Date' },
  { value: 'number', label: 'Amount or number' },
  { value: 'select', label: 'Dropdown choices' },
  { value: 'checkbox', label: 'Confirmation checkbox' },
];

interface AccountProductRequirementsEditorProps {
  value: AccountProductRequirements;
  onChange: (requirements: AccountProductRequirements) => void;
  idPrefix: string;
  disabled?: boolean;
}

export const AccountProductRequirementsEditor: React.FC<AccountProductRequirementsEditorProps> = ({
  value,
  onChange,
  idPrefix,
  disabled = false,
}) => {
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<AccountProductField['type']>('text');
  const [documentName, setDocumentName] = useState('');
  const [editorError, setEditorError] = useState('');
  const validationError = validateAccountProductRequirements(value);

  const updateField = (index: number, patch: Partial<AccountProductField>) => {
    onChange({
      ...value,
      fields: value.fields.map((field, fieldIndex) => fieldIndex === index ? { ...field, ...patch } : field),
    });
    setEditorError('');
  };

  const addField = () => {
    const label = fieldLabel.trim();
    if (!label || label.length > 160) {
      setEditorError('Enter a question label between 1 and 160 characters.');
      return;
    }
    if (value.fields.length >= 80) {
      setEditorError('A product can have up to 80 application questions.');
      return;
    }
    const newField: AccountProductField = {
      key: createAccountProductFieldKey(label, value.fields),
      label,
      type: fieldType,
      required: true,
      ...(fieldType === 'select' ? { options: [''] } : {}),
    };
    onChange({ ...value, fields: [...value.fields, newField] });
    setFieldLabel('');
    setFieldType('text');
    setEditorError('');
  };

  const addDocument = () => {
    const name = documentName.trim();
    if (!name || name.length > 160) {
      setEditorError('Enter a supporting-document name between 1 and 160 characters.');
      return;
    }
    if (value.documents.length >= 20) {
      setEditorError('A product can have up to 20 supporting documents.');
      return;
    }
    if (value.documents.some((existing) => existing.trim().toLowerCase() === name.toLowerCase())) {
      setEditorError('That supporting-document name is already in the list.');
      return;
    }
    onChange({ ...value, documents: [...value.documents, name] });
    setDocumentName('');
    setEditorError('');
  };

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
      <div>
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Application form setup</h4>
        <p className="mt-1 text-[11px] leading-5 text-slate-500">
          Add the questions and supporting documents customers need for this account. Customers will see your labels and guidance in their application.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">Application questions</h5>
            <p className="text-[10px] text-slate-500">{value.fields.length}/80 questions</p>
          </div>
        </div>

        {value.fields.map((field, index) => {
          const fieldId = `${idPrefix}-field-${index}`;
          return (
            <article key={field.key} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]">
                <label htmlFor={`${fieldId}-label`} className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Question shown to customers
                  <input
                    id={`${fieldId}-label`}
                    type="text"
                    maxLength={160}
                    required
                    disabled={disabled}
                    value={field.label}
                    onChange={(event) => updateField(index, { label: event.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>
                <label htmlFor={`${fieldId}-type`} className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Answer format
                  <select
                    id={`${fieldId}-type`}
                    disabled={disabled}
                    value={field.type}
                    onChange={(event) => {
                      const type = event.target.value as AccountProductField['type'];
                      updateField(index, {
                        type,
                        ...(type === 'select' && !field.options?.length ? { options: [''] } : {}),
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800"
                  >
                    {fieldTypes.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange({ ...value, fields: value.fields.filter((_, fieldIndex) => fieldIndex !== index) })}
                  aria-label={`Remove question: ${field.label || `Question ${index + 1}`}`}
                  className="self-end rounded-lg border border-rose-200 p-2 text-rose-700 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <label htmlFor={`${fieldId}-help`} className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Guidance for the customer <span className="font-normal text-slate-500">(optional)</span>
                <textarea
                  id={`${fieldId}-help`}
                  rows={2}
                  maxLength={500}
                  disabled={disabled}
                  value={field.helpText ?? ''}
                  onChange={(event) => updateField(index, { helpText: event.target.value })}
                  placeholder="Explain what information the customer should provide."
                  className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800"
                />
              </label>

              {field.type === 'select' && (
                <fieldset className="space-y-2">
                  <legend className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Dropdown choices</legend>
                  {(field.options ?? []).map((option, optionIndex) => (
                    <div key={`${fieldId}-option-${optionIndex}`} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={120}
                        disabled={disabled}
                        aria-label={`Choice ${optionIndex + 1}`}
                        value={option}
                        onChange={(event) => {
                          const options = [...(field.options ?? [])];
                          options[optionIndex] = event.target.value;
                          updateField(index, { options });
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800"
                        placeholder={`Choice ${optionIndex + 1}`}
                      />
                      <button
                        type="button"
                        disabled={disabled || (field.options?.length ?? 0) <= 1}
                        onClick={() => updateField(index, { options: (field.options ?? []).filter((_, choiceIndex) => choiceIndex !== optionIndex) })}
                        aria-label={`Remove choice ${optionIndex + 1}`}
                        className="rounded-lg border border-slate-200 px-2 text-slate-500 disabled:opacity-40 dark:border-slate-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={disabled || (field.options?.length ?? 0) >= 50}
                    onClick={() => updateField(index, { options: [...(field.options ?? []), ''] })}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A32A29] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add choice
                  </button>
                </fieldset>
              )}

              <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={field.required}
                  onChange={(event) => updateField(index, { required: event.target.checked })}
                  className="accent-[#A32A29]"
                />
                Customer must answer this question
              </label>
            </article>
          );
        })}

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
          <label htmlFor={`${idPrefix}-new-question`} className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            Add a question
            <input
              id={`${idPrefix}-new-question`}
              type="text"
              maxLength={160}
              disabled={disabled || value.fields.length >= 80}
              value={fieldLabel}
              onChange={(event) => setFieldLabel(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addField();
                }
              }}
              placeholder="For example: Registered business name"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label htmlFor={`${idPrefix}-new-question-type`} className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            Answer format
            <select
              id={`${idPrefix}-new-question-type`}
              disabled={disabled || value.fields.length >= 80}
              value={fieldType}
              onChange={(event) => setFieldType(event.target.value as AccountProductField['type'])}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-900"
            >
              {fieldTypes.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <button
            type="button"
            disabled={disabled || value.fields.length >= 80}
            onClick={addField}
            className="inline-flex items-center justify-center gap-1 self-end rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50 dark:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add question
          </button>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <div>
            <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">Supporting documents</h5>
            <p className="text-[10px] text-slate-500">{value.documents.length}/20 documents · PDF, JPEG, or PNG</p>
          </div>
          <FileText className="h-4 w-4 text-slate-400" />
        </div>
        <div className="space-y-2">
          {value.documents.map((document, index) => (
            <div key={`${idPrefix}-document-${index}`} className="flex gap-2">
              <input
                type="text"
                maxLength={160}
                disabled={disabled}
                aria-label={`Supporting document ${index + 1}`}
                value={document}
                onChange={(event) => {
                  const documents = [...value.documents];
                  documents[index] = event.target.value;
                  onChange({ ...value, documents });
                  setEditorError('');
                }}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-900"
                placeholder="For example: Proof of identity"
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...value, documents: value.documents.filter((_, documentIndex) => documentIndex !== index) })}
                aria-label={`Remove supporting document ${document || index + 1}`}
                className="rounded-lg border border-rose-200 p-2 text-rose-700 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={160}
            disabled={disabled || value.documents.length >= 20}
            aria-label="New supporting document name"
            value={documentName}
            onChange={(event) => setDocumentName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addDocument();
              }
            }}
            placeholder="For example: Proof of address"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="button"
            disabled={disabled || value.documents.length >= 20}
            onClick={addDocument}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-700 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200"
          >
            <Plus className="h-3.5 w-3.5" /> Add document
          </button>
        </div>
      </div>

      {(editorError || validationError) && (
        <p role="alert" className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
          {editorError || validationError}
        </p>
      )}
    </section>
  );
};
