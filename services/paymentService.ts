// Payments by JazzCash / Raast. The rules (prices, who may approve, dates) are enforced in the
// database: supabase/migrations/20270101120000_peave_payments.sql
import { supabase } from '../lib/supabase';
import type { AdminPayment, PaymentOverview } from '../types';

const NO_CONNECTION = 'This did not work. Please check your internet connection and try again.';

const call = async <T>(name: string, args: Record<string, unknown> = {}): Promise<T> => {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    console.error(name, error);
    throw new Error(error.code === 'P0001' ? error.message : NO_CONNECTION); // P0001 = our own clear message
  }
  return data as T;
};

/** Tell the other side by notification. Not important enough to show an error if it fails. */
const sendNotice = (action: 'submitted' | 'decided', id: string) => {
  supabase.functions.invoke('payment-notices', { body: { action, id } }).catch(() => undefined);
};

interface OverviewRow {
  enabled: boolean;
  account_kind: 'till' | 'mobile';
  account_number: string;
  account_title: string;
  expires_at: string | null;
  latest: { id: string; plan_id: string; period: 'month' | 'year'; amount_pkr: number; transaction_id: string; status: 'pending' | 'approved' | 'rejected'; note: string | null; created_at: string } | null;
  is_admin: boolean;
  waiting: number;
}

export const loadPaymentOverview = async (): Promise<PaymentOverview> => {
  const r = await call<OverviewRow>('payment_overview');
  return {
    enabled: r.enabled,
    accountKind: r.account_kind,
    accountNumber: r.account_number,
    accountTitle: r.account_title,
    expiresAt: r.expires_at,
    latest: r.latest && {
      id: r.latest.id, planId: r.latest.plan_id, period: r.latest.period, amountPkr: r.latest.amount_pkr,
      transactionId: r.latest.transaction_id, status: r.latest.status, note: r.latest.note, createdAt: r.latest.created_at,
    },
    isAdmin: r.is_admin,
    waiting: r.waiting,
  };
};

export const submitPayment = async (planId: string, period: 'month' | 'year', transactionId: string) => {
  const id = await call<string>('submit_payment', { p_plan: planId, p_period: period, p_transaction_id: transactionId });
  sendNotice('submitted', id);
};

// ---------- Owner only (the database checks this) ----------

export const loadAdminPayments = async (): Promise<AdminPayment[]> =>
  (await call<Record<string, never>[]>('admin_payments')).map((r: Record<string, any>) => ({
    id: r.id, name: r.name, email: r.email, planId: r.plan_id, period: r.period, amountPkr: r.amount_pkr,
    transactionId: r.transaction_id, status: r.status, note: r.note, createdAt: r.created_at, decidedAt: r.decided_at, planUntil: r.plan_until,
  }));

export const decidePayment = async (id: string, approve: boolean, note?: string) => {
  await call('admin_decide_payment', { p_id: id, p_approve: approve, p_note: note ?? null });
  sendNotice('decided', id);
};

export const savePaymentSettings = (s: { enabled: boolean; accountKind: 'till' | 'mobile'; accountNumber: string; accountTitle: string }) =>
  call('admin_save_payment_settings', { p_enabled: s.enabled, p_kind: s.accountKind, p_number: s.accountNumber, p_title: s.accountTitle });

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
