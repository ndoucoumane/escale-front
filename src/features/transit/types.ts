import type { IsoDate, IsoInstant, Uuid } from '@/lib/api';
import type { ClientSummary } from '@/features/clients/types';
import type { UserSummary } from '@/features/users/types';

export type DossierStatus =
  'DRAFT' | 'OPEN' | 'IN_PROGRESS' | 'BLOCKED' | 'COMPLETED' | 'CLOSED' | 'CANCELLED';
export type DossierType = 'IMPORT' | 'EXPORT' | 'TRANSIT' | 'OTHER';
export type TransportMode = 'MARITIME' | 'AERIEN' | 'ROUTIER' | 'FERROVIAIRE' | 'MULTIMODAL' | 'OTHER';
export type CustomsStatus = 'DRAFT' | 'LODGED' | 'UNDER_INSPECTION' | 'RELEASED' | 'REJECTED' | 'CANCELLED';
export type BillOfLadingType = 'MASTER' | 'HOUSE' | 'OTHER';
export type FreightTerms = 'PREPAID' | 'COLLECT' | 'PAYABLE_ELSEWHERE';
export type ContainerType = 'DRY' | 'REEFER' | 'OPEN_TOP' | 'FLAT_RACK' | 'TANK' | 'HIGH_CUBE' | 'OTHER';
export type AssignmentRole = 'LEAD' | 'SUPPORT';
export type CustomsCircuit = 'GREEN' | 'YELLOW' | 'RED';
export type FeeType = 'BAD_INVOICE' | 'PORT_TAX' | 'HANDLING' | 'BSC' | 'ESCORT' | 'BRIGADE' | 'OTHER';
export type FeePaymentStatus = 'TO_PAY' | 'PAID';

/** Champs de tri acceptés par `GET /transit/dossiers`. */
export type DossierSortField =
  'dossierNumber' | 'createdAt' | 'updatedAt' | 'departureDate' | 'arrivalDate' | 'estimatedDeliveryDate';

/** `TransitDossierResponse` */
export interface TransitDossier {
  id: Uuid;
  dossierNumber: string;
  client: ClientSummary;
  dossierType: DossierType;
  transportMode: TransportMode;
  operationType: string | null;
  subject: string;
  goodsDescription: string | null;
  originCountry: string | null;
  destinationCountry: string | null;
  portOfLoading: string | null;
  portOfDischarge: string | null;
  shippingLine: string | null;
  vesselName: string | null;
  departureDate: IsoDate | null;
  arrivalDate: IsoDate | null;
  estimatedDeliveryDate: IsoDate | null;
  actualDeliveryDate: IsoDate | null;
  status: DossierStatus;
  /** Statuts atteignables selon le cycle de vie (hors permissions). */
  allowedTransitions: DossierStatus[];
  assignedUser: UserSummary | null;
  /** Faux si le dossier est clôturé, annulé ou archivé. */
  editable: boolean;
  archived: boolean;
  closedAt: IsoInstant | null;
  archivedAt: IsoInstant | null;
  notes: string | null;
  createdBy: Uuid | null;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  version: number;
}

/** `DossierStatusHistoryResponse` */
export interface DossierStatusHistoryEntry {
  id: Uuid;
  /** Null pour l'entrée de création du dossier. */
  oldStatus: DossierStatus | null;
  newStatus: DossierStatus;
  reason: string | null;
  changedBy: UserSummary | null;
  changedAt: IsoInstant;
}

/** `TransitDossierSummaryResponse` */
export interface TransitDossierSummary {
  id: Uuid;
  dossierNumber: string;
  status: DossierStatus;
  client: ClientSummary;
  activeAssignees: { user: UserSummary; role: AssignmentRole; since: IsoInstant }[];
  declarations: { total: number; byStatus: Partial<Record<CustomsStatus, number>> };
  billOfLadingCount: number;
  containers: { count: number; totalGrossWeightKg: number | null; totalPackages: number };
  /** Par devise : les montants de devises différentes ne s'additionnent pas. */
  fees: FeeTotal[];
  lastStatusChange: { status: DossierStatus; changedAt: IsoInstant; changedBy: UserSummary | null } | null;
  createdAt: IsoInstant;
  closedAt: IsoInstant | null;
  archived: boolean;
}

export interface FeeTotal {
  currency: string;
  count: number;
  total: number;
  paid: number;
  toPay: number;
}

/** `CustomsDeclarationResponse` */
export interface CustomsDeclaration {
  id: Uuid;
  dossierId: Uuid;
  dossierNumber: string;
  declarationNumber: string;
  declarationDate: IsoDate | null;
  customsOffice: string;
  customsRegime: string | null;
  customsStatus: CustomsStatus;
  /** Attribué par la douane après le dépôt ; null tant que non attribué. */
  customsCircuit: CustomsCircuit | null;
  customsReference: string | null;
  notes: string | null;
  deletable: boolean;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  version: number;
}

/** `BillOfLadingResponse` */
export interface BillOfLading {
  id: Uuid;
  dossierId: Uuid;
  dossierNumber: string;
  blNumber: string;
  blType: BillOfLadingType;
  /** Précision du type lorsque `blType` vaut OTHER ; null sinon. */
  blTypeOther: string | null;
  shippingCompany: string | null;
  vesselName: string | null;
  portOfLoading: string | null;
  portOfDischarge: string | null;
  shipmentDate: IsoDate | null;
  arrivalDate: IsoDate | null;
  freightTerms: FreightTerms | null;
  /** Lieu de paiement lorsque `freightTerms` vaut PAYABLE_ELSEWHERE ; null sinon. */
  freightPayableAt: string | null;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  version: number;
}

/** `ContainerResponse` */
export interface Container {
  id: Uuid;
  containerNumber: string;
  containerType: ContainerType;
  sizeFeet: number;
  tareWeightKg: number | null;
  maxWeightKg: number | null;
  createdAt: IsoInstant;
}

/** `DossierContainerResponse` : rattachement d'un conteneur à un dossier. */
export interface DossierContainer {
  id: Uuid;
  dossierId: Uuid;
  container: Container;
  sealNumber: string | null;
  goodsDescription: string | null;
  grossWeightKg: number | null;
  packageCount: number | null;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  version: number;
}

/** `ContainerDetailResponse` */
export interface ContainerDetail {
  container: Container;
  usages: {
    associationId: Uuid;
    dossierId: Uuid;
    dossierNumber: string;
    dossierStatus: DossierStatus;
    sealNumber: string | null;
    attachedAt: IsoInstant;
  }[];
}

/** `DossierAssignmentResponse` */
export interface DossierAssignment {
  id: Uuid;
  dossierId: Uuid;
  user: UserSummary;
  roleInDossier: AssignmentRole;
  assignedBy: UserSummary | null;
  assignedAt: IsoInstant;
  unassignedBy: UserSummary | null;
  unassignedAt: IsoInstant | null;
  active: boolean;
}

/** `DossierFeeResponse` */
export interface DossierFee {
  id: Uuid;
  dossierId: Uuid;
  dossierNumber: string;
  feeType: FeeType;
  /** Précision lorsque feeType = OTHER ; null sinon. */
  feeTypeOther: string | null;
  amount: number;
  currency: string;
  reference: string | null;
  payee: string | null;
  feeDate: IsoDate | null;
  paymentStatus: FeePaymentStatus;
  paidDate: IsoDate | null;
  notes: string | null;
  /** Vrai tant que le frais n'est pas réglé. */
  deletable: boolean;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  version: number;
}

export type AttachmentOwnerType = 'DECLARATION' | 'BILL_OF_LADING' | 'FEE';

/** `AttachmentResponse` : PDF, PNG ou JPEG rattaché à une déclaration, un BL ou un frais. */
export interface Attachment {
  id: Uuid;
  ownerType: AttachmentOwnerType;
  ownerId: Uuid;
  fileName: string;
  contentType: 'application/pdf' | 'image/png' | 'image/jpeg';
  sizeBytes: number;
  sha256: string;
  createdAt: IsoInstant;
}
