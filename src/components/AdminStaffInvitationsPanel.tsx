import React, { useCallback, useEffect, useState } from 'react';
import { Copy, RefreshCw, ShieldPlus, Trash2 } from 'lucide-react';
import { api } from '../services/api.js';
import { StaffInvitation, StaffInvitationRole } from '../types/index.js';

function invitationStatus(invitation: StaffInvitation): string {
  if (invitation.usedAt) return 'Used';
  if (invitation.revokedAt) return 'Revoked';
  if (Date.parse(invitation.expiresAt) <= Date.now()) return 'Expired';
  if (invitation.attemptsUsed >= invitation.attemptsLimit) return 'Attempts exhausted';
  return 'Active';
}

export const AdminStaffInvitationsPanel: React.FC = () => {
  const [invitations, setInvitations] = useState<StaffInvitation[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffInvitationRole>('admin');
  const [referralLink, setReferralLink] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setInvitations(await api.getStaffInvitations());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load staff invitations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    setReferralLink('');
    try {
      const created = await api.createStaffInvitation({ email, role });
      setReferralLink(`${window.location.origin}/manager/invite/${encodeURIComponent(created.referralToken)}`);
      setEmail('');
      setNotice(`Invitation created for ${created.email}. Copy the link now; it will not be shown again.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create the staff invitation.');
    } finally {
      setSaving(false);
    }
  };

  const revokeInvitation = async (invitation: StaffInvitation) => {
    if (!window.confirm(`Revoke the invitation for ${invitation.email}?`)) return;
    setError('');
    setNotice('');
    try {
      await api.revokeStaffInvitation(invitation.id);
      setNotice(`Invitation for ${invitation.email} revoked.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to revoke the staff invitation.');
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setNotice('Referral link copied.');
    } catch {
      setError('Could not access the clipboard. Select and copy the referral link manually.');
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-rose-50 p-2 text-[#A32A29] dark:bg-rose-950/40 dark:text-rose-300">
            <ShieldPlus className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Staff invitations</h2>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">
              Create an email-bound referral link for an Admin or Super Admin. Each invitation expires after seven days
              and allows up to two matching-email signup submissions.
            </p>
          </div>
        </div>

        <form onSubmit={(event) => void createInvitation(event)} className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Invitee email
            <input
              type="email"
              required
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              placeholder="name@example.com"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Staff role
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as StaffInvitationRole)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#A32A29] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="self-end rounded-xl bg-[#A32A29] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60"
          >
            {saving ? 'Creating…' : 'Create referral link'}
          </button>
        </form>

        {referralLink && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
            <label htmlFor="staff-referral-link" className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
              One-time referral link
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="staff-referral-link"
                readOnly
                value={referralLink}
                className="min-w-0 flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-emerald-900 dark:bg-slate-900 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => void copyLink()}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
          </div>
        )}
        {notice && <p role="status" className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">{notice}</p>}
        {error && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent invitations</h3>
            <p className="mt-1 text-[11px] text-slate-500">Referral tokens are never returned in this list.</p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            aria-label="Refresh invitations"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="pb-2 pr-3">Email</th>
                <th className="pb-2 pr-3">Role</th>
                <th className="pb-2 pr-3">Status</th>
                <th className="pb-2 pr-3">Submissions</th>
                <th className="pb-2 pr-3">Expires</th>
                <th className="pb-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {invitations.map((invitation) => {
                const status = invitationStatus(invitation);
                const canRevoke = status === 'Active';
                return (
                  <tr key={invitation.id}>
                    <td className="py-3 pr-3 font-medium text-slate-800 dark:text-slate-200">{invitation.email}</td>
                    <td className="py-3 pr-3">{invitation.role === 'super_admin' ? 'Super Admin' : 'Admin'}</td>
                    <td className="py-3 pr-3">{status}</td>
                    <td className="py-3 pr-3 tabular-nums">{invitation.attemptsUsed}/{invitation.attemptsLimit}</td>
                    <td className="py-3 pr-3">{new Date(invitation.expiresAt).toLocaleDateString()}</td>
                    <td className="py-3">
                      {canRevoke && (
                        <button
                          type="button"
                          onClick={() => void revokeInvitation(invitation)}
                          aria-label={`Revoke invitation for ${invitation.email}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1.5 text-[10px] font-bold text-rose-700 dark:border-rose-900 dark:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" /> Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loading && invitations.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">No staff invitations yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
