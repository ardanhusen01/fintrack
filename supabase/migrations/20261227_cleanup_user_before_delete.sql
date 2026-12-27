-- ============================================================================
-- FinTrack Migrasi: Trigger Pembersihan Data Urut Anak -> Induk saat Hapus auth.users
-- File: supabase/migrations/20261227_cleanup_user_before_delete.sql
-- Tujuan:
--   - Menjamin penghapusan dari Supabase Dashboard (Authentication -> Users) selalu
--     bersih 100% di seluruh tabel public.* tanpa bentrok urutan FK NO ACTION.
--   - Tetap mempertahankan FK NO ACTION untuk aksi hapus kantong/kategori satuan di app.
-- ============================================================================

create or replace function public.cleanup_user_public_data()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  delete from public.goal_contributions where user_id = old.id;
  delete from public.transaction_allocation_splits where user_id = old.id;
  delete from public.financial_note_items where user_id = old.id;
  delete from public.goals where user_id = old.id;
  delete from public.transactions where user_id = old.id;
  delete from public.financial_notes where user_id = old.id;
  delete from public.allocations where user_id = old.id;
  delete from public.pockets where user_id = old.id;
  delete from public.categories where user_id = old.id;
  delete from public.profiles where id = old.id;
  return old;
end;
$function$;

revoke all on function public.cleanup_user_public_data() from public;

drop trigger if exists trg_cleanup_user_public_data on auth.users;
create trigger trg_cleanup_user_public_data
  before delete on auth.users
  for each row execute function public.cleanup_user_public_data();
