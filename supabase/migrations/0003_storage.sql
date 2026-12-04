-- Private bucket for photos, receipts, drawings. Path convention: <org_id>/<project_id>/<folder>/<file>
insert into storage.buckets (id, name, public)
values ('project-files', 'project-files', false)
on conflict (id) do nothing;

create policy "project files read" on storage.objects for select to authenticated
  using (bucket_id = 'project-files'
         and (storage.foldername(name))[1] = public.auth_org()::text
         and public.can_access_project(((storage.foldername(name))[2])::uuid));

create policy "project files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-files'
         and (storage.foldername(name))[1] = public.auth_org()::text
         and public.can_access_project(((storage.foldername(name))[2])::uuid));

create policy "project files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'project-files'
         and (storage.foldername(name))[1] = public.auth_org()::text
         and public.auth_role() in ('admin','project_manager'));
