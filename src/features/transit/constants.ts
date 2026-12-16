import type { StatusPresentation } from '@/types/status';
import type {
  AirWaybillType,
  AssignmentRole,
  BadReturnIssuer,
  BescStatus,
  BillOfLadingType,
  ContainerType,
  CustomsCircuit,
  CustomsStatus,
  DossierStatus,
  DossierType,
  FeePaymentStatus,
  FeeType,
  FreeTime,
  FreeTimeKind,
  FreightTerms,
  TransportMode,
} from './types';

/** Ordre du cycle de vie, utilisé pour les filtres et les graphiques. */
export const DOSSIER_STATUSES: readonly DossierStatus[] = [
  'OPEN',
  'IN_PROGRESS',
  'BLOCKED',
  'COMPLETED',
  'CLOSED',
  'CANCELLED',
];

export const DOSSIER_STATUS: Record<DossierStatus, StatusPresentation> = {
  OPEN: { label: 'Ouvert', tone: 'info' },
  IN_PROGRESS: { label: 'En cours', tone: 'brand' },
  BLOCKED: { label: 'Bloqué', tone: 'warning' },
  COMPLETED: { label: 'Terminé', tone: 'success' },
  CLOSED: { label: 'Clôturé', tone: 'muted' },
  CANCELLED: { label: 'Annulé', tone: 'danger' },
};

export const CUSTOMS_STATUS: Record<CustomsStatus, StatusPresentation> = {
  DRAFT: { label: 'Brouillon', tone: 'neutral' },
  LODGED: { label: 'Déposée', tone: 'info' },
  UNDER_INSPECTION: { label: 'En contrôle', tone: 'warning' },
  RELEASED: { label: 'Mainlevée', tone: 'success' },
  REJECTED: { label: 'Rejetée', tone: 'danger' },
  CANCELLED: { label: 'Annulée', tone: 'muted' },
};

/** Circuit de dédouanement attribué par la douane après le dépôt de la déclaration. */
export const CUSTOMS_CIRCUIT: Record<CustomsCircuit, StatusPresentation> = {
  GREEN: { label: 'Circuit vert', tone: 'success' },
  YELLOW: { label: 'Circuit jaune', tone: 'warning' },
  RED: { label: 'Circuit rouge', tone: 'danger' },
};

/** Ce que chaque circuit implique, affiché sous le choix du circuit. */
export const CUSTOMS_CIRCUIT_HINTS: Record<CustomsCircuit, string> = {
  GREEN: 'Bon à enlever sans contrôle.',
  YELLOW: 'Contrôle documentaire.',
  RED: 'Visite physique de la marchandise.',
};

export const FEE_TYPE_LABELS: Record<FeeType, string> = {
  BAD_INVOICE: 'Facture BAD',
  AIR_WAYBILL: 'Frais de LTA',
  PORT_TAX: 'Taxe de port',
  HANDLING: 'Manutention',
  BSC: 'BSC',
  ESCORT: 'Escorte',
  BRIGADE: 'Brigade',
  DEMURRAGE: 'Surestaries',
  DETENTION: 'Détention',
  STORAGE: 'Magasinage',
  OTHER: 'Autre',
};

/** Détail affiché sous le libellé court, pour les sigles du métier. */
export const FEE_TYPE_HINTS: Partial<Record<FeeType, string>> = {
  BAD_INVOICE: 'Bon à délivrer de la compagnie maritime',
  AIR_WAYBILL: 'Émission de la lettre de transport aérien (compagnie aérienne ou agent de fret)',
  BSC: 'Bordereau de suivi de cargaison',
  ESCORT: 'Escorte douanière',
  DEMURRAGE: 'Conteneur plein resté au port après la franchise',
  DETENTION: 'Conteneur vide rendu au dépôt après la franchise',
  STORAGE: 'Stockage sur le terminal du port',
};

/** Facture BAD d'un dossier d'import : elle porte aussi le BSC (montants séparés, suivi du BESC). */
export const isBadBsc = (feeType: FeeType, dossierType: DossierType) =>
  feeType === 'BAD_INVOICE' && dossierType === 'IMPORT';

/** Libellé du type de frais selon le dossier : « Facture BAD / BSC » à l'import. */
export function feeTypeLabel(feeType: FeeType, dossierType: DossierType): string {
  return isBadBsc(feeType, dossierType) ? 'Facture BAD / BSC' : FEE_TYPE_LABELS[feeType];
}

export function feeTypeHint(feeType: FeeType, dossierType: DossierType): string | undefined {
  return isBadBsc(feeType, dossierType)
    ? 'Bon à délivrer de la compagnie maritime et bordereau électronique de suivi des cargaisons (BESC)'
    : FEE_TYPE_HINTS[feeType];
}

export const BESC_STATUS: Record<BescStatus, StatusPresentation> = {
  IN_PROGRESS: { label: 'En cours', tone: 'warning' },
  RETURNED: { label: 'Renvoyé', tone: 'danger' },
  VALIDATED: { label: 'Validé', tone: 'success' },
};

export const BAD_RETURN_ISSUER_LABELS: Record<BadReturnIssuer, string> = {
  CUSTOMS: 'Douane',
  COSEC: 'COSEC',
  SHIPPING_LINE: 'Compagnie maritime',
};

export const FREE_TIME_KIND_LABELS: Record<FreeTimeKind, string> = {
  DEMURRAGE: 'Surestaries',
  DETENTION: 'Détention',
};

const days = (count: number) => `${count} jour${count > 1 ? 's' : ''}`;

/** Libellé et tonalité de la franchise d'un conteneur, à la date du jour. */
export function freeTimePresentation(freeTime: FreeTime): StatusPresentation {
  const remaining = freeTime.daysRemaining ?? 0;
  const exceeded = freeTime.daysExceeded ?? 0;
  switch (freeTime.status) {
    case 'NOT_TRACKED':
      return { label: 'Non suivie', tone: 'muted' };
    case 'RUNNING':
      return { label: `${days(remaining)} restants`, tone: 'info' };
    case 'EXPIRING':
      return {
        label: remaining === 0 ? 'Dernier jour gratuit' : `Plus que ${days(remaining)}`,
        tone: 'warning',
      };
    case 'EXCEEDED':
      return { label: `Dépassée de ${days(exceeded)}`, tone: 'danger' };
    case 'ENDED_IN_TIME':
      return { label: 'Dans la franchise', tone: 'success' };
    case 'ENDED_LATE':
      return { label: `${days(exceeded)} facturé${exceeded > 1 ? 's' : ''}`, tone: 'danger' };
  }
}

export const FEE_PAYMENT_STATUS: Record<FeePaymentStatus, StatusPresentation> = {
  TO_PAY: { label: 'À payer', tone: 'warning' },
  PAID: { label: 'Réglé', tone: 'success' },
};

export const DOSSIER_TYPE_LABELS: Record<DossierType, string> = {
  IMPORT: 'Import',
  EXPORT: 'Export',
  TRANSIT: 'Transit',
  OTHER: 'Autre',
};

export const TRANSPORT_MODE_LABELS: Record<TransportMode, string> = {
  MARITIME: 'Maritime',
  AERIEN: 'Aérien',
  ROUTIER: 'Routier',
  FERROVIAIRE: 'Ferroviaire',
  MULTIMODAL: 'Multimodal',
  OTHER: 'Autre',
};

/** Types de BL utilisés par Escale (valeurs API inchangées). */
export const BL_TYPE_LABELS: Record<BillOfLadingType, string> = {
  ORIGINAL: 'BL original',
  SEAWAY_BILL: 'Sea Waybill',
  COPY: 'Copie de BL',
};

/** Libellés des types de LTA : français, sigle anglais du métier entre parenthèses (valeurs API inchangées). */
export const AWB_TYPE_LABELS: Record<AirWaybillType, string> = {
  MASTER: 'LTA principale (MAWB)',
  HOUSE: 'LTA maison (HAWB)',
};

/** Forme courte, pour les badges des tableaux. */
export const AWB_TYPE_SHORT_LABELS: Record<AirWaybillType, string> = {
  MASTER: 'MAWB',
  HOUSE: 'HAWB',
};

/** Conditions de fret du BL : français, terme anglais du métier entre parenthèses (valeurs API inchangées). */
export const FREIGHT_TERMS_LABELS: Record<FreightTerms, string> = {
  PREPAID: 'Fret payé au départ (Prepaid)',
  COLLECT: 'Payable à destination (Collect)',
  PAYABLE_ELSEWHERE: 'Payable ailleurs (Payable elsewhere)',
};

/** Forme courte, pour les badges des tableaux. */
export const BL_TYPE_SHORT_LABELS: Record<BillOfLadingType, string> = {
  ORIGINAL: 'Original',
  SEAWAY_BILL: 'Sea Waybill',
  COPY: 'Copie',
};

/**
 * Libellés des types de conteneurs (`ContainerType` du backend) : français, terme anglais du métier entre
 * parenthèses. Seuls ces libellés s'affichent ; les codes envoyés à l'API restent inchangés.
 */
export const CONTAINER_TYPE_LABELS: Record<ContainerType, string> = {
  DRY: 'Conteneur standard (Dry)',
  REEFER: 'Conteneur frigorifique (Reefer)',
  OPEN_TOP: 'Conteneur à toit ouvert (Open Top)',
  FLAT_RACK: 'Conteneur à plateau (Flat Rack)',
  TANK: 'Conteneur-citerne (Tank)',
  HIGH_CUBE: 'Conteneur grande hauteur (High Cube)',
  OTHER: 'Autre type (Other)',
};

export const ASSIGNMENT_ROLE_LABELS: Record<AssignmentRole, string> = {
  LEAD: 'Responsable principal',
  SUPPORT: 'Appui',
};

export const DOSSIER_TYPES: readonly DossierType[] = ['IMPORT', 'EXPORT', 'TRANSIT', 'OTHER'];
export const TRANSPORT_MODES: readonly TransportMode[] = [
  'MARITIME',
  'AERIEN',
  'ROUTIER',
  'FERROVIAIRE',
  'MULTIMODAL',
  'OTHER',
];

/** Libellé de l'action qui mène à un statut (bouton du cycle de vie). */
export const STATUS_ACTION_LABELS: Record<DossierStatus, string> = {
  OPEN: 'Ouvrir le dossier',
  IN_PROGRESS: 'Démarrer le traitement',
  BLOCKED: 'Bloquer',
  COMPLETED: 'Marquer terminé',
  CLOSED: 'Clôturer',
  CANCELLED: 'Annuler le dossier',
};

/**
 * Règles de `DossierStatusPolicy` (backend) utiles à l'écran. Les transitions possibles, elles,
 * sont fournies par l'API (`allowedTransitions`) : elles ne sont jamais recalculées ici.
 */
/** Modes pour lesquels le dossier peut avoir des LTA, et ceux où il peut avoir des BL. */
const AIR_MODES: readonly TransportMode[] = ['AERIEN', 'MULTIMODAL', 'OTHER'];

/**
 * Documents de transport proposés selon le mode : LTA en aérien, BL en maritime, les deux en multimodal.
 * Un onglet reste visible tant qu'il contient des documents (mode du dossier changé après coup).
 */
export function transportDocuments(
  mode: TransportMode,
  counts?: { billOfLadingCount: number; airWaybillCount: number },
): { billsOfLading: boolean; airWaybills: boolean } {
  return {
    billsOfLading: mode !== 'AERIEN' || (counts?.billOfLadingCount ?? 0) > 0,
    airWaybills: AIR_MODES.includes(mode) || (counts?.airWaybillCount ?? 0) > 0,
  };
}

const isReopening = (from: DossierStatus, to: DossierStatus) => from === 'COMPLETED' && to === 'IN_PROGRESS';

/** Clôture, annulation et réouverture sont réservées aux détenteurs de TRANSIT_DOSSIER_CLOSE. */
export function statusChangeRequiresClose(from: DossierStatus, to: DossierStatus): boolean {
  return to === 'CLOSED' || to === 'CANCELLED' || isReopening(from, to);
}

export function statusActionLabel(from: DossierStatus, to: DossierStatus): string {
  return isReopening(from, to) ? 'Rouvrir le dossier' : STATUS_ACTION_LABELS[to];
}
