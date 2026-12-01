-- Defence in depth. Anonymous (guest) sessions use the `authenticated` role, so every table must be
-- safe against that role. The legacy content tables have RLS on with a read-only policy, so writes
-- were already denied, but the roles still held write privileges. Remove them: a future policy
-- mistake could otherwise expose these tables to any guest.
do $$
declare
  t text;
begin
  foreach t in array array['questions', 'scenarios', 'scenario_translations', 'words', 'word_translations'] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke insert, update, delete, truncate, references, trigger on public.%I from anon, authenticated', t);
    end if;
  end loop;
end $$;
