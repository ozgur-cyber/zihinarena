import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Clock, Flame, Sparkles, XCircle } from 'lucide-react';
import { generateLogicPuzzles, type LogicPuzzle } from '../../lib/brainGames';
import { supabase } from '../../lib/supabase';
import type { CompletedGameSummary, Difficulty } from '../../lib/types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useToastStore } from '../../stores/useToastStore';
import { Badge, ProgressBar } from '../ui/Primitives';
import { GameIntroCard } from './GameIntroCard';
import { GameResultView } from './GameResultView';

interface LogicGameEngineProps {
  subMode: string;
  title: string;
  subtitle: string;
  icon?: string;
  accentColor?: string;
}

export function LogicGameEngine({
  subMode,
  title,
  subtitle,
  icon = 'Cpu',
  accentColor = '#6366f1',
}: LogicGameEngineProps) {
  const { user, refreshUserData } = useAuthStore();
  const { pushToast } = useToastStore();

  const [phase, setPhase] = useState<'intro' | 'playing' | 'summary'>('intro');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [puzzles, setPuzzles] = useState<LogicPuzzle[]>([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState<CompletedGameSummary | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const roundLimit = subMode === 'dikkat-testi' ? 10 : 25;
  const totalRounds = subMode === 'dikkat-testi' ? 10 : 8;

  const startGame = () => {
    const generated = generateLogicPuzzles(subMode, totalRounds, difficulty);
    setPuzzles(generated);
    setIdx(0);
    setSelected(null);
    setCorrect(0);
    setWrong(0);
    setCombo(0);
    setMaxCombo(0);
    setSummary(null);
    setTimeLeft(roundLimit);
    startedAtRef.current = Date.now();
    setPhase('playing');
  };

  const current = puzzles[idx];

  const handleSelect = useCallback(
    (optIdx: number) => {
      if (selected !== null || !current) return;
      setSelected(optIdx);
      const isRight = optIdx === current.correctIndex;
      if (isRight) {
        const nextC = combo + 1;
        setCorrect((c) => c + 1);
        setCombo(nextC);
        setMaxCombo((m) => Math.max(m, nextC));
      } else {
        setWrong((w) => w + 1);
        setCombo(0);
      }
    },
    [selected, current, combo]
  );

  const finishGame = useCallback(async () => {
    const durationSec = Math.max(3, Math.round((Date.now() - startedAtRef.current) / 1000));
    const total = Math.max(1, puzzles.length);
    setSaving(true);
    try {
      if (user) {
        const { data, error } = await supabase.rpc('submit_brain_game_result', {
          p_mode: 'logic',
          p_sub_mode: subMode,
          p_correct_count: correct,
          p_wrong_count: wrong,
          p_total_questions: total,
          p_max_combo: maxCombo,
          p_duration_seconds: durationSec,
          p_difficulty: difficulty,
          p_metadata: { sub_mode: subMode },
        });
        if (error) throw new Error(error.message);
        const res = data as CompletedGameSummary;
        setSummary(res);
        await refreshUserData();
        res.progression?.unlocked_achievements?.forEach((a) =>
          pushToast({
            kind: 'achievement',
            title: `Başarım Açıldı: ${a.title}`,
            description: `+${a.xp_reward} XP`,
          })
        );
      } else {
        const mult = difficulty === 'hard' ? 1.35 : difficulty === 'easy' ? 0.85 : 1;
        setSummary({
          score: Math.round((correct * 125 + maxCombo * 25) * mult),
          xp_earned: 25 + correct * 16,
          correct_count: correct,
          wrong_count: wrong,
          total_questions: total,
          accuracy_rate: Math.round((correct / total) * 100),
          max_combo: maxCombo,
          duration_seconds: durationSec,
          is_guest: true,
        });
      }
      setPhase('summary');
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Skor kaydedilemedi',
        description: err instanceof Error ? err.message : 'Bağlantı hatası.',
      });
    } finally {
      setSaving(false);
    }
  }, [user, subMode, correct, wrong, puzzles.length, maxCombo, difficulty, refreshUserData, pushToast]);

  const handleNext = useCallback(() => {
    if (selected === null) return;
    if (idx + 1 >= puzzles.length) {
      void finishGame();
      return;
    }
    setIdx((i) => i + 1);
    setSelected(null);
    setTimeLeft(roundLimit);
  }, [selected, idx, puzzles.length, finishGame, roundLimit]);

  useEffect(() => {
    if (phase !== 'playing' || selected !== null) return;
    if (timeLeft <= 0) {
      handleSelect(-1);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, selected, timeLeft, handleSelect]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (selected === null && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleSelect(Number(e.key) - 1);
      } else if (selected !== null && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, selected, handleSelect, handleNext]);

  if (phase === 'intro') {
    return (
      <GameIntroCard
        title={title}
        subtitle={subtitle}
        icon={icon}
        accentColor={accentColor}
        rules={[
          `Her oturumda ${totalRounds} adet dinamik mantık ve analitik düşünme sorusu üretilir.`,
          'Soru başına süre bitmeden doğru seçeneği işaretle.',
          'Zorluk seviyesini artırarak daha yüksek puan çarpanı elde edebilirsin.',
        ]}
        questionInfo={`${totalRounds} Bulmaca`}
        timeInfo={`${roundLimit} sn / soru`}
        isGuest={!user}
        showDifficulty
        difficulty={difficulty}
        onDifficultyChange={setDifficulty}
        onStart={startGame}
      />
    );
  }

  if (phase === 'summary' && summary) {
    return (
      <GameResultView
        title={title}
        summary={summary}
        onReplay={() => setPhase('intro')}
        recommendations={[
          { label: 'Kart Eşleştirme', to: '/play?mode=memory&sub=kart-eslestirme', note: 'Görsel bellek egzersizi' },
          { label: 'Dikkat Testi', to: '/play?mode=logic&sub=dikkat-testi', note: 'Stroop odak hızını ölç' },
          { label: 'Hızlı Quiz (10)', to: '/play?mode=quick_quiz&sub=quick_10', note: 'Genel kültür testi' },
        ]}
      />
    );
  }

  if (!current) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="za-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Badge variant="violet">{title}</Badge>
          <span className="text-xs font-bold font-mono-num text-[var(--text-secondary)]">
            {idx + 1} / {puzzles.length}
          </span>
        </div>
        <div className="flex items-center gap-4">
          {combo > 1 && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 font-mono-num">
              <Flame className="w-4 h-4 fill-amber-400" /> {combo}x
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-sm font-bold font-mono-num">
            <Sparkles className="w-4 h-4 text-emerald-400" /> {correct} Doğru
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono-num text-sm font-bold ${
              timeLeft <= 5 ? 'bg-rose-500/20 text-rose-400' : 'bg-[var(--bg-surface-elevated)]'
            }`}
          >
            <Clock className="w-4 h-4" /> {timeLeft}s
          </span>
        </div>
      </div>

      <ProgressBar
        value={(timeLeft / roundLimit) * 100}
        heightClass="h-1.5"
        colorClass={timeLeft <= 5 ? 'from-rose-500 to-amber-500' : 'from-indigo-500 to-violet-500'}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="za-card p-6 sm:p-8 space-y-6"
        >
          <h2 className="text-lg sm:text-xl font-bold leading-snug">{current.prompt}</h2>

          {/* Sequence / Shape Pattern Tiles */}
          {current.visual && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 py-4">
              {current.visual.map((token, i) => {
                const isTarget = token === '?';
                return (
                  <div
                    key={i}
                    className={`min-w-[54px] h-14 px-3.5 rounded-xl flex items-center justify-center font-mono-num text-xl sm:text-2xl font-bold border-2 ${
                      isTarget
                        ? 'border-violet-500 bg-violet-500/15 text-violet-400 border-dashed'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]'
                    }`}
                  >
                    {token}
                  </div>
                );
              })}
            </div>
          )}

          {/* Stroop Attention Challenge */}
          {current.stroopWord && (
            <div className="py-8 rounded-2xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-center">
              <span
                className="font-display text-4xl sm:text-6xl font-extrabold tracking-widest select-none"
                style={{ color: current.stroopWord.colorHex }}
              >
                {current.stroopWord.text}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.options.map((opt, i) => {
              let cls =
                'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] hover:border-violet-500/50';
              if (selected !== null) {
                if (i === current.correctIndex) {
                  cls = 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-200';
                } else if (i === selected) {
                  cls = 'bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-200';
                } else {
                  cls = 'bg-[var(--bg-surface-elevated)]/50 border-[var(--border-subtle)] opacity-55';
                }
              }

              return (
                <button
                  key={i}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => handleSelect(i)}
                  className={`p-4 rounded-xl border-2 text-left flex items-center gap-3 min-h-[56px] transition-all ${cls}`}
                >
                  <span className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center font-mono-num text-xs font-bold shrink-0">
                    {i + 1}
                  </span>
                  <span className="font-semibold text-base flex-1">{opt}</span>
                  {selected !== null && i === current.correctIndex && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  )}
                  {selected !== null && i === selected && i !== current.correctIndex && (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <p className="text-sm text-[var(--text-secondary)]">{current.explanation}</p>
              <button
                type="button"
                onClick={handleNext}
                disabled={saving}
                className="za-btn-primary px-5 py-2.5 text-sm shrink-0 inline-flex items-center justify-center gap-2"
              >
                {saving
                  ? 'Kaydediliyor...'
                  : idx + 1 >= puzzles.length
                    ? 'Sonuçları Gör'
                    : 'Devam Et'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
