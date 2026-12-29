-- ============================================================================
-- ZihinArena — Migration 002: Row Level Security (RLS), Triggers & Storage
-- ============================================================================

-- 1. Private helper functions (not exposed via PostgREST API)
grant usage on schema private to authenticated, anon;

create or replace function private.is_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

grant execute on function private.is_admin() to authenticated;
revoke execute on function private.is_admin() from anon;

create or replace function private.is_profile_public(target_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = target_user_id
      and is_public = true
  );
$$;

grant execute on function private.is_profile_public(uuid) to authenticated, anon;

-- 2. Prevent client-side tampering with protected profile columns (role, xp, score, level, streak)
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_trusted boolean := (current_setting('app.zihinarena_trusted_rpc', true) = 'true');
  caller_role text := coalesce(current_setting('role', true), '');
begin
  -- Allow postgres/service_role or explicit trusted RPCs to modify protected fields
  if is_trusted or caller_role in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;

  -- Prevent anyone (even via direct REST UPDATE) from self-promoting to admin
  if new.role is distinct from old.role then
    raise exception 'Yetkisiz islem: kullanici rolu degistirilemez.';
  end if;

  if new.level is distinct from old.level
     or new.total_xp is distinct from old.total_xp
     or new.total_score is distinct from old.total_score
     or new.current_streak is distinct from old.current_streak
     or new.longest_streak is distinct from old.longest_streak
     or new.last_active_date is distinct from old.last_active_date then
    raise exception 'Yetkisiz islem: puan, XP, seviye ve seri yalnizca sunucu tarafindan guncellenebilir.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_sensitive_columns on public.profiles;
create trigger trg_protect_profile_sensitive_columns
  before update on public.profiles
  for each row execute function public.protect_profile_sensitive_columns();

-- 3. Auto-provision ZihinArena profile, settings, and statistics on new auth.users signup
create or replace function public.handle_new_zihinarena_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw_name text;
  clean_username text;
  candidate_username text;
  suffix int := 0;
begin
  raw_name := coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(coalesce(new.email, 'oyuncu'), '@', 1)
  );
  clean_username := regexp_replace(lower(raw_name), '[^a-z0-9_]', '_', 'g');
  clean_username := left(clean_username, 18);
  if char_length(clean_username) < 3 then
    clean_username := 'oyuncu_' || left(replace(new.id::text, '-', ''), 6);
  end if;

  candidate_username := clean_username;
  while exists (select 1 from public.profiles where lower(username) = lower(candidate_username)) loop
    suffix := suffix + 1;
    candidate_username := left(clean_username, 18) || '_' || suffix::text;
  end loop;

  insert into public.profiles (id, username, display_name, role, is_public)
  values (
    new.id,
    candidate_username,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), candidate_username),
    'user',
    true
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_statistics (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_zihinarena on auth.users;
create trigger on_auth_user_created_zihinarena
  after insert on auth.users
  for each row execute function public.handle_new_zihinarena_user();

-- Backfill any existing auth users who don't have a ZihinArena profile yet
do $$
declare
  u record;
  clean_u text;
  cand text;
  s int;
begin
  for u in select id, email, raw_user_meta_data from auth.users loop
    if not exists (select 1 from public.profiles where id = u.id) then
      clean_u := regexp_replace(lower(coalesce(u.raw_user_meta_data ->> 'username', split_part(coalesce(u.email, 'oyuncu'), '@', 1))), '[^a-z0-9_]', '_', 'g');
      clean_u := left(clean_u, 18);
      if char_length(clean_u) < 3 then
        clean_u := 'oyuncu_' || left(replace(u.id::text, '-', ''), 6);
      end if;
      cand := clean_u;
      s := 0;
      while exists (select 1 from public.profiles where lower(username) = lower(cand)) loop
        s := s + 1;
        cand := left(clean_u, 18) || '_' || s::text;
      end loop;
      insert into public.profiles (id, username, display_name) values (u.id, cand, cand) on conflict do nothing;
      insert into public.user_settings (user_id) values (u.id) on conflict do nothing;
      insert into public.user_statistics (user_id) values (u.id) on conflict do nothing;
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- 4. Enable Row Level Security (RLS) on ALL public tables
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.quiz_categories enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_sessions enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.user_statistics enable row level security;
alter table public.user_xp enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.daily_challenge_results enable row level security;
alter table public.daily_tasks enable row level security;
alter table public.user_daily_tasks enable row level security;
alter table public.friendships enable row level security;
alter table public.multiplayer_rooms enable row level security;
alter table public.multiplayer_participants enable row level security;
alter table public.multiplayer_answers enable row level security;
alter table public.leaderboard_snapshots enable row level security;
alter table public.question_reports enable row level security;
alter table public.user_complaints enable row level security;

-- ============================================================================
-- 5. RLS Policies per table
-- ============================================================================

-- PROFILES
create policy "profiles_select_public_or_own"
  on public.profiles for select
  to authenticated
  using (is_public = true or id = (select auth.uid()) or (select private.is_admin()));

create policy "profiles_select_public_anon"
  on public.profiles for select
  to anon
  using (is_public = true);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()) and role = 'user');

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = 'user');

-- USER_SETTINGS (strictly private to owner)
create policy "user_settings_select_own"
  on public.user_settings for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "user_settings_insert_own"
  on public.user_settings for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "user_settings_update_own"
  on public.user_settings for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "user_settings_delete_own"
  on public.user_settings for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- QUIZ_CATEGORIES
create policy "quiz_categories_select_active"
  on public.quiz_categories for select
  to anon, authenticated
  using (is_active = true or (select private.is_admin()));

create policy "quiz_categories_admin_insert"
  on public.quiz_categories for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "quiz_categories_admin_update"
  on public.quiz_categories for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "quiz_categories_admin_delete"
  on public.quiz_categories for delete
  to authenticated
  using ((select private.is_admin()));

-- QUESTIONS (Strictly admin-only direct access! Players fetch sanitized questions via RPC)
create policy "questions_admin_select"
  on public.questions for select
  to authenticated
  using ((select private.is_admin()));

create policy "questions_admin_insert"
  on public.questions for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "questions_admin_update"
  on public.questions for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "questions_admin_delete"
  on public.questions for delete
  to authenticated
  using ((select private.is_admin()));

-- QUIZ_SESSIONS (Read own or public profile's completed sessions; writes via server RPC)
create policy "quiz_sessions_select_own_or_public"
  on public.quiz_sessions for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (status = 'completed' and (select private.is_profile_public(user_id)))
    or (select private.is_admin())
  );

create policy "quiz_sessions_select_public_anon"
  on public.quiz_sessions for select
  to anon
  using (status = 'completed' and (select private.is_profile_public(user_id)));

-- QUIZ_ANSWERS (Strictly own or admin; writes via server RPC)
create policy "quiz_answers_select_own"
  on public.quiz_answers for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- USER_STATISTICS (Own or public profile; writes via server RPC)
create policy "user_statistics_select_own_or_public"
  on public.user_statistics for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_profile_public(user_id))
    or (select private.is_admin())
  );

create policy "user_statistics_select_public_anon"
  on public.user_statistics for select
  to anon
  using ((select private.is_profile_public(user_id)));

-- USER_XP (Strictly own or admin; writes via server RPC)
create policy "user_xp_select_own"
  on public.user_xp for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- ACHIEVEMENTS
create policy "achievements_select_all"
  on public.achievements for select
  to anon, authenticated
  using (true);

create policy "achievements_admin_manage"
  on public.achievements for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- USER_ACHIEVEMENTS
create policy "user_achievements_select_own_or_public"
  on public.user_achievements for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_profile_public(user_id))
    or (select private.is_admin())
  );

create policy "user_achievements_select_public_anon"
  on public.user_achievements for select
  to anon
  using ((select private.is_profile_public(user_id)));

-- DAILY_CHALLENGES
create policy "daily_challenges_select_current"
  on public.daily_challenges for select
  to anon, authenticated
  using (challenge_date <= current_date or (select private.is_admin()));

create policy "daily_challenges_admin_insert"
  on public.daily_challenges for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "daily_challenges_admin_update"
  on public.daily_challenges for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "daily_challenges_admin_delete"
  on public.daily_challenges for delete
  to authenticated
  using ((select private.is_admin()));

-- DAILY_CHALLENGE_RESULTS
create policy "daily_challenge_results_select_visible"
  on public.daily_challenge_results for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_profile_public(user_id))
    or (select private.is_admin())
  );

create policy "daily_challenge_results_select_anon"
  on public.daily_challenge_results for select
  to anon
  using ((select private.is_profile_public(user_id)));

-- DAILY_TASKS
create policy "daily_tasks_select_active"
  on public.daily_tasks for select
  to anon, authenticated
  using (is_active = true or (select private.is_admin()));

create policy "daily_tasks_admin_manage"
  on public.daily_tasks for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- USER_DAILY_TASKS
create policy "user_daily_tasks_select_own"
  on public.user_daily_tasks for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- FRIENDSHIPS
create policy "friendships_select_involved"
  on public.friendships for select
  to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));

create policy "friendships_insert_requester"
  on public.friendships for insert
  to authenticated
  with check (requester_id = (select auth.uid()) and status = 'pending');

create policy "friendships_update_involved"
  on public.friendships for update
  to authenticated
  using (addressee_id = (select auth.uid()) or requester_id = (select auth.uid()))
  with check (addressee_id = (select auth.uid()) or requester_id = (select auth.uid()));

create policy "friendships_delete_involved"
  on public.friendships for delete
  to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));

-- MULTIPLAYER_ROOMS (Realtime readable by authenticated players; mutations via server RPC)
create policy "multiplayer_rooms_select_auth"
  on public.multiplayer_rooms for select
  to authenticated
  using (true);

-- MULTIPLAYER_PARTICIPANTS (Realtime readable by authenticated players; score writes via server RPC)
create policy "multiplayer_participants_select_auth"
  on public.multiplayer_participants for select
  to authenticated
  using (true);

-- MULTIPLAYER_ANSWERS (Own answers only; writes via server RPC)
create policy "multiplayer_answers_select_own"
  on public.multiplayer_answers for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- LEADERBOARD_SNAPSHOTS
create policy "leaderboard_snapshots_select_all"
  on public.leaderboard_snapshots for select
  to anon, authenticated
  using (true);

-- QUESTION_REPORTS
create policy "question_reports_select_own_or_admin"
  on public.question_reports for select
  to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));

create policy "question_reports_insert_auth"
  on public.question_reports for insert
  to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');

create policy "question_reports_admin_update"
  on public.question_reports for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "question_reports_admin_delete"
  on public.question_reports for delete
  to authenticated
  using ((select private.is_admin()));

-- USER_COMPLAINTS
create policy "user_complaints_select_own_or_admin"
  on public.user_complaints for select
  to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));

create policy "user_complaints_insert_auth"
  on public.user_complaints for insert
  to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');

create policy "user_complaints_admin_update"
  on public.user_complaints for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "user_complaints_admin_delete"
  on public.user_complaints for delete
  to authenticated
  using ((select private.is_admin()));

-- ============================================================================
-- 6. Storage Bucket for User Avatars (INSERT + SELECT + UPDATE + DELETE)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_public_select" on storage.objects;
create policy "avatars_public_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_user_insert" on storage.objects;
create policy "avatars_user_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_user_update" on storage.objects;
create policy "avatars_user_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_user_delete" on storage.objects;
create policy "avatars_user_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
