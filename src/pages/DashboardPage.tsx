import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  Brain,
  CalendarCheck2,
  CheckCircle2,
  Flame,
  Gamepad2,
  Infinity as InfinityIcon,
  Play,
  Sparkles,
  Swords,
  Target,
  Trophy,
  UserPlus,
  Zap,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type {
  DailyChallengeInfo,
  DailyTask,
  QuizCategory,
  QuizSessionRecord,
  UserAchievement,
  UserDailyTask,
  UserXpLog,
} from '../lib/types';
import { useAuthStore } from '../stores/useAuthStore';
import {
  formatNumber,
  getIsoWeekKey,
  getLevelProgress,
  getRankTitle,
  getTodayDateKey,
  MODE_LABELS,
  SUB_MODE_LABELS,
} from '../lib/scoring';
import {
  Avatar,
  Badge,
  DynamicIcon,
  EmptyState,
  ProgressBar,
  Skeleton,
} from '../components/ui/Primitives';

interface WeeklyChartPoint {
  label: string;
  xp: number;
  games: number;
}

export function DashboardPage() {
  const { user, profile, statistics, loading: authLoading } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallengeInfo | null>(null);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [userTasks, setUserTasks] = useState<Record<string, UserDailyTask>>({});
  const [recentSessions, setRecentSessions] = useState<QuizSessionRecord[]>([]);
  const [achievements, setAchievements] = useState<UserAchievement[]>([]);
  const [categories, setCategories] = useState<QuizCategory[]>([]);
  const [dailyXp, setDailyXp] = useState(0);
  const [globalRank, setGlobalRank] = useState<number | null>(null);
  const [weeklySeries, setWeeklySeries] = useState<WeeklyChartPoint[]>([]);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setLoading(true);
      try {
        const [dcRes, catRes] = await Promise.all([
          supabase.rpc('get_today_daily_challenge'),
          supabase.from('quiz_categories').select('*').eq('is_active', true).order('sort_order'),
        ]);

        if (!active) return;
        setDailyChallenge((dcRes.data as DailyChallengeInfo | null) ?? null);
        setCategories((catRes.data as QuizCategory[]) || []);

        if (!user) {
          setLoading(false);
          return;
        }

        const todayKey = getTodayDateKey();
        const weekKey = getIsoWeekKey();
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        const [tasksRes, uTasksRes, sessRes, achRes, xpRes, lbRes] = await Promise.all([
          supabase.from('daily_tasks').select('*').eq('is_active', true),
          supabase
            .from('user_daily_tasks')
            .select('*')
            .eq('user_id', user.id)
            .in('period_key', [todayKey, weekKey]),
          supabase
            .from('quiz_sessions')
            .select('*, quiz_categories(name, slug, color)')
            .eq('user_id', user.id)
            .eq('status', 'completed')
            .order('completed_at', { ascending: false })
            .limit(8),
          supabase
            .from('user_achievements')
            .select('*, achievements(*)')
            .eq('user_id', user.id)
            .order('unlocked_at', { ascending: false })
            .limit(6),
          supabase
            .from('user_xp')
            .select('*')
            .eq('user_id', user.id)
            .gte('created_at', sevenDaysAgo.toISOString())
            .order('created_at', { ascending: true }),
          supabase.rpc('get_leaderboard', { p_period: 'all_time', p_limit: 5 }),
        ]);

        if (!active) return;
        setTasks((tasksRes.data as DailyTask[]) || []);

        const uTaskMap: Record<string, UserDailyTask> = {};
        ((uTasksRes.data as UserDailyTask[]) || []).forEach((ut) => {
          uTaskMap[ut.task_id] = ut;
        });
        setUserTasks(uTaskMap);

        const sessions = (sessRes.data as QuizSessionRecord[]) || [];
        setRecentSessions(sessions);
        setAchievements((achRes.data as UserAchievement[]) || []);
        setGlobalRank(lbRes.data?.my_rank?.rank ?? null);

        // Compute real daily XP and 7-day chart series from user_xp + sessions
        const xpLogs = (xpRes.data as UserXpLog[]) || [];
        const dayBuckets: Record<string, { label: string; xp: number; games: number }> = {};
        const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          dayBuckets[key] = { label: dayNames[d.getDay()], xp: 0, games: 0 };
        }

        let todayTotalXp = 0;
        xpLogs.forEach((log) => {
          const key = log.created_at.slice(0, 10);
          if (dayBuckets[key]) dayBuckets[key].xp += log.amount;
          if (key === todayKey) todayTotalXp += log.amount;
        });
        sessions.forEach((s) => {
          const key = (s.completed_at || s.created_at).slice(0, 10);
          if (dayBuckets[key]) dayBuckets[key].games += 1;
        });

        setDailyXp(todayTotalXp);
        setWeeklySeries(Object.values(dayBuckets));
      } finally {
        if (active) setLoading(false);
      }
    };

    if (!authLoading) {
      void loadDashboard();
    }
    return () => {
      active = false;
    };
  }, [user, authLoading]);

  // Guest Welcome Experience (Real interactive hub, no fake stats!)
  if (!authLoading && !user) {
    const gkCats = categories.filter((c) => c.group_type === 'general_knowledge').slice(0, 6);
    const brainCats = categories.filter((c) => c.group_type !== 'general_knowledge').slice(0, 4);

    return (
      <div className="space-y-8">
        <section className="za-card p-6 sm:p-10 relative overflow-hidden">
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />
          <div className="absolute -left-16 -bottom-24 w-64 h-64 rounded-full bg-indigo-600/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl space-y-5">
            <Badge variant="violet">
              <Sparkles className="w-3.5 h-3.5" />
              Bilgi Yarışması · Mantık · Hafıza · 1v1 Arena
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-bold leading-[1.12]">
              Zihnini Her Gün Keskinleştir, Gerçek Rakiplerle Yarış.
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              ZihinArena; 10 kategoride genel kültür testleri, 6 analitik mantık oyunu, 5 hafıza
              egzersizi, günlük meydan okumalar ve gerçek zamanlı 1v1 düellolar sunan yeni nesil
              kişisel gelişim platformudur.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/auth?mode=register"
                className="za-btn-primary px-6 py-3.5 text-sm sm:text-base inline-flex items-center gap-2"
              >
                <UserPlus className="w-4.5 h-4.5" />
                Ücretsiz Hesap Oluştur
              </Link>
              <Link
                to="/play?mode=quick_quiz&sub=quick_10"
                className="za-btn-secondary px-6 py-3.5 text-sm sm:text-base inline-flex items-center gap-2"
              >
                <Play className="w-4.5 h-4.5" />
                Misafir Olarak Hemen Dene
              </Link>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: 'Gamepad2',
              title: '6 Farklı Oyun Modu',
              desc: 'Genel kültür, hızlı quiz, mantık, hafıza, günlük challenge ve sonsuz mod.',
              to: '/games',
            },
            {
              icon: 'Swords',
              title: 'Gerçek Zamanlı 1v1',
              desc: 'Oda kodu oluştur, arkadaşını davet et, sunucu doğrulamalı canlı düello yap.',
              to: '/arena',
            },
            {
              icon: 'Trophy',
              title: 'Adil Liderlik Tablosu',
              desc: 'Günlük, haftalık, genel ve kategori bazlı sıralamalarda zirveye tırman.',
              to: '/leaderboard',
            },
            {
              icon: 'Calendar',
              title: 'Günlük Meydan Okuma',
              desc: 'Her gün yenilenen özel 10 soruluk yarışmayla ekstra XP ve seri kazan.',
              to: '/daily',
            },
          ].map((item) => (
            <Link key={item.title} to={item.to} className="za-card-interactive p-5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
                <DynamicIcon name={item.icon} className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold">{item.title}</h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {item.desc}
              </p>
            </Link>
          ))}
        </section>

        {/* Instant Guest Tryouts */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Hemen Oynamaya Başla</h2>
            <Link to="/games" className="text-sm font-semibold text-violet-400 hover:underline inline-flex items-center gap-1">
              Tüm Modlar <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gkCats.map((cat) => (
              <Link
                key={cat.id}
                to={`/play?mode=general_knowledge&cat=${cat.slug}`}
                className="za-card-interactive p-4 flex items-center gap-3.5"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: cat.color }}
                >
                  <DynamicIcon name={cat.icon} className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm truncate">{cat.name}</p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{cat.description}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              </Link>
            ))}
          </div>

          {brainCats.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {brainCats.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/play?mode=${cat.group_type}&sub=${cat.slug}`}
                  className="za-card-interactive p-4 flex items-center gap-3"
                >
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    <DynamicIcon name={cat.icon} className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{cat.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {cat.group_type === 'logic' ? 'Mantık' : 'Hafıza'}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Authenticated Dashboard (100% Real Supabase Data)
  const levelProgress = profile ? getLevelProgress(profile.total_xp, profile.level) : null;
  const bestCategory = categories.find((c) => c.id === statistics?.best_category_id);
  const dailyOnlyTasks = tasks.filter((t) => t.period === 'daily');

  const recommendedGames = [
    {
      title: 'Hızlı 10 Soruluk Karma Quiz',
      desc: 'Tüm kategorilerden tempolu ısınma turu',
      to: '/play?mode=quick_quiz&sub=quick_10',
      icon: 'Zap',
      color: '#7c3aed',
    },
    {
      title: 'Sayı Dizileri & Örüntü',
      desc: 'Analitik zeka ve örüntü tanıma egzersizi',
      to: '/play?mode=logic&sub=sayi-dizileri',
      icon: 'Hash',
      color: '#4f46e5',
    },
    {
      title: 'Görsel Hafıza Matrisi',
      desc: 'Kısa süreli görsel belleğini güçlendir',
      to: '/play?mode=memory&sub=gorsel-hafiza',
      icon: 'Grid3x3',
      color: '#ec4899',
    },
    {
      title: 'Sonsuz Mod',
      desc: 'Hata yapana kadar kesintisiz bilgi maratonu',
      to: '/play?mode=endless',
      icon: 'Infinity',
      color: '#0ea5e9',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Greeting + Level Card */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="za-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <div className="flex items-center gap-4">
          <Avatar
            url={profile?.avatar_url}
            name={profile?.display_name || 'Oyuncu'}
            size="lg"
          />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold">
                Hoş geldin, {profile?.display_name || 'Yarışmacı'}
              </h1>
              <Badge variant="violet">
                Sv. {profile?.level || 1} · {getRankTitle(profile?.level || 1)}
              </Badge>
            </div>
            {levelProgress && (
              <div className="max-w-md space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono-num">
                  <span>{formatNumber(profile?.total_xp)} XP</span>
                  <span>Sonraki seviye için {formatNumber(levelProgress.neededForNext)} XP</span>
                </div>
                <ProgressBar value={levelProgress.percent} heightClass="h-2" />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/games" className="za-btn-primary px-4 py-2.5 text-sm inline-flex items-center gap-2">
            <Gamepad2 className="w-4 h-4" />
            Oyun Seç
          </Link>
          <Link to="/arena" className="za-btn-secondary px-4 py-2.5 text-sm inline-flex items-center gap-2">
            <Swords className="w-4 h-4 text-violet-400" />
            1v1 Düello
          </Link>
        </div>
      </motion.section>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <div className="za-card p-4">
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-400" /> Günlük Seri
              </p>
              <p className="text-2xl font-bold font-mono-num mt-1.5">
                {profile?.current_streak || 0} <span className="text-xs font-normal text-[var(--text-muted)]">gün</span>
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Rekor: {profile?.longest_streak || 0} gün
              </p>
            </div>

            <div className="za-card p-4">
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-violet-400" /> Toplam Puan
              </p>
              <p className="text-2xl font-bold font-mono-num mt-1.5">
                {formatNumber(profile?.total_score)}
              </p>
              <p className="text-[11px] text-violet-400 mt-0.5 font-mono-num">
                Bugün +{formatNumber(dailyXp)} XP
              </p>
            </div>

            <div className="za-card p-4">
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4 text-indigo-400" /> Oynanan Oyun
              </p>
              <p className="text-2xl font-bold font-mono-num mt-1.5">
                {formatNumber(statistics?.total_games_played)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono-num">
                {formatNumber(statistics?.total_questions_answered)} soru
              </p>
            </div>

            <div className="za-card p-4">
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Target className="w-4 h-4 text-emerald-400" /> Doğruluk
              </p>
              <p className="text-2xl font-bold font-mono-num mt-1.5">
                %{Math.round(Number(statistics?.accuracy_rate || 0))}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono-num">
                {formatNumber(statistics?.total_correct_answers)} doğru
              </p>
            </div>

            <div className="za-card p-4">
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" /> Genel Sıra
              </p>
              <p className="text-2xl font-bold font-mono-num mt-1.5">
                {globalRank ? `#${globalRank}` : '—'}
              </p>
              <Link to="/leaderboard" className="text-[11px] text-violet-400 hover:underline mt-0.5 inline-block">
                Sıralamayı gör
              </Link>
            </div>

            <div className="za-card p-4">
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-sky-400" /> En İyi Kategori
              </p>
              <p className="text-base font-bold truncate mt-2">
                {bestCategory ? bestCategory.name : 'Henüz yok'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {bestCategory ? 'En yüksek isabet' : '3+ soru yanıtla'}
              </p>
            </div>
          </>
        )}
      </section>

      {/* Main Split: Weekly Chart + Daily Challenge & Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Daily Challenge Banner */}
          <div className="za-card p-5 sm:p-6 relative overflow-hidden">
            <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-violet-600/18 blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Badge variant="amber">
                    <CalendarCheck2 className="w-3.5 h-3.5" /> Günlük Meydan Okuma
                  </Badge>
                  {dailyChallenge && (
                    <Badge variant="violet">+{dailyChallenge.bonus_xp} Bonus XP</Badge>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-bold">
                  {dailyChallenge?.title || 'Günün Özel Yarışması'}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  {dailyChallenge?.my_result
                    ? `Bugün tamamladın! Skor: ${formatNumber(dailyChallenge.my_result.score)} (${dailyChallenge.my_result.correct_count}/${dailyChallenge.my_result.total_questions} doğru)`
                    : dailyChallenge?.description || 'Her gün yenilenen 10 karma soruyla rakiplerinle yarış.'}
                </p>
              </div>

              {dailyChallenge?.my_result ? (
                <Link
                  to="/daily"
                  className="za-btn-secondary px-4 py-2.5 text-sm shrink-0 inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Sıralamayı Gör
                </Link>
              ) : (
                <Link
                  to="/play?mode=daily_challenge"
                  className="za-btn-primary px-5 py-2.5 text-sm shrink-0 inline-flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Hemen Katıl
                </Link>
              )}
            </div>
          </div>

          {/* Weekly XP & Progression Chart */}
          <div className="za-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base sm:text-lg font-bold">Haftalık Gelişim & XP Performansı</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Son 7 günde kazandığın gerçek XP grafiği
                </p>
              </div>
              <Link to="/stats" className="text-xs font-semibold text-violet-400 hover:underline inline-flex items-center gap-1">
                Detaylı Analiz <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <Skeleton className="h-56" />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklySeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="xpGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="label" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                      formatter={(val: number) => [`${val} XP`, 'Kazanılan XP']}
                    />
                    <Area
                      type="monotone"
                      dataKey="xp"
                      stroke="#8b5cf6"
                      strokeWidth={2.5}
                      fill="url(#xpGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Daily Recommendations */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold">Günlük Oyun Önerileri</h2>
              <Link to="/games" className="text-xs font-semibold text-violet-400 hover:underline">
                Tümünü gör
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {recommendedGames.map((g) => (
                <Link key={g.title} to={g.to} className="za-card-interactive p-4 flex items-center gap-3.5">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: g.color }}
                  >
                    <DynamicIcon name={g.icon} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">{g.title}</p>
                    <p className="text-xs text-[var(--text-secondary)] truncate">{g.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Daily Tasks, Recent Games, Achievements */}
        <div className="space-y-6">
          {/* Daily Tasks */}
          <div className="za-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
                Günlük Görevler
              </h2>
              <Badge variant="default">
                {dailyOnlyTasks.filter((t) => userTasks[t.id]?.is_completed).length}/{dailyOnlyTasks.length}
              </Badge>
            </div>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : (
              <div className="space-y-3">
                {dailyOnlyTasks.map((task) => {
                  const prog = userTasks[task.id]?.progress || 0;
                  const done = Boolean(userTasks[task.id]?.is_completed);
                  return (
                    <div
                      key={task.id}
                      className={`p-3 rounded-xl border ${
                        done
                          ? 'bg-emerald-500/8 border-emerald-500/30'
                          : 'bg-[var(--bg-surface-elevated)]/70 border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold">{task.title}</span>
                        <span className="font-mono-num text-violet-400 font-semibold">
                          +{task.xp_reward} XP
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-1 mb-1.5">
                        <span>{task.description}</span>
                        <span className="font-mono-num shrink-0 ml-2">
                          {prog}/{task.target_count}
                        </span>
                      </div>
                      <ProgressBar
                        value={prog}
                        max={task.target_count}
                        heightClass="h-1.5"
                        colorClass={done ? 'from-emerald-500 to-teal-400' : 'from-violet-500 to-indigo-500'}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Achievements Preview */}
          <div className="za-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Award className="w-4.5 h-4.5 text-amber-400" />
                Son Başarımlar
              </h2>
              <Link to="/profile" className="text-xs font-semibold text-violet-400 hover:underline">
                Tümü
              </Link>
            </div>
            {achievements.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Henüz açılmış başarım yok. İlk oyununu tamamlayarak rozet kazanmaya başla!
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {achievements.map((ua) => (
                  <div
                    key={ua.id}
                    className="p-2.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center gap-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                      <DynamicIcon name={ua.achievements?.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{ua.achievements?.title}</p>
                      <p className="text-[10px] text-[var(--text-muted)] uppercase">
                        {ua.achievements?.badge_tier}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Games */}
          <div className="za-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Son Oynanan Oyunlar</h2>
              <Link to="/stats" className="text-xs font-semibold text-violet-400 hover:underline">
                Geçmiş
              </Link>
            </div>

            {loading ? (
              <Skeleton className="h-32" />
            ) : recentSessions.length === 0 ? (
              <EmptyState
                icon="Infinity"
                title="Henüz oyun kaydı yok"
                description="İlk oyununu oynadığında skorların ve gelişimin burada anında listelenecek."
                action={
                  <Link to="/play?mode=quick_quiz&sub=quick_10" className="za-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5">
                    <InfinityIcon className="w-3.5 h-3.5" />
                    İlk Oyununu Oyna
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {recentSessions.slice(0, 5).map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-[var(--bg-surface-elevated)]/75 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {s.quiz_categories?.name || SUB_MODE_LABELS[s.sub_mode] || MODE_LABELS[s.mode]}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {s.correct_count}/{s.total_questions} doğru · {new Date(s.completed_at || s.created_at).toLocaleDateString('tr-TR')}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono-num">
                      <p className="text-xs font-bold">{formatNumber(s.score)} p</p>
                      <p className="text-[11px] text-violet-400">+{s.xp_earned} XP</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
