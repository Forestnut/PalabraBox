-- Boxik's wardrobe: outfits are bought with Boxcoins and worn one per slot.
-- The price list lives here (the app shows the same list but the database is the one that charges);
-- what a person owns and wears is a table written only through the RPCs below.

create table public.user_outfits (
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id text not null,
  slot text not null,
  equipped boolean not null default false,
  acquired_at timestamptz not null default now(),
  primary key (user_id, outfit_id)
);
-- at most one worn outfit per slot
create unique index user_outfits_one_per_slot on public.user_outfits (user_id, slot) where equipped;

alter table public.user_outfits enable row level security;
create policy user_outfits_select on public.user_outfits for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.user_outfits from anon, authenticated;
grant select on public.user_outfits to authenticated;

-- id -> (slot, price); null for an id that is not on sale
create function public.pb_outfit(p_id text, out slot text, out price integer)
language sql
immutable
set search_path = public, pg_temp
as $$
  select v.slot, v.price
    from (values
      ('party_hat', 'head', 40),
      ('cap', 'head', 80),
      ('crown', 'head', 150),
      ('glasses', 'face', 60),
      ('sunglasses', 'face', 90),
      ('bowtie', 'neck', 50)
    ) as v (id, slot, price)
   where v.id = p_id
$$;

create function public.get_my_outfits()
returns table (outfit_id text, slot text, equipped boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select o.outfit_id, o.slot, o.equipped from public.user_outfits o where o.user_id = auth.uid()
$$;

-- Buys an outfit and puts it on; returns the new Boxcoin balance.
create function public.buy_outfit(p_outfit_id text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_slot text;
  v_price integer;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select o.slot, o.price into v_slot, v_price from public.pb_outfit(p_outfit_id) o;
  if v_price is null then
    raise exception 'unknown outfit' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if exists (select 1 from public.user_outfits where user_id = v_user and outfit_id = p_outfit_id) then
    raise exception 'already_owned' using errcode = 'P0001';
  end if;
  select coalesce(sum(delta), 0) into v_balance from public.wallet_ledger where user_id = v_user;
  if v_balance < v_price then
    raise exception 'insufficient_boxcoins' using errcode = 'P0001';
  end if;
  insert into public.wallet_ledger (user_id, delta, reason)
    values (v_user, -v_price, 'outfit_' || p_outfit_id);
  update public.user_outfits set equipped = false where user_id = v_user and slot = v_slot and equipped;
  insert into public.user_outfits (user_id, outfit_id, slot, equipped)
    values (v_user, p_outfit_id, v_slot, true);
  return v_balance - v_price;
end
$$;

-- Puts an owned outfit on (replacing what is worn in its slot) or takes it off.
create function public.equip_outfit(p_outfit_id text, p_on boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_slot text;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select o.slot into v_slot from public.user_outfits o where o.user_id = v_user and o.outfit_id = p_outfit_id;
  if v_slot is null then
    raise exception 'not_owned' using errcode = 'P0001';
  end if;
  if p_on then
    update public.user_outfits set equipped = false where user_id = v_user and slot = v_slot and equipped;
  end if;
  update public.user_outfits set equipped = p_on where user_id = v_user and outfit_id = p_outfit_id;
end
$$;

-- The owner's test reset forgets the wardrobe along with the coins.
create or replace function public.admin_reset_my_progress()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_admin();
begin
  delete from public.lesson_progress where user_id = v_user;
  delete from public.daily_activity where user_id = v_user;
  delete from public.wallet_ledger where user_id = v_user;
  delete from public.user_outfits where user_id = v_user;
end
$$;

revoke all on function public.pb_outfit(text), public.get_my_outfits(), public.buy_outfit(text),
  public.equip_outfit(text, boolean) from public, anon;
grant execute on function public.pb_outfit(text), public.get_my_outfits(), public.buy_outfit(text),
  public.equip_outfit(text, boolean) to authenticated;
