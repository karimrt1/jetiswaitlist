-- Jetis waitlist: leads, admin allow-list, audit log, rate limiting.
--
-- Security model
--   * anon (the public publishable key) can do NOTHING with these tables or functions.
--   * The public form goes through the Next.js endpoint, which calls submit_waitlist_lead()
--     with the secret (service_role) key held only on the server.
--   * Admins sign in with Supabase Auth; RLS lets a user listed in admin_users read leads and
--     change only status/notes, and delete a lead on request. Every change is audited.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------------------
create type public.lead_role as enum ('parent', 'specialist', 'center');
create type public.contact_channel as enum ('phone', 'email');
create type public.lead_status as enum ('new', 'contacted', 'in_talks', 'not_relevant', 'archived');

-- ---------------------------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------------------------
create table public.waitlist_leads (
  id                     uuid primary key default gen_random_uuid(),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  role                   public.lead_role not null,
  contact_name           text not null check (char_length(contact_name) between 2 and 80),
  channel                public.contact_channel not null,
  contact                text not null check (
                           (channel = 'phone' and contact ~ '^\+[1-9][0-9]{7,14}$')
                           or (channel = 'email' and char_length(contact) between 6 and 254
                               and contact = lower(contact) and position('@' in contact) > 1)
                         ),
  organization           text check (organization is null or char_length(organization) between 1 and 120),
  constraint organization_not_for_parents check (role <> 'parent' or organization is null),

  consent_given_at       timestamptz not null,
  consent_policy_version text not null check (char_length(consent_policy_version) between 1 and 40),

  -- Attribution (first touch). source = utm_source, else src:<id>, else ref:<host>, else direct/unknown.
  source                 text not null default 'direct/unknown' check (char_length(source) <= 210),
  src                    text check (src is null or src ~ '^[A-Za-z0-9._-]{1,64}$'),
  utm_source             text check (char_length(utm_source) <= 200),
  utm_medium             text check (char_length(utm_medium) <= 200),
  utm_campaign           text check (char_length(utm_campaign) <= 200),
  utm_content            text check (char_length(utm_content) <= 200),
  utm_term               text check (char_length(utm_term) <= 200),
  landing_url            text check (char_length(landing_url) <= 500),
  referrer               text check (char_length(referrer) <= 300),
  first_touch_at         timestamptz,
  last_touch_at          timestamptz,
  last_source            text check (char_length(last_source) <= 210),

  submission_count       integer not null default 1 check (submission_count >= 1),
  last_submitted_at      timestamptz not null default now(),

  -- Internal, admin-only.
  status                 public.lead_status not null default 'new',
  notes                  text check (notes is null or char_length(notes) <= 2000),

  -- One lead per contact: a double tap or a repeat sign-up updates the same row.
  constraint waitlist_leads_contact_key unique (channel, contact)
);

comment on table public.waitlist_leads is
  'Jetis waitlist sign-ups. Adults only; no child or health data is ever collected.';

create index waitlist_leads_created_at_idx on public.waitlist_leads (created_at desc);
create index waitlist_leads_status_idx on public.waitlist_leads (status);
create index waitlist_leads_role_idx on public.waitlist_leads (role);
create index waitlist_leads_source_idx on public.waitlist_leads (source);

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger waitlist_leads_updated_at before update on public.waitlist_leads
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------------------
create table public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.admin_users is
  'Allow-list of Supabase Auth users who may open /admin. Add rows by hand in the SQL editor.';

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------------------
-- Audit log (who did what to which lead; never the contact itself)
-- ---------------------------------------------------------------------------------------
create table public.admin_audit_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  actor    uuid,
  action   text not null check (action in ('update', 'delete', 'export', 'view_contact')),
  lead_id  uuid,
  details  jsonb not null default '{}'::jsonb
);
create index admin_audit_log_at_idx on public.admin_audit_log (at desc);

create function private.audit_lead_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.admin_audit_log (actor, action, lead_id, details)
    values (auth.uid(), 'delete', old.id, jsonb_build_object('role', old.role, 'source', old.source));
    return old;
  end if;
  if new.status is distinct from old.status or new.notes is distinct from old.notes then
    insert into public.admin_audit_log (actor, action, lead_id, details)
    values (
      auth.uid(), 'update', new.id,
      jsonb_strip_nulls(jsonb_build_object(
        'status_from', case when new.status is distinct from old.status then old.status end,
        'status_to',   case when new.status is distinct from old.status then new.status end,
        'notes_changed', case when new.notes is distinct from old.notes then true end
      ))
    );
  end if;
  return new;
end $$;

-- Only admin edits are audited; the service_role submit path changes neither status nor notes.
create trigger waitlist_leads_audit_update after update on public.waitlist_leads
  for each row execute function private.audit_lead_change();
create trigger waitlist_leads_audit_delete after delete on public.waitlist_leads
  for each row execute function private.audit_lead_change();

/** Called by the admin export route and the lead page, so exports/reveals leave a trace. */
create function public.log_admin_event(p_action text, p_lead_id uuid default null, p_details jsonb default '{}'::jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_action not in ('export', 'view_contact') then
    raise exception 'invalid action' using errcode = '22023';
  end if;
  insert into public.admin_audit_log (actor, action, lead_id, details)
  values (auth.uid(), p_action, p_lead_id, coalesce(p_details, '{}'::jsonb));
end $$;
revoke execute on function public.log_admin_event(text, uuid, jsonb) from public, anon;
grant execute on function public.log_admin_event(text, uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Privileges + RLS
-- ---------------------------------------------------------------------------------------
alter table public.waitlist_leads enable row level security;
alter table public.admin_users enable row level security;
alter table public.admin_audit_log enable row level security;

revoke all on public.waitlist_leads, public.admin_users, public.admin_audit_log from anon, authenticated;
grant select, delete on public.waitlist_leads to authenticated;
grant update (status, notes) on public.waitlist_leads to authenticated;
grant select on public.admin_users to authenticated;
grant select on public.admin_audit_log to authenticated;

create policy "admins read leads" on public.waitlist_leads
  for select to authenticated using ((select public.is_admin()));
create policy "admins update leads" on public.waitlist_leads
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete leads" on public.waitlist_leads
  for delete to authenticated using ((select public.is_admin()));

create policy "users see own admin row" on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));

create policy "admins read audit log" on public.admin_audit_log
  for select to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------------------------
-- Rate limiting (private schema: not exposed through the API)
-- ---------------------------------------------------------------------------------------
create table private.rate_limit_hits (
  ip_hash text not null,
  hit_at  timestamptz not null default now()
);
create index rate_limit_hits_ip_idx on private.rate_limit_hits (ip_hash, hit_at desc);
create index rate_limit_hits_at_idx on private.rate_limit_hits (hit_at);

-- ---------------------------------------------------------------------------------------
-- Public submit path (service_role only)
-- ---------------------------------------------------------------------------------------
create function public.submit_waitlist_lead(
  p_ip_hash         text,
  p_role            public.lead_role,
  p_name            text,
  p_channel         public.contact_channel,
  p_contact         text,
  p_organization    text,
  p_policy_version  text,
  p_source          text,
  p_last_source     text,
  p_src             text,
  p_utm_source      text,
  p_utm_medium      text,
  p_utm_campaign    text,
  p_utm_content     text,
  p_utm_term        text,
  p_landing_url     text,
  p_referrer        text,
  p_first_touch_at  timestamptz,
  p_last_touch_at   timestamptz
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_recent integer;
  v_daily  integer;
  v_inserted boolean;
begin
  if p_ip_hash is null or char_length(p_ip_hash) <> 64 then
    raise exception 'invalid ip hash' using errcode = '22023';
  end if;

  -- Housekeeping: hits older than a day are no longer needed.
  delete from private.rate_limit_hits where hit_at < now() - interval '1 day';

  select count(*) filter (where hit_at > now() - interval '10 minutes'), count(*)
    into v_recent, v_daily
    from private.rate_limit_hits where ip_hash = p_ip_hash;

  -- 5 per 10 minutes and 20 per day per address: plenty for a family sharing Wi-Fi.
  if v_recent >= 5 or v_daily >= 20 then
    return 'rate_limited';
  end if;
  insert into private.rate_limit_hits (ip_hash) values (p_ip_hash);

  insert into public.waitlist_leads as l (
    role, contact_name, channel, contact, organization,
    consent_given_at, consent_policy_version,
    source, src, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    landing_url, referrer, first_touch_at, last_touch_at, last_source
  ) values (
    p_role, p_name, p_channel, p_contact, case when p_role = 'parent' then null else p_organization end,
    now(), p_policy_version,
    coalesce(nullif(p_source, ''), 'direct/unknown'), p_src, p_utm_source, p_utm_medium, p_utm_campaign,
    p_utm_content, p_utm_term, p_landing_url, p_referrer,
    coalesce(p_first_touch_at, now()), coalesce(p_last_touch_at, now()), p_last_source
  )
  -- A repeat sign-up keeps the original name, role and first-touch attribution, so someone
  -- who knows another person's phone number cannot overwrite their entry. Only the touch
  -- bookkeeping moves.
  on conflict on constraint waitlist_leads_contact_key do update set
    submission_count  = l.submission_count + 1,
    last_submitted_at = now(),
    last_touch_at     = coalesce(excluded.last_touch_at, now()),
    last_source       = coalesce(excluded.last_source, l.last_source)
  returning (xmax = 0) into v_inserted;

  return case when v_inserted then 'created' else 'updated' end;
end $$;

revoke execute on function public.submit_waitlist_lead(
  text, public.lead_role, text, public.contact_channel, text, text, text, text, text, text,
  text, text, text, text, text, text, text, timestamptz, timestamptz
) from public, anon, authenticated;
grant execute on function public.submit_waitlist_lead(
  text, public.lead_role, text, public.contact_channel, text, text, text, text, text, text,
  text, text, text, text, text, text, text, timestamptz, timestamptz
) to service_role;

-- ---------------------------------------------------------------------------------------
-- Retention: run by hand (or from a scheduled job) after the launch campaign ends.
--   select public.purge_waitlist_leads(interval '18 months');
-- ---------------------------------------------------------------------------------------
create function public.purge_waitlist_leads(p_older_than interval) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if p_older_than < interval '30 days' then
    raise exception 'refusing to purge leads younger than 30 days' using errcode = '22023';
  end if;
  delete from public.waitlist_leads where last_submitted_at < now() - p_older_than;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke execute on function public.purge_waitlist_leads(interval) from public, anon, authenticated;
grant execute on function public.purge_waitlist_leads(interval) to service_role;
