-- ============================================================================
-- FinTrack Migrasi (Opsi 1):
--   1. Pos alokasi baru Rp 0 + validasi nama unik case-insensitive di save_pocket_allocations
--   2. Buat alokasi baru secara atomik langsung dari Pemasukan di create_transaction
--   3. Transfer antar pos alokasi di kantong yang sama (to_pocket_id = pocket_id,
--      alokasi tujuan <> alokasi asal) tanpa mengubah saldo kantong induk
-- File: supabase/migrations/20261231_alloc_zero_income_create_same_pocket_transfer.sql
-- Catatan:
--   - Backward-compatible & aman tanpa menghapus data lama.
--   - Proteksi hapus/edit alokasi ber-Target aktif di save_pocket_allocations tetap utuh.
--   - Transaksi pada alokasi ber-Target tetap terbuka & trigger sync Target tetap aktif.
-- ============================================================================

-- 1. Longgarkan CHECK constraint transactions_check agar transfer sesama kantong diizinkan
--    (validasi wajib ber-alokasi & alokasi tujuan <> asal ditegakkan di RPC transaksi).
alter table public.transactions drop constraint if exists transactions_check;
alter table public.transactions add constraint transactions_check check (
  (
    type = 'transfer'
    and category_id is null
    and to_pocket_id is not null
  )
  or
  (
    type in ('income', 'expense')
    and category_id is not null
    and to_pocket_id is null
  )
);

-- 2. save_pocket_allocations: izinkan balance >= 0, wajib SUM = current_balance,
--    tolak duplikat nama case-insensitive, & pertahankan proteksi Target aktif.
CREATE OR REPLACE FUNCTION public.save_pocket_allocations(p_pocket_id uuid, p_allocations jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_pocket public.pockets%rowtype;
  v_total_alloc numeric(14,2);
  v_item jsonb;
  v_alloc_id uuid;
  v_name text;
  v_balance numeric(14,2);
  v_desc text;
  v_active_goal public.goals%rowtype;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;

  select *
  into v_pocket
  from public.pockets
  where id = p_pocket_id
    and user_id = v_user_id
    and deleted_at is null
  for update;

  if not found then
    raise exception 'Kantong tidak ditemukan.';
  end if;

  if p_allocations is null or jsonb_typeof(p_allocations) <> 'array' then
    raise exception 'Data pos alokasi tidak valid.';
  end if;

  -- Skenario B: Hapus semua / Allocation terakhir
  if jsonb_array_length(p_allocations) = 0 then
    select *
    into v_active_goal
    from public.goals
    where pocket_id = p_pocket_id
      and user_id = v_user_id
      and status = 'active'
      and deleted_at is null
      and allocation_id is not null
    limit 1;

    if found then
      raise exception 'Pos alokasi tidak dapat dihapus karena masih terhubung dengan Target Tabungan aktif "%". Selesaikan atau batalkan Target tersebut terlebih dahulu.',
        v_active_goal.name;
    end if;

    update public.transaction_allocation_splits s
    set allocation_name = a.name
    from public.allocations a
    where s.allocation_id = a.id
      and a.pocket_id = p_pocket_id
      and a.user_id = v_user_id
      and a.deleted_at is null
      and s.user_id = v_user_id;

    delete from public.allocations
    where pocket_id = p_pocket_id
      and user_id = v_user_id
      and deleted_at is null;

    update public.pockets
    set has_allocation = false
    where id = p_pocket_id
      and user_id = v_user_id;

    return;
  end if;

  -- Validasi nama kosong & duplikat case-insensitive dalam satu kantong
  if exists (
    select 1
    from jsonb_array_elements(p_allocations) as item
    where trim(coalesce(item ->> 'name', '')) = ''
  ) then
    raise exception 'Nama pos alokasi tidak boleh kosong.';
  end if;

  if (
    select count(*) <> count(distinct lower(trim(coalesce(item ->> 'name', ''))))
    from jsonb_array_elements(p_allocations) as item
  ) then
    raise exception 'Nama pos alokasi tidak boleh kembar di dalam satu kantong.';
  end if;

  -- Skenario A: Tambah / ubah / hapus sebagian pos alokasi (izinkan saldo >= 0)
  select coalesce(sum((item ->> 'balance')::numeric(14,2)), 0)
  into v_total_alloc
  from jsonb_array_elements(p_allocations) as item;

  if v_total_alloc <> v_pocket.current_balance then
    raise exception 'Total alokasi (Rp%) harus sama dengan saldo kantong (Rp%). Sisa dana harus Rp0.',
      v_total_alloc, v_pocket.current_balance;
  end if;

  -- Cek apakah ada pos alokasi yang sedang terikat Target Tabungan aktif yang ikut dihapus
  select g.*
  into v_active_goal
  from public.goals g
  where g.pocket_id = p_pocket_id
    and g.user_id = v_user_id
    and g.status = 'active'
    and g.deleted_at is null
    and g.allocation_id is not null
    and not exists (
      select 1
      from jsonb_array_elements(p_allocations) as item
      where nullif(item ->> 'id', '') is not null
        and (item ->> 'id')::uuid = g.allocation_id
    )
  limit 1;

  if found then
    raise exception 'Pos alokasi yang terhubung dengan Target Tabungan aktif "%" tidak dapat dihapus. Selesaikan atau batalkan Target tersebut terlebih dahulu.',
      v_active_goal.name;
  end if;

  -- Simpan snapshot nama pos alokasi pada riwayat splits sebelum pos dihapus
  update public.transaction_allocation_splits s
  set allocation_name = a.name
  from public.allocations a
  where s.allocation_id = a.id
    and a.pocket_id = p_pocket_id
    and a.user_id = v_user_id
    and a.deleted_at is null
    and s.user_id = v_user_id
    and not exists (
      select 1
      from jsonb_array_elements(p_allocations) as item
      where nullif(item ->> 'id', '') is not null
        and (item ->> 'id')::uuid = a.id
    );

  delete from public.allocations a
  where a.pocket_id = p_pocket_id
    and a.user_id = v_user_id
    and a.deleted_at is null
    and not exists (
      select 1
      from jsonb_array_elements(p_allocations) as item
      where nullif(item ->> 'id', '') is not null
        and (item ->> 'id')::uuid = a.id
    );

  for v_item in select * from jsonb_array_elements(p_allocations)
  loop
    v_alloc_id := nullif(v_item ->> 'id', '')::uuid;
    v_name := trim(coalesce(v_item ->> 'name', ''));
    v_balance := coalesce((v_item ->> 'balance')::numeric(14,2), 0);
    v_desc := nullif(trim(coalesce(v_item ->> 'description', '')), '');

    if v_name = '' then
      raise exception 'Nama pos alokasi tidak boleh kosong.';
    end if;

    if v_balance < 0 then
      raise exception 'Nominal pos alokasi "%" tidak boleh negatif.', v_name;
    end if;

    if v_alloc_id is not null then
      select *
      into v_active_goal
      from public.goals
      where allocation_id = v_alloc_id
        and user_id = v_user_id
        and status = 'active'
        and deleted_at is null;

      if found and v_balance <> v_active_goal.current_amount then
        raise exception 'Nominal pos alokasi "%" terikat pada Target Tabungan aktif "%" (Rp%) dan hanya dapat diubah melalui setoran Target.',
          v_name, v_active_goal.name, v_active_goal.current_amount;
      end if;

      update public.allocations
      set name = v_name,
          balance = v_balance,
          description = v_desc
      where id = v_alloc_id
        and pocket_id = p_pocket_id
        and user_id = v_user_id
        and deleted_at is null;

      if not found then
        raise exception 'Pos alokasi yang ingin diubah tidak ditemukan.';
      end if;
    else
      if exists (
        select 1 from public.allocations
        where pocket_id = p_pocket_id
          and user_id = v_user_id
          and lower(trim(name)) = lower(v_name)
          and deleted_at is not null
      ) then
        raise exception 'Pos alokasi "%" masih ada di Tempat Sampah Kantong ini. Pulihkan atau hapus permanen terlebih dahulu.', v_name;
      end if;

      insert into public.allocations (pocket_id, user_id, name, balance, description)
      values (p_pocket_id, v_user_id, v_name, v_balance, v_desc);
    end if;
  end loop;

  update public.pockets
  set has_allocation = true
  where id = p_pocket_id
    and user_id = v_user_id;
end;
$function$;

-- 3. create_transaction:
--    - Pemasukan mendukung new_allocation_name pada p_destination_splits (atomik)
--    - Transfer mendukung p_to_pocket_id = p_pocket_id selama ber-alokasi & pos tujuan <> asal
CREATE OR REPLACE FUNCTION public.create_transaction(p_type text, p_amount numeric, p_title text, p_pocket_id uuid, p_transaction_date date DEFAULT CURRENT_DATE, p_category_id uuid DEFAULT NULL::uuid, p_to_pocket_id uuid DEFAULT NULL::uuid, p_notes text DEFAULT NULL::text, p_source_splits jsonb DEFAULT NULL::jsonb, p_destination_splits jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_title text;
  v_category public.categories%rowtype;
  v_source_pocket public.pockets%rowtype;
  v_dest_pocket public.pockets%rowtype;
  v_alloc public.allocations%rowtype;
  v_existing_alloc public.allocations%rowtype;
  v_active_goal public.goals%rowtype;
  v_split_total numeric(14,2);
  v_item jsonb;
  v_alloc_id uuid;
  v_new_alloc_name text;
  v_split_amount numeric(14,2);
  v_tx_id uuid;
  v_same_pocket boolean := false;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;
  if p_type is null or p_type not in ('income', 'expense', 'transfer') then
    raise exception 'Jenis transaksi tidak valid.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal transaksi harus lebih besar dari Rp0.';
  end if;
  v_title := trim(coalesce(p_title, ''));
  if v_title = '' then
    raise exception 'Nama atau deskripsi transaksi wajib diisi.';
  end if;
  if p_pocket_id is null then
    raise exception 'Kantong wajib dipilih.';
  end if;

  if p_type in ('income', 'expense') then
    if p_category_id is null then
      raise exception 'Kategori wajib dipilih untuk pemasukan dan pengeluaran.';
    end if;
    if p_to_pocket_id is not null then
      raise exception 'Kantong tujuan hanya berlaku untuk transaksi transfer.';
    end if;
    select * into v_category from public.categories where id = p_category_id and user_id = v_user_id and deleted_at is null;
    if not found then
      raise exception 'Kategori tidak ditemukan.';
    end if;
    if v_category.type <> p_type then
      raise exception 'Jenis kategori "%" tidak sesuai dengan jenis transaksi.', v_category.name;
    end if;
  else
    if p_category_id is not null then
      raise exception 'Transaksi transfer tidak menggunakan kategori.';
    end if;
    if p_to_pocket_id is null then
      raise exception 'Kantong tujuan transfer wajib dipilih.';
    end if;
    v_same_pocket := (p_to_pocket_id = p_pocket_id);
  end if;

  perform 1 from public.pockets
  where user_id = v_user_id and id in (p_pocket_id, p_to_pocket_id)
  order by id for update;

  select * into v_source_pocket from public.pockets
  where id = p_pocket_id and user_id = v_user_id and is_active = true and deleted_at is null;
  if not found then
    raise exception 'Kantong tidak ditemukan atau sudah tidak aktif.';
  end if;

  if p_type = 'transfer' then
    if v_same_pocket then
      v_dest_pocket := v_source_pocket;
      if not v_source_pocket.has_allocation then
        raise exception 'Pindah saldo pada kantong yang sama hanya dapat dilakukan antar pos alokasi.';
      end if;
    else
      select * into v_dest_pocket from public.pockets
      where id = p_to_pocket_id and user_id = v_user_id and is_active = true and deleted_at is null;
      if not found then
        raise exception 'Kantong tujuan tidak ditemukan atau sudah tidak aktif.';
      end if;
    end if;
  end if;

  insert into public.transactions (
    user_id, type, amount, title, transaction_date,
    category_id, pocket_id, to_pocket_id, notes
  )
  values (
    v_user_id, p_type, p_amount, v_title, coalesce(p_transaction_date, current_date),
    p_category_id, p_pocket_id, p_to_pocket_id, nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_tx_id;

  -- A. PEMASUKAN (INCOME) - izinkan pos Target aktif & pembuatan pos alokasi baru atomik
  if p_type = 'income' then
    if p_source_splits is not null
       and jsonb_typeof(p_source_splits) <> 'null'
       and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
      raise exception 'Transaksi pemasukan tidak menggunakan pos alokasi sumber.';
    end if;

    if v_source_pocket.has_allocation then
      if p_destination_splits is null
         or jsonb_typeof(p_destination_splits) <> 'array'
         or jsonb_array_length(p_destination_splits) = 0 then
        raise exception 'Kantong "%" menggunakan Alokasi. Pilih pos alokasi tujuan pemasukan.', v_source_pocket.name;
      end if;

      -- Cek duplikasi allocation_id pada baris yang memilih pos lama
      if (
        select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
        from jsonb_array_elements(p_destination_splits) as item
        where nullif(trim(coalesce(item ->> 'allocation_id', '')), '') is not null
      ) then
        raise exception 'Pos alokasi tujuan tidak boleh dipilih ganda.';
      end if;

      -- Cek duplikasi nama (case-insensitive) pada baris yang membuat pos baru
      if (
        select count(*) <> count(distinct lower(trim(item ->> 'new_allocation_name')))
        from jsonb_array_elements(p_destination_splits) as item
        where nullif(trim(coalesce(item ->> 'allocation_id', '')), '') is null
          and trim(coalesce(item ->> 'new_allocation_name', '')) <> ''
      ) then
        raise exception 'Nama pos alokasi baru tidak boleh sama di lebih dari satu baris.';
      end if;

      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0) into v_split_total
      from jsonb_array_elements(p_destination_splits) as item;
      if v_split_total <> p_amount then
        raise exception 'Total pembagian alokasi (Rp%) harus sama dengan nominal pemasukan (Rp%).',
          v_split_total, p_amount;
      end if;

      perform 1 from public.allocations
      where user_id = v_user_id and id in (
        select (item ->> 'allocation_id')::uuid
        from jsonb_array_elements(p_destination_splits) as item
        where nullif(trim(coalesce(item ->> 'allocation_id', '')), '') is not null
      ) order by id for update;

      for v_item in select * from jsonb_array_elements(p_destination_splits)
      loop
        v_alloc_id := nullif(trim(coalesce(v_item ->> 'allocation_id', '')), '')::uuid;
        v_new_alloc_name := trim(coalesce(v_item ->> 'new_allocation_name', ''));
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);

        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.';
        end if;

        if v_alloc_id is null then
          if v_new_alloc_name = '' then
            raise exception 'Pilih pos alokasi tujuan atau masukkan nama pos alokasi baru.';
          end if;

          select * into v_existing_alloc
          from public.allocations
          where pocket_id = p_pocket_id
            and user_id = v_user_id
            and lower(trim(name)) = lower(v_new_alloc_name)
          limit 1;

          if found then
            if v_existing_alloc.deleted_at is null then
              raise exception 'Pos alokasi "%" sudah ada di Kantong "%". Silakan pilih dari daftar.',
                v_existing_alloc.name, v_source_pocket.name;
            else
              raise exception 'Pos alokasi "%" masih ada di Tempat Sampah Kantong "%". Pulihkan atau hapus permanen di Tempat Sampah terlebih dahulu.',
                v_existing_alloc.name, v_source_pocket.name;
            end if;
          end if;

          -- Buat pos alokasi baru sekaligus langsung isi nominal split secara atomik
          insert into public.allocations (pocket_id, user_id, name, balance, description)
          values (p_pocket_id, v_user_id, v_new_alloc_name, v_split_amount, null)
          returning * into v_alloc;
          v_alloc_id := v_alloc.id;
        else
          select * into v_alloc from public.allocations
          where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id and deleted_at is null;
          if not found then
            raise exception 'Pos alokasi tujuan tidak ditemukan pada Kantong "%".', v_source_pocket.name;
          end if;

          -- Trigger trg_sync_goals_on_allocation_change otomatis memperbarui goals.current_amount & status
          update public.allocations set balance = balance + v_split_amount
          where id = v_alloc_id and user_id = v_user_id;
        end if;

        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount
        )
        values (
          v_user_id, v_tx_id, v_alloc_id, v_alloc.name, p_pocket_id, 'destination', v_split_amount
        );

        -- Catat pula di goal_contributions bila alokasi ini terhubung ke Target aktif
        select * into v_active_goal from public.goals
        where allocation_id = v_alloc_id and user_id = v_user_id and status = 'active' and deleted_at is null
        limit 1;
        if found then
          insert into public.goal_contributions (
            goal_id, user_id, pocket_id, allocation_id, amount, contribution_date, notes, transaction_id
          )
          values (
            v_active_goal.id, v_user_id, p_pocket_id, v_alloc_id, v_split_amount,
            coalesce(p_transaction_date, current_date),
            coalesce(nullif(trim(coalesce(p_notes, '')), ''), v_title),
            v_tx_id
          );
        end if;
      end loop;
    else
      if p_destination_splits is not null
         and jsonb_typeof(p_destination_splits) <> 'null'
         and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
        raise exception 'Kantong "%" tidak menggunakan Alokasi.', v_source_pocket.name;
      end if;
    end if;

    update public.pockets set current_balance = current_balance + p_amount
    where id = p_pocket_id and user_id = v_user_id;

  -- B. PENGELUARAN & TRANSFER
  else
    if p_type = 'expense'
       and p_destination_splits is not null
       and jsonb_typeof(p_destination_splits) <> 'null'
       and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
      raise exception 'Transaksi pengeluaran tidak menggunakan pos alokasi tujuan.';
    end if;

    if not v_same_pocket and v_source_pocket.current_balance < p_amount then
      raise exception 'Saldo Kantong "%" tidak mencukupi (tersedia Rp%).',
        v_source_pocket.name, v_source_pocket.current_balance;
    end if;

    -- Validasi anti-overlap pos alokasi saat transfer di kantong yang sama
    if p_type = 'transfer' and v_same_pocket then
      if p_source_splits is null or jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) = 0 then
        raise exception 'Kantong "%" menggunakan Alokasi. Pilih pos alokasi sumber.', v_source_pocket.name;
      end if;
      if p_destination_splits is null or jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) = 0 then
        raise exception 'Kantong tujuan "%" menggunakan Alokasi. Pilih pos alokasi tujuan.', v_dest_pocket.name;
      end if;
      if exists (
        select 1
        from jsonb_array_elements(p_source_splits) as s
        join jsonb_array_elements(p_destination_splits) as d
          on nullif(trim(coalesce(s ->> 'allocation_id', '')), '')::uuid
           = nullif(trim(coalesce(d ->> 'allocation_id', '')), '')::uuid
      ) then
        raise exception 'Pos alokasi tujuan harus berbeda dari pos alokasi asal.';
      end if;
    end if;

    -- Kunci seluruh pos alokasi yang terlibat secara terurut untuk mencegah deadlock
    perform 1 from public.allocations
    where user_id = v_user_id and id in (
      select nullif(trim(coalesce(item ->> 'allocation_id', '')), '')::uuid
      from jsonb_array_elements(coalesce(p_source_splits, '[]'::jsonb)) as item
      where nullif(trim(coalesce(item ->> 'allocation_id', '')), '') is not null
      union
      select nullif(trim(coalesce(item ->> 'allocation_id', '')), '')::uuid
      from jsonb_array_elements(coalesce(p_destination_splits, '[]'::jsonb)) as item
      where nullif(trim(coalesce(item ->> 'allocation_id', '')), '') is not null
    ) order by id for update;

    if v_source_pocket.has_allocation then
      if p_source_splits is null or jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) = 0 then
        raise exception 'Kantong "%" menggunakan Alokasi. Pilih pos alokasi sumber.', v_source_pocket.name;
      end if;
      if (select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
          from jsonb_array_elements(p_source_splits) as item) then
        raise exception 'Pos alokasi sumber tidak boleh dipilih ganda.';
      end if;
      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0) into v_split_total
      from jsonb_array_elements(p_source_splits) as item;
      if v_split_total <> p_amount then
        raise exception 'Total pembagian alokasi sumber (Rp%) harus sama dengan nominal transaksi (Rp%).',
          v_split_total, p_amount;
      end if;

      for v_item in select * from jsonb_array_elements(p_source_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.';
        end if;
        select * into v_alloc from public.allocations
        where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id and deleted_at is null;
        if not found then
          raise exception 'Pos alokasi sumber tidak ditemukan pada Kantong "%".', v_source_pocket.name;
        end if;
        if v_alloc.balance < v_split_amount then
          raise exception 'Saldo pos alokasi "%" tidak mencukupi (tersedia Rp%).', v_alloc.name, v_alloc.balance;
        end if;
        update public.allocations set balance = balance - v_split_amount where id = v_alloc_id and user_id = v_user_id;
        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount
        )
        values (v_user_id, v_tx_id, v_alloc_id, v_alloc.name, p_pocket_id, 'source', v_split_amount);
      end loop;
    else
      if p_source_splits is not null
         and jsonb_typeof(p_source_splits) <> 'null'
         and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
        raise exception 'Kantong "%" tidak menggunakan Alokasi.', v_source_pocket.name;
      end if;
    end if;

    if not v_same_pocket then
      update public.pockets set current_balance = current_balance - p_amount where id = p_pocket_id and user_id = v_user_id;
    end if;

    if p_type = 'transfer' then
      if v_dest_pocket.has_allocation then
        if p_destination_splits is null or jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) = 0 then
          raise exception 'Kantong tujuan "%" menggunakan Alokasi. Pilih pos alokasi tujuan.', v_dest_pocket.name;
        end if;
        if (select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
            from jsonb_array_elements(p_destination_splits) as item) then
          raise exception 'Pos alokasi tujuan tidak boleh dipilih ganda.';
        end if;
        select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0) into v_split_total
        from jsonb_array_elements(p_destination_splits) as item;
        if v_split_total <> p_amount then
          raise exception 'Total pembagian alokasi tujuan (Rp%) harus sama dengan nominal transfer (Rp%).',
            v_split_total, p_amount;
        end if;
        for v_item in select * from jsonb_array_elements(p_destination_splits)
        loop
          v_alloc_id := (v_item ->> 'allocation_id')::uuid;
          v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
          if v_split_amount <= 0 then
            raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.';
          end if;
          select * into v_alloc from public.allocations
          where id = v_alloc_id and pocket_id = p_to_pocket_id and user_id = v_user_id and deleted_at is null;
          if not found then
            raise exception 'Pos alokasi tujuan tidak ditemukan pada Kantong "%".', v_dest_pocket.name;
          end if;
          update public.allocations set balance = balance + v_split_amount where id = v_alloc_id and user_id = v_user_id;
          insert into public.transaction_allocation_splits (
            user_id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount
          )
          values (v_user_id, v_tx_id, v_alloc_id, v_alloc.name, p_to_pocket_id, 'destination', v_split_amount);
        end loop;
      else
        if p_destination_splits is not null
           and jsonb_typeof(p_destination_splits) <> 'null'
           and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
          raise exception 'Kantong tujuan "%" tidak menggunakan Alokasi.', v_dest_pocket.name;
        end if;
      end if;

      if not v_same_pocket then
        update public.pockets set current_balance = current_balance + p_amount where id = p_to_pocket_id and user_id = v_user_id;
      end if;
    end if;
  end if;

  return jsonb_build_object('id', v_tx_id, 'type', p_type, 'amount', p_amount);
end;
$function$;

-- 4. update_transaction: dukung rollback & penerapan transfer sesama kantong secara akurat
CREATE OR REPLACE FUNCTION public.update_transaction(p_transaction_id uuid, p_type text, p_amount numeric, p_title text, p_pocket_id uuid, p_transaction_date date DEFAULT CURRENT_DATE, p_category_id uuid DEFAULT NULL::uuid, p_to_pocket_id uuid DEFAULT NULL::uuid, p_notes text DEFAULT NULL::text, p_source_splits jsonb DEFAULT NULL::jsonb, p_destination_splits jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_old_tx public.transactions%rowtype;
  v_title text;
  v_category public.categories%rowtype;
  v_old_src_pocket public.pockets%rowtype;
  v_old_dst_pocket public.pockets%rowtype;
  v_new_src_pocket public.pockets%rowtype;
  v_new_dst_pocket public.pockets%rowtype;
  v_split record;
  v_alloc public.allocations%rowtype;
  v_gc public.goal_contributions%rowtype;
  v_goal public.goals%rowtype;
  v_new_goal_amount numeric(14,2);
  v_new_gc_alloc_id uuid;
  v_split_total numeric(14,2);
  v_item jsonb;
  v_alloc_id uuid;
  v_split_amount numeric(14,2);
  v_old_same_pocket boolean := false;
  v_new_same_pocket boolean := false;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;
  select * into v_old_tx from public.transactions where id = p_transaction_id and user_id = v_user_id for update;
  if not found then
    raise exception 'Transaksi yang ingin diubah tidak ditemukan.';
  end if;
  select * into v_gc from public.goal_contributions where transaction_id = p_transaction_id and user_id = v_user_id for update;
  if v_gc.id is not null and p_type <> 'income' then
    raise exception 'Transaksi Dana Target hanya dapat berupa Pemasukan. Ubah nominalnya atau hapus transaksi jika ingin membatalkan setoran.';
  end if;
  if p_type is null or p_type not in ('income', 'expense', 'transfer') then
    raise exception 'Jenis transaksi tidak valid.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal transaksi harus lebih besar dari Rp0.';
  end if;
  v_title := trim(coalesce(p_title, ''));
  if v_title = '' then
    raise exception 'Nama atau deskripsi transaksi wajib diisi.';
  end if;
  if p_pocket_id is null then
    raise exception 'Kantong wajib dipilih.';
  end if;
  if p_type in ('income', 'expense') then
    if p_category_id is null then raise exception 'Kategori wajib dipilih untuk pemasukan dan pengeluaran.'; end if;
    if p_to_pocket_id is not null then raise exception 'Kantong tujuan hanya berlaku untuk transaksi transfer.'; end if;
    select * into v_category from public.categories where id = p_category_id and user_id = v_user_id and deleted_at is null;
    if not found then raise exception 'Kategori tidak ditemukan.'; end if;
    if v_category.type <> p_type then raise exception 'Jenis kategori "%" tidak sesuai dengan jenis transaksi.', v_category.name; end if;
  else
    if p_category_id is not null then raise exception 'Transaksi transfer tidak menggunakan kategori.'; end if;
    if p_to_pocket_id is null then raise exception 'Kantong tujuan transfer wajib dipilih.'; end if;
    v_new_same_pocket := (p_to_pocket_id = p_pocket_id);
  end if;

  v_old_same_pocket := (v_old_tx.type = 'transfer' and v_old_tx.to_pocket_id = v_old_tx.pocket_id);

  perform 1 from public.pockets
  where user_id = v_user_id and id in (v_old_tx.pocket_id, v_old_tx.to_pocket_id, p_pocket_id, p_to_pocket_id)
  order by id for update;

  perform 1 from public.allocations
  where user_id = v_user_id and id in (
    select allocation_id from public.transaction_allocation_splits
    where transaction_id = p_transaction_id and user_id = v_user_id and allocation_id is not null
    union
    select nullif(trim(coalesce(item ->> 'allocation_id', '')), '')::uuid
    from jsonb_array_elements(coalesce(p_source_splits, '[]'::jsonb)) as item
    where nullif(trim(coalesce(item ->> 'allocation_id', '')), '') is not null
    union
    select nullif(trim(coalesce(item ->> 'allocation_id', '')), '')::uuid
    from jsonb_array_elements(coalesce(p_destination_splits, '[]'::jsonb)) as item
    where nullif(trim(coalesce(item ->> 'allocation_id', '')), '') is not null
  ) order by id for update;

  select * into v_old_src_pocket from public.pockets where id = v_old_tx.pocket_id and user_id = v_user_id;

  -- Rollback transaksi lama
  if v_old_tx.type = 'income' then
    if v_old_src_pocket.current_balance < v_old_tx.amount then
      raise exception 'Transaksi pemasukan lama tidak dapat diubah karena sebagian dananya sudah terpakai.';
    end if;
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_old_src_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi "%" dari pemasukan lama sudah terpakai.', v_alloc.name;
      end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance - v_old_tx.amount where id = v_old_src_pocket.id and user_id = v_user_id;
  elsif v_old_tx.type = 'expense' then
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_old_src_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance + v_old_tx.amount where id = v_old_src_pocket.id and user_id = v_user_id;
  elsif v_old_tx.type = 'transfer' then
    select * into v_old_dst_pocket from public.pockets where id = v_old_tx.to_pocket_id and user_id = v_user_id;
    if not v_old_same_pocket and v_old_dst_pocket.current_balance < v_old_tx.amount then
      raise exception 'Transfer lama tidak dapat diubah karena saldo Kantong tujuan "%" sudah terpakai.', v_old_dst_pocket.name;
    end if;
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_old_dst_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi tujuan "%" sudah terpakai.', v_alloc.name;
      end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_old_src_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    if not v_old_same_pocket then
      update public.pockets set current_balance = current_balance - v_old_tx.amount where id = v_old_dst_pocket.id and user_id = v_user_id;
      update public.pockets set current_balance = current_balance + v_old_tx.amount where id = v_old_src_pocket.id and user_id = v_user_id;
    end if;
  end if;

  delete from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id;

  select * into v_new_src_pocket from public.pockets where id = p_pocket_id and user_id = v_user_id and is_active = true and deleted_at is null;
  if not found then raise exception 'Kantong baru tidak ditemukan atau sudah tidak aktif.'; end if;
  if p_type = 'transfer' then
    if v_new_same_pocket then
      v_new_dst_pocket := v_new_src_pocket;
      if not v_new_src_pocket.has_allocation then
        raise exception 'Pindah saldo pada kantong yang sama hanya dapat dilakukan antar pos alokasi.';
      end if;
    else
      select * into v_new_dst_pocket from public.pockets where id = p_to_pocket_id and user_id = v_user_id and is_active = true and deleted_at is null;
      if not found then raise exception 'Kantong tujuan baru tidak ditemukan atau sudah tidak aktif.'; end if;
    end if;
  end if;

  update public.transactions
  set type = p_type, amount = p_amount, title = v_title,
      transaction_date = coalesce(p_transaction_date, current_date),
      category_id = p_category_id, pocket_id = p_pocket_id, to_pocket_id = p_to_pocket_id,
      notes = nullif(trim(coalesce(p_notes, '')), '')
  where id = p_transaction_id and user_id = v_user_id;

  v_new_gc_alloc_id := null;

  if p_type = 'income' then
    if p_source_splits is not null and jsonb_typeof(p_source_splits) <> 'null'
       and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
      raise exception 'Transaksi pemasukan tidak menggunakan pos alokasi sumber.';
    end if;
    if v_new_src_pocket.has_allocation then
      if p_destination_splits is null or jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) = 0 then
        raise exception 'Kantong "%" menggunakan Alokasi. Pilih pos alokasi tujuan pemasukan.', v_new_src_pocket.name;
      end if;
      if (select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
          from jsonb_array_elements(p_destination_splits) as item) then
        raise exception 'Pos alokasi tujuan tidak boleh dipilih ganda.';
      end if;
      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0) into v_split_total
      from jsonb_array_elements(p_destination_splits) as item;
      if v_split_total <> p_amount then
        raise exception 'Total pembagian alokasi (Rp%) harus sama dengan nominal pemasukan (Rp%).', v_split_total, p_amount;
      end if;

      for v_item in select * from jsonb_array_elements(p_destination_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
        if v_split_amount <= 0 then raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.'; end if;
        select * into v_alloc from public.allocations where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id and deleted_at is null;
        if not found then raise exception 'Pos alokasi tujuan tidak ditemukan pada Kantong "%".', v_new_src_pocket.name; end if;
        if v_new_gc_alloc_id is null then v_new_gc_alloc_id := v_alloc_id; end if;
        update public.allocations set balance = balance + v_split_amount where id = v_alloc_id and user_id = v_user_id;
        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount
        )
        values (v_user_id, p_transaction_id, v_alloc_id, v_alloc.name, p_pocket_id, 'destination', v_split_amount);
      end loop;
    else
      if p_destination_splits is not null and jsonb_typeof(p_destination_splits) <> 'null'
         and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
        raise exception 'Kantong "%" tidak menggunakan Alokasi.', v_new_src_pocket.name;
      end if;
    end if;
    update public.pockets set current_balance = current_balance + p_amount where id = p_pocket_id and user_id = v_user_id;
  else
    if p_type = 'expense' and p_destination_splits is not null and jsonb_typeof(p_destination_splits) <> 'null'
       and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
      raise exception 'Transaksi pengeluaran tidak menggunakan pos alokasi tujuan.';
    end if;
    if not v_new_same_pocket and v_new_src_pocket.current_balance < p_amount then
      raise exception 'Saldo Kantong "%" tidak mencukupi (tersedia Rp%).', v_new_src_pocket.name, v_new_src_pocket.current_balance;
    end if;

    if p_type = 'transfer' and v_new_same_pocket then
      if p_source_splits is null or jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) = 0 then
        raise exception 'Kantong "%" menggunakan Alokasi. Pilih pos alokasi sumber.', v_new_src_pocket.name;
      end if;
      if p_destination_splits is null or jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) = 0 then
        raise exception 'Kantong tujuan "%" menggunakan Alokasi. Pilih pos alokasi tujuan.', v_new_dst_pocket.name;
      end if;
      if exists (
        select 1
        from jsonb_array_elements(p_source_splits) as s
        join jsonb_array_elements(p_destination_splits) as d
          on nullif(trim(coalesce(s ->> 'allocation_id', '')), '')::uuid
           = nullif(trim(coalesce(d ->> 'allocation_id', '')), '')::uuid
      ) then
        raise exception 'Pos alokasi tujuan harus berbeda dari pos alokasi asal.';
      end if;
    end if;

    if v_new_src_pocket.has_allocation then
      if p_source_splits is null or jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) = 0 then
        raise exception 'Kantong "%" menggunakan Alokasi. Pilih pos alokasi sumber.', v_new_src_pocket.name;
      end if;
      if (select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
          from jsonb_array_elements(p_source_splits) as item) then
        raise exception 'Pos alokasi sumber tidak boleh dipilih ganda.';
      end if;
      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0) into v_split_total
      from jsonb_array_elements(p_source_splits) as item;
      if v_split_total <> p_amount then
        raise exception 'Total pembagian alokasi sumber (Rp%) harus sama dengan nominal transaksi (Rp%).', v_split_total, p_amount;
      end if;
      for v_item in select * from jsonb_array_elements(p_source_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
        if v_split_amount <= 0 then raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.'; end if;
        select * into v_alloc from public.allocations where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id and deleted_at is null;
        if not found then raise exception 'Pos alokasi sumber tidak ditemukan pada Kantong "%".', v_new_src_pocket.name; end if;
        if v_alloc.balance < v_split_amount then raise exception 'Saldo pos alokasi "%" tidak mencukupi (tersedia Rp%).', v_alloc.name, v_alloc.balance; end if;
        update public.allocations set balance = balance - v_split_amount where id = v_alloc_id and user_id = v_user_id;
        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount
        )
        values (v_user_id, p_transaction_id, v_alloc_id, v_alloc.name, p_pocket_id, 'source', v_split_amount);
      end loop;
    else
      if p_source_splits is not null and jsonb_typeof(p_source_splits) <> 'null'
         and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
        raise exception 'Kantong "%" tidak menggunakan Alokasi.', v_new_src_pocket.name;
      end if;
    end if;

    if not v_new_same_pocket then
      update public.pockets set current_balance = current_balance - p_amount where id = p_pocket_id and user_id = v_user_id;
    end if;

    if p_type = 'transfer' then
      if v_new_dst_pocket.has_allocation then
        if p_destination_splits is null or jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) = 0 then
          raise exception 'Kantong tujuan "%" menggunakan Alokasi. Pilih pos alokasi tujuan.', v_new_dst_pocket.name;
        end if;
        if (select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
            from jsonb_array_elements(p_destination_splits) as item) then
          raise exception 'Pos alokasi tujuan tidak boleh dipilih ganda.';
        end if;
        select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0) into v_split_total
        from jsonb_array_elements(p_destination_splits) as item;
        if v_split_total <> p_amount then
          raise exception 'Total pembagian alokasi tujuan (Rp%) harus sama dengan nominal transfer (Rp%).', v_split_total, p_amount;
        end if;
        for v_item in select * from jsonb_array_elements(p_destination_splits)
        loop
          v_alloc_id := (v_item ->> 'allocation_id')::uuid;
          v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
          if v_split_amount <= 0 then raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.'; end if;
          select * into v_alloc from public.allocations where id = v_alloc_id and pocket_id = p_to_pocket_id and user_id = v_user_id and deleted_at is null;
          if not found then raise exception 'Pos alokasi tujuan tidak ditemukan pada Kantong "%".', v_new_dst_pocket.name; end if;
          update public.allocations set balance = balance + v_split_amount where id = v_alloc_id and user_id = v_user_id;
          insert into public.transaction_allocation_splits (
            user_id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount
          )
          values (v_user_id, p_transaction_id, v_alloc_id, v_alloc.name, p_to_pocket_id, 'destination', v_split_amount);
        end loop;
      else
        if p_destination_splits is not null and jsonb_typeof(p_destination_splits) <> 'null'
           and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
          raise exception 'Kantong tujuan "%" tidak menggunakan Alokasi.', v_new_dst_pocket.name;
        end if;
      end if;

      if not v_new_same_pocket then
        update public.pockets set current_balance = current_balance + p_amount where id = p_to_pocket_id and user_id = v_user_id;
      end if;
    end if;
  end if;

  if v_gc.id is not null then
    update public.goal_contributions
    set amount = p_amount,
        pocket_id = p_pocket_id,
        allocation_id = case when v_new_src_pocket.has_allocation then v_new_gc_alloc_id else null end,
        contribution_date = coalesce(p_transaction_date, current_date),
        notes = nullif(trim(coalesce(p_notes, '')), '')
    where id = v_gc.id and user_id = v_user_id;

    select * into v_goal from public.goals where id = v_gc.goal_id and user_id = v_user_id for update;
    if found and v_goal.allocation_id is null then
      v_new_goal_amount := greatest(0, v_goal.current_amount - v_gc.amount + p_amount);
      update public.goals
      set current_amount = v_new_goal_amount,
          status = case
            when status = 'cancelled' then 'cancelled'
            when v_new_goal_amount >= target_amount then 'completed'
            else 'active'
          end
      where id = v_goal.id and user_id = v_user_id;
    end if;
  end if;

  return jsonb_build_object('id', p_transaction_id, 'type', p_type, 'amount', p_amount);
end;
$function$;

-- 5. delete_transaction: dukung rollback transfer sesama kantong tanpa ubah saldo kantong induk
CREATE OR REPLACE FUNCTION public.delete_transaction(p_transaction_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_tx public.transactions%rowtype;
  v_source_pocket public.pockets%rowtype;
  v_dest_pocket public.pockets%rowtype;
  v_split record;
  v_alloc public.allocations%rowtype;
  v_gc public.goal_contributions%rowtype;
  v_goal public.goals%rowtype;
  v_new_goal_amount numeric(14,2);
  v_same_pocket boolean := false;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;
  select * into v_tx from public.transactions where id = p_transaction_id and user_id = v_user_id for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan.';
  end if;
  select * into v_gc from public.goal_contributions where transaction_id = p_transaction_id and user_id = v_user_id for update;
  v_same_pocket := (v_tx.type = 'transfer' and v_tx.to_pocket_id = v_tx.pocket_id);

  perform 1 from public.pockets where user_id = v_user_id and id in (v_tx.pocket_id, v_tx.to_pocket_id) order by id for update;
  perform 1 from public.allocations where user_id = v_user_id and id in (
    select allocation_id from public.transaction_allocation_splits
    where transaction_id = p_transaction_id and user_id = v_user_id and allocation_id is not null
  ) order by id for update;

  select * into v_source_pocket from public.pockets where id = v_tx.pocket_id and user_id = v_user_id;

  if v_tx.type = 'income' then
    if v_source_pocket.current_balance < v_tx.amount then
      raise exception 'Transaksi pemasukan tidak dapat dihapus karena sebagian dananya sudah terpakai (saldo Kantong akan negatif).';
    end if;
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi "%" sudah terpakai sehingga pemasukan ini tidak dapat dihapus.', v_alloc.name;
      end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance - v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  elsif v_tx.type = 'expense' then
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance + v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  elsif v_tx.type = 'transfer' then
    select * into v_dest_pocket from public.pockets where id = v_tx.to_pocket_id and user_id = v_user_id;
    if not v_same_pocket and v_dest_pocket.current_balance < v_tx.amount then
      raise exception 'Transfer tidak dapat dihapus karena saldo Kantong tujuan "%" sudah terpakai.', v_dest_pocket.name;
    end if;
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      if not v_dest_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo pos alokasi tujuan "%" sudah terpakai sehingga transfer tidak dapat dihapus.', v_alloc.name;
      end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    for v_split in select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then
        raise exception 'Pos alokasi "%" pada transaksi ini sudah dihapus.', coalesce(v_split.allocation_name, 'Alokasi lama');
      end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    if not v_same_pocket then
      update public.pockets set current_balance = current_balance - v_tx.amount where id = v_dest_pocket.id and user_id = v_user_id;
      update public.pockets set current_balance = current_balance + v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
    end if;
  end if;

  if v_gc.id is not null then
    select * into v_goal from public.goals where id = v_gc.goal_id and user_id = v_user_id for update;
    if found and v_goal.allocation_id is null then
      v_new_goal_amount := greatest(0, v_goal.current_amount - v_gc.amount);
      update public.goals
      set current_amount = v_new_goal_amount,
          status = case
            when status = 'cancelled' then 'cancelled'
            when v_new_goal_amount >= target_amount then 'completed'
            else 'active'
          end
      where id = v_goal.id and user_id = v_user_id;
    end if;
    delete from public.goal_contributions where id = v_gc.id and user_id = v_user_id;
  end if;

  delete from public.transactions where id = p_transaction_id and user_id = v_user_id;
  return jsonb_build_object('id', p_transaction_id, 'deleted', true);
end;
$function$;

-- 6. soft_delete_transaction & restore_transaction: dukung transfer sesama kantong tanpa sentuh saldo kantong induk
CREATE OR REPLACE FUNCTION public.soft_delete_transaction(p_transaction_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_tx public.transactions%rowtype;
  v_source_pocket public.pockets%rowtype;
  v_dest_pocket public.pockets%rowtype;
  v_split record;
  v_alloc public.allocations%rowtype;
  v_same_pocket boolean := false;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then raise exception 'Sesi login tidak ditemukan. Silakan login kembali.'; end if;
  select * into v_tx from public.transactions where id = p_transaction_id and user_id = v_user_id and deleted_at is null for update;
  if not found then raise exception 'Transaksi aktif tidak ditemukan.'; end if;
  v_same_pocket := (v_tx.type = 'transfer' and v_tx.to_pocket_id = v_tx.pocket_id);

  perform 1 from public.pockets where user_id = v_user_id and id in (v_tx.pocket_id, v_tx.to_pocket_id) order by id for update;
  perform 1 from public.allocations where user_id = v_user_id and id in (
    select allocation_id from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and allocation_id is not null
  ) order by id for update;
  select * into v_source_pocket from public.pockets where id = v_tx.pocket_id and user_id = v_user_id;

  if v_tx.type = 'income' then
    if v_source_pocket.current_balance < v_tx.amount then raise exception 'Transaksi pemasukan tidak dapat dihapus karena sebagian dananya sudah terpakai.'; end if;
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination' loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then raise exception 'Pos alokasi sudah dihapus.'; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi sedang berada di Tempat Sampah.'; end if;
      if v_alloc.balance < v_split.amount then raise exception 'Saldo pos alokasi "%" sudah terpakai.', v_alloc.name; end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance - v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  elsif v_tx.type = 'expense' then
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source' loop
      if not v_source_pocket.has_allocation then continue; end if;
      if v_split.allocation_id is null then raise exception 'Pos alokasi sudah dihapus.'; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi sedang berada di Tempat Sampah.'; end if;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance + v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  elsif v_tx.type = 'transfer' then
    select * into v_dest_pocket from public.pockets where id = v_tx.to_pocket_id and user_id = v_user_id;
    if not v_same_pocket and v_dest_pocket.current_balance < v_tx.amount then raise exception 'Saldo Kantong tujuan sudah terpakai.'; end if;
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination' loop
      if not v_dest_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi tujuan sedang di Tempat Sampah.'; end if;
      if v_alloc.balance < v_split.amount then raise exception 'Saldo pos alokasi tujuan "%" sudah terpakai.', v_alloc.name; end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source' loop
      if not v_source_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi sumber sedang di Tempat Sampah.'; end if;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    if not v_same_pocket then
      update public.pockets set current_balance = current_balance - v_tx.amount where id = v_dest_pocket.id and user_id = v_user_id;
      update public.pockets set current_balance = current_balance + v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
    end if;
  end if;
  update public.transactions set deleted_at = now() where id = p_transaction_id and user_id = v_user_id;
  return jsonb_build_object('id', p_transaction_id, 'soft_deleted', true);
end;
$function$;

CREATE OR REPLACE FUNCTION public.restore_transaction(p_transaction_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_tx public.transactions%rowtype;
  v_source_pocket public.pockets%rowtype;
  v_dest_pocket public.pockets%rowtype;
  v_split record;
  v_alloc public.allocations%rowtype;
  v_same_pocket boolean := false;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then raise exception 'Sesi login tidak ditemukan. Silakan login kembali.'; end if;
  select * into v_tx from public.transactions where id = p_transaction_id and user_id = v_user_id and deleted_at is not null for update;
  if not found then raise exception 'Transaksi tidak ditemukan di Tempat Sampah.'; end if;
  v_same_pocket := (v_tx.type = 'transfer' and v_tx.to_pocket_id = v_tx.pocket_id);

  select * into v_source_pocket from public.pockets where id = v_tx.pocket_id and user_id = v_user_id and deleted_at is null for update;
  if not found then raise exception 'Pulihkan Kantong asal terlebih dahulu.'; end if;
  if v_tx.type = 'transfer' then
    if v_same_pocket then
      v_dest_pocket := v_source_pocket;
    else
      select * into v_dest_pocket from public.pockets where id = v_tx.to_pocket_id and user_id = v_user_id and deleted_at is null for update;
      if not found then raise exception 'Pulihkan Kantong tujuan terlebih dahulu.'; end if;
    end if;
  end if;

  perform 1 from public.allocations where user_id = v_user_id and id in (
    select allocation_id from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and allocation_id is not null
  ) order by id for update;

  if v_tx.type = 'income' then
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination' loop
      if not v_source_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi masih di Tempat Sampah atau sudah dihapus.'; end if;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance + v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  elsif v_tx.type = 'expense' then
    if v_source_pocket.current_balance < v_tx.amount then raise exception 'Saldo Kantong tidak mencukupi untuk memulihkan pengeluaran ini.'; end if;
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source' loop
      if not v_source_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi masih di Tempat Sampah atau sudah dihapus.'; end if;
      if v_alloc.balance < v_split.amount then raise exception 'Saldo pos alokasi "%" tidak mencukupi.', v_alloc.name; end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance - v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  elsif v_tx.type = 'transfer' then
    if not v_same_pocket and v_source_pocket.current_balance < v_tx.amount then raise exception 'Saldo Kantong asal tidak mencukupi.'; end if;
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source' loop
      if not v_source_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi asal masih di Tempat Sampah atau sudah dihapus.'; end if;
      if v_alloc.balance < v_split.amount then raise exception 'Saldo pos alokasi asal "%" tidak mencukupi.', v_alloc.name; end if;
      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    for v_split in select * from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination' loop
      if not v_dest_pocket.has_allocation then continue; end if;
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id and deleted_at is null;
      if not found then raise exception 'Pos alokasi tujuan masih di Tempat Sampah atau sudah dihapus.'; end if;
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    if not v_same_pocket then
      update public.pockets set current_balance = current_balance - v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
      update public.pockets set current_balance = current_balance + v_tx.amount where id = v_dest_pocket.id and user_id = v_user_id;
    end if;
  end if;
  update public.transactions set deleted_at = null where id = p_transaction_id and user_id = v_user_id;
  return jsonb_build_object('id', p_transaction_id, 'restored', true);
end;
$function$;
