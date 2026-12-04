import React from 'react';

interface ForgotEmailFormProps {
  onSwitchToLogin: () => void;
}

// For privacy, Peave no longer looks up emails by name (that would let anyone find other people's emails).
export const ForgotEmailForm: React.FC<ForgotEmailFormProps> = ({ onSwitchToLogin }) => (
  <div className="animate-fade-in-up text-center">
    <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-3">Forgot your email?</h2>
    <p className="text-gray-600 dark:text-gray-400 mb-4">
      To keep everyone's account private, we can't look up an email by name.
    </p>
    <ul className="text-left text-sm text-gray-600 dark:text-gray-400 space-y-2 mb-6 list-disc pl-5">
      <li>Search your inboxes for an email from Supabase or Peave (your sign-up confirmation).</li>
      <li>Try the email addresses you use most often on the login page.</li>
      <li>If you still can't get in, create a new account.</li>
    </ul>
    <button
      onClick={onSwitchToLogin}
      className="w-full py-3 px-4 rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700"
    >
      &larr; Back to Log in
    </button>
  </div>
);
