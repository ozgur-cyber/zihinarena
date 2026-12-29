import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Brain,
  Flame,
  Gamepad2,
  Home,
  LogIn,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Swords,
  Trophy,
  User,
  WifiOff,
  CalendarCheck2,
} from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { supabase } from '../../lib/supabase';
import { formatNumber, getLevelProgress } from '../../lib/scoring';
import { Avatar, ProgressBar } from '../ui/Primitives';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  mobile?: boolean;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Ana Sayfa', shortLabel: 'Ana Sayfa', icon: Home, mobile: true },
  { to: '/games', label: 'Oyun Modları', shortLabel: 'Oyunlar', icon: Gamepad2, mobile: true },
  { to: '/daily', label: 'Günlük Meydan Okuma', shortLabel: 'Günlük', icon: CalendarCheck2 },
  { to: '/arena', label: '1v1 Arena & Arkadaşlar', shortLabel: 'Arena', icon: Swords, mobile: true },
  { to: '/leaderboard', label: 'Sıralama', shortLabel: 'Sıralama', icon: Trophy, mobile: true },
  { to: '/stats', label: 'İstatistikler', shortLabel: 'Analiz', icon: BarChart3 },
  { to: '/profile', label: 'Profil & Ayarlar', shortLabel: 'Profil', icon: User, mobile: true },
  { to: '/admin', label: 'Admin Paneli', shortLabel: 'Admin', icon: ShieldCheck, adminOnly: true },
];

export function AppShell() {
  const { user, profile, signOut, updateSettingsLocal } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (user) {
      updateSettingsLocal({ theme: next });
      await supabase
        .from('user_settings')
        .update({ theme: next })
        .eq('user_id', user.id);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || profile?.role === 'admin'
  );
  const mobileNav = visibleNav.filter((item) => item.mobile);
  const levelInfo = profile ? getLevelProgress(profile.total_xp, profile.level) : null;

  return (
    <div className="min-h-dvh flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xl">
        <div className="p-5 flex items-center gap-3 border-b border-[var(--border-subtle)]">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-sky-500 flex items-center justify-center shadow-lg shadow-violet-600/25 group-hover:scale-105 transition-transform">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-tight block leading-none">
                ZihinArena
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                Bilgi & Zekâ Platformu
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto" aria-label="Ana navigasyon">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-violet-600/18 to-indigo-600/10 text-violet-600 dark:text-violet-300 border border-violet-500/25'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] border border-transparent'
                  }`
                }
              >
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--border-subtle)] space-y-3">
          {profile && levelInfo ? (
            <Link
              to="/profile"
              className="block p-3 rounded-xl bg-[var(--bg-surface-elevated)] hover:border-violet-500/35 border border-[var(--border-subtle)] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Avatar url={profile.avatar_url} name={profile.display_name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold truncate">{profile.display_name}</p>
                  <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                    Sv. {profile.level} · {formatNumber(profile.total_xp)} XP
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500 font-mono-num">
                  <Flame className="w-3.5 h-3.5 fill-amber-500" />
                  {profile.current_streak}
                </span>
              </div>
              <ProgressBar value={levelInfo.percent} heightClass="h-1.5" className="mt-2.5" />
            </Link>
          ) : (
            <Link
              to="/auth"
              className="za-btn-primary w-full py-2.5 px-4 text-sm flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              Giriş Yap / Kayıt Ol
            </Link>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              className="za-btn-secondary flex-1 py-2 px-3 text-xs flex items-center justify-center gap-1.5"
              aria-label="Tema değiştir"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Açık Tema' : 'Koyu Tema'}
            </button>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="za-btn-secondary py-2 px-3 text-xs text-rose-500 hover:border-rose-500/40"
                aria-label="Güvenli çıkış"
                title="Güvenli çıkış"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-68 flex flex-col min-w-0">
        {/* Offline Banner */}
        {isOffline && (
          <div
            role="alert"
            className="bg-amber-500/15 border-b border-amber-500/30 text-amber-700 dark:text-amber-300 px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            İnternet bağlantısı kesildi. Çevrimdışı moddasınız; skor kaydı bağlantı dönünce aktif olacaktır.
          </div>
        )}

        {/* Mobile / Tablet Top Header */}
        <header className="lg:hidden sticky top-0 z-30 za-glass border-x-0 border-t-0 px-4 h-15 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center">
              <Brain className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="font-display font-bold text-base">ZihinArena</span>
          </Link>

          <div className="flex items-center gap-2">
            {profile && (
              <>
                <Link
                  to="/daily"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-bold font-mono-num"
                  title="Günlük seri"
                >
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  {profile.current_streak}
                </Link>
                <Link
                  to="/stats"
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-300 text-xs font-bold font-mono-num"
                >
                  Sv.{profile.level}
                </Link>
              </>
            )}
            {profile?.role === 'admin' && (
              <Link
                to="/admin"
                className="p-2 rounded-lg bg-[var(--bg-surface-elevated)] text-violet-500"
                aria-label="Admin Paneli"
              >
                <ShieldCheck className="w-4.5 h-4.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={handleToggleTheme}
              className="p-2 rounded-lg bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]"
              aria-label="Tema değiştir"
            >
              {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>
            {!user && (
              <Link to="/auth" className="za-btn-primary px-3 py-1.5 text-xs">
                Giriş
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 za-glass border-x-0 border-b-0 px-2 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobil alt menü"
      >
        <div className="grid grid-cols-5 h-16">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors ${
                    isActive
                      ? 'text-violet-600 dark:text-violet-400'
                      : 'text-[var(--text-muted)]'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
