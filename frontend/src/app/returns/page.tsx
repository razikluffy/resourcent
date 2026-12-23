'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, RotateCcw, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR, rupeesToPaise } from '@/lib/utils/money';
import { formatDateTimeIST, getOverdueDays } from '@/lib/utils/date';
import { apiFetch } from '@/services/api';
import type { Rental, ReturnCondition } from '@/types/database';

function ReturnsContent() {
  const searchParams = useSearchParams();
  const { t, refreshKey, triggerRefresh } = useApp();

  const [rentals, setRentals] = useState<Rental[]>([]);
  const [search, setSearch] = useState(searchParams.get('q') || searchParams.get('rental') || '');
  const [selectedRental, setSelectedRental] = useState<Rental | null>(null);
  const [selectedMachineIds, setSelectedMachineIds] = useState<string[]>([]);
  const [condition, setCondition] = useState<ReturnCondition>('good');
  const [damageRupees, setDamageRupees] = useState(0);
  const [damageNotes, setDamageNotes] = useState('');
  const [paymentRupees, setPaymentRupees] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'credit'>('cash');
  const [depositDeductedRupees, setDepositDeductedRupees] = useState(0);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadUnreturned = useCallback(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    apiFetch<{ rentals: Rental[] }>(`/api/v1/rentals?${params.toString()}`)
      .then((d) => {
        const list = (d.rentals || []).filter(
          (r: Rental) => r.status === 'active' || r.status === 'overdue' || r.status === 'partial_return'
        );
        setRentals(list);
      });
  }, [search]);

  useEffect(() => {
    loadUnreturned();
  }, [loadUnreturned, refreshKey]);

  const openReturn = (r: Rental) => {
    setSelectedRental(r);
    setSelectedMachineIds(r.items.filter((i) => i.status === 'rented').map((i) => i.machine_id));
    setCondition('good');
    setDamageRupees(0);
    setDamageNotes('');
    setPaymentRupees(Math.round(r.outstanding_paise / 100));
    setDepositDeductedRupees(0);
    setSuccessMsg(null);
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRental) return;

    const depositHeldRupees = Math.round(selectedRental.deposit_held_paise / 100);
    const refundRupees = Math.max(0, depositHeldRupees - depositDeductedRupees);

    await apiFetch(`/api/v1/rentals/${selectedRental.id}/return`, {
      method: 'POST',
      body: JSON.stringify({
        machine_ids: selectedMachineIds,
        return_condition: condition,
        damage_charges_paise: rupeesToPaise(damageRupees),
        damage_notes: damageNotes,
        payment_collected_paise: rupeesToPaise(paymentRupees),
        payment_method: paymentMethod,
        deposit_deducted_paise: rupeesToPaise(depositDeductedRupees),
        deposit_refunded_paise: rupeesToPaise(refundRupees),
      }),
    });
    setSuccessMsg(`Return processed for ${selectedRental.rental_number}.`);
    setSelectedRental(null);
    triggerRefresh();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">{t.nav.returns}</h1>
          <p className="text-xs text-slate-500">
            Search by Machine ID (e.g. BHD-001), Customer Name, Phone, or Rental ID
          </p>
        </div>

        {successMsg && (
          <Card className="flex items-center gap-2 border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> {successMsg}
          </Card>
        )}

        <Card className="p-3">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Machine ID, Customer, Phone, or RNT-2026-..."
              className="pl-9"
            />
          </div>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2">
          {rentals.map((r) => {
            const overdueDays = getOverdueDays(r.expected_return_at);
            return (
              <Card key={r.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-teal-600">{r.rental_number}</span>
                    <h3 className="font-bold">{r.customer_name}</h3>
                    <p className="text-xs text-slate-500">{r.customer_phone}</p>
                  </div>
                  <Badge
                    status={overdueDays > 0 ? 'overdue' : r.status}
                    label={overdueDays > 0 ? `${overdueDays}d overdue` : r.status}
                  />
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {r.items
                    .filter((i) => i.status === 'rented')
                    .map((i) => `${i.machine_asset_code} (${i.machine_name})`)
                    .join(', ')}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Outstanding: </span>
                    <span className="font-bold text-red-600">{formatINR(r.outstanding_paise)}</span>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => openReturn(r)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Process Return
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Return Modal */}
      {selectedRental && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[92vh] w-full max-w-lg overflow-y-auto p-6">
            <h2 className="mb-3 text-lg font-bold">
              Return Machine — {selectedRental.rental_number}
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Customer: {selectedRental.customer_name} • Due:{' '}
              {formatDateTimeIST(selectedRental.expected_return_at)}
            </p>

            <form onSubmit={handleConfirmReturn} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Machines Being Returned (supports partial return)
                </label>
                <div className="space-y-1.5">
                  {selectedRental.items
                    .filter((i) => i.status === 'rented')
                    .map((it) => (
                      <label
                        key={it.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={selectedMachineIds.includes(it.machine_id)}
                          onChange={(e) =>
                            setSelectedMachineIds(
                              e.target.checked
                                ? [...selectedMachineIds, it.machine_id]
                                : selectedMachineIds.filter((id) => id !== it.machine_id)
                            )
                          }
                          className="h-4 w-4 accent-teal-600"
                        />
                        <span className="font-bold">{it.machine_asset_code}</span> — {it.machine_name}
                      </label>
                    ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Return Condition</label>
                  <Select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ReturnCondition)}
                  >
                    <option value="good">Good (Available)</option>
                    <option value="minor_damage">Minor Damage</option>
                    <option value="major_damage">Major Damage (To Maintenance)</option>
                    <option value="accessories_missing">Accessories Missing</option>
                    <option value="requires_maintenance">Requires Maintenance</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Damage Charges (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={damageRupees}
                    onChange={(e) => setDamageRupees(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Payment Collected Now (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={paymentRupees}
                    onChange={(e) => setPaymentRupees(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Payment Method</label>
                  <Select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="credit">Credit (Pay Later)</option>
                  </Select>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                <div className="flex justify-between">
                  <span>Security Deposit Held:</span>
                  <span className="font-bold">{formatINR(selectedRental.deposit_held_paise)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span>Deduct from Deposit (₹):</span>
                  <Input
                    type="number"
                    min={0}
                    max={Math.round(selectedRental.deposit_held_paise / 100)}
                    value={depositDeductedRupees}
                    onChange={(e) => setDepositDeductedRupees(Number(e.target.value))}
                    className="h-8 w-28 text-right"
                  />
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-bold dark:border-slate-700">
                  <span>Deposit Refund to Customer:</span>
                  <span className="text-emerald-600">
                    {formatINR(
                      Math.max(0, selectedRental.deposit_held_paise - rupeesToPaise(depositDeductedRupees))
                    )}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setSelectedRental(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={selectedMachineIds.length === 0}
                >
                  Confirm Return
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function ReturnsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading returns...</div>}>
      <ReturnsContent />
    </Suspense>
  );
}
