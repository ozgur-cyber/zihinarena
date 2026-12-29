import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { QuizCategory } from '../lib/types';
import { MODE_LABELS, SUB_MODE_LABELS } from '../lib/scoring';
import { QuizEngine } from '../components/games/QuizEngine';
import { LogicGameEngine } from '../components/games/LogicGameEngine';
import { MemoryGameEngine } from '../components/games/MemoryGameEngine';

export function PlayPage() {
  const [params] = useSearchParams();
  const mode = params.get('mode') || 'quick_quiz';
  const sub = params.get('sub') || 'quick_10';
  const catSlug = params.get('cat');
  const countParam = Number(params.get('count') || (sub === 'quick_20' ? 20 : sub === 'mixed' ? 15 : 10));

  const [category, setCategory] = useState<QuizCategory | null>(null);

  useEffect(() => {
    const slugToFind = catSlug || (mode === 'logic' || mode === 'memory' ? sub : null);
    if (!slugToFind) {
      setCategory(null);
      return;
    }
    supabase
      .from('quiz_categories')
      .select('*')
      .eq('slug', slugToFind)
      .maybeSingle()
      .then(({ data }) => setCategory((data as QuizCategory | null) ?? null));
  }, [catSlug, mode, sub]);

  if (mode === 'logic') {
    return (
      <LogicGameEngine
        key={`logic-${sub}`}
        subMode={sub}
        title={category?.name || SUB_MODE_LABELS[sub] || 'Mantık Oyunu'}
        subtitle={category?.description || 'Analitik düşünme ve örüntü çözme egzersizi.'}
        icon={category?.icon || 'Cpu'}
        accentColor={category?.color || '#6366f1'}
      />
    );
  }

  if (mode === 'memory') {
    return (
      <MemoryGameEngine
        key={`memory-${sub}`}
        subMode={sub}
        title={category?.name || SUB_MODE_LABELS[sub] || 'Hafıza Oyunu'}
        subtitle={category?.description || 'Görsel ve kısa süreli bellek güçlendirme egzersizi.'}
        icon={category?.icon || 'Brain'}
        accentColor={category?.color || '#ec4899'}
      />
    );
  }

  const quizMode = (
    ['general_knowledge', 'quick_quiz', 'daily_challenge', 'endless'].includes(mode)
      ? mode
      : 'quick_quiz'
  ) as 'general_knowledge' | 'quick_quiz' | 'daily_challenge' | 'endless';

  const title =
    quizMode === 'daily_challenge'
      ? 'Günlük Meydan Okuma'
      : quizMode === 'endless'
        ? 'Sonsuz Mod'
        : category?.name || SUB_MODE_LABELS[sub] || MODE_LABELS[quizMode] || 'Hızlı Quiz';

  const subtitle =
    quizMode === 'daily_challenge'
      ? 'Her gün yenilenen 10 soruluk resmi yarışma — tek hak, büyük XP!'
      : quizMode === 'endless'
        ? 'Yanlış cevap verene kadar sorular devam eder. En yüksek seriyi yakala!'
        : category?.description || 'Hız, doğruluk ve kombo odaklı bilgi yarışması.';

  return (
    <QuizEngine
      key={`${quizMode}-${sub}-${catSlug || 'all'}-${countParam}`}
      mode={quizMode}
      subMode={sub}
      categorySlug={catSlug}
      questionCount={Number.isFinite(countParam) ? countParam : 10}
      title={title}
      subtitle={subtitle}
      icon={
        quizMode === 'daily_challenge'
          ? 'Calendar'
          : quizMode === 'endless'
            ? 'Infinity'
            : category?.icon || 'Zap'
      }
      accentColor={category?.color || '#7c3aed'}
    />
  );
}
