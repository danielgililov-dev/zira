-- Zira database (Supabase Postgres). Run once in a NEW Supabase project (SQL editor → paste → Run).
-- Separate from Reka's project. Safe to re-run: every object is created only if missing.
--
-- The website talks to these tables only from the server, with the service-role key. Row Level Security is on
-- with no policies, so the public (anon) key can read or write nothing here.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  plan text check (plan in ('lite', 'starter', 'plus')),
  subscription_status text,              -- Stripe status: active, trialing, past_due, canceled, ...
  stripe_customer_id text unique,
  stripe_subscription_id text,
  current_period_end timestamptz,
  cancel_at timestamptz,                 -- set when the user cancelled: the plan ends then instead of renewing
  next_plan text,                        -- a downgrade scheduled for the next renewal, and when it happens
  next_plan_at timestamptz,
  monthly_credits integer not null default 0 check (monthly_credits >= 0), -- reset every paid month
  bonus_credits integer not null default 0 check (bonus_credits >= 0),     -- credit packs, refunds and gifts
  bonus_expires_at timestamptz,                                           -- 12 months after the latest pack; null = never
  granted_plan text,                     -- plan whose credits this month's grant was sized for (upgrade top-ups)
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

-- Every credit added or spent. ref makes grants idempotent (a Stripe invoice is applied once).
create table if not exists public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null,
  reason text not null,                  -- signup, plan_grant, generation, refund, admin
  ref text unique,
  balance_after integer not null,
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user on public.credit_ledger (user_id, created_at desc);

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  tool text not null check (tool in ('character', 'image', 'video', 'talking', 'story', 'agent')),
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  name text,                             -- characters have a name
  prompt text not null default '',
  params jsonb not null default '{}',
  credits integer not null default 0,
  refunded boolean not null default false,
  provider text not null default 'mock',
  provider_state jsonb not null default '{}', -- queue ids, current step
  output jsonb,                          -- { url, kind: image|video|text, thumb? }
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists generations_user on public.generations (user_id, created_at desc);

alter table public.generations drop constraint if exists generations_tool_check;
alter table public.generations add constraint generations_tool_check check (tool in ('character', 'image', 'video', 'talking', 'story', 'agent'));
alter table public.profiles add column if not exists granted_plan text;
alter table public.profiles add column if not exists cancel_at timestamptz;
alter table public.profiles add column if not exists next_plan text;
alter table public.profiles add column if not exists next_plan_at timestamptz;

alter table public.profiles enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.generations enable row level security;

-- New sign-ups get an empty profile. There are no free credits: a plan is needed to create anything.
create or replace function public.zira_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, bonus_credits) values (new.id, new.email, 0)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists zira_on_auth_user on auth.users;
create trigger zira_on_auth_user after insert on auth.users for each row execute function public.zira_new_user();
-- Runs only as the sign-up trigger: nobody may call it through the API.
revoke all on function public.zira_new_user() from public, anon, authenticated;

-- Spend credits atomically: monthly credits first, then bonus. Returns the new balance (-1 if too few) and how many
-- came from the monthly bucket, so a refund can put them back where they came from.
drop function if exists public.zira_spend(uuid, integer, text, text);
create or replace function public.zira_spend(p_user uuid, p_amount integer, p_reason text, p_ref text)
returns table (balance integer, from_monthly integer) language plpgsql security definer set search_path = public as $$
declare m integer; b integer; take_m integer;
begin
  select monthly_credits, bonus_credits into m, b from profiles where id = p_user for update;
  if m is null or m + b < p_amount then return query select -1, 0; return; end if;
  take_m := least(m, p_amount);
  update profiles set monthly_credits = m - take_m, bonus_credits = b - (p_amount - take_m) where id = p_user;
  insert into credit_ledger (user_id, delta, reason, ref, balance_after)
  values (p_user, -p_amount, p_reason, p_ref, m + b - p_amount);
  return query select m + b - p_amount, take_m;
end $$;

-- Add credits once per ref. p_reset = true replaces the monthly bucket (a new paid month); bonus adds up.
create or replace function public.zira_grant(p_user uuid, p_amount integer, p_bucket text, p_reset boolean,
                                             p_reason text, p_ref text)
returns integer language plpgsql security definer set search_path = public as $$
declare m integer; b integer;
begin
  if p_ref is not null and exists (select 1 from credit_ledger where ref = p_ref) then
    select monthly_credits + bonus_credits into m from profiles where id = p_user;
    return m;
  end if;
  select monthly_credits, bonus_credits into m, b from profiles where id = p_user for update;
  if m is null then raise exception 'no profile %', p_user; end if;
  if p_bucket = 'monthly' then
    update profiles set monthly_credits = case when p_reset then p_amount else m + p_amount end where id = p_user;
    insert into credit_ledger (user_id, delta, reason, ref, balance_after)
    values (p_user, (case when p_reset then p_amount else m + p_amount end) - m, p_reason, p_ref,
            (case when p_reset then p_amount else m + p_amount end) + b);
    return (case when p_reset then p_amount else m + p_amount end) + b;
  else
    update profiles set bonus_credits = b + p_amount where id = p_user;
    insert into credit_ledger (user_id, delta, reason, ref, balance_after)
    values (p_user, p_amount, p_reason, p_ref, m + b + p_amount);
    return m + b + p_amount;
  end if;
end $$;

revoke all on function public.zira_spend(uuid, integer, text, text) from public, anon, authenticated;
revoke all on function public.zira_grant(uuid, integer, text, boolean, text, text) from public, anon, authenticated;

-- Only the server (secret / service-role key) reads and writes Zira's data. New Supabase projects don't grant this
-- automatically to tables made in SQL, so it's spelled out here. Browsers (anon / authenticated) get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.profiles, public.credit_ledger, public.generations to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.zira_spend(uuid, integer, text, text) to service_role;
grant execute on function public.zira_grant(uuid, integer, text, boolean, text, text) to service_role;

-- Generated files (images, videos, audio) are copied here so they don't expire at the AI provider.
insert into storage.buckets (id, name, public) values ('creations', 'creations', true) on conflict (id) do nothing;
