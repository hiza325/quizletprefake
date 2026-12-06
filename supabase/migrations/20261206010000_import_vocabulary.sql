create function public.import_vocabulary(
  deck_uuid uuid, deck_title text, vocabulary jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  created_id uuid;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if deck_uuid is null or deck_title is null
    or char_length(btrim(deck_title)) not between 1 and 80
    or jsonb_typeof(vocabulary) is distinct from 'array' then
    raise exception 'Invalid vocabulary import' using errcode = '22023';
  end if;
  if jsonb_array_length(vocabulary) not between 1 and 500 or octet_length(vocabulary::text) > 2097152 then
    raise exception 'Invalid vocabulary import size' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(vocabulary) as item(card)
    where jsonb_typeof(card -> 'english') is distinct from 'string'
       or jsonb_typeof(card -> 'vietnamese') is distinct from 'string'
       or (card ? 'example' and jsonb_typeof(card -> 'example') is distinct from 'string')
       or char_length(btrim(card ->> 'english', E' \n\r\t')) not between 1 and 150
       or char_length(btrim(card ->> 'vietnamese', E' \n\r\t')) not between 1 and 250
       or char_length(btrim(card ->> 'example', E' \n\r\t')) > 500
  ) then
    raise exception 'Invalid vocabulary card' using errcode = '22023';
  end if;

  insert into public.decks (id, user_id, title)
  values (deck_uuid, owner_id, btrim(deck_title))
  on conflict (id) do nothing
  returning id into created_id;

  if created_id is null then
    if exists (select 1 from public.decks where id = deck_uuid and user_id = owner_id) then
      return deck_uuid;
    end if;
    raise exception 'Deck unavailable' using errcode = '42501';
  end if;

  insert into public.cards (deck_id, user_id, english, vietnamese, example, created_at)
  select created_id, owner_id,
    btrim(card ->> 'english', E' \n\r\t'),
    btrim(card ->> 'vietnamese', E' \n\r\t'),
    coalesce(btrim(card ->> 'example', E' \n\r\t'), ''),
    now() + seq * interval '1 microsecond'
  from jsonb_array_elements(vocabulary) with ordinality as item(card, seq);

  return created_id;
end;
$$;

revoke all on function public.import_vocabulary(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.import_vocabulary(uuid, text, jsonb) to authenticated;
