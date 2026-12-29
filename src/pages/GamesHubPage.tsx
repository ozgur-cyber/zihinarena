import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Brain,
  CalendarCheck2,
  Clock,
  Cpu,
  Globe,
  Infinity as InfinityIcon,
  Layers,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { QuizCategory } from '../lib/types';
import { Badge, DynamicIcon, Skeleton } from '../components/ui/Primitives';

const QUICK_QUIZ_VARIANTS = [
  {
    sub: 'quick_10',
    count: 10,
    title: '10 Soruluk Hızlı Test',
    desc: 'Tüm kategorilerden dengeli 10 soruluk klasik sprint.',
    icon: 'Zap',
    badge: '10 Soru',
  },
  {
    sub: 'quick_20',
    count: 20,
    title: '20 Soruluk Maraton',
    desc: 'Yüksek kombo ve büyük XP için 20 soruluk kapsamlı test.',
    icon: 'Target',
    badge: '20 Soru',
  },
  {
    sub: 'timed',
    count: 10,
    title: 'Süreli Test (15 sn)',
    desc: 'Her soru için maksimum 15 saniye. Baskı altında odaklan.',
    icon: 'Clock',
    badge: '15 sn / soru',
  },
  {
    sub: 'fast_answer',
    count: 10,
    title: 'Hızlı Cevap Modu (10 sn)',
    desc: 'Refleks ve bilgi bir arada! Soru başına sadece 10 saniye.',
    icon: 'Flame',
    badge: '10 sn / soru',
  },
  {
    sub: 'mixed',
    count: 15,
    title: 'Karışık Genel Kültür',
    desc: 'Tarihten teknolojiye sürpriz 15 soruluk karma set.',
    icon: 'Sparkles',
    badge: '15 Soru',
  },
  {
    sub: 'category',
    count: 10,
    title: 'Kategori Odaklı Quiz',
    desc: 'Aşağıdan dilediğin uzmanlık kategorisini seçerek başla.',
    icon: 'Layers',
    badge: '10 Kategori',
    anchor: '#genel-kultur',
  },
];

export function GamesHubPage() {
  const [categories, setCategories] = useState<QuizCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'gk' | 'logic' | 'memory' | 'quick'>('all');

  useEffect(() => {
    supabase
      .from('quiz_categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => {
        setCategories((data as QuizCategory[]) || []);
        setLoading(false);
      });
  }, []);

  const gkCats = categories.filter((c) => c.group_type === 'general_knowledge');
  const logicCats = categories.filter((c) => c.group_type === 'logic');
  const memoryCats = categories.filter((c) => c.group_type === 'memory');

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Oyun Modları & Zekâ Egzersizleri</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Genel kültür, analitik mantık, hafıza, hızlı quiz, günlük meydan okuma ve sonsuz mod.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'Tümü' },
            { id: 'gk', label: 'Genel Kültür' },
            { id: 'logic', label: 'Mantık' },
            { id: 'memory', label: 'Hafıza' },
            { id: 'quick', label: 'Hızlı Quiz' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                activeTab === t.id
                  ? 'bg-violet-600 text-white border-violet-500'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Special Modes: Daily Challenge & Endless Mode */}
      {activeTab === 'all' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            to="/daily"
            className="za-card-interactive p-6 flex items-start justify-between gap-4 relative overflow-hidden"
          >
            <div className="space-y-2">
              <Badge variant="amber">
                <CalendarCheck2 className="w-3.5 h-3.5" /> Her Gün Yenilenir
              </Badge>
              <h2 className="text-xl font-bold">Günlük Meydan Okuma</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Bugünün 10 özel sorusunu çöz, +200 Bonus XP kazan ve günlük liderlik tablosunda yerini al.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-violet-400 pt-1">
                Meydan Okumaya Git <ArrowRight className="w-4 h-4" />
              </span>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-7 h-7" />
            </div>
          </Link>

          <Link
            to="/play?mode=endless"
            className="za-card-interactive p-6 flex items-start justify-between gap-4 relative overflow-hidden"
          >
            <div className="space-y-2">
              <Badge variant="sky">
                <InfinityIcon className="w-3.5 h-3.5" /> Hayatta Kalma Modu
              </Badge>
              <h2 className="text-xl font-bold">Sonsuz Mod</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Yanlış cevap verene kadar sorular kesintisiz akar. Kombonu büyüt ve kişisel rekorunu kır!
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-400 pt-1">
                Sonsuz Moda Başla <ArrowRight className="w-4 h-4" />
              </span>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
              <InfinityIcon className="w-7 h-7" />
            </div>
          </Link>
        </div>
      )}

      {/* Hızlı Quiz */}
      {(activeTab === 'all' || activeTab === 'quick') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 text-violet-400" />
            <h2 className="text-xl font-bold">Hızlı Quiz Modları</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {QUICK_QUIZ_VARIANTS.map((v) => {
              const target = v.anchor
                ? undefined
                : `/play?mode=quick_quiz&sub=${v.sub}&count=${v.count}`;
              const content = (
                <div className="za-card-interactive p-5 h-full flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
                        {v.icon === 'Clock' ? (
                          <Clock className="w-5 h-5" />
                        ) : v.icon === 'Layers' ? (
                          <Layers className="w-5 h-5" />
                        ) : v.icon === 'Sparkles' ? (
                          <Shuffle className="w-5 h-5" />
                        ) : (
                          <DynamicIcon name={v.icon} className="w-5 h-5" />
                        )}
                      </div>
                      <Badge variant="violet">{v.badge}</Badge>
                    </div>
                    <h3 className="text-base font-bold">{v.title}</h3>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{v.desc}</p>
                  </div>
                  <span className="text-xs font-bold text-violet-400 inline-flex items-center gap-1">
                    Başla <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              );

              return target ? (
                <Link key={v.sub} to={target}>
                  {content}
                </Link>
              ) : (
                <a key={v.sub} href={v.anchor}>
                  {content}
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Genel Kültür (10 Kategoriler) */}
      {(activeTab === 'all' || activeTab === 'gk') && (
        <section id="genel-kultur" className="space-y-4 scroll-mt-20">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-emerald-400" />
            <h2 className="text-xl font-bold">Genel Kültür Kategorileri</h2>
            <Badge variant="emerald">{gkCats.length} Kategori</Badge>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="h-32" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {gkCats.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/play?mode=general_knowledge&cat=${cat.slug}&count=10`}
                  className="za-card-interactive p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div
                      className="w-10 h-10 rounded-xl text-white flex items-center justify-center shadow-md"
                      style={{ backgroundColor: cat.color }}
                    >
                      <DynamicIcon name={cat.icon} className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold">{cat.name}</h3>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-0.5">
                        {cat.description}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-violet-400 inline-flex items-center gap-1">
                    Oyna <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Mantık Oyunları (6) */}
      {(activeTab === 'all' || activeTab === 'logic') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xl font-bold">Mantık Oyunları</h2>
            <Badge variant="violet">{logicCats.length} Oyun</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {logicCats.map((cat) => (
              <Link
                key={cat.id}
                to={`/play?mode=logic&sub=${cat.slug}`}
                className="za-card-interactive p-5 flex items-start gap-4"
              >
                <div
                  className="w-12 h-12 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cat.color }}
                >
                  <DynamicIcon name={cat.icon} className="w-6 h-6" />
                </div>
                <div className="space-y-1 flex-1 min-w-0">
                  <h3 className="text-base font-bold">{cat.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {cat.description}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-400 pt-1">
                    Egzersize Başla <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Hafıza Oyunları (5) */}
      {(activeTab === 'all' || activeTab === 'memory') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Brain className="w-5 h-5 text-pink-400" />
            <h2 className="text-xl font-bold">Hafıza Oyunları</h2>
            <Badge variant="rose">{memoryCats.length} Oyun</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {memoryCats.map((cat) => (
              <Link
                key={cat.id}
                to={`/play?mode=memory&sub=${cat.slug}`}
                className="za-card-interactive p-5 flex items-start gap-4"
              >
                <div
                  className="w-12 h-12 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cat.color }}
                >
                  <DynamicIcon name={cat.icon} className="w-6 h-6" />
                </div>
                <div className="space-y-1 flex-1 min-w-0">
                  <h3 className="text-base font-bold">{cat.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {cat.description}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-pink-400 pt-1">
                    Hafızanı Test Et <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="za-card p-4 text-xs text-[var(--text-secondary)] flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-violet-400 shrink-0" />
        Tüm puanlar, kombo çarpanları ve XP ödülleri sunucu tarafında güvenli olarak doğrulanır.
      </div>
    </div>
  );
}
