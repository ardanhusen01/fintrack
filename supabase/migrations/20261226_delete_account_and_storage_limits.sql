-- ============================================================================
-- FinTrack Migrasi: Batas Bucket Storage Avatars & RPC Hapus Akun Permanen
-- File: supabase/migrations/20261226_delete_account_and_storage_limits.sql
-- ============================================================================

-- 1. Batasi ukuran maksimal (2 MB) & tipe MIME gambar pada bucket avatars.
update storage.buckets
set file_size_limit = 2097152,
    allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
where id = 'avatars';

-- 2. RPC Hapus Akun Permanen (urutan aman FK anak -> induk -> auth.users).
create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'Sesi login tidak ditemukan. Silakan masuk kembali.';
  end if;

  -- Urutan anak -> induk agar seluruh Foreign Key ON DELETE NO ACTION lolos bersih
  delete from public.goal_contributions where user_id = v_user_id;
  delete from public.transaction_allocation_splits where user_id = v_user_id;
  delete from public.financial_note_items where user_id = v_user_id;
  delete from public.goals where user_id = v_user_id;
  delete from public.transactions where user_id = v_user_id;
  delete from public.financial_notes where user_id = v_user_id;
  delete from public.allocations where user_id = v_user_id;
  delete from public.pockets where user_id = v_user_id;
  delete from public.categories where user_id = v_user_id;
  delete from public.profiles where id = v_user_id;
  delete from auth.users where id = v_user_id;

  return jsonb_build_object('deleted', true);
end;
$function$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
