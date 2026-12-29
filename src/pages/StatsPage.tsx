import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  LogIn,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { QuizCategory, QuizSessionRecord, UserXpLog } from '../lib/types';
import { useAuthStore } from '../stores/useAuthStore';
import { formatNumber, MODE_LABELS, SUB_MODE_LABELS } from '../lib/scoring';
import { Badge, EmptyState, ProgressBar, Skeleton } from '../components/ui/Primitives';

type TimeRange = 'daily' | 'weekly' | 'monthly';

export function StatsPage() {
  const { user, profile, statistics } = useAuthStore();
  const [range, setRange] = useState<TimeRange>('daily');
  const [sessions, setSessions] = useState<QuizSessionRecord[]>([]);
  const [xpLogs, setXpLogs] = useState<UserXpLog[]>([]);
  const [categories, setCategories] = useState<QuizCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      setLoading(true);
      const [sessRes, xpRes, catRes] = await Promise.all([
        supabase
          .from('quiz_sessions')
          .select('*, quiz_categories(name, slug, color)')
          .eq('user_id', user.id)
          .eq('status', 'completed')
          .order('completed_at', { ascending: false })
          .limit(200),
        supabase
          .from('user_xp')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(250),
        supabase.from('quiz_categories').select('*').order('sort_order'),
      ]);

      if (!active) return;
      setSessions((sessRes.data as QuizSessionRecord[]) || []);
      setXpLogs((xpRes.data as UserXpLog[]) || []);
      setCategories((catRes.data as QuizCategory[]) || []);
      setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [user]);

  const progressionChart = useMemo(() => {
    const now = new Date();
    if (range === 'daily') {
      const buckets: Record<string, { label: string; score: number; xp: number; games: number }> = {};
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        buckets[key] = {
          label: `${d.getDate()}/${d.getMonth() + 1}`,
          score: 0,
          xp: 0,
          games: 0,
        };
      }
      sessions.forEach((s) => {
        const k = (s.completed_at || s.created_at).slice(0, 10);
        if (buckets[k]) {
          buckets[k].score += s.score;
          buckets[k].games += 1;
        }
      });
      xpLogs.forEach((x) => {
        const k = x.created_at.slice(0, 10);
        if (buckets[k]) buckets[k].xp += x.amount;
      });
      return Object.values(buckets);
    }

    if (range === 'weekly') {
      const weeks = Array.from({ length: 6 }, (_, i) => {
        const end = new Date(now);
        end.setDate(now.getDate() - (5 - i) * 7);
        const start = new Date(end);
        start.setDate(end.getDate() - 6);
        return {
          start: start.getTime(),
          end: end.getTime(),
          label: `H${i + 1}`,
          score: 0,
          xp: 0,
          games: 0,
        };
      });
      sessions.forEach((s) => {
        const ts = new Date(s.completed_at || s.created_at).getTime();
        const found = weeks.find((w) => ts >= w.start && ts <= w.end + 86400000);
        if (found) {
          found.score += s.score;
          found.games += 1;
        }
      });
      xpLogs.forEach((x) => {
        const ts = new Date(x.created_at).getTime();
        const found = weeks.find((w) => ts >= w.start && ts <= w.end + 86400000);
        if (found) found.xp += x.amount;
      });
      return weeks;
    }

    // Monthly (last 6 months)
    const months: { key: string; label: string; score: number; xp: number; games: number }[] = [];
    const monthNames = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({ key, label: monthNames[d.getMonth()], score: 0, xp: 0, games: 0 });
    }
    sessions.forEach((s) => {
      const k = (s.completed_at || s.created_at).slice(0, 7);
      const found = months.find((m) => m.key === k);
      if (found) {
        found.score += s.score;
        found.games += 1;
      }
    });
    xpLogs.forEach((x) => {
      const k = x.created_at.slice(0, 7);
      const found = months.find((m) => m.key === k);
      if (found) found.xp += x.amount;
    });
    return months;
  }, [range, sessions, xpLogs]);

  const categoryPerformance = useMemo(() => {
    const raw = statistics?.category_stats || {};
    return Object.entries(raw)
      .map(([catId, entry]) => {
        const cat = categories.find((c) => c.id === catId);
        const acc = entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0;
        return {
          id: catId,
          name: cat?.name || 'Kategori',
          color: cat?.color || '#7c3aed',
          played: entry.played,
          correct: entry.correct,
          total: entry.total,
          score: entry.score,
          accuracy: acc,
        };
      })
      .sort((a, b) => b.accuracy - a.accuracy || b.score - a.score);
  }, [statistics, categories]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon="BarChart3"
          title="Kişisel İstatistiklerin İçin Giriş Yap"
          description="Günlük/haftalık/aylık gelişim grafiklerin, kategori başarıların ve XP geçmişin hesabında güvenle saklanır."
          action={
            <Link to="/auth" className="za-btn-primary px-6 py-3 text-sm inline-flex items-center gap-2">
              <LogIn className="w-4 h-4" /> Giriş Yap
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <BarChart3 className="w-7 h-7 text-violet-400" />
            Performans & İstatistik Analizi
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Gerçek oyun oturumların ve XP kayıtlarından oluşturulan kişisel gelişim raporun.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] self-start">
          {(
            [
              { id: 'daily', label: 'Günlük' },
              { id: 'weekly', label: 'Haftalık' },
              { id: 'monthly', label: 'Aylık' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                range === r.id ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="za-card p-4">
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <Gamepad2 className="w-4 h-4 text-violet-400" /> Toplam Oyun
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">{formatNumber(statistics?.total_games_played)}</p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
            {formatNumber(statistics?.total_questions_answered)} soru yanıtlandı
          </p>
        </div>

        <div className="za-card p-4">
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <Target className="w-4 h-4 text-emerald-400" /> Genel Doğruluk
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">
            %{Math.round(Number(statistics?.accuracy_rate || 0))}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-num flex items-center gap-2">
            <span className="text-emerald-400 inline-flex items-center gap-0.5">
              <CheckCircle2 className="w-3 h-3" /> {formatNumber(statistics?.total_correct_answers)}
            </span>
            <span className="text-rose-400 inline-flex items-center gap-0.5">
              <XCircle className="w-3 h-3" /> {formatNumber(statistics?.total_wrong_answers)}
            </span>
          </p>
        </div>

        <div className="za-card p-4">
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-sky-400" /> Ort. Cevap Süresi
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">
            {statistics?.avg_response_ms ? `${(statistics.avg_response_ms / 1000).toFixed(1)} sn` : '—'}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">Soru başına ortalama</p>
        </div>

        <div className="za-card p-4">
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-400" /> En Yüksek Skor & Seri
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">{formatNumber(statistics?.highest_score)}</p>
          <p className="text-[11px] text-amber-400 font-mono-num inline-flex items-center gap-1">
            <Flame className="w-3 h-3 fill-amber-400" /> En uzun seri: {profile?.longest_streak || 0} gün
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="za-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">XP Gelişim Grafiği</h2>
            <Badge variant="violet">Seviye {profile?.level || 1}</Badge>
          </div>
          {loading ? (
            <Skeleton className="h-60" />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={progressionChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="statsXpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="xp" name="XP" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#statsXpGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="za-card p-5 space-y-4">
          <h2 className="text-base font-bold">Kategori Başarı Oranları (%)</h2>
          {loading ? (
            <Skeleton className="h-60" />
          ) : categoryPerformance.length === 0 ? (
            <EmptyState
              icon="Target"
              title="Kategori verisi henüz oluşmadı"
              description="Farklı kategorilerde oyunlar oynadıkça doğruluk oranların burada karşılaştırılacak."
            />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryPerformance.slice(0, 8)} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [`%${val}`, 'Doğruluk']}
                  />
                  <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                    {categoryPerformance.slice(0, 8).map((c) => (
                      <Cell key={c.id} fill={c.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Category Detailed List + XP History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="za-card p-5 space-y-4">
          <h2 className="text-base font-bold">Kategori Detayları</h2>
          {categoryPerformance.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Henüz tamamlanan kategori yok.</p>
          ) : (
            <div className="space-y-3">
              {categoryPerformance.map((c) => (
                <div key={c.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{c.name}</span>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      %{c.accuracy} ({c.correct}/{c.total}) · {formatNumber(c.score)} p
                    </span>
                  </div>
                  <ProgressBar value={c.accuracy} heightClass="h-1.5" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="za-card p-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="w-4.5 h-4.5 text-violet-400" />
            XP & Seviye Geçmişi
          </h2>
          {xpLogs.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Henüz XP hareketi kaydedilmedi.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {xpLogs.slice(0, 20).map((x) => (
                <div
                  key={x.id}
                  className="p-3 rounded-xl bg-[var(--bg-surface-elevated)]/75 border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{x.description || x.source_type}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {new Date(x.created_at).toLocaleString('tr-TR')}
                      {x.level_after > x.level_before && (
                        <span className="ml-2 text-amber-400 font-bold">
                          Sv.{x.level_before} → Sv.{x.level_after}
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="font-mono-num font-bold text-violet-400 shrink-0">
                    +{x.amount} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Game History */}
      <div className="za-card p-5 space-y-4">
        <h2 className="text-base font-bold">Oyun Geçmişi ({sessions.length})</h2>
        {sessions.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">Henüz tamamlanmış oyun oturumu bulunmuyor.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Mod / Kategori</th>
                  <th className="py-2.5 px-3 text-right">Doğru</th>
                  <th className="py-2.5 px-3 text-right">Skor</th>
                  <th className="py-2.5 px-3 text-right">XP</th>
                  <th className="py-2.5 px-3 text-right">Tarih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {sessions.slice(0, 25).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3 font-semibold">
                      {s.quiz_categories?.name || SUB_MODE_LABELS[s.sub_mode] || MODE_LABELS[s.mode]}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {s.correct_count}/{s.total_questions}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                      {formatNumber(s.score)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-violet-400">
                      +{s.xp_earned}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">
                      {new Date(s.completed_at || s.created_at).toLocaleDateString('tr-TR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
