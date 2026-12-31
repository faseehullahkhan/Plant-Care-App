import React, { useCallback, useEffect, useState } from 'react';
import type { AdminPayment, PaymentOverview } from '../types';
import { decidePayment, formatDate, loadAdminPayments, savePaymentSettings } from '../services/paymentService';
import { formatPkr } from '../services/planService';
import { CheckIcon, LoaderIcon, XIcon } from './Icons';

interface AdminPaymentsProps {
  payment: PaymentOverview;
  onChange: () => void;
}

const planName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);
const card = 'bg-white dark:bg-slate-800 rounded-[24px] border border-gray-200 dark:border-slate-700 p-5';
const input = 'mt-1 w-full h-12 px-4 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-green-500';

const AccountForm: React.FC<AdminPaymentsProps> = ({ payment, onChange }) => {
  const [kind, setKind] = useState(payment.accountKind);
  const [number, setNumber] = useState(payment.accountNumber);
  const [title, setTitle] = useState(payment.accountTitle);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async (enabled: boolean) => {
    setBusy(true);
    setMessage(null);
    try {
      await savePaymentSettings({ enabled, accountKind: kind, accountNumber: number, accountTitle: title });
      setMessage({ ok: true, text: enabled ? 'Saved. Customers can pay now.' : 'Payments are closed. Customers see the waitlist.' });
      onChange();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={`${card} space-y-4`} onSubmit={e => { e.preventDefault(); void save(true); }}>
      <div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Where customers pay</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">{payment.enabled ? 'Payments are open.' : 'Payments are closed. Fill this in to open them.'}</p>
      </div>
      <div>
        <label htmlFor="pay-kind" className="text-sm font-medium text-gray-700 dark:text-gray-300">Type</label>
        <select id="pay-kind" value={kind} onChange={e => setKind(e.target.value as 'till' | 'mobile')} className={input}>
          <option value="till">JazzCash Business Till ID</option>
          <option value="mobile">JazzCash mobile number</option>
        </select>
      </div>
      <div>
        <label htmlFor="pay-number" className="text-sm font-medium text-gray-700 dark:text-gray-300">{kind === 'till' ? 'Till ID' : 'Mobile number'}</label>
        <input id="pay-number" inputMode="numeric" value={number} onChange={e => setNumber(e.target.value)} maxLength={30} required className={input} />
      </div>
      <div>
        <label htmlFor="pay-title" className="text-sm font-medium text-gray-700 dark:text-gray-300">Account name, exactly as JazzCash shows it</label>
        <input id="pay-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={60} required className={input} />
      </div>
      {message && <p role="status" className={`text-sm ${message.ok ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-300'}`}>{message.text}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="h-11 px-5 rounded-lg bg-green-600 text-white font-bold disabled:opacity-60">{payment.enabled ? 'Save' : 'Save and open payments'}</button>
        {payment.enabled && <button type="button" disabled={busy} onClick={() => save(false)} className="h-11 px-5 rounded-lg border border-gray-300 dark:border-slate-600 text-gray-800 dark:text-gray-100 font-semibold">Close payments</button>}
      </div>
    </form>
  );
};

/** The owner's page: check payments in JazzCash, then approve them here. Only admins can load it. */
export const AdminPayments: React.FC<AdminPaymentsProps> = ({ payment, onChange }) => {
  const [payments, setPayments] = useState<AdminPayment[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => loadAdminPayments().then(setPayments).catch(err => setError(err.message)), []);
  useEffect(() => { void load(); }, [load]);

  const decide = async (p: AdminPayment, approve: boolean) => {
    setBusyId(p.id);
    setError('');
    try {
      await decidePayment(p.id, approve, approve ? undefined : 'We could not find this payment in JazzCash. Please check the transaction ID and send it again.');
      setRejecting(null);
      await load();
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This did not work.');
    } finally {
      setBusyId(null);
    }
  };

  const waiting = payments?.filter(p => p.status === 'pending') ?? [];
  const done = payments?.filter(p => p.status !== 'pending') ?? [];
  const now = new Date();
  const thisMonth = done.filter(p => p.status === 'approved' && p.decidedAt && new Date(p.decidedAt).getMonth() === now.getMonth() && new Date(p.decidedAt).getFullYear() === now.getFullYear())
    .reduce((sum, p) => sum + p.amountPkr, 0);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Payments</h2>
        <p className="mt-2 text-gray-600 dark:text-gray-400">Approved this month: <span className="font-bold text-gray-900 dark:text-white">{formatPkr(thisMonth)}</span></p>
      </div>
      {error && <p role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-sm text-red-700 dark:text-red-300">{error}</p>}

      <section className={card}>
        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">To check ({waiting.length})</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Open your JazzCash app and find the transaction ID and the exact amount in your history. Approve only if the money is really there: a customer's word or screenshot is not enough.
        </p>
        {!payments ? <LoaderIcon className="mt-4 w-6 h-6 animate-spin text-green-600" /> : !waiting.length ? (
          <p className="mt-4 text-gray-700 dark:text-gray-300">Nothing to check right now.</p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-200 dark:divide-slate-700">
            {waiting.map(p => (
              <li key={p.id} className="py-4">
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatPkr(p.amountPkr)}</p>
                <p className="mt-1 text-gray-800 dark:text-gray-200">TID <span className="font-bold break-all select-all">{p.transactionId}</span></p>
                <p className="text-sm text-gray-600 dark:text-gray-400 break-words">{planName(p.planId)}, 1 {p.period}. {p.name || 'No name'}, {p.email ?? 'account deleted'}. Sent {formatDate(p.createdAt)}.</p>
                {rejecting === p.id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <span className="text-sm text-gray-800 dark:text-gray-200">Reject this payment?</span>
                    <button onClick={() => decide(p, false)} disabled={busyId === p.id} className="h-11 px-5 rounded-lg bg-red-700 text-white font-bold">Yes, reject</button>
                    <button onClick={() => setRejecting(null)} className="h-11 px-4 rounded-lg text-gray-700 dark:text-gray-300 font-semibold">Go back</button>
                  </div>
                ) : (
                  <div className="mt-3 flex gap-3">
                    <button onClick={() => decide(p, true)} disabled={busyId !== null} className="h-11 px-4 whitespace-nowrap text-sm inline-flex items-center gap-2 rounded-lg bg-green-600 text-white font-bold disabled:opacity-60">
                      {busyId === p.id ? <LoaderIcon className="w-5 h-5 animate-spin" /> : <CheckIcon className="w-5 h-5" />} Money received
                    </button>
                    <button onClick={() => setRejecting(p.id)} disabled={busyId !== null} className="h-11 px-4 whitespace-nowrap text-sm inline-flex items-center gap-2 rounded-lg border border-gray-300 dark:border-slate-600 text-gray-800 dark:text-gray-100 font-semibold"><XIcon className="w-5 h-5" /> Not found</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <AccountForm payment={payment} onChange={onChange} />

      {done.length > 0 && (
        <section className={card}>
          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">History</h3>
          <ul className="mt-2 divide-y divide-gray-200 dark:divide-slate-700">
            {done.map(p => (
              <li key={p.id} className="py-3 flex justify-between gap-3 text-sm text-gray-700 dark:text-gray-300">
                <span className="min-w-0 break-words">{formatDate(p.createdAt)}, {p.name || p.email || 'Deleted account'}, {planName(p.planId)}<br />TID {p.transactionId}</span>
                <span className="shrink-0 text-right font-semibold">{formatPkr(p.amountPkr)}<br /><span className={p.status === 'approved' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-300'}>{p.status === 'approved' ? 'Approved' : 'Rejected'}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
