import React, { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import type { CountryCode } from 'libphonenumber-js';
import { api } from '../services/api.js';
import { countriesWithCallingCodes, phoneNumberForCountry } from '../utils/phone.js';

interface InvitationPreview {
  email: string;
  role: 'admin' | 'super_admin';
  expiresAt: string;
  attemptsRemaining: number;
}

export const StaffInvitationPage: React.FC = () => {
  const { token = '' } = useParams();
  const [invitation, setInvitation] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [country, setCountry] = useState<CountryCode | ''>('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void api.previewStaffInvitation(token)
      .then((preview) => {
        if (active) setInvitation(preview);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'This staff invitation is invalid or unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!invitation) return;
    setError('');
    setSuccess('');
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    if (!country) {
      setError('Choose a country code before entering a phone number.');
      return;
    }
    const internationalPhone = phoneNumberForCountry(phone, country);
    if (!internationalPhone) {
      setError('Enter a valid phone number for the selected country.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.acceptStaffInvitation({
        token,
        email: invitation.email,
        name,
        phone: internationalPhone,
        password,
      });
      setSuccess(`Your ${invitation.role === 'super_admin' ? 'Super Admin' : 'Admin'} account was created. A verification code was sent to ${result.destinationMasked}.`);
      setInvitation(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create the staff account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-12">
      <section className="w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="rounded-2xl bg-rose-50 p-3 text-[#A32A29] dark:bg-rose-950/40 dark:text-rose-300">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Staff account invitation</h1>
            <p className="mt-1 text-xs text-slate-500">Secure, email-bound staff registration</p>
          </div>
        </div>

        {loading && <p className="py-8 text-center text-sm text-slate-500">Checking referral link…</p>}
        {!loading && invitation && (
          <>
            <div className="mb-5 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800">
              <p><span className="font-semibold text-slate-500">Invited email:</span> <span className="font-bold text-slate-900 dark:text-white">{invitation.email}</span></p>
              <p className="mt-2"><span className="font-semibold text-slate-500">Role:</span> <span className="font-bold text-slate-900 dark:text-white">{invitation.role === 'super_admin' ? 'Super Admin' : 'Admin'}</span></p>
              <p className="mt-2 text-slate-500">{invitation.attemptsRemaining} signup submission{invitation.attemptsRemaining === 1 ? '' : 's'} remaining. Expires {new Date(invitation.expiresAt).toLocaleString()}.</p>
            </div>

            <form onSubmit={(event) => void submit(event)} className="space-y-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full name
                <input
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={255}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800"
                />
              </label>

              <div>
                <label htmlFor="staff-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Phone number</label>
                <div className="mt-1 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-2">
                  <select
                    aria-label="Country code"
                    required
                    value={country}
                    onChange={(event) => {
                      setCountry(countriesWithCallingCodes.find(({ country: code }) => code === event.target.value)?.country ?? '');
                      setPhone('');
                    }}
                    className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select country code</option>
                    {countriesWithCallingCodes.map(({ country: code, name: countryName, callingCode }) => (
                      <option key={code} value={code}>{countryName} (+{callingCode})</option>
                    ))}
                  </select>
                  <div className="flex min-w-0 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:ring-2 focus-within:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800">
                    <span className="mr-2 shrink-0 text-xs text-slate-500">
                      {country ? `+${countriesWithCallingCodes.find(({ country: code }) => code === country)?.callingCode}` : '+'}
                    </span>
                    <input
                      id="staff-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      disabled={!country}
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      className="min-w-0 w-full bg-transparent py-2.5 text-xs outline-none disabled:cursor-not-allowed"
                      placeholder={country ? 'Phone number' : 'Select country code'}
                    />
                  </div>
                </div>
              </div>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
                <span className="mt-1 flex rounded-xl border border-slate-200 bg-slate-50 focus-within:ring-2 focus-within:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-xs outline-none"
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="px-3 text-slate-500">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
                <span className="mt-1 block font-normal text-slate-500">Use at least 8 characters with a letter and a number.</span>
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Confirm password
                <span className="mt-1 flex rounded-xl border border-slate-200 bg-slate-50 focus-within:ring-2 focus-within:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-xs outline-none"
                  />
                  <button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'} className="px-3 text-slate-500">
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>

              {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#A32A29] py-3 text-xs font-bold text-white disabled:opacity-60"
              >
                {submitting ? 'Creating account…' : 'Create staff account'}
              </button>
            </form>
          </>
        )}

        {!loading && !invitation && !success && (
          <div className="py-5 text-center">
            {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
            <p className="mt-3 text-xs text-slate-500">Ask the inviting Super Admin for a valid referral link if you believe this is a mistake.</p>
          </div>
        )}

        {success && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            <p role="status">{success}</p>
            <p className="mt-3"><Link to="/manager/login" className="font-bold underline">Continue to staff sign in</Link> to verify your email.</p>
          </div>
        )}
      </section>
    </main>
  );
};
