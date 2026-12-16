import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Container, FileText, Plane, Receipt, Ship, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney, formatNumber, formatWeightKg } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CUSTOMS_STATUS, transportDocuments } from '../../constants';
import { documentApi, documentKeys } from '../../documents-api';
import type { CustomsStatus, TransportMode } from '../../types';

interface FigureProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  detail: React.ReactNode;
  onOpen: () => void;
}

function Figure({ icon, label, value, detail, onOpen }: FigureProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/50 focus-visible:shadow-focus focus-visible:outline-none"
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 [&_svg]:size-[18px]"
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] text-muted-foreground">{label}</span>
        <span className="tabular block font-display text-xl font-semibold">{formatNumber(value)}</span>
        <span className="block truncate text-xs text-muted-foreground">{detail}</span>
      </span>
    </button>
  );
}

/**
 * Chiffres clés du dossier (`GET /summary`) ; chaque carte ouvre l'onglet correspondant. BL et LTA suivent
 * le mode de transport, comme leurs onglets.
 */
export function DossierFigures({
  dossierId,
  transportMode,
  onOpenTab,
}: {
  dossierId: string;
  transportMode: TransportMode;
  onOpenTab: (tab: string) => void;
}) {
  const summary = useQuery({
    queryKey: documentKeys.summary(dossierId),
    queryFn: () => documentApi.summary(dossierId),
  });

  if (summary.error) return null;
  if (!summary.data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[86px] w-full rounded-xl" />
        ))}
      </div>
    );
  }

  const { declarations, billOfLadingCount, airWaybillCount, containers, fees, activeAssignees } =
    summary.data;
  const documents = transportDocuments(transportMode, summary.data);
  const feeCount = fees.reduce((sum, total) => sum + total.count, 0);
  const toPay = fees
    .filter((total) => total.toPay > 0)
    .map((total) => formatMoney(total.toPay, total.currency))
    .join(' · ');
  const byStatus = Object.entries(declarations.byStatus)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([status, n]) => `${n} ${CUSTOMS_STATUS[status as CustomsStatus].label.toLowerCase()}`)
    .join(' · ');
  const lead = activeAssignees.find((a) => a.role === 'LEAD');

  return (
    <div
      className={cn(
        'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
        documents.billsOfLading && documents.airWaybills ? '2xl:grid-cols-6' : '2xl:grid-cols-5',
      )}
    >
      <Figure
        icon={<FileText />}
        label="Déclarations"
        value={declarations.total}
        detail={byStatus || 'Aucune déclaration'}
        onOpen={() => onOpenTab('declarations')}
      />
      {documents.billsOfLading && (
        <Figure
          icon={<Ship />}
          label="Connaissements (BL)"
          value={billOfLadingCount}
          detail={billOfLadingCount ? 'Originaux, Sea Waybills, copies' : 'Aucun BL'}
          onOpen={() => onOpenTab('bl')}
        />
      )}
      {documents.airWaybills && (
        <Figure
          icon={<Plane />}
          label="LTA"
          value={airWaybillCount}
          detail={airWaybillCount ? 'MAWB et HAWB' : 'Aucune LTA'}
          onOpen={() => onOpenTab('lta')}
        />
      )}
      <Figure
        icon={<Container />}
        label="Conteneurs"
        value={containers.count}
        detail={
          containers.count
            ? `${formatWeightKg(containers.totalGrossWeightKg)} · ${formatNumber(containers.totalPackages)} colis`
            : 'Aucun conteneur'
        }
        onOpen={() => onOpenTab('conteneurs')}
      />
      <Figure
        icon={<Receipt />}
        label="Frais"
        value={feeCount}
        detail={feeCount === 0 ? 'Aucun frais' : toPay ? `Reste à payer : ${toPay}` : 'Tout est réglé'}
        onOpen={() => onOpenTab('frais')}
      />
      <Figure
        icon={<Users />}
        label="Agents affectés"
        value={activeAssignees.length}
        detail={lead ? `Responsable : ${lead.user.fullName}` : 'Aucun responsable'}
        onOpen={() => onOpenTab('equipe')}
      />
    </div>
  );
}
