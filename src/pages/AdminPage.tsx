import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  FolderKanban,
  HelpCircle,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { AdminQuestion, Difficulty, Profile, QuizCategory } from '../lib/types';
import { useAuthStore } from '../stores/useAuthStore';
import { useToastStore } from '../stores/useToastStore';
import { formatNumber, getTodayDateKey } from '../lib/scoring';
import { Badge, EmptyState, Modal, Skeleton } from '../components/ui/Primitives';

interface PlatformStats {
  total_users: number;
  total_questions: number;
  active_questions: number;
  total_categories: number;
  total_sessions: number;
  sessions_today: number;
  open_question_reports: number;
  open_user_complaints: number;
  multiplayer_rooms_total: number;
}

interface QuestionReportRow {
  id: string;
  question_id: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  created_at: string;
  questions?: { question_text: string } | null;
  profiles?: { username: string } | null;
}

interface ComplaintRow {
  id: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed';
  created_at: string;
  reporter?: { username: string } | null;
  reported?: { username: string } | null;
}

type AdminTab = 'overview' | 'questions' | 'categories' | 'daily' | 'users' | 'moderation';

export function AdminPage() {
  const { profile } = useAuthStore();
  const { pushToast } = useToastStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [categories, setCategories] = useState<QuizCategory[]>([]);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [reports, setReports] = useState<QuestionReportRow[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);

  // Question Filter & Modal
  const [qCatFilter, setQCatFilter] = useState('all');
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQ, setEditingQ] = useState<AdminQuestion | null>(null);
  const [qForm, setQForm] = useState({
    category_id: '',
    question_text: '',
    opt0: '',
    opt1: '',
    opt2: '',
    opt3: '',
    correct_option_index: 0,
    explanation: '',
    difficulty: 'medium' as Difficulty,
    time_limit_seconds: 20,
    is_active: true,
  });

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({
    slug: '',
    name: '',
    description: '',
    group_type: 'general_knowledge' as 'general_knowledge' | 'logic' | 'memory',
    icon: 'Sparkles',
    color: '#7c3aed',
  });

  // Daily Challenge Form
  const [dcDate, setDcDate] = useState(getTodayDateKey());
  const [dcTitle, setDcTitle] = useState('Özel Günlük Meydan Okuma');
  const [dcDesc, setDcDesc] = useState('Editör seçimi 10 soruluk resmi yarışma!');
  const [dcBonusXp, setDcBonusXp] = useState(200);
  const [dcSelectedIds, setDcSelectedIds] = useState<string[]>([]);

  const isAdmin = profile?.role === 'admin';

  const loadAll = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [stRes, catRes, qRes, uRes, repRes, cmpRes] = await Promise.all([
      supabase.rpc('get_platform_stats'),
      supabase.from('quiz_categories').select('*').order('sort_order'),
      supabase.from('questions').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100),
      supabase
        .from('question_reports')
        .select('*, questions(question_text), profiles(username)')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('user_complaints')
        .select(
          '*, reporter:profiles!user_complaints_reporter_id_fkey(username), reported:profiles!user_complaints_reported_user_id_fkey(username)'
        )
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    setStats((stRes.data as PlatformStats | null) ?? null);
    setCategories((catRes.data as QuizCategory[]) || []);
    setQuestions((qRes.data as unknown as AdminQuestion[]) || []);
    setUsers((uRes.data as Profile[]) || []);
    setReports((repRes.data as unknown as QuestionReportRow[]) || []);
    setComplaints((cmpRes.data as unknown as ComplaintRow[]) || []);
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto py-10">
        <EmptyState
          icon="Shield"
          title="Yönetici Yetkisi Gerekli"
          description="Admin paneline yalnızca veritabanı seviyesinde yetkili yöneticiler erişebilir. Kullanıcı rolleri istemciden değiştirilemez."
          action={
            <Link to="/" className="za-btn-secondary px-5 py-2.5 text-sm inline-block">
              Ana Sayfaya Dön
            </Link>
          }
        />
      </div>
    );
  }

  const openNewQuestion = () => {
    const gkFirst = categories.find((c) => c.group_type === 'general_knowledge');
    setEditingQ(null);
    setQForm({
      category_id: gkFirst?.id || categories[0]?.id || '',
      question_text: '',
      opt0: '',
      opt1: '',
      opt2: '',
      opt3: '',
      correct_option_index: 0,
      explanation: '',
      difficulty: 'medium',
      time_limit_seconds: 20,
      is_active: true,
    });
    setQModalOpen(true);
  };

  const openEditQuestion = (q: AdminQuestion) => {
    setEditingQ(q);
    setQForm({
      category_id: q.category_id,
      question_text: q.question_text,
      opt0: q.options[0] || '',
      opt1: q.options[1] || '',
      opt2: q.options[2] || '',
      opt3: q.options[3] || '',
      correct_option_index: q.correct_option_index,
      explanation: q.explanation || '',
      difficulty: q.difficulty,
      time_limit_seconds: q.time_limit_seconds,
      is_active: q.is_active,
    });
    setQModalOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      category_id: qForm.category_id,
      question_text: qForm.question_text.trim(),
      options: [qForm.opt0.trim(), qForm.opt1.trim(), qForm.opt2.trim(), qForm.opt3.trim()],
      correct_option_index: qForm.correct_option_index,
      explanation: qForm.explanation.trim(),
      difficulty: qForm.difficulty,
      time_limit_seconds: qForm.time_limit_seconds,
      is_active: qForm.is_active,
    };

    const { error } = editingQ
      ? await supabase.from('questions').update(payload).eq('id', editingQ.id)
      : await supabase.from('questions').insert({ ...payload, created_by: profile.id });

    if (error) {
      pushToast({ kind: 'error', title: 'Soru kaydedilemedi', description: error.message });
    } else {
      pushToast({ kind: 'success', title: editingQ ? 'Soru güncellendi' : 'Yeni soru eklendi' });
      setQModalOpen(false);
      void loadAll();
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    const { error } = await supabase.from('questions').delete().eq('id', id);
    if (!error) {
      pushToast({ kind: 'info', title: 'Soru silindi' });
      void loadAll();
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from('quiz_categories').insert({
      slug: catForm.slug.trim().toLowerCase(),
      name: catForm.name.trim(),
      description: catForm.description.trim(),
      group_type: catForm.group_type,
      icon: catForm.icon,
      color: catForm.color,
      sort_order: categories.length + 1,
    });
    if (error) {
      pushToast({ kind: 'error', title: 'Kategori eklenemedi', description: error.message });
    } else {
      pushToast({ kind: 'success', title: 'Kategori eklendi' });
      setCatModalOpen(false);
      void loadAll();
    }
  };

  const handleToggleCategory = async (cat: QuizCategory) => {
    await supabase.from('quiz_categories').update({ is_active: !cat.is_active }).eq('id', cat.id);
    void loadAll();
  };

  const handleSaveDailyChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dcSelectedIds.length < 5) {
      pushToast({ kind: 'error', title: 'En az 5 soru seçmelisin' });
      return;
    }
    const { error } = await supabase.rpc('admin_create_daily_challenge', {
      p_date: dcDate,
      p_title: dcTitle,
      p_description: dcDesc,
      p_question_ids: dcSelectedIds,
      p_bonus_xp: dcBonusXp,
    });
    if (error) {
      pushToast({ kind: 'error', title: 'Oluşturulamadı', description: error.message });
    } else {
      pushToast({ kind: 'success', title: `${dcDate} Günlük Meydan Okuması kaydedildi!` });
    }
  };

  const handleUpdateReport = async (id: string, status: 'resolved' | 'dismissed') => {
    await supabase.from('question_reports').update({ status }).eq('id', id);
    pushToast({ kind: 'success', title: 'Soru bildirimi güncellendi' });
    void loadAll();
  };

  const handleUpdateComplaint = async (id: string, status: 'reviewed' | 'dismissed') => {
    await supabase.from('user_complaints').update({ status }).eq('id', id);
    pushToast({ kind: 'success', title: 'Şikâyet durumu güncellendi' });
    void loadAll();
  };

  const filteredQuestions =
    qCatFilter === 'all' ? questions : questions.filter((q) => q.category_id === qCatFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-violet-400" />
            Admin Yönetim Paneli
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Soru bankası, kategori yönetimi, günlük meydan okuma, kullanıcı listesi ve içerik moderasyonu.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'overview', label: 'İstatistikler' },
              { id: 'questions', label: `Sorular (${questions.length})` },
              { id: 'categories', label: 'Kategoriler' },
              { id: 'daily', label: 'Günlük Challenge' },
              { id: 'users', label: `Kullanıcılar (${users.length})` },
              { id: 'moderation', label: 'Moderasyon' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                tab === t.id
                  ? 'bg-violet-600 text-white border-violet-500'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          {/* OVERVIEW */}
          {tab === 'overview' && stats && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { label: 'Toplam Kullanıcı', val: stats.total_users, icon: Users },
                { label: 'Aktif Soru', val: `${stats.active_questions}/${stats.total_questions}`, icon: HelpCircle },
                { label: 'Kategori', val: stats.total_categories, icon: FolderKanban },
                { label: 'Tamamlanan Oyun', val: stats.total_sessions, icon: CheckCircle2 },
                { label: 'Açık Bildirim', val: stats.open_question_reports + stats.open_user_complaints, icon: AlertTriangle },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <div key={m.label} className="za-card p-4 space-y-2">
                    <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                      <Icon className="w-4 h-4 text-violet-400" /> {m.label}
                    </p>
                    <p className="text-2xl font-bold font-mono-num">{m.val}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* QUESTIONS CRUD */}
          {tab === 'questions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={qCatFilter}
                  onChange={(e) => setQCatFilter(e.target.value)}
                  className="za-input w-auto min-w-[200px]"
                >
                  <option value="all">Tüm Kategoriler</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button type="button" onClick={openNewQuestion} className="za-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Yeni Soru Ekle
                </button>
              </div>

              <div className="za-card divide-y divide-[var(--border-subtle)]">
                {filteredQuestions.map((q) => (
                  <div key={q.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="violet">
                          {categories.find((c) => c.id === q.category_id)?.name || 'Kategori'}
                        </Badge>
                        <Badge variant="default">{q.difficulty}</Badge>
                        {!q.is_active && <Badge variant="rose">Pasif</Badge>}
                      </div>
                      <p className="text-sm font-semibold">{q.question_text}</p>
                      <p className="text-xs text-emerald-400">
                        Doğru Cevap: {q.options[q.correct_option_index]}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditQuestion(q)}
                        className="za-btn-secondary p-2"
                        aria-label="Düzenle"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteQuestion(q.id)}
                        className="za-btn-secondary p-2 text-rose-400"
                        aria-label="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => setCatModalOpen(true)} className="za-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Yeni Kategori
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {categories.map((c) => (
                  <div key={c.id} className="za-card p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{c.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{c.slug} · {c.group_type}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleCategory(c)}
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        c.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {c.is_active ? 'Aktif' : 'Pasif'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DAILY CHALLENGE BUILDER */}
          {tab === 'daily' && (
            <form onSubmit={handleSaveDailyChallenge} className="za-card p-6 space-y-5 max-w-3xl">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <CalendarPlus className="w-5 h-5 text-violet-400" />
                Günlük Meydan Okuma Oluştur / Güncelle
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Tarih</label>
                  <input type="date" value={dcDate} onChange={(e) => setDcDate(e.target.value)} className="za-input" required />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Bonus XP</label>
                  <input type="number" min={50} max={1000} value={dcBonusXp} onChange={(e) => setDcBonusXp(Number(e.target.value))} className="za-input" required />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Başlık</label>
                <input type="text" value={dcTitle} onChange={(e) => setDcTitle(e.target.value)} className="za-input" required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Açıklama</label>
                <input type="text" value={dcDesc} onChange={(e) => setDcDesc(e.target.value)} className="za-input" />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Sorular Seç ({dcSelectedIds.length} seçildi — en az 5)
                </p>
                <div className="max-h-64 overflow-y-auto border border-[var(--border-subtle)] rounded-xl divide-y divide-[var(--border-subtle)]">
                  {questions.slice(0, 40).map((q) => {
                    const checked = dcSelectedIds.includes(q.id);
                    return (
                      <label key={q.id} className="p-3 flex items-center gap-3 text-xs cursor-pointer hover:bg-[var(--bg-surface-elevated)]/60">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setDcSelectedIds((prev) =>
                              e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                            )
                          }
                          className="accent-violet-600"
                        />
                        <span className="line-clamp-1">{q.question_text}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button type="submit" className="za-btn-primary px-6 py-2.5 text-sm">
                Günlük Challenge Kaydet
              </button>
            </form>
          )}

          {/* USERS LIST */}
          {tab === 'users' && (
            <div className="za-card overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
                    <th className="py-3 px-4">Kullanıcı</th>
                    <th className="py-3 px-4">Rol</th>
                    <th className="py-3 px-4 text-right">Seviye</th>
                    <th className="py-3 px-4 text-right">Puan</th>
                    <th className="py-3 px-4 text-right">Görünürlük</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <p className="font-bold">{u.display_name}</p>
                        <p className="text-xs text-[var(--text-muted)]">@{u.username}</p>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={u.role === 'admin' ? 'amber' : 'default'}>{u.role}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">Sv.{u.level}</td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold">{formatNumber(u.total_score)}</td>
                      <td className="py-3 px-4 text-right">
                        <Badge variant={u.is_public ? 'emerald' : 'default'}>
                          {u.is_public ? 'Açık' : 'Gizli'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* MODERATION */}
          {tab === 'moderation' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="za-card p-5 space-y-4">
                <h2 className="text-base font-bold">Hatalı Soru Bildirimleri ({reports.length})</h2>
                {reports.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">Açık bildirim yok.</p>
                ) : (
                  <div className="space-y-3">
                    {reports.map((r) => (
                      <div key={r.id} className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={r.status === 'open' ? 'amber' : 'emerald'}>{r.status}</Badge>
                          <span className="text-[var(--text-muted)]">@{r.profiles?.username}</span>
                        </div>
                        <p className="font-bold">{r.reason}</p>
                        <p className="text-[var(--text-secondary)] line-clamp-2">{r.questions?.question_text}</p>
                        {r.details && <p className="italic text-[var(--text-muted)]">"{r.details}"</p>}
                        {r.status === 'open' && (
                          <div className="flex gap-2 pt-1">
                            <button type="button" onClick={() => void handleUpdateReport(r.id, 'resolved')} className="za-btn-primary px-3 py-1 text-xs">
                              Çözüldü
                            </button>
                            <button type="button" onClick={() => void handleUpdateReport(r.id, 'dismissed')} className="za-btn-secondary px-3 py-1 text-xs">
                              Reddet
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="za-card p-5 space-y-4">
                <h2 className="text-base font-bold">Kullanıcı Şikâyetleri ({complaints.length})</h2>
                {complaints.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">Kayıtlı şikâyet yok.</p>
                ) : (
                  <div className="space-y-3">
                    {complaints.map((c) => (
                      <div key={c.id} className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={c.status === 'open' ? 'rose' : 'emerald'}>{c.status}</Badge>
                          <span className="text-[var(--text-muted)]">
                            @{c.reporter?.username} → @{c.reported?.username || 'silinmiş'}
                          </span>
                        </div>
                        <p className="font-bold">{c.reason}</p>
                        {c.details && <p className="text-[var(--text-secondary)]">{c.details}</p>}
                        {c.status === 'open' && (
                          <div className="flex gap-2 pt-1">
                            <button type="button" onClick={() => void handleUpdateComplaint(c.id, 'reviewed')} className="za-btn-primary px-3 py-1 text-xs">
                              İncelendi
                            </button>
                            <button type="button" onClick={() => void handleUpdateComplaint(c.id, 'dismissed')} className="za-btn-secondary px-3 py-1 text-xs">
                              Kapat
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Question Add/Edit Modal */}
      <Modal
        open={qModalOpen}
        onClose={() => setQModalOpen(false)}
        title={editingQ ? 'Soruyu Düzenle' : 'Yeni Soru Ekle'}
      >
        <form onSubmit={handleSaveQuestion} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Kategori</label>
              <select
                value={qForm.category_id}
                onChange={(e) => setQForm({ ...qForm, category_id: e.target.value })}
                className="za-input"
                required
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Zorluk</label>
              <select
                value={qForm.difficulty}
                onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value as Difficulty })}
                className="za-input"
              >
                <option value="easy">Kolay</option>
                <option value="medium">Orta</option>
                <option value="hard">Zor</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Soru Metni</label>
            <textarea
              rows={2}
              required
              value={qForm.question_text}
              onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })}
              className="za-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(['opt0', 'opt1', 'opt2', 'opt3'] as const).map((k, idx) => (
              <div key={k} className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Seçenek {['A', 'B', 'C', 'D'][idx]}
                </label>
                <input
                  type="text"
                  required
                  value={qForm[k]}
                  onChange={(e) => setQForm({ ...qForm, [k]: e.target.value })}
                  className="za-input"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Doğru Seçenek</label>
              <select
                value={qForm.correct_option_index}
                onChange={(e) => setQForm({ ...qForm, correct_option_index: Number(e.target.value) })}
                className="za-input"
              >
                <option value={0}>A</option>
                <option value={1}>B</option>
                <option value={2}>C</option>
                <option value={3}>D</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Süre (sn)</label>
              <input
                type="number"
                min={8}
                max={90}
                value={qForm.time_limit_seconds}
                onChange={(e) => setQForm({ ...qForm, time_limit_seconds: Number(e.target.value) })}
                className="za-input"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Açıklama</label>
            <textarea
              rows={2}
              value={qForm.explanation}
              onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
              className="za-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setQModalOpen(false)} className="za-btn-secondary px-4 py-2 text-sm">
              İptal
            </button>
            <button type="submit" className="za-btn-primary px-5 py-2 text-sm">
              Kaydet
            </button>
          </div>
        </form>
      </Modal>

      {/* New Category Modal */}
      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="Yeni Kategori Ekle">
        <form onSubmit={handleCreateCategory} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Adı</label>
            <input
              type="text"
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="za-input"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Slug (url)</label>
            <input
              type="text"
              required
              value={catForm.slug}
              onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
              placeholder="orn-felsefe"
              className="za-input"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Açıklama</label>
            <input
              type="text"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="za-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Grup</label>
              <select
                value={catForm.group_type}
                onChange={(e) => setCatForm({ ...catForm, group_type: e.target.value as typeof catForm.group_type })}
                className="za-input"
              >
                <option value="general_knowledge">Genel Kültür</option>
                <option value="logic">Mantık</option>
                <option value="memory">Hafıza</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Renk</label>
              <input
                type="color"
                value={catForm.color}
                onChange={(e) => setCatForm({ ...catForm, color: e.target.value })}
                className="za-input h-10 p-1"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCatModalOpen(false)} className="za-btn-secondary px-4 py-2 text-sm">
              İptal
            </button>
            <button type="submit" className="za-btn-primary px-5 py-2 text-sm">
              Ekle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
