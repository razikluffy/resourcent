'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Check, Plus } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR } from '@/lib/utils/money';
import { apiFetch } from '@/services/api';
import type { Machine, MaintenanceRecord } from '@/types/database';

interface ProfitabilityRow {
  machine_id: string;
  asset_code: string;
  name: string;
  purchase_price_paise: number;
  rental_income_paise: number;
  maintenance_cost_paise: number;
  net_profit_paise: number;
  recovery_percent: number;
}

export default function MaintenancePage() {
  const { t, refreshKey, triggerRefresh } = useApp();
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [profitability, setProfitability] = useState<ProfitabilityRow[]>([]);
  const [tab, setTab] = useState<'records' | 'profitability'>('records');
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    machine_id: '',
    repair_description: '',
    technician_name: 'In-house',
    spare_parts_used: '',
    repair_cost_rupees: 0,
    downtime_days: 1,
    status: 'in_progress',
  });

  const loadData = useCallback(() => {
    apiFetch<{
      records: MaintenanceRecord[];
      machines: Machine[];
      profitability: ProfitabilityRow[];
    }>('/api/v1/maintenance').then((d) => {
      setRecords(d.records || []);
      setMachines(d.machines || []);
      setProfitability(d.profitability || []);
    });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/v1/maintenance', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setShowAdd(false);
    triggerRefresh();
  };

  const markCompleted = async (id: string) => {
    await apiFetch(`/api/v1/maintenance/${id}`, {
      method: 'PATCH',
    });
    triggerRefresh();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{t.nav.maintenance}</h1>
            <p className="text-xs text-slate-500">
              Repair tracking, downtime & machine profitability
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" /> Log Repair
          </Button>
        </div>

        <div className="flex gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
          <button
            onClick={() => setTab('records')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === 'records' ? 'bg-[#0F2942] text-white dark:bg-teal-600' : 'text-slate-600'
            }`}
          >
            Service Logs ({records.length})
          </button>
          <button
            onClick={() => setTab('profitability')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === 'profitability' ? 'bg-[#0F2942] text-white dark:bg-teal-600' : 'text-slate-600'
            }`}
          >
            Machine Profitability & Cost Recovery
          </button>
        </div>

        {tab === 'records' ? (
          <div className="space-y-3">
            {records.map((mt) => (
              <Card key={mt.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-teal-600">
                      {mt.machine_asset_code}
                    </span>
                    <Badge status={mt.status} />
                  </div>
                  <h3 className="mt-1 font-bold">{mt.machine_name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{mt.repair_description}</p>
                  <p className="text-[11px] text-slate-400">
                    Date: {mt.service_date} • Tech: {mt.technician_name} • Downtime: {mt.downtime_days}d
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold">{formatINR(mt.repair_cost_paise)}</span>
                  {mt.status !== 'completed' && (
                    <Button size="sm" variant="outline" onClick={() => markCompleted(mt.id)}>
                      <Check className="h-3.5 w-3.5" /> Complete
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                <tr>
                  <th className="px-4 py-3">Asset ID</th>
                  <th className="px-4 py-3">Machine</th>
                  <th className="px-4 py-3 text-right">Purchase Cost</th>
                  <th className="px-4 py-3 text-right">Rental Income</th>
                  <th className="px-4 py-3 text-right">Repair Cost</th>
                  <th className="px-4 py-3 text-right">Net Profit</th>
                  <th className="px-4 py-3 text-right">Recovery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {profitability.slice(0, 15).map((row) => (
                  <tr key={row.machine_id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">{row.asset_code}</td>
                    <td className="px-4 py-3 font-semibold">{row.name}</td>
                    <td className="px-4 py-3 text-right">{formatINR(row.purchase_price_paise)}</td>
                    <td className="px-4 py-3 text-right text-emerald-600">
                      {formatINR(row.rental_income_paise)}
                    </td>
                    <td className="px-4 py-3 text-right text-orange-600">
                      {formatINR(row.maintenance_cost_paise)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{formatINR(row.net_profit_paise)}</td>
                    <td className="px-4 py-3 text-right font-bold text-teal-600">
                      {row.recovery_percent}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-bold">Log Machine Maintenance</h2>
            <form onSubmit={handleAdd} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Machine</label>
                <Select
                  value={form.machine_id}
                  onChange={(e) => setForm({ ...form, machine_id: e.target.value })}
                  required
                >
                  <option value="">-- Select Machine --</option>
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.asset_code} — {m.name_en}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Repair Description</label>
                <Input
                  value={form.repair_description}
                  onChange={(e) => setForm({ ...form, repair_description: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Repair Cost (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.repair_cost_rupees}
                    onChange={(e) => setForm({ ...form, repair_cost_rupees: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Downtime (Days)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.downtime_days}
                    onChange={(e) => setForm({ ...form, downtime_days: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="secondary">
                  Save Record
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
