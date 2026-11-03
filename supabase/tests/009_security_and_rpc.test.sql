-- Dijalanakan hanya pada database disposable setelah migration 001-009.
-- Dipakai oleh tests/database.integration.test.mjs; tanpa extension tambahan.
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass) then
    raise exception 'RLS tidak aktif pada profiles';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.activation_invites'::regclass) then
    raise exception 'RLS tidak aktif pada activation_invites';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_claim') then
    raise exception 'Policy profiles_claim masih ada';
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='books' and policyname='books_staff_update' and with_check is not null) then
    raise exception 'Policy books_staff_update belum memiliki WITH CHECK';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='loans' and policyname in ('loans_staff_write','loans_staff_insert','loans_staff_update')) then
    raise exception 'Policy write langsung loans masih ada';
  end if;
  if has_table_privilege('authenticated','public.loans','INSERT') then
    raise exception 'Role authenticated masih dapat insert loans';
  end if;
  if not has_function_privilege('service_role','public.process_loan_transaction(uuid,uuid,uuid,text,uuid,date)','EXECUTE') then
    raise exception 'service_role tidak dapat memanggil process_loan_transaction';
  end if;
  if has_function_privilege('authenticated','public.process_loan_transaction(uuid,uuid,uuid,text,uuid,date)','EXECUTE') then
    raise exception 'Role authenticated dapat memanggil RPC service-role';
  end if;
end $$;
