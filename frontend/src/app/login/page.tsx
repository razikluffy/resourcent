'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wrench, ShieldCheck, User } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';

export default function LoginPage() {
  const router = useRouter();
  const { setRole } = useApp();
  const [email, setEmail] = useState('owner@srimurugantools.in');
  const [password, setPassword] = useState('••••••••');

  const handleDemoLogin = (role: 'owner' | 'staff') => {
    setRole(role);
    router.push('/');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <Card className="w-full max-w-md space-y-6 p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F2942] text-white shadow-md">
            <Wrench className="h-7 w-7 text-[#0EA5A4]" />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-[#0F2942] dark:text-white">ToolMate AI</h1>
          <p className="text-sm text-slate-500">Sri Murugan Power Tools & Rentals</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleDemoLogin('owner');
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email / Phone</label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full">
            Sign In
          </Button>
        </form>

        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
            Quick Demo Access
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => handleDemoLogin('owner')}>
              <ShieldCheck className="h-4 w-4" /> Owner
            </Button>
            <Button variant="outline" onClick={() => handleDemoLogin('staff')}>
              <User className="h-4 w-4" /> Staff
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
