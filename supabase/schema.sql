-- ============================================================================
-- FinTrack Database Schema Archive & Backup (Supabase / PostgreSQL)
-- Sinkronisasi dengan project Supabase live: dmqlwrbfgbxlleilzhut (FINTRACK)
-- Mencakup: 10 tabel public, constraint, index, RLS, storage bucket/policy,
--           8 fungsi RPC & trigger function, serta trigger auth.users.
-- ============================================================================

-- ============================================================================
-- 1. TABEL UTAMA (PUBLIC) + ROW LEVEL SECURITY
-- ============================================================================

-- 1.1 Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  username text not null,
  avatar_url text,
  theme text not null default 'light'
    constraint profiles_theme_check check (theme in ('light', 'dark')),
  language text not null default 'id',
  currency text not null default 'IDR',
  date_format text not null default 'DD/MM/YYYY',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- 1.2 Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null
    constraint categories_name_check check (length(trim(name)) > 0),
  type text not null
    constraint categories_type_check check (type in ('income', 'expense')),
  icon text,
  color text,
  created_at timestamptz not null default now(),
  constraint categories_id_user_id_key unique (id, user_id),
  constraint categories_user_id_name_type_key unique (user_id, name, type)
);

alter table public.categories enable row level security;

-- 1.3 Pockets
create table if not exists public.pockets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null
    constraint pockets_name_check check (length(trim(name)) > 0),
  description text,
  icon text,
  color text,
  opening_balance numeric(14,2) not null default 0
    constraint pockets_opening_balance_check check (opening_balance >= 0),
  current_balance numeric(14,2) not null default 0
    constraint pockets_current_balance_check check (current_balance >= 0),
  has_allocation boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint pockets_id_user_id_key unique (id, user_id),
  constraint pockets_user_id_name_key unique (user_id, name)
);

alter table public.pockets enable row level security;

-- 1.4 Allocations
create table if not exists public.allocations (
  id uuid primary key default gen_random_uuid(),
  pocket_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null
    constraint allocations_name_check check (length(trim(name)) > 0),
  balance numeric(14,2) not null default 0
    constraint allocations_balance_check check (balance >= 0),
  description text,
  created_at timestamptz not null default now(),
  constraint allocations_id_user_id_key unique (id, user_id),
  constraint allocations_pocket_id_name_key unique (pocket_id, name),
  constraint allocations_id_pocket_user_unique unique (id, pocket_id, user_id),
  constraint allocations_pocket_id_user_id_fkey
    foreign key (pocket_id, user_id)
    references public.pockets (id, user_id)
    on delete cascade
);

alter table public.allocations enable row level security;

-- 1.5 Transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null
    constraint transactions_type_check check (type in ('income', 'expense', 'transfer')),
  amount numeric(14,2) not null
    constraint transactions_amount_check check (amount > 0),
  title text not null
    constraint transactions_title_check check (length(trim(title)) > 0),
  transaction_date date not null default current_date,
  category_id uuid,
  pocket_id uuid not null,
  to_pocket_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  constraint transactions_id_user_id_key unique (id, user_id),
  constraint transactions_pocket_id_user_id_fkey
    foreign key (pocket_id, user_id)
    references public.pockets (id, user_id),
  constraint transactions_to_pocket_id_user_id_fkey
    foreign key (to_pocket_id, user_id)
    references public.pockets (id, user_id),
  constraint transactions_category_id_user_id_fkey
    foreign key (category_id, user_id)
    references public.categories (id, user_id),
  constraint transactions_check check (
    (
      type = 'transfer'
      and category_id is null
      and to_pocket_id is not null
      and to_pocket_id <> pocket_id
    )
    or
    (
      type in ('income', 'expense')
      and category_id is not null
      and to_pocket_id is null
    )
  )
);

alter table public.transactions enable row level security;

-- 1.6 Transaction Allocation Splits
create table if not exists public.transaction_allocation_splits (
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_id uuid not null,
  allocation_id uuid not null,
  pocket_id uuid not null,
  direction text not null
    constraint transaction_allocation_splits_direction_check check (direction in ('source', 'destination')),
  amount numeric(14,2) not null
    constraint transaction_allocation_splits_amount_check check (amount > 0),
  created_at timestamptz not null default now(),
  constraint transaction_allocation_splits_pkey primary key (transaction_id, allocation_id, direction),
  constraint transaction_allocation_splits_transaction_id_user_id_fkey
    foreign key (transaction_id, user_id)
    references public.transactions (id, user_id)
    on delete cascade,
  constraint transaction_allocation_splits_allocation_id_pocket_id_user_fkey
    foreign key (allocation_id, pocket_id, user_id)
    references public.allocations (id, pocket_id, user_id)
);

alter table public.transaction_allocation_splits enable row level security;

-- 1.7 Financial Notes
create table if not exists public.financial_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null
    constraint financial_notes_title_check check (length(trim(title)) > 0),
  period_start date not null,
  period_end date not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_notes_id_user_id_key unique (id, user_id),
  constraint financial_notes_check check (period_end >= period_start)
);

alter table public.financial_notes enable row level security;

-- 1.8 Financial Note Items
create table if not exists public.financial_note_items (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null
    constraint financial_note_items_name_check check (length(trim(name)) > 0),
  type text not null
    constraint financial_note_items_type_check check (type in ('income', 'expense')),
  amount numeric(14,2) not null
    constraint financial_note_items_amount_check check (amount > 0),
  item_date date not null default current_date,
  category_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  constraint financial_note_items_note_id_user_id_fkey
    foreign key (note_id, user_id)
    references public.financial_notes (id, user_id)
    on delete cascade,
  constraint financial_note_items_category_id_user_id_fkey
    foreign key (category_id, user_id)
    references public.categories (id, user_id)
);

alter table public.financial_note_items enable row level security;

-- 1.9 Goals
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pocket_id uuid not null,
  allocation_id uuid not null,
  name text not null
    constraint goals_name_check check (length(trim(name)) > 0),
  icon text,
  color text,
  target_amount numeric(14,2) not null
    constraint goals_target_amount_check check (target_amount > 0),
  current_amount numeric(14,2) not null default 0
    constraint goals_current_amount_check check (current_amount >= 0),
  target_date date not null,
  description text,
  status text not null default 'active'
    constraint goals_status_check check (status in ('active', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint goals_id_user_id_key unique (id, user_id),
  constraint goals_pocket_id_user_id_fkey
    foreign key (pocket_id, user_id)
    references public.pockets (id, user_id),
  constraint goals_allocation_id_pocket_id_user_id_fkey
    foreign key (allocation_id, pocket_id, user_id)
    references public.allocations (id, pocket_id, user_id)
);

alter table public.goals enable row level security;

-- 1.10 Goal Contributions
create table if not exists public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  pocket_id uuid not null,
  allocation_id uuid,
  amount numeric(14,2) not null
    constraint goal_contributions_amount_check check (amount > 0),
  contribution_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  constraint goal_contributions_goal_id_user_id_fkey
    foreign key (goal_id, user_id)
    references public.goals (id, user_id)
    on delete cascade,
  constraint goal_contributions_pocket_id_user_id_fkey
    foreign key (pocket_id, user_id)
    references public.pockets (id, user_id),
  constraint goal_contributions_allocation_id_pocket_id_user_id_fkey
    foreign key (allocation_id, pocket_id, user_id)
    references public.allocations (id, pocket_id, user_id)
);

alter table public.goal_contributions enable row level security;

-- ============================================================================
-- 2. INDEXES (UNIQUE PARTIAL/EXPRESSION & PERFORMANCE FK INDEXES)
-- ============================================================================

create unique index if not exists profiles_username_unique
  on public.profiles using btree (lower(username));

create index if not exists allocations_pocket_user_idx
  on public.allocations using btree (pocket_id, user_id);

create index if not exists allocations_user_id_idx
  on public.allocations using btree (user_id);

create index if not exists transactions_category_user_idx
  on public.transactions using btree (category_id, user_id);

create index if not exists transactions_pocket_user_idx
  on public.transactions using btree (pocket_id, user_id);

create index if not exists transactions_to_pocket_user_idx
  on public.transactions using btree (to_pocket_id, user_id);

create index if not exists transactions_user_date_idx
  on public.transactions using btree (user_id, transaction_date desc);

create index if not exists tx_splits_alloc_pocket_user_idx
  on public.transaction_allocation_splits using btree (allocation_id, pocket_id, user_id);

create index if not exists tx_splits_tx_user_idx
  on public.transaction_allocation_splits using btree (transaction_id, user_id);

create index if not exists tx_splits_user_id_idx
  on public.transaction_allocation_splits using btree (user_id);

create index if not exists financial_notes_user_period_idx
  on public.financial_notes using btree (user_id, period_start desc);

create index if not exists note_items_category_user_idx
  on public.financial_note_items using btree (category_id, user_id);

create index if not exists note_items_note_user_idx
  on public.financial_note_items using btree (note_id, user_id);

create index if not exists note_items_user_id_idx
  on public.financial_note_items using btree (user_id);

create unique index if not exists goals_active_allocation_unique
  on public.goals using btree (allocation_id)
  where (status = 'active');

create index if not exists goals_alloc_pocket_user_idx
  on public.goals using btree (allocation_id, pocket_id, user_id);

create index if not exists goals_pocket_user_idx
  on public.goals using btree (pocket_id, user_id);

create index if not exists goals_user_id_idx
  on public.goals using btree (user_id);

create index if not exists goal_contrib_alloc_pocket_user_idx
  on public.goal_contributions using btree (allocation_id, pocket_id, user_id);

create index if not exists goal_contrib_goal_user_idx
  on public.goal_contributions using btree (goal_id, user_id);

create index if not exists goal_contrib_pocket_user_idx
  on public.goal_contributions using btree (pocket_id, user_id);

create index if not exists goal_contrib_user_id_idx
  on public.goal_contributions using btree (user_id);

-- ============================================================================
-- 3. RLS POLICIES (PUBLIC SCHEMA)
-- ============================================================================

create policy "Users can manage their own profile"
on public.profiles
for all
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Users can manage their own categories"
on public.categories
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can manage their own pockets"
on public.pockets
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can manage their own allocations"
on public.allocations
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- Catatan: INSERT/UPDATE/DELETE transactions dilakukan via RPC SECURITY DEFINER
create policy "Users can view their own transactions"
on public.transactions
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can view their own transaction allocation splits"
on public.transaction_allocation_splits
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can manage their own financial notes"
on public.financial_notes
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can manage their own financial note items"
on public.financial_note_items
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can manage their own goals"
on public.goals
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can view their own goal contributions"
on public.goal_contributions
for select
to authenticated
using ((select auth.uid()) = user_id);

-- ============================================================================
-- 3.1 TABLE PRIVILEGES (GRANT / REVOKE)
-- ============================================================================

revoke all on all tables in schema public from anon;
revoke truncate on all tables in schema public from authenticated;

grant select, insert, update, delete on table
  public.profiles,
  public.categories,
  public.pockets,
  public.allocations,
  public.financial_notes,
  public.financial_note_items,
  public.goals
to authenticated;

grant select on table
  public.transactions,
  public.transaction_allocation_splits,
  public.goal_contributions
to authenticated;

grant all on all tables in schema public to service_role;

-- ============================================================================
-- 4. STORAGE BUCKET & POLICIES (AVATARS)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "Avatar images are publicly accessible"
on storage.objects
for select
to public
using (bucket_id = 'avatars');

create policy "Users can upload their own avatar"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = ((select auth.uid()))::text
);

create policy "Users can update their own avatar"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = ((select auth.uid()))::text
);

create policy "Users can delete their own avatar"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = ((select auth.uid()))::text
);

-- ============================================================================
-- 5. FUNCTIONS & TRIGGERS
-- ============================================================================

-- 5.1 Auto-create profile & default Indonesian categories on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.profiles (id, full_name, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
      'user_' || substr(new.id::text, 1, 8)
    )
  );

  insert into public.categories (user_id, name, type, icon, color)
  values
    -- Pemasukan
    (new.id, 'Gaji', 'income', 'payments', '#16A36A'),
    (new.id, 'Freelance & Proyek', 'income', 'work', '#2563EB'),
    (new.id, 'Bonus & Hadiah', 'income', 'redeem', '#F59E0B'),
    (new.id, 'Pemasukan Lainnya', 'income', 'add_card', '#142B4A'),
    -- Pengeluaran
    (new.id, 'Makanan & Minuman', 'expense', 'restaurant', '#DC5252'),
    (new.id, 'Transportasi', 'expense', 'directions_car', '#2563EB'),
    (new.id, 'Belanja', 'expense', 'shopping_bag', '#F59E0B'),
    (new.id, 'Tagihan & Utilitas', 'expense', 'receipt_long', '#142B4A'),
    (new.id, 'Hiburan', 'expense', 'movie', '#DC5252'),
    (new.id, 'Kesehatan', 'expense', 'medical_services', '#16A36A'),
    (new.id, 'Pengeluaran Lainnya', 'expense', 'more_horiz', '#64748B');

  return new;
end;
$function$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- 5.2 Check username availability (Register & Profile Settings)
create or replace function public.is_username_available(p_username text)
returns boolean
language sql
security definer
set search_path = ''
as $function$
  select not exists (
    select 1
    from public.profiles
    where lower(username) = lower(trim(p_username))
      and id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid)
  );
$function$;

-- 5.3 Save Pocket Allocations atomically
create or replace function public.save_pocket_allocations(
  p_pocket_id uuid,
  p_allocations jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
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
  for update;

  if not found then
    raise exception 'Pocket tidak ditemukan.';
  end if;

  if p_allocations is null
     or jsonb_typeof(p_allocations) <> 'array'
     or jsonb_array_length(p_allocations) = 0 then
    raise exception 'Minimal harus ada 1 pos Allocation.';
  end if;

  select coalesce(sum((item ->> 'balance')::numeric(14,2)), 0)
  into v_total_alloc
  from jsonb_array_elements(p_allocations) as item;

  if v_total_alloc <> v_pocket.current_balance then
    raise exception 'Total Allocation (Rp%) harus sama dengan saldo Pocket (Rp%). Sisa dana harus Rp0.',
      v_total_alloc, v_pocket.current_balance;
  end if;

  -- Cegah penghapusan Allocation yang sedang terikat ke Goal
  if exists (
    select 1
    from public.goals g
    where g.pocket_id = p_pocket_id
      and g.user_id = v_user_id
      and g.allocation_id not in (
        select (item ->> 'id')::uuid
        from jsonb_array_elements(p_allocations) as item
        where nullif(item ->> 'id', '') is not null
      )
  ) then
    raise exception 'Allocation yang terhubung dengan Goal tidak dapat dihapus.';
  end if;

  delete from public.allocations
  where pocket_id = p_pocket_id
    and user_id = v_user_id
    and id not in (
      select (item ->> 'id')::uuid
      from jsonb_array_elements(p_allocations) as item
      where nullif(item ->> 'id', '') is not null
    );

  for v_item in select * from jsonb_array_elements(p_allocations)
  loop
    v_alloc_id := nullif(v_item ->> 'id', '')::uuid;
    v_name := trim(coalesce(v_item ->> 'name', ''));
    v_balance := coalesce((v_item ->> 'balance')::numeric(14,2), 0);
    v_desc := nullif(trim(coalesce(v_item ->> 'description', '')), '');

    if v_name = '' then
      raise exception 'Nama Allocation tidak boleh kosong.';
    end if;

    if v_balance < 0 then
      raise exception 'Nominal Allocation "%" tidak boleh negatif.', v_name;
    end if;

    if v_alloc_id is not null then
      -- Jaga sinkronisasi 100% jika Allocation ini milik Goal aktif
      select *
      into v_active_goal
      from public.goals
      where allocation_id = v_alloc_id
        and user_id = v_user_id
        and status = 'active';

      if found and v_balance <> v_active_goal.current_amount then
        raise exception 'Nominal Allocation "%" terikat pada Goal aktif "%" (Rp%) dan hanya dapat diubah melalui kontribusi Goal.',
          v_name, v_active_goal.name, v_active_goal.current_amount;
      end if;

      update public.allocations
      set name = v_name,
          balance = v_balance,
          description = v_desc
      where id = v_alloc_id
        and pocket_id = p_pocket_id
        and user_id = v_user_id;

      if not found then
        raise exception 'Allocation yang ingin diubah tidak ditemukan.';
      end if;
    else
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

-- 5.4 Create Goal (1-to-1 with dedicated Allocation)
create or replace function public.create_goal(
  p_name text,
  p_target_amount numeric,
  p_target_date date,
  p_pocket_id uuid,
  p_allocation_id uuid default null,
  p_icon text default 'flag',
  p_color text default '#2563EB',
  p_description text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_name text;
  v_pocket public.pockets%rowtype;
  v_alloc public.allocations%rowtype;
  v_alloc_id uuid;
  v_initial_amount numeric(14,2);
  v_status text;
  v_goal_id uuid;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;

  v_name := trim(coalesce(p_name, ''));
  if v_name = '' then
    raise exception 'Nama Goal tidak boleh kosong.';
  end if;

  if p_target_amount is null or p_target_amount <= 0 then
    raise exception 'Target nominal Goal harus lebih besar dari Rp0.';
  end if;

  if p_target_date is null then
    raise exception 'Target tanggal Goal wajib diisi.';
  end if;

  select *
  into v_pocket
  from public.pockets
  where id = p_pocket_id
    and user_id = v_user_id
    and is_active = true
  for update;

  if not found then
    raise exception 'Pocket tujuan Goal tidak ditemukan atau tidak aktif.';
  end if;

  if p_allocation_id is not null then
    if not v_pocket.has_allocation then
      raise exception 'Pocket ini tidak mengaktifkan fitur Allocation.';
    end if;

    select *
    into v_alloc
    from public.allocations
    where id = p_allocation_id
      and pocket_id = p_pocket_id
      and user_id = v_user_id
    for update;

    if not found then
      raise exception 'Allocation tujuan tidak ditemukan pada Pocket yang dipilih.';
    end if;

    if exists (
      select 1
      from public.goals
      where allocation_id = p_allocation_id
        and user_id = v_user_id
        and status = 'active'
    ) then
      raise exception 'Allocation "%" sedang dipakai oleh Goal aktif lain.', v_alloc.name;
    end if;

    v_alloc_id := v_alloc.id;
    v_initial_amount := v_alloc.balance;
  else
    -- Buat Allocation wadah khusus baru bersaldo Rp0 di dalam Pocket tujuan
    if not v_pocket.has_allocation and v_pocket.current_balance > 0 then
      raise exception 'Pocket "%" memiliki saldo tanpa Allocation. Aktifkan Allocation pada Pocket terlebih dahulu.',
        v_pocket.name;
    end if;

    if not v_pocket.has_allocation then
      update public.pockets
      set has_allocation = true
      where id = p_pocket_id
        and user_id = v_user_id;
    end if;

    insert into public.allocations (pocket_id, user_id, name, balance, description)
    values (p_pocket_id, v_user_id, v_name, 0, 'Wadah khusus Goal: ' || v_name)
    returning id into v_alloc_id;

    v_initial_amount := 0;
  end if;

  v_status := case
    when v_initial_amount >= p_target_amount then 'completed'
    else 'active'
  end;

  insert into public.goals (
    user_id, pocket_id, allocation_id, name, icon, color,
    target_amount, current_amount, target_date, description, status
  )
  values (
    v_user_id,
    p_pocket_id,
    v_alloc_id,
    v_name,
    coalesce(nullif(trim(p_icon), ''), 'flag'),
    coalesce(nullif(trim(p_color), ''), '#2563EB'),
    p_target_amount,
    v_initial_amount,
    p_target_date,
    nullif(trim(coalesce(p_description, '')), ''),
    v_status
  )
  returning id into v_goal_id;

  if v_initial_amount > 0 then
    insert into public.goal_contributions (
      goal_id, user_id, pocket_id, allocation_id, amount, contribution_date, notes
    )
    values (
      v_goal_id, v_user_id, p_pocket_id, v_alloc_id,
      v_initial_amount, current_date, 'Saldo awal dari Allocation ' || v_alloc.name
    );
  end if;

  return jsonb_build_object(
    'id', v_goal_id,
    'allocation_id', v_alloc_id,
    'current_amount', v_initial_amount,
    'target_amount', p_target_amount,
    'status', v_status
  );
end;
$function$;

-- 5.5 Add Goal Contribution (Real Balance Transfer)
create or replace function public.add_goal_contribution(
  p_goal_id uuid,
  p_pocket_id uuid,
  p_allocation_id uuid default null,
  p_amount numeric default 0,
  p_contribution_date date default current_date,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_goal public.goals%rowtype;
  v_source_pocket public.pockets%rowtype;
  v_dest_pocket public.pockets%rowtype;
  v_source_alloc public.allocations%rowtype;
  v_dest_alloc public.allocations%rowtype;
  v_result jsonb;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal kontribusi harus lebih besar dari Rp0.';
  end if;

  select *
  into v_goal
  from public.goals
  where id = p_goal_id
    and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Goal tidak ditemukan.';
  end if;

  if v_goal.status <> 'active' then
    raise exception 'Kontribusi hanya dapat ditambahkan pada Goal yang masih berjalan.';
  end if;

  if v_goal.allocation_id is null then
    raise exception 'Goal ini belum memiliki Allocation wadah tujuan yang valid.';
  end if;

  perform 1
  from public.pockets
  where user_id = v_user_id
    and id in (p_pocket_id, v_goal.pocket_id)
  order by id
  for update;

  select *
  into v_source_pocket
  from public.pockets
  where id = p_pocket_id
    and user_id = v_user_id
    and is_active = true;

  if not found then
    raise exception 'Pocket sumber tidak ditemukan atau sudah tidak aktif.';
  end if;

  select *
  into v_dest_pocket
  from public.pockets
  where id = v_goal.pocket_id
    and user_id = v_user_id
    and is_active = true;

  if not found then
    raise exception 'Pocket tujuan Goal tidak ditemukan atau sudah tidak aktif.';
  end if;

  if not v_dest_pocket.has_allocation then
    raise exception 'Pocket tujuan Goal wajib mengaktifkan Allocation.';
  end if;

  if p_pocket_id = v_goal.pocket_id then
    -- SKENARIO A: Sumber dari Pocket yang SAMA dengan tujuan Goal
    if p_allocation_id is null then
      raise exception 'Sumber dari Pocket yang sama wajib memilih Allocation sumber lain.';
    end if;

    if p_allocation_id = v_goal.allocation_id then
      raise exception 'Allocation sumber tidak boleh sama dengan Allocation tujuan Goal.';
    end if;

    perform 1
    from public.allocations
    where user_id = v_user_id
      and id in (p_allocation_id, v_goal.allocation_id)
    order by id
    for update;

    select *
    into v_source_alloc
    from public.allocations
    where id = p_allocation_id
      and pocket_id = p_pocket_id
      and user_id = v_user_id;

    if not found then
      raise exception 'Allocation sumber tidak ditemukan pada Pocket tersebut.';
    end if;

    select *
    into v_dest_alloc
    from public.allocations
    where id = v_goal.allocation_id
      and pocket_id = v_goal.pocket_id
      and user_id = v_user_id;

    if not found then
      raise exception 'Allocation tujuan Goal tidak ditemukan.';
    end if;

    if v_source_alloc.balance < p_amount then
      raise exception 'Saldo Allocation sumber "%" tidak mencukupi (tersedia Rp%).',
        v_source_alloc.name, v_source_alloc.balance;
    end if;

    update public.allocations
    set balance = balance - p_amount
    where id = v_source_alloc.id
      and user_id = v_user_id;

    update public.allocations
    set balance = balance + p_amount
    where id = v_dest_alloc.id
      and user_id = v_user_id;

  else
    -- SKENARIO B: Sumber dari Pocket yang BERBEDA dengan tujuan Goal
    if v_source_pocket.current_balance < p_amount then
      raise exception 'Saldo Pocket sumber "%" tidak mencukupi (tersedia Rp%).',
        v_source_pocket.name, v_source_pocket.current_balance;
    end if;

    if v_source_pocket.has_allocation then
      if p_allocation_id is null then
        raise exception 'Pocket sumber menggunakan Allocation. Wajib memilih Allocation sumber.';
      end if;

      perform 1
      from public.allocations
      where user_id = v_user_id
        and id in (p_allocation_id, v_goal.allocation_id)
      order by id
      for update;

      select *
      into v_source_alloc
      from public.allocations
      where id = p_allocation_id
        and pocket_id = p_pocket_id
        and user_id = v_user_id;

      if not found then
        raise exception 'Allocation sumber tidak ditemukan pada Pocket sumber.';
      end if;

      select *
      into v_dest_alloc
      from public.allocations
      where id = v_goal.allocation_id
        and pocket_id = v_goal.pocket_id
        and user_id = v_user_id;

      if not found then
        raise exception 'Allocation tujuan Goal tidak ditemukan.';
      end if;

      if v_source_alloc.balance < p_amount then
        raise exception 'Saldo Allocation sumber "%" tidak mencukupi (tersedia Rp%).',
          v_source_alloc.name, v_source_alloc.balance;
      end if;

      update public.allocations
      set balance = balance - p_amount
      where id = v_source_alloc.id
        and user_id = v_user_id;
    else
      if p_allocation_id is not null then
        raise exception 'Pocket sumber tidak menggunakan Allocation, sehingga Allocation sumber harus kosong.';
      end if;

      select *
      into v_dest_alloc
      from public.allocations
      where id = v_goal.allocation_id
        and pocket_id = v_goal.pocket_id
        and user_id = v_user_id
      for update;

      if not found then
        raise exception 'Allocation tujuan Goal tidak ditemukan.';
      end if;
    end if;

    update public.pockets
    set current_balance = current_balance - p_amount
    where id = v_source_pocket.id
      and user_id = v_user_id;

    update public.pockets
    set current_balance = current_balance + p_amount
    where id = v_dest_pocket.id
      and user_id = v_user_id;

    update public.allocations
    set balance = balance + p_amount
    where id = v_dest_alloc.id
      and user_id = v_user_id;
  end if;

  insert into public.goal_contributions (
    goal_id, user_id, pocket_id, allocation_id, amount, contribution_date, notes
  )
  values (
    p_goal_id,
    v_user_id,
    p_pocket_id,
    p_allocation_id,
    p_amount,
    coalesce(p_contribution_date, current_date),
    nullif(trim(coalesce(p_notes, '')), '')
  );

  update public.goals
  set current_amount = current_amount + p_amount,
      status = case
        when current_amount + p_amount >= target_amount then 'completed'
        else status
      end
  where id = p_goal_id
    and user_id = v_user_id
  returning jsonb_build_object(
    'id', id,
    'current_amount', current_amount,
    'target_amount', target_amount,
    'status', status
  ) into v_result;

  return v_result;
end;
$function$;

-- 5.6 Create Transaction (Income / Expense / Transfer + Splits)
create or replace function public.create_transaction(
  p_type text,
  p_amount numeric,
  p_title text,
  p_pocket_id uuid,
  p_transaction_date date default current_date,
  p_category_id uuid default null,
  p_to_pocket_id uuid default null,
  p_notes text default null,
  p_source_splits jsonb default null,
  p_destination_splits jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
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
    raise exception 'Pocket wajib dipilih.';
  end if;

  if p_type in ('income', 'expense') then
    if p_category_id is null then
      raise exception 'Kategori wajib dipilih untuk pemasukan dan pengeluaran.';
    end if;

    if p_to_pocket_id is not null then
      raise exception 'Pocket tujuan hanya berlaku untuk transaksi transfer.';
    end if;

    select *
    into v_category
    from public.categories
    where id = p_category_id
      and user_id = v_user_id;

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
      raise exception 'Pocket sumber dan Pocket tujuan transfer harus berbeda.';
    end if;
  end if;

  perform 1
  from public.pockets
  where user_id = v_user_id
    and id in (p_pocket_id, p_to_pocket_id)
  order by id
  for update;

  select *
  into v_source_pocket
  from public.pockets
  where id = p_pocket_id
    and user_id = v_user_id
    and is_active = true;

  if not found then
    raise exception 'Pocket tidak ditemukan atau sudah tidak aktif.';
  end if;

  if p_type = 'transfer' then
    select *
    into v_dest_pocket
    from public.pockets
    where id = p_to_pocket_id
      and user_id = v_user_id
      and is_active = true;

    if not found then
      raise exception 'Pocket tujuan tidak ditemukan atau sudah tidak aktif.';
    end if;
  end if;

  insert into public.transactions (
    user_id, type, amount, title, transaction_date,
    category_id, pocket_id, to_pocket_id, notes
  )
  values (
    v_user_id,
    p_type,
    p_amount,
    v_title,
    coalesce(p_transaction_date, current_date),
    p_category_id,
    p_pocket_id,
    p_to_pocket_id,
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_tx_id;

  -- A. PEMASUKAN (INCOME)
  if p_type = 'income' then
    if p_source_splits is not null
       and jsonb_typeof(p_source_splits) <> 'null'
       and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
      raise exception 'Transaksi pemasukan tidak menggunakan Allocation sumber.';
    end if;

    if v_source_pocket.has_allocation then
      if p_destination_splits is null
         or jsonb_typeof(p_destination_splits) <> 'array'
         or jsonb_array_length(p_destination_splits) = 0 then
        raise exception 'Pocket "%" menggunakan Allocation. Pilih Allocation tujuan pemasukan.', v_source_pocket.name;
      end if;

      if (
        select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
        from jsonb_array_elements(p_destination_splits) as item
      ) then
        raise exception 'Pos Allocation tujuan tidak boleh dipilih ganda.';
      end if;

      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0)
      into v_split_total
      from jsonb_array_elements(p_destination_splits) as item;

      if v_split_total <> p_amount then
        raise exception 'Total pembagian Allocation (Rp%) harus sama dengan nominal pemasukan (Rp%).',
          v_split_total, p_amount;
      end if;

      perform 1
      from public.allocations
      where user_id = v_user_id
        and id in (
          select (item ->> 'allocation_id')::uuid
          from jsonb_array_elements(p_destination_splits) as item
        )
      order by id
      for update;

      for v_item in select * from jsonb_array_elements(p_destination_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);

        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian Allocation harus lebih besar dari Rp0.';
        end if;

        select *
        into v_alloc
        from public.allocations
        where id = v_alloc_id
          and pocket_id = p_pocket_id
          and user_id = v_user_id;

        if not found then
          raise exception 'Allocation tujuan tidak ditemukan pada Pocket "%".', v_source_pocket.name;
        end if;

        select *
        into v_active_goal
        from public.goals
        where allocation_id = v_alloc_id
          and user_id = v_user_id
          and status = 'active';

        if found then
          raise exception 'Allocation "%" terikat pada Goal aktif "%". Gunakan menu Tambah Dana Goal untuk menabung ke Goal.',
            v_alloc.name, v_active_goal.name;
        end if;

        update public.allocations
        set balance = balance + v_split_amount
        where id = v_alloc_id
          and user_id = v_user_id;

        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, pocket_id, direction, amount
        )
        values (
          v_user_id, v_tx_id, v_alloc_id, p_pocket_id, 'destination', v_split_amount
        );
      end loop;
    else
      if p_destination_splits is not null
         and jsonb_typeof(p_destination_splits) <> 'null'
         and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
        raise exception 'Pocket "%" tidak menggunakan Allocation.', v_source_pocket.name;
      end if;
    end if;

    update public.pockets
    set current_balance = current_balance + p_amount
    where id = p_pocket_id
      and user_id = v_user_id;

  -- B. PENGELUARAN & TRANSFER (Sisi Keluar)
  else
    if p_type = 'expense'
       and p_destination_splits is not null
       and jsonb_typeof(p_destination_splits) <> 'null'
       and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
      raise exception 'Transaksi pengeluaran tidak menggunakan Allocation tujuan.';
    end if;

    if v_source_pocket.current_balance < p_amount then
      raise exception 'Saldo Pocket "%" tidak mencukupi (tersedia Rp%).',
        v_source_pocket.name, v_source_pocket.current_balance;
    end if;

    if v_source_pocket.has_allocation then
      if p_source_splits is null
         or jsonb_typeof(p_source_splits) <> 'array'
         or jsonb_array_length(p_source_splits) = 0 then
        raise exception 'Pocket "%" menggunakan Allocation. Pilih Allocation sumber.', v_source_pocket.name;
      end if;

      if (
        select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
        from jsonb_array_elements(p_source_splits) as item
      ) then
        raise exception 'Pos Allocation sumber tidak boleh dipilih ganda.';
      end if;

      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0)
      into v_split_total
      from jsonb_array_elements(p_source_splits) as item;

      if v_split_total <> p_amount then
        raise exception 'Total pembagian Allocation sumber (Rp%) harus sama dengan nominal transaksi (Rp%).',
          v_split_total, p_amount;
      end if;

      perform 1
      from public.allocations
      where user_id = v_user_id
        and id in (
          select (item ->> 'allocation_id')::uuid
          from jsonb_array_elements(p_source_splits) as item
        )
      order by id
      for update;

      for v_item in select * from jsonb_array_elements(p_source_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);

        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian Allocation harus lebih besar dari Rp0.';
        end if;

        select *
        into v_alloc
        from public.allocations
        where id = v_alloc_id
          and pocket_id = p_pocket_id
          and user_id = v_user_id;

        if not found then
          raise exception 'Allocation sumber tidak ditemukan pada Pocket "%".', v_source_pocket.name;
        end if;

        select *
        into v_active_goal
        from public.goals
        where allocation_id = v_alloc_id
          and user_id = v_user_id
          and status = 'active';

        if found then
          raise exception 'Allocation "%" sedang mengunci dana Goal aktif "%". Selesaikan atau batalkan Goal terlebih dahulu jika ingin memakai dananya.',
            v_alloc.name, v_active_goal.name;
        end if;

        if v_alloc.balance < v_split_amount then
          raise exception 'Saldo Allocation "%" tidak mencukupi (tersedia Rp%).',
            v_alloc.name, v_alloc.balance;
        end if;

        update public.allocations
        set balance = balance - v_split_amount
        where id = v_alloc_id
          and user_id = v_user_id;

        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, pocket_id, direction, amount
        )
        values (
          v_user_id, v_tx_id, v_alloc_id, p_pocket_id, 'source', v_split_amount
        );
      end loop;
    else
      if p_source_splits is not null
         and jsonb_typeof(p_source_splits) <> 'null'
         and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
        raise exception 'Pocket "%" tidak menggunakan Allocation.', v_source_pocket.name;
      end if;
    end if;

    update public.pockets
    set current_balance = current_balance - p_amount
    where id = p_pocket_id
      and user_id = v_user_id;

    -- C. Khusus TRANSFER (Sisi Masuk)
    if p_type = 'transfer' then
      if v_dest_pocket.has_allocation then
        if p_destination_splits is null
           or jsonb_typeof(p_destination_splits) <> 'array'
           or jsonb_array_length(p_destination_splits) = 0 then
          raise exception 'Pocket tujuan "%" menggunakan Allocation. Pilih Allocation tujuan.', v_dest_pocket.name;
        end if;

        if (
          select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
          from jsonb_array_elements(p_destination_splits) as item
        ) then
          raise exception 'Pos Allocation tujuan tidak boleh dipilih ganda.';
        end if;

        select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0)
        into v_split_total
        from jsonb_array_elements(p_destination_splits) as item;

        if v_split_total <> p_amount then
          raise exception 'Total pembagian Allocation tujuan (Rp%) harus sama dengan nominal transfer (Rp%).',
            v_split_total, p_amount;
        end if;

        perform 1
        from public.allocations
        where user_id = v_user_id
          and id in (
            select (item ->> 'allocation_id')::uuid
            from jsonb_array_elements(p_destination_splits) as item
          )
        order by id
        for update;

        for v_item in select * from jsonb_array_elements(p_destination_splits)
        loop
          v_alloc_id := (v_item ->> 'allocation_id')::uuid;
          v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);

          if v_split_amount <= 0 then
            raise exception 'Nominal pembagian Allocation harus lebih besar dari Rp0.';
          end if;

          select *
          into v_alloc
          from public.allocations
          where id = v_alloc_id
            and pocket_id = p_to_pocket_id
            and user_id = v_user_id;

          if not found then
            raise exception 'Allocation tujuan tidak ditemukan pada Pocket "%".', v_dest_pocket.name;
          end if;

          select *
          into v_active_goal
          from public.goals
          where allocation_id = v_alloc_id
            and user_id = v_user_id
            and status = 'active';

          if found then
            raise exception 'Allocation "%" terikat pada Goal aktif "%". Gunakan menu Tambah Dana Goal untuk menambah tabungan Goal.',
              v_alloc.name, v_active_goal.name;
          end if;

          update public.allocations
          set balance = balance + v_split_amount
          where id = v_alloc_id
            and user_id = v_user_id;

          insert into public.transaction_allocation_splits (
            user_id, transaction_id, allocation_id, pocket_id, direction, amount
          )
          values (
            v_user_id, v_tx_id, v_alloc_id, p_to_pocket_id, 'destination', v_split_amount
          );
        end loop;
      else
        if p_destination_splits is not null
           and jsonb_typeof(p_destination_splits) <> 'null'
           and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
          raise exception 'Pocket tujuan "%" tidak menggunakan Allocation.', v_dest_pocket.name;
        end if;
      end if;

      update public.pockets
      set current_balance = current_balance + p_amount
      where id = p_to_pocket_id
        and user_id = v_user_id;
    end if;
  end if;

  return jsonb_build_object(
    'id', v_tx_id,
    'type', p_type,
    'amount', p_amount
  );
end;
$function$;

-- 5.7 Delete Transaction (Rollback Balances & Splits Atomically)
create or replace function public.delete_transaction(p_transaction_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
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

  select *
  into v_tx
  from public.transactions
  where id = p_transaction_id
    and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Transaksi tidak ditemukan.';
  end if;

  perform 1
  from public.pockets
  where user_id = v_user_id
    and id in (v_tx.pocket_id, v_tx.to_pocket_id)
  order by id
  for update;

  perform 1
  from public.allocations
  where user_id = v_user_id
    and id in (
      select allocation_id
      from public.transaction_allocation_splits
      where transaction_id = p_transaction_id
        and user_id = v_user_id
    )
  order by id
  for update;

  select *
  into v_source_pocket
  from public.pockets
  where id = v_tx.pocket_id
    and user_id = v_user_id;

  if v_tx.type = 'income' then
    if v_source_pocket.current_balance < v_tx.amount then
      raise exception 'Transaksi pemasukan tidak dapat dihapus karena sebagian dananya sudah terpakai (saldo Pocket akan negatif).';
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id
        and user_id = v_user_id
        and direction = 'destination'
    loop
      select * into v_alloc
      from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id;

      select * into v_active_goal
      from public.goals
      where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';

      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;

      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo Allocation "%" sudah terpakai sehingga pemasukan ini tidak dapat dihapus.', v_alloc.name;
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
      where transaction_id = p_transaction_id
        and user_id = v_user_id
        and direction = 'source'
    loop
      select * into v_alloc
      from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id;

      select * into v_active_goal
      from public.goals
      where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';

      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;

      update public.allocations
      set balance = balance + v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets
    set current_balance = current_balance + v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;

  elsif v_tx.type = 'transfer' then
    select *
    into v_dest_pocket
    from public.pockets
    where id = v_tx.to_pocket_id
      and user_id = v_user_id;

    if v_dest_pocket.current_balance < v_tx.amount then
      raise exception 'Transfer tidak dapat dihapus karena saldo Pocket tujuan "%" sudah terpakai.', v_dest_pocket.name;
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id
        and user_id = v_user_id
        and direction = 'destination'
    loop
      select * into v_alloc
      from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id;

      select * into v_active_goal
      from public.goals
      where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';

      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;

      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo Allocation tujuan "%" sudah terpakai sehingga transfer tidak dapat dihapus.', v_alloc.name;
      end if;

      update public.allocations
      set balance = balance - v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id
        and user_id = v_user_id
        and direction = 'source'
    loop
      select * into v_alloc
      from public.allocations
      where id = v_split.allocation_id and user_id = v_user_id;

      select * into v_active_goal
      from public.goals
      where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';

      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;

      update public.allocations
      set balance = balance + v_split.amount
      where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets
    set current_balance = current_balance - v_tx.amount
    where id = v_dest_pocket.id and user_id = v_user_id;

    update public.pockets
    set current_balance = current_balance + v_tx.amount
    where id = v_source_pocket.id and user_id = v_user_id;
  end if;

  delete from public.transactions
  where id = p_transaction_id
    and user_id = v_user_id;

  return jsonb_build_object(
    'id', p_transaction_id,
    'deleted', true
  );
end;
$function$;

-- 5.8 Update Transaction (Atomic Rollback Old + Apply New)
create or replace function public.update_transaction(
  p_transaction_id uuid,
  p_type text,
  p_amount numeric,
  p_title text,
  p_pocket_id uuid,
  p_transaction_date date default current_date,
  p_category_id uuid default null,
  p_to_pocket_id uuid default null,
  p_notes text default null,
  p_source_splits jsonb default null,
  p_destination_splits jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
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
  v_split_total numeric(14,2);
  v_item jsonb;
  v_alloc_id uuid;
  v_split_amount numeric(14,2);
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan login kembali.';
  end if;

  select *
  into v_old_tx
  from public.transactions
  where id = p_transaction_id
    and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Transaksi yang ingin diubah tidak ditemukan.';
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
    raise exception 'Pocket wajib dipilih.';
  end if;

  if p_type in ('income', 'expense') then
    if p_category_id is null then
      raise exception 'Kategori wajib dipilih untuk pemasukan dan pengeluaran.';
    end if;
    if p_to_pocket_id is not null then
      raise exception 'Pocket tujuan hanya berlaku untuk transaksi transfer.';
    end if;

    select * into v_category
    from public.categories
    where id = p_category_id and user_id = v_user_id;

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
      raise exception 'Pocket sumber dan Pocket tujuan transfer harus berbeda.';
    end if;
  end if;

  -- Kunci seluruh Pocket lama & baru secara deterministik
  perform 1
  from public.pockets
  where user_id = v_user_id
    and id in (v_old_tx.pocket_id, v_old_tx.to_pocket_id, p_pocket_id, p_to_pocket_id)
  order by id
  for update;

  -- LANGKAH 1: BATALKAN EFEK SALDO TRANSAKSI LAMA
  perform 1
  from public.allocations
  where user_id = v_user_id
    and id in (
      select allocation_id
      from public.transaction_allocation_splits
      where transaction_id = p_transaction_id
        and user_id = v_user_id
    )
  order by id
  for update;

  select * into v_old_src_pocket
  from public.pockets
  where id = v_old_tx.pocket_id and user_id = v_user_id;

  if v_old_tx.type = 'income' then
    if v_old_src_pocket.current_balance < v_old_tx.amount then
      raise exception 'Transaksi pemasukan lama tidak dapat diubah karena sebagian dananya sudah terpakai.';
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      select * into v_active_goal from public.goals where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';
      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo Allocation "%" dari pemasukan lama sudah terpakai.', v_alloc.name;
      end if;

      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets set current_balance = current_balance - v_old_tx.amount where id = v_old_src_pocket.id and user_id = v_user_id;

  elsif v_old_tx.type = 'expense' then
    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      select * into v_active_goal from public.goals where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';
      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;

      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets set current_balance = current_balance + v_old_tx.amount where id = v_old_src_pocket.id and user_id = v_user_id;

  elsif v_old_tx.type = 'transfer' then
    select * into v_old_dst_pocket
    from public.pockets
    where id = v_old_tx.to_pocket_id and user_id = v_user_id;

    if v_old_dst_pocket.current_balance < v_old_tx.amount then
      raise exception 'Transfer lama tidak dapat diubah karena saldo Pocket tujuan "%" sudah terpakai.', v_old_dst_pocket.name;
    end if;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'destination'
    loop
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      select * into v_active_goal from public.goals where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';
      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;
      if v_alloc.balance < v_split.amount then
        raise exception 'Saldo Allocation tujuan "%" sudah terpakai.', v_alloc.name;
      end if;

      update public.allocations set balance = balance - v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;

    for v_split in
      select * from public.transaction_allocation_splits
      where transaction_id = p_transaction_id and user_id = v_user_id and direction = 'source'
    loop
      select * into v_alloc from public.allocations where id = v_split.allocation_id and user_id = v_user_id;
      select * into v_active_goal from public.goals where allocation_id = v_alloc.id and user_id = v_user_id and status = 'active';
      if found then
        raise exception 'Allocation "%" sedang terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
      end if;

      update public.allocations set balance = balance + v_split.amount where id = v_alloc.id and user_id = v_user_id;
    end loop;

    update public.pockets set current_balance = current_balance - v_old_tx.amount where id = v_old_dst_pocket.id and user_id = v_user_id;
    update public.pockets set current_balance = current_balance + v_old_tx.amount where id = v_old_src_pocket.id and user_id = v_user_id;
  end if;

  delete from public.transaction_allocation_splits
  where transaction_id = p_transaction_id
    and user_id = v_user_id;

  -- LANGKAH 2: TERAPKAN DATA & SALDO TRANSAKSI BARU
  select * into v_new_src_pocket
  from public.pockets
  where id = p_pocket_id and user_id = v_user_id and is_active = true;

  if not found then
    raise exception 'Pocket baru tidak ditemukan atau sudah tidak aktif.';
  end if;

  if p_type = 'transfer' then
    select * into v_new_dst_pocket
    from public.pockets
    where id = p_to_pocket_id and user_id = v_user_id and is_active = true;

    if not found then
      raise exception 'Pocket tujuan baru tidak ditemukan atau sudah tidak aktif.';
    end if;
  end if;

  update public.transactions
  set type = p_type,
      amount = p_amount,
      title = v_title,
      transaction_date = coalesce(p_transaction_date, current_date),
      category_id = p_category_id,
      pocket_id = p_pocket_id,
      to_pocket_id = p_to_pocket_id,
      notes = nullif(trim(coalesce(p_notes, '')), '')
  where id = p_transaction_id
    and user_id = v_user_id;

  if p_type = 'income' then
    if p_source_splits is not null
       and jsonb_typeof(p_source_splits) <> 'null'
       and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
      raise exception 'Transaksi pemasukan tidak menggunakan Allocation sumber.';
    end if;

    if v_new_src_pocket.has_allocation then
      if p_destination_splits is null
         or jsonb_typeof(p_destination_splits) <> 'array'
         or jsonb_array_length(p_destination_splits) = 0 then
        raise exception 'Pocket "%" menggunakan Allocation. Pilih Allocation tujuan pemasukan.', v_new_src_pocket.name;
      end if;

      if (
        select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
        from jsonb_array_elements(p_destination_splits) as item
      ) then
        raise exception 'Pos Allocation tujuan tidak boleh dipilih ganda.';
      end if;

      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0)
      into v_split_total
      from jsonb_array_elements(p_destination_splits) as item;

      if v_split_total <> p_amount then
        raise exception 'Total pembagian Allocation (Rp%) harus sama dengan nominal pemasukan (Rp%).',
          v_split_total, p_amount;
      end if;

      perform 1
      from public.allocations
      where user_id = v_user_id
        and id in (
          select (item ->> 'allocation_id')::uuid
          from jsonb_array_elements(p_destination_splits) as item
        )
      order by id
      for update;

      for v_item in select * from jsonb_array_elements(p_destination_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);

        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian Allocation harus lebih besar dari Rp0.';
        end if;

        select * into v_alloc from public.allocations
        where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id;

        if not found then
          raise exception 'Allocation tujuan tidak ditemukan pada Pocket "%".', v_new_src_pocket.name;
        end if;

        select * into v_active_goal from public.goals
        where allocation_id = v_alloc_id and user_id = v_user_id and status = 'active';

        if found then
          raise exception 'Allocation "%" terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
        end if;

        update public.allocations set balance = balance + v_split_amount where id = v_alloc_id and user_id = v_user_id;

        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, pocket_id, direction, amount
        )
        values (
          v_user_id, p_transaction_id, v_alloc_id, p_pocket_id, 'destination', v_split_amount
        );
      end loop;
    else
      if p_destination_splits is not null
         and jsonb_typeof(p_destination_splits) <> 'null'
         and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
        raise exception 'Pocket "%" tidak menggunakan Allocation.', v_new_src_pocket.name;
      end if;
    end if;

    update public.pockets set current_balance = current_balance + p_amount where id = p_pocket_id and user_id = v_user_id;

  else
    if p_type = 'expense'
       and p_destination_splits is not null
       and jsonb_typeof(p_destination_splits) <> 'null'
       and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
      raise exception 'Transaksi pengeluaran tidak menggunakan Allocation tujuan.';
    end if;

    if v_new_src_pocket.current_balance < p_amount then
      raise exception 'Saldo Pocket "%" tidak mencukupi (tersedia Rp%).',
        v_new_src_pocket.name, v_new_src_pocket.current_balance;
    end if;

    if v_new_src_pocket.has_allocation then
      if p_source_splits is null
         or jsonb_typeof(p_source_splits) <> 'array'
         or jsonb_array_length(p_source_splits) = 0 then
        raise exception 'Pocket "%" menggunakan Allocation. Pilih Allocation sumber.', v_new_src_pocket.name;
      end if;

      if (
        select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
        from jsonb_array_elements(p_source_splits) as item
      ) then
        raise exception 'Pos Allocation sumber tidak boleh dipilih ganda.';
      end if;

      select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0)
      into v_split_total
      from jsonb_array_elements(p_source_splits) as item;

      if v_split_total <> p_amount then
        raise exception 'Total pembagian Allocation sumber (Rp%) harus sama dengan nominal transaksi (Rp%).',
          v_split_total, p_amount;
      end if;

      perform 1
      from public.allocations
      where user_id = v_user_id
        and id in (
          select (item ->> 'allocation_id')::uuid
          from jsonb_array_elements(p_source_splits) as item
        )
      order by id
      for update;

      for v_item in select * from jsonb_array_elements(p_source_splits)
      loop
        v_alloc_id := (v_item ->> 'allocation_id')::uuid;
        v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);

        if v_split_amount <= 0 then
          raise exception 'Nominal pembagian Allocation harus lebih besar dari Rp0.';
        end if;

        select * into v_alloc from public.allocations
        where id = v_alloc_id and pocket_id = p_pocket_id and user_id = v_user_id;

        if not found then
          raise exception 'Allocation sumber tidak ditemukan pada Pocket "%".', v_new_src_pocket.name;
        end if;

        select * into v_active_goal from public.goals
        where allocation_id = v_alloc_id and user_id = v_user_id and status = 'active';

        if found then
          raise exception 'Allocation "%" sedang mengunci dana Goal aktif "%".', v_alloc.name, v_active_goal.name;
        end if;

        if v_alloc.balance < v_split_amount then
          raise exception 'Saldo Allocation "%" tidak mencukupi (tersedia Rp%).', v_alloc.name, v_alloc.balance;
        end if;

        update public.allocations set balance = balance - v_split_amount where id = v_alloc_id and user_id = v_user_id;

        insert into public.transaction_allocation_splits (
          user_id, transaction_id, allocation_id, pocket_id, direction, amount
        )
        values (
          v_user_id, p_transaction_id, v_alloc_id, p_pocket_id, 'source', v_split_amount
        );
      end loop;
    else
      if p_source_splits is not null
         and jsonb_typeof(p_source_splits) <> 'null'
         and (jsonb_typeof(p_source_splits) <> 'array' or jsonb_array_length(p_source_splits) > 0) then
        raise exception 'Pocket "%" tidak menggunakan Allocation.', v_new_src_pocket.name;
      end if;
    end if;

    update public.pockets set current_balance = current_balance - p_amount where id = p_pocket_id and user_id = v_user_id;

    if p_type = 'transfer' then
      if v_new_dst_pocket.has_allocation then
        if p_destination_splits is null
           or jsonb_typeof(p_destination_splits) <> 'array'
           or jsonb_array_length(p_destination_splits) = 0 then
          raise exception 'Pocket tujuan "%" menggunakan Allocation. Pilih Allocation tujuan.', v_new_dst_pocket.name;
        end if;

        if (
          select count(*) <> count(distinct (item ->> 'allocation_id')::uuid)
          from jsonb_array_elements(p_destination_splits) as item
        ) then
          raise exception 'Pos Allocation tujuan tidak boleh dipilih ganda.';
        end if;

        select coalesce(sum((item ->> 'amount')::numeric(14,2)), 0)
        into v_split_total
        from jsonb_array_elements(p_destination_splits) as item;

        if v_split_total <> p_amount then
          raise exception 'Total pembagian Allocation tujuan (Rp%) harus sama dengan nominal transfer (Rp%).',
            v_split_total, p_amount;
        end if;

        perform 1
        from public.allocations
        where user_id = v_user_id
          and id in (
            select (item ->> 'allocation_id')::uuid
            from jsonb_array_elements(p_destination_splits) as item
          )
        order by id
        for update;

        for v_item in select * from jsonb_array_elements(p_destination_splits)
        loop
          v_alloc_id := (v_item ->> 'allocation_id')::uuid;
          v_split_amount := coalesce((v_item ->> 'amount')::numeric(14,2), 0);

          if v_split_amount <= 0 then
            raise exception 'Nominal pembagian Allocation harus lebih besar dari Rp0.';
          end if;

          select * into v_alloc from public.allocations
          where id = v_alloc_id and pocket_id = p_to_pocket_id and user_id = v_user_id;

          if not found then
            raise exception 'Allocation tujuan tidak ditemukan pada Pocket "%".', v_new_dst_pocket.name;
          end if;

          select * into v_active_goal from public.goals
          where allocation_id = v_alloc_id and user_id = v_user_id and status = 'active';

          if found then
            raise exception 'Allocation "%" terikat pada Goal aktif "%".', v_alloc.name, v_active_goal.name;
          end if;

          update public.allocations set balance = balance + v_split_amount where id = v_alloc_id and user_id = v_user_id;

          insert into public.transaction_allocation_splits (
            user_id, transaction_id, allocation_id, pocket_id, direction, amount
          )
          values (
            v_user_id, p_transaction_id, v_alloc_id, p_to_pocket_id, 'destination', v_split_amount
          );
        end loop;
      else
        if p_destination_splits is not null
           and jsonb_typeof(p_destination_splits) <> 'null'
           and (jsonb_typeof(p_destination_splits) <> 'array' or jsonb_array_length(p_destination_splits) > 0) then
          raise exception 'Pocket tujuan "%" tidak menggunakan Allocation.', v_new_dst_pocket.name;
        end if;
      end if;

      update public.pockets set current_balance = current_balance + p_amount where id = p_to_pocket_id and user_id = v_user_id;
    end if;
  end if;

  return jsonb_build_object(
    'id', p_transaction_id,
    'type', p_type,
    'amount', p_amount
  );
end;
$function$;
