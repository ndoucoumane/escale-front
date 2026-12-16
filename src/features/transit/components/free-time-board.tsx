import * as React from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AlertOctagon, Banknote, ChevronRight, Clock, Eye, ShieldCheck } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { dossierPath } from '@/app/router/paths';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatDateMedium, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { StatusTone } from '@/types/status';
import { FREE_TIME_KIND_LABELS, freeTimePresentation } from '../constants';
import { documentApi, documentKeys } from '../documents-api';
import { URGENCY, urgencyOf, type Urgency } from '../free-time';
import type { FreeTimeAlert, FreeTimeKind } from '../types';

const KIND_CONTEXT: Record<FreeTimeKind, string> = {
  DEMURRAGE: 'Conteneur plein au port',
  DETENTION: 'Conteneur vide à rendre',
};

const fill: Record<Urgency, string> = { critical: 'bg-danger', urgent: 'bg-warning', watch: 'bg-info' };
const tileIcon: Record<StatusTone, string> = {
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
  brand: 'bg-brand-50 text-brand-700',
  success: 'bg-success-soft text-success',
  neutral: 'bg-neutral-soft text-neutral',
  muted: 'bg-muted text-muted-foreground',
};

function Tile({
  label,
  value,
  hint,
  icon,
  tone,
  loading,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  icon: React.ReactNode;
  tone: StatusTone;
  loading: boolean;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <span
          aria-hidden="true"
          className={cn(
            'flex size-9 items-center justify-center rounded-lg [&_svg]:size-[18px]',
            tileIcon[tone],
          )}
        >
          {icon}
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-24" />
      ) : (
        <p className="tabular mt-2 font-display text-[28px] leading-none font-semibold tracking-tight">
          {value}
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}

/** Part de la franchise consommée ; pleine (et rouge) une fois la franchise dépassée. */
function Gauge({ alert, urgency }: { alert: FreeTimeAlert; urgency: Urgency }) {
  const used =
    alert.status === 'EXCEEDED' || alert.freeDays === 0
      ? 1
      : (alert.freeDays - (alert.daysRemaining ?? 0)) / alert.freeDays;
  const { label } = freeTimePresentation(alert);
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <span className={cn('font-semibold', urgency === 'critical' ? 'text-danger' : 'text-foreground')}>
          {label}
        </span>
        <span className="tabular text-xs whitespace-nowrap text-muted-foreground">
          {formatNumber(alert.freeDays)} j gratuits
        </span>
      </div>
      <div
        role="meter"
        aria-label={`Franchise consommée pour ${alert.containerNumber}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.min(used, 1) * 100)}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn('h-full rounded-full', fill[urgency])}
          style={{ width: `${Math.min(used, 1) * 100}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Dernier jour gratuit : <span className="tabular">{formatDateMedium(alert.lastFreeDay)}</span>
      </p>
    </div>
  );
}

function Penalty({ alert }: { alert: FreeTimeAlert }) {
  if (alert.dailyRate === null)
    return <span className="text-xs text-subtle-foreground">Tarif non saisi</span>;
  const perDay = `${formatMoney(alert.dailyRate, 'XOF')} / jour`;
  return alert.status === 'EXCEEDED' ? (
    <div>
      <p className="tabular font-semibold whitespace-nowrap text-danger">
        {formatMoney(alert.penaltyAmount, 'XOF')}
      </p>
      <p className="tabular text-xs whitespace-nowrap text-muted-foreground">{perDay}</p>
    </div>
  ) : (
    <div>
      <p className="tabular font-medium whitespace-nowrap">{formatMoney(0, 'XOF')}</p>
      <p className="tabular text-xs whitespace-nowrap text-muted-foreground">ensuite {perDay}</p>
    </div>
  );
}

const ROW_GRID =
  'lg:grid lg:grid-cols-[7.5rem_minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1.5fr)_9.5rem_1.25rem] lg:items-center lg:gap-6';

function AlertRow({ alert }: { alert: FreeTimeAlert }) {
  const navigate = useNavigate();
  const urgency = urgencyOf(alert);
  const target = `${dossierPath(alert.dossierId)}?onglet=conteneurs`;
  return (
    <li
      className={cn(
        'cursor-pointer px-5 py-4 transition-colors hover:bg-surface-sunken/60',
        'grid grid-cols-2 gap-x-4 gap-y-3',
        ROW_GRID,
      )}
      onClick={() => navigate(target)}
    >
      <div className="col-span-2 lg:col-span-1">
        <Badge tone={URGENCY[urgency].tone}>
          <span aria-hidden="true" className={cn('size-1.5 rounded-full', fill[urgency])} />
          {URGENCY[urgency].label}
        </Badge>
      </div>
      <div className="min-w-0">
        <p className="tabular truncate font-mono text-[15px] font-semibold tracking-tight">
          {alert.containerNumber}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {FREE_TIME_KIND_LABELS[alert.kind]} · {KIND_CONTEXT[alert.kind]}
        </p>
      </div>
      <div className="min-w-0">
        <Link
          to={target}
          className="tabular text-[13px] font-semibold text-brand-800 hover:underline"
          onClick={(event) => event.stopPropagation()}
        >
          {alert.dossierNumber}
        </Link>
        <div className="mt-1 flex flex-wrap gap-1">
          {alert.redCircuit && <Badge tone="danger">Circuit rouge</Badge>}
          {alert.dossierStatus === 'BLOCKED' && <Badge tone="warning">Dossier bloqué</Badge>}
          {!alert.redCircuit && alert.dossierStatus !== 'BLOCKED' && (
            <span className="text-xs text-subtle-foreground">Aucun blocage signalé</span>
          )}
        </div>
      </div>
      <div className="col-span-2 lg:col-span-1">
        <Gauge alert={alert} urgency={urgency} />
      </div>
      <div className="lg:text-right">
        <Penalty alert={alert} />
      </div>
      <ChevronRight className="hidden size-4 text-subtle-foreground lg:block" aria-hidden="true" />
    </li>
  );
}

function FilterChip({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  count: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] font-medium transition-colors',
        active
          ? 'border-brand-700 bg-brand-700 text-white'
          : 'border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground',
      )}
    >
      {children}
      <span
        className={cn(
          'tabular rounded-full px-1.5 text-[11px] leading-4 font-semibold',
          active ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground',
        )}
      >
        {count}
      </span>
    </button>
  );
}

/**
 * Suivi des franchises : conteneurs dont la franchise est dépassée ou arrive à échéance, classés par le
 * serveur (dépassements d'abord), avec l'urgence, la part de franchise consommée et les pénalités.
 */
export function FreeTimeBoard() {
  const alerts = useQuery({ queryKey: documentKeys.freeTimeAlerts, queryFn: documentApi.freeTimeAlerts });
  const { values, update } = useUrlFilters(['urgence', 'periode'] as const);
  const all = alerts.data ?? [];
  const byUrgency = (urgency: Urgency) => all.filter((alert) => urgencyOf(alert) === urgency);
  const critical = byUrgency('critical');
  const penalties = critical.reduce((sum, alert) => sum + (alert.penaltyAmount ?? 0), 0);

  // Seul le filtre « Urgentes » est proposé : les autres niveaux se lisent sur les badges.
  const urgentOnly = values.urgence === 'urgent';
  const kindFilter = (['DEMURRAGE', 'DETENTION'] as const).find((k) => k === values.periode) ?? null;
  const ofKind = all.filter((alert) => !kindFilter || alert.kind === kindFilter);
  const shown = ofKind.filter((alert) => !urgentOnly || urgencyOf(alert) === 'urgent');
  const loading = !alerts.data && !alerts.error;

  return (
    <div className="space-y-6">
      <section aria-label="Synthèse des franchises" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile
          label="Franchises dépassées"
          value={formatNumber(critical.length)}
          hint={URGENCY.critical.hint}
          icon={<AlertOctagon />}
          tone={critical.length > 0 ? 'danger' : 'brand'}
          loading={loading}
        />
        <Tile
          label="Urgentes"
          value={formatNumber(byUrgency('urgent').length)}
          hint={URGENCY.urgent.hint}
          icon={<Clock />}
          tone="warning"
          loading={loading}
        />
        <Tile
          label="À surveiller"
          value={formatNumber(byUrgency('watch').length)}
          hint={URGENCY.watch.hint}
          icon={<Eye />}
          tone="info"
          loading={loading}
        />
        <Tile
          label="Pénalités en cours"
          value={formatMoney(penalties, 'XOF')}
          hint="Cumul à ce jour des franchises dépassées"
          icon={<Banknote />}
          tone={penalties > 0 ? 'danger' : 'brand'}
          loading={loading}
        />
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div role="group" aria-label="Filtrer par urgence" className="flex flex-wrap gap-2">
            <FilterChip active={!urgentOnly} onClick={() => update({ urgence: null })} count={ofKind.length}>
              Toutes
            </FilterChip>
            <FilterChip
              active={urgentOnly}
              onClick={() => update({ urgence: urgentOnly ? null : 'urgent' })}
              count={ofKind.filter((alert) => urgencyOf(alert) === 'urgent').length}
            >
              Urgentes
            </FilterChip>
          </div>
          <div
            role="group"
            aria-label="Filtrer par période"
            className="inline-flex self-start rounded-lg border border-border bg-surface-sunken p-0.5"
          >
            {([null, 'DEMURRAGE', 'DETENTION'] as const).map((kind) => (
              <button
                key={kind ?? 'all'}
                type="button"
                aria-pressed={kindFilter === kind}
                onClick={() => update({ periode: kind })}
                className={cn(
                  'h-7 rounded-md px-3 text-[13px] font-medium transition-colors',
                  kindFilter === kind
                    ? 'bg-surface text-foreground ring-1 ring-border'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {kind ? FREE_TIME_KIND_LABELS[kind] : 'Toutes périodes'}
              </button>
            ))}
          </div>
        </div>

        {alerts.error ? (
          <ErrorState error={alerts.error} onRetry={() => void alerts.refetch()} />
        ) : loading ? (
          <TableSkeleton rows={4} columns={5} />
        ) : all.length === 0 ? (
          <EmptyState
            className="py-16"
            icon={<ShieldCheck />}
            title="Aucune franchise en alerte"
            description="Tous les conteneurs suivis sont dans les délais. Une alerte apparaît 3 jours avant la fin de la franchise."
          />
        ) : shown.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={<ShieldCheck />}
            title="Aucune alerte pour ce filtre"
            description="Modifiez l'urgence ou la période pour voir les autres conteneurs."
          />
        ) : (
          <>
            <div
              aria-hidden="true"
              className={cn(
                'hidden border-b border-border bg-surface-sunken/60 px-5 py-2 text-xs font-medium text-muted-foreground lg:grid',
                ROW_GRID,
              )}
            >
              <span>Urgence</span>
              <span>Conteneur</span>
              <span>Dossier</span>
              <span>Franchise</span>
              <span className="text-right">Pénalités</span>
              <span />
            </div>
            <ul aria-label="Conteneurs en alerte" className="divide-y divide-border">
              {shown.map((alert) => (
                <AlertRow key={`${alert.associationId}-${alert.kind}`} alert={alert} />
              ))}
            </ul>
          </>
        )}
      </Card>

      <p className="text-xs text-muted-foreground">
        Le jour de débarquement (ou de sortie du port pour la détention) compte comme premier jour de
        franchise. Les dates et tarifs se saisissent sur chaque conteneur, dans l'onglet Conteneurs du
        dossier.
      </p>
    </div>
  );
}
