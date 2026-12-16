import { api, http, type IsoDate, type Page, type Uuid } from '@/lib/api';
import type {
  AirWaybill,
  AirWaybillType,
  AssignmentRole,
  Attachment,
  BadReturnIssuer,
  AttachmentOwnerType,
  BescStatus,
  BillOfLading,
  BillOfLadingType,
  Container,
  ContainerDetail,
  ContainerType,
  CustomsCircuit,
  CustomsDeclaration,
  CustomsStatus,
  DossierAssignment,
  DossierContainer,
  DossierFee,
  FeePaymentStatus,
  FeeType,
  FreeTimeAlert,
  ShippingLineFreeTime,
  FreightTerms,
  TransitDossierSummary,
} from './types';

/** `CustomsDeclarationRequest` ; la modification exige en plus le statut et la version. */
export interface DeclarationRequest {
  declarationNumber: string;
  declarationDate: IsoDate | null;
  customsOffice: string;
  customsRegime: string | null;
  customsStatus: CustomsStatus;
  /** Interdit sur un brouillon (DRAFT). */
  customsCircuit: CustomsCircuit | null;
  customsReference: string | null;
  notes: string | null;
  version?: number;
}

/** `BillOfLadingRequest` (version en modification uniquement). */
export interface BillOfLadingRequest {
  blNumber: string;
  blType: BillOfLadingType;
  shippingCompany: string | null;
  vesselName: string | null;
  portOfLoading: string | null;
  portOfDischarge: string | null;
  shipmentDate: IsoDate | null;
  arrivalDate: IsoDate | null;
  freightTerms: FreightTerms | null;
  /** Obligatoire pour PAYABLE_ELSEWHERE ; le backend l'efface pour les autres conditions. */
  freightPayableAt: string | null;
  version?: number;
}

/** `AirWaybillRequest` (version en modification uniquement). */
export interface AirWaybillRequest {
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
  /** Jamais inférieur au poids brut. */
  chargeableWeightKg: number | null;
  version?: number;
}

/** `BadReturnRequest` : renvoi d'une facture BAD / BSC en cours de traitement. */
export interface BadReturnRequest {
  returnedOn: IsoDate;
  returnedBy: BadReturnIssuer;
  reason: string;
}

/** `AttachContainerRequest` : type et taille requis pour un conteneur inconnu du référentiel. */
export interface AttachContainerRequest {
  containerNumber: string;
  containerType: ContainerType | null;
  sizeFeet: number | null;
  tareWeightKg: number | null;
  maxWeightKg: number | null;
  sealNumber: string | null;
  goodsDescription: string | null;
  grossWeightKg: number | null;
  packageCount: number | null;
}

/** Franchise saisie à la main ; dates jamais dans le futur, dans l'ordre débarquement → sortie → retour. */
export interface ContainerFreeTimeRequest {
  dischargeDate: IsoDate | null;
  demurrageFreeDays: number | null;
  /** FCFA par jour au-delà de la franchise. */
  demurrageDailyRate: number | null;
  portExitDate: IsoDate | null;
  detentionFreeDays: number | null;
  detentionDailyRate: number | null;
  emptyReturnDate: IsoDate | null;
}

/** `AttachContainerRequest` complet : conteneur, chargement et franchise. */
export type AttachContainerWithFreeTimeRequest = AttachContainerRequest & ContainerFreeTimeRequest;

/** `UpdateDossierContainerRequest` : chargement et franchise du conteneur pour ce dossier. */
export interface UpdateContainerLoadRequest extends ContainerFreeTimeRequest {
  sealNumber: string | null;
  goodsDescription: string | null;
  grossWeightKg: number | null;
  packageCount: number | null;
  version: number;
}

/** `ShippingLineFreeTimeRequest` (version en modification uniquement). */
export interface ShippingLineFreeTimeRequest {
  shippingLine: string;
  demurrageFreeDays: number;
  demurrageDailyRate: number | null;
  detentionFreeDays: number;
  detentionDailyRate: number | null;
  notes: string | null;
  version?: number;
}

/** `DossierFeeRequest` (version en modification uniquement). */
export interface FeeRequest {
  feeType: FeeType;
  /** Obligatoire pour OTHER ; le backend l'efface pour les autres types. */
  feeTypeOther: string | null;
  /** Ignoré pour une facture BAD / BSC d'import : le backend le calcule (BAD + BSC). */
  amount: number | null;
  /** Facture BAD / BSC d'import : BAD obligatoire, BSC facultatif ; ignorés sinon. */
  badAmount: number | null;
  bscAmount: number | null;
  /** Facture BAD / BSC d'import : IN_PROGRESS par défaut ; ignoré sinon. */
  bescStatus: BescStatus | null;
  currency: string;
  reference: string | null;
  payee: string | null;
  feeDate: IsoDate | null;
  paymentStatus: FeePaymentStatus;
  /** Obligatoire si PAID. */
  paidDate: IsoDate | null;
  notes: string | null;
  version?: number;
}

export const documentKeys = {
  summary: (dossierId: Uuid) => ['dossiers', 'summary', dossierId] as const,
  declarations: (dossierId: Uuid) => ['dossiers', 'declarations', dossierId] as const,
  billsOfLading: (dossierId: Uuid) => ['dossiers', 'bills-of-lading', dossierId] as const,
  airWaybills: (dossierId: Uuid) => ['dossiers', 'air-waybills', dossierId] as const,
  containers: (dossierId: Uuid) => ['dossiers', 'containers', dossierId] as const,
  fees: (dossierId: Uuid) => ['dossiers', 'fees', dossierId] as const,
  attachments: (ownerType: AttachmentOwnerType, ownerId: Uuid) =>
    ['attachments', ownerType, ownerId] as const,
  assignments: (dossierId: Uuid, includeHistory: boolean) =>
    ['dossiers', 'assignments', dossierId, includeHistory] as const,
  containerSearch: (number: string, page: number) => ['containers', 'search', number, page] as const,
  container: (id: Uuid) => ['containers', 'detail', id] as const,
  freeTimeAlerts: ['containers', 'free-time-alerts'] as const,
  freeTimeGrid: ['free-time-grid'] as const,
};

const base = '/transit';

/** Segment d'URL de l'élément propriétaire d'une pièce jointe. */
const ATTACHMENT_OWNER_PATHS: Record<AttachmentOwnerType, string> = {
  DECLARATION: 'declarations',
  BILL_OF_LADING: 'bills-of-lading',
  AIR_WAYBILL: 'air-waybills',
  FEE: 'fees',
};
const attachmentsUrl = (ownerType: AttachmentOwnerType, ownerId: Uuid) =>
  `${base}/${ATTACHMENT_OWNER_PATHS[ownerType]}/${ownerId}/attachments`;

export const documentApi = {
  summary: (dossierId: Uuid) => api.get<TransitDossierSummary>(`${base}/dossiers/${dossierId}/summary`),

  declarations: (dossierId: Uuid) =>
    api.get<CustomsDeclaration[]>(`${base}/dossiers/${dossierId}/declarations`),
  addDeclaration: (dossierId: Uuid, request: DeclarationRequest) =>
    api.post<CustomsDeclaration>(`${base}/dossiers/${dossierId}/declarations`, request),
  updateDeclaration: (id: Uuid, request: DeclarationRequest) =>
    api.put<CustomsDeclaration>(`${base}/declarations/${id}`, request),
  deleteDeclaration: (id: Uuid) => api.delete(`${base}/declarations/${id}`),

  billsOfLading: (dossierId: Uuid) =>
    api.get<BillOfLading[]>(`${base}/dossiers/${dossierId}/bills-of-lading`),
  addBillOfLading: (dossierId: Uuid, request: BillOfLadingRequest) =>
    api.post<BillOfLading>(`${base}/dossiers/${dossierId}/bills-of-lading`, request),
  updateBillOfLading: (id: Uuid, request: BillOfLadingRequest) =>
    api.put<BillOfLading>(`${base}/bills-of-lading/${id}`, request),
  deleteBillOfLading: (id: Uuid) => api.delete(`${base}/bills-of-lading/${id}`),

  airWaybills: (dossierId: Uuid) => api.get<AirWaybill[]>(`${base}/dossiers/${dossierId}/air-waybills`),
  addAirWaybill: (dossierId: Uuid, request: AirWaybillRequest) =>
    api.post<AirWaybill>(`${base}/dossiers/${dossierId}/air-waybills`, request),
  updateAirWaybill: (id: Uuid, request: AirWaybillRequest) =>
    api.put<AirWaybill>(`${base}/air-waybills/${id}`, request),
  deleteAirWaybill: (id: Uuid) => api.delete(`${base}/air-waybills/${id}`),

  containers: (dossierId: Uuid) => api.get<DossierContainer[]>(`${base}/dossiers/${dossierId}/containers`),
  attachContainer: (dossierId: Uuid, request: AttachContainerWithFreeTimeRequest) =>
    api.post<DossierContainer>(`${base}/dossiers/${dossierId}/containers`, request),
  updateContainerLoad: (dossierId: Uuid, associationId: Uuid, request: UpdateContainerLoadRequest) =>
    api.put<DossierContainer>(`${base}/dossiers/${dossierId}/containers/${associationId}`, request),
  detachContainer: (dossierId: Uuid, associationId: Uuid) =>
    api.delete(`${base}/dossiers/${dossierId}/containers/${associationId}`),
  searchContainers: (number: string, page = 0, size = 20) =>
    api.get<Page<Container>>(`${base}/containers/search`, {
      params: { number, page, size, sort: 'containerNumber,asc' },
    }),
  container: (id: Uuid) => api.get<ContainerDetail>(`${base}/containers/${id}`),
  freeTimeAlerts: () => api.get<FreeTimeAlert[]>(`${base}/containers/free-time-alerts`),
  freeTimeGrid: () => api.get<ShippingLineFreeTime[]>(`${base}/free-time-grid`),
  createFreeTimeLine: (request: ShippingLineFreeTimeRequest) =>
    api.post<ShippingLineFreeTime>(`${base}/free-time-grid`, request),
  updateFreeTimeLine: (id: Uuid, request: ShippingLineFreeTimeRequest) =>
    api.put<ShippingLineFreeTime>(`${base}/free-time-grid/${id}`, request),
  deleteFreeTimeLine: (id: Uuid) => api.delete(`${base}/free-time-grid/${id}`),

  fees: (dossierId: Uuid) => api.get<DossierFee[]>(`${base}/dossiers/${dossierId}/fees`),
  addFee: (dossierId: Uuid, request: FeeRequest) =>
    api.post<DossierFee>(`${base}/dossiers/${dossierId}/fees`, request),
  updateFee: (id: Uuid, request: FeeRequest) => api.put<DossierFee>(`${base}/fees/${id}`, request),
  deleteFee: (id: Uuid) => api.delete(`${base}/fees/${id}`),
  returnBad: (feeId: Uuid, request: BadReturnRequest) =>
    api.post<DossierFee>(`${base}/fees/${feeId}/returns`, request),
  resubmitBad: (feeId: Uuid, resubmittedOn: IsoDate) =>
    api.post<DossierFee>(`${base}/fees/${feeId}/resubmission`, { resubmittedOn }),

  attachments: (ownerType: AttachmentOwnerType, ownerId: Uuid) =>
    api.get<Attachment[]>(attachmentsUrl(ownerType, ownerId)),
  uploadAttachment: (ownerType: AttachmentOwnerType, ownerId: Uuid, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<Attachment>(attachmentsUrl(ownerType, ownerId), form);
  },
  deleteAttachment: (ownerType: AttachmentOwnerType, ownerId: Uuid, attachmentId: Uuid) =>
    api.delete(`${attachmentsUrl(ownerType, ownerId)}/${attachmentId}`),
  /** Contenu brut : la réponse n'est pas une enveloppe JSON. */
  downloadAttachment: async (attachmentId: Uuid) =>
    (await http.get<Blob>(`${base}/attachments/${attachmentId}/content`, { responseType: 'blob' })).data,

  assignments: (dossierId: Uuid, includeHistory: boolean) =>
    api.get<DossierAssignment[]>(`${base}/dossiers/${dossierId}/assignments`, { params: { includeHistory } }),
  assign: (dossierId: Uuid, userId: Uuid, role: AssignmentRole) =>
    api.post<DossierAssignment>(`${base}/dossiers/${dossierId}/assignments`, { userId, role }),
  unassign: (dossierId: Uuid, assignmentId: Uuid) =>
    api.delete(`${base}/dossiers/${dossierId}/assignments/${assignmentId}`),
};
