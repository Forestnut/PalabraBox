-- Flashcard scheduling moves from Leitner boxes to FSRS: each card also keeps a stability (days until
-- recall falls to 90%) and a difficulty (1-10). Both are nullable, so cards studied before this change
-- (and older app versions, which never send them) keep working: the client derives them from `box`.

alter table public.srs_cards
  add column stability real check (stability is null or stability > 0),
  add column difficulty real check (difficulty is null or difficulty between 1 and 10);

-- The return type gains two columns, so the function is replaced rather than altered.
drop function public.sync_cards(jsonb, uuid[]);

create function public.sync_cards(p_cards jsonb default '[]', p_forget uuid[] default '{}')
returns table (id uuid, box smallint, due_at timestamptz, reps integer, lapses integer, updated_at timestamptz, stability real, difficulty real)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or exists (select 1 from auth.users u where u.id = v_user and u.is_anonymous) then
    raise exception 'account required' using errcode = '28000';
  end if;
  if jsonb_typeof(p_cards) is distinct from 'array' or jsonb_array_length(p_cards) > 5000 then
    raise exception 'invalid cards' using errcode = '22023';
  end if;

  delete from public.srs_cards c where c.user_id = v_user and c.lexeme_id = any (p_forget);

  insert into public.srs_cards as c (user_id, lexeme_id, box, due_at, reps, lapses, updated_at, stability, difficulty)
  select v_user, x.id, x.box, x.due_at, x.reps, x.lapses, least(x.updated_at, now()), x.stability, x.difficulty
    from jsonb_to_recordset(p_cards) as x (id uuid, box smallint, due_at timestamptz, reps integer, lapses integer, updated_at timestamptz, stability real, difficulty real)
   where x.id is not null
     and x.box between 0 and 5
     and x.reps >= 0 and x.lapses >= 0
     and x.due_at is not null and x.updated_at is not null
     and (x.stability is null or x.stability > 0)
     and (x.difficulty is null or x.difficulty between 1 and 10)
     and exists (select 1 from public.lexemes l where l.id = x.id)
     and not (x.id = any (p_forget))
  on conflict (user_id, lexeme_id) do update
    set box = excluded.box, due_at = excluded.due_at, reps = excluded.reps,
        lapses = excluded.lapses, updated_at = excluded.updated_at,
        stability = excluded.stability, difficulty = excluded.difficulty
    where excluded.updated_at > c.updated_at;

  return query
    select c.lexeme_id, c.box, c.due_at, c.reps, c.lapses, c.updated_at, c.stability, c.difficulty
      from public.srs_cards c
     where c.user_id = v_user;
end
$$;

revoke all on function public.sync_cards(jsonb, uuid[]) from public, anon;
grant execute on function public.sync_cards(jsonb, uuid[]) to authenticated;
