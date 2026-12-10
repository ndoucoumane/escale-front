import { StatusBadge } from '@/components/common/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DOSSIER_PRIORITY, DOSSIER_STATUS, DOSSIER_TYPE_LABELS } from '@/features/transit/constants';
import type { TransitDossier } from '@/features/transit/types';
import { formatDateTime, formatRelative } from '@/lib/format';

interface DossierTableProps {
  dossiers: TransitDossier[];
  /** Masquée dans la fiche d'un client, où elle serait redondante. */
  showClient?: boolean;
}

/** Tableau de dossiers (tableau de bord, fiche client). La fiche dossier arrive avec le lot « Dossiers ». */
export function DossierTable({ dossiers, showClient = true }: DossierTableProps) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Dossier</TableHead>
            {showClient && <TableHead>Client</TableHead>}
            <TableHead>Type</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Priorité</TableHead>
            <TableHead className="text-right">Modifié</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {dossiers.map((dossier) => (
            <TableRow key={dossier.id}>
              <TableCell>
                <p className="tabular font-medium text-brand-800">{dossier.dossierNumber}</p>
                <p className="max-w-64 truncate text-xs text-muted-foreground">{dossier.subject}</p>
              </TableCell>
              {showClient && (
                <TableCell className="max-w-48 truncate">{dossier.client.companyName}</TableCell>
              )}
              <TableCell>{DOSSIER_TYPE_LABELS[dossier.dossierType]}</TableCell>
              <TableCell>
                <StatusBadge status={dossier.status} presentation={DOSSIER_STATUS} />
              </TableCell>
              <TableCell>
                <StatusBadge status={dossier.priority} presentation={DOSSIER_PRIORITY} withDot={false} />
              </TableCell>
              <TableCell className="text-right whitespace-nowrap text-muted-foreground">
                <time dateTime={dossier.updatedAt} title={formatDateTime(dossier.updatedAt)}>
                  {formatRelative(dossier.updatedAt)}
                </time>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
