export type UserRole = 'user' | 'admin';
export type ThemeMode = 'dark' | 'light';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type GameMode =
  | 'general_knowledge'
  | 'quick_quiz'
  | 'daily_challenge'
  | 'endless'
  | 'logic'
  | 'memory'
  | 'multiplayer';

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  role: UserRole;
  is_public: boolean;
  level: number;
  total_xp: number;
  total_score: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  theme: ThemeMode;
  sound_enabled: boolean;
  notifications_enabled: boolean;
  keyboard_shortcuts: boolean;
  profile_visibility: 'public' | 'private';
  language: 'tr' | 'en';
  created_at: string;
  updated_at: string;
}

export interface QuizCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  group_type: 'general_knowledge' | 'logic' | 'memory';
  icon: string;
  color: string;
  is_active: boolean;
  sort_order: number;
}

export interface SanitizedQuestion {
  id: string;
  category_id?: string;
  category_name: string;
  category_slug?: string;
  question_text: string;
  options: string[];
  difficulty: Difficulty;
  time_limit_seconds: number;
}

export interface AdminQuestion extends SanitizedQuestion {
  category_id: string;
  correct_option_index: number;
  explanation: string;
  is_active: boolean;
  created_at: string;
}

export interface QuizSessionRecord {
  id: string;
  user_id: string;
  mode: GameMode;
  sub_mode: string;
  category_id: string | null;
  status: 'in_progress' | 'completed' | 'abandoned';
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  max_combo: number;
  score: number;
  xp_earned: number;
  avg_response_ms: number;
  duration_seconds: number;
  diminishing_factor: number;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  quiz_categories?: { name: string; slug: string; color: string } | null;
}

export interface CategoryStatEntry {
  played: number;
  correct: number;
  total: number;
  score: number;
}

export interface UserStatistics {
  user_id: string;
  total_games_played: number;
  total_questions_answered: number;
  total_correct_answers: number;
  total_wrong_answers: number;
  accuracy_rate: number;
  avg_response_ms: number;
  highest_score: number;
  longest_streak: number;
  best_category_id: string | null;
  category_stats: Record<string, CategoryStatEntry>;
}

export interface UserXpLog {
  id: string;
  user_id: string;
  amount: number;
  source_type: string;
  level_before: number;
  level_after: number;
  description: string;
  created_at: string;
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  xp_reward: number;
  condition_type: string;
  condition_value: number;
  badge_tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
}

export interface UserAchievement {
  id: string;
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
  achievements?: Achievement;
}

export interface DailyTask {
  id: string;
  code: string;
  title: string;
  description: string;
  task_type: string;
  target_count: number;
  xp_reward: number;
  period: 'daily' | 'weekly';
  is_active: boolean;
}

export interface UserDailyTask {
  id: string;
  task_id: string;
  period_key: string;
  progress: number;
  is_completed: boolean;
  completed_at: string | null;
}

export interface ProgressionResult {
  level_before: number;
  level_after: number;
  total_xp: number;
  total_score: number;
  current_streak: number;
  streak_bonus_xp: number;
  extra_xp: number;
  completed_tasks: { id: string; title: string; xp_reward: number }[];
  unlocked_achievements: {
    id: string;
    code: string;
    title: string;
    badge_tier: string;
    xp_reward: number;
  }[];
}

export interface CompletedGameSummary {
  session_id?: string;
  score: number;
  xp_earned: number;
  correct_count: number;
  wrong_count: number;
  total_questions: number;
  accuracy_rate: number;
  max_combo: number;
  avg_response_ms?: number;
  duration_seconds: number;
  diminishing_factor?: number;
  progression?: ProgressionResult;
  is_guest?: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  score: number;
  xp: number;
  current_streak: number;
  accuracy_rate: number;
  games_played: number;
}

export interface DailyChallengeInfo {
  id: string;
  challenge_date: string;
  title: string;
  description: string;
  question_count: number;
  bonus_xp: number;
  participant_count: number;
  my_result: {
    score: number;
    correct_count: number;
    total_questions: number;
    duration_seconds: number;
    completed_at: string;
  } | null;
  leaderboard: {
    rank: number;
    user_id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    level: number;
    score: number;
    correct_count: number;
    total_questions: number;
    duration_seconds: number;
  }[];
}

export interface FriendshipRecord {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  created_at: string;
  requester?: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url' | 'level' | 'total_score' | 'current_streak'>;
  addressee?: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url' | 'level' | 'total_score' | 'current_streak'>;
}

export interface MultiplayerRoom {
  id: string;
  room_code: string;
  host_id: string;
  category_id: string | null;
  question_count: number;
  time_per_question: number;
  status: 'waiting' | 'in_progress' | 'completed' | 'cancelled';
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface MultiplayerParticipant {
  id: string;
  room_id: string;
  user_id: string;
  is_ready: boolean;
  score: number;
  correct_count: number;
  current_combo: number;
  answered_count: number;
  finished_at: string | null;
  profiles?: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url' | 'level'>;
}
