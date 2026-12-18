import React, { useCallback, useEffect, useState } from 'react';
import { Fingerprint, ShieldCheck, X, Trash2 } from 'lucide-react';
import { api } from '../services/api.js';
import { WebAuthnService } from '../services/webauthn.js';
import { useAuth } from '../context/AuthContext.js';
import { useBank } from '../context/BankContext.js';

interface Device {
  id: string;
  deviceName: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Email two-factor enrollment and passkey management for the signed-in customer. */
export const SecurityPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user, refreshUser } = useAuth();
  const { notify } = useBank();
  const [twoFactor, setTwoFactor] = useState<boolean>(!!user?.twoFactorEnabled);
  const [devices, setDevices] = useState<Device[]>([]);
  const [password, setPassword] = useState('');
  const [enrollmentCode, setEnrollmentCode] = useState('');
  const [enrollmentPending, setEnrollmentPending] = useState(false);
  const [enrollmentDestination, setEnrollmentDestination] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await api.getSecurity();
    if (res.error) return setError(res.error);
    setTwoFactor(!!res.twoFactorEnabled);
    setDevices(res.credentials ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleTwoFactor = async () => {
    if (!password) return setError('Enter your password to confirm this change.');
    setBusy(true);
    setError('');
    if (!twoFactor) {
      const res = await api.beginTwoFactorEnrollment(password);
      setBusy(false);
      if (res.error) return setError(res.error);
      setPassword('');
      setEnrollmentPending(true);
      setEnrollmentDestination(res.destinationMasked ?? user?.email ?? '');
      return;
    }

    const res = await api.updateSecurity(false, password);
    setBusy(false);
    if (res.error) return setError(res.error);
    setPassword('');
    setTwoFactor(res.twoFactorEnabled);
    await refreshUser();
    notify('Security updated', res.twoFactorEnabled ? 'Email verification is now required at sign-in.' : 'Email verification at sign-in is off.', 'security');
  };

  const verifyTwoFactorEnrollment = async () => {
    setBusy(true);
    setError('');
    const res = await api.verifyTwoFactorEnrollment(enrollmentCode);
    setBusy(false);
    if (res.error) return setError(res.error);
    setEnrollmentPending(false);
    setEnrollmentCode('');
    setTwoFactor(true);
    await refreshUser();
    notify('Two-factor enabled', 'Your email must be verified after your password at sign-in.', 'security');
  };

  const addDevice = async () => {
    setBusy(true);
    setError('');
    const res = await WebAuthnService.register(navigator.platform || 'This device');
    setBusy(false);
    if (!res.success) return setError(res.error || 'Could not register this device.');
    await Promise.all([load(), refreshUser()]);
    notify('Passkey added', 'You can now sign in and verify sensitive card-detail access with this passkey.', 'security');
  };

  const removeDevice = async (id: string) => {
    setBusy(true);
    const res = await api.removeBiometricDevice(id);
    setBusy(false);
    if (res.error) return setError(res.error);
    await Promise.all([load(), refreshUser()]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-white" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#A32A29]" /> Security settings
        </h3>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Two-factor authentication</div>
            <div className="text-[11px] text-slate-500">Password plus a 6-digit code emailed to {user?.email} at sign-in</div>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${twoFactor ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
              {twoFactor ? 'ON' : 'OFF'}
            </span>
          </div>
          {enrollmentPending ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void verifyTwoFactorEnrollment();
              }}
              className="space-y-2"
            >
              <p className="text-[11px] text-slate-500">Enter the 5-minute verification code sent to {enrollmentDestination} to finish setup.</p>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={enrollmentCode}
                onChange={(event) => setEnrollmentCode(event.target.value.replace(/\D/g, ''))}
                aria-label="Two-factor enrollment code"
                placeholder="6-digit code"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                required
              />
              <button
                type="submit"
                disabled={busy || enrollmentCode.length !== 6}
                className="w-full py-2 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 text-white text-xs font-bold disabled:opacity-60"
              >
                {busy ? 'Verifying…' : 'Verify and enable'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEnrollmentPending(false);
                  setEnrollmentCode('');
                  setError('');
                }}
                disabled={busy}
                className="w-full py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-60"
              >
                Cancel setup
              </button>
            </form>
          ) : (
            <>
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Current password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-label="Current password to change two-factor authentication"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
              <button
                onClick={() => void toggleTwoFactor()}
                disabled={busy}
                className="w-full py-2 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 text-white text-xs font-bold disabled:opacity-60"
              >
                {twoFactor ? 'Turn off' : 'Turn on'}
              </button>
            </>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Fingerprint className="w-4 h-4 text-[#A32A29]" /> Passkeys
          </div>
          <p className="text-[11px] text-slate-500">Use your device PIN, fingerprint, or face. A passkey is required before card number and CVV can be revealed.</p>
          {devices.length === 0 && <p className="text-[11px] text-slate-500">Not enabled. Add a passkey for sign-in and card-security verification.</p>}
          {devices.map((d) => (
            <div key={d.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-100">{d.deviceName}</div>
                <div className="text-[10px] text-slate-500">
                  Added {new Date(d.createdAt).toLocaleDateString()}
                  {d.lastUsedAt ? ` · last used ${new Date(d.lastUsedAt).toLocaleDateString()}` : ''}
                </div>
              </div>
              <button onClick={() => removeDevice(d.id)} disabled={busy} className="text-slate-400 hover:text-red-600" aria-label="Remove device">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button
            onClick={addDevice}
            disabled={busy || !WebAuthnService.isSupported()}
            className="w-full py-2 rounded-xl bg-[#A32A29] hover:bg-[#881337] text-white text-xs font-bold disabled:opacity-60"
          >
            {WebAuthnService.isSupported() ? 'Add a passkey' : 'Use HTTPS or localhost in a supported browser'}
          </button>
        </div>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
};
