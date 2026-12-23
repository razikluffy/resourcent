'use client';

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Plus, QrCode, ScanLine, Search, Package, Wrench } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR } from '@/lib/utils/money';
import { QRCodeModal } from '@/components/inventory/QRCodeModal';
import { QRScannerModal } from '@/components/inventory/QRScannerModal';
import { apiFetch } from '@/services/api';
import type { Category, Machine, SparePart } from '@/types/database';

function InventoryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language, refreshKey, triggerRefresh } = useApp();

  const [machines, setMachines] = useState<Machine[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'machines' | 'spare_parts'>(
    searchParams.get('tab') === 'spare_parts' ? 'spare_parts' : 'machines'
  );

  const [showAddModal, setShowAddModal] = useState(searchParams.get('new') === '1');
  const [qrMachine, setQrMachine] = useState<Machine | null>(null);
  const [showScanner, setShowScanner] = useState(false);

  // Add / Bulk Add Form State
  const [form, setForm] = useState({
    category_id: 'cat-2',
    name_en: '',
    name_ta: '',
    brand: 'Bosch',
    model_number: '',
    daily_rate_rupees: 350,
    security_deposit_rupees: 1000,
    purchase_price_rupees: 9500,
    storage_location: 'Rack A1',
    quantity: 1,
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchInventory = useCallback(() => {
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (categoryFilter !== 'all') params.set('category_id', categoryFilter);
    if (search.trim()) params.set('q', search.trim());

    apiFetch<{ machines: Machine[]; categories: Category[]; spare_parts: SparePart[] }>(
      `/api/v1/machines?${params.toString()}`
    ).then((d) => {
      setMachines(d.machines || []);
      setCategories(d.categories || []);
      setSpareParts(d.spare_parts || []);
    });
  }, [statusFilter, categoryFilter, search]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory, refreshKey]);

  const handleAddMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/v1/machines', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowAddModal(false);
      setForm({ ...form, name_en: '', name_ta: '', model_number: '', quantity: 1 });
      triggerRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleQrDetected = (code: string) => {
    setShowScanner(false);
    setSearch(code);
    setActiveTab('machines');
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{t.nav.inventory}</h1>
            <p className="text-xs text-slate-500">
              {machines.length} machines • {spareParts.length} spare parts / consumables
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowScanner(true)}>
              <ScanLine className="h-4 w-4" /> Scan QR
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setShowAddModal(true)}>
              <Plus className="h-4 w-4" /> {t.dashboard.addMachine}
            </Button>
          </div>
        </div>

        {/* Main Tabs: Machines vs Spare Parts */}
        <div className="flex gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
          <button
            onClick={() => setActiveTab('machines')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              activeTab === 'machines'
                ? 'bg-[#0F2942] text-white dark:bg-teal-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
            }`}
          >
            <Wrench className="h-4 w-4" /> Machines ({machines.length})
          </button>
          <button
            onClick={() => setActiveTab('spare_parts')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              activeTab === 'spare_parts'
                ? 'bg-[#0F2942] text-white dark:bg-teal-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
            }`}
          >
            <Package className="h-4 w-4" /> Spare Parts & Consumables ({spareParts.length})
          </button>
        </div>

        {activeTab === 'machines' ? (
          <>
            {/* Search & Filters */}
            <Card className="grid gap-3 p-3 sm:grid-cols-3">
              <div className="relative">
                <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID (BHD-001), name, brand..."
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="available">Available</option>
                <option value="rented">Rented</option>
                <option value="repair">Under Maintenance / Damaged</option>
              </Select>
              <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {language === 'ta' ? c.name_ta : c.name_en}
                  </option>
                ))}
              </Select>
            </Card>

            {/* Machine Cards Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {machines.map((m) => (
                <Card key={m.id} className="flex flex-col justify-between gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-[#0F2942] dark:bg-slate-800 dark:text-teal-300">
                        {m.asset_code}
                      </span>
                      <h3 className="mt-1 truncate text-base font-bold">
                        {language === 'ta' ? m.name_ta : m.name_en}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {m.brand} {m.model_number ? `• ${m.model_number}` : ''} • {m.storage_location}
                      </p>
                    </div>
                    <Badge status={m.status} label={t.statuses[m.status]} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                    <div>
                      <span className="text-slate-500">Daily Rate:</span>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {formatINR(m.daily_rate_paise)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Deposit:</span>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {formatINR(m.security_deposit_paise)}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => setQrMachine(m)}
                    >
                      <QrCode className="h-3.5 w-3.5" /> QR Label
                    </Button>
                    {m.status === 'available' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => router.push(`/rentals?new=1&machine=${m.id}`)}
                      >
                        Rent Out
                      </Button>
                    )}
                    {m.status === 'rented' && (
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        onClick={() => router.push(`/returns?q=${m.asset_code}`)}
                      >
                        Return
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Item Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Unit Price</th>
                  <th className="px-4 py-3">Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {spareParts.map((sp) => {
                  const low = sp.quantity <= sp.min_stock_threshold;
                  return (
                    <tr key={sp.id}>
                      <td className="px-4 py-3 font-mono text-xs">{sp.sku}</td>
                      <td className="px-4 py-3 font-semibold">
                        {language === 'ta' && sp.name_ta ? sp.name_ta : sp.name_en}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{sp.category}</td>
                      <td className="px-4 py-3 font-bold">
                        {sp.quantity} {sp.unit}
                      </td>
                      <td className="px-4 py-3">{formatINR(sp.unit_price_paise)}</td>
                      <td className="px-4 py-3">
                        {low ? (
                          <Badge status="overdue" label="Low Stock" />
                        ) : (
                          <Badge status="available" label="OK" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      {/* Add / Bulk Add Machine Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <h2 className="mb-4 text-lg font-bold">Add Machine (Single or Bulk)</h2>
            <form onSubmit={handleAddMachine} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Category</label>
                  <Select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_en} ({c.code_prefix})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Quantity (Bulk Entry)</label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Machine Name (English)</label>
                  <Input
                    placeholder="e.g. Bosch Hammer Drill"
                    value={form.name_en}
                    onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Machine Name (Tamil)</label>
                  <Input
                    placeholder="e.g. போஷ் ஹேமர் டிரில்"
                    value={form.name_ta}
                    onChange={(e) => setForm({ ...form, name_ta: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Brand</label>
                  <Input
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Daily Rental (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.daily_rate_rupees}
                    onChange={(e) => setForm({ ...form, daily_rate_rupees: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Security Deposit (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.security_deposit_rupees}
                    onChange={(e) =>
                      setForm({ ...form, security_deposit_rupees: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Storage Location</label>
                  <Input
                    value={form.storage_location}
                    onChange={(e) => setForm({ ...form, storage_location: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="secondary" disabled={submitting}>
                  {submitting ? 'Saving...' : `Add ${form.quantity} Machine(s)`}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {qrMachine && <QRCodeModal machine={qrMachine} onClose={() => setQrMachine(null)} />}
      {showScanner && (
        <QRScannerModal onDetected={handleQrDetected} onClose={() => setShowScanner(false)} />
      )}
    </AppShell>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading inventory...</div>}>
      <InventoryContent />
    </Suspense>
  );
}
