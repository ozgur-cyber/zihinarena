import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Flame, Medal, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { LeaderboardEntry, QuizCategory } from '../lib/types';
import { useAuthStore } from '../stores/useAuthStore';
import { formatNumber } from '../lib/scoring';
import { Avatar, Badge, EmptyState, Skeleton } from '../components/ui/Primitives';

type Period = 'all_time' | 'weekly' | 'daily';

export function LeaderboardPage() {
  const { user } = useAuthStore();
  const [period, setPeriod] = useState<Period>('all_time');
  const [categorySlug, setCategorySlug] = useState<string>('all');
  const [categories, setCategories] = useState<QuizCategory[]>([]);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<LeaderboardEntry | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('quiz_categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => setCategories((data as QuizCategory[]) || []));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    supabase
      .rpc('get_leaderboard', {
        p_period: period,
        p_category_slug: categorySlug === 'all' ? null : categorySlug,
        p_limit: 50,
      })
      .then(({ data }) => {
        if (!active) return;
        setEntries((data?.entries as LeaderboardEntry[]) || []);
        setMyRank((data?.my_rank as LeaderboardEntry | null) ?? null);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, categorySlug]);

  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <Trophy className="w-7 h-7 text-amber-400" />
            Liderlik Tablosu
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Günlük, haftalık, genel ve kategori bazlı doğrulanmış sıralamalar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            {(
              [
                { id: 'all_time', label: 'Genel' },
                { id: 'weekly', label: 'Haftalık' },
                { id: 'daily', label: 'Günlük' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  period === p.id
                    ? 'bg-violet-600 text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <select
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            aria-label="Kategori filtresi"
            className="za-input w-auto min-w-[180px] py-2 text-xs font-semibold"
          >
            <option value="all">Tüm Kategoriler</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* My Current Position Banner */}
      {myRank && (
        <div className="za-card p-4 border-violet-500/35 bg-violet-500/8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Badge variant="violet">Senin Sıran: #{myRank.rank}</Badge>
            <span className="text-sm font-bold">{myRank.display_name}</span>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-num">
            <span><strong>{formatNumber(myRank.score)}</strong> puan</span>
            <span className="text-violet-400"><strong>{formatNumber(myRank.xp)}</strong> XP</span>
            <span>%{Math.round(Number(myRank.accuracy_rate || 0))} doğruluk</span>
          </div>
        </div>
      )}

      {/* Top 3 Podium */}
      {!loading && topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => {
            const podiumAccent =
              idx === 0
                ? 'border-amber-400/45 bg-gradient-to-b from-amber-500/12 to-transparent'
                : idx === 1
                  ? 'border-slate-400/35 bg-gradient-to-b from-slate-400/10 to-transparent'
                  : 'border-orange-500/35 bg-gradient-to-b from-orange-500/10 to-transparent';

            return (
              <Link
                key={entry.user_id}
                to={`/profile/${entry.username}`}
                className={`za-card-interactive p-5 text-center space-y-3 ${podiumAccent}`}
              >
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  {idx === 0 ? (
                    <Crown className="w-5 h-5 text-amber-400" />
                  ) : (
                    <Medal className={`w-5 h-5 ${idx === 1 ? 'text-slate-300' : 'text-orange-400'}`} />
                  )}
                  <span>#{entry.rank}</span>
                </div>
                <Avatar url={entry.avatar_url} name={entry.display_name} size="lg" className="mx-auto" />
                <div>
                  <p className="font-bold text-base truncate">{entry.display_name}</p>
                  <p className="text-xs text-[var(--text-muted)]">@{entry.username} · Sv.{entry.level}</p>
                </div>
                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-around text-xs font-mono-num">
                  <div>
                    <p className="text-[var(--text-muted)]">Puan</p>
                    <p className="font-bold text-sm text-violet-400">{formatNumber(entry.score)}</p>
                  </div>
                  <div>
                    <p className="text-[var(--text-muted)]">Doğruluk</p>
                    <p className="font-bold text-sm">%{Math.round(Number(entry.accuracy_rate || 0))}</p>
                  </div>
                  <div>
                    <p className="text-[var(--text-muted)]">Seri</p>
                    <p className="font-bold text-sm text-amber-400">{entry.current_streak}g</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Full Rankings Table */}
      <div className="za-card overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon="Trophy"
              title="Bu dönem için henüz skor kaydı yok"
              description="İlk oyunu oynayıp bu sıralamada 1. sırayı alabilirsin!"
              action={
                <Link to="/games" className="za-btn-primary px-5 py-2.5 text-sm inline-block">
                  Oyun Oyna
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-3.5 px-4">Sıra</th>
                  <th className="py-3.5 px-4">Oyuncu</th>
                  <th className="py-3.5 px-4 text-right">Puan</th>
                  <th className="py-3.5 px-4 text-right hidden sm:table-cell">XP</th>
                  <th className="py-3.5 px-4 text-right hidden md:table-cell">Doğruluk</th>
                  <th className="py-3.5 px-4 text-right hidden sm:table-cell">Seri</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {entries.map((e) => {
                  const isMe = e.user_id === user?.id;
                  return (
                    <tr
                      key={e.user_id}
                      className={`hover:bg-[var(--bg-surface-elevated)]/60 transition-colors ${
                        isMe ? 'bg-violet-500/10' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono-num font-bold">#{e.rank}</td>
                      <td className="py-3 px-4">
                        <Link to={`/profile/${e.username}`} className="flex items-center gap-3 min-w-0">
                          <Avatar url={e.avatar_url} name={e.display_name} size="sm" />
                          <div className="min-w-0">
                            <p className="font-bold truncate">
                              {e.display_name} {isMe && <span className="text-violet-400 text-xs">(Sen)</span>}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              @{e.username} · Sv.{e.level}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-violet-400">
                        {formatNumber(e.score)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-[var(--text-secondary)] hidden sm:table-cell">
                        {formatNumber(e.xp)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num hidden md:table-cell">
                        %{Math.round(Number(e.accuracy_rate || 0))}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num hidden sm:table-cell">
                        <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                          <Flame className="w-3.5 h-3.5 fill-amber-400" />
                          {e.current_streak}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
