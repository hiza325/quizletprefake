create table public.study_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);

alter table public.study_days enable row level security;
revoke all on public.study_days from public, anon, authenticated;
grant select on public.study_days to authenticated;
create policy own_study_days on public.study_days for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.record_study_day() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.study_days (user_id, day)
  values (new.user_id, (new.reviewed_at at time zone 'Asia/Ho_Chi_Minh')::date)
  on conflict do nothing;
  return new;
end;
$$;

revoke all on function public.record_study_day() from public, anon, authenticated;
create trigger on_review_record_study_day after insert on public.reviews
  for each row execute function public.record_study_day();

insert into public.study_days (user_id, day)
select distinct user_id, (reviewed_at at time zone 'Asia/Ho_Chi_Minh')::date from public.reviews
on conflict do nothing;

create or replace function public.study_snapshot() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with clock as (
    select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today
  ), days as (
    select d.day, d.day - (row_number() over (order by d.day))::integer as run
    from public.study_days d cross join clock
    where d.user_id = (select auth.uid()) and d.day <= clock.today
  ), streaks as (
    select max(day) as end_day, count(*) as length from days group by run
  )
  select jsonb_build_object(
    'today', clock.today,
    'decks', coalesce((select jsonb_agg(to_jsonb(d) - 'user_id' order by d.created_at, d.id)
      from public.decks d where d.user_id = (select auth.uid())), '[]'::jsonb),
    'cards', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id' order by c.created_at, c.id)
      from public.cards c where c.user_id = (select auth.uid())), '[]'::jsonb),
    'reviewed', (select count(*) from public.reviews r where r.user_id = (select auth.uid())
      and r.reviewed_at >= (clock.today::timestamp at time zone 'Asia/Ho_Chi_Minh')),
    'settings', coalesce((select to_jsonb(s) - 'user_id' from public.reminder_settings s
      where s.user_id = (select auth.uid())), '{"enabled": false, "send_at": "19:00"}'::jsonb),
    'streak', jsonb_build_object(
      'current', coalesce((select max(length) from streaks where end_day >= clock.today - 1), 0),
      'longest', coalesce((select max(length) from streaks), 0),
      'recent', coalesce((select jsonb_agg(day order by day) from days where day >= clock.today - 6), '[]'::jsonb)
    )
  ) from clock;
$$;
