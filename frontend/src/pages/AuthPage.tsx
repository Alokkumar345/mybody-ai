import React, { useState } from 'react';
import { Flame, ShieldCheck, Sparkles, TrendingUp, Utensils } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Input } from '../components/ui';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        if (fullName.trim().length < 2) {
          setError('Please enter your name (at least 2 characters).');
          setSubmitting(false);
          return;
        }
        if (password.length < 8) {
          setError('Password must be at least 8 characters.');
          setSubmitting(false);
          return;
        }
        await register(fullName.trim(), email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-[#090f0c]">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl dark:border-[#1f3028] dark:bg-[#101815] md:grid-cols-2">
        {/* Left brand panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-[#064e3b] via-[#0c1f17] to-[#090f0c] p-8 text-emerald-50">
          <div>
            <div className="mb-8 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 text-slate-950">
                <Flame className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">MyBody AI</h1>
                <p className="text-xs text-emerald-300/80">365-Day Transformation OS</p>
              </div>
            </div>
            <h2 className="text-2xl font-bold leading-tight">
              Build your healthiest physique with real data, not guesswork.
            </h2>
            <p className="mt-3 text-sm text-emerald-100/75">
              Track Indian meals with 17 micronutrients, workouts, hydration, sleep, discipline streaks,
              and private transformation progress — all in one secure app.
            </p>
          </div>
          <div className="mt-8 space-y-3 text-xs text-emerald-100/80">
            <div className="flex items-center gap-2.5">
              <Utensils className="h-4 w-4 text-emerald-400" />
              <span>Indian food database with transparent reference estimates</span>
            </div>
            <div className="flex items-center gap-2.5">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <span>Day 1 to Day 365 measurements & milestone comparisons</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <span>Grounded AI assistant that only uses your logged data</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Private, encrypted authentication & JSON backup export</span>
            </div>
          </div>
        </div>

        {/* Right form panel */}
        <div className="p-8">
          <div className="mb-6 flex rounded-xl bg-slate-100 p-1 dark:bg-[#0c1410]">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-600 dark:text-emerald-200/70'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-600 dark:text-emerald-200/70'
              }`}
            >
              Sign In
            </button>
          </div>

          <h3 className="text-lg font-bold text-slate-900 dark:text-emerald-50">
            {mode === 'register' ? 'Start Day 1 of your transformation' : 'Welcome back'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-emerald-200/60">
            {mode === 'register'
              ? 'No fake data is pre-filled. Your dashboard reflects only what you record.'
              : 'Sign in to continue tracking your daily consistency.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <Input
                label="Full Name"
                placeholder="e.g., Arjun Verma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            )}
            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={submitting}>
              {mode === 'register' ? 'Create Account & Begin' : 'Sign In'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
