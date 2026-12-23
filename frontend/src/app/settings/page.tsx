'use client';

import React, { useEffect, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { apiFetch } from '@/services/api';
import type { ApplicationSettings, AuditLog, RentalPricingRules, Shop } from '@/types/database';

export default function SettingsPage() {
  const { can, t, triggerRefresh } = useApp();
  const [shop, setShop] = useState<Shop | null>(null);
  const [rules, setRules] = useState<RentalPricingRules | null>(null);
  const [settings, setSettings] = useState<ApplicationSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiFetch<{
      shop: Shop;
      pricing_rules: RentalPricingRules;
      settings: ApplicationSettings;
      audit_logs: AuditLog[];
    }>('/api/v1/settings').then((d) => {
      setShop(d.shop);
      setRules(d.pricing_rules);
      setSettings(d.settings);
      setAuditLogs(d.audit_logs || []);
    });
  }, []);

  const handleSave = async () => {
    await apiFetch('/api/v1/settings', {
      method: 'PATCH',
      body: JSON.stringify({ shop, pricing_rules: rules, settings }),
    });
    triggerRefresh();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleBackupExport = () => {
    const blob = new Blob([JSON.stringify({ shop, rules, settings, auditLogs }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toolmate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  if (!shop || !rules || !settings) {
    return (
      <AppShell>
        <div className="p-6 text-sm text-slate-500">{t.common.loading}</div>
      </AppShell>
    );
  }

  const isOwner = can('configure_pricing');

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold sm:text-2xl">{t.nav.settings}</h1>
          <div className="flex gap-2">
            {can('export_backup') && (
              <Button variant="outline" size="sm" onClick={handleBackupExport}>
                <Download className="h-4 w-4" /> Export Backup
              </Button>
            )}
            {isOwner && (
              <Button variant="secondary" size="sm" onClick={handleSave}>
                <Save className="h-4 w-4" /> {saved ? 'Saved!' : 'Save Changes'}
              </Button>
            )}
          </div>
        </div>

        <Card className="space-y-3 p-5">
          <h2 className="text-sm font-bold">Shop & Owner Profile</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-xs text-slate-500">Shop Name (English)</label>
              <Input
                disabled={!isOwner}
                value={shop.name}
                onChange={(e) => setShop({ ...shop, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Shop Name (Tamil)</label>
              <Input
                disabled={!isOwner}
                value={shop.name_ta || ''}
                onChange={(e) => setShop({ ...shop, name_ta: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Owner Name</label>
              <Input
                disabled={!isOwner}
                value={shop.owner_name}
                onChange={(e) => setShop({ ...shop, owner_name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Phone</label>
              <Input
                disabled={!isOwner}
                value={shop.phone}
                onChange={(e) => setShop({ ...shop, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">City</label>
              <Input
                disabled={!isOwner}
                value={shop.city}
                onChange={(e) => setShop({ ...shop, city: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Address</label>
              <Input
                disabled={!isOwner}
                value={shop.address}
                onChange={(e) => setShop({ ...shop, address: e.target.value })}
              />
            </div>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-3 p-5">
            <h2 className="text-sm font-bold">Rental Pricing Rules</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs text-slate-500">Billing Mode</label>
                <Select
                  disabled={!isOwner}
                  value={rules.billing_mode}
                  onChange={(e) =>
                    setRules({ ...rules, billing_mode: e.target.value as '24_hour' | 'calendar_day' })
                  }
                >
                  <option value="24_hour">24-Hour Rolling</option>
                  <option value="calendar_day">Calendar Day</option>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-500">Grace Period (Minutes)</label>
                <Input
                  disabled={!isOwner}
                  type="number"
                  value={rules.grace_period_minutes}
                  onChange={(e) =>
                    setRules({ ...rules, grace_period_minutes: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Overtime Rate (%)</label>
                <Input
                  disabled={!isOwner}
                  type="number"
                  value={rules.overtime_rate_percent}
                  onChange={(e) =>
                    setRules({ ...rules, overtime_rate_percent: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Weekly Discount (%)</label>
                <Input
                  disabled={!isOwner}
                  type="number"
                  value={rules.weekly_discount_percent}
                  onChange={(e) =>
                    setRules({ ...rules, weekly_discount_percent: Number(e.target.value) })
                  }
                />
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="text-sm font-bold">AI Assistant & Provider Settings</h2>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                disabled={!isOwner}
                type="checkbox"
                checked={settings.ai_enabled}
                onChange={(e) => setSettings({ ...settings, ai_enabled: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
              Enable ToolMate AI Assistant
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs text-slate-500">AI Provider</label>
                <Select
                  disabled={!isOwner}
                  value={settings.ai_provider}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      ai_provider: e.target.value as ApplicationSettings['ai_provider'],
                    })
                  }
                >
                  <option value="gemini">Google Gemini (Free Tier)</option>
                  <option value="groq">Groq (Free Tier Fallback)</option>
                  <option value="rule_based">Rule-Based Offline Fallback</option>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-500">Model Name</label>
                <Input
                  disabled={!isOwner}
                  value={settings.ai_model}
                  onChange={(e) => setSettings({ ...settings, ai_model: e.target.value })}
                />
              </div>
            </div>
          </Card>
        </div>

        {isOwner && (
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-bold">Recent Audit Logs</h2>
            <div className="max-h-60 space-y-2 overflow-y-auto text-xs">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60"
                >
                  <div>
                    <span className="font-bold text-teal-600">{log.action}</span> — {log.details}
                  </div>
                  <span className="text-slate-400">{log.user_name}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
