-- Boxcoin balance and buying extra hearts. Hearts themselves live in the lesson (3 mistakes per lesson);
-- the only server-side part is spending coins, so a client cannot give itself coins or hearts for free.

-- Price list (coins). One place so the app and the checks agree; changing it needs a migration.
create function public.pb_heart_price(p_count integer)
returns integer
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_count when 1 then 20 when 3 then 50 else null end
$$;

create function public.get_boxcoins()
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(sum(delta), 0)::integer from public.wallet_ledger where user_id = auth.uid()
$$;

-- Spends coins on 1 or 3 hearts and returns the new balance. Raises 'insufficient_boxcoins' when short.
create function public.buy_hearts(p_count integer)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_price integer := public.pb_heart_price(p_count);
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if v_price is null then
    raise exception 'bad heart count' using errcode = '22023';
  end if;
  -- one purchase at a time per person, so two tabs cannot overspend the same coins
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  select coalesce(sum(delta), 0) into v_balance from public.wallet_ledger where user_id = v_user;
  if v_balance < v_price then
    raise exception 'insufficient_boxcoins' using errcode = 'P0001';
  end if;
  insert into public.wallet_ledger (user_id, delta, reason)
    values (v_user, -v_price, 'hearts_' || p_count);
  return v_balance - v_price;
end
$$;

revoke all on function public.pb_heart_price(integer), public.get_boxcoins(), public.buy_hearts(integer)
  from public, anon;
grant execute on function public.pb_heart_price(integer), public.get_boxcoins(), public.buy_hearts(integer)
  to authenticated;
