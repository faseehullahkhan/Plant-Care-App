// Plans, usage and the paid-plan waitlist. Prices and limits come from the "plans" table in Supabase,
// so they can be changed in the Supabase Table Editor without changing code.
import { supabase } from '../lib/supabase';
import { Plan, PlanStatus } from '../types';
import { readJson, writeJson } from './offlineStore';

interface PlanRow {
  id: string;
  name: string;
  price_pkr: number;
  yearly_price_pkr: number | null;
  plant_limit: number | null;
  monthly_scans: number;
  monthly_health_checks?: number | null;
  features: string[];
}

const toPlan = (r: PlanRow): Plan => ({
  id: r.id,
  name: r.name,
  pricePkr: r.price_pkr,
  yearlyPricePkr: r.yearly_price_pkr ?? undefined,
  plantLimit: r.plant_limit,
  monthlyScans: r.monthly_scans,
  monthlyHealthChecks: r.monthly_health_checks ?? null,
  features: r.features ?? [],
});

const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

export const loadPlanStatus = async (userId: string): Promise<PlanStatus> => {
  const [plansRes, profileRes, usageRes, waitlistRes] = await Promise.all([
    supabase.from('plans').select('*').order('sort_order'),
    supabase.from('profiles').select('plan').eq('id', userId).single(),
    supabase.from('ai_usage').select('kind, count').eq('user_id', userId).in('kind', ['scan', 'health']).gte('day', firstOfMonth()),
    supabase.from('waitlist').select('plan_id').eq('user_id', userId).maybeSingle(),
  ]);
  if (plansRes.error || profileRes.error) throw new Error('Could not load your plan.');

  const plans = (plansRes.data as PlanRow[]).map(toPlan);
  const plan = plans.find(p => p.id === profileRes.data.plan) ?? plans[0];
  const used = (kind: string) => ((usageRes.data ?? []) as { kind: string; count: number }[])
    .filter(row => row.kind === kind)
    .reduce((sum, row) => sum + row.count, 0);

  const status: PlanStatus = {
    plan,
    plans,
    scansUsedThisMonth: used('scan'),
    healthChecksUsedThisMonth: used('health'),
    waitlistPlanId: waitlistRes.data?.plan_id ?? null,
  };
  writeJson(`peave_plan_${userId}`, status);
  return status;
};

/** How many health checks are left this month: the lower of the health check and AI scan limits. */
export const healthChecksLeft = ({ plan, scansUsedThisMonth, healthChecksUsedThisMonth = 0 }: PlanStatus) =>
  Math.max(0, Math.min(
    plan.monthlyScans - scansUsedThisMonth,
    plan.monthlyHealthChecks == null ? Infinity : plan.monthlyHealthChecks - healthChecksUsedThisMonth,
  ));

/** The last plan status seen on this device, for when there's no internet. */
export const loadSavedPlanStatus = (userId: string) => readJson<PlanStatus>(`peave_plan_${userId}`);

export const joinWaitlist = async (userId: string, planId: string) => {
  const { error } = await supabase.from('waitlist').upsert({ user_id: userId, plan_id: planId });
  if (error) throw new Error('Could not join the waitlist. Please try again.');
};

export const leaveWaitlist = async (userId: string) => {
  const { error } = await supabase.from('waitlist').delete().eq('user_id', userId);
  if (error) throw new Error('Could not update the waitlist. Please try again.');
};

export const formatPkr = (amount: number) => `Rs ${amount.toLocaleString('en-PK')}`;
