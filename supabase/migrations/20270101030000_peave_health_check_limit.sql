-- A monthly limit for AI health checks, per plan (Free: 3 a month).
-- Change the number any time in Supabase -> Table Editor -> plans -> monthly_health_checks.
-- Empty (null) = no separate limit. A health check always uses one normal AI scan as well.

alter table public.plans
  add column monthly_health_checks integer check (monthly_health_checks >= 0);

update public.plans
set monthly_health_checks = 3,
    features = array['Up to 3 plants', '10 AI scans a month', '3 of them can be AI health checks', 'Watering, turning and repotting reminders', 'Nurseries near you']
where id = 'free';

update public.plans
set features = array['Up to 15 plants', '60 AI scans a month', 'Use any of them for AI health checks', 'Everything in Free']
where id = 'plus';

-- Health checks are counted on their own row, next to 'scan' and 'browse'
alter table public.ai_usage drop constraint ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check check (kind in ('scan', 'browse', 'health'));
