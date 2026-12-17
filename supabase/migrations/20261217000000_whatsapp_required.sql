-- WhatsApp number becomes required, e-mail becomes optional.
--
-- Until now a lead left ONE contact: a phone or an e-mail (channel + contact). From now on
-- every new lead leaves a phone (stored as channel = 'phone', contact = E.164 number, so
-- de-duplication by number keeps working) and may add an e-mail in the new `email` column.
-- Leads that signed up with an e-mail only stay as they are (channel = 'email').

alter table public.waitlist_leads
  add column email text check (
    email is null
    or (char_length(email) between 6 and 254 and email = lower(email) and position('@' in email) > 1)
  );

comment on column public.waitlist_leads.email is
  'Optional e-mail left next to the WhatsApp number. For older e-mail-only leads the address is in contact.';

-- The old signature took (channel, contact); the new one takes (phone, email).
drop function public.submit_waitlist_lead(
  text, public.lead_role, text, public.contact_channel, text, text, text, text, text, text,
  text, text, text, text, text, text, text, timestamptz, timestamptz
);

create function public.submit_waitlist_lead(
  p_ip_hash         text,
  p_role            public.lead_role,
  p_name            text,
  p_phone           text,
  p_email           text,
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
  if p_phone is null then
    raise exception 'phone is required' using errcode = '23502';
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
    role, contact_name, channel, contact, email, organization,
    consent_given_at, consent_policy_version,
    source, src, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    landing_url, referrer, first_touch_at, last_touch_at, last_source
  ) values (
    p_role, p_name, 'phone', p_phone, nullif(p_email, ''),
    case when p_role = 'parent' then null else p_organization end,
    now(), p_policy_version,
    coalesce(nullif(p_source, ''), 'direct/unknown'), p_src, p_utm_source, p_utm_medium, p_utm_campaign,
    p_utm_content, p_utm_term, p_landing_url, p_referrer,
    coalesce(p_first_touch_at, now()), coalesce(p_last_touch_at, now()), p_last_source
  )
  -- A repeat sign-up keeps the original name, role, e-mail and first-touch attribution, so
  -- someone who knows another person's number cannot overwrite their entry. An e-mail is
  -- only filled in if the first sign-up left none.
  on conflict on constraint waitlist_leads_contact_key do update set
    submission_count  = l.submission_count + 1,
    last_submitted_at = now(),
    last_touch_at     = coalesce(excluded.last_touch_at, now()),
    last_source       = coalesce(excluded.last_source, l.last_source),
    email             = coalesce(l.email, excluded.email)
  returning (xmax = 0) into v_inserted;

  return case when v_inserted then 'created' else 'updated' end;
end $$;

revoke execute on function public.submit_waitlist_lead(
  text, public.lead_role, text, text, text, text, text, text, text, text,
  text, text, text, text, text, text, text, timestamptz, timestamptz
) from public, anon, authenticated;
grant execute on function public.submit_waitlist_lead(
  text, public.lead_role, text, text, text, text, text, text, text, text,
  text, text, text, text, text, text, text, timestamptz, timestamptz
) to service_role;
