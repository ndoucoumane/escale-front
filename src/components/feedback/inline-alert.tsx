import * as React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

const tones = {
  danger: { className: 'border-danger/20 bg-danger-soft text-danger', icon: AlertCircle },
  warning: { className: 'border-warning/20 bg-warning-soft text-warning', icon: AlertTriangle },
  info: { className: 'border-brand-200 bg-brand-50 text-brand-900', icon: Info },
  success: { className: 'border-success/20 bg-success-soft text-success', icon: CheckCircle2 },
} as const;

interface InlineAlertProps {
  tone?: keyof typeof tones;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

/** Message contextuel dans le flux de la page (erreur de formulaire, information). */
export function InlineAlert({ tone = 'info', title, children, className }: InlineAlertProps) {
  const { className: toneClass, icon: Icon } = tones[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border px-3.5 py-3 text-[13px]', toneClass, className)}
    >
      <Icon className="mt-px size-4 shrink-0" aria-hidden="true" />
      <div className="space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className={cn(title && 'text-foreground/80')}>{children}</div>
      </div>
    </div>
  );
}
