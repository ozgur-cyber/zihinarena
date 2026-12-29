import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  Camera,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Gamepad2,
  Lock,
  LogIn,
  Save,
  Settings,
  ShieldAlert,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type {
  Achievement,
  Profile,
  QuizCategory,
  QuizSessionRecord,
  UserAchievement,
  UserStatistics,
} from '../lib/types';
import { useAuthStore } from '../stores/useAuthStore';
import { useThemeStore } from '../stores/useThemeStore';
import { useToastStore } from '../stores/useToastStore';
import {
  formatNumber,
  getLevelProgress,
  getRankTitle,
  MODE_LABELS,
  SUB_MODE_LABELS,
} from '../lib/scoring';
import {
  Avatar,
  Badge,
  DynamicIcon,
  EmptyState,
  Modal,
  ProgressBar,
  Skeleton,
} from '../components/ui/Primitives';

export function ProfilePage() {
  const { username: routeUsername } = useParams<{ username?: string }>();
  const navigate = useNavigate();
  const {
    user,
    profile: myProfile,
    settings: mySettings,
    refreshUserData,
    signOut,
    updateSettingsLocal,
  } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const { pushToast } = useToastStore();

  const isViewingOwn = !routeUsername || (myProfile && routeUsername.toLowerCase() === myProfile.username.toLowerCase());

  const [targetProfile, setTargetProfile] = useState<Profile | null>(null);
  const [targetStats, setTargetStats] = useState<UserStatistics | null>(null);
  const [allAchievements, setAllAchievements] = useState<Achievement[]>([]);
  const [unlockedMap, setUnlockedMap] = useState<Record<string, UserAchievement>>({});
  const [sessions, setSessions] = useState<QuizSessionRecord[]>([]);
  const [categories, setCategories] = useState<QuizCategory[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notFoundOrPrivate, setNotFoundOrPrivate] = useState(false);

  // Own profile edit form
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editPublic, setEditPublic] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Settings
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(true);

  // Delete account modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Complaint modal (when viewing someone else)
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [complaintReason, setComplaintReason] = useState('Uygunsuz kullanıcı adı veya profil');
  const [complaintDetails, setComplaintDetails] = useState('');
  const [complaintBusy, setComplaintBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoading(true);
      setNotFoundOrPrivate(false);

      let prof: Profile | null = null;
      if (isViewingOwn) {
        if (!user) {
          setLoading(false);
          return;
        }
        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
        prof = (data as Profile | null) ?? null;
      } else if (routeUsername) {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .ilike('username', routeUsername)
          .maybeSingle();
        prof = (data as Profile | null) ?? null;
      }

      if (!active) return;
      if (!prof) {
        setNotFoundOrPrivate(true);
        setLoading(false);
        return;
      }

      setTargetProfile(prof);
      if (isViewingOwn) {
        setEditUsername(prof.username);
        setEditDisplayName(prof.display_name);
        setEditBio(prof.bio || '');
        setEditPublic(prof.is_public);
      }

      const [statRes, achAllRes, uaRes, sessRes, catRes] = await Promise.all([
        supabase.from('user_statistics').select('*').eq('user_id', prof.id).maybeSingle(),
        supabase.from('achievements').select('*').order('xp_reward'),
        supabase.from('user_achievements').select('*').eq('user_id', prof.id),
        supabase
          .from('quiz_sessions')
          .select('*, quiz_categories(name, slug, color)')
          .eq('user_id', prof.id)
          .eq('status', 'completed')
          .order('completed_at', { ascending: false })
          .limit(10),
        supabase.from('quiz_categories').select('*'),
      ]);

      if (isViewingOwn && user) {
        const { count } = await supabase
          .from('friendships')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'accepted')
          .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
        if (active) setFriendsCount(count || 0);
      }

      if (!active) return;
      setTargetStats((statRes.data as UserStatistics | null) ?? null);
      setAllAchievements((achAllRes.data as Achievement[]) || []);
      const uMap: Record<string, UserAchievement> = {};
      ((uaRes.data as UserAchievement[]) || []).forEach((ua) => {
        uMap[ua.achievement_id] = ua;
      });
      setUnlockedMap(uMap);
      setSessions((sessRes.data as QuizSessionRecord[]) || []);
      setCategories((catRes.data as QuizCategory[]) || []);
      setLoading(false);
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, [isViewingOwn, routeUsername, user]);

  useEffect(() => {
    if (mySettings) {
      setSoundEnabled(mySettings.sound_enabled);
      setNotificationsEnabled(mySettings.notifications_enabled);
      setKeyboardShortcuts(mySettings.keyboard_shortcuts);
    }
  }, [mySettings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !targetProfile) return;

    const cleanU = editUsername.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanU)) {
      pushToast({
        kind: 'error',
        title: 'Geçersiz kullanıcı adı',
        description: '3–24 karakter arası harf, rakam veya alt çizgi (_) kullanın.',
      });
      return;
    }

    setSavingProfile(true);
    try {
      const { error: pErr } = await supabase
        .from('profiles')
        .update({
          username: cleanU,
          display_name: editDisplayName.trim() || cleanU,
          bio: editBio.trim().slice(0, 220),
          is_public: editPublic,
        })
        .eq('id', user.id);
      if (pErr) throw new Error(pErr.message);

      const { error: sErr } = await supabase
        .from('user_settings')
        .upsert({
          user_id: user.id,
          theme,
          sound_enabled: soundEnabled,
          notifications_enabled: notificationsEnabled,
          keyboard_shortcuts: keyboardShortcuts,
          profile_visibility: editPublic ? 'public' : 'private',
        });
      if (sErr) throw new Error(sErr.message);

      updateSettingsLocal({
        theme,
        sound_enabled: soundEnabled,
        notifications_enabled: notificationsEnabled,
        keyboard_shortcuts: keyboardShortcuts,
        profile_visibility: editPublic ? 'public' : 'private',
      });
      await refreshUserData();
      setTargetProfile((prev) =>
        prev
          ? {
              ...prev,
              username: cleanU,
              display_name: editDisplayName.trim() || cleanU,
              bio: editBio.trim().slice(0, 220),
              is_public: editPublic,
            }
          : null
      );
      pushToast({ kind: 'success', title: 'Profil ve ayarlar kaydedildi!' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Kaydedilemedi',
        description: err instanceof Error ? err.message : 'Kullanıcı adı zaten kullanımda olabilir.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 2 * 1024 * 1024) {
      pushToast({ kind: 'error', title: 'Dosya çok büyük', description: 'En fazla 2 MB boyutunda görsel yükleyebilirsin.' });
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
      const filePath = `${user.id}/avatar.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type });
      if (upErr) throw new Error(upErr.message);

      const { data: pubData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const cacheBustedUrl = `${pubData.publicUrl}?t=${Date.now()}`;

      const { error: profErr } = await supabase
        .from('profiles')
        .update({ avatar_url: cacheBustedUrl })
        .eq('id', user.id);
      if (profErr) throw new Error(profErr.message);

      setTargetProfile((prev) => (prev ? { ...prev, avatar_url: cacheBustedUrl } : null));
      await refreshUserData();
      pushToast({ kind: 'success', title: 'Profil fotoğrafın güncellendi!' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Fotoğraf yüklenemedi',
        description: err instanceof Error ? err.message : 'Storage hatası.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!myProfile || deleteConfirmText.trim() !== myProfile.username) return;
    setDeleting(true);
    try {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw new Error(error.message);
      await signOut();
      pushToast({ kind: 'info', title: 'Hesabın kalıcı olarak silindi.' });
      navigate('/', { replace: true });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Hesap silinemedi',
        description: err instanceof Error ? err.message : 'Hata oluştu.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleComplaintSubmit = async () => {
    if (!user || !targetProfile) return;
    setComplaintBusy(true);
    try {
      const { error } = await supabase.from('user_complaints').insert({
        reporter_id: user.id,
        reported_user_id: targetProfile.id,
        reason: complaintReason,
        details: complaintDetails.trim(),
      });
      if (error) throw new Error(error.message);
      pushToast({ kind: 'success', title: 'Şikâyet moderasyon ekibine iletildi.' });
      setComplaintOpen(false);
      setComplaintDetails('');
    } catch (err) {
      pushToast({ kind: 'error', title: 'Gönderilemedi', description: err instanceof Error ? err.message : 'Hata' });
    } finally {
      setComplaintBusy(false);
    }
  };

  if (isViewingOwn && !user) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon="User"
          title="Profilini Görüntülemek İçin Giriş Yap"
          description="Kullanıcı adını özelleştir, avatar yükle, rozetlerini sergile ve gizlilik ayarlarını yönet."
          action={
            <Link to="/auth" className="za-btn-primary px-6 py-3 text-sm inline-flex items-center gap-2">
              <LogIn className="w-4 h-4" /> Giriş Yap / Kayıt Ol
            </Link>
          }
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (notFoundOrPrivate || !targetProfile) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon="Lock"
          title="Profil Bulunamadı veya Gizli"
          description="Bu kullanıcı profilini gizli olarak ayarlamış olabilir ya da böyle bir kullanıcı adı mevcut değil."
          action={
            <Link to="/leaderboard" className="za-btn-secondary px-5 py-2.5 text-sm inline-block">
              Sıralamaya Dön
            </Link>
          }
        />
      </div>
    );
  }

  const lvlInfo = getLevelProgress(targetProfile.total_xp, targetProfile.level);
  const topCategories = Object.entries(targetStats?.category_stats || {})
    .map(([id, entry]) => ({
      id,
      name: categories.find((c) => c.id === id)?.name || 'Kategori',
      accuracy: entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0,
      played: entry.played,
    }))
    .sort((a, b) => b.accuracy - a.accuracy)
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Profile Hero Header */}
      <div className="za-card p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="relative self-start">
            <Avatar url={targetProfile.avatar_url} name={targetProfile.display_name} size="xl" />
            {isViewingOwn && (
              <label
                className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center cursor-pointer shadow-lg transition-colors"
                title="Profil fotoğrafı yükle"
              >
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarUpload}
                  disabled={uploadingAvatar}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold">{targetProfile.display_name}</h1>
              <Badge variant="violet">
                Sv. {targetProfile.level} · {getRankTitle(targetProfile.level)}
              </Badge>
              {targetProfile.role === 'admin' && <Badge variant="amber">Admin</Badge>}
              {isViewingOwn && (
                <Badge variant={targetProfile.is_public ? 'emerald' : 'default'}>
                  {targetProfile.is_public ? (
                    <>
                      <Eye className="w-3 h-3" /> Herkese Açık
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3 h-3" /> Gizli Profil
                    </>
                  )}
                </Badge>
              )}
            </div>
            <p className="text-sm text-[var(--text-muted)]">@{targetProfile.username}</p>
            {targetProfile.bio && (
              <p className="text-sm text-[var(--text-secondary)] max-w-xl">{targetProfile.bio}</p>
            )}
            <div className="max-w-md pt-1 space-y-1">
              <div className="flex justify-between text-xs font-mono-num text-[var(--text-secondary)]">
                <span>{formatNumber(targetProfile.total_xp)} XP</span>
                <span>%{lvlInfo.percent} (Sonraki Sv: {formatNumber(lvlInfo.neededForNext)} XP)</span>
              </div>
              <ProgressBar value={lvlInfo.percent} heightClass="h-2" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 md:grid-cols-2 gap-3 shrink-0">
          <div className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] text-center">
            <p className="text-[11px] text-[var(--text-muted)]">Puan</p>
            <p className="text-base font-bold font-mono-num text-violet-400">
              {formatNumber(targetProfile.total_score)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] text-center">
            <p className="text-[11px] text-[var(--text-muted)]">Seri</p>
            <p className="text-base font-bold font-mono-num text-amber-400 inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 fill-amber-400" /> {targetProfile.current_streak}g
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] text-center">
            <p className="text-[11px] text-[var(--text-muted)]">Doğruluk</p>
            <p className="text-base font-bold font-mono-num text-emerald-400">
              %{Math.round(Number(targetStats?.accuracy_rate || 0))}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] text-center">
            <p className="text-[11px] text-[var(--text-muted)]">
              {isViewingOwn ? 'Arkadaşlar' : 'Oyun'}
            </p>
            <p className="text-base font-bold font-mono-num">
              {isViewingOwn ? friendsCount : formatNumber(targetStats?.total_games_played)}
            </p>
          </div>
        </div>
      </div>

      {!isViewingOwn && user && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setComplaintOpen(true)}
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-rose-400 inline-flex items-center gap-1.5"
          >
            <Flag className="w-3.5 h-3.5" /> Kullanıcıyı Şikâyet Et
          </button>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Achievements & Best Categories & History */}
        <div className={`${isViewingOwn ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-6`}>
          {/* Achievements Gallery */}
          <div className="za-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                Başarımlar & Rozetler
              </h2>
              <Badge variant="amber">
                {Object.keys(unlockedMap).length} / {allAchievements.length}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {allAchievements.map((ach) => {
                const isUnlocked = Boolean(unlockedMap[ach.id]);
                return (
                  <div
                    key={ach.id}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 transition-opacity ${
                      isUnlocked
                        ? 'bg-amber-500/8 border-amber-500/30'
                        : 'bg-[var(--bg-surface-elevated)]/40 border-[var(--border-subtle)] opacity-50'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isUnlocked
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      {isUnlocked ? (
                        <DynamicIcon name={ach.icon} className="w-5 h-5" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{ach.title}</p>
                      <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 mt-0.5">
                        {ach.description}
                      </p>
                      <p className="text-[10px] font-mono-num text-violet-400 font-semibold mt-1">
                        +{ach.xp_reward} XP · {ach.badge_tier.toUpperCase()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Best Categories + Recent Games */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="za-card p-5 space-y-3.5">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Trophy className="w-4.5 h-4.5 text-violet-400" />
                En İyi Kategoriler
              </h2>
              {topCategories.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">Henüz kategori istatistiği oluşmadı.</p>
              ) : (
                <div className="space-y-3">
                  {topCategories.map((c) => (
                    <div key={c.id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold">{c.name}</span>
                        <span className="font-mono-num text-[var(--text-secondary)]">
                          %{c.accuracy} ({c.played} oyun)
                        </span>
                      </div>
                      <ProgressBar value={c.accuracy} heightClass="h-1.5" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="za-card p-5 space-y-3.5">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Gamepad2 className="w-4.5 h-4.5 text-sky-400" />
                Son Oyun Geçmişi
              </h2>
              {sessions.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">Henüz oyun geçmişi bulunmuyor.</p>
              ) : (
                <div className="space-y-2">
                  {sessions.slice(0, 5).map((s) => (
                    <div
                      key={s.id}
                      className="p-2.5 rounded-lg bg-[var(--bg-surface-elevated)]/75 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold truncate">
                        {s.quiz_categories?.name || SUB_MODE_LABELS[s.sub_mode] || MODE_LABELS[s.mode]}
                      </span>
                      <span className="font-mono-num text-violet-400 font-bold shrink-0">
                        {formatNumber(s.score)} p ({s.correct_count}/{s.total_questions})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Own Profile Settings & Privacy Column */}
        {isViewingOwn && (
          <div className="space-y-6">
            <form onSubmit={handleSaveProfile} className="za-card p-5 space-y-4">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Settings className="w-4.5 h-4.5 text-violet-400" />
                Profil & Gizlilik Ayarları
              </h2>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Kullanıcı Adı</label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="za-input"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Görünen Ad</label>
                <input
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="za-input"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Hakkımda</label>
                <textarea
                  rows={2}
                  maxLength={220}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="Kısa bir biyografi yaz..."
                  className="za-input"
                />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)] text-xs">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <div>
                    <p className="font-semibold">Herkese Açık Profil</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Kapatırsan sıralama ve aramalarda görünmezsin
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={editPublic}
                    onChange={(e) => setEditPublic(e.target.checked)}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-semibold">Koyu Tema (Dark Mode)</span>
                  <input
                    type="checkbox"
                    checked={theme === 'dark'}
                    onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-semibold">Klavye Kısayolları (1-4)</span>
                  <input
                    type="checkbox"
                    checked={keyboardShortcuts}
                    onChange={(e) => setKeyboardShortcuts(e.target.checked)}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-semibold">Ses & Geri Bildirim</span>
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={(e) => setSoundEnabled(e.target.checked)}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-semibold">Bildirimler</span>
                  <input
                    type="checkbox"
                    checked={notificationsEnabled}
                    onChange={(e) => setNotificationsEnabled(e.target.checked)}
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="za-btn-primary w-full py-2.5 text-sm inline-flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
              </button>
            </form>

            {/* Quick Friends Link */}
            <Link
              to="/arena"
              className="za-card-interactive p-4 flex items-center justify-between text-sm font-semibold"
            >
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-400" />
                Arkadaşlarını Yönet ({friendsCount})
              </span>
              <span className="text-violet-400">→</span>
            </Link>

            {/* Danger Zone: Account Deletion */}
            <div className="za-card p-5 border-rose-500/25 space-y-3">
              <h3 className="text-sm font-bold text-rose-500 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> Tehlikeli Bölge
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Hesabını sildiğinde tüm skorların, başarımların ve profil verilerin kalıcı olarak kaldırılır.
              </p>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-rose-500 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Hesabımı Kalıcı Olarak Sil
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Account Confirmation Modal */}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Hesabı Kalıcı Olarak Sil"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Bu işlem geri alınamaz. Devam etmek için kullanıcı adını (
            <strong className="text-[var(--text-primary)]">{myProfile?.username}</strong>) aşağıya yaz:
          </p>
          <input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder={myProfile?.username}
            className="za-input"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteOpen(false)} className="za-btn-secondary px-4 py-2 text-sm">
              Vazgeç
            </button>
            <button
              type="button"
              disabled={deleting || deleteConfirmText.trim() !== myProfile?.username}
              onClick={() => void handleDeleteAccount()}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-sm font-semibold"
            >
              {deleting ? 'Siliniyor...' : 'Hesabı Sil'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Complaint Modal */}
      <Modal
        open={complaintOpen}
        onClose={() => setComplaintOpen(false)}
        title={`@${targetProfile.username} Hakkında Şikâyet`}
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Neden</label>
            <select
              value={complaintReason}
              onChange={(e) => setComplaintReason(e.target.value)}
              className="za-input"
            >
              <option value="Uygunsuz kullanıcı adı veya profil">Uygunsuz kullanıcı adı veya profil</option>
              <option value="Spam veya taciz">Spam veya taciz</option>
              <option value="Şüpheli skor / kural ihlali">Şüpheli skor / kural ihlali</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Detay</label>
            <textarea
              rows={3}
              value={complaintDetails}
              onChange={(e) => setComplaintDetails(e.target.value)}
              className="za-input"
              placeholder="İsteğe bağlı açıklama..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setComplaintOpen(false)} className="za-btn-secondary px-4 py-2 text-sm">
              İptal
            </button>
            <button
              type="button"
              disabled={complaintBusy}
              onClick={() => void handleComplaintSubmit()}
              className="za-btn-primary px-4 py-2 text-sm"
            >
              {complaintBusy ? 'Gönderiliyor...' : 'Gönder'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
