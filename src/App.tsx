import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { useAuthStore } from './stores/useAuthStore';
import { useThemeStore } from './stores/useThemeStore';
import { useToastStore } from './stores/useToastStore';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/Primitives';
import { DashboardPage } from './pages/DashboardPage';
import { AuthPage } from './pages/AuthPage';
import { GamesHubPage } from './pages/GamesHubPage';
import { PlayPage } from './pages/PlayPage';
import { DailyChallengePage } from './pages/DailyChallengePage';
import { ArenaPage } from './pages/ArenaPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { StatsPage } from './pages/StatsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';

function AuthEventRouter() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.pushToast);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/auth?mode=reset', { replace: true });
      } else if (event === 'SIGNED_IN' && window.location.hash.includes('type=signup')) {
        pushToast({
          kind: 'success',
          title: 'E-posta adresin doğrulandı!',
          description: "ZihinArena'ya hoş geldin, oturumun açıldı.",
        });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, pushToast]);

  return null;
}

export function App() {
  const initAuth = useAuthStore((s) => s.initAuth);
  const initTheme = useThemeStore((s) => s.initTheme);

  useEffect(() => {
    initTheme();
    void initAuth();
  }, [initTheme, initAuth]);

  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined;

  return (
    <BrowserRouter basename={basename}>
      <AuthEventRouter />

      {!isSupabaseConfigured && (
        <div className="bg-rose-600 text-white text-xs sm:text-sm py-2.5 px-4 flex items-center justify-center gap-2 font-medium">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          Supabase ortam değişkenleri (VITE_SUPABASE_URL ve VITE_SUPABASE_PUBLISHABLE_KEY) eksik. Lütfen .env veya GitHub Actions Variables ayarlarını yapın.
        </div>
      )}

      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/games" element={<GamesHubPage />} />
          <Route path="/play" element={<PlayPage />} />
          <Route path="/daily" element={<DailyChallengePage />} />
          <Route path="/arena" element={<ArenaPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/:username" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>

      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
