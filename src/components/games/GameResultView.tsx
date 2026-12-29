import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Flame,
  Home,
  Info,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  Trophy,
  UserPlus,
  Zap,
} from 'lucide-react';
import type { CompletedGameSummary } from '../../lib/types';
import { formatDuration, formatNumber } from '../../lib/scoring';
import { Badge } from '../ui/Primitives';

interface RecommendedLink {
  label: string;
  to: string;
  note: string;
}

export function GameResultView({
  title,
  summary,
  onReplay,
  recommendations = [],
}: {
  title: string;
  summary: CompletedGameSummary;
  onReplay: () => void;
  recommendations?: RecommendedLink[];
}) {
  const prog = summary.progression;
  const leveledUp = prog && prog.level_after > prog.level_before;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-2xl mx-auto space-y-5"
    >
      <div className="za-card p-6 sm:p-8 text-center space-y-6 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-400" />

        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-xl shadow-violet-600/30 mx-auto">
          <Trophy className="w-8 h-8" />
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-violet-400 mb-1">
            Oyun Tamamlandı
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold">{title}</h1>
          {leveledUp && (
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-300 text-sm font-bold">
              <Sparkles className="w-4 h-4" />
              Seviye Atladın! Sv. {prog.level_before} → Sv. {prog.level_after}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-violet-400" /> Skor
            </p>
            <p className="text-xl font-bold font-mono-num mt-1">
              {formatNumber(summary.score)}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> Kazanılan XP
            </p>
            <p className="text-xl font-bold font-mono-num mt-1 text-violet-400">
              +{formatNumber(summary.xp_earned + (prog?.extra_xp || 0) + (prog?.streak_bonus_xp || 0))}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-emerald-400" /> Doğruluk
            </p>
            <p className="text-xl font-bold font-mono-num mt-1">
              %{Math.round(summary.accuracy_rate)}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
              {summary.correct_count}/{summary.total_questions} doğru
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Maks Kombo
            </p>
            <p className="text-xl font-bold font-mono-num mt-1">
              {summary.max_combo}x
            </p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono-num flex items-center gap-1">
              <Timer className="w-3 h-3" /> {formatDuration(summary.duration_seconds)}
            </p>
          </div>
        </div>

        {/* Anti-farming diminishing returns info */}
        {typeof summary.diminishing_factor === 'number' && summary.diminishing_factor < 1 && (
          <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-left text-xs text-sky-600 dark:text-sky-300 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Adil rekabet koruması: Aynı modu kısa sürede tekrar oynadığın için bu oyunda puan ve XP çarpanı{' '}
              <strong>%{Math.round(summary.diminishing_factor * 100)}</strong> uygulandı. Farklı kategorilerde tam puan kazanabilirsin!
            </span>
          </div>
        )}

        {/* Unlocked Achievements */}
        {prog && prog.unlocked_achievements && prog.unlocked_achievements.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-left space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
              <Award className="w-4 h-4" /> Yeni Başarım Açıldı!
            </p>
            <div className="flex flex-wrap gap-2">
              {prog.unlocked_achievements.map((a) => (
                <Badge key={a.id} variant="amber">
                  {a.title} (+{a.xp_reward} XP)
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Completed Tasks */}
        {prog && prog.completed_tasks && prog.completed_tasks.length > 0 && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-left space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Tamamlanan Görevler
            </p>
            <div className="flex flex-wrap gap-2">
              {prog.completed_tasks.map((t) => (
                <Badge key={t.id} variant="emerald">
                  {t.title} (+{t.xp_reward} XP)
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Guest CTA */}
        {summary.is_guest && (
          <div className="p-4 rounded-xl bg-violet-500/12 border border-violet-500/30 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold">İlerlemeni Kaydetmek İster misin?</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Hesap açarak skorlarını, XP seviyeni, günlük serini ve liderlik sıranı kalıcı hale getir.
              </p>
            </div>
            <Link
              to="/auth?mode=register"
              className="za-btn-primary px-4 py-2 text-xs shrink-0 inline-flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              Kayıt Ol
            </Link>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={onReplay}
            className="za-btn-primary flex-1 py-3 px-5 text-sm flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Yeniden Oyna
          </button>
          <Link
            to="/"
            className="za-btn-secondary flex-1 py-3 px-5 text-sm flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            Ana Sayfaya Dön
          </Link>
        </div>
      </div>

      {recommendations.length > 0 && (
        <div className="za-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-[var(--text-secondary)]">
            Sıradaki Önerilen Oyunlar
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recommendations.map((rec) => (
              <Link
                key={rec.to}
                to={rec.to}
                className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] hover:border-violet-500/40 border border-[var(--border-subtle)] transition-colors"
              >
                <p className="text-sm font-bold">{rec.label}</p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{rec.note}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
