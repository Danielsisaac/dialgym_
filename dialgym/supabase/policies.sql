-- Private script bucket policies. Object names must begin with the authenticated user's UUID.
drop policy if exists "Users can read own script files" on storage.objects;
create policy "Users can read own script files" on storage.objects for select to authenticated
  using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can upload own script files" on storage.objects;
create policy "Users can upload own script files" on storage.objects for insert to authenticated
  with check (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can update own script files" on storage.objects;
create policy "Users can update own script files" on storage.objects for update to authenticated
  using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can delete own script files" on storage.objects;
create policy "Users can delete own script files" on storage.objects for delete to authenticated
  using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);
