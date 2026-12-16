import type { IsoDate, IsoInstant, Uuid } from '@/lib/api';
import type { ClientSummary } from '@/features/clients/types';
import type { UserSummary } from '@/features/users/types';

export type DossierStatus = 'OPEN' | 'IN_PROGRESS' | 'BLOCKED' | 'COMPLETED' | 'CLOSED' | 'CANCELLED';
export type DossierType = 'IMPORT' | 'EXPORT' | 'TRANSIT' | 'OTHER';
export type TransportMode = 'MARITIME' | 'AERIEN' | 'ROUTIER' | 'FERROVIAIRE' | 'MULTIMODAL' | 'OTHER';
export type CustomsStatus = 'DRAFT' | 'LODGED' | 'UNDER_INSPECTION' | 'RELEASED' | 'REJECTED' | 'CANCELLED';
/** Types de BL utilisés par Escale : original, Sea Waybill ou copie. */
export type BillOfLadingType = 'ORIGINAL' | 'SEAWAY_BILL' | 'COPY';
/** LTA principale (MAWB, compagnie aérienne) ou maison (HAWB, groupeur). */
export type AirWaybillType = 'MASTER' | 'HOUSE';
export type FreightTerms = 'PREPAID' | 'COLLECT' | 'PAYABLE_ELSEWHERE';
export type ContainerType = 'DRY' | 'REEFER' | 'OPEN_TOP' | 'FLAT_RACK' | 'TANK' | 'HIGH_CUBE' | 'OTHER';
export type AssignmentRole = 'LEAD' | 'SUPPORT';
export type CustomsCircuit = 'GREEN' | 'YELLOW' | 'RED';
export type FeeType =
  | 'BAD_INVOICE'
  | 'AIR_WAYBILL'
  | 'PORT_TAX'
  | 'HANDLING'
  | 'BSC'
  | 'ESCORT'
  | 'BRIGADE'
  | 'DEMURRAGE'
  | 'DETENTION'
  | 'STORAGE'
  | 'OTHER';
/** Période de franchise : surestaries (plein, au port) puis détention (vide, à rendre au dépôt). */
export type FreeTimeKind = 'DEMURRAGE' | 'DETENTION';
export type FreeTimeStatus =
  'NOT_TRACKED' | 'RUNNING' | 'EXPIRING' | 'EXCEEDED' | 'ENDED_IN_TIME' | 'ENDED_LATE';
export type FeePaymentStatus = 'TO_PAY' | 'PAID';
/**
 * Traitement de la facture BAD / BSC (BESC) par la douane ou le COSEC. « Renvoyé » : informations à
 * compléter ; il ne s'atteint et ne se quitte que par un renvoi puis une resoumission.
 */
export type BescStatus = 'IN_PROGRESS' | 'RETURNED' | 'VALIDATED';
/** Organisme qui renvoie la facture BAD / BSC. */
export type BadReturnIssuer = 'CUSTOMS' | 'COSEC' | 'SHIPPING_LINE';

/** `BadReturnResponse` : renvoi d'une facture BAD / BSC, clos à sa resoumission. */
export interface BadReturn {
  id: Uuid;
  returnedOn: IsoDate;
  returnedBy: BadReturnIssuer;
  /** Informations manquantes. */
  reason: string;
  /** Null tant que le renvoi attend d'être complété. */
  resubmittedOn: IsoDate | null;
  createdAt: IsoInstant;
}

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
  airWaybillCount: number;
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

/** `AirWaybillResponse` : lettre de transport aérien, l'équivalent aérien du BL. */
export interface AirWaybill {
  id: Uuid;
  dossierId: Uuid;
  dossierNumber: string;
  awbNumber: string;
  awbType: AirWaybillType;
  airline: string | null;
  flightNumber: string | null;
  airportOfDeparture: string | null;
  airportOfDestination: string | null;
  flightDate: IsoDate | null;
  arrivalDate: IsoDate | null;
  packageCount: number | null;
  grossWeightKg: number | null;
  /** Poids facturé par la compagnie : jamais inférieur au poids brut. */
  chargeableWeightKg: number | null;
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

/**
 * `FreeTimeResponse` : franchise calculée par le serveur à la date du jour. Le jour de départ compte
 * comme premier jour gratuit.
 */
export interface FreeTime {
  status: FreeTimeStatus;
  lastFreeDay: IsoDate | null;
  /** 0 le dernier jour gratuit ; null si la période est terminée ou dépassée. */
  daysRemaining: number | null;
  daysExceeded: number | null;
  /** Jours dépassés × tarif journalier (FCFA) ; null sans tarif. */
  penaltyAmount: number | null;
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
  dischargeDate: IsoDate | null;
  demurrageFreeDays: number | null;
  demurrageDailyRate: number | null;
  portExitDate: IsoDate | null;
  detentionFreeDays: number | null;
  detentionDailyRate: number | null;
  emptyReturnDate: IsoDate | null;
  demurrage: FreeTime;
  detention: FreeTime;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  version: number;
}

/** `FreeTimeAlertResponse` : conteneur dont la franchise arrive à échéance ou est dépassée. */
export interface FreeTimeAlert {
  associationId: Uuid;
  containerId: Uuid;
  containerNumber: string;
  dossierId: Uuid;
  dossierNumber: string;
  dossierStatus: DossierStatus;
  /** Déclaration du dossier en circuit rouge, sans mainlevée. */
  redCircuit: boolean;
  kind: FreeTimeKind;
  status: Extract<FreeTimeStatus, 'EXPIRING' | 'EXCEEDED'>;
  /** Jours de franchise accordés pour cette période. */
  freeDays: number;
  lastFreeDay: IsoDate;
  daysRemaining: number | null;
  daysExceeded: number;
  dailyRate: number | null;
  penaltyAmount: number | null;
}

/** `ShippingLineFreeTimeResponse` : franchise habituelle d'une compagnie maritime. */
export interface ShippingLineFreeTime {
  id: Uuid;
  shippingLine: string;
  demurrageFreeDays: number;
  /** FCFA par jour ; null si non renseigné. */
  demurrageDailyRate: number | null;
  detentionFreeDays: number;
  detentionDailyRate: number | null;
  notes: string | null;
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
  /** Total ; pour une facture BAD / BSC, somme des deux montants. */
  amount: number;
  /** Facture BAD / BSC d'un import : montant BAD ; null sinon. */
  badAmount: number | null;
  /** Facture BAD / BSC d'un import : montant BSC (facultatif) ; null sinon. */
  bscAmount: number | null;
  /** Facture BAD / BSC d'un import : traitement du BESC ; null sinon. */
  bescStatus: BescStatus | null;
  currency: string;
  reference: string | null;
  payee: string | null;
  feeDate: IsoDate | null;
  paymentStatus: FeePaymentStatus;
  paidDate: IsoDate | null;
  notes: string | null;
  /** Renvois de la facture BAD / BSC, du plus ancien au plus récent ; vide sinon. */
  returns: BadReturn[];
  /** Vrai tant que le frais n'est pas réglé. */
  deletable: boolean;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
  version: number;
}

export type AttachmentOwnerType = 'DECLARATION' | 'BILL_OF_LADING' | 'AIR_WAYBILL' | 'FEE';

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
