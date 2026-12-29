-- ============================================================================
-- ZihinArena — Migration 005: Harden RPC EXECUTE Grants & Private Trigger Function
-- ============================================================================

-- Move auth signup trigger function out of exposed public schema into private
create or replace function private.handle_new_zihinarena_user()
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
  for each row execute function private.handle_new_zihinarena_user();

drop function if exists public.handle_new_zihinarena_user();

-- Revoke default PUBLIC and anon EXECUTE on all authenticated-only RPCs
revoke execute on function public.start_quiz_session(text, text, text, integer) from public, anon;
revoke execute on function public.fetch_next_endless_question(uuid) from public, anon;
revoke execute on function public.submit_quiz_answer(uuid, uuid, integer, integer) from public, anon;
revoke execute on function public.complete_quiz_session(uuid) from public, anon;
revoke execute on function public.submit_brain_game_result(text, text, integer, integer, integer, integer, integer, text, jsonb) from public, anon;
revoke execute on function public.create_multiplayer_room(text, integer, integer) from public, anon;
revoke execute on function public.join_multiplayer_room(text) from public, anon;
revoke execute on function public.start_multiplayer_room(uuid) from public, anon;
revoke execute on function public.get_multiplayer_questions(uuid) from public, anon;
revoke execute on function public.submit_multiplayer_answer(uuid, uuid, integer, integer) from public, anon;
revoke execute on function public.search_users(text) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
revoke execute on function public.get_platform_stats() from public, anon;
revoke execute on function public.admin_create_daily_challenge(date, text, text, uuid[], integer) from public, anon;

-- Ensure authenticated role retains EXECUTE
grant execute on function public.start_quiz_session(text, text, text, integer) to authenticated;
grant execute on function public.fetch_next_endless_question(uuid) to authenticated;
grant execute on function public.submit_quiz_answer(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.complete_quiz_session(uuid) to authenticated;
grant execute on function public.submit_brain_game_result(text, text, integer, integer, integer, integer, integer, text, jsonb) to authenticated;
grant execute on function public.create_multiplayer_room(text, integer, integer) to authenticated;
grant execute on function public.join_multiplayer_room(text) to authenticated;
grant execute on function public.start_multiplayer_room(uuid) to authenticated;
grant execute on function public.get_multiplayer_questions(uuid) to authenticated;
grant execute on function public.submit_multiplayer_answer(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.search_users(text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.get_platform_stats() to authenticated;
grant execute on function public.admin_create_daily_challenge(date, text, text, uuid[], integer) to authenticated;
