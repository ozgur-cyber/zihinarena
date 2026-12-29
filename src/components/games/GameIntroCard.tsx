import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Info, Keyboard, Play, ShieldAlert, Sparkles, Timer, Zap } from 'lucide-react';
import type { Difficulty } from '../../lib/types';
import { DynamicIcon, Badge } from '../ui/Primitives';

interface GameIntroCardProps {
  title: string;
  subtitle: string;
  icon?: string;
  accentColor?: string;
  rules: string[];
  questionInfo: string;
  timeInfo: string;
  isGuest: boolean;
  showDifficulty?: boolean;
  difficulty?: Difficulty;
  onDifficultyChange?: (d: Difficulty) => void;
  onStart: () => void;
  loading?: boolean;
  error?: string | null;
}

export function GameIntroCard({
  title,
  subtitle,
  icon = 'Brain',
  accentColor = '#7c3aed',
  rules,
  questionInfo,
  timeInfo,
  isGuest,
  showDifficulty = false,
  difficulty = 'medium',
  onDifficultyChange,
  onStart,
  loading = false,
  error = null,
}: GameIntroCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto"
    >
      <Link
        to="/games"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Oyun Modlarına Dön
      </Link>

      <div className="za-card p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg"
            style={{
              background: `linear-gradient(135deg, ${accentColor}, #4f46e5)`,
            }}
          >
            <DynamicIcon name={icon} className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold">{title}</h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)]">{subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-violet-400 shrink-0" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Format</p>
              <p className="text-sm font-bold">{questionInfo}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center gap-3">
            <Timer className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Süre</p>
              <p className="text-sm font-bold">{timeInfo}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center gap-3">
            <Zap className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Skor</p>
              <p className="text-sm font-bold">Hız + Kombo</p>
            </div>
          </div>
        </div>

        {showDifficulty && onDifficultyChange && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Zorluk Seviyesi
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'easy', label: 'Kolay', note: '0.85x Puan' },
                  { id: 'medium', label: 'Orta', note: '1.0x Puan' },
                  { id: 'hard', label: 'Zor', note: '1.35x Puan' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onDifficultyChange(d.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    difficulty === d.id
                      ? 'border-violet-500 bg-violet-500/12 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <p className="text-sm font-bold">{d.label}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{d.note}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-4 rounded-xl bg-[var(--bg-surface-elevated)]/70 border border-[var(--border-subtle)] space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-violet-400" />
            Nasıl Oynanır?
          </p>
          <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
            {rules.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 mt-2 shrink-0" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
          <div className="pt-1 flex flex-wrap gap-2">
            <Badge variant="default">
              <Keyboard className="w-3 h-3" />
              Klavye: 1-4 tuşlarıyla hızlı seçim
            </Badge>
          </div>
        </div>

        {isGuest && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3 text-sm">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-600 dark:text-amber-300">
                Misafir Modunda Oynuyorsun
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Oyunu hemen deneyebilirsin. XP, seviye, seri ve sıralama kayıtlarının kalıcı olması için{' '}
                <Link to="/auth" className="underline font-semibold text-violet-500">
                  ücretsiz hesap oluştur
                </Link>
                .
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-sm text-rose-500 dark:text-rose-300 font-medium"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={onStart}
          disabled={loading}
          className="za-btn-primary w-full py-3.5 px-6 text-base flex items-center justify-center gap-2"
        >
          <Play className="w-5 h-5 fill-current" />
          {loading ? 'Oyun Hazırlanıyor...' : 'Oyunu Başlat'}
        </button>
      </div>
    </motion.div>
  );
}
