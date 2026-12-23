'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { FileText, Plus, Search, Check } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { calculateRental } from '@/lib/engine/rental-calculator';
import { formatINR, rupeesToPaise } from '@/lib/utils/money';
import { formatDateTimeIST } from '@/lib/utils/date';
import { ReceiptModal } from '@/components/rentals/ReceiptModal';
import { apiFetch } from '@/services/api';
import type { Customer, Machine, Rental, RentalPricingRules, RentalType, Shop } from '@/types/database';

function RentalsContent() {
  const searchParams = useSearchParams();
  const { t, refreshKey, triggerRefresh } = useApp();

  const [rentals, setRentals] = useState<Rental[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [availableMachines, setAvailableMachines] = useState<Machine[]>([]);
  const [pricingRules, setPricingRules] = useState<RentalPricingRules | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [receiptRental, setReceiptRental] = useState<Rental | null>(null);

  // 6-step Wizard State
  const [wizardOpen, setWizardOpen] = useState(searchParams.get('new') === '1');
  const [step, setStep] = useState(1);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedMachineIds, setSelectedMachineIds] = useState<string[]>(
    searchParams.get('machine') ? [searchParams.get('machine')!] : []
  );
  const [rentalType, setRentalType] = useState<RentalType>('daily');
  const [startAt, setStartAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [expectedReturnAt, setExpectedReturnAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 16);
  });
  const [advanceRupees, setAdvanceRupees] = useState(0);
  const [depositRupees, setDepositRupees] = useState(1000);
  const [transportRupees, setTransportRupees] = useState(0);
  const [discountRupees, setDiscountRupees] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'credit'>('cash');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [quickAddCust, setQuickAddCust] = useState(false);
  const [newCust, setNewCust] = useState({
    full_name: '',
    phone: '',
    village_or_city: '',
    company_name: '',
  });

  const loadData = useCallback(() => {
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (search.trim()) params.set('q', search.trim());

    Promise.all([
      apiFetch<{ rentals: Rental[]; pricing_rules: RentalPricingRules; shop: Shop }>(
        `/api/v1/rentals?${params.toString()}`
      ),
      apiFetch<{ customers: Customer[] }>('/api/v1/customers'),
      apiFetch<{ machines: Machine[] }>('/api/v1/machines?status=available'),
    ]).then(([rData, cData, mData]) => {
      setRentals(rData.rentals || []);
      setPricingRules(rData.pricing_rules || null);
      setShop(rData.shop || null);
      setCustomers(cData.customers || []);
      setAvailableMachines(mData.machines || []);
    });
  }, [statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const selectedMachines = availableMachines.filter((m) => selectedMachineIds.includes(m.id));
  const suggestedDeposit = selectedMachines.reduce((s, m) => s + m.security_deposit_paise, 0);

  // Deterministic preview calculation
  const previewTotalPaise =
    pricingRules && selectedMachines.length > 0
      ? selectedMachines.reduce((sum, m) => {
          const rate =
            rentalType === 'hourly'
              ? m.hourly_rate_paise
              : rentalType === 'half_day'
                ? m.half_day_rate_paise
                : rentalType === 'weekly'
                  ? m.weekly_rate_paise
                  : m.daily_rate_paise;
          const res = calculateRental({
            rentalType,
            startAt: new Date(startAt),
            expectedReturnAt: new Date(expectedReturnAt),
            ratePaise: rate,
            dailyRatePaise: m.daily_rate_paise,
            rules: pricingRules,
          });
          return sum + res.baseRentalPaise - res.weeklyDiscountPaise;
        }, 0) +
        rupeesToPaise(transportRupees) -
        rupeesToPaise(discountRupees)
      : 0;

  const handleConfirmRental = async () => {
    setError(null);
    try {
      const data = await apiFetch<{ rental: Rental }>('/api/v1/rentals', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: selectedCustomerId,
          machine_ids: selectedMachineIds,
          rental_type: rentalType,
          start_at: new Date(startAt).toISOString(),
          expected_return_at: new Date(expectedReturnAt).toISOString(),
          advance_paid_paise: rupeesToPaise(advanceRupees),
          deposit_held_paise: rupeesToPaise(depositRupees),
          discount_paise: rupeesToPaise(discountRupees),
          transport_charges_paise: rupeesToPaise(transportRupees),
          payment_method: paymentMethod,
          notes,
        }),
      });
      setWizardOpen(false);
      setStep(1);
      setSelectedMachineIds([]);
      setReceiptRental(data.rental);
      triggerRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create rental');
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{t.nav.rentals}</h1>
            <p className="text-xs text-slate-500">{rentals.length} rental records</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setWizardOpen(true);
              setStep(1);
            }}
          >
            <Plus className="h-4 w-4" /> {t.dashboard.newRental}
          </Button>
        </div>

        {/* Search & Filter */}
        <Card className="grid gap-3 p-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search RNT-2026-..., customer, machine..."
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Rentals</option>
            <option value="active">Active</option>
            <option value="overdue">Overdue</option>
            <option value="partial_return">Partial Return</option>
            <option value="completed">Completed</option>
          </Select>
        </Card>

        {/* Rentals List */}
        <div className="space-y-3">
          {rentals.map((r) => (
            <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                    {r.rental_number}
                  </span>
                  <Badge status={r.status} label={t.statuses[r.status]} />
                </div>
                <p className="font-bold">
                  {r.customer_name} • <span className="text-xs font-normal text-slate-500">{r.customer_phone}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {r.items.map((i) => `${i.machine_asset_code} (${i.machine_name})`).join(', ')}
                </p>
                <p className="text-[11px] text-slate-400">
                  Due: {formatDateTimeIST(r.expected_return_at)}
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right text-xs">
                  <p className="text-slate-500">Total: {formatINR(r.total_amount_paise)}</p>
                  <p className="font-bold text-red-600">Due: {formatINR(r.outstanding_paise)}</p>
                  <p className="text-slate-500">Deposit: {formatINR(r.deposit_held_paise)}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setReceiptRental(r)}>
                  <FileText className="h-4 w-4" /> Receipt
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* 6-Step Rental Wizard Modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[92vh] w-full max-w-xl overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">New Rental — Step {step} of 6</h2>
              <button onClick={() => setWizardOpen(false)} className="text-xs text-slate-500 hover:underline">
                Close
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-semibold">Step 1: Select or Add Customer</label>
                  <button
                    type="button"
                    onClick={() => setQuickAddCust(!quickAddCust)}
                    className="text-xs font-semibold text-teal-600 hover:underline"
                  >
                    {quickAddCust ? 'Select Existing' : '+ New Customer'}
                  </button>
                </div>

                {quickAddCust ? (
                  <div className="space-y-2.5 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <Input
                      placeholder="Full Name *"
                      value={newCust.full_name}
                      onChange={(e) => setNewCust({ ...newCust, full_name: e.target.value })}
                    />
                    <Input
                      placeholder="Mobile Number *"
                      value={newCust.phone}
                      onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
                    />
                    <Input
                      placeholder="Village / City"
                      value={newCust.village_or_city}
                      onChange={(e) => setNewCust({ ...newCust, village_or_city: e.target.value })}
                    />
                    <Input
                      placeholder="Company / Contractor Name"
                      value={newCust.company_name}
                      onChange={(e) => setNewCust({ ...newCust, company_name: e.target.value })}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={!newCust.full_name || !newCust.phone}
                      onClick={async () => {
                        setError(null);
                        try {
                          const res = await apiFetch<{ customer: Customer }>('/api/v1/customers', {
                            method: 'POST',
                            body: JSON.stringify(newCust),
                          });
                          setCustomers((prev) => [res.customer, ...prev]);
                          setSelectedCustomerId(res.customer.id);
                          setQuickAddCust(false);
                          setNewCust({ full_name: '', phone: '', village_or_city: '', company_name: '' });
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to add customer');
                        }
                      }}
                    >
                      Save & Select Customer
                    </Button>
                  </div>
                ) : (
                  <Select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                  >
                    <option value="">-- Choose Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name} ({c.phone}) — {c.village_or_city}
                      </option>
                    ))}
                  </Select>
                )}

                <div className="flex justify-end pt-3">
                  <Button
                    variant="secondary"
                    disabled={!selectedCustomerId}
                    onClick={() => setStep(2)}
                  >
                    Next: Select Machines
                  </Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <label className="block text-sm font-semibold">
                  Step 2: Select Available Machines ({selectedMachineIds.length} selected)
                </label>
                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {availableMachines.map((m) => {
                    const checked = selectedMachineIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs ${
                          checked ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30' : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...selectedMachineIds, m.id]
                                : selectedMachineIds.filter((id) => id !== m.id);
                              setSelectedMachineIds(next);
                              const dep = availableMachines
                                .filter((am) => next.includes(am.id))
                                .reduce((s, am) => s + am.security_deposit_paise, 0);
                              setDepositRupees(Math.round(dep / 100));
                            }}
                            className="h-4 w-4 accent-teal-600"
                          />
                          <div>
                            <p className="font-bold">
                              {m.asset_code} — {m.name_en}
                            </p>
                            <p className="text-slate-500">{m.brand}</p>
                          </div>
                        </div>
                        <span className="font-bold">{formatINR(m.daily_rate_paise)}/day</span>
                      </label>
                    );
                  })}
                </div>
                <div className="flex justify-between pt-3">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={selectedMachineIds.length === 0}
                    onClick={() => setStep(3)}
                  >
                    Next: Rental Type
                  </Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <label className="block text-sm font-semibold">Step 3: Select Rental Type</label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['hourly', 'half_day', 'daily', 'weekly'] as RentalType[]).map((rt) => (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => setRentalType(rt)}
                      className={`rounded-xl border p-3 text-left text-sm font-semibold capitalize ${
                        rentalType === rt
                          ? 'border-teal-500 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {rt.replace('_', ' ')}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between pt-3">
                  <Button variant="outline" onClick={() => setStep(2)}>
                    Back
                  </Button>
                  <Button variant="secondary" onClick={() => setStep(4)}>
                    Next: Dates & Charges
                  </Button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3">
                <label className="block text-sm font-semibold">Step 4: Dates & Payment Details</label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-slate-500">Start Date & Time</label>
                    <Input
                      type="datetime-local"
                      value={startAt}
                      onChange={(e) => setStartAt(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Expected Return</label>
                    <Input
                      type="datetime-local"
                      value={expectedReturnAt}
                      onChange={(e) => setExpectedReturnAt(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Advance Paid (₹)</label>
                    <Input
                      type="number"
                      min={0}
                      value={advanceRupees}
                      onChange={(e) => setAdvanceRupees(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">
                      Refundable Deposit (₹) (Suggested: {formatINR(suggestedDeposit)})
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={depositRupees}
                      onChange={(e) => setDepositRupees(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Transport Charges (₹)</label>
                    <Input
                      type="number"
                      min={0}
                      value={transportRupees}
                      onChange={(e) => setTransportRupees(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Discount (₹)</label>
                    <Input
                      type="number"
                      min={0}
                      value={discountRupees}
                      onChange={(e) => setDiscountRupees(Number(e.target.value))}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-500">Payment Method</label>
                  <Select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="credit">Credit</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-slate-500">Notes</label>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Site location, accessories..." />
                </div>
                <div className="flex justify-between pt-3">
                  <Button variant="outline" onClick={() => setStep(3)}>
                    Back
                  </Button>
                  <Button variant="secondary" onClick={() => setStep(5)}>
                    Next: Review Estimate
                  </Button>
                </div>
              </div>
            )}

            {step >= 5 && (
              <div className="space-y-4">
                <label className="block text-sm font-semibold">
                  Step 5 & 6: Calculated Estimate & Confirmation
                </label>
                <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm dark:bg-slate-800/70">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Machines:</span>
                    <span className="font-semibold">
                      {selectedMachines.map((m) => m.asset_code).join(', ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Estimated Rental Total:</span>
                    <span className="font-bold">{formatINR(previewTotalPaise)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Paid:</span>
                    <span className="font-semibold text-emerald-600">₹{advanceRupees}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Outstanding Rental Balance:</span>
                    <span className="font-bold text-red-600">
                      {formatINR(Math.max(0, previewTotalPaise - rupeesToPaise(advanceRupees)))}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
                    <span className="text-slate-500">Refundable Security Deposit (Separate):</span>
                    <span className="font-bold">₹{depositRupees}</span>
                  </div>
                </div>
                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => setStep(4)}>
                    Back
                  </Button>
                  <Button variant="secondary" onClick={handleConfirmRental}>
                    <Check className="h-4 w-4" /> Confirm & Issue Rental
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {receiptRental && shop && (
        <ReceiptModal
          rental={receiptRental}
          shop={shop}
          onClose={() => setReceiptRental(null)}
        />
      )}
    </AppShell>
  );
}

export default function RentalsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading rentals...</div>}>
      <RentalsContent />
    </Suspense>
  );
}
