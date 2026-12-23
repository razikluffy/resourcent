'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, MessageCircle, Phone, RotateCcw, CalendarPlus } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { formatINR } from '@/lib/utils/money';
import { formatDateIST, formatDateTamil } from '@/lib/utils/date';
import { apiFetch } from '@/services/api';
import type { Rental } from '@/types/database';

type OverdueRental = Rental & { overdueDays: number; isDueToday: boolean };

export default function OverduePage() {
  const router = useRouter();
  const { t, refreshKey, triggerRefresh } = useApp();
  const [rentals, setRentals] = useState<OverdueRental[]>([]);
  const [filter, setFilter] = useState('all');
  const [reminderLang, setReminderLang] = useState<'en' | 'ta'>('en');

  const loadOverdue = useCallback(() => {
    apiFetch<{ rentals: { rental: Rental; overdue_days: number; is_due_today: boolean }[] }>(
      `/api/v1/rentals/overdue?filter=${filter}`
    ).then((d) =>
      setRentals(
        (d.rentals || []).map((item) => ({
          ...item.rental,
          overdueDays: item.overdue_days,
          isDueToday: item.is_due_today,
        }))
      )
    );
  }, [filter]);

  useEffect(() => {
    loadOverdue();
  }, [loadOverdue, refreshKey]);

  const buildReminderMessage = (r: OverdueRental, lang: 'en' | 'ta') => {
    const machines = r.items.map((i) => i.machine_name).join(', ');
    if (lang === 'ta') {
      return `வணக்கம் ${r.customer_name}, தாங்கள் வாடகைக்கு எடுத்த ${machines} இயந்திரத்தை ${formatDateTamil(r.expected_return_at)} அன்று திருப்பித் தர வேண்டியிருந்தது. தயவுசெய்து இயந்திரத்தை திருப்பித் தரவும் அல்லது வாடகையை நீட்டிக்க எங்களை தொடர்பு கொள்ளவும். நன்றி.`;
    }
    return `Hello ${r.customer_name}, your ${machines} was due for return on ${formatDateIST(r.expected_return_at)}. Please return the machine or contact us to extend your rental. Thank you.`;
  };

  const handleWhatsApp = async (r: OverdueRental) => {
    const msg = buildReminderMessage(r, reminderLang);
    const phone = (r.customer_phone || '').replace(/\D/g, '');
    const waPhone = phone.length === 10 ? `91${phone}` : phone;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleExtendOneDay = async (r: OverdueRental) => {
    const next = new Date(r.expected_return_at);
    next.setDate(next.getDate() + 1);
    await apiFetch(`/api/v1/rentals/${r.id}/extend`, {
      method: 'POST',
      body: JSON.stringify({
        new_expected_return_at: next.toISOString(),
      }),
    });
    triggerRefresh();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{t.nav.overdue}</h1>
            <p className="text-xs text-slate-500">
              {rentals.length} unreturned rental(s) • Free WhatsApp click-to-chat reminders
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={reminderLang === 'en' ? 'primary' : 'outline'}
              onClick={() => setReminderLang('en')}
            >
              English Reminder
            </Button>
            <Button
              size="sm"
              variant={reminderLang === 'ta' ? 'primary' : 'outline'}
              onClick={() => setReminderLang('ta')}
            >
              தமிழ் Reminder
            </Button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Unreturned' },
            { id: 'due_today', label: 'Due Today' },
            { id: '1d', label: 'Overdue 1+ Days' },
            { id: '3d', label: 'Overdue 3+ Days' },
            { id: '7d', label: 'Overdue 7+ Days' },
            { id: '30d', label: 'Overdue 30+ Days' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                filter === f.id
                  ? 'bg-[#0F2942] text-white dark:bg-teal-600'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {rentals.map((r) => (
            <Card key={r.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {r.rental_number}
                    </span>
                    {r.overdueDays > 0 ? (
                      <Badge status="overdue" label={`${r.overdueDays} days overdue`} />
                    ) : (
                      <Badge status="active" label={r.isDueToday ? 'Due Today' : 'Active'} />
                    )}
                  </div>
                  <h3 className="mt-1 text-base font-bold">
                    {r.customer_name} • {r.customer_phone}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Machines: {r.items.map((i) => `${i.machine_asset_code} (${i.machine_name})`).join(', ')}
                  </p>
                  <p className="text-xs text-slate-400">
                    Expected: {formatDateIST(r.expected_return_at)}
                    {r.last_reminder_at && ` • Last reminded: ${formatDateIST(r.last_reminder_at)}`}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs text-slate-500">Outstanding</p>
                  <p className="text-lg font-bold text-red-600">{formatINR(r.outstanding_paise)}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <a href={`tel:${r.customer_phone}`}>
                  <Button size="sm" variant="outline">
                    <Phone className="h-3.5 w-3.5" /> Call
                  </Button>
                </a>
                <Button size="sm" variant="secondary" onClick={() => handleWhatsApp(r)}>
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp ({reminderLang.toUpperCase()})
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(buildReminderMessage(r, reminderLang));
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleExtendOneDay(r)}>
                  <CalendarPlus className="h-3.5 w-3.5" /> +1 Day
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => router.push(`/returns?rental=${r.rental_number}`)}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Return
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
