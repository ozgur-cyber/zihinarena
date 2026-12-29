-- ============================================================================
-- ZihinArena — Migration 001: Initial Database Schema, Constraints & Indexes
-- ============================================================================
-- All tables include primary keys, foreign keys, indexes on FKs & filter cols,
-- created_at, updated_at, and strict data integrity constraints.

create schema if not exists private;

-- Shared updated_at trigger function
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. profiles
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  avatar_url text,
  bio text default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  is_public boolean not null default true,
  level integer not null default 1 check (level >= 1),
  total_xp integer not null default 0 check (total_xp >= 0),
  total_score integer not null default 0 check (total_score >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_active_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  constraint profiles_display_name_len check (char_length(display_name) between 1 and 48)
);

create index if not exists profiles_username_lower_idx on public.profiles (lower(username));
create index if not exists profiles_total_score_idx on public.profiles (total_score desc);
create index if not exists profiles_total_xp_idx on public.profiles (total_xp desc);
create index if not exists profiles_is_public_idx on public.profiles (is_public);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 2. user_settings
-- ============================================================================
create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  sound_enabled boolean not null default true,
  notifications_enabled boolean not null default true,
  keyboard_shortcuts boolean not null default true,
  profile_visibility text not null default 'public' check (profile_visibility in ('public', 'private')),
  language text not null default 'tr' check (language in ('tr', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 3. quiz_categories
-- ============================================================================
create table if not exists public.quiz_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  group_type text not null default 'general_knowledge' check (group_type in ('general_knowledge', 'logic', 'memory')),
  icon text not null default 'Brain',
  color text not null default '#7c3aed',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quiz_categories_group_active_idx on public.quiz_categories (group_type, is_active, sort_order);

create trigger trg_quiz_categories_updated_at
  before update on public.quiz_categories
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 4. questions (Answer key protected via RLS — never directly readable by players)
-- ============================================================================
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.quiz_categories(id) on delete cascade,
  question_text text not null,
  options jsonb not null,
  correct_option_index smallint not null check (correct_option_index between 0 and 3),
  explanation text not null default '',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  time_limit_seconds smallint not null default 20 check (time_limit_seconds between 5 and 120),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_options_array check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4)
);

create index if not exists questions_category_id_idx on public.questions (category_id);
create index if not exists questions_category_active_idx on public.questions (category_id, is_active);
create index if not exists questions_created_by_idx on public.questions (created_by);

create trigger trg_questions_updated_at
  before update on public.questions
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 5. daily_challenges
-- ============================================================================
create table if not exists public.daily_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_date date not null unique,
  title text not null,
  description text not null default '',
  question_ids uuid[] not null default '{}',
  bonus_xp integer not null default 150 check (bonus_xp between 0 and 2000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists daily_challenges_date_idx on public.daily_challenges (challenge_date desc);
create index if not exists daily_challenges_created_by_idx on public.daily_challenges (created_by);

create trigger trg_daily_challenges_updated_at
  before update on public.daily_challenges
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. quiz_sessions
-- ============================================================================
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in (
    'general_knowledge', 'quick_quiz', 'daily_challenge', 'endless',
    'logic', 'memory', 'multiplayer'
  )),
  sub_mode text not null default 'standard',
  category_id uuid references public.quiz_categories(id) on delete set null,
  daily_challenge_id uuid references public.daily_challenges(id) on delete set null,
  question_ids uuid[] not null default '{}',
  current_index integer not null default 0 check (current_index >= 0),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'abandoned')),
  total_questions integer not null default 0 check (total_questions >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  current_combo integer not null default 0 check (current_combo >= 0),
  max_combo integer not null default 0 check (max_combo >= 0),
  score integer not null default 0 check (score >= 0),
  xp_earned integer not null default 0 check (xp_earned >= 0),
  avg_response_ms integer not null default 0 check (avg_response_ms >= 0),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  diminishing_factor numeric(4,2) not null default 1.00,
  metadata jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quiz_sessions_user_id_idx on public.quiz_sessions (user_id, created_at desc);
create index if not exists quiz_sessions_category_id_idx on public.quiz_sessions (category_id);
create index if not exists quiz_sessions_daily_challenge_id_idx on public.quiz_sessions (daily_challenge_id);
create index if not exists quiz_sessions_status_completed_idx on public.quiz_sessions (status, completed_at desc);
create index if not exists quiz_sessions_user_mode_created_idx on public.quiz_sessions (user_id, mode, category_id, created_at desc);

create trigger trg_quiz_sessions_updated_at
  before update on public.quiz_sessions
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 7. quiz_answers
-- ============================================================================
create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option_index smallint not null check (selected_option_index between -1 and 3),
  is_correct boolean not null,
  response_time_ms integer not null check (response_time_ms >= 0),
  points_earned integer not null default 0 check (points_earned >= 0),
  combo_at_answer integer not null default 0 check (combo_at_answer >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, question_id)
);

create index if not exists quiz_answers_session_id_idx on public.quiz_answers (session_id);
create index if not exists quiz_answers_user_id_idx on public.quiz_answers (user_id, created_at desc);
create index if not exists quiz_answers_question_id_idx on public.quiz_answers (question_id);

create trigger trg_quiz_answers_updated_at
  before update on public.quiz_answers
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 8. user_statistics
-- ============================================================================
create table if not exists public.user_statistics (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  total_games_played integer not null default 0 check (total_games_played >= 0),
  total_questions_answered integer not null default 0 check (total_questions_answered >= 0),
  total_correct_answers integer not null default 0 check (total_correct_answers >= 0),
  total_wrong_answers integer not null default 0 check (total_wrong_answers >= 0),
  accuracy_rate numeric(5,2) not null default 0 check (accuracy_rate between 0 and 100),
  avg_response_ms integer not null default 0 check (avg_response_ms >= 0),
  highest_score integer not null default 0 check (highest_score >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  best_category_id uuid references public.quiz_categories(id) on delete set null,
  category_stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_statistics_best_category_idx on public.user_statistics (best_category_id);

create trigger trg_user_statistics_updated_at
  before update on public.user_statistics
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 9. user_xp
-- ============================================================================
create table if not exists public.user_xp (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount >= 0),
  source_type text not null check (source_type in ('quiz', 'logic', 'memory', 'daily_challenge', 'daily_task', 'achievement', 'multiplayer', 'streak_bonus')),
  source_id uuid,
  level_before integer not null default 1,
  level_after integer not null default 1,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_xp_user_created_idx on public.user_xp (user_id, created_at desc);

create trigger trg_user_xp_updated_at
  before update on public.user_xp
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 10. achievements
-- ============================================================================
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  icon text not null default 'Trophy',
  category text not null default 'general',
  xp_reward integer not null default 100 check (xp_reward >= 0),
  condition_type text not null,
  condition_value integer not null default 1,
  badge_tier text not null default 'bronze' check (badge_tier in ('bronze', 'silver', 'gold', 'platinum', 'diamond')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_achievements_updated_at
  before update on public.achievements
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 11. user_achievements
-- ============================================================================
create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create index if not exists user_achievements_user_id_idx on public.user_achievements (user_id);
create index if not exists user_achievements_achievement_id_idx on public.user_achievements (achievement_id);

create trigger trg_user_achievements_updated_at
  before update on public.user_achievements
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 12. daily_challenge_results
-- ============================================================================
create table if not exists public.daily_challenge_results (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.daily_challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid references public.quiz_sessions(id) on delete set null,
  score integer not null default 0 check (score >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  total_questions integer not null default 0 check (total_questions >= 0),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (challenge_id, user_id)
);

create index if not exists daily_challenge_results_challenge_score_idx on public.daily_challenge_results (challenge_id, score desc, duration_seconds asc);
create index if not exists daily_challenge_results_user_id_idx on public.daily_challenge_results (user_id);
create index if not exists daily_challenge_results_session_id_idx on public.daily_challenge_results (session_id);

create trigger trg_daily_challenge_results_updated_at
  before update on public.daily_challenge_results
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 13. daily_tasks
-- ============================================================================
create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  task_type text not null check (task_type in ('games_played', 'correct_answers', 'high_accuracy_game', 'daily_challenge', 'logic_or_memory', 'combo_streak')),
  target_count integer not null check (target_count > 0),
  xp_reward integer not null default 50 check (xp_reward >= 0),
  period text not null default 'daily' check (period in ('daily', 'weekly')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_daily_tasks_updated_at
  before update on public.daily_tasks
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 14. user_daily_tasks
-- ============================================================================
create table if not exists public.user_daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid not null references public.daily_tasks(id) on delete cascade,
  period_key text not null,
  progress integer not null default 0 check (progress >= 0),
  is_completed boolean not null default false,
  completed_at timestamptz,
  xp_claimed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, task_id, period_key)
);

create index if not exists user_daily_tasks_user_period_idx on public.user_daily_tasks (user_id, period_key);
create index if not exists user_daily_tasks_task_id_idx on public.user_daily_tasks (task_id);

create trigger trg_user_daily_tasks_updated_at
  before update on public.user_daily_tasks
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 15. friendships
-- ============================================================================
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);

create index if not exists friendships_requester_idx on public.friendships (requester_id, status);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id, status);

create trigger trg_friendships_updated_at
  before update on public.friendships
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 16. multiplayer_rooms
-- ============================================================================
create table if not exists public.multiplayer_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  host_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.quiz_categories(id) on delete set null,
  question_ids uuid[] not null default '{}',
  question_count smallint not null default 10 check (question_count between 5 and 20),
  time_per_question smallint not null default 15 check (time_per_question between 5 and 60),
  status text not null default 'waiting' check (status in ('waiting', 'in_progress', 'completed', 'cancelled')),
  current_question_index integer not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists multiplayer_rooms_host_id_idx on public.multiplayer_rooms (host_id);
create index if not exists multiplayer_rooms_category_id_idx on public.multiplayer_rooms (category_id);
create index if not exists multiplayer_rooms_code_status_idx on public.multiplayer_rooms (room_code, status);

create trigger trg_multiplayer_rooms_updated_at
  before update on public.multiplayer_rooms
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 17. multiplayer_participants & multiplayer_answers
-- ============================================================================
create table if not exists public.multiplayer_participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.multiplayer_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_ready boolean not null default false,
  score integer not null default 0 check (score >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  current_combo integer not null default 0 check (current_combo >= 0),
  answered_count integer not null default 0 check (answered_count >= 0),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create index if not exists multiplayer_participants_room_id_idx on public.multiplayer_participants (room_id);
create index if not exists multiplayer_participants_user_id_idx on public.multiplayer_participants (user_id);

create trigger trg_multiplayer_participants_updated_at
  before update on public.multiplayer_participants
  for each row execute function public.handle_updated_at();

create table if not exists public.multiplayer_answers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.multiplayer_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option_index smallint not null check (selected_option_index between -1 and 3),
  is_correct boolean not null,
  response_time_ms integer not null check (response_time_ms >= 0),
  points_earned integer not null default 0 check (points_earned >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, user_id, question_id)
);

create index if not exists multiplayer_answers_room_user_idx on public.multiplayer_answers (room_id, user_id);
create index if not exists multiplayer_answers_question_id_idx on public.multiplayer_answers (question_id);

create trigger trg_multiplayer_answers_updated_at
  before update on public.multiplayer_answers
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 18. leaderboard_snapshots
-- ============================================================================
create table if not exists public.leaderboard_snapshots (
  id uuid primary key default gen_random_uuid(),
  period text not null check (period in ('daily', 'weekly', 'all_time', 'category')),
  period_key text not null,
  category_id uuid references public.quiz_categories(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rank integer not null check (rank >= 1),
  score integer not null default 0 check (score >= 0),
  xp integer not null default 0 check (xp >= 0),
  accuracy_rate numeric(5,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leaderboard_snapshots_period_rank_idx on public.leaderboard_snapshots (period, period_key, rank);
create index if not exists leaderboard_snapshots_user_id_idx on public.leaderboard_snapshots (user_id);
create index if not exists leaderboard_snapshots_category_id_idx on public.leaderboard_snapshots (category_id);

create trigger trg_leaderboard_snapshots_updated_at
  before update on public.leaderboard_snapshots
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 19. Moderation: question_reports & user_complaints (for Admin Panel)
-- ============================================================================
create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 120),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists question_reports_question_id_idx on public.question_reports (question_id);
create index if not exists question_reports_reporter_id_idx on public.question_reports (reporter_id);
create index if not exists question_reports_status_idx on public.question_reports (status, created_at desc);

create trigger trg_question_reports_updated_at
  before update on public.question_reports
  for each row execute function public.handle_updated_at();

create table if not exists public.user_complaints (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 120),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_complaints_reporter_id_idx on public.user_complaints (reporter_id);
create index if not exists user_complaints_reported_user_id_idx on public.user_complaints (reported_user_id);
create index if not exists user_complaints_status_idx on public.user_complaints (status, created_at desc);

create trigger trg_user_complaints_updated_at
  before update on public.user_complaints
  for each row execute function public.handle_updated_at();

-- Enable Supabase Realtime for multiplayer tables
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'multiplayer_rooms'
  ) then
    alter publication supabase_realtime add table public.multiplayer_rooms;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'multiplayer_participants'
  ) then
    alter publication supabase_realtime add table public.multiplayer_participants;
  end if;
end;
$$;
