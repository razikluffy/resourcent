'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR, rupeesToPaise } from '@/lib/utils/money';
import { formatDateTimeIST } from '@/lib/utils/date';
import { apiFetch } from '@/services/api';
import type { Customer, Payment } from '@/types/database';

function PaymentsContent() {
  const searchParams = useSearchParams();
  const { t, refreshKey, triggerRefresh } = useApp();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showAdd, setShowAdd] = useState(searchParams.get('new') === '1');
  const [form, setForm] = useState({
    customer_id: '',
    amount_rupees: 500,
    payment_type: 'credit_settlement' as Payment['payment_type'],
    payment_method: 'cash' as Payment['payment_method'],
    reference_number: '',
    notes: '',
  });

  const loadPayments = useCallback(() => {
    apiFetch<{ payments: Payment[]; customers_with_balance: Customer[] }>('/api/v1/payments')
      .then((d) => {
        setPayments(d.payments || []);
        setCustomers(d.customers_with_balance || []);
      });
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments, refreshKey]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/v1/payments', {
      method: 'POST',
      body: JSON.stringify({
        customer_id: form.customer_id,
        amount_paise: rupeesToPaise(form.amount_rupees),
        payment_type: form.payment_type,
        payment_method: form.payment_method,
        reference_number: form.reference_number || null,
        notes: form.notes || null,
      }),
    });
    setShowAdd(false);
    triggerRefresh();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{t.nav.payments}</h1>
            <p className="text-xs text-slate-500">Complete payment ledger (Cash, UPI, Bank Transfer)</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" /> {t.dashboard.recordPayment}
          </Button>
        </div>

        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Rental ID</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTimeIST(p.paid_at)}</td>
                  <td className="px-4 py-3 font-semibold">{p.customer_name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{p.rental_number || '-'}</td>
                  <td className="px-4 py-3">
                    <Badge status="active" label={p.payment_type.replace('_', ' ')} />
                  </td>
                  <td className="px-4 py-3 uppercase text-xs font-semibold">{p.payment_method}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                    {formatINR(p.amount_paise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-bold">Record Customer Payment</h2>
            <form onSubmit={handleRecord} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Customer</label>
                <Select
                  value={form.customer_id}
                  onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
                  required
                >
                  <option value="">-- Select Customer with Balance --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} (Due: {formatINR(c.outstanding_balance_paise)})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Amount (₹)</label>
                <Input
                  type="number"
                  min={1}
                  value={form.amount_rupees}
                  onChange={(e) => setForm({ ...form, amount_rupees: Number(e.target.value) })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Method</label>
                <Select
                  value={form.payment_method}
                  onChange={(e) =>
                    setForm({ ...form, payment_method: e.target.value as Payment['payment_method'] })
                  }
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Reference / UPI ID</label>
                <Input
                  value={form.reference_number}
                  onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="secondary">
                  Save Payment
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading payments...</div>}>
      <PaymentsContent />
    </Suspense>
  );
}
