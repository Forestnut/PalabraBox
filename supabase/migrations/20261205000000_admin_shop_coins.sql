-- Owner tools for the shop and the coin balance: grant or take Boxcoins and hand out or take back
-- outfits for any user. Every function refuses non-admins; coin changes go through the same ledger
-- (and the same per-user lock) as purchases, so a balance can never go below zero.

create function public.admin_grant_boxcoins(p_user_id uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_balance integer;
begin
  perform public.pb_require_admin();
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000 then
    raise exception 'bad amount' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'unknown user' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select coalesce(sum(delta), 0) into v_balance from public.wallet_ledger where user_id = p_user_id;
  if v_balance + p_amount < 0 then
    raise exception 'insufficient_boxcoins' using errcode = 'P0001';
  end if;
  insert into public.wallet_ledger (user_id, delta, reason) values (p_user_id, p_amount, 'admin_grant');
  return v_balance + p_amount;
end
$$;

-- The outfit ids a user owns.
create function public.admin_user_outfits(p_user_id uuid)
returns setof text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.pb_require_admin();
  return query select o.outfit_id from public.user_outfits o where o.user_id = p_user_id order by o.outfit_id;
end
$$;

-- Gives an outfit (free, not worn yet) or takes it back.
create function public.admin_set_outfit(p_user_id uuid, p_outfit_id text, p_owned boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slot text := (public.pb_outfit(p_outfit_id)).slot;
begin
  perform public.pb_require_admin();
  if v_slot is null then
    raise exception 'unknown outfit' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'unknown user' using errcode = '22023';
  end if;
  if p_owned then
    insert into public.user_outfits (user_id, outfit_id, slot) values (p_user_id, p_outfit_id, v_slot)
      on conflict do nothing;
  else
    delete from public.user_outfits where user_id = p_user_id and outfit_id = p_outfit_id;
  end if;
end
$$;

revoke all on function public.admin_grant_boxcoins(uuid, integer), public.admin_user_outfits(uuid),
  public.admin_set_outfit(uuid, text, boolean) from public, anon;
grant execute on function public.admin_grant_boxcoins(uuid, integer), public.admin_user_outfits(uuid),
  public.admin_set_outfit(uuid, text, boolean) to authenticated;
