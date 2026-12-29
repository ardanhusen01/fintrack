-- ============================================================================
-- FinTrack Migrasi (Mode Minimal): Buka Kuncian Transaksi pada Alokasi Target Aktif
-- File: supabase/migrations/20261229_unlock_goal_alloc_transactions.sql
-- Tujuan:
--   - Menghapus HANYA blokir Target aktif di create_transaction, update_transaction,
--     dan delete_transaction (saldo >= 0 tetap dijaga).
--   - Trigger trg_sync_goals_on_allocation_change otomatis menyesuaikan progres Target.
--   - save_pocket_allocations & goals_active_allocation_unique TIDAK diubah.
-- ============================================================================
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
  v_active_goal public.goals%rowtype;
  v_split_total numeric(14,2);
  v_item jsonb;
  v_alloc_id uuid;
  v_split_amount numeric(14,2);
  v_tx_id uuid;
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
    select * into v_category from public.categories where id = p_category_id and user_id = v_user_id;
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
    if p_to_pocket_id is null or p_to_pocket_id = p_pocket_id then
      raise exception 'Kantong sumber dan Kantong tujuan transfer harus berbeda.';
    end if;
  end if;

  perform 1 from public.pockets
  where user_id = v_user_id and id in (p_pocket_id, p_to_pocket_id)
  order by id for update;

  select * into v_source_pocket from public.pockets
  where id = p_pocket_id and user_id = v_user_id and is_active = true;
  if not found then
    raise exception 'Kantong tidak ditemukan atau sudah tidak aktif.';
  end if;

  if p_type = 'transfer' then
    select * into v_dest_pocket from public.pockets
    where id = p_to_pocket_id and user_id = v_user_id and is_active = true;
    if not found then
      raise exception 'Kantong tujuan tidak ditemukan atau sudah tidak aktif.';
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

  -- A. PEMASUKAN (INCOME) - DIIZINKAN masuk ke alokasi yang terhubung ke Target aktif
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
      if (select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
          from jsonb_array_elements(p_destination_splits) as item) then
        raise exception 'Pos alokasi tujuan tidak boleh dipilih ganda.';
      end if;
      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0) into v_split_total
      from jsonb_array_elements(p_destination_splits) as item;
      if v_split_total <> p_amount then
        raise exception 'Total pembagian alokasi (Rp%) harus sama dengan nominal pemasukan (Rp%).',
          v_split_total, p_amount;
      end if;

      perform 1 from public.allocations
      where user_id = v_user_id and id in (
        select (item ->> 'allocation_id')::uuid from jsonb_array_elements(p_destination_splits) as item
      ) order by id for update;

      for v_item in select * from jsonb_array_elements(p_destination_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.';
        end if;
        select * into v_alloc from public.allocations
        where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id;
        if not found then
          raise exception 'Pos alokasi tujuan tidak ditemukan pada Kantong "%".', v_source_pocket.name;
        end if;

        -- Trigger trg_sync_goals_on_allocation_change otomatis memperbarui goals.current_amount & status
        update public.allocations set balance = balance + v_split_amount
        where id = v_alloc_id and user_id = v_user_id;

        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, allocation_name, pocket_id, direction, amount
        )
        values (
          v_user_id, v_tx_id, v_alloc_id, v_alloc.name, p_pocket_id, 'destination', v_split_amount
        );

        -- Catat pula di goal_contributions bila alokasi ini terhubung ke Target aktif
        select * into v_active_goal from public.goals
        where allocation_id = v_alloc_id and user_id = v_user_id and status = 'active'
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

  -- B. PENGELUARAN & TRANSFER (Sisi Keluar)
  else
    if p_type = 'expense'
       and p_destination_splits is not null
       and jsonb_typeof(p_destination_splits) <> 'null'
       and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
      raise exception 'Transaksi pengeluaran tidak menggunakan pos alokasi tujuan.';
    end if;
    if v_source_pocket.current_balance < p_amount then
      raise exception 'Saldo Kantong "%" tidak mencukupi (tersedia Rp%).',
        v_source_pocket.name, v_source_pocket.current_balance;
    end if;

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
      perform 1 from public.allocations
      where user_id = v_user_id and id in (
        select (item ->> 'allocation_id')::uuid from jsonb_array_elements(p_source_splits) as item
      ) order by id for update;

      for v_item in select * from jsonb_array_elements(p_source_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.';
        end if;
        select * into v_alloc from public.allocations
        where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id;
        if not found then
          raise exception 'Pos alokasi sumber tidak ditemukan pada Kantong "%".', v_source_pocket.name;
        end if;
        -- Alokasi Target aktif dibuka untuk pengeluaran/transfer; trigger sync_goals_on_allocation_change menyesuaikan progres Target otomatis.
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

    update public.pockets set current_balance = current_balance - p_amount where id = p_pocket_id and user_id = v_user_id;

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
        perform 1 from public.allocations
        where user_id = v_user_id and id in (
          select (item ->> 'allocation_id')::uuid from jsonb_array_elements(p_destination_splits) as item
        ) order by id for update;
        for v_item in select * from jsonb_array_elements(p_destination_splits)
        loop
          v_alloc_id := (v_item ->> 'allocation_id')::uuid;
          v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
          if v_split_amount <= 0 then
            raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.';
          end if;
          select * into v_alloc from public.allocations
          where id = v_alloc_id and pocket_id = p_to_pocket_id and user_id = v_user_id;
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
      update public.pockets set current_balance = current_balance + p_amount where id = p_to_pocket_id and user_id = v_user_id;
    end if;
  end if;

  return jsonb_build_object('id', v_tx_id, 'type', p_type, 'amount', p_amount);
end;
$function$;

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
  v_active_goal public.goals%rowtype;
  v_gc public.goal_contributions%rowtype;
  v_goal public.goals%rowtype;
  v_new_goal_amount numeric(14,2);
  v_new_gc_alloc_id uuid;
  v_split_total numeric(14,2);
  v_item jsonb;
  v_alloc_id uuid;
  v_split_amount numeric(14,2);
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
    select * into v_category from public.categories where id = p_category_id and user_id = v_user_id;
    if not found then raise exception 'Kategori tidak ditemukan.'; end if;
    if v_category.type <> p_type then raise exception 'Jenis kategori "%" tidak sesuai dengan jenis transaksi.', v_category.name; end if;
  else
    if p_category_id is not null then raise exception 'Transaksi transfer tidak menggunakan kategori.'; end if;
    if p_to_pocket_id is null or p_to_pocket_id = p_pocket_id then raise exception 'Kantong sumber dan Kantong tujuan transfer harus berbeda.'; end if;
  end if;

  perform 1 from public.pockets
  where user_id = v_user_id and id in (v_old_tx.pocket_id, v_old_tx.to_pocket_id, p_pocket_id, p_to_pocket_id)
  order by id for update;
  perform 1 from public.allocations
  where user_id = v_user_id and id in (
    select allocation_id from public.transaction_allocation_splits
    where transaction_id = p_transaction_id and user_id = v_user_id and allocation_id is not null
  ) order by id for update;

  select * into v_old_src_pocket from public.pockets where id = v_old_tx.pocket_id and user_id = v_user_id;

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
    if v_old_dst_pocket.current_balance < v_old_tx.amount then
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
    update public.pockets set current_balance = current_balance - v_old_tx.amount where id = v_old_dst_pocket.id and user_id = v_user_id;
    update public.pockets set current_balance = current_balance + v_old_tx.amount where id = v_old_src_pocket.id and user_id = v_user_id;
  end if;

  delete from public.transaction_allocation_splits where transaction_id = p_transaction_id and user_id = v_user_id;

  select * into v_new_src_pocket from public.pockets where id = p_pocket_id and user_id = v_user_id and is_active = true;
  if not found then raise exception 'Kantong baru tidak ditemukan atau sudah tidak aktif.'; end if;
  if p_type = 'transfer' then
    select * into v_new_dst_pocket from public.pockets where id = p_to_pocket_id and user_id = v_user_id and is_active = true;
    if not found then raise exception 'Kantong tujuan baru tidak ditemukan atau sudah tidak aktif.'; end if;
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
      perform 1 from public.allocations
      where user_id = v_user_id and id in (
        select (item ->> 'allocation_id')::uuid from jsonb_array_elements(p_destination_splits) as item
      ) order by id for update;

      for v_item in select * from jsonb_array_elements(p_destination_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
        if v_split_amount <= 0 then raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.'; end if;
        select * into v_alloc from public.allocations where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id;
        if not found then raise exception 'Pos alokasi tujuan tidak ditemukan pada Kantong "%".', v_new_src_pocket.name; end if;
        if v_new_gc_alloc_id is null then v_new_gc_alloc_id := v_alloc_id; end if;
        -- Trigger otomatis menyinkronkan goals.current_amount & status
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
    if v_new_src_pocket.current_balance < p_amount then
      raise exception 'Saldo Kantong "%" tidak mencukupi (tersedia Rp%).', v_new_src_pocket.name, v_new_src_pocket.current_balance;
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
      perform 1 from public.allocations
      where user_id = v_user_id and id in (
        select (item ->> 'allocation_id')::uuid from jsonb_array_elements(p_source_splits) as item
      ) order by id for update;
      for v_item in select * from jsonb_array_elements(p_source_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
        if v_split_amount <= 0 then raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.'; end if;
        select * into v_alloc from public.allocations where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id;
        if not found then raise exception 'Pos alokasi sumber tidak ditemukan pada Kantong "%".', v_new_src_pocket.name; end if;
        -- Alokasi Target aktif dibuka; validasi saldo >= 0 tetap aktif di bawah & trigger menyesuaikan progres Target.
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
    update public.pockets set current_balance = current_balance - p_amount where id = p_pocket_id and user_id = v_user_id;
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
        perform 1 from public.allocations
        where user_id = v_user_id and id in (
          select (item ->> 'allocation_id')::uuid from jsonb_array_elements(p_destination_splits) as item
        ) order by id for update;
        for v_item in select * from jsonb_array_elements(p_destination_splits)
        loop
          v_alloc_id := (v_item ->> 'allocation_id')::uuid;
          v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);
          if v_split_amount <= 0 then raise exception 'Nominal pembagian alokasi harus lebih besar dari Rp0.'; end if;
          select * into v_alloc from public.allocations where id = v_alloc_id and pocket_id = p_to_pocket_id and user_id = v_user_id;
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
      update public.pockets set current_balance = current_balance + p_amount where id = p_to_pocket_id and user_id = v_user_id;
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
    -- Update manual HANYA untuk Goal tanpa alokasi (Goal ber-alokasi sudah di-sync oleh trigger!)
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
  v_active_goal public.goals%rowtype;
  v_gc public.goal_contributions%rowtype;
  v_goal public.goals%rowtype;
  v_new_goal_amount numeric(14,2);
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
      -- Trigger otomatis mengurangi goals.current_amount & update status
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
      -- Alokasi Target aktif dibuka saat hapus transaksi; trigger menyesuaikan progres Target otomatis.
      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;
    update public.pockets set current_balance = current_balance + v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  elsif v_tx.type = 'transfer' then
    select * into v_dest_pocket from public.pockets where id = v_tx.to_pocket_id and user_id = v_user_id;
    if v_dest_pocket.current_balance < v_tx.amount then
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
    update public.pockets set current_balance = current_balance - v_tx.amount where id = v_dest_pocket.id and user_id = v_user_id;
    update public.pockets set current_balance = current_balance + v_tx.amount where id = v_source_pocket.id and user_id = v_user_id;
  end if;

  if v_gc.id is not null then
    select * into v_goal from public.goals where id = v_gc.goal_id and user_id = v_user_id for update;
    -- Update manual HANYA untuk Goal tanpa alokasi (Goal ber-alokasi sudah di-sync oleh trigger!)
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

