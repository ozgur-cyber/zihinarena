import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Play,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { DailyChallengeInfo } from '../lib/types';
import { useAuthStore } from '../stores/useAuthStore';
import { formatDuration, formatNumber } from '../lib/scoring';
import { Avatar, Badge, EmptyState, Skeleton } from '../components/ui/Primitives';

export function DailyChallengePage() {
  const { user } = useAuthStore();
  const [info, setInfo] = useState<DailyChallengeInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [countdown, setCountdown] = useState('');

  useEffect(() => {
    supabase.rpc('get_today_daily_challenge').then(({ data }) => {
      setInfo((data as DailyChallengeInfo | null) ?? null);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const diff = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      setCountdown(`${h}:${m}:${s}`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-52" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (!info) {
    return (
      <EmptyState
        icon="Calendar"
        title="Günlük Meydan Okuma Bulunamadı"
        description="Bugünün soruları henüz hazırlanmadı. Lütfen daha sonra tekrar kontrol et."
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="za-card p-6 sm:p-8 relative overflow-hidden space-y-5">
        <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="amber">
              <CalendarCheck2 className="w-3.5 h-3.5" /> {info.challenge_date}
            </Badge>
            <Badge variant="violet">
              <Sparkles className="w-3.5 h-3.5" /> +{info.bonus_xp} Bonus XP
            </Badge>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-[var(--text-secondary)] px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)]">
            <Clock className="w-3.5 h-3.5 text-violet-400" />
            Yenilenmeye: {countdown}
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold">{info.title}</h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)]">{info.description}</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)]">Soru Sayısı</p>
            <p className="text-xl font-bold font-mono-num mt-0.5">{info.question_count}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> Katılımcı
            </p>
            <p className="text-xl font-bold font-mono-num mt-0.5">{formatNumber(info.participant_count)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)]">Bonus Ödül</p>
            <p className="text-xl font-bold font-mono-num mt-0.5 text-violet-400">+{info.bonus_xp} XP</p>
          </div>
        </div>

        {info.my_result ? (
          <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
              <div>
                <p className="font-bold text-sm text-emerald-600 dark:text-emerald-300">
                  Bugünün Meydan Okumasını Tamamladın!
                </p>
                <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                  Skor: {formatNumber(info.my_result.score)} · {info.my_result.correct_count}/{info.my_result.total_questions} doğru · {formatDuration(info.my_result.duration_seconds)}
                </p>
              </div>
            </div>
            <Badge variant="emerald">Tamamlandı</Badge>
          </div>
        ) : user ? (
          <Link
            to="/play?mode=daily_challenge"
            className="za-btn-primary w-full sm:w-auto px-7 py-3.5 text-sm inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4.5 h-4.5 fill-current" />
            Günlük Meydan Okumayı Başlat
          </Link>
        ) : (
          <Link
            to="/auth"
            className="za-btn-primary w-full sm:w-auto px-7 py-3.5 text-sm inline-flex items-center justify-center gap-2"
          >
            Katılmak İçin Giriş Yap
          </Link>
        )}
      </div>

      {/* Today's Leaderboard */}
      <div className="za-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            Günün Sıralaması
          </h2>
          <Badge variant="default">İlk 20 Oyuncu</Badge>
        </div>

        {info.leaderboard.length === 0 ? (
          <EmptyState
            icon="Trophy"
            title="İlk Sırayı Sen Al!"
            description="Bugünün meydan okumasını henüz tamamlayan olmadı. İlk skoru kaydeden sen ol."
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {info.leaderboard.map((row) => (
              <Link
                key={row.user_id}
                to={`/profile/${row.username}`}
                className="py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-surface-elevated)]/50 px-2 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg font-mono-num text-xs font-bold flex items-center justify-center shrink-0 ${
                      row.rank === 1
                        ? 'bg-amber-500/20 text-amber-400'
                        : row.rank === 2
                          ? 'bg-slate-400/20 text-slate-300'
                          : row.rank === 3
                            ? 'bg-orange-500/20 text-orange-400'
                            : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    #{row.rank}
                  </span>
                  <Avatar url={row.avatar_url} name={row.display_name} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{row.display_name}</p>
                    <p className="text-xs text-[var(--text-muted)]">@{row.username} · Sv.{row.level}</p>
                  </div>
                </div>

                <div className="text-right font-mono-num shrink-0">
                  <p className="text-sm font-bold text-violet-400">{formatNumber(row.score)} p</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {row.correct_count}/{row.total_questions} · {formatDuration(row.duration_seconds)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
