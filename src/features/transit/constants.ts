import type { StatusPresentation } from '@/types/status';
import type {
  AssignmentRole,
  BillOfLadingType,
  ContainerType,
  CustomsCircuit,
  CustomsStatus,
  DossierPriority,
  DossierStatus,
  DossierType,
  FeePaymentStatus,
  FeeType,
  TransportMode,
} from './types';

/** Ordre du cycle de vie, utilisé pour les filtres et les graphiques. */
export const DOSSIER_STATUSES: readonly DossierStatus[] = [
  'DRAFT',
  'OPEN',
  'IN_PROGRESS',
  'BLOCKED',
  'COMPLETED',
  'CLOSED',
  'CANCELLED',
];

export const DOSSIER_STATUS: Record<DossierStatus, StatusPresentation> = {
  DRAFT: { label: 'Brouillon', tone: 'neutral' },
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
  PORT_TAX: 'Taxe de port',
  HANDLING: 'Manutention',
  BSC: 'BSC',
  ESCORT: 'Escorte',
  BRIGADE: 'Brigade',
  OTHER: 'Autre',
};

/** Détail affiché sous le libellé court, pour les sigles du métier. */
export const FEE_TYPE_HINTS: Partial<Record<FeeType, string>> = {
  BAD_INVOICE: 'Bon à délivrer de la compagnie maritime',
  BSC: 'Bordereau de suivi de cargaison',
  ESCORT: 'Escorte douanière',
};

export const FEE_PAYMENT_STATUS: Record<FeePaymentStatus, StatusPresentation> = {
  TO_PAY: { label: 'À payer', tone: 'warning' },
  PAID: { label: 'Réglé', tone: 'success' },
};

export const DOSSIER_PRIORITY: Record<DossierPriority, StatusPresentation> = {
  LOW: { label: 'Basse', tone: 'muted' },
  NORMAL: { label: 'Normale', tone: 'neutral' },
  HIGH: { label: 'Haute', tone: 'warning' },
  URGENT: { label: 'Urgente', tone: 'danger' },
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

/** Libellés des types de BL : français, terme anglais du métier entre parenthèses (valeurs API inchangées). */
export const BL_TYPE_LABELS: Record<BillOfLadingType, string> = {
  MASTER: 'Connaissement principal (Master Bill of Lading)',
  HOUSE: 'Connaissement maison (House Bill of Lading)',
  OTHER: 'Autre',
};

/** Forme courte, pour les badges des tableaux. */
export const BL_TYPE_SHORT_LABELS: Record<BillOfLadingType, string> = {
  MASTER: 'Principal (Master)',
  HOUSE: 'Maison (House)',
  OTHER: 'Autre',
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
export const DOSSIER_PRIORITIES: readonly DossierPriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

/** Libellé de l'action qui mène à un statut (bouton du cycle de vie). */
export const STATUS_ACTION_LABELS: Record<DossierStatus, string> = {
  DRAFT: 'Repasser en brouillon',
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
const isReopening = (from: DossierStatus, to: DossierStatus) => from === 'COMPLETED' && to === 'IN_PROGRESS';

/** Blocage, annulation et réouverture exigent un motif. */
export function statusChangeRequiresReason(from: DossierStatus, to: DossierStatus): boolean {
  return to === 'BLOCKED' || to === 'CANCELLED' || isReopening(from, to);
}

/** Clôture, annulation et réouverture sont réservées aux détenteurs de TRANSIT_DOSSIER_CLOSE. */
export function statusChangeRequiresClose(from: DossierStatus, to: DossierStatus): boolean {
  return to === 'CLOSED' || to === 'CANCELLED' || isReopening(from, to);
}

export function statusActionLabel(from: DossierStatus, to: DossierStatus): string {
  return isReopening(from, to) ? 'Rouvrir le dossier' : STATUS_ACTION_LABELS[to];
}
