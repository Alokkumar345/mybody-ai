import React from 'react';
import { Loader2, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn('card-surface p-4 sm:p-5', className)}>{children}</div>;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  loading,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const variants = {
    primary:
      'bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-50',
    secondary:
      'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-[#1a2923] dark:text-emerald-50 dark:hover:bg-[#22352d] border border-slate-200 dark:border-[#24392f]',
    ghost:
      'bg-transparent text-slate-600 hover:bg-slate-100 dark:text-emerald-200/80 dark:hover:bg-[#16221d]',
    danger:
      'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/25',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2 text-sm rounded-xl',
    lg: 'px-5 py-2.5 text-sm rounded-xl',
  };
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-colors focus-ring cursor-pointer disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Input({
  label,
  error,
  hint,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="text-xs font-medium text-slate-700 dark:text-emerald-100/80">
          {label}
        </span>
      )}
      <input
        className={cn(
          'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-ring dark:border-[#24392f] dark:bg-[#0c1410] dark:text-emerald-50 dark:placeholder:text-emerald-200/30',
          error && 'border-rose-500',
          className
        )}
        {...props}
      />
      {hint && !error && <p className="text-[11px] text-slate-500 dark:text-emerald-200/50">{hint}</p>}
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </label>
  );
}

export function Select({
  label,
  children,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="text-xs font-medium text-slate-700 dark:text-emerald-100/80">
          {label}
        </span>
      )}
      <select
        className={cn(
          'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-ring dark:border-[#24392f] dark:bg-[#0c1410] dark:text-emerald-50',
          className
        )}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function ProgressBar({
  value,
  max,
  colorClass = 'bg-emerald-500',
  heightClass = 'h-2.5',
}: {
  value: number;
  max: number;
  colorClass?: string;
  heightClass?: string;
}) {
  const width = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1a2923]', heightClass)}>
      <div
        className={cn('h-full rounded-full transition-all duration-300', colorClass)}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export function Badge({
  children,
  tone = 'green',
}: {
  children: React.ReactNode;
  tone?: 'green' | 'amber' | 'rose' | 'slate' | 'blue';
}) {
  const tones = {
    green: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
    rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
    slate: 'bg-slate-200/70 text-slate-700 dark:bg-[#1c2c25] dark:text-emerald-100/70 border-slate-300 dark:border-[#24392f]',
    blue: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium', tones[tone])}>
      {children}
    </span>
  );
}

export function LoadingState({ message = 'Loading your data...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500 dark:text-emerald-200/60">
      <Loader2 className="h-7 w-7 animate-spin text-emerald-500" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-[#24392f]">
      <div className="mb-3 rounded-2xl bg-emerald-500/10 p-3 text-emerald-500">{icon}</div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-emerald-200/60">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="card-surface max-h-[90vh] w-full max-w-lg overflow-y-auto p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-emerald-50">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-emerald-200/60 dark:hover:bg-[#1a2923]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-emerald-50 sm:text-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-emerald-200/60 sm:text-sm">
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
