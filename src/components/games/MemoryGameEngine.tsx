import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Eye, Flame, Heart, Sparkles } from 'lucide-react';
import { MEMORY_CARD_SYMBOLS, TURKISH_MEMORY_WORDS } from '../../lib/brainGames';
import { supabase } from '../../lib/supabase';
import type { CompletedGameSummary, Difficulty } from '../../lib/types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useToastStore } from '../../stores/useToastStore';
import { Badge } from '../ui/Primitives';
import { GameIntroCard } from './GameIntroCard';
import { GameResultView } from './GameResultView';

interface MemoryGameEngineProps {
  subMode: string;
  title: string;
  subtitle: string;
  icon?: string;
  accentColor?: string;
}

interface CardTile {
  uid: number;
  symbol: string;
  flipped: boolean;
  matched: boolean;
}

const SIMON_PADS = [
  { id: 0, label: 'Mor', base: 'bg-violet-600/35 border-violet-500/40', lit: 'bg-violet-500 border-violet-200 shadow-lg shadow-violet-500/60 scale-[1.03]' },
  { id: 1, label: 'Mavi', base: 'bg-sky-600/35 border-sky-500/40', lit: 'bg-sky-400 border-sky-100 shadow-lg shadow-sky-400/60 scale-[1.03]' },
  { id: 2, label: 'Yeşil', base: 'bg-emerald-600/35 border-emerald-500/40', lit: 'bg-emerald-400 border-emerald-100 shadow-lg shadow-emerald-400/60 scale-[1.03]' },
  { id: 3, label: 'Amber', base: 'bg-amber-600/35 border-amber-500/40', lit: 'bg-amber-400 border-amber-100 shadow-lg shadow-amber-400/60 scale-[1.03]' },
];

export function MemoryGameEngine({
  subMode,
  title,
  subtitle,
  icon = 'Brain',
  accentColor = '#ec4899',
}: MemoryGameEngineProps) {
  const { user, refreshUserData } = useAuthStore();
  const { pushToast } = useToastStore();

  const [phase, setPhase] = useState<'intro' | 'playing' | 'summary'>('intro');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [summary, setSummary] = useState<CompletedGameSummary | null>(null);
  const [saving, setSaving] = useState(false);

  const startedAtRef = useRef<number>(Date.now());

  const finalizeResult = useCallback(
    async (correct: number, wrong: number, total: number, maxCombo: number) => {
      const durationSec = Math.max(3, Math.round((Date.now() - startedAtRef.current) / 1000));
      setSaving(true);
      try {
        if (user) {
          const { data, error } = await supabase.rpc('submit_brain_game_result', {
            p_mode: 'memory',
            p_sub_mode: subMode,
            p_correct_count: correct,
            p_wrong_count: wrong,
            p_total_questions: Math.max(1, total),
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
            total_questions: Math.max(1, total),
            accuracy_rate: Math.round((correct / Math.max(1, total)) * 100),
            max_combo: maxCombo,
            duration_seconds: durationSec,
            is_guest: true,
          });
        }
        setPhase('summary');
      } catch (err) {
        pushToast({
          kind: 'error',
          title: 'Sonuç kaydedilemedi',
          description: err instanceof Error ? err.message : 'Hata oluştu.',
        });
      } finally {
        setSaving(false);
      }
    },
    [user, subMode, difficulty, refreshUserData, pushToast]
  );

  // ============================================================
  // 1. KART EŞLEŞTİRME STATE
  // ============================================================
  const pairCount = difficulty === 'easy' ? 6 : difficulty === 'hard' ? 10 : 8;
  const [cards, setCards] = useState<CardTile[]>([]);
  const [openIds, setOpenIds] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [matches, setMatches] = useState(0);
  const [cardCombo, setCardCombo] = useState(0);
  const [cardMaxCombo, setCardMaxCombo] = useState(0);
  const [lockBoard, setLockBoard] = useState(false);

  const initCards = () => {
    const syms = MEMORY_CARD_SYMBOLS.slice(0, pairCount);
    const deck = [...syms, ...syms]
      .sort(() => Math.random() - 0.5)
      .map((symbol, uid) => ({ uid, symbol, flipped: false, matched: false }));
    setCards(deck);
    setOpenIds([]);
    setMoves(0);
    setMatches(0);
    setCardCombo(0);
    setCardMaxCombo(0);
    setLockBoard(false);
  };

  const handleCardClick = (uid: number) => {
    if (lockBoard) return;
    const tile = cards.find((c) => c.uid === uid);
    if (!tile || tile.flipped || tile.matched) return;

    const updated = cards.map((c) => (c.uid === uid ? { ...c, flipped: true } : c));
    const nextOpen = [...openIds, uid];
    setCards(updated);
    setOpenIds(nextOpen);

    if (nextOpen.length === 2) {
      setMoves((m) => m + 1);
      setLockBoard(true);
      const [firstId, secondId] = nextOpen;
      const first = updated.find((c) => c.uid === firstId)!;
      const second = updated.find((c) => c.uid === secondId)!;

      if (first.symbol === second.symbol) {
        const nextMatches = matches + 1;
        const nextCombo = cardCombo + 1;
        const nextMax = Math.max(cardMaxCombo, nextCombo);
        setMatches(nextMatches);
        setCardCombo(nextCombo);
        setCardMaxCombo(nextMax);
        setCards((prev) =>
          prev.map((c) =>
            c.uid === firstId || c.uid === secondId ? { ...c, matched: true } : c
          )
        );
        setOpenIds([]);
        setLockBoard(false);

        if (nextMatches === pairCount) {
          const wrongAttempts = Math.max(0, moves + 1 - pairCount);
          void finalizeResult(pairCount, wrongAttempts, pairCount + wrongAttempts, nextMax);
        }
      } else {
        setCardCombo(0);
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.uid === firstId || c.uid === secondId ? { ...c, flipped: false } : c
            )
          );
          setOpenIds([]);
          setLockBoard(false);
        }, 720);
      }
    }
  };

  // ============================================================
  // 2. SAYI HAFIZASI STATE
  // ============================================================
  const [numRound, setNumRound] = useState(1);
  const [numTarget, setNumTarget] = useState('');
  const [numStage, setNumStage] = useState<'show' | 'input' | 'feedback'>('show');
  const [numInput, setNumInput] = useState('');
  const [numScore, setNumScore] = useState(0);
  const [numLives, setNumLives] = useState(2);
  const [numLastOk, setNumLastOk] = useState<boolean | null>(null);
  const maxNumRounds = 7;

  const startNumRound = useCallback((roundNum: number, diff: Difficulty) => {
    const baseLen = diff === 'easy' ? 3 : diff === 'hard' ? 5 : 4;
    const len = baseLen + roundNum - 1;
    let digits = '';
    for (let i = 0; i < len; i++) {
      digits += Math.floor(Math.random() * 10).toString();
    }
    setNumTarget(digits);
    setNumInput('');
    setNumStage('show');
    setNumLastOk(null);
  }, []);

  useEffect(() => {
    if (phase !== 'playing' || subMode !== 'sayi-hafizasi' || numStage !== 'show') return;
    const showMs = Math.min(4800, 1400 + numTarget.length * 420);
    const t = window.setTimeout(() => setNumStage('input'), showMs);
    return () => window.clearTimeout(t);
  }, [phase, subMode, numStage, numTarget]);

  const handleNumSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numStage !== 'input') return;
    const isOk = numInput.trim() === numTarget;
    setNumLastOk(isOk);
    setNumStage('feedback');

    const nextScore = isOk ? numScore + 1 : numScore;
    const nextLives = isOk ? numLives : numLives - 1;
    setNumScore(nextScore);
    setNumLives(nextLives);

    window.setTimeout(() => {
      if (nextLives <= 0 || numRound >= maxNumRounds) {
        void finalizeResult(nextScore, maxNumRounds - nextScore, numRound, nextScore);
      } else {
        const nextR = numRound + 1;
        setNumRound(nextR);
        startNumRound(nextR, difficulty);
      }
    }, 1150);
  };

  // ============================================================
  // 3. KELİME HAFIZASI STATE (Seen vs New)
  // ============================================================
  const [seenWords, setSeenWords] = useState<string[]>([]);
  const [currentWord, setCurrentWord] = useState('');
  const [wordStep, setWordStep] = useState(0);
  const [wordCorrect, setWordCorrect] = useState(0);
  const [wordWrong, setWordWrong] = useState(0);
  const [wordLives, setWordLives] = useState(3);
  const [wordCombo, setWordCombo] = useState(0);
  const [wordMaxCombo, setWordMaxCombo] = useState(0);
  const totalWordSteps = 14;

  const pickNextWord = useCallback((seen: string[]) => {
    const useSeen = seen.length >= 2 && Math.random() < 0.45;
    if (useSeen) {
      return seen[Math.floor(Math.random() * seen.length)];
    }
    const unseen = TURKISH_MEMORY_WORDS.filter((w) => !seen.includes(w));
    return unseen[Math.floor(Math.random() * unseen.length)] || TURKISH_MEMORY_WORDS[0];
  }, []);

  const initWordGame = () => {
    const first = TURKISH_MEMORY_WORDS[Math.floor(Math.random() * TURKISH_MEMORY_WORDS.length)];
    setSeenWords([]);
    setCurrentWord(first);
    setWordStep(1);
    setWordCorrect(0);
    setWordWrong(0);
    setWordLives(3);
    setWordCombo(0);
    setWordMaxCombo(0);
  };

  const handleWordAnswer = (choice: 'seen' | 'new') => {
    const wasSeen = seenWords.includes(currentWord);
    const isRight = (choice === 'seen' && wasSeen) || (choice === 'new' && !wasSeen);
    const nextSeen = wasSeen ? seenWords : [...seenWords, currentWord];
    const nextCorrect = isRight ? wordCorrect + 1 : wordCorrect;
    const nextWrong = isRight ? wordWrong : wordWrong + 1;
    const nextLives = isRight ? wordLives : wordLives - 1;
    const nextCombo = isRight ? wordCombo + 1 : 0;
    const nextMax = Math.max(wordMaxCombo, nextCombo);

    setSeenWords(nextSeen);
    setWordCorrect(nextCorrect);
    setWordWrong(nextWrong);
    setWordLives(nextLives);
    setWordCombo(nextCombo);
    setWordMaxCombo(nextMax);

    if (nextLives <= 0 || wordStep >= totalWordSteps) {
      void finalizeResult(nextCorrect, nextWrong, wordStep, nextMax);
    } else {
      setWordStep((s) => s + 1);
      setCurrentWord(pickNextWord(nextSeen));
    }
  };

  // ============================================================
  // 4. GÖRSEL HAFIZA STATE (Grid Matrix)
  // ============================================================
  const gridDim = difficulty === 'easy' ? 3 : 4;
  const [visRound, setVisRound] = useState(1);
  const [visTarget, setVisTarget] = useState<number[]>([]);
  const [visPicked, setVisPicked] = useState<number[]>([]);
  const [visStage, setVisStage] = useState<'preview' | 'pick' | 'feedback'>('preview');
  const [visCorrectRounds, setVisCorrectRounds] = useState(0);
  const [visLives, setVisLives] = useState(2);
  const maxVisRounds = 6;

  const startVisRound = useCallback(
    (roundNum: number, dim: number) => {
      const totalCells = dim * dim;
      const count = Math.min(totalCells - 2, 3 + roundNum);
      const picked = new Set<number>();
      while (picked.size < count) {
        picked.add(Math.floor(Math.random() * totalCells));
      }
      setVisTarget(Array.from(picked));
      setVisPicked([]);
      setVisStage('preview');
    },
    []
  );

  useEffect(() => {
    if (phase !== 'playing' || subMode !== 'gorsel-hafiza' || visStage !== 'preview') return;
    const t = window.setTimeout(() => setVisStage('pick'), 1800);
    return () => window.clearTimeout(t);
  }, [phase, subMode, visStage, visTarget]);

  const handleVisCellClick = (cellIdx: number) => {
    if (visStage !== 'pick' || visPicked.includes(cellIdx)) return;
    const nextPicked = [...visPicked, cellIdx];
    setVisPicked(nextPicked);

    const isHit = visTarget.includes(cellIdx);
    if (!isHit) {
      setVisStage('feedback');
      const nextLives = visLives - 1;
      setVisLives(nextLives);
      window.setTimeout(() => {
        if (nextLives <= 0 || visRound >= maxVisRounds) {
          void finalizeResult(visCorrectRounds, visRound - visCorrectRounds, visRound, visCorrectRounds);
        } else {
          const nextR = visRound + 1;
          setVisRound(nextR);
          startVisRound(nextR, gridDim);
        }
      }, 950);
      return;
    }

    if (nextPicked.length === visTarget.length) {
      setVisStage('feedback');
      const nextScore = visCorrectRounds + 1;
      setVisCorrectRounds(nextScore);
      window.setTimeout(() => {
        if (visRound >= maxVisRounds) {
          void finalizeResult(nextScore, maxVisRounds - nextScore, maxVisRounds, nextScore);
        } else {
          const nextR = visRound + 1;
          setVisRound(nextR);
          startVisRound(nextR, gridDim);
        }
      }, 800);
    }
  };

  // ============================================================
  // 5. KISA SÜRELİ BELLEK STATE (Simon Sequence)
  // ============================================================
  const [simonSeq, setSimonSeq] = useState<number[]>([]);
  const [simonStep, setSimonStep] = useState(0);
  const [simonLit, setSimonLit] = useState<number | null>(null);
  const [simonStage, setSimonStage] = useState<'watch' | 'repeat'>('watch');
  const [simonCompleted, setSimonCompleted] = useState(0);
  const maxSimonLen = difficulty === 'hard' ? 8 : 6;

  const playSimonSequence = useCallback((seq: number[]) => {
    setSimonStage('watch');
    setSimonStep(0);
    seq.forEach((padId, i) => {
      window.setTimeout(() => setSimonLit(padId), 450 + i * 650);
      window.setTimeout(() => setSimonLit(null), 880 + i * 650);
    });
    window.setTimeout(() => {
      setSimonStage('repeat');
    }, 550 + seq.length * 650);
  }, []);

  const initSimonGame = () => {
    const first = [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)];
    setSimonSeq(first);
    setSimonCompleted(0);
    playSimonSequence(first);
  };

  const handleSimonPad = (padId: number) => {
    if (simonStage !== 'repeat') return;
    setSimonLit(padId);
    window.setTimeout(() => setSimonLit(null), 220);

    if (padId !== simonSeq[simonStep]) {
      void finalizeResult(simonCompleted, 1, simonCompleted + 1, simonCompleted);
      return;
    }

    if (simonStep + 1 >= simonSeq.length) {
      const nextCompleted = simonCompleted + 1;
      setSimonCompleted(nextCompleted);
      if (simonSeq.length >= maxSimonLen) {
        void finalizeResult(nextCompleted, 0, nextCompleted, nextCompleted);
      } else {
        const nextSeq = [...simonSeq, Math.floor(Math.random() * 4)];
        setSimonSeq(nextSeq);
        window.setTimeout(() => playSimonSequence(nextSeq), 650);
      }
    } else {
      setSimonStep((s) => s + 1);
    }
  };

  const handleStart = () => {
    startedAtRef.current = Date.now();
    setSummary(null);
    if (subMode === 'kart-eslestirme') initCards();
    else if (subMode === 'sayi-hafizasi') {
      setNumRound(1);
      setNumScore(0);
      setNumLives(2);
      startNumRound(1, difficulty);
    } else if (subMode === 'kelime-hafizasi') initWordGame();
    else if (subMode === 'gorsel-hafiza') {
      setVisRound(1);
      setVisCorrectRounds(0);
      setVisLives(2);
      startVisRound(1, gridDim);
    } else {
      initSimonGame();
    }
    setPhase('playing');
  };

  if (phase === 'intro') {
    const ruleMap: Record<string, string[]> = {
      'kart-eslestirme': [
        `Kapalı kartların altındaki ${pairCount} sembol çiftini en az hamlede eşleştir.`,
        'Arka arkaya doğru eşleştirme yaparak kombo bonusunu artır.',
        'Tüm çiftleri tamamladığında performansın sunucu tarafından puanlanır.',
      ],
      'sayi-hafizasi': [
        'Ekranda kısa süre görünen sayı dizisini dikkatle ezberle.',
        'Sayı gizlendiğinde doğru sırayla yazıp onayla.',
        'Her turda basamak sayısı artar; toplam 2 canın vardır.',
      ],
      'kelime-hafizasi': [
        'Ekranda sırayla Türkçe kelimeler gösterilir.',
        'Kelime bu oturumda daha önce çıktıysa "GÖRDÜM", ilk kez çıkıyorsa "YENİ" butonuna bas.',
        '14 tur boyunca 3 canını koruyarak en yüksek doğruluğa ulaş.',
      ],
      'gorsel-hafiza': [
        'Izgarada kısa süreliğine parlayan karelerin konumlarını aklında tut.',
        'Kareler söndüğünde doğru konumları tek tek işaretle.',
        'Her turda parlayan kare sayısı artar.',
      ],
      'kisa-sureli-bellek': [
        'Renkli panellerin yanma sırasını dikkatle izle.',
        'Sıra sana geçtiğinde panellere aynı sırayla dokun.',
        'Her turda dizi 1 adım uzar.',
      ],
    };

    return (
      <GameIntroCard
        title={title}
        subtitle={subtitle}
        icon={icon}
        accentColor={accentColor}
        rules={ruleMap[subMode] || ruleMap['kart-eslestirme']}
        questionInfo="İnteraktif Bellek"
        timeInfo="Hız & Doğruluk"
        isGuest={!user}
        showDifficulty
        difficulty={difficulty}
        onDifficultyChange={setDifficulty}
        onStart={handleStart}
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
          { label: 'Sayı Hafızası', to: '/play?mode=memory&sub=sayi-hafizasi', note: 'Basamak hafızanı zorla' },
          { label: 'Şekil Örüntüleri', to: '/play?mode=logic&sub=sekil-oruntuleri', note: 'Görsel mantık testi' },
          { label: 'Sonsuz Mod', to: '/play?mode=endless', note: 'Hata yapana kadar yarış' },
        ]}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {saving && (
        <div className="za-card p-4 text-center text-sm font-semibold text-violet-400">
          Skorun sunucuda doğrulanıp kaydediliyor...
        </div>
      )}

      {/* 1. KART EŞLEŞTİRME */}
      {subMode === 'kart-eslestirme' && (
        <div className="za-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="violet">Eşleşme: {matches}/{pairCount}</Badge>
            <div className="flex items-center gap-3 text-xs font-mono-num font-bold">
              {cardCombo > 1 && (
                <span className="text-amber-400 flex items-center gap-1">
                  <Flame className="w-4 h-4 fill-amber-400" /> {cardCombo}x
                </span>
              )}
              <span className="text-[var(--text-secondary)]">Hamle: {moves}</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {cards.map((card) => {
              const revealed = card.flipped || card.matched;
              return (
                <motion.button
                  key={card.uid}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleCardClick(card.uid)}
                  className={`aspect-square rounded-xl border-2 text-2xl sm:text-3xl flex items-center justify-center transition-all ${
                    card.matched
                      ? 'bg-emerald-500/15 border-emerald-500/50'
                      : revealed
                        ? 'bg-violet-500/20 border-violet-500'
                        : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] hover:border-violet-500/40'
                  }`}
                  aria-label={revealed ? card.symbol : 'Kapalı kart'}
                >
                  {revealed ? card.symbol : '?'}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. SAYI HAFIZASI */}
      {subMode === 'sayi-hafizasi' && (
        <div className="za-card p-6 sm:p-8 text-center space-y-6">
          <div className="flex items-center justify-between">
            <Badge variant="violet">Tur {numRound} / {maxNumRounds}</Badge>
            <div className="flex items-center gap-1.5 text-rose-400">
              {Array.from({ length: numLives }).map((_, i) => (
                <Heart key={i} className="w-4 h-4 fill-rose-500" />
              ))}
            </div>
          </div>

          {numStage === 'show' && (
            <div className="py-10 space-y-3">
              <p className="text-xs uppercase tracking-widest text-[var(--text-muted)] font-semibold flex items-center justify-center gap-1.5">
                <Eye className="w-4 h-4 text-violet-400" /> Sayıyı Ezberle
              </p>
              <p className="font-mono-num text-4xl sm:text-5xl font-extrabold tracking-[0.25em] text-violet-400">
                {numTarget}
              </p>
            </div>
          )}

          {numStage === 'input' && (
            <form onSubmit={handleNumSubmit} className="py-6 space-y-4 max-w-sm mx-auto">
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                Gördüğün sayıyı yaz:
              </p>
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={numInput}
                onChange={(e) => setNumInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Örn: 4829"
                className="za-input text-center font-mono-num text-2xl tracking-[0.2em]"
              />
              <button type="submit" className="za-btn-primary w-full py-3 text-sm">
                Onayla
              </button>
            </form>
          )}

          {numStage === 'feedback' && (
            <div className="py-8 space-y-2">
              <p className={`text-lg font-bold ${numLastOk ? 'text-emerald-400' : 'text-rose-400'}`}>
                {numLastOk ? 'Harika! Doğru Hatırladın' : 'Yanlış Cevap'}
              </p>
              <p className="text-sm text-[var(--text-secondary)] font-mono-num">
                Doğru Sayı: <strong>{numTarget}</strong>
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. KELİME HAFIZASI */}
      {subMode === 'kelime-hafizasi' && (
        <div className="za-card p-6 sm:p-8 text-center space-y-6">
          <div className="flex items-center justify-between">
            <Badge variant="violet">Kelime {wordStep} / {totalWordSteps}</Badge>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono-num font-bold text-emerald-400">
                <Sparkles className="w-3.5 h-3.5 inline mr-1" />
                {wordCorrect} Doğru
              </span>
              <div className="flex items-center gap-1 text-rose-400">
                {Array.from({ length: wordLives }).map((_, i) => (
                  <Heart key={i} className="w-4 h-4 fill-rose-500" />
                ))}
              </div>
            </div>
          </div>

          <motion.div
            key={`${wordStep}-${currentWord}`}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-12 rounded-2xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]"
          >
            <p className="font-display text-3xl sm:text-5xl font-bold">{currentWord}</p>
          </motion.div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleWordAnswer('seen')}
              className="za-btn-secondary py-4 text-base font-bold hover:border-violet-500/50"
            >
              DAHA ÖNCE GÖRDÜM
            </button>
            <button
              type="button"
              onClick={() => handleWordAnswer('new')}
              className="za-btn-primary py-4 text-base font-bold"
            >
              YENİ KELİME
            </button>
          </div>
        </div>
      )}

      {/* 4. GÖRSEL HAFIZA */}
      {subMode === 'gorsel-hafiza' && (
        <div className="za-card p-6 sm:p-8 space-y-5 text-center">
          <div className="flex items-center justify-between">
            <Badge variant="violet">Seviye {visRound} / {maxVisRounds}</Badge>
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {visStage === 'preview'
                ? 'Parlayan kareleri ezberle...'
                : visStage === 'pick'
                  ? `Kareleri seç (${visPicked.length}/${visTarget.length})`
                  : 'Sonraki tur hazırlanıyor...'}
            </span>
            <div className="flex items-center gap-1 text-rose-400">
              {Array.from({ length: visLives }).map((_, i) => (
                <Heart key={i} className="w-4 h-4 fill-rose-500" />
              ))}
            </div>
          </div>

          <div
            className="grid gap-3 max-w-sm mx-auto"
            style={{ gridTemplateColumns: `repeat(${gridDim}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: gridDim * gridDim }).map((_, cellIdx) => {
              const isTarget = visTarget.includes(cellIdx);
              const isPicked = visPicked.includes(cellIdx);
              let cls = 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]';

              if (visStage === 'preview' && isTarget) {
                cls = 'bg-violet-500 border-violet-300 shadow-lg shadow-violet-500/40';
              } else if (isPicked && isTarget) {
                cls = 'bg-emerald-500 border-emerald-300';
              } else if (isPicked && !isTarget) {
                cls = 'bg-rose-500 border-rose-300';
              } else if (visStage === 'feedback' && isTarget) {
                cls = 'bg-violet-500/45 border-violet-400';
              }

              return (
                <button
                  key={cellIdx}
                  type="button"
                  disabled={visStage !== 'pick'}
                  onClick={() => handleVisCellClick(cellIdx)}
                  className={`aspect-square rounded-xl border-2 transition-all ${cls}`}
                  aria-label={`Kare ${cellIdx + 1}`}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* 5. KISA SÜRELİ BELLEK (SIMON) */}
      {subMode === 'kisa-sureli-bellek' && (
        <div className="za-card p-6 sm:p-8 space-y-6 text-center">
          <div className="flex items-center justify-between">
            <Badge variant="violet">Dizi Uzunluğu: {simonSeq.length}</Badge>
            <span className="text-xs font-bold text-violet-400 flex items-center gap-1.5">
              {simonStage === 'watch' ? (
                <>
                  <Eye className="w-4 h-4" /> Sırayı İzle...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Şimdi Sen Tekrar Et ({simonStep}/{simonSeq.length})
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto">
            {SIMON_PADS.map((pad) => (
              <button
                key={pad.id}
                type="button"
                disabled={simonStage !== 'repeat'}
                onClick={() => handleSimonPad(pad.id)}
                className={`aspect-square rounded-2xl border-2 font-display font-bold text-lg text-white transition-all duration-150 ${
                  simonLit === pad.id ? pad.lit : pad.base
                }`}
              >
                {pad.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
