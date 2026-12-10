import type { StatusPresentation } from '@/types/status';
import type {
  AssignmentRole,
  BillOfLadingType,
  ContainerType,
  CustomsStatus,
  DossierPriority,
  DossierStatus,
  DossierType,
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

export const BL_TYPE_LABELS: Record<BillOfLadingType, string> = {
  MASTER: 'Master',
  HOUSE: 'House',
  OTHER: 'Autre',
};

export const CONTAINER_TYPE_LABELS: Record<ContainerType, string> = {
  DRY: 'Dry (standard)',
  REEFER: 'Reefer (frigorifique)',
  OPEN_TOP: 'Open top',
  FLAT_RACK: 'Flat rack',
  TANK: 'Citerne',
  HIGH_CUBE: 'High cube',
  OTHER: 'Autre',
};

export const ASSIGNMENT_ROLE_LABELS: Record<AssignmentRole, string> = {
  LEAD: 'Responsable principal',
  SUPPORT: 'Appui',
};
