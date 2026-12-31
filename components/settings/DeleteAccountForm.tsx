import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { DELETE_ACCOUNT_URL, PRIVACY_URL } from '../../config';
import { LoaderIcon, TrashIcon } from '../Icons';

export const DeleteAccountForm: React.FC = () => {
  const { currentUser, deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!currentUser) return null;

  const close = () => { setOpen(false); setPassword(''); setError(''); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await deleteAccount(password); // on success the login page appears
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your account could not be deleted. Please try again.');
      setBusy(false);
    }
  };

  return (
    <section className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-gray-200 dark:border-slate-700">
      <div className="p-6">
        <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Privacy and your data</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          See what Peave saves and who it is shared with in the{' '}
          <a href={PRIVACY_URL} target="_blank" rel="noopener" className="font-semibold text-green-700 dark:text-green-400 underline">privacy policy</a>.
        </p>

        <h4 className="mt-6 font-semibold text-gray-800 dark:text-gray-100">Delete my account</h4>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          This removes your account, all your plants and photos, notes, reminders and waitlist place. It can't be undone.{' '}
          <a href={DELETE_ACCOUNT_URL} target="_blank" rel="noopener" className="underline">What gets deleted</a>
        </p>

        {!open ? (
          <button onClick={() => setOpen(true)} className="mt-4 h-11 px-5 inline-flex items-center gap-2 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-900/20">
            <TrashIcon className="w-5 h-5" /> Delete my account
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 animate-fade-in">
            {/* Tells password managers which account this is */}
            <input type="email" autoComplete="username" value={currentUser.email} readOnly hidden />
            <label htmlFor="delete-password" className="block text-sm font-medium text-gray-800 dark:text-gray-200">
              Enter your password to delete <span className="font-semibold break-all">{currentUser.email}</span>
            </label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={busy}
              required
              className="mt-2 w-full px-4 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-red-500"
            />
            {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={close} disabled={busy} className="h-11 px-5 rounded-lg bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 text-gray-800 dark:text-gray-100 text-sm font-semibold">
                Keep my account
              </button>
              <button type="submit" disabled={busy || !password} className="h-11 px-5 inline-flex items-center gap-2 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-60">
                {busy && <LoaderIcon className="w-4 h-4 animate-spin" />} {busy ? 'Deleting…' : 'Delete forever'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};
