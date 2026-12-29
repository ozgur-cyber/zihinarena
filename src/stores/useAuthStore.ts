import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Profile, UserSettings, UserStatistics } from '../lib/types';
import { useThemeStore } from './useThemeStore';

interface AuthState {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  settings: UserSettings | null;
  statistics: UserStatistics | null;
  loading: boolean;
  initialized: boolean;
  initAuth: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfileLocal: (patch: Partial<Profile>) => void;
  updateSettingsLocal: (patch: Partial<UserSettings>) => void;
}

let authSubscribed = false;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  profile: null,
  settings: null,
  statistics: null,
  loading: true,
  initialized: false,

  initAuth: async () => {
    if (!isSupabaseConfigured) {
      set({ loading: false, initialized: true });
      return;
    }

    set({ loading: true });
    try {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      set({ session, user: session?.user ?? null });

      if (session?.user) {
        await get().refreshUserData();
      }
    } finally {
      set({ loading: false, initialized: true });
    }

    if (!authSubscribed) {
      authSubscribed = true;
      supabase.auth.onAuthStateChange(async (_event, nextSession) => {
        const prevUid = get().user?.id;
        set({ session: nextSession, user: nextSession?.user ?? null });
        if (nextSession?.user) {
          if (nextSession.user.id !== prevUid || !get().profile) {
            await get().refreshUserData();
          }
        } else {
          set({ profile: null, settings: null, statistics: null });
        }
      });
    }
  },

  refreshUserData: async () => {
    const uid = get().user?.id;
    if (!uid || !isSupabaseConfigured) return;

    const [profRes, setRes, statRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', uid).maybeSingle(),
      supabase.from('user_statistics').select('*').eq('user_id', uid).maybeSingle(),
    ]);

    const profile = (profRes.data as Profile | null) ?? null;
    const settings = (setRes.data as UserSettings | null) ?? null;
    const statistics = (statRes.data as UserStatistics | null) ?? null;

    if (settings?.theme) {
      useThemeStore.getState().setTheme(settings.theme);
    }

    set({ profile, settings, statistics });
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, session: null, profile: null, settings: null, statistics: null });
  },

  updateProfileLocal: (patch) =>
    set((s) => ({ profile: s.profile ? { ...s.profile, ...patch } : null })),

  updateSettingsLocal: (patch) =>
    set((s) => ({ settings: s.settings ? { ...s.settings, ...patch } : null })),
}));
