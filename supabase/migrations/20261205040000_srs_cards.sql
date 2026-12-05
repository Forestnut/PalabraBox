-- Flashcard study state per account, so a new device or a cleared browser keeps the learner's
-- reviews. The Leitner scheduler stays on the client; the server only stores each card's state and
-- keeps the newer of two versions (last write wins by updated_at).

create table public.srs_cards (
  user_id uuid not null references auth.users (id) on delete cascade,
  lexeme_id uuid not null references public.lexemes (id) on delete cascade,
  box smallint not null check (box between 0 and 5),
  due_at timestamptz not null,
  reps integer not null default 0 check (reps >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, lexeme_id)
);

create index srs_cards_lexeme_id_idx on public.srs_cards (lexeme_id);

alter table public.srs_cards enable row level security;
create policy srs_cards_select on public.srs_cards for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.srs_cards from anon, authenticated;
grant select on public.srs_cards to authenticated;

-- Push the device's cards and get the merged state back in one call.
--   p_cards:  [{ "id": <lexeme uuid>, "box": 0-5, "due_at": <iso>, "reps": n, "lapses": n, "updated_at": <iso> }]
--   p_forget: lexeme ids whose study state was reset on the device
-- A card is stored only when it is newer than the stored one; unknown lexemes are skipped.
create function public.sync_cards(p_cards jsonb default '[]', p_forget uuid[] default '{}')
returns table (id uuid, box smallint, due_at timestamptz, reps integer, lapses integer, updated_at timestamptz)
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

  insert into public.srs_cards as c (user_id, lexeme_id, box, due_at, reps, lapses, updated_at)
  select v_user, x.id, x.box, x.due_at, x.reps, x.lapses, least(x.updated_at, now())
    from jsonb_to_recordset(p_cards) as x (id uuid, box smallint, due_at timestamptz, reps integer, lapses integer, updated_at timestamptz)
   where x.id is not null
     and x.box between 0 and 5
     and x.reps >= 0 and x.lapses >= 0
     and x.due_at is not null and x.updated_at is not null
     and exists (select 1 from public.lexemes l where l.id = x.id)
     and not (x.id = any (p_forget))
  on conflict (user_id, lexeme_id) do update
    set box = excluded.box, due_at = excluded.due_at, reps = excluded.reps,
        lapses = excluded.lapses, updated_at = excluded.updated_at
    where excluded.updated_at > c.updated_at;

  return query
    select c.lexeme_id, c.box, c.due_at, c.reps, c.lapses, c.updated_at
      from public.srs_cards c
     where c.user_id = v_user;
end
$$;

revoke all on function public.sync_cards(jsonb, uuid[]) from public, anon;
grant execute on function public.sync_cards(jsonb, uuid[]) to authenticated;
