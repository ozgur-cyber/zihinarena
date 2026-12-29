import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Brain,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  User,
  UserCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../stores/useAuthStore';
import { useToastStore } from '../stores/useToastStore';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUserData } = useAuthStore();
  const { pushToast } = useToastStore();

  const initialMode = (params.get('mode') as AuthMode) || 'login';
  const [mode, setMode] = useState<AuthMode>(
    ['login', 'register', 'forgot', 'reset'].includes(initialMode) ? initialMode : 'login'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Detect Supabase password recovery hash/event
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('reset');
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user && mode !== 'reset') {
      navigate('/', { replace: true });
    }
  }, [user, mode, navigate]);

  const buildRedirectUrl = (path: string) => {
    const base = import.meta.env.BASE_URL || '/';
    return `${window.location.origin}${base.replace(/\/$/, '')}${path}`;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) throw new Error(err.message);
      await refreshUserData();
      pushToast({ kind: 'success', title: 'Tekrar hoş geldin!', description: 'Oturumun güvenli şekilde açıldı.' });
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.includes('Invalid login')
            ? 'E-posta veya parola hatalı.'
            : err.message.includes('Email not confirmed')
              ? 'Lütfen önce e-posta adresine gönderilen doğrulama bağlantısına tıkla.'
              : err.message
          : 'Giriş yapılamadı.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanUser = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
      setError('Kullanıcı adı 3–24 karakter olmalı ve yalnızca harf, rakam veya alt çizgi (_) içermelidir.');
      return;
    }
    if (password.length < 6) {
      setError('Parola en az 6 karakter olmalıdır.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Parolalar birbiriyle eşleşmiyor.');
      return;
    }

    setBusy(true);
    try {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: buildRedirectUrl('/auth?mode=login'),
          data: {
            username: cleanUser,
            display_name: displayName.trim() || cleanUser,
          },
        },
      });
      if (err) throw new Error(err.message);

      if (data.session) {
        await refreshUserData();
        pushToast({
          kind: 'success',
          title: 'Hesabın oluşturuldu!',
          description: 'ZihinArena\'ya hoş geldin.',
        });
        navigate('/', { replace: true });
      } else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError(
          'Bu e-posta adresi zaten kayıtlı ve doğrulanmış! "Giriş Yap" sekmesinden mevcut parolanla giriş yapabilir veya "Şifremi Unuttum" ile parolanı yenileyebilirsin.'
        );
      } else {
        setInfoMessage(
          'Kayıt başarılı! E-posta adresine bir doğrulama bağlantısı gönderdik. Lütfen gelen kutunu (ve Spam/Gereksiz klasörünü) kontrol ederek hesabını doğrula.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt işlemi başarısız oldu.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: buildRedirectUrl('/auth?mode=login') },
      });
      if (err) throw new Error(err.message);
      setInfoMessage('Doğrulama e-postası tekrar gönderildi. Lütfen gelen kutunu ve Spam klasörünü kontrol et.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-posta tekrar gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: buildRedirectUrl('/auth?mode=reset'),
      });
      if (err) throw new Error(err.message);
      setInfoMessage('Şifre yenileme bağlantısı e-posta adresine gönderildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bağlantı gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Yeni parola en az 6 karakter olmalıdır.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Parolalar eşleşmiyor.');
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw new Error(err.message);
      pushToast({ kind: 'success', title: 'Parolan güncellendi', description: 'Yeni parolanla devam edebilirsin.' });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Parola güncellenemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[80dvh] flex flex-col items-center justify-center py-6 px-4">
      <div className="w-full max-w-md space-y-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Ana Sayfaya Dön
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="za-card p-6 sm:p-8 space-y-6"
        >
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-violet-600/30">
              <Brain className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold">
              {mode === 'login' && 'ZihinArena\'ya Giriş Yap'}
              {mode === 'register' && 'Ücretsiz Hesap Oluştur'}
              {mode === 'forgot' && 'Şifremi Unuttum'}
              {mode === 'reset' && 'Yeni Parola Belirle'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {mode === 'login' && 'İstatistiklerine, günlük serilerine ve 1v1 arenaya devam et.'}
              {mode === 'register' && 'Skorlarını kaydet, seviye atla ve arkadaşlarınla yarış.'}
              {mode === 'forgot' && 'E-posta adresini gir, şifre yenileme bağlantısı gönderelim.'}
              {mode === 'reset' && 'Hesabın için güçlü bir yeni parola oluştur.'}
            </p>
          </div>

          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); setInfoMessage(null); }}
                className={`py-2 text-sm font-semibold rounded-lg transition-all ${
                  mode === 'login'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(null); setInfoMessage(null); }}
                className={`py-2 text-sm font-semibold rounded-lg transition-all ${
                  mode === 'register'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Kayıt Ol
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-sm text-rose-500 dark:text-rose-300">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-sm text-emerald-600 dark:text-emerald-300 space-y-2">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
              {mode === 'register' && email.trim() && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResendConfirmation()}
                  className="text-xs font-bold underline hover:opacity-80 ml-7"
                >
                  Doğrulama e-postasını tekrar gönder
                </button>
              )}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">E-posta</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@eposta.com"
                    className="za-input pl-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Parola</label>
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setError(null); setInfoMessage(null); }}
                    className="text-xs font-semibold text-violet-400 hover:underline"
                  >
                    Şifremi Unuttum
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="za-input pl-10"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[var(--border-strong)] accent-violet-600"
                />
                Oturumu açık tut
              </label>

              <button type="submit" disabled={busy} className="za-btn-primary w-full py-3 text-sm">
                {busy ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Kullanıcı Adı</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="zihin_ustasi"
                      className="za-input pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Görünen Ad</label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Ad Soyad"
                      className="za-input pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">E-posta</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@eposta.com"
                    className="za-input pl-10"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Parola</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="En az 6 karakter"
                    className="za-input pl-10"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Parola (Tekrar)</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Parolayı tekrar gir"
                    className="za-input pl-10"
                  />
                </div>
              </div>

              <button type="submit" disabled={busy} className="za-btn-primary w-full py-3 text-sm mt-1">
                {busy ? 'Hesap Oluşturuluyor...' : 'Kayıt Ol'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">E-posta Adresin</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@eposta.com"
                  className="za-input"
                />
              </div>
              <button type="submit" disabled={busy} className="za-btn-primary w-full py-3 text-sm">
                {busy ? 'Gönderiliyor...' : 'Yenileme Bağlantısı Gönder'}
              </button>
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); setInfoMessage(null); }}
                className="w-full text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Giriş ekranına dön
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Yeni Parola</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="za-input"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Yeni Parola (Tekrar)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="za-input"
                />
              </div>
              <button type="submit" disabled={busy} className="za-btn-primary w-full py-3 text-sm">
                {busy ? 'Güncelleniyor...' : 'Parolamı Güncelle'}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </main>
  );
}
