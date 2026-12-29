import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Atom, Award, Binary, BookOpen, Brain, Calculator, Calendar, CheckCircle2,
  Clapperboard, Cpu, Crown, Eye, Flame, Gamepad2, GitBranch, Globe, Grid3x3,
  Hash, Infinity as InfinityIcon, Landmark, LayoutGrid, Lightbulb, Medal,
  Music, Palette, Rocket, Shapes, Shield, Sparkles, Star, Sun, Swords,
  Target, Trophy, Type, X, Zap, AlertCircle, Info,
} from 'lucide-react';
import { useToastStore } from '../../stores/useToastStore';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Atom, Award, Binary, BookOpen, Brain, Calculator, Calendar, CheckCircle2,
  Clapperboard, Cpu, Crown, Eye, Flame, Gamepad2, GitBranch, Globe, Grid3x3,
  Hash, Infinity: InfinityIcon, Landmark, LayoutGrid, Lightbulb, Medal,
  Music, Palette, Rocket, Shapes, Shield, Sparkles, Star, Sun, Swords,
  Target, Trophy, Type, Zap,
};

export function DynamicIcon({
  name,
  className = 'w-5 h-5',
}: {
  name?: string | null;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || Brain;
  return <Icon className={className} aria-hidden="true" />;
}

export function Avatar({
  url,
  name,
  size = 'md',
  className = '',
}: {
  url?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const dims = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-xl',
    xl: 'w-24 h-24 text-3xl',
  }[size];

  const initials = (name || 'Z')
    .split(/[\s_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className={`${dims} rounded-full object-cover ring-2 ring-violet-500/30 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white font-display font-bold flex items-center justify-center ring-2 ring-violet-400/25 shrink-0 ${className}`}
      aria-label={name}
    >
      {initials || 'ZA'}
    </div>
  );
}

export function Badge({
  children,
  variant = 'default',
  className = '',
}: {
  children: React.ReactNode;
  variant?: 'default' | 'violet' | 'emerald' | 'amber' | 'rose' | 'sky';
  className?: string;
}) {
  const styles = {
    default: 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    violet: 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/25',
    emerald: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
    rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
    sky: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles} ${className}`}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  max = 100,
  colorClass = 'from-violet-500 to-indigo-500',
  heightClass = 'h-2',
  className = '',
}: {
  value: number;
  max?: number;
  colorClass?: string;
  heightClass?: string;
  className?: string;
}) {
  const pct = Math.min(100, Math.max(0, max > 0 ? (value / max) * 100 : 0));
  return (
    <div
      className={`w-full rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden ${heightClass} ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className={`h-full rounded-full bg-gradient-to-r ${colorClass}`}
      />
    </div>
  );
}

export function Skeleton({ className = 'h-6 w-full' }: { className?: string }) {
  return <div className={`za-skeleton ${className}`} aria-hidden="true" />;
}

export function EmptyState({
  icon = 'Sparkles',
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="za-card p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-violet-500/12 text-violet-500 dark:text-violet-300 flex items-center justify-center">
        <DynamicIcon name={icon} className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className={`relative z-10 w-full ${maxWidthClass} za-card p-6 max-h-[90dvh] overflow-y-auto`}
          >
            <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-[var(--border-subtle)]">
              <h2 className="text-lg font-bold">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToastStore();

  return (
    <div
      className="fixed top-4 right-4 z-[60] flex flex-col gap-2.5 w-[min(92vw,360px)] pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const iconEl =
            t.kind === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            ) : t.kind === 'achievement' ? (
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            ) : t.kind === 'info' ? (
              <Info className="w-5 h-5 text-sky-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            );

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              className="pointer-events-auto za-glass rounded-xl p-3.5 shadow-xl flex items-start gap-3"
            >
              {iconEl}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-snug">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5"
                aria-label="Bildirimi kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
