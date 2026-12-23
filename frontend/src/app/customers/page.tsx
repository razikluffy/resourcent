'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { Phone, Search, UserPlus, MapPin } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR } from '@/lib/utils/money';
import { apiFetch } from '@/services/api';
import type { Customer } from '@/types/database';

function CustomersContent() {
  const searchParams = useSearchParams();
  const { t, refreshKey, triggerRefresh } = useApp();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [pendingOnly, setPendingOnly] = useState(searchParams.get('pending') === 'true');
  const [showAdd, setShowAdd] = useState(searchParams.get('new') === '1');
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    alternate_phone: '',
    village_or_city: '',
    company_name: '',
    address: '',
    notes: '',
  });

  const loadCustomers = useCallback(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (pendingOnly) params.set('pending', 'true');
    apiFetch<{ customers: Customer[] }>(`/api/v1/customers?${params.toString()}`)
      .then((d) => setCustomers(d.customers || []));
  }, [search, pendingOnly]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers, refreshKey]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/v1/customers', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowAdd(false);
      setForm({ full_name: '', phone: '', alternate_phone: '', village_or_city: '', company_name: '', address: '', notes: '' });
      triggerRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add customer');
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{t.nav.customers}</h1>
            <p className="text-xs text-slate-500">{customers.length} registered customers</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowAdd(true)}>
            <UserPlus className="h-4 w-4" /> {t.dashboard.addCustomer}
          </Button>
        </div>

        <Card className="flex flex-wrap items-center gap-3 p-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, CUS-001, village..."
              className="pl-9"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={pendingOnly}
              onChange={(e) => setPendingOnly(e.target.checked)}
              className="h-4 w-4 accent-teal-600"
            />
            Pending Balance Only
          </label>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {customers.map((c) => (
            <Card key={c.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-teal-600">{c.customer_code}</span>
                  <h3 className="text-base font-bold">{c.full_name}</h3>
                  {c.company_name && <p className="text-xs text-slate-500">{c.company_name}</p>}
                </div>
                {c.outstanding_balance_paise > 0 ? (
                  <Badge status="overdue" label={`Due ${formatINR(c.outstanding_balance_paise)}`} />
                ) : (
                  <Badge status="available" label="Settled" />
                )}
              </div>

              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  <a href={`tel:${c.phone}`} className="font-semibold hover:underline">
                    {c.phone}
                  </a>
                </p>
                {c.village_or_city && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" /> {c.village_or_city}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                <div>
                  <span className="text-slate-500">Total Paid</span>
                  <p className="font-bold">{formatINR(c.total_paid_paise)}</p>
                </div>
                <div>
                  <span className="text-slate-500">Late Returns</span>
                  <p className="font-bold">{c.late_returns_count}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-bold">Register New Customer</h2>
            {error && (
              <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Mobile Number *</label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="9842210099"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Alternate Mobile</label>
                  <Input
                    value={form.alternate_phone}
                    onChange={(e) => setForm({ ...form, alternate_phone: e.target.value })}
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Address</label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Village / City</label>
                <Input
                  value={form.village_or_city}
                  onChange={(e) => setForm({ ...form, village_or_city: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Company / Contractor Name</label>
                <Input
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Notes</label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="secondary">
                  Save Customer
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading customers...</div>}>
      <CustomersContent />
    </Suspense>
  );
}
