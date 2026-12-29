import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  LogIn,
  Play,
  Plus,
  Search,
  Swords,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type {
  FriendshipRecord,
  MultiplayerParticipant,
  MultiplayerRoom,
  QuizCategory,
  SanitizedQuestion,
} from '../lib/types';
import { useAuthStore } from '../stores/useAuthStore';
import { useToastStore } from '../stores/useToastStore';
import { formatNumber } from '../lib/scoring';
import { Avatar, Badge, EmptyState, ProgressBar } from '../components/ui/Primitives';

interface SearchUserItem {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  total_score: number;
  current_streak: number;
}

export function ArenaPage() {
  const { user, refreshUserData } = useAuthStore();
  const { pushToast } = useToastStore();

  const [tab, setTab] = useState<'arena' | 'friends'>('arena');
  const [categories, setCategories] = useState<QuizCategory[]>([]);

  // Multiplayer Lobby & Match State
  const [selectedCat, setSelectedCat] = useState('mixed');
  const [qCount, setQCount] = useState(10);
  const [timePerQ, setTimePerQ] = useState(15);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  const [activeRoom, setActiveRoom] = useState<MultiplayerRoom | null>(null);
  const [participants, setParticipants] = useState<MultiplayerParticipant[]>([]);
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [answerFeedback, setAnswerFeedback] = useState<{
    selected: number;
    isCorrect: boolean;
    correctIndex: number;
    points: number;
  } | null>(null);
  const [finishedLocal, setFinishedLocal] = useState(false);
  const [copied, setCopied] = useState(false);
  const qStartRef = useRef<number>(Date.now());

  // Friends State
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUserItem[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    supabase
      .from('quiz_categories')
      .select('*')
      .eq('group_type', 'general_knowledge')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => setCategories((data as QuizCategory[]) || []));
  }, []);

  const loadFriends = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('friendships')
      .select(
        '*, requester:profiles!friendships_requester_id_fkey(id,username,display_name,avatar_url,level,total_score,current_streak), addressee:profiles!friendships_addressee_id_fkey(id,username,display_name,avatar_url,level,total_score,current_streak)'
      )
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
      .order('created_at', { ascending: false });
    setFriendships((data as unknown as FriendshipRecord[]) || []);
  }, [user]);

  useEffect(() => {
    if (user) void loadFriends();
  }, [user, loadFriends]);

  const loadParticipants = useCallback(async (roomId: string) => {
    const { data } = await supabase
      .from('multiplayer_participants')
      .select('*, profiles(id,username,display_name,avatar_url,level)')
      .eq('room_id', roomId)
      .order('score', { ascending: false });
    setParticipants((data as unknown as MultiplayerParticipant[]) || []);
  }, []);

  const loadRoomQuestions = useCallback(async (roomId: string) => {
    const { data, error } = await supabase.rpc('get_multiplayer_questions', {
      p_room_id: roomId,
    });
    if (!error && Array.isArray(data) && data.length > 0) {
      setQuestions(data as SanitizedQuestion[]);
      setQIdx(0);
      setTimeLeft((data as SanitizedQuestion[])[0].time_limit_seconds || 15);
      qStartRef.current = Date.now();
    }
  }, []);

  // Subscribe to Supabase Realtime for active multiplayer room & live scores
  useEffect(() => {
    if (!activeRoom?.id) return;
    const roomId = activeRoom.id;

    void loadParticipants(roomId);
    if (activeRoom.status === 'in_progress' && questions.length === 0) {
      void loadRoomQuestions(roomId);
    }

    const channel = supabase
      .channel(`za-room-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'multiplayer_rooms', filter: `id=eq.${roomId}` },
        (payload) => {
          const updated = payload.new as MultiplayerRoom;
          if (!updated?.id) return;
          setActiveRoom(updated);
          if (updated.status === 'in_progress') {
            void loadRoomQuestions(roomId);
          }
          if (updated.status === 'completed') {
            void loadParticipants(roomId);
            void refreshUserData();
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'multiplayer_participants', filter: `room_id=eq.${roomId}` },
        () => {
          void loadParticipants(roomId);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeRoom?.id, activeRoom?.status, loadParticipants, loadRoomQuestions, questions.length, refreshUserData]);

  const handleCreateRoom = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('create_multiplayer_room', {
        p_category_slug: selectedCat === 'mixed' ? null : selectedCat,
        p_question_count: qCount,
        p_time_per_question: timePerQ,
      });
      if (error) throw new Error(error.message);
      setActiveRoom(data as MultiplayerRoom);
      setQuestions([]);
      setFinishedLocal(false);
      setAnswerFeedback(null);
      pushToast({
        kind: 'success',
        title: `Oda Kuruldu: ${data.room_code}`,
        description: 'Kodu arkadaşınla paylaş, katıldığında yarışmayı başlat!',
      });
    } catch (err) {
      pushToast({ kind: 'error', title: 'Oda kurulamadı', description: err instanceof Error ? err.message : 'Hata' });
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('join_multiplayer_room', {
        p_room_code: joinCode.trim().toUpperCase(),
      });
      if (error) throw new Error(error.message);
      setActiveRoom(data as MultiplayerRoom);
      setQuestions([]);
      setFinishedLocal(false);
      setAnswerFeedback(null);
      setJoinCode('');
      pushToast({ kind: 'success', title: 'Odaya katıldın!', description: 'Kurucu yarışmayı başlattığında sorular otomatik açılacak.' });
    } catch (err) {
      pushToast({ kind: 'error', title: 'Odaya katılınamadı', description: err instanceof Error ? err.message : 'Hata' });
    } finally {
      setBusy(false);
    }
  };

  const handleStartRoom = async () => {
    if (!activeRoom) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('start_multiplayer_room', {
        p_room_id: activeRoom.id,
      });
      if (error) throw new Error(error.message);
    } catch (err) {
      pushToast({ kind: 'error', title: 'Başlatılamadı', description: err instanceof Error ? err.message : 'Hata' });
    } finally {
      setBusy(false);
    }
  };

  const currentQ = questions[qIdx];

  const handleAnswer = useCallback(
    async (optIdx: number) => {
      if (!activeRoom || !currentQ || answerFeedback || finishedLocal) return;
      const elapsedMs = Math.max(250, Date.now() - qStartRef.current);
      try {
        const { data, error } = await supabase.rpc('submit_multiplayer_answer', {
          p_room_id: activeRoom.id,
          p_question_id: currentQ.id,
          p_selected_option_index: optIdx,
          p_response_time_ms: elapsedMs,
        });
        if (error) throw new Error(error.message);

        setAnswerFeedback({
          selected: optIdx,
          isCorrect: Boolean(data.is_correct),
          correctIndex: data.correct_option_index,
          points: data.points_earned || 0,
        });

        window.setTimeout(() => {
          if (qIdx + 1 >= questions.length) {
            setFinishedLocal(true);
            void loadParticipants(activeRoom.id);
          } else {
            const next = qIdx + 1;
            setQIdx(next);
            setAnswerFeedback(null);
            setTimeLeft(questions[next].time_limit_seconds || activeRoom.time_per_question);
            qStartRef.current = Date.now();
          }
        }, 1200);
      } catch (err) {
        pushToast({ kind: 'error', title: 'Cevap iletilemedi', description: err instanceof Error ? err.message : 'Hata' });
      }
    },
    [activeRoom, currentQ, answerFeedback, finishedLocal, qIdx, questions, loadParticipants, pushToast]
  );

  // Match timer
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'in_progress' || !currentQ || answerFeedback || finishedLocal) return;
    if (timeLeft <= 0) {
      void handleAnswer(-1);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [activeRoom, currentQ, answerFeedback, finishedLocal, timeLeft, handleAnswer]);

  const copyRoomCode = () => {
    if (!activeRoom) return;
    void navigator.clipboard.writeText(activeRoom.room_code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  // Friends Actions
  const handleSearchUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const { data, error } = await supabase.rpc('search_users', {
        p_query: searchQuery.trim(),
      });
      if (error) throw new Error(error.message);
      setSearchResults((data as SearchUserItem[]) || []);
    } finally {
      setSearching(false);
    }
  };

  const handleSendFriendRequest = async (targetId: string) => {
    if (!user) return;
    const { error } = await supabase.from('friendships').insert({
      requester_id: user.id,
      addressee_id: targetId,
      status: 'pending',
    });
    if (error) {
      pushToast({ kind: 'error', title: 'İstek gönderilemedi', description: 'Zaten bir arkadaşlık isteği mevcut olabilir.' });
    } else {
      pushToast({ kind: 'success', title: 'Arkadaşlık isteği gönderildi!' });
      void loadFriends();
    }
  };

  const handleRespondFriend = async (id: string, status: 'accepted' | 'declined') => {
    const { error } = await supabase.from('friendships').update({ status }).eq('id', id);
    if (!error) {
      pushToast({ kind: 'success', title: status === 'accepted' ? 'Arkadaş eklendi!' : 'İstek reddedildi' });
      void loadFriends();
    }
  };

  const handleRemoveFriend = async (id: string) => {
    await supabase.from('friendships').delete().eq('id', id);
    void loadFriends();
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon="Swords"
          title="1v1 Arena ve Sosyal Özellikler İçin Giriş Yap"
          description="Gerçek zamanlı 1v1 düello odaları kurmak, oda koduyla katılmak ve arkadaş eklemek için hesabınla oturum aç."
          action={
            <Link to="/auth" className="za-btn-primary px-6 py-3 text-sm inline-flex items-center gap-2">
              <LogIn className="w-4 h-4" />
              Giriş Yap / Kayıt Ol
            </Link>
          }
        />
      </div>
    );
  }

  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');
  const incomingRequests = friendships.filter((f) => f.status === 'pending' && f.addressee_id === user.id);
  const outgoingRequests = friendships.filter((f) => f.status === 'pending' && f.requester_id === user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <Swords className="w-7 h-7 text-violet-400" />
            1v1 Arena & Sosyal
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Gerçek zamanlı multiplayer quiz odaları ve arkadaşlık ağı. Tüm skorlar sunucuda doğrulanır.
          </p>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setTab('arena')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              tab === 'arena' ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            1v1 Canlı Arena
          </button>
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${
              tab === 'friends' ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            Arkadaşlar
            {incomingRequests.length > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white">
                {incomingRequests.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: REAL-TIME 1V1 ARENA */}
      {tab === 'arena' && (
        <>
          {!activeRoom ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Create Room Card */}
              <div className="za-card p-6 space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold">Yeni 1v1 Odası Oluştur</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Ayarlarını seç ve oda kodunu arkadaşına gönder.
                    </p>
                  </div>
                </div>

                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">Kategori</label>
                    <select
                      value={selectedCat}
                      onChange={(e) => setSelectedCat(e.target.value)}
                      className="za-input"
                    >
                      <option value="mixed">Karışık (Tüm Genel Kültür)</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.slug}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[var(--text-secondary)]">Soru Sayısı</label>
                      <select
                        value={qCount}
                        onChange={(e) => setQCount(Number(e.target.value))}
                        className="za-input"
                      >
                        <option value={5}>5 Soru (Hızlı)</option>
                        <option value={10}>10 Soru (Standart)</option>
                        <option value={15}>15 Soru (Maraton)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[var(--text-secondary)]">Soru Süresi</label>
                      <select
                        value={timePerQ}
                        onChange={(e) => setTimePerQ(Number(e.target.value))}
                        className="za-input"
                      >
                        <option value={10}>10 saniye</option>
                        <option value={15}>15 saniye</option>
                        <option value={20}>20 saniye</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCreateRoom()}
                  disabled={busy}
                  className="za-btn-primary w-full py-3 text-sm"
                >
                  {busy ? 'Oda Oluşturuluyor...' : 'Oda Oluştur'}
                </button>
              </div>

              {/* Join Room Card */}
              <div className="za-card p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
                      <Swords className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold">Oda Koduyla Katıl</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Arkadaşının paylaştığı 6 haneli oda kodunu gir.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleJoinRoom} className="space-y-4">
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="ÖRN: A7K9M2"
                      className="za-input text-center font-mono-num text-2xl tracking-[0.25em] uppercase py-4"
                    />
                    <button type="submit" disabled={busy || joinCode.trim().length < 4} className="za-btn-primary w-full py-3 text-sm">
                      {busy ? 'Katılınıyor...' : 'Odaya Katıl'}
                    </button>
                  </form>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  <strong>Güvenli Yarışma:</strong> Tüm soru cevapları ve hız puanları Supabase PostgreSQL üzerinde doğrulanır; istemci skor gönderemez.
                </div>
              </div>
            </div>
          ) : (
            /* ACTIVE ROOM VIEW (Waiting / In-Progress / Completed) */
            <div className="max-w-3xl mx-auto space-y-5">
              {/* Live Scoreboard Header */}
              <div className="za-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Badge variant="violet">ODA: {activeRoom.room_code}</Badge>
                    <button
                      type="button"
                      onClick={copyRoomCode}
                      className="za-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Kopyalandı' : 'Kodu Kopyala'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveRoom(null);
                      setQuestions([]);
                      setFinishedLocal(false);
                    }}
                    className="text-xs font-semibold text-[var(--text-muted)] hover:text-rose-400"
                  >
                    Odadan Ayrıl
                  </button>
                </div>

                {/* Live Participants Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {participants.map((p, idx) => (
                    <div
                      key={p.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        p.user_id === user.id
                          ? 'bg-violet-500/12 border-violet-500/35'
                          : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {activeRoom.status === 'completed' && idx === 0 && (
                          <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                        )}
                        <Avatar
                          url={p.profiles?.avatar_url}
                          name={p.profiles?.display_name || 'Oyuncu'}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">
                            {p.profiles?.display_name || 'Oyuncu'}
                            {p.user_id === user.id && ' (Sen)'}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                            {p.answered_count}/{activeRoom.question_count} soru · {p.correct_count} doğru
                          </p>
                        </div>
                      </div>
                      <p className="text-lg font-bold font-mono-num text-violet-400 shrink-0">
                        {formatNumber(p.score)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* WAITING LOBBY */}
              {activeRoom.status === 'waiting' && (
                <div className="za-card p-6 sm:p-8 text-center space-y-5">
                  <p className="text-xs uppercase tracking-widest text-[var(--text-muted)] font-semibold">
                    Oda Kodu
                  </p>
                  <p className="font-mono-num text-4xl sm:text-5xl font-extrabold tracking-[0.25em] text-violet-400">
                    {activeRoom.room_code}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {participants.length < 2
                      ? 'Rakibin bu kodu girerek odaya katılması bekleniyor...'
                      : `${participants.length} oyuncu hazır! Yarışma başlatılabilir.`}
                  </p>

                  {activeRoom.host_id === user.id ? (
                    <button
                      type="button"
                      disabled={participants.length < 2 || busy}
                      onClick={() => void handleStartRoom()}
                      className="za-btn-primary px-8 py-3.5 text-sm inline-flex items-center gap-2"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {busy ? 'Başlatılıyor...' : '1v1 Yarışmayı Başlat'}
                    </button>
                  ) : (
                    <Badge variant="amber">Oda kurucusunun başlatması bekleniyor...</Badge>
                  )}
                </div>
              )}

              {/* LIVE MATCH */}
              {activeRoom.status === 'in_progress' && !finishedLocal && currentQ && (
                <motion.div
                  key={currentQ.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="za-card p-6 sm:p-8 space-y-5"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="violet">
                      Soru {qIdx + 1} / {questions.length} · {currentQ.category_name}
                    </Badge>
                    <span className="inline-flex items-center gap-1.5 font-mono-num text-sm font-bold px-2.5 py-1 rounded-lg bg-[var(--bg-surface-elevated)]">
                      <Clock className="w-4 h-4 text-violet-400" /> {timeLeft}s
                    </span>
                  </div>

                  <ProgressBar
                    value={(timeLeft / (currentQ.time_limit_seconds || activeRoom.time_per_question)) * 100}
                    heightClass="h-1.5"
                  />

                  <h2 className="text-lg sm:text-xl font-bold">{currentQ.question_text}</h2>

                  <div className="grid grid-cols-1 gap-3">
                    {currentQ.options.map((opt, idx) => {
                      let style = 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] hover:border-violet-500/50';
                      if (answerFeedback) {
                        if (idx === answerFeedback.correctIndex) {
                          style = 'bg-emerald-500/15 border-emerald-500';
                        } else if (idx === answerFeedback.selected && !answerFeedback.isCorrect) {
                          style = 'bg-rose-500/15 border-rose-500';
                        } else {
                          style = 'opacity-50 border-[var(--border-subtle)]';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={Boolean(answerFeedback)}
                          onClick={() => void handleAnswer(idx)}
                          className={`p-4 rounded-xl border-2 text-left flex items-center justify-between gap-3 transition-all ${style}`}
                        >
                          <span className="font-semibold text-sm sm:text-base">{opt}</span>
                          {answerFeedback && idx === answerFeedback.correctIndex && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          )}
                          {answerFeedback && idx === answerFeedback.selected && !answerFeedback.isCorrect && (
                            <XCircle className="w-5 h-5 text-rose-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* WAITING FOR OPPONENT TO FINISH */}
              {activeRoom.status === 'in_progress' && finishedLocal && (
                <div className="za-card p-8 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                  <h2 className="text-xl font-bold">Tüm Soruları Tamamladın!</h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Diğer oyuncunun bitirmesi bekleniyor. Skor tablosu canlı olarak güncellenmektedir.
                  </p>
                </div>
              )}

              {/* MATCH COMPLETED */}
              {activeRoom.status === 'completed' && (
                <div className="za-card p-8 text-center space-y-4">
                  <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
                  <h2 className="text-2xl font-bold">Yarışma Tamamlandı!</h2>
                  {participants[0] && (
                    <p className="text-sm text-[var(--text-secondary)]">
                      Kazanan:{' '}
                      <strong className="text-violet-400">
                        {participants[0].profiles?.display_name}
                      </strong>{' '}
                      ({formatNumber(participants[0].score)} puan) — XP ve istatistikler profillere işlendi!
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRoom(null);
                      setQuestions([]);
                      setFinishedLocal(false);
                    }}
                    className="za-btn-primary px-6 py-2.5 text-sm"
                  >
                    Yeni 1v1 Yarışma Başlat
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* TAB 2: FRIENDS & USER SEARCH */}
      {tab === 'friends' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Search & Add Friends */}
          <div className="za-card p-6 space-y-5">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Search className="w-5 h-5 text-violet-400" />
              Oyuncu Ara & Arkadaş Ekle
            </h2>

            <form onSubmit={handleSearchUsers} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Kullanıcı adı veya isim ara..."
                className="za-input flex-1"
              />
              <button type="submit" disabled={searching} className="za-btn-primary px-4 text-sm shrink-0">
                {searching ? '...' : 'Ara'}
              </button>
            </form>

            {searchResults.length > 0 && (
              <div className="space-y-2.5">
                {searchResults.map((u) => {
                  const alreadyRel = friendships.some(
                    (f) => f.requester_id === u.id || f.addressee_id === u.id
                  );
                  return (
                    <div
                      key={u.id}
                      className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                    >
                      <Link to={`/profile/${u.username}`} className="flex items-center gap-3 min-w-0">
                        <Avatar url={u.avatar_url} name={u.display_name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{u.display_name}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            @{u.username} · Sv.{u.level}
                          </p>
                        </div>
                      </Link>
                      {alreadyRel ? (
                        <Badge variant="default">Kayıtlı</Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSendFriendRequest(u.id)}
                          className="za-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Ekle
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Incoming Requests */}
            {incomingRequests.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Gelen İstekler ({incomingRequests.length})
                </p>
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3 rounded-xl bg-amber-500/8 border border-amber-500/25 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        url={req.requester?.avatar_url}
                        name={req.requester?.display_name || 'Oyuncu'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{req.requester?.display_name}</p>
                        <p className="text-xs text-[var(--text-muted)]">@{req.requester?.username}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleRespondFriend(req.id, 'accepted')}
                        className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                        aria-label="Kabul et"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRespondFriend(req.id, 'declined')}
                        className="p-2 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500/30"
                        aria-label="Reddet"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {outgoingRequests.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Gönderilen Bekleyen İstekler ({outgoingRequests.length})
                </p>
                {outgoingRequests.map((req) => (
                  <div key={req.id} className="text-xs flex items-center justify-between py-1">
                    <span>@{req.addressee?.username}</span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveFriend(req.id)}
                      className="text-rose-400 hover:underline"
                    >
                      İptal Et
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Friends List */}
          <div className="za-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                Arkadaş Listem
              </h2>
              <Badge variant="emerald">{acceptedFriends.length} Arkadaş</Badge>
            </div>

            {acceptedFriends.length === 0 ? (
              <EmptyState
                icon="UserCheck"
                title="Henüz arkadaşın yok"
                description="Sol taraftan kullanıcı adıyla arkadaşlarını arayıp ekleyebilir ve 1v1 odalarda yarışabilirsin."
              />
            ) : (
              <div className="space-y-2.5">
                {acceptedFriends.map((f) => {
                  const friend = f.requester_id === user.id ? f.addressee : f.requester;
                  if (!friend) return null;
                  return (
                    <div
                      key={f.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                    >
                      <Link to={`/profile/${friend.username}`} className="flex items-center gap-3 min-w-0">
                        <Avatar url={friend.avatar_url} name={friend.display_name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{friend.display_name}</p>
                          <p className="text-xs text-[var(--text-muted)] font-mono-num">
                            Sv.{friend.level} · {formatNumber(friend.total_score)} puan
                          </p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTab('arena');
                            void handleCreateRoom();
                          }}
                          className="za-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1"
                        >
                          <Swords className="w-3.5 h-3.5 text-violet-400" /> Yarış
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRemoveFriend(f.id)}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400"
                          title="Arkadaşlıktan çıkar"
                        >
                          <UserCheck className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
