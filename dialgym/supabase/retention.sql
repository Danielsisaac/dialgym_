-- Run once in Supabase SQL Editor before deploying the no-original-file upload change.
-- Supabase intentionally blocks direct SQL deletes from storage.objects. Remove
-- existing originals through Dashboard > Storage > scripts (or the Storage API).

-- The app stores extracted script text only when a roleplay starts, so an active
-- session can use it. It no longer stores the original PDF/DOCX/TXT in Storage.
alter table public.scripts alter column storage_path drop not null;
alter table public.scripts drop constraint if exists scripts_path_belongs_to_user;
alter table public.scripts add constraint scripts_path_belongs_to_user
  check (storage_path is null or storage_path like user_id::text || '/%');
update public.scripts set storage_path = null;

-- Erase stored script text for completed/unused legacy scripts. Keep it only
-- when an active roleplay still needs it.
update public.scripts s set extracted_text = ''
where not exists (
  select 1 from public.sessions se
  where se.script_id = s.id and se.user_id = s.user_id and se.status = 'in_progress'
);

-- Keep only each user's latest 20 saved roleplays. Their referenced script
-- records are retained so session reviews still show the script filename.
with ranked as (
  select id, row_number() over (partition by user_id order by created_at desc, id desc) as position
  from public.sessions
)
delete from public.sessions s using ranked r
where s.id = r.id and r.position > 20;
