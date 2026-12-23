'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wrench, ShieldCheck, User } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const { setRole } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!supabase) {
      setRole('owner');
      router.push('/');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const { error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { role: 'owner', full_name: email.split('@')[0] },
          },
        });
        if (signUpErr) throw signUpErr;
        setInfo('Account created! Check your email to confirm, or sign in if auto-confirmed.');
        setIsSignUp(false);
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) throw signInErr;
        router.push('/');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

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

        {error && (
          <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
            <Input
              type="email"
              placeholder="owner@srimurugantools.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
            <Input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Please wait...' : isSignUp ? 'Create Account' : 'Sign In'}
          </Button>
          {supabase && (
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="w-full text-center text-xs font-semibold text-teal-600 hover:underline"
            >
              {isSignUp ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
            </button>
          )}
        </form>

        {!supabase && (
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
        )}
      </Card>
    </div>
  );
}
