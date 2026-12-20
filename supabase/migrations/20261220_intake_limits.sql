-- Shared rate limiting and atomic daily LLM spend cap for /api/intake.
-- Stores SHA-256 IP hashes only (never raw IP addresses).

create table if not exists public.intake_daily_spend (
  day_key text primary key,
  reserved_usd numeric(12, 6) not null default 0,
  actual_usd numeric(12, 6) not null default 0,
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.intake_ip_windows (
  ip_hash text not null,
  window_type text not null,
  window_key text not null,
  hit_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (ip_hash, window_type, window_key)
);

create or replace function public.reserve_intake_slot(
  p_ip_hash text,
  p_min_bucket text,
  p_day_key text,
  p_reserve_usd numeric,
  p_cap_usd numeric,
  p_max_10m integer,
  p_max_day integer
)
returns table(allowed boolean, reason text, reserved_total numeric)
language plpgsql
as $$
declare
  v_10m_count integer;
  v_day_count integer;
  v_reserved numeric(12, 6);
begin
  insert into public.intake_daily_spend (day_key, reserved_usd, actual_usd, request_count)
  values (p_day_key, 0, 0, 0)
  on conflict (day_key) do nothing;

  select s.reserved_usd into v_reserved
  from public.intake_daily_spend s
  where s.day_key = p_day_key
  for update;

  if (v_reserved + p_reserve_usd) > p_cap_usd then
    return query select false, 'spend_cap_reached'::text, v_reserved;
    return;
  end if;

  insert into public.intake_ip_windows (ip_hash, window_type, window_key, hit_count)
  values (p_ip_hash, '10m', p_min_bucket, 1)
  on conflict (ip_hash, window_type, window_key)
  do update set hit_count = public.intake_ip_windows.hit_count + 1, updated_at = now()
  returning hit_count into v_10m_count;

  if v_10m_count > p_max_10m then
    update public.intake_ip_windows
    set hit_count = hit_count - 1
    where ip_hash = p_ip_hash and window_type = '10m' and window_key = p_min_bucket;
    return query select false, 'rate_limit_10m'::text, v_reserved;
    return;
  end if;

  insert into public.intake_ip_windows (ip_hash, window_type, window_key, hit_count)
  values (p_ip_hash, 'day', p_day_key, 1)
  on conflict (ip_hash, window_type, window_key)
  do update set hit_count = public.intake_ip_windows.hit_count + 1, updated_at = now()
  returning hit_count into v_day_count;

  if v_day_count > p_max_day then
    update public.intake_ip_windows
    set hit_count = hit_count - 1
    where ip_hash = p_ip_hash and window_type = 'day' and window_key = p_day_key;
    update public.intake_ip_windows
    set hit_count = greatest(0, hit_count - 1)
    where ip_hash = p_ip_hash and window_type = '10m' and window_key = p_min_bucket;
    return query select false, 'rate_limit_day'::text, v_reserved;
    return;
  end if;

  update public.intake_daily_spend
  set reserved_usd = reserved_usd + p_reserve_usd,
      request_count = request_count + 1,
      updated_at = now()
  where day_key = p_day_key
  returning reserved_usd into v_reserved;

  return query select true, 'ok'::text, v_reserved;
end;
$$;

create or replace function public.reconcile_intake_spend(
  p_day_key text,
  p_reserved_usd numeric,
  p_actual_usd numeric
)
returns void
language plpgsql
as $$
begin
  update public.intake_daily_spend
  set reserved_usd = greatest(0, reserved_usd - p_reserved_usd + p_actual_usd),
      actual_usd = actual_usd + p_actual_usd,
      updated_at = now()
  where day_key = p_day_key;
end;
$$;
