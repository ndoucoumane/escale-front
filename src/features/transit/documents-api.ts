import { api, type IsoDate, type Page, type Uuid } from '@/lib/api';
import type {
  AssignmentRole,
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
  /** Obligatoire pour OTHER ; le backend l'efface pour MASTER et HOUSE. */
  blTypeOther: string | null;
  shippingCompany: string | null;
  vesselName: string | null;
  portOfLoading: string | null;
  portOfDischarge: string | null;
  shipmentDate: IsoDate | null;
  arrivalDate: IsoDate | null;
  version?: number;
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

/** `UpdateDossierContainerRequest` : chargement du conteneur pour ce dossier. */
export interface UpdateContainerLoadRequest {
  sealNumber: string | null;
  goodsDescription: string | null;
  grossWeightKg: number | null;
  packageCount: number | null;
  version: number;
}

/** `DossierFeeRequest` (version en modification uniquement). */
export interface FeeRequest {
  feeType: FeeType;
  /** Obligatoire pour OTHER ; le backend l'efface pour les autres types. */
  feeTypeOther: string | null;
  amount: number;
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
  containers: (dossierId: Uuid) => ['dossiers', 'containers', dossierId] as const,
  fees: (dossierId: Uuid) => ['dossiers', 'fees', dossierId] as const,
  assignments: (dossierId: Uuid, includeHistory: boolean) =>
    ['dossiers', 'assignments', dossierId, includeHistory] as const,
  containerSearch: (number: string, page: number) => ['containers', 'search', number, page] as const,
  container: (id: Uuid) => ['containers', 'detail', id] as const,
};

const base = '/transit';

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

  containers: (dossierId: Uuid) => api.get<DossierContainer[]>(`${base}/dossiers/${dossierId}/containers`),
  attachContainer: (dossierId: Uuid, request: AttachContainerRequest) =>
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

  fees: (dossierId: Uuid) => api.get<DossierFee[]>(`${base}/dossiers/${dossierId}/fees`),
  addFee: (dossierId: Uuid, request: FeeRequest) =>
    api.post<DossierFee>(`${base}/dossiers/${dossierId}/fees`, request),
  updateFee: (id: Uuid, request: FeeRequest) => api.put<DossierFee>(`${base}/fees/${id}`, request),
  deleteFee: (id: Uuid) => api.delete(`${base}/fees/${id}`),

  assignments: (dossierId: Uuid, includeHistory: boolean) =>
    api.get<DossierAssignment[]>(`${base}/dossiers/${dossierId}/assignments`, { params: { includeHistory } }),
  assign: (dossierId: Uuid, userId: Uuid, role: AssignmentRole) =>
    api.post<DossierAssignment>(`${base}/dossiers/${dossierId}/assignments`, { userId, role }),
  unassign: (dossierId: Uuid, assignmentId: Uuid) =>
    api.delete(`${base}/dossiers/${dossierId}/assignments/${assignmentId}`),
};
