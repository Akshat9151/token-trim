-- Shareable reports, lead capture, rate limits, and global daily email cap.
-- Row Level Security is enabled with zero public policies; server uses service role only.

create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  workload jsonb not null,
  result jsonb not null,
  pricing_checked_on text not null
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id text not null references public.reports(id) on delete cascade,
  email text not null,
  company text,
  role text,
  spend_band text,
  wants_call boolean not null default false,
  price_alert_opt_in boolean not null default false,
  email_sent boolean not null default false,
  email_sent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint leads_report_email_unique unique (report_id, email)
);

create index if not exists idx_leads_report_id on public.leads (report_id);

create table if not exists public.report_ip_windows (
  ip_hash text not null,
  window_type text not null,
  window_key text not null,
  hit_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (ip_hash, window_type, window_key)
);

create table if not exists public.lead_rate_windows (
  subject_hash text not null,
  window_type text not null,
  window_key text not null,
  hit_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (subject_hash, window_type, window_key)
);

create table if not exists public.email_daily_quota (
  day_key text primary key,
  sent_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.report_ip_windows enable row level security;
alter table public.lead_rate_windows enable row level security;
alter table public.email_daily_quota enable row level security;

create or replace function public.check_report_rate_limit(
  p_ip_hash text,
  p_min_bucket text,
  p_day_key text,
  p_max_10m integer,
  p_max_day integer
)
returns table(allowed boolean, reason text)
language plpgsql
as $$
declare
  v_10m_count integer;
  v_day_count integer;
begin
  insert into public.report_ip_windows (ip_hash, window_type, window_key, hit_count)
  values (p_ip_hash, '10m', p_min_bucket, 1)
  on conflict (ip_hash, window_type, window_key)
  do update set hit_count = public.report_ip_windows.hit_count + 1, updated_at = now()
  returning hit_count into v_10m_count;

  if v_10m_count > p_max_10m then
    update public.report_ip_windows
    set hit_count = greatest(0, hit_count - 1)
    where ip_hash = p_ip_hash and window_type = '10m' and window_key = p_min_bucket;
    return query select false, 'rate_limit_10m'::text;
    return;
  end if;

  insert into public.report_ip_windows (ip_hash, window_type, window_key, hit_count)
  values (p_ip_hash, 'day', p_day_key, 1)
  on conflict (ip_hash, window_type, window_key)
  do update set hit_count = public.report_ip_windows.hit_count + 1, updated_at = now()
  returning hit_count into v_day_count;

  if v_day_count > p_max_day then
    update public.report_ip_windows
    set hit_count = greatest(0, hit_count - 1)
    where ip_hash = p_ip_hash and window_type = 'day' and window_key = p_day_key;
    update public.report_ip_windows
    set hit_count = greatest(0, hit_count - 1)
    where ip_hash = p_ip_hash and window_type = '10m' and window_key = p_min_bucket;
    return query select false, 'rate_limit_day'::text;
    return;
  end if;

  return query select true, 'ok'::text;
end;
$$;

create or replace function public.check_lead_rate_limit(
  p_ip_hash text,
  p_email_hash text,
  p_min_bucket text,
  p_day_key text,
  p_max_ip_10m integer,
  p_max_ip_day integer,
  p_max_email_day integer
)
returns table(allowed boolean, reason text)
language plpgsql
as $$
declare
  v_ip_10m integer;
  v_ip_day integer;
  v_email_day integer;
begin
  insert into public.lead_rate_windows (subject_hash, window_type, window_key, hit_count)
  values (p_ip_hash, 'ip_10m', p_min_bucket, 1)
  on conflict (subject_hash, window_type, window_key)
  do update set hit_count = public.lead_rate_windows.hit_count + 1, updated_at = now()
  returning hit_count into v_ip_10m;

  if v_ip_10m > p_max_ip_10m then
    update public.lead_rate_windows
    set hit_count = greatest(0, hit_count - 1)
    where subject_hash = p_ip_hash and window_type = 'ip_10m' and window_key = p_min_bucket;
    return query select false, 'rate_limit_ip'::text;
    return;
  end if;

  insert into public.lead_rate_windows (subject_hash, window_type, window_key, hit_count)
  values (p_ip_hash, 'ip_day', p_day_key, 1)
  on conflict (subject_hash, window_type, window_key)
  do update set hit_count = public.lead_rate_windows.hit_count + 1, updated_at = now()
  returning hit_count into v_ip_day;

  if v_ip_day > p_max_ip_day then
    update public.lead_rate_windows
    set hit_count = greatest(0, hit_count - 1)
    where subject_hash = p_ip_hash and window_type = 'ip_day' and window_key = p_day_key;
    update public.lead_rate_windows
    set hit_count = greatest(0, hit_count - 1)
    where subject_hash = p_ip_hash and window_type = 'ip_10m' and window_key = p_min_bucket;
    return query select false, 'rate_limit_ip'::text;
    return;
  end if;

  insert into public.lead_rate_windows (subject_hash, window_type, window_key, hit_count)
  values (p_email_hash, 'email_day', p_day_key, 1)
  on conflict (subject_hash, window_type, window_key)
  do update set hit_count = public.lead_rate_windows.hit_count + 1, updated_at = now()
  returning hit_count into v_email_day;

  if v_email_day > p_max_email_day then
    update public.lead_rate_windows
    set hit_count = greatest(0, hit_count - 1)
    where subject_hash = p_email_hash and window_type = 'email_day' and window_key = p_day_key;
    update public.lead_rate_windows
    set hit_count = greatest(0, hit_count - 1)
    where subject_hash = p_ip_hash and window_type = 'ip_day' and window_key = p_day_key;
    update public.lead_rate_windows
    set hit_count = greatest(0, hit_count - 1)
    where subject_hash = p_ip_hash and window_type = 'ip_10m' and window_key = p_min_bucket;
    return query select false, 'rate_limit_email'::text;
    return;
  end if;

  return query select true, 'ok'::text;
end;
$$;

create or replace function public.reserve_daily_email_slot(
  p_day_key text,
  p_max_per_day integer
)
returns table(allowed boolean, current_count integer)
language plpgsql
as $$
declare
  v_count integer;
begin
  insert into public.email_daily_quota (day_key, sent_count)
  values (p_day_key, 0)
  on conflict (day_key) do nothing;

  select q.sent_count into v_count
  from public.email_daily_quota q
  where q.day_key = p_day_key
  for update;

  if v_count >= p_max_per_day then
    return query select false, v_count;
    return;
  end if;

  update public.email_daily_quota
  set sent_count = sent_count + 1,
      updated_at = now()
  where day_key = p_day_key
  returning sent_count into v_count;

  return query select true, v_count;
end;
$$;

create or replace function public.release_daily_email_slot(
  p_day_key text
)
returns void
language plpgsql
as $$
begin
  update public.email_daily_quota
  set sent_count = greatest(0, sent_count - 1),
      updated_at = now()
  where day_key = p_day_key;
end;
$$;
