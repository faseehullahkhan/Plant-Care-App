import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { PaymentOverview, Plan } from '../types';
import { formatPkr } from '../services/planService';
import { submitPayment } from '../services/paymentService';
import { CheckIcon, ClipboardCopyIcon, LoaderIcon, XIcon } from './Icons';

interface PaymentSheetProps {
  plan: Plan;
  payment: PaymentOverview;
  onClose: () => void;
  onSent: () => void;
}

const CopyRow: React.FC<{ label: string; value: string; copy: string }> = ({ label, value, copy }) => {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(copy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* the number is on screen, so it can be typed */ }
  };
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="text-sm text-gray-600 dark:text-gray-400">{label}</p>
        <p className="text-xl font-bold text-gray-900 dark:text-white break-all">{value}</p>
      </div>
      <button type="button" onClick={onCopy} aria-label={`Copy ${label}`} className="shrink-0 h-10 px-4 inline-flex items-center gap-1.5 rounded-full bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200 text-sm font-bold">
        {copied ? <><CheckIcon className="w-4 h-4" /> Copied</> : <><ClipboardCopyIcon className="w-4 h-4" /> Copy</>}
      </button>
    </div>
  );
};

/** Pay with JazzCash (or any bank app), then send the transaction ID. */
export const PaymentSheet: React.FC<PaymentSheetProps> = ({ plan, payment, onClose, onSent }) => {
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [transactionId, setTransactionId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const amount = period === 'year' && plan.yearlyPricePkr ? plan.yearlyPricePkr : plan.pricePkr;
  const till = payment.accountKind === 'till';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await submitPayment(plan.id, period, transactionId);
      onSent();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This did not work. Please try again.');
      setBusy(false);
    }
  };

  // Placed at the end of the page, so the tab bar can't cover the pay button
  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4 animate-fade-in" role="dialog" aria-modal="true" aria-label={`Get ${plan.name}`}>
      <form onSubmit={handleSubmit} className="w-full max-w-md max-h-[94dvh] flex flex-col bg-white dark:bg-slate-800 rounded-t-[28px] sm:rounded-[28px] shadow-2xl animate-fade-in-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Get {plan.name}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-full text-gray-500 dark:text-gray-400"><XIcon className="w-6 h-6" /></button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto">
          {plan.yearlyPricePkr && (
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="How long">
              {([['month', '1 month', plan.pricePkr, ''], ['year', '1 year', plan.yearlyPricePkr, '2 months free']] as const).map(([value, label, price, extra]) => (
                <button key={value} type="button" role="radio" aria-checked={period === value} onClick={() => setPeriod(value)}
                  className={`text-left p-4 rounded-[20px] border-2 ${period === value ? 'border-green-600 dark:border-green-400 bg-green-50 dark:bg-green-900/40' : 'border-gray-200 dark:border-slate-600'}`}>
                  <span className="block font-bold text-gray-900 dark:text-white">{label}</span>
                  <span className="block text-gray-700 dark:text-gray-300">{formatPkr(price)}</span>
                  <span className="block h-5 text-sm text-green-700 dark:text-green-400">{extra}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <p className="font-bold text-gray-900 dark:text-gray-100">1. Send the money</p>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {till ? 'In the JazzCash app, choose Till payment and enter this Till ID.' : 'In JazzCash, choose Send money to a JazzCash account and enter this number.'}
            </p>
            <div className="mt-3 px-4 rounded-[20px] bg-gray-50 dark:bg-slate-700/40 border border-gray-200 dark:border-slate-600 divide-y divide-gray-200 dark:divide-slate-600">
              <CopyRow label={till ? 'Till ID' : 'JazzCash number'} value={payment.accountNumber} copy={payment.accountNumber} />
              <CopyRow label="Amount" value={formatPkr(amount)} copy={String(amount)} />
              <p className="py-3 text-sm text-gray-600 dark:text-gray-400">Check that the name shown is <span className="font-bold text-gray-900 dark:text-white">{payment.accountTitle}</span>.</p>
            </div>
          </div>

          <div>
            <label htmlFor="transaction-id" className="font-bold text-gray-900 dark:text-gray-100">2. Enter the transaction ID</label>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">It's the TID in the SMS or receipt you get after paying. Never share your MPIN or OTP, not even with us.</p>
            <input id="transaction-id" value={transactionId} onChange={e => setTransactionId(e.target.value)} required maxLength={50} autoComplete="off" autoCapitalize="characters" placeholder="For example, 012345678901"
              className="mt-3 w-full h-12 px-4 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-green-500" />
            {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
          </div>

          <p className="text-sm text-gray-600 dark:text-gray-400">
            We check each payment ourselves, then your plan starts. There are no automatic charges: the plan ends on its date unless you renew.
          </p>
        </div>

        <div className="px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-gray-200 dark:border-slate-700">
          <button type="submit" disabled={busy || transactionId.trim().length < 6} className="w-full h-12 rounded-lg bg-green-600 text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50">
            {busy && <LoaderIcon className="w-5 h-5 animate-spin" />} I have paid {formatPkr(amount)}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
};
