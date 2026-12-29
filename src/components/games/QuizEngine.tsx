import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Flame,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { CompletedGameSummary, SanitizedQuestion } from '../../lib/types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useToastStore } from '../../stores/useToastStore';
import { formatNumber } from '../../lib/scoring';
import { Badge, Modal, ProgressBar } from '../ui/Primitives';
import { GameIntroCard } from './GameIntroCard';
import { GameResultView } from './GameResultView';

interface QuizEngineProps {
  mode: 'general_knowledge' | 'quick_quiz' | 'daily_challenge' | 'endless';
  subMode?: string;
  categorySlug?: string | null;
  questionCount?: number;
  title: string;
  subtitle: string;
  icon?: string;
  accentColor?: string;
}

interface AnswerFeedback {
  selectedIndex: number;
  isCorrect: boolean;
  correctOptionIndex: number;
  explanation: string;
  pointsEarned: number;
  speedBonus?: number;
  comboBonus?: number;
  endedByMistake?: boolean;
}

export function QuizEngine({
  mode,
  subMode = 'standard',
  categorySlug = null,
  questionCount = 10,
  title,
  subtitle,
  icon = 'Brain',
  accentColor = '#7c3aed',
}: QuizEngineProps) {
  const { user, refreshUserData } = useAuthStore();
  const { pushToast } = useToastStore();

  const [phase, setPhase] = useState<'intro' | 'playing' | 'summary'>('intro');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [summary, setSummary] = useState<CompletedGameSummary | null>(null);

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Hatalı veya belirsiz cevap');
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  const questionStartRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  const currentQuestion = questions[currentIdx];

  const startGame = async () => {
    setLoading(true);
    setError(null);
    setFeedback(null);
    setCurrentIdx(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setWrongCount(0);
    setSummary(null);

    try {
      if (user) {
        const { data, error: rpcErr } = await supabase.rpc('start_quiz_session', {
          p_mode: mode,
          p_sub_mode: subMode,
          p_category_slug: categorySlug || null,
          p_question_count: questionCount,
        });
        if (rpcErr) throw new Error(rpcErr.message);
        const list = (data?.questions || []) as SanitizedQuestion[];
        if (!list.length) throw new Error('Bu mod için soru bulunamadı.');

        setSessionId(data.session_id);
        setQuestions(list);
        setTimeLeft(list[0].time_limit_seconds || 20);
      } else {
        if (mode === 'daily_challenge') {
          throw new Error('Günlük Meydan Okuma resmi sıralaması için giriş yapmanız gerekir.');
        }
        const { data, error: rpcErr } = await supabase.rpc('get_guest_questions', {
          p_category_slug: categorySlug || null,
          p_count: mode === 'endless' ? 20 : questionCount,
        });
        if (rpcErr) throw new Error(rpcErr.message);
        const list = (data || []) as SanitizedQuestion[];
        if (!list.length) throw new Error('Soru yüklenemedi.');

        const adjusted = list.map((q) => ({
          ...q,
          time_limit_seconds:
            subMode === 'fast_answer'
              ? Math.min(q.time_limit_seconds, 10)
              : subMode === 'timed'
                ? Math.min(q.time_limit_seconds, 15)
                : q.time_limit_seconds,
        }));
        setSessionId(null);
        setQuestions(adjusted);
        setTimeLeft(adjusted[0].time_limit_seconds || 20);
      }

      sessionStartRef.current = Date.now();
      questionStartRef.current = Date.now();
      setPhase('playing');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oyun başlatılamadı.');
    } finally {
      setLoading(false);
    }
  };

  const finishGame = useCallback(
    async (overrideCorrect?: number, overrideWrong?: number, overrideScore?: number, overrideMaxCombo?: number) => {
      setLoading(true);
      try {
        if (user && sessionId) {
          const { data, error: rpcErr } = await supabase.rpc('complete_quiz_session', {
            p_session_id: sessionId,
          });
          if (rpcErr) throw new Error(rpcErr.message);
          const result = data as CompletedGameSummary;
          setSummary(result);
          await refreshUserData();

          if (result.progression?.unlocked_achievements?.length) {
            result.progression.unlocked_achievements.forEach((a) =>
              pushToast({
                kind: 'achievement',
                title: `Başarım Açıldı: ${a.title}`,
                description: `+${a.xp_reward} XP kazandın!`,
              })
            );
          }
        } else {
          const c = overrideCorrect ?? correctCount;
          const w = overrideWrong ?? wrongCount;
          const total = Math.max(1, c + w);
          const dur = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
          setSummary({
            score: overrideScore ?? score,
            xp_earned: 20 + c * 15,
            correct_count: c,
            wrong_count: w,
            total_questions: total,
            accuracy_rate: Math.round((c / total) * 100),
            max_combo: overrideMaxCombo ?? maxCombo,
            duration_seconds: dur,
            is_guest: true,
          });
        }
        setPhase('summary');
      } catch (err) {
        pushToast({
          kind: 'error',
          title: 'Sonuç kaydedilemedi',
          description: err instanceof Error ? err.message : 'Beklenmeyen bir hata oluştu.',
        });
      } finally {
        setLoading(false);
      }
    },
    [user, sessionId, refreshUserData, pushToast, correctCount, wrongCount, score, maxCombo]
  );

  const handleSelectOption = useCallback(
    async (optionIndex: number) => {
      if (feedback || submitting || !currentQuestion) return;
      setSubmitting(true);
      const elapsedMs = Math.max(250, Date.now() - questionStartRef.current);

      try {
        if (user && sessionId) {
          const { data, error: rpcErr } = await supabase.rpc('submit_quiz_answer', {
            p_session_id: sessionId,
            p_question_id: currentQuestion.id,
            p_selected_option_index: optionIndex,
            p_response_time_ms: elapsedMs,
          });
          if (rpcErr) throw new Error(rpcErr.message);

          const isCorrect = Boolean(data.is_correct);
          setFeedback({
            selectedIndex: optionIndex,
            isCorrect,
            correctOptionIndex: data.correct_option_index,
            explanation: data.explanation || '',
            pointsEarned: data.points_earned || 0,
            speedBonus: data.speed_bonus || 0,
            comboBonus: data.combo_bonus || 0,
            endedByMistake: Boolean(data.ended_by_mistake),
          });
          setScore(data.total_score ?? score);
          setCombo(data.current_combo ?? 0);
          setMaxCombo((prev) => Math.max(prev, data.current_combo ?? 0));
          if (isCorrect) setCorrectCount((c) => c + 1);
          else setWrongCount((w) => w + 1);
        } else {
          const { data, error: rpcErr } = await supabase.rpc('check_guest_answer', {
            p_question_id: currentQuestion.id,
            p_selected_option_index: optionIndex,
          });
          if (rpcErr) throw new Error(rpcErr.message);

          const isCorrect = Boolean(data.is_correct);
          const nextCombo = isCorrect ? combo + 1 : 0;
          const limitMs = (currentQuestion.time_limit_seconds || 20) * 1000;
          const speedBonus = isCorrect
            ? Math.round(Math.max(0, (1 - elapsedMs / limitMs) * 80))
            : 0;
          const comboBonus = isCorrect ? Math.min(nextCombo - 1, 10) * 20 : 0;
          const pts = isCorrect ? 140 + speedBonus + comboBonus : 0;

          setFeedback({
            selectedIndex: optionIndex,
            isCorrect,
            correctOptionIndex: data.correct_option_index,
            explanation: data.explanation || '',
            pointsEarned: pts,
            speedBonus,
            comboBonus,
            endedByMistake: mode === 'endless' && !isCorrect,
          });
          setScore((s) => s + pts);
          setCombo(nextCombo);
          setMaxCombo((m) => Math.max(m, nextCombo));
          if (isCorrect) setCorrectCount((c) => c + 1);
          else setWrongCount((w) => w + 1);
        }
      } catch (err) {
        pushToast({
          kind: 'error',
          title: 'Cevap gönderilemedi',
          description: err instanceof Error ? err.message : 'Bağlantı hatası.',
        });
      } finally {
        setSubmitting(false);
      }
    },
    [feedback, submitting, currentQuestion, user, sessionId, score, combo, mode, pushToast]
  );

  const handleNext = useCallback(async () => {
    if (!feedback) return;

    if (feedback.endedByMistake) {
      await finishGame();
      return;
    }

    if (mode === 'endless' && user && sessionId) {
      setSubmitting(true);
      try {
        const { data, error: rpcErr } = await supabase.rpc('fetch_next_endless_question', {
          p_session_id: sessionId,
        });
        if (rpcErr) throw new Error(rpcErr.message);
        if (!data) {
          await finishGame();
          return;
        }
        const nextQ = data as SanitizedQuestion;
        setQuestions((prev) => [...prev, nextQ]);
        setCurrentIdx((idx) => idx + 1);
        setFeedback(null);
        setTimeLeft(nextQ.time_limit_seconds || 20);
        questionStartRef.current = Date.now();
      } catch (err) {
        pushToast({
          kind: 'error',
          title: 'Sonraki soru yüklenemedi',
          description: err instanceof Error ? err.message : 'Hata oluştu.',
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (currentIdx + 1 >= questions.length) {
      await finishGame();
      return;
    }

    const nextIdx = currentIdx + 1;
    setCurrentIdx(nextIdx);
    setFeedback(null);
    setTimeLeft(questions[nextIdx].time_limit_seconds || 20);
    questionStartRef.current = Date.now();
  }, [feedback, finishGame, mode, user, sessionId, currentIdx, questions, pushToast]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'playing' || feedback || !currentQuestion) return;
    if (timeLeft <= 0) {
      void handleSelectOption(-1);
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, feedback, currentQuestion, timeLeft, handleSelectOption]);

  // Keyboard shortcuts (1-4 to answer, Enter/Space to continue)
  useEffect(() => {
    if (phase !== 'playing' || reportOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!feedback && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        void handleSelectOption(Number(e.key) - 1);
      } else if (feedback && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        void handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, reportOpen, feedback, handleSelectOption, handleNext]);

  const handleReportSubmit = async () => {
    if (!user || !currentQuestion) return;
    setReportBusy(true);
    try {
      const { error: repErr } = await supabase.from('question_reports').insert({
        question_id: currentQuestion.id,
        reporter_id: user.id,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      if (repErr) throw new Error(repErr.message);
      pushToast({
        kind: 'success',
        title: 'Bildirimin alındı',
        description: 'Moderatör ekibimiz soruyu en kısa sürede inceleyecek.',
      });
      setReportOpen(false);
      setReportDetails('');
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Bildirim gönderilemedi',
        description: err instanceof Error ? err.message : 'Hata oluştu.',
      });
    } finally {
      setReportBusy(false);
    }
  };

  if (phase === 'intro') {
    const rules = [
      mode === 'endless'
        ? 'Yanlış cevap verene kadar sorular sınırsız olarak devam eder. Her doğru cevap kombonu ve puanını katlar!'
        : mode === 'daily_challenge'
          ? 'Bugüne özel 10 karma soru! Günde yalnızca 1 resmi hakkın vardır ve +200 Bonus XP kazanırsın.'
          : 'Her soruyu süre dolmadan yanıtla. Hızlı cevap vererek ekstra hız bonusu kazan.',
      'Üst üste doğru yanıtlar vererek Kombo çarpanını artır (en fazla +200 kombo bonusu).',
      'Cevaplar sunucu tarafında güvenli olarak doğrulanır ve istatistiklerin anlık işlenir.',
    ];
    return (
      <GameIntroCard
        title={title}
        subtitle={subtitle}
        icon={icon}
        accentColor={accentColor}
        rules={rules}
        questionInfo={mode === 'endless' ? 'Sınırsız Soru' : `${questionCount} Soru`}
        timeInfo={
          subMode === 'fast_answer'
            ? '10 sn / soru'
            : subMode === 'timed'
              ? '15 sn / soru'
              : '15–25 sn / soru'
        }
        isGuest={!user}
        onStart={startGame}
        loading={loading}
        error={error}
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
          { label: 'Günlük Meydan Okuma', to: '/daily', note: 'Günün özel yarışmasına katıl' },
          { label: 'Sayı Dizileri', to: '/play?mode=logic&sub=sayi-dizileri', note: 'Mantık reflekslerini güçlendir' },
          { label: 'Görsel Hafıza', to: '/play?mode=memory&sub=gorsel-hafiza', note: 'Kısa süreli belleğini sına' },
        ]}
      />
    );
  }

  if (!currentQuestion) return null;

  const limitSec = currentQuestion.time_limit_seconds || 20;
  const timePct = Math.max(0, (timeLeft / limitSec) * 100);
  const diffLabel =
    currentQuestion.difficulty === 'easy'
      ? 'Kolay'
      : currentQuestion.difficulty === 'hard'
        ? 'Zor'
        : 'Orta';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Game HUD */}
      <div className="za-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Badge variant="violet">{currentQuestion.category_name}</Badge>
          <Badge variant={currentQuestion.difficulty === 'hard' ? 'rose' : currentQuestion.difficulty === 'easy' ? 'emerald' : 'amber'}>
            {diffLabel}
          </Badge>
          <span className="text-xs font-bold font-mono-num text-[var(--text-secondary)]">
            {mode === 'endless'
              ? `Soru #${currentIdx + 1}`
              : `Soru ${currentIdx + 1} / ${questions.length}`}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {combo > 1 && (
            <motion.span
              key={combo}
              initial={{ scale: 0.7 }}
              animate={{ scale: 1 }}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-400 font-mono-num"
            >
              <Flame className="w-4 h-4 fill-amber-400" />
              {combo}x KOMBO
            </motion.span>
          )}
          <div className="flex items-center gap-1.5 text-sm font-bold font-mono-num">
            <Sparkles className="w-4 h-4 text-violet-400" />
            {formatNumber(score)}
          </div>
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono-num text-sm font-bold ${
              timeLeft <= 5
                ? 'bg-rose-500/20 text-rose-400 animate-pulse'
                : 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
            }`}
          >
            <Clock className="w-4 h-4" />
            {timeLeft}s
          </div>
        </div>
      </div>

      {/* Timer Bar */}
      <ProgressBar
        value={timePct}
        heightClass="h-1.5"
        colorClass={
          timeLeft <= 5
            ? 'from-rose-500 to-orange-500'
            : 'from-violet-500 via-indigo-500 to-sky-400'
        }
      />

      {/* Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.2 }}
          className="za-card p-6 sm:p-8 space-y-6"
        >
          <h2 className="text-lg sm:text-2xl font-bold leading-snug">
            {currentQuestion.question_text}
          </h2>

          <div className="grid grid-cols-1 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const letter = ['A', 'B', 'C', 'D'][idx];
              let stateStyle =
                'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] hover:border-violet-500/50 hover:bg-violet-500/8';

              if (feedback) {
                if (idx === feedback.correctOptionIndex) {
                  stateStyle =
                    'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-200';
                } else if (idx === feedback.selectedIndex && !feedback.isCorrect) {
                  stateStyle =
                    'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-200';
                } else {
                  stateStyle =
                    'bg-[var(--bg-surface-elevated)]/50 border-[var(--border-subtle)] opacity-55';
                }
              }

              return (
                <motion.button
                  key={idx}
                  type="button"
                  disabled={Boolean(feedback) || submitting}
                  whileTap={!feedback ? { scale: 0.99 } : undefined}
                  onClick={() => void handleSelectOption(idx)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-3.5 min-h-[56px] ${stateStyle}`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center font-mono-num font-bold text-xs shrink-0">
                    {letter}
                  </span>
                  <span className="flex-1 text-sm sm:text-base font-semibold">{opt}</span>
                  {feedback && idx === feedback.correctOptionIndex && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  )}
                  {feedback && idx === feedback.selectedIndex && !feedback.isCorrect && (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Answer Feedback & Explanation */}
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 rounded-xl border space-y-2 ${
                feedback.isCorrect
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-rose-500/10 border-rose-500/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-sm font-bold flex items-center gap-1.5 ${
                    feedback.isCorrect
                      ? 'text-emerald-600 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {feedback.isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4.5 h-4.5" />
                      Doğru Cevap! +{feedback.pointsEarned} Puan
                    </>
                  ) : feedback.selectedIndex === -1 ? (
                    <>
                      <Clock className="w-4.5 h-4.5" />
                      Süre Doldu!
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4.5 h-4.5" />
                      Yanlış Cevap
                    </>
                  )}
                </p>

                {feedback.isCorrect && (
                  <div className="flex items-center gap-2 text-xs font-mono-num text-[var(--text-secondary)]">
                    {feedback.speedBonus ? <span>Hız +{feedback.speedBonus}</span> : null}
                    {feedback.comboBonus ? <span>Kombo +{feedback.comboBonus}</span> : null}
                  </div>
                )}
              </div>

              {feedback.explanation && (
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {feedback.explanation}
                </p>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                {user ? (
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="text-xs font-semibold text-[var(--text-muted)] hover:text-rose-400 inline-flex items-center gap-1"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Hatalı Soru Bildir
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => void handleNext()}
                  disabled={submitting || loading}
                  className="za-btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
                >
                  {feedback.endedByMistake
                    ? 'Sonuçları Gör'
                    : mode !== 'endless' && currentIdx + 1 >= questions.length
                      ? 'Oyunu Bitir'
                      : 'Sonraki Soru'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Report Question Modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Hatalı Soru Bildirimi"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Bildirim Nedeni
            </label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="za-input"
            >
              <option value="Hatalı veya belirsiz cevap">Hatalı veya belirsiz cevap</option>
              <option value="Yazım / dilbilgisi hatası">Yazım / dilbilgisi hatası</option>
              <option value="Güncelliğini yitirmiş bilgi">Güncelliğini yitirmiş bilgi</option>
              <option value="Yanlış kategori">Yanlış kategori</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Açıklama (İsteğe bağlı)
            </label>
            <textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Doğru bilgiyi veya hatanın detayını yazabilirsin..."
              className="za-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="za-btn-secondary px-4 py-2 text-sm"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={() => void handleReportSubmit()}
              disabled={reportBusy}
              className="za-btn-primary px-4 py-2 text-sm"
            >
              {reportBusy ? 'Gönderiliyor...' : 'Bildirimi Gönder'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
