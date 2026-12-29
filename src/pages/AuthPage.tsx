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
  RefreshCw,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../stores/useAuthStore';
import { useToastStore } from '../stores/useToastStore';

type AuthMode = 'login' | 'register' | 'verify_signup' | 'forgot' | 'verify_recovery' | 'reset';

export function AuthPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUserData } = useAuthStore();
  const { pushToast } = useToastStore();

  const initialMode = (params.get('mode') as AuthMode) || 'login';
  const [mode, setMode] = useState<AuthMode>(
    ['login', 'register', 'verify_signup', 'forgot', 'verify_recovery', 'reset'].includes(initialMode)
      ? initialMode
      : 'login'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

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

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  const clearAlerts = () => {
    setError(null);
    setInfoMessage(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) {
        if (err.message.toLowerCase().includes('email not confirmed')) {
          setMode('verify_signup');
          setInfoMessage(
            'Hesabın henüz doğrulanmamış. E-postana gelen 6 haneli doğrulama kodunu aşağıya gir veya yeni kod iste.'
          );
          return;
        }
        throw new Error(err.message);
      }
      await refreshUserData();
      pushToast({
        kind: 'success',
        title: 'Tekrar hoş geldin!',
        description: 'Oturumun güvenli şekilde açıldı.',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.includes('Invalid login')
            ? 'E-posta veya parola hatalı.'
            : err.message
          : 'Giriş yapılamadı.'
      );
    } finally {
      setBusy(false);
    }
  };

  const buildRedirectUrl = (path: string) => {
    const base = import.meta.env.BASE_URL || '/';
    return `${window.location.origin}${base.replace(/\/$/, '')}${path}`;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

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
          description: "ZihinArena'ya hoş geldin.",
        });
        navigate('/', { replace: true });
      } else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError(
          'Bu e-posta adresi zaten kayıtlı ve doğrulanmış! "Giriş Yap" sekmesinden giriş yapabilir veya "Şifremi Unuttum" kullanabilirsin.'
        );
      } else {
        setOtpCode('');
        setResendCooldown(60);
        setMode('verify_signup');
        setInfoMessage(
          `${email.trim()} adresine 6 haneli doğrulama kodunu gönderdik. Kodu aşağıya girerek hesabını hemen aktifleştir!`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt işlemi başarısız oldu.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    const token = otpCode.replace(/\D/g, '').trim();
    if (token.length < 6) {
      setError('Lütfen e-postana gelen 6 haneli doğrulama kodunu eksiksiz gir.');
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: 'signup',
      });
      if (err) throw new Error(err.message);
      await refreshUserData();
      pushToast({
        kind: 'success',
        title: 'E-posta doğrulandı!',
        description: "ZihinArena'ya hoş geldin.",
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.toLowerCase().includes('expired') || err.message.toLowerCase().includes('invalid')
            ? 'Doğrulama kodu geçersiz veya süresi dolmuş. Lütfen kontrol et ya da yeni kod iste.'
            : err.message
          : 'Kod doğrulanamadı.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResendSignupCode = async () => {
    if (!email.trim() || resendCooldown > 0) return;
    clearAlerts();
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });
      if (err) throw new Error(err.message);
      setResendCooldown(60);
      setInfoMessage('Yeni 6 haneli doğrulama kodu e-posta adresine gönderildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kod tekrar gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (err) throw new Error(err.message);
      setOtpCode('');
      setResendCooldown(60);
      setMode('verify_recovery');
      setInfoMessage(
        `${email.trim()} adresine 6 haneli şifre yenileme kodu gönderdik. Kodu aşağıya girerek yeni parolanı belirle.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kod gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    const token = otpCode.replace(/\D/g, '').trim();
    if (token.length < 6) {
      setError('Lütfen e-postana gelen 6 haneli kodu gir.');
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: 'recovery',
      });
      if (err) throw new Error(err.message);
      setPassword('');
      setConfirmPassword('');
      setMode('reset');
      setInfoMessage('Kod doğrulandı! Şimdi hesabın için yeni bir parola belirle.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.toLowerCase().includes('expired') || err.message.toLowerCase().includes('invalid')
            ? 'Kod geçersiz veya süresi dolmuş. Tekrar kod isteyebilirsin.'
            : err.message
          : 'Kod doğrulanamadı.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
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
      await refreshUserData();
      pushToast({
        kind: 'success',
        title: 'Parolan güncellendi',
        description: 'Yeni parolanla devam edebilirsin.',
      });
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
              {mode === 'verify_signup' || mode === 'verify_recovery' ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <Brain className="w-6 h-6" />
              )}
            </div>
            <h1 className="text-2xl font-bold">
              {mode === 'login' && "ZihinArena'ya Giriş Yap"}
              {mode === 'register' && 'Ücretsiz Hesap Oluştur'}
              {mode === 'verify_signup' && 'Doğrulama Kodunu Gir'}
              {mode === 'forgot' && 'Şifremi Unuttum'}
              {mode === 'verify_recovery' && 'Yenileme Kodunu Gir'}
              {mode === 'reset' && 'Yeni Parola Belirle'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {mode === 'login' && 'İstatistiklerine, günlük serilerine ve 1v1 arenaya devam et.'}
              {mode === 'register' && 'Skorlarını kaydet, seviye atla ve arkadaşlarınla yarış.'}
              {mode === 'verify_signup' && 'E-postana gönderdiğimiz 6 haneli kodu girerek kaydını tamamla.'}
              {mode === 'forgot' && 'E-posta adresini gir, 6 haneli şifre yenileme kodu gönderelim.'}
              {mode === 'verify_recovery' && 'E-postana gelen 6 haneli şifre yenileme kodunu aşağıya yaz.'}
              {mode === 'reset' && 'Hesabın için güçlü bir yeni parola oluştur.'}
            </p>
          </div>

          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  clearAlerts();
                }}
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
                onClick={() => {
                  setMode('register');
                  clearAlerts();
                }}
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
            <div className="p-3.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-sm text-emerald-600 dark:text-emerald-300 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* LOGIN */}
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
                    onClick={() => {
                      setMode('forgot');
                      clearAlerts();
                    }}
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

              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[var(--border-strong)] accent-violet-600"
                  />
                  Oturumu açık tut
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('verify_signup');
                    clearAlerts();
                  }}
                  className="text-xs font-semibold text-[var(--text-muted)] hover:text-violet-400"
                >
                  Doğrulama kodum var
                </button>
              </div>

              <button type="submit" disabled={busy} className="za-btn-primary w-full py-3 text-sm">
                {busy ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
              </button>
            </form>
          )}

          {/* REGISTER */}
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
                {busy ? 'Kod Gönderiliyor...' : 'Kayıt Ol ve Kod Al'}
              </button>
            </form>
          )}

          {/* VERIFY SIGNUP OTP */}
          {mode === 'verify_signup' && (
            <form onSubmit={handleVerifySignupOtp} className="space-y-4">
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

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  6 Haneli Doğrulama Kodu
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="za-input text-center font-mono-num text-3xl font-extrabold tracking-[0.35em] py-4"
                />
              </div>

              <button type="submit" disabled={busy || otpCode.length < 6} className="za-btn-primary w-full py-3.5 text-sm">
                {busy ? 'Doğrulanıyor...' : 'Kodu Doğrula ve Giriş Yap'}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  disabled={busy || resendCooldown > 0 || !email.trim()}
                  onClick={() => void handleResendSignupCode()}
                  className="inline-flex items-center gap-1.5 font-semibold text-violet-400 hover:underline disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0 ? `Tekrar gönder (${resendCooldown}s)` : 'Kodu Tekrar Gönder'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    clearAlerts();
                  }}
                  className="font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Girişe dön
                </button>
              </div>
            </form>
          )}

          {/* FORGOT PASSWORD */}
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
                {busy ? 'Kod Gönderiliyor...' : '6 Haneli Yenileme Kodu Gönder'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  clearAlerts();
                }}
                className="w-full text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Giriş ekranına dön
              </button>
            </form>
          )}

          {/* VERIFY RECOVERY OTP */}
          {mode === 'verify_recovery' && (
            <form onSubmit={handleVerifyRecoveryOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  6 Haneli Şifre Yenileme Kodu
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="za-input text-center font-mono-num text-3xl font-extrabold tracking-[0.35em] py-4"
                />
              </div>
              <button type="submit" disabled={busy || otpCode.length < 6} className="za-btn-primary w-full py-3.5 text-sm">
                {busy ? 'Kontrol Ediliyor...' : 'Kodu Onayla'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  clearAlerts();
                }}
                className="w-full text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Geri dön
              </button>
            </form>
          )}

          {/* RESET PASSWORD */}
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
