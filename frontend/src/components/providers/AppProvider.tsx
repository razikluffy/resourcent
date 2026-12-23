'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Language, UserProfile, UserRole } from '@/types/database';
import { getDictionary, type TranslationKeys } from '@/lib/i18n';
import { hasPermission, type PermissionAction } from '@/lib/auth/permissions';
import { useAppStore } from '@/stores/useAppStore';

interface AppContextValue {
  user: UserProfile;
  setRole: (role: UserRole) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationKeys;
  simplifiedMode: boolean;
  setSimplifiedMode: (val: boolean) => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  can: (action: PermissionAction) => boolean;
  aiDrawerOpen: boolean;
  setAiDrawerOpen: (open: boolean) => void;
  refreshKey: number;
  triggerRefresh: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const {
    role,
    language,
    simplifiedMode,
    darkMode,
    aiDrawerOpen,
    setRole,
    setLanguage,
    setSimplifiedMode,
    setDarkMode,
    setAiDrawerOpen,
  } = useAppStore();
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const savedLang = window.localStorage.getItem('toolmate_lang') as Language | null;
    if (savedLang && ['en', 'ta', 'tanglish'].includes(savedLang)) setLanguage(savedLang);
    if (window.localStorage.getItem('toolmate_simple') === 'true') setSimplifiedMode(true);
    if (window.localStorage.getItem('toolmate_dark') === 'true') setDarkMode(true);
  }, [setLanguage, setSimplifiedMode, setDarkMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const user: UserProfile = {
    id: role === 'owner' ? 'user-owner-1' : 'user-staff-1',
    full_name: role === 'owner' ? 'Senthil Nathan (Owner)' : 'Karthik Raja (Staff)',
    phone: '+91 98422 11223',
    role,
    shop_id: '22222222-2222-2222-2222-222222222201',
    preferred_language: language,
    simplified_mode: simplifiedMode,
  };

  const can = useCallback((action: PermissionAction) => hasPermission(role, action), [role]);
  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
    queryClient.invalidateQueries();
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppContext.Provider
        value={{
          user,
          setRole,
          language,
          setLanguage,
          t: getDictionary(language),
          simplifiedMode,
          setSimplifiedMode,
          darkMode,
          setDarkMode,
          can,
          aiDrawerOpen,
          setAiDrawerOpen,
          refreshKey,
          triggerRefresh,
        }}
      >
        {children}
      </AppContext.Provider>
    </QueryClientProvider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
