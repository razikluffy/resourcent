'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Wrench,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Hammer,
  IndianRupee,
  TrendingUp,
  CreditCard,
  ShieldCheck,
  PackageOpen,
  Plus,
  RotateCcw,
  UserPlus,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR } from '@/lib/utils/money';
import { formatDateIST } from '@/lib/utils/date';
import { apiFetch } from '@/services/api';
import type { Rental } from '@/types/database';

interface DashboardData {
  kpis: {
    total_machines: number;
    available_machines: number;
    rented_machines: number;
    overdue_machines: number;
    under_repair: number;
    today_income_paise: number;
    monthly_revenue_paise: number;
    outstanding_payments_paise: number;
    deposits_held_paise: number;
    low_stock_count: number;
    utilization_percent: number;
  };
  recent_transactions: Rental[];
  overdue_customers: Rental[];
  revenue_chart: { date: string; income: number }[];
}

export default function DashboardPage() {
  const router = useRouter();
  const { t, simplifiedMode, can, setAiDrawerOpen, refreshKey } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>('/api/v1/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Backend unavailable'));
  }, [refreshKey]);

  if (error) {
    return (
      <AppShell>
        <Card className="p-6 text-center text-sm text-red-600">
          {error}. Ensure the FastAPI backend is running on port 8000.
        </Card>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <div className="flex h-64 items-center justify-center text-sm text-slate-500">
          {t.common.loading}
        </div>
      </AppShell>
    );
  }

  const { kpis } = data;

  const kpiCards = [
    { label: t.dashboard.totalMachines, value: kpis.total_machines, icon: Wrench, color: 'text-slate-700 bg-slate-100', href: '/inventory' },
    { label: t.dashboard.availableMachines, value: kpis.available_machines, icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-100', href: '/inventory?status=available' },
    { label: t.dashboard.rentedMachines, value: kpis.rented_machines, icon: Clock, color: 'text-blue-700 bg-blue-100', href: '/inventory?status=rented' },
    { label: t.dashboard.overdueMachines, value: kpis.overdue_machines, icon: AlertTriangle, color: 'text-red-700 bg-red-100', href: '/overdue' },
    { label: t.dashboard.underRepair, value: kpis.under_repair, icon: Hammer, color: 'text-orange-700 bg-orange-100', href: '/inventory?status=repair' },
    { label: t.dashboard.todayIncome, value: formatINR(kpis.today_income_paise), icon: IndianRupee, color: 'text-teal-700 bg-teal-100', href: '/payments' },
    { label: t.dashboard.monthlyRevenue, value: formatINR(kpis.monthly_revenue_paise), icon: TrendingUp, color: 'text-indigo-700 bg-indigo-100', href: can('view_financial_reports') ? '/reports' : '/payments' },
    { label: t.dashboard.outstandingPayments, value: formatINR(kpis.outstanding_payments_paise), icon: CreditCard, color: 'text-rose-700 bg-rose-100', href: '/customers?pending=true' },
    { label: t.dashboard.depositsHeld, value: formatINR(kpis.deposits_held_paise), icon: ShieldCheck, color: 'text-cyan-700 bg-cyan-100', href: '/payments' },
    { label: t.dashboard.lowStockAlerts, value: kpis.low_stock_count, icon: PackageOpen, color: 'text-amber-700 bg-amber-100', href: '/inventory?tab=spare_parts' },
  ];

  const quickActions = [
    { label: t.dashboard.newRental, icon: Plus, href: '/rentals?new=1', variant: 'secondary' as const },
    { label: t.dashboard.returnMachine, icon: RotateCcw, href: '/returns', variant: 'primary' as const },
    { label: t.dashboard.addMachine, icon: Wrench, href: '/inventory?new=1', variant: 'outline' as const },
    { label: t.dashboard.addCustomer, icon: UserPlus, href: '/customers?new=1', variant: 'outline' as const },
    { label: t.dashboard.recordPayment, icon: IndianRupee, href: '/payments?new=1', variant: 'outline' as const },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t.dashboard.title}</h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              {t.dashboard.utilization}:{' '}
              <span className="font-bold text-teal-600">{kpis.utilization_percent}%</span>
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setAiDrawerOpen(true)}>
            <Sparkles className="h-4 w-4" /> {t.dashboard.askAi}
          </Button>
        </div>

        <Card className="p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            {t.dashboard.quickActions}
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <Button
                  key={act.label}
                  variant={act.variant}
                  size={simplifiedMode ? 'lg' : 'md'}
                  onClick={() => router.push(act.href)}
                  className="w-full justify-start"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{act.label}</span>
                </Button>
              );
            })}
            <Button
              variant="outline"
              size={simplifiedMode ? 'lg' : 'md'}
              onClick={() => setAiDrawerOpen(true)}
              className="w-full justify-start border-teal-300 text-teal-700"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.dashboard.askAi}</span>
            </Button>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.label}
                onClick={() => router.push(card.href)}
                className="flex flex-col justify-between gap-2 p-4"
              >
                <div className="flex items-center justify-between">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </div>
                <div>
                  <p className={`${simplifiedMode ? 'text-2xl' : 'text-xl'} font-bold`}>
                    {card.value}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">{card.label}</p>
                </div>
              </Card>
            );
          })}
        </div>

        {!simplifiedMode && (
          <Card>
            <h2 className="mb-4 text-sm font-bold">{t.dashboard.revenueChart}</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.revenue_chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => [`₹${val}`, 'Income']} />
                  <Bar dataKey="income" fill="#0EA5A4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-red-600">{t.dashboard.overdueCustomers}</h2>
              <Link href="/overdue" className="text-xs font-semibold text-teal-600 hover:underline">
                View all
              </Link>
            </div>
            <div className="space-y-2.5">
              {data.overdue_customers.map((r) => (
                <Link
                  key={r.id}
                  href="/overdue"
                  className="flex items-center justify-between rounded-xl border border-red-100 bg-red-50/50 p-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold">{r.customer_name}</p>
                    <p className="text-slate-500">{r.rental_number}</p>
                  </div>
                  <Badge status="overdue" />
                </Link>
              ))}
            </div>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">{t.dashboard.recentTransactions}</h2>
              <Link href="/rentals" className="text-xs font-semibold text-teal-600 hover:underline">
                View all
              </Link>
            </div>
            <div className="space-y-2.5">
              {data.recent_transactions.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      {r.rental_number} • {r.customer_name}
                    </p>
                    <p className="text-slate-500">{formatDateIST(r.start_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatINR(r.total_amount_paise)}</p>
                    <Badge status={r.status} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
