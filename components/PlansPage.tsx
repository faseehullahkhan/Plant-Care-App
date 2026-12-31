import React, { useState } from 'react';
import { PaymentOverview, Plan, PlanStatus } from '../types';
import { formatDate } from '../services/paymentService';
import { PaymentSheet } from './PaymentSheet';
import { formatPkr, joinWaitlist, leaveWaitlist } from '../services/planService';
import { CheckIcon, LoaderIcon } from './Icons';

interface PlansPageProps {
  userId: string;
  status: PlanStatus | null;
  plantCount: number;
  payment: PaymentOverview | null; // null = could not be loaded, or no internet
  notice?: string | null;          // e.g. "Your Free plan allows 3 plants."
  onStatusChange: () => void;      // reload plan status after joining/leaving the waitlist
}

const UsageBar: React.FC<{ label: string; used: number; limit: number | null }> = ({ label, used, limit }) => {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const full = limit !== null && used >= limit;
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-700 dark:text-gray-300">{label}</span>
        <span className={full ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-gray-400'}>
          {used} of {limit === null ? 'unlimited' : limit}
        </span>
      </div>
      {limit !== null && (
        <div className="h-2 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden">
          <div className={`h-full rounded-full ${full ? 'bg-amber-500' : 'bg-green-600'}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
};

export const PlansPage: React.FC<PlansPageProps> = ({ userId, status, plantCount, payment, notice, onStatusChange }) => {
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [buying, setBuying] = useState<Plan | null>(null);

  if (!status) {
    return (
      <div className="flex justify-center py-24"><LoaderIcon className="w-8 h-8 animate-spin text-green-600" /></div>
    );
  }

  const { plan: current, plans, scansUsedThisMonth, waitlistPlanId } = status;
  const canPay = payment?.enabled === true;
  const latest = payment?.latest;
  const checking = latest?.status === 'pending';
  const nameOf = (id: string) => plans.find(p => p.id === id)?.name ?? id;

  const handleJoin = async (p: Plan) => {
    setBusyPlan(p.id);
    setMessage(null);
    try {
      if (waitlistPlanId === p.id) {
        await leaveWaitlist(userId);
        setMessage('You left the waitlist.');
      } else {
        await joinWaitlist(userId, p.id);
        setMessage(`You're on the ${p.name} waitlist! We'll let you know as soon as payments open.`);
      }
      onStatusChange();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusyPlan(null);
    }
  };

  return (
    <div className="animate-fade-in max-w-5xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl sm:text-4xl font-bold text-gray-800 dark:text-gray-100 tracking-tight">Grow with Peave</h2>
        <p className="mt-3 text-gray-600 dark:text-gray-400">Start free. Upgrade when your garden grows.</p>
      </div>

      {notice && (
        <div className="mb-6 p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 text-center">{notice}</div>
      )}

      {latest && checking && (
        <div role="status" className="mb-6 p-4 rounded-[20px] bg-sky-50 dark:bg-sky-900/20 text-sky-900 dark:text-sky-100">
          <p className="font-bold">We're checking your payment</p>
          <p className="mt-1 text-sm">{formatPkr(latest.amountPkr)} for {nameOf(latest.planId)}, transaction ID {latest.transactionId}. Your plan starts as soon as we find it in our account.</p>
        </div>
      )}
      {latest?.status === 'rejected' && (
        <div role="status" className="mb-6 p-4 rounded-[20px] bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200">
          <p className="font-bold">We couldn't confirm your payment</p>
          <p className="mt-1 text-sm">{latest.note ?? 'Please check the transaction ID and send it again.'}</p>
        </div>
      )}

      {/* Current usage */}
      <section className="mb-8 bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-5 space-y-4">
        <p className="font-semibold text-gray-800 dark:text-gray-100">
          You're on the <span className="text-green-700 dark:text-green-400">{current.name}</span> plan
          {payment?.expiresAt && current.id !== 'free' && <span className="block text-sm font-normal text-gray-600 dark:text-gray-400">Paid until {formatDate(payment.expiresAt)}</span>}
        </p>
        <UsageBar label="Plants" used={plantCount} limit={current.plantLimit} />
        {/* Never show more scans than the limit (refused requests are not counted) */}
        <UsageBar label="AI scans this month" used={Math.min(scansUsedThisMonth, current.monthlyScans)} limit={current.monthlyScans} />
        {current.monthlyHealthChecks != null && (
          <UsageBar label="AI health checks this month" used={Math.min(status.healthChecksUsedThisMonth ?? 0, current.monthlyHealthChecks)} limit={current.monthlyHealthChecks} />
        )}
      </section>

      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map(p => {
          const isCurrent = p.id === current.id;
          const isPopular = p.id === 'plus';
          const onWaitlist = waitlistPlanId === p.id;
          return (
            <div
              key={p.id}
              className={`relative flex flex-col rounded-xl border p-6 bg-white dark:bg-slate-800 ${
                isPopular ? 'border-green-600 shadow-lg' : 'border-gray-200 dark:border-slate-700'
              }`}
            >
              {isPopular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 text-xs font-semibold rounded-full bg-green-600 text-white">
                  Most popular
                </span>
              )}
              <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100">{p.name}</h3>
              <p className="mt-2">
                <span className="text-3xl font-bold text-gray-900 dark:text-white">{formatPkr(p.pricePkr)}</span>
                <span className="text-gray-500 dark:text-gray-400"> / month</span>
              </p>
              {p.yearlyPricePkr && (
                <p className="text-sm text-green-700 dark:text-green-400">or {formatPkr(p.yearlyPricePkr)} / year (2 months free)</p>
              )}
              <ul className="mt-5 space-y-2 flex-grow">
                {p.features.map(f => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <CheckIcon className="w-4 h-4 mt-0.5 text-green-600 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                {canPay && p.pricePkr > 0 && (!isCurrent || payment?.expiresAt) ? (
                  <button
                    onClick={() => { setMessage(null); setBuying(p); }}
                    disabled={checking}
                    className={`w-full h-12 rounded-lg font-bold text-sm disabled:opacity-50 ${isPopular ? 'bg-indigo-600 text-[#F5F8F4] shadow-md hover:bg-indigo-700' : 'bg-green-600 text-white hover:bg-green-700'}`}
                  >
                    {isCurrent ? `Renew ${p.name}` : `Get ${p.name}`}
                  </button>
                ) : isCurrent ? (
                  <div className="w-full py-2.5 text-center rounded-lg bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-300 font-semibold text-sm">
                    Your current plan
                  </div>
                ) : p.pricePkr === 0 ? null : (
                  <button
                    onClick={() => handleJoin(p)}
                    disabled={busyPlan !== null}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60 ${
                      onWaitlist
                        ? 'border border-green-600 text-green-700 dark:text-green-400'
                        : isPopular
                          ? 'bg-indigo-600 text-[#F5F8F4] shadow-md hover:bg-indigo-700'
                          : 'bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 text-gray-800 dark:text-gray-100 hover:border-green-600'
                    }`}
                  >
                    {busyPlan === p.id ? <LoaderIcon className="w-4 h-4 animate-spin" /> : onWaitlist ? <CheckIcon className="w-4 h-4" /> : null}
                    {onWaitlist ? "On the waitlist (tap to leave)" : `Join the ${p.name} waitlist`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {message && <p className="mt-6 text-center text-sm text-green-700 dark:text-green-400">{message}</p>}

      <p className="mt-8 text-center text-sm text-gray-500 dark:text-gray-400">
        {canPay
          ? 'Pay with JazzCash. No automatic charges: your plan ends on its date unless you renew.'
          : "Paid plans are coming soon. Join a waitlist and you'll be the first to know."}
      </p>

      {buying && payment && (
        <PaymentSheet
          plan={buying}
          payment={payment}
          onClose={() => setBuying(null)}
          onSent={() => { setBuying(null); onStatusChange(); window.scrollTo(0, 0); }}
        />
      )}
    </div>
  );
};
