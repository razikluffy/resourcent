'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Lock } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Card, Input } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR } from '@/lib/utils/money';
import { apiFetch } from '@/services/api';
import type { Rental } from '@/types/database';

export default function ReportsPage() {
  const { can, t } = useApp();
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    if (!can('view_financial_reports')) return;
    apiFetch<{ rentals: Rental[] }>('/api/v1/reports/revenue')
      .then((d) => setRentals(d.rentals || []))
      .catch(console.error);
  }, [can]);

  if (!can('view_financial_reports')) {
    return (
      <AppShell>
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <Lock className="h-10 w-10 text-slate-400" />
          <h2 className="text-lg font-bold">Owner Access Required</h2>
          <p className="text-sm text-slate-500">
            Financial reports are restricted to the Shop Owner role.
          </p>
        </Card>
      </AppShell>
    );
  }

  const filtered = rentals.filter((r) => {
    const d = r.start_at.slice(0, 10);
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  });

  const totalRentalRevenue = filtered.reduce((s, r) => s + r.total_amount_paise, 0);
  const cashCollected = filtered.reduce((s, r) => s + r.amount_paid_paise, 0);
  const outstandingBalance = filtered.reduce((s, r) => s + r.outstanding_paise, 0);
  const depositsHeld = filtered
    .filter((r) => r.status !== 'completed')
    .reduce((s, r) => s + r.deposit_held_paise, 0);

  const exportCsv = () => {
    const rows = [
      ['Rental ID', 'Customer', 'Status', 'Total (INR)', 'Paid (INR)', 'Outstanding (INR)', 'Deposit (INR)'],
      ...filtered.map((r) => [
        r.rental_number,
        r.customer_name || '',
        r.status,
        String(r.total_amount_paise / 100),
        String(r.amount_paid_paise / 100),
        String(r.outstanding_paise / 100),
        String(r.deposit_held_paise / 100),
      ]),
    ];
    const csv = rows.map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'toolmate-report.csv';
    a.click();
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      filtered.map((r) => ({
        Rental_ID: r.rental_number,
        Customer: r.customer_name,
        Status: r.status,
        Total_INR: r.total_amount_paise / 100,
        Paid_INR: r.amount_paid_paise / 100,
        Outstanding_INR: r.outstanding_paise / 100,
        Deposit_Held_INR: r.deposit_held_paise / 100,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rentals Report');
    XLSX.writeFile(wb, 'toolmate-report.xlsx');
  };

  const exportPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text('ToolMate AI — Financial & Rental Report', 14, 18);
    autoTable(doc, {
      startY: 26,
      head: [['Rental ID', 'Customer', 'Status', 'Total', 'Paid', 'Outstanding']],
      body: filtered.map((r) => [
        r.rental_number,
        r.customer_name || '',
        r.status,
        formatINR(r.total_amount_paise),
        formatINR(r.amount_paid_paise),
        formatINR(r.outstanding_paise),
      ]),
    });
    doc.save('toolmate-report.pdf');
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{t.nav.reports}</h1>
            <p className="text-xs text-slate-500">
              Revenue, Collections, Outstanding & Security Deposit Reconciliation
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="h-4 w-4" /> CSV
            </Button>
            <Button size="sm" variant="outline" onClick={exportExcel}>
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </Button>
            <Button size="sm" variant="secondary" onClick={exportPdf}>
              <FileText className="h-4 w-4" /> PDF
            </Button>
          </div>
        </div>

        <Card className="grid gap-3 p-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-500">From Date</label>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">To Date</label>
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500">Total Rental Revenue</p>
            <p className="mt-1 text-xl font-bold">{formatINR(totalRentalRevenue)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Cash / UPI Collected</p>
            <p className="mt-1 text-xl font-bold text-emerald-600">{formatINR(cashCollected)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Outstanding Balances</p>
            <p className="mt-1 text-xl font-bold text-red-600">{formatINR(outstandingBalance)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Refundable Deposits Held</p>
            <p className="mt-1 text-xl font-bold text-teal-600">{formatINR(depositsHeld)}</p>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
