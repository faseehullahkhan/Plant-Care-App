import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { LoaderIcon } from '../Icons';

interface ForgotPasswordFormProps {
  onSwitchToLogin: () => void;
}

// Step 1 of resetting a password: we email a secure reset link.
// Step 2 happens in SetNewPasswordForm, after the user opens that link.
export const ForgotPasswordForm: React.FC<ForgotPasswordFormProps> = ({ onSwitchToLogin }) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { sendPasswordReset } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="animate-fade-in-up text-center">
        <h2 className="text-2xl font-bold text-green-700 dark:text-green-300 mb-3">Check your email 📬</h2>
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          If an account exists for <span className="font-semibold">{email}</span>, we've sent a link to reset your password.
          Open it on this device. (Check spam if you don't see it.)
        </p>
        <button onClick={onSwitchToLogin} className="w-full py-3 px-4 rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700">
          &larr; Back to Log in
        </button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up">
      <h2 className="text-2xl font-bold text-center text-gray-800 dark:text-gray-100 mb-1">Reset Your Password</h2>
      <p className="text-center text-gray-600 dark:text-gray-400 mb-6">Enter your email and we'll send you a reset link.</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Email Address
          </label>
          <input
            id="reset-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full px-4 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
            required
            autoFocus
          />
        </div>
        {error && <p className="text-red-500 text-sm text-center">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 dark:disabled:bg-green-800"
        >
          {loading ? <LoaderIcon className="w-5 h-5 animate-spin" /> : 'Send Reset Link'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
        Remember your password?{' '}
        <button onClick={onSwitchToLogin} className="font-medium text-green-600 hover:underline">
          Log in
        </button>
      </p>
    </div>
  );
};
