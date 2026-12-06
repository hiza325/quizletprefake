create table public.decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 220),
  theme text not null default 'violet' check (theme in ('violet', 'peach', 'mint', 'blue')),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null,
  user_id uuid not null default auth.uid(),
  english text not null check (char_length(btrim(english)) between 1 and 150),
  vietnamese text not null check (char_length(btrim(vietnamese)) between 1 and 250),
  example text not null default '' check (char_length(example) <= 500),
  stage integer not null default 0 check (stage between 0 and 5),
  version integer not null default 0 check (version >= 0),
  due_on date not null default ((now() at time zone 'Asia/Ho_Chi_Minh')::date),
  created_at timestamptz not null default now(),
  foreign key (deck_id, user_id) references public.decks(id, user_id) on delete cascade,
  unique (id, user_id)
);

create index cards_by_due_date on public.cards (user_id, due_on);
create index cards_by_deck on public.cards (deck_id);

create table public.reviews (
  card_id uuid not null,
  user_id uuid not null,
  prior_version integer not null,
  rating text not null check (rating in ('forgot', 'hard', 'remembered')),
  due_on date not null,
  reviewed_at timestamptz not null default now(),
  primary key (card_id, prior_version),
  foreign key (card_id, user_id) references public.cards(id, user_id) on delete cascade
);

create index reviews_by_user_date on public.reviews (user_id, reviewed_at);

create table public.reminder_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  send_at time not null default '19:00' check (extract(second from send_at) = 0 and send_at < '24:00')
);

create table public.reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_day date not null,
  recipient text not null,
  due_count integer not null check (due_count > 0),
  status text not null default 'sending' check (status in ('sending', 'retry', 'sent', 'failed')),
  attempt integer not null default 1,
  retry_at timestamptz not null default now() + interval '5 minutes',
  provider_id text,
  last_error text,
  primary key (user_id, local_day)
);

alter table public.decks enable row level security;
alter table public.cards enable row level security;
alter table public.reviews enable row level security;
alter table public.reminder_settings enable row level security;
alter table public.reminder_deliveries enable row level security;

create policy own_decks on public.decks to authenticated using ((select auth.uid()) = user_id);
create policy own_cards on public.cards to authenticated using ((select auth.uid()) = user_id);
create policy own_reviews on public.reviews for select to authenticated using ((select auth.uid()) = user_id);
create policy own_settings on public.reminder_settings to authenticated using ((select auth.uid()) = user_id);

revoke all on public.decks, public.cards, public.reviews, public.reminder_settings, public.reminder_deliveries from public, anon, authenticated;
grant select, delete on public.decks, public.cards to authenticated;
grant insert (title, description, theme), update (title, description, theme) on public.decks to authenticated;
grant insert (deck_id, english, vietnamese, example), update (english, vietnamese, example) on public.cards to authenticated;
grant select on public.reviews, public.reminder_settings to authenticated;
grant insert (user_id, enabled, send_at), update (user_id, enabled, send_at) on public.reminder_settings to authenticated;
grant select, update on public.reminder_deliveries to service_role;

create function public.study_snapshot() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'today', (now() at time zone 'Asia/Ho_Chi_Minh')::date,
    'decks', coalesce((select jsonb_agg(to_jsonb(d) - 'user_id' order by d.created_at, d.id)
      from public.decks d where d.user_id = (select auth.uid())), '[]'::jsonb),
    'cards', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id' order by c.created_at, c.id)
      from public.cards c where c.user_id = (select auth.uid())), '[]'::jsonb),
    'reviewed', (select count(*) from public.reviews r where r.user_id = (select auth.uid())
      and r.reviewed_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'),
    'settings', coalesce((select to_jsonb(s) - 'user_id' from public.reminder_settings s
      where s.user_id = (select auth.uid())), '{"enabled": false, "send_at": "19:00"}'::jsonb)
  );
$$;

create function public.grade_card(card_uuid uuid, expected_version integer, grade text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  card public.cards%rowtype;
  today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  next_stage integer;
  next_due date;
  intervals constant integer[] := array[1, 3, 7, 14, 30];
begin
  if grade is null or grade not in ('forgot', 'hard', 'remembered') then
    raise exception 'Invalid review grade' using errcode = '22023';
  end if;
  select * into card from public.cards
    where id = card_uuid and user_id = auth.uid() for update;
  if not found or card.version is distinct from expected_version or card.due_on > today then
    return false;
  end if;

  next_stage := case grade
    when 'forgot' then 0
    when 'hard' then card.stage
    else least(card.stage + 1, 5)
  end;
  next_due := today + case when grade = 'remembered' then intervals[next_stage] else 1 end;
  update public.cards set stage = next_stage, due_on = next_due, version = version + 1 where id = card.id;
  insert into public.reviews (card_id, user_id, prior_version, rating, due_on)
    values (card.id, card.user_id, card.version, grade, next_due);
  return true;
end;
$$;

create function public.claim_reminders()
returns table (user_id uuid, local_day date, recipient text, due_count integer, attempt integer)
language sql volatile security definer set search_path = ''
as $$
  with local_clock as (
    select now() at time zone 'Asia/Ho_Chi_Minh' as local_time
  ), eligible as (
    select s.user_id, clock.local_time::date as local_day, u.email as recipient, count(*)::integer as due_count
    from public.reminder_settings s
    join auth.users u on u.id = s.user_id
    join public.cards c on c.user_id = s.user_id
    cross join local_clock clock
    where s.enabled and s.send_at <= clock.local_time::time
      and c.due_on <= clock.local_time::date
      and u.email is not null and u.email_confirmed_at is not null
    group by s.user_id, clock.local_time::date, u.email
  )
  insert into public.reminder_deliveries as d (user_id, local_day, recipient, due_count)
  select e.user_id, e.local_day, e.recipient, e.due_count from eligible e
  on conflict on constraint reminder_deliveries_pkey do update
    set status = 'sending', attempt = d.attempt + 1, retry_at = now() + interval '5 minutes'
    where d.status in ('sending', 'retry') and d.retry_at <= now() and d.recipient = excluded.recipient
  returning d.user_id, d.local_day, d.recipient, d.due_count, d.attempt;
$$;

revoke all on function public.study_snapshot(), public.grade_card(uuid, integer, text), public.claim_reminders() from public, anon, authenticated;
grant execute on function public.study_snapshot(), public.grade_card(uuid, integer, text) to authenticated;
grant execute on function public.claim_reminders() to service_role;
