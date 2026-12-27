-- ============================================================================
-- FinTrack Migrasi: Edit Saldo Awal Kantong & Sinkronisasi Target saat Soft Delete/Restore Alokasi
-- File: supabase/migrations/20261226_update_pocket_opening_balance.sql
-- ============================================================================

-- 1. Perbarui trigger sinkronisasi Target agar juga mendengar perubahan deleted_at pada allocations.
create or replace function public.sync_goals_on_allocation_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_effective_balance numeric;
begin
  if new.balance is distinct from old.balance
     or new.deleted_at is distinct from old.deleted_at then
    v_effective_balance := case when new.deleted_at is not null then 0 else new.balance end;

    update public.goals
    set current_amount = v_effective_balance,
        status = case
          when v_effective_balance >= target_amount then 'completed'
          else 'active'
        end
    where allocation_id = new.id
      and user_id = new.user_id
      and status <> 'cancelled'
      and deleted_at is null;
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_sync_goals_on_allocation_change on public.allocations;
create trigger trg_sync_goals_on_allocation_change
  after update of balance, deleted_at on public.allocations
  for each row execute function public.sync_goals_on_allocation_change();

-- 2. RPC edit Saldo Awal Kantong secara langsung (tanpa membuat transaksi palsu).
create or replace function public.update_pocket_opening_balance(
  p_pocket_id uuid,
  p_new_opening_balance numeric,
  p_allocation_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_pocket public.pockets%rowtype;
  v_alloc public.allocations%rowtype;
  v_delta numeric;
  v_new_current numeric;
begin
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan.';
  end if;
  if p_new_opening_balance is null or p_new_opening_balance < 0 then
    raise exception 'Saldo awal tidak boleh bernilai negatif.';
  end if;

  select * into v_pocket from public.pockets
  where id = p_pocket_id and user_id = v_user_id and deleted_at is null
  for update;
  if not found then
    raise exception 'Kantong aktif tidak ditemukan.';
  end if;

  v_delta := p_new_opening_balance - v_pocket.opening_balance;
  if v_delta = 0 then
    return jsonb_build_object(
      'id', p_pocket_id,
      'opening_balance', v_pocket.opening_balance,
      'current_balance', v_pocket.current_balance
    );
  end if;

  v_new_current := v_pocket.current_balance + v_delta;
  if v_new_current < 0 then
    raise exception 'Saldo awal tidak dapat diturunkan karena sebagian saldo sudah terpakai.';
  end if;

  if v_pocket.has_allocation then
    if p_allocation_id is null then
      raise exception 'Pilih pos alokasi penyesuaian untuk menjaga keseimbangan alokasi.';
    end if;
    select * into v_alloc from public.allocations
    where id = p_allocation_id
      and pocket_id = p_pocket_id
      and user_id = v_user_id
      and deleted_at is null
    for update;
    if not found then
      raise exception 'Pos alokasi penyesuaian tidak ditemukan.';
    end if;
    if (v_alloc.balance + v_delta) < 0 then
      raise exception 'Saldo pos alokasi "%" tidak mencukupi untuk penyesuaian ini.', v_alloc.name;
    end if;
    update public.allocations
    set balance = balance + v_delta
    where id = v_alloc.id and user_id = v_user_id;
  end if;

  update public.pockets
  set opening_balance = p_new_opening_balance,
      current_balance = v_new_current
  where id = p_pocket_id and user_id = v_user_id;

  return jsonb_build_object(
    'id', p_pocket_id,
    'opening_balance', p_new_opening_balance,
    'current_balance', v_new_current
  );
end;
$function$;

revoke all on function public.update_pocket_opening_balance(uuid, numeric, uuid) from public;
grant execute on function public.update_pocket_opening_balance(uuid, numeric, uuid) to authenticated;
