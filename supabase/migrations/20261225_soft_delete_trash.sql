-- ============================================================================
-- FinTrack Migrasi: Fitur Tempat Sampah (Soft Delete — Retensi 30 Hari)
-- File: supabase/migrations/20261225_soft_delete_trash.sql
-- Catatan:
--   - Bersifat idempotent (aman dijalankan ulang).
--   - JANGAN jalankan otomatis ke produksi sebelum ditinjau & disetujui.
--   - Seluruh kebijakan RLS (auth.uid() = user_id) yang sudah ada tetap aktif.
-- ============================================================================

-- 1. Tambah kolom deleted_at pada 6 tabel utama yang memiliki aksi hapus
alter table public.transactions    add column if not exists deleted_at timestamptz null;
alter table public.pockets         add column if not exists deleted_at timestamptz null;
alter table public.allocations     add column if not exists deleted_at timestamptz null;
alter table public.goals           add column if not exists deleted_at timestamptz null;
alter table public.financial_notes add column if not exists deleted_at timestamptz null;
alter table public.categories      add column if not exists deleted_at timestamptz null;

-- 2. Partial index ringan untuk query Tempat Sampah & pembersihan otomatis > 30 hari
create index if not exists idx_transactions_deleted_at
  on public.transactions (user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_pockets_deleted_at
  on public.pockets (user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_allocations_deleted_at
  on public.allocations (user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_goals_deleted_at
  on public.goals (user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_financial_notes_deleted_at
  on public.financial_notes (user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_categories_deleted_at
  on public.categories (user_id, deleted_at) where deleted_at is not null;

-- 3. Soft Delete Transaksi: membalik saldo Kantong & Alokasi lalu menandai deleted_at = now()
create or replace function public.soft_delete_transaction(p_transaction_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid;
  v_tx public.transactions%rowtype;
  v_source_pocket public.pockets%rowtype;
  v_dest_pocket public.pockets%rowtype;
  v_split record;
  v_alloc public.allocations%rowtype;
  v_active_goal public.goals%rowtype;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;

  select * into v_tx
  from public.transactions
  where id = p_transaction_id
    and user_id = v_user_id
    and deleted_at is null
  for update;

  if not found then
    raise exception 'Transaksi aktif tidak ditemukan.';
  end if;

  perform 1 from public.pockets
  where user_id = v_user_id and id in (v_tx.pocket_id, v_tx.to_pocket_id)
  order by id for update;

  perform 1 from public.allocations
  where user_id = v_user_id
    and id in (
      select allocation_id from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and allocation_id is not null
    )
  order by id for update;

  select * into v_source_pocket
  from public.pockets
  where id = v_tx.pocket_id and user_id = v_user_id;

  if v_tx.type = 'income' then
    if v_source_pocket.current_balance < v_tx.amount then
      raise exception 'Transaksi pemasukan tidak dapat dihapus karena sebagian dananya sudah terpakai (saldo Kantong akan negatif).';
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" sudah dihapus. Sesuaikan saldo melalui Kelola Alokasi.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;

      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi "%" sedang berada di Tempat Sampah.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;

      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi "%" sudah terpakai sehingga pemasukan ini tidak dapat dihapus.', v_alloc.name;
      end if;

      update public.allocations
      set balance = balance - v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets
    set current_balance = current_balance - v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;

  elsif v_tx.type = 'expense' then
    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" sudah dihapus. Sesuaikan saldo melalui Kelola Alokasi.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;

      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi "%" sedang berada di Tempat Sampah.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;

      update public.allocations
      set balance = balance + v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets
    set current_balance = current_balance + v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;

  elsif v_tx.type = 'transfer' then
    select * into v_dest_pocket
    from public.pockets
    where id = v_tx.to_pocket_id and user_id = v_user_id;

    if v_dest_pocket.current_balance < v_tx.amount then
      raise exception 'Transfer tidak dapat dihapus karena saldo Kantong tujuan "%" sudah terpakai.', v_dest_pocket.name;
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_dest_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;

      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi tujuan "%" sedang berada di Tempat Sampah.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi tujuan "%" sudah terpakai.', v_alloc.name;
      end if;

      update public.allocations set balance = balance - v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;

      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi sumber "%" sedang berada di Tempat Sampah.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;

      update public.allocations set balance = balance + v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets set current_balance = current_balance - v_tx.amount
    where id = v_dest_pocket.id and user_id = v_user_id;
    update public.pockets set current_balance = current_balance + v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;
  end if;

  update public.transactions
  set deleted_at = now()
  where id = p_transaction_id and user_id = v_user_id;

  return jsonb_build_object('id', p_transaction_id, 'soft_deleted', true);
end;
$function$;

-- 4. Restore Transaksi: memvalidasi induk aktif, menerapkan ulang saldo, & mengosongkan deleted_at
create or replace function public.restore_transaction(p_transaction_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid;
  v_tx public.transactions%rowtype;
  v_source_pocket public.pockets%rowtype;
  v_dest_pocket public.pockets%rowtype;
  v_split record;
  v_alloc public.allocations%rowtype;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;

  select * into v_tx
  from public.transactions
  where id = p_transaction_id
    and user_id = v_user_id
    and deleted_at is not null
  for update;

  if not found then
    raise exception 'Transaksi tidak ditemukan di Tempat Sampah.';
  end if;

  select * into v_source_pocket
  from public.pockets
  where id = v_tx.pocket_id and user_id = v_user_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Pulihkan Kantong asal terlebih dahulu sebelum memulihkan transaksi ini.';
  end if;

  if v_tx.type = 'transfer' then
    select * into v_dest_pocket
    from public.pockets
    where id = v_tx.to_pocket_id and user_id = v_user_id and deleted_at is null
    for update;

    if not found then
      raise exception 'Pulihkan Kantong tujuan terlebih dahulu sebelum memulihkan transfer ini.';
    end if;
  end if;

  perform 1 from public.allocations
  where user_id = v_user_id
    and id in (
      select allocation_id from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and allocation_id is not null
    )
  order by id for update;

  if v_tx.type = 'income' then
    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi "%" masih di Tempat Sampah atau sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;
      update public.allocations set balance = balance + v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets set current_balance = current_balance + v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;

  elsif v_tx.type = 'expense' then
    if v_source_pocket.current_balance < v_tx.amount then
      raise exception 'Saldo Kantong "%" tidak mencukupi untuk memulihkan pengeluaran ini.', v_source_pocket.name;
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi "%" masih di Tempat Sampah atau sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi "%" tidak mencukupi untuk memulihkan pengeluaran ini.', v_alloc.name;
      end if;
      update public.allocations set balance = balance - v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets set current_balance = current_balance - v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;

  elsif v_tx.type = 'transfer' then
    if v_source_pocket.current_balance < v_tx.amount then
      raise exception 'Saldo Kantong asal "%" tidak mencukupi untuk memulihkan transfer ini.', v_source_pocket.name;
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi asal "%" masih di Tempat Sampah atau sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi asal "%" tidak mencukupi.', v_alloc.name;
      end if;
      update public.allocations set balance = balance - v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_dest_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then
        raise exception 'Pos alokasi tujuan "%" masih di Tempat Sampah atau sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi');
      end if;
      update public.allocations set balance = balance + v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets set current_balance = current_balance - v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;
    update public.pockets set current_balance = current_balance + v_tx.amount
    where id = v_dest_pocket.id and user_id = v_user_id;
  end if;

  update public.transactions
  set deleted_at = null
  where id = p_transaction_id and user_id = v_user_id;

  return jsonb_build_object('id', p_transaction_id, 'restored', true);
end;
$function$;

-- 5. Hapus Permanen Transaksi yang SUDAH di Tempat Sampah (tanpa membalik saldo dua kali)
create or replace function public.hard_delete_trashed_transaction(p_transaction_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan.';
  end if;

  delete from public.transactions
  where id = p_transaction_id
    and user_id = v_user_id
    and deleted_at is not null;

  if not found then
    raise exception 'Transaksi tidak ditemukan di Tempat Sampah.';
  end if;

  return jsonb_build_object('id', p_transaction_id, 'hard_deleted', true);
end;
$function$;

-- 6. Auto-purge permanen item di Tempat Sampah yang sudah melewati retensi 30 hari
create or replace function public.purge_expired_trash()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid;
  v_cutoff timestamptz := now() - interval '30 days';
  v_count int := 0;
  v_step int := 0;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    return jsonb_build_object('purged', 0);
  end if;

  -- Urutan aman FK: anak dulu, induk belakangan
  delete from public.transactions where user_id = v_user_id and deleted_at is not null and deleted_at < v_cutoff;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.goals where user_id = v_user_id and deleted_at is not null and deleted_at < v_cutoff;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.financial_notes where user_id = v_user_id and deleted_at is not null and deleted_at < v_cutoff;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.allocations where user_id = v_user_id and deleted_at is not null and deleted_at < v_cutoff;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.pockets p
  where p.user_id = v_user_id and p.deleted_at is not null and p.deleted_at < v_cutoff
    and not exists (select 1 from public.transactions t where t.pocket_id = p.id or t.to_pocket_id = p.id)
    and not exists (select 1 from public.goals g where g.pocket_id = p.id);
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.categories c
  where c.user_id = v_user_id and c.deleted_at is not null and c.deleted_at < v_cutoff
    and not exists (select 1 from public.transactions t where t.category_id = c.id)
    and not exists (select 1 from public.financial_note_items i where i.category_id = c.id);
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  return jsonb_build_object('purged', v_count);
end;
$function$;

-- 7. Kosongkan seluruh Tempat Sampah milik pengguna aktif (urutan aman FK)
create or replace function public.empty_user_trash()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid;
  v_count int := 0;
  v_step int := 0;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan.';
  end if;

  delete from public.transactions where user_id = v_user_id and deleted_at is not null;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.goals where user_id = v_user_id and deleted_at is not null;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.financial_notes where user_id = v_user_id and deleted_at is not null;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.allocations where user_id = v_user_id and deleted_at is not null;
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.pockets p
  where p.user_id = v_user_id and p.deleted_at is not null
    and not exists (select 1 from public.transactions t where t.pocket_id = p.id or t.to_pocket_id = p.id)
    and not exists (select 1 from public.goals g where g.pocket_id = p.id);
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  delete from public.categories c
  where c.user_id = v_user_id and c.deleted_at is not null
    and not exists (select 1 from public.transactions t where t.category_id = c.id)
    and not exists (select 1 from public.financial_note_items i where i.category_id = c.id);
  get diagnostics v_step = row_count; v_count := v_count + v_step;

  return jsonb_build_object('deleted', v_count);
end;
$function$;

-- ============================================================================
-- OPSI JADWAL OTOMATIS (pg_cron):
-- Bila paket Supabase mengaktifkan ekstensi pg_cron, jadwalkan pembersihan harian:
--   select cron.schedule('fintrack-purge-trash', '0 3 * * *', $$
--     delete from public.transactions    where deleted_at < now() - interval '30 days';
--     delete from public.goals           where deleted_at < now() - interval '30 days';
--     delete from public.financial_notes where deleted_at < now() - interval '30 days';
--     delete from public.allocations     where deleted_at < now() - interval '30 days';
--   $$);
-- Fallback aman sudah berjalan otomatis di frontend lewat RPC purge_expired_trash()
-- setiap kali pengguna membuka halaman /trash.
-- ============================================================================
