'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Wrench,
  ClipboardList,
  RotateCcw,
  Users,
  AlertTriangle,
  IndianRupee,
  Hammer,
  BarChart3,
  Bot,
  Settings,
  Menu,
  X,
  Bell,
  Moon,
  Sun,
  Sparkles,
  PlusCircle,
  Grid,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { AiAssistantPanel } from '@/components/ai/AiAssistantPanel';
import { apiFetch } from '@/services/api';
import type { Language, Shop, UserRole } from '@/types/database';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    setRole,
    language,
    setLanguage,
    t,
    simplifiedMode,
    setSimplifiedMode,
    darkMode,
    setDarkMode,
    can,
    aiDrawerOpen,
    setAiDrawerOpen,
    refreshKey,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopName, setShopName] = useState('Sri Murugan Power Tools');

  useEffect(() => {
    apiFetch<{ shop?: Shop }>('/api/v1/settings')
      .then((d) => {
        if (d.shop?.name) setShopName(d.shop.name);
      })
      .catch(() => {});
  }, [refreshKey]);

  const navItems = [
    { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, show: true },
    { href: '/inventory', label: t.nav.inventory, icon: Wrench, show: true },
    { href: '/rentals', label: t.nav.rentals, icon: ClipboardList, show: true },
    { href: '/returns', label: t.nav.returns, icon: RotateCcw, show: true },
    { href: '/customers', label: t.nav.customers, icon: Users, show: true },
    { href: '/overdue', label: t.nav.overdue, icon: AlertTriangle, show: true },
    { href: '/payments', label: t.nav.payments, icon: IndianRupee, show: true },
    { href: '/maintenance', label: t.nav.maintenance, icon: Hammer, show: true },
    { href: '/reports', label: t.nav.reports, icon: BarChart3, show: can('view_financial_reports') },
    { href: '/assistant', label: t.nav.assistant, icon: Bot, show: true },
    { href: '/settings', label: t.nav.settings, icon: Settings, show: true },
  ].filter((item) => item.show);

  const mobileBottomItems = [
    { href: '/', label: t.nav.home, icon: LayoutDashboard },
    { href: '/inventory', label: t.nav.machines, icon: Wrench },
    { href: '/rentals?new=1', label: t.nav.newRental, icon: PlusCircle },
    { href: '/returns', label: t.nav.returns, icon: RotateCcw },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-[#0F2942] text-white lg:flex">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0EA5A4] font-bold text-white shadow-sm">
            TM
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight">{t.appName}</h1>
            <p className="truncate text-[11px] text-teal-200/80">{shopName}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#0EA5A4] text-white shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Role Switcher & User Card */}
        <div className="border-t border-white/10 p-4">
          <div className="rounded-xl bg-white/10 p-3 text-xs">
            <p className="font-semibold text-white">{user.full_name}</p>
            <div className="mt-2 flex gap-1.5">
              {(['owner', 'staff'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`flex-1 rounded-lg py-1 font-semibold capitalize transition-colors ${
                    user.role === r
                      ? 'bg-[#0EA5A4] text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {t.roles[r]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-bold text-[#0F2942] lg:hidden dark:text-white">
              {t.appName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            {/* Language Selector */}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              aria-label="Select language"
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="en">English</option>
              <option value="ta">தமிழ்</option>
              <option value="tanglish">Tanglish</option>
            </select>

            {/* Simplified Mode Toggle */}
            <button
              onClick={() => setSimplifiedMode(!simplifiedMode)}
              className={`hidden h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold sm:inline-flex ${
                simplifiedMode
                  ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t.common.simplifiedMode}
            </button>

            {/* Dark Mode Toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href="/overdue"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-1 lg:hidden dark:border-slate-800 dark:bg-slate-900">
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href.split('?')[0];
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                active ? 'text-[#0EA5A4]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-[64px] truncate">{item.label}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
        >
          <Grid className="h-5 w-5" />
          <span>{t.nav.more}</span>
        </button>
      </nav>

      {/* Mobile Slide-out Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-[#0F2942] text-white shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <span className="font-bold">{t.appName}</span>
              <button onClick={() => setMobileMenuOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="border-t border-white/10 p-4">
              <div className="flex gap-2">
                {(['owner', 'staff'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRole(r)}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-semibold capitalize ${
                      user.role === r ? 'bg-[#0EA5A4] text-white' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {t.roles[r]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating AI Assistant Button */}
      {pathname !== '/assistant' && (
        <button
          onClick={() => setAiDrawerOpen(true)}
          aria-label="Open ToolMate AI Assistant"
          className="no-print fixed bottom-20 right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-[#0EA5A4] px-4 text-sm font-bold text-white shadow-lg shadow-teal-600/30 transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
        >
          <Sparkles className="h-5 w-5" />
          <span className="hidden sm:inline">{t.dashboard.askAi}</span>
        </button>
      )}

      {/* AI Drawer Modal */}
      {aiDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-slate-950">
            <button
              onClick={() => setAiDrawerOpen(false)}
              className="absolute right-14 top-3 z-10 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close AI Assistant"
            >
              <X className="h-4 w-4" />
            </button>
            <AiAssistantPanel />
          </div>
        </div>
      )}
    </div>
  );
}
