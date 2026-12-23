import { create } from 'zustand';
import type { Language, UserRole } from '@/types/database';

interface AppState {
  role: UserRole;
  language: Language;
  simplifiedMode: boolean;
  darkMode: boolean;
  aiDrawerOpen: boolean;
  setRole: (role: UserRole) => void;
  setLanguage: (lang: Language) => void;
  setSimplifiedMode: (val: boolean) => void;
  setDarkMode: (val: boolean) => void;
  setAiDrawerOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  role: 'owner',
  language: 'en',
  simplifiedMode: false,
  darkMode: false,
  aiDrawerOpen: false,
  setRole: (role) => set({ role }),
  setLanguage: (language) => {
    if (typeof window !== 'undefined') window.localStorage.setItem('toolmate_lang', language);
    set({ language });
  },
  setSimplifiedMode: (simplifiedMode) => {
    if (typeof window !== 'undefined') window.localStorage.setItem('toolmate_simple', String(simplifiedMode));
    set({ simplifiedMode });
  },
  setDarkMode: (darkMode) => {
    if (typeof window !== 'undefined') window.localStorage.setItem('toolmate_dark', String(darkMode));
    set({ darkMode });
  },
  setAiDrawerOpen: (aiDrawerOpen) => set({ aiDrawerOpen }),
}));
