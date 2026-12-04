import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { LoaderIcon } from '../Icons';
import { LogoMark } from '../Logo';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { checkPasswordStrength, PasswordStrength } from '../../utils/passwordStrength';
import { APP_NAME } from '../../config';

// Shown after the user opens the "reset password" link from their email.
export const SetNewPasswordForm: React.FC = () => {
  const { setNewPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [strength, setStrength] = useState<PasswordStrength>({ score: 0, label: 'Too short', color: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters long.');
    if (password !== confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      await setNewPassword(password); // then the app opens the dashboard
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the password.');
      setLoading(false);
    }
  };

  const inputClass = 'mt-1 w-full px-4 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center items-center gap-3 mb-6">
          <LogoMark className="w-12 h-12" />
          <h1 className="text-4xl font-extrabold text-gray-900 dark:text-gray-100">{APP_NAME}</h1>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-6 sm:p-8">
          <h2 className="text-2xl font-bold text-center text-gray-800 dark:text-gray-100 mb-1">Choose a new password</h2>
          <p className="text-center text-gray-600 dark:text-gray-400 mb-6">You're almost back in.</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300">New password</label>
              <input id="new-password" type="password" value={password} className={inputClass} required autoFocus
                onChange={(e) => { setPassword(e.target.value); setStrength(checkPasswordStrength(e.target.value)); }} />
              <PasswordStrengthMeter {...strength} />
            </div>
            <div>
              <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Confirm new password</label>
              <input id="confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} required />
            </div>
            {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full flex justify-center py-3 px-4 rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400">
              {loading ? <LoaderIcon className="w-5 h-5 animate-spin" /> : 'Save new password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
