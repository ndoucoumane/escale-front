import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '@/lib/api/http-client';
import { businessToday } from '@/lib/business-calendar';
import { envelope, pageOf, problem, renderApp } from '@/test/render-app';
import { AirWaybillsTab } from './components/documents/air-waybills-tab';
import { BillsOfLadingTab } from './components/documents/bills-of-lading-tab';
import { ContainersTab } from './components/documents/containers-tab';
import { DeclarationsTab } from './components/documents/declarations-tab';
import { FeesTab } from './components/documents/fees-tab';
import { TeamTab } from './components/documents/team-tab';
import type {
  AirWaybill,
  Attachment,
  BillOfLading,
  Container,
  CustomsDeclaration,
  DossierContainer,
  DossierFee,
  FreeTime,
} from './types';

const D = 'd-1';
const routeFor = (element: React.ReactElement) => [{ path: '/', element }];

const declaration = (overrides: Partial<CustomsDeclaration>): CustomsDeclaration => ({
  id: 'decl-1',
  dossierId: D,
  dossierNumber: 'ESC-2026-00001',
  declarationNumber: 'C2026-1234',
  declarationDate: '2026-12-01',
  customsOffice: 'Dakar Port',
  customsRegime: 'C100',
  customsStatus: 'DRAFT',
  customsCircuit: null,
  customsReference: null,
  notes: null,
  deletable: true,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  version: 1,
  ...overrides,
});

const fee = (overrides: Partial<DossierFee>): DossierFee => ({
  id: 'fee-1',
  dossierId: D,
  dossierNumber: 'ESC-2026-00001',
  feeType: 'PORT_TAX',
  feeTypeOther: null,
  amount: 100000,
  badAmount: null,
  bscAmount: null,
  bescStatus: null,
  currency: 'XOF',
  reference: 'Q-001',
  payee: 'Port autonome de Dakar',
  feeDate: '2026-12-01',
  paymentStatus: 'TO_PAY',
  paidDate: null,
  notes: null,
  returns: [],
  deletable: true,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  version: 2,
  ...overrides,
});

const attachment = (overrides: Partial<Attachment>): Attachment => ({
  id: 'att-1',
  ownerType: 'FEE',
  ownerId: 'fee-1',
  fileName: 'quittance.pdf',
  contentType: 'application/pdf',
  sizeBytes: 250_000,
  sha256: '0'.repeat(64),
  createdAt: '2026-12-01T10:00:00Z',
  ...overrides,
});

const notTracked: FreeTime = {
  status: 'NOT_TRACKED',
  lastFreeDay: null,
  daysRemaining: null,
  daysExceeded: null,
  penaltyAmount: null,
};
const noFreeTime = {
  dischargeDate: null,
  demurrageFreeDays: null,
  demurrageDailyRate: null,
  portExitDate: null,
  detentionFreeDays: null,
  detentionDailyRate: null,
  emptyReturnDate: null,
  demurrage: notTracked,
  detention: notTracked,
};

const association = (number: string, overrides: Partial<DossierContainer> = {}): DossierContainer => ({
  id: `a-${number}`,
  dossierId: D,
  container: {
    id: `k-${number}`,
    containerNumber: number,
    containerType: 'DRY',
    sizeFeet: 40,
    tareWeightKg: null,
    maxWeightKg: null,
    createdAt: '2026-11-01T10:00:00Z',
  },
  sealNumber: null,
  goodsDescription: null,
  grossWeightKg: null,
  packageCount: null,
  ...noFreeTime,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  version: 0,
  ...overrides,
});

const pdf = (name = 'quittance.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' });

/** Intl sépare les milliers et la devise par des espaces insécables. */
const plain = (text: string | null | undefined) => (text ?? '').replace(/[\u00a0\u202f]/g, ' ');

describe('Documents du dossier', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
  });

  afterEach(() => apiMock.restore());

  it('ajoute une déclaration à un dossier qui n’en a aucune', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/declarations`).reply(200, envelope([]));
    apiMock.onPost(`/transit/dossiers/${D}/declarations`).reply(201, envelope(declaration({})));
    renderApp({
      permissions: [],
      routes: routeFor(<DeclarationsTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    expect(await screen.findByText('Aucune déclaration')).toBeInTheDocument();
    await ue.click(screen.getByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/N° de déclaration/), 'C2026-1234');
    await ue.type(within(dialog).getByLabelText(/Bureau de douane/), 'Dakar Port');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter la déclaration' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      declarationNumber: 'C2026-1234',
      declarationDate: null,
      customsOffice: 'Dakar Port',
      customsRegime: null,
      customsStatus: 'DRAFT',
      customsCircuit: null,
      customsReference: null,
      notes: null,
    });
  });

  it('attribue le circuit douane à une déclaration déposée, jamais à un brouillon', async () => {
    const lodged = declaration({ customsStatus: 'LODGED', deletable: false });
    apiMock.onGet(`/transit/dossiers/${D}/declarations`).reply(200, envelope([lodged]));
    apiMock.onPut('/transit/declarations/decl-1').reply(200, envelope({ ...lodged, customsCircuit: 'RED' }));
    renderApp({
      permissions: [],
      routes: routeFor(<DeclarationsTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Actions sur C2026-1234' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Modifier' }));
    const dialog = await screen.findByRole('dialog');
    const circuit = within(dialog).getByLabelText(/Circuit douane/);
    expect(circuit).toHaveTextContent('Non attribué');

    await ue.click(circuit);
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual([
      'Non attribué',
      'Circuit vert',
      'Circuit jaune',
      'Circuit rouge',
    ]);
    await ue.click(screen.getByRole('option', { name: 'Circuit rouge' }));
    expect(within(dialog).getByText('Visite physique de la marchandise.')).toBeInTheDocument();

    // Repasser en brouillon retire le circuit et verrouille le champ.
    await ue.click(within(dialog).getByLabelText(/Statut douanier/));
    await ue.click(await screen.findByRole('option', { name: 'Brouillon' }));
    expect(within(dialog).getByLabelText(/Circuit douane/)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Circuit douane/)).toHaveTextContent('Non attribué');

    await ue.click(within(dialog).getByLabelText(/Statut douanier/));
    await ue.click(await screen.findByRole('option', { name: 'Déposée' }));
    await ue.click(within(dialog).getByLabelText(/Circuit douane/));
    await ue.click(await screen.findByRole('option', { name: 'Circuit rouge' }));
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(apiMock.history.put).toHaveLength(1));
    expect(JSON.parse(apiMock.history.put[0]?.data as string)).toMatchObject({
      customsStatus: 'LODGED',
      customsCircuit: 'RED',
      version: 1,
    });
  });

  it('ne propose la suppression que pour les brouillons', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/declarations`).reply(
      200,
      envelope([
        declaration({}),
        declaration({
          id: 'decl-2',
          declarationNumber: 'C2026-9999',
          customsStatus: 'LODGED',
          deletable: false,
        }),
      ]),
    );
    renderApp({
      permissions: [],
      routes: routeFor(<DeclarationsTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    const menuItems = async (number: string) => {
      await ue.click(await screen.findByRole('button', { name: `Actions sur ${number}` }));
      const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
      await ue.keyboard('{Escape}');
      return items;
    };
    expect(await menuItems('C2026-1234')).toEqual(['Modifier', 'Supprimer le brouillon']);
    expect(await menuItems('C2026-9999')).toEqual(['Modifier']);
  });

  it('ouvre les détails d’une déclaration au clic sur sa ligne', async () => {
    apiMock
      .onGet(`/transit/dossiers/${D}/declarations`)
      .reply(200, envelope([declaration({ notes: 'Visite physique prévue jeudi.' })]));
    renderApp({
      permissions: [],
      routes: routeFor(<DeclarationsTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByText('Dakar Port'));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText('C2026-1234')).toBeInTheDocument();
    expect(within(sheet).getByText('Visite physique prévue jeudi.')).toBeInTheDocument();

    // Depuis le panneau, « Modifier » ouvre le formulaire prérempli.
    await ue.click(within(sheet).getByRole('button', { name: 'Modifier' }));
    expect(await screen.findByRole('heading', { name: 'Modifier la déclaration' })).toBeInTheDocument();
    expect(screen.getByLabelText(/N° de déclaration/)).toHaveValue('C2026-1234');
  });

  it("refuse un BL dont l'arrivée précède l'embarquement", async () => {
    apiMock.onGet(`/transit/dossiers/${D}/bills-of-lading`).reply(200, envelope([]));
    renderApp({
      permissions: [],
      routes: routeFor(<BillsOfLadingTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/N° de BL/), 'MEDU123');
    await ue.click(within(dialog).getByLabelText("Date d'embarquement"));
    await ue.keyboard('{Enter}');
    await ue.click(within(dialog).getByLabelText("Date d'arrivée"));
    await ue.keyboard('{ArrowLeft}{Enter}');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le BL' }));

    expect(await within(dialog).findByText("L'arrivée précède l'embarquement.")).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);
  });

  it('propose les types de BL d’Escale et envoie les valeurs techniques', async () => {
    const house: BillOfLading = {
      id: 'bl-1',
      dossierId: D,
      dossierNumber: 'ESC-2026-00001',
      blNumber: 'HBL001',
      blType: 'COPY',
      shippingCompany: null,
      vesselName: null,
      portOfLoading: null,
      portOfDischarge: null,
      shipmentDate: null,
      arrivalDate: null,
      freightTerms: null,
      freightPayableAt: null,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      version: 4,
    };
    apiMock.onGet(`/transit/dossiers/${D}/bills-of-lading`).reply(200, envelope([house]));
    apiMock.onPut('/transit/bills-of-lading/bl-1').reply(200, envelope({ ...house, blType: 'ORIGINAL' }));
    renderApp({
      permissions: [],
      routes: routeFor(<BillsOfLadingTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    expect(await screen.findByText('Copie')).toBeInTheDocument();
    await ue.click(screen.getByRole('button', { name: 'Actions sur HBL001' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Modifier' }));
    const dialog = await screen.findByRole('dialog');
    // Valeur enregistrée préremplie avec son libellé complet.
    const typeField = within(dialog).getByLabelText(/Type de connaissement \(BL\)/);
    expect(typeField).toHaveTextContent('Copie de BL');

    await ue.click(typeField);
    const options = (await screen.findAllByRole('option')).map((o) => o.textContent);
    expect(options).toEqual(['BL original', 'Sea Waybill', 'Copie de BL']);
    await ue.click(screen.getByRole('option', { name: 'BL original' }));
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(apiMock.history.put).toHaveLength(1));
    const sent = JSON.parse(apiMock.history.put[0]?.data as string) as Record<string, unknown>;
    expect(sent).toMatchObject({ blType: 'ORIGINAL', version: 4 });
    expect(sent).not.toHaveProperty('blTypeOther');
  });

  it('exige le lieu de paiement d’un fret payable ailleurs et l’efface pour les autres conditions', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/bills-of-lading`).reply(200, envelope([]));
    apiMock.onPost(`/transit/dossiers/${D}/bills-of-lading`).reply(201, envelope({ id: 'bl-9' }));
    renderApp({
      permissions: [],
      routes: routeFor(<BillsOfLadingTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/N° de BL/), 'FRT001');
    expect(within(dialog).queryByLabelText(/Lieu de paiement/)).not.toBeInTheDocument();

    const chooseTerms = async (label: string) => {
      await ue.click(within(dialog).getByLabelText(/Conditions de fret/));
      await ue.click(await screen.findByRole('option', { name: label }));
    };
    await chooseTerms('Payable ailleurs (Payable elsewhere)');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le BL' }));
    expect(await within(dialog).findByText('Précisez le lieu de paiement du fret.')).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);

    // Changer de conditions masque et vide le lieu de paiement.
    await ue.type(within(dialog).getByLabelText(/Lieu de paiement/), 'Paris');
    await chooseTerms('Payable à destination (Collect)');
    expect(within(dialog).queryByLabelText(/Lieu de paiement/)).not.toBeInTheDocument();
    await chooseTerms('Payable ailleurs (Payable elsewhere)');
    expect(within(dialog).getByLabelText(/Lieu de paiement/)).toHaveValue('');

    await ue.type(within(dialog).getByLabelText(/Lieu de paiement/), 'Paris');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le BL' }));
    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toMatchObject({
      freightTerms: 'PAYABLE_ELSEWHERE',
      freightPayableAt: 'Paris',
    });
  });

  it('ajoute une LTA et envoie numéro, vol, colis et poids', async () => {
    const saved: AirWaybill = {
      id: 'awb-1',
      dossierId: D,
      dossierNumber: 'ESC-2026-00001',
      awbNumber: '057-12345675',
      awbType: 'MASTER',
      airline: 'Air France',
      flightNumber: 'AF718',
      airportOfDeparture: 'CDG',
      airportOfDestination: 'DSS',
      flightDate: null,
      arrivalDate: null,
      packageCount: 12,
      grossWeightKg: 350.5,
      chargeableWeightKg: 420,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      version: 0,
    };
    apiMock.onGet(`/transit/dossiers/${D}/air-waybills`).replyOnce(200, envelope([]));
    apiMock.onPost(`/transit/dossiers/${D}/air-waybills`).reply(201, envelope(saved));
    apiMock.onGet(`/transit/dossiers/${D}/air-waybills`).reply(200, envelope([saved]));
    renderApp({
      permissions: [],
      routes: routeFor(<AirWaybillsTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    expect(await screen.findByText('Aucune LTA')).toBeInTheDocument();
    await ue.click(screen.getByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.click(within(dialog).getByLabelText(/Type de LTA/));
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual([
      'LTA principale (MAWB)',
      'LTA maison (HAWB)',
    ]);
    await ue.click(screen.getByRole('option', { name: 'LTA principale (MAWB)' }));
    await ue.type(within(dialog).getByLabelText(/N° de LTA/), '057-12345675');
    await ue.type(within(dialog).getByLabelText('Compagnie aérienne'), 'Air France');
    await ue.type(within(dialog).getByLabelText('N° de vol'), 'AF 718');
    await ue.type(within(dialog).getByLabelText('Aéroport de départ'), 'CDG');
    await ue.type(within(dialog).getByLabelText("Aéroport d'arrivée"), 'DSS');
    await ue.type(within(dialog).getByLabelText('Nombre de colis'), '12');
    await ue.type(within(dialog).getByLabelText('Poids brut (kg)'), '350,5');
    await ue.type(within(dialog).getByLabelText(/Poids taxable/), '420');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter la LTA' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      awbNumber: '057-12345675',
      awbType: 'MASTER',
      airline: 'Air France',
      flightNumber: 'AF 718',
      airportOfDeparture: 'CDG',
      airportOfDestination: 'DSS',
      flightDate: null,
      arrivalDate: null,
      packageCount: 12,
      grossWeightKg: 350.5,
      chargeableWeightKg: 420,
    });
    expect(await screen.findByRole('button', { name: '057-12345675' })).toBeInTheDocument();
    expect(screen.getByText('MAWB')).toBeInTheDocument();
    expect(screen.getByText('CDG → DSS')).toBeInTheDocument();
  });

  it('refuse un poids taxable inférieur au poids brut', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/air-waybills`).reply(200, envelope([]));
    renderApp({
      permissions: [],
      routes: routeFor(<AirWaybillsTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/N° de LTA/), '057-1');
    await ue.type(within(dialog).getByLabelText('Poids brut (kg)'), '500');
    await ue.type(within(dialog).getByLabelText(/Poids taxable/), '499');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter la LTA' }));

    expect(
      await within(dialog).findByText('Le poids taxable ne peut pas être inférieur au poids brut.'),
    ).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);
  });

  it('reprend les caractéristiques d’un conteneur déjà connu', async () => {
    const known: Container = {
      id: 'k-1',
      containerNumber: 'CSQU3054383',
      containerType: 'REEFER',
      sizeFeet: 40,
      tareWeightKg: 4800,
      maxWeightKg: 30480,
      createdAt: '2026-11-01T10:00:00Z',
    };
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(200, envelope([]));
    apiMock.onGet('/transit/containers/search').reply(200, pageOf([known]));
    apiMock
      .onPost(`/transit/dossiers/${D}/containers`)
      .reply(
        409,
        problem(
          409,
          'CONTAINER_IN_USE',
          'Le conteneur CSQU3054383 est déjà rattaché au dossier en cours ESC-2026-00002.',
        ),
      );
    renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Rattacher' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/N° de conteneur/), 'csqu 305438-3');
    expect(
      await within(dialog).findByText(/Conteneur connu : Conteneur frigorifique \(Reefer\)/),
    ).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Type de conteneur/)).not.toBeInTheDocument();

    await ue.type(within(dialog).getByLabelText('Poids brut (kg)'), '12 480,5');
    await ue.click(within(dialog).getByRole('button', { name: 'Rattacher' }));

    expect(await within(dialog).findByText(/déjà rattaché au dossier en cours/)).toBeInTheDocument();
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toMatchObject({
      containerNumber: 'CSQU3054383',
      containerType: null,
      sizeFeet: null,
      grossWeightKg: 12480.5,
    });
  });

  it('affiche les types de conteneurs en français et envoie le code technique', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(
      200,
      envelope([
        {
          id: 'a-1',
          dossierId: D,
          container: {
            id: 'k-2',
            containerNumber: 'MSCU1234565',
            containerType: 'HIGH_CUBE',
            sizeFeet: 40,
            tareWeightKg: null,
            maxWeightKg: null,
            createdAt: '2026-11-01T10:00:00Z',
          },
          sealNumber: null,
          goodsDescription: null,
          grossWeightKg: null,
          packageCount: null,
          ...noFreeTime,
          createdAt: '2026-12-01T10:00:00Z',
          updatedAt: '2026-12-01T10:00:00Z',
          version: 0,
        },
      ]),
    );
    apiMock.onGet('/transit/containers/search').reply(200, pageOf([]));
    apiMock.onPost(`/transit/dossiers/${D}/containers`).reply(201, envelope({ id: 'a-2' }));
    renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    expect(await screen.findByText(/Conteneur grande hauteur \(High Cube\)/)).toBeInTheDocument();
    expect(screen.queryByText(/HIGH_CUBE/)).not.toBeInTheDocument();

    await ue.click(screen.getByRole('button', { name: 'Rattacher' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/N° de conteneur/), 'CSQU3054383');
    await ue.click(within(dialog).getByLabelText(/Type de conteneur/));
    const options = (await screen.findAllByRole('option')).map((o) => o.textContent);
    expect(options).toEqual([
      'Conteneur standard (Dry)',
      'Conteneur frigorifique (Reefer)',
      'Conteneur à toit ouvert (Open Top)',
      'Conteneur à plateau (Flat Rack)',
      'Conteneur-citerne (Tank)',
      'Conteneur grande hauteur (High Cube)',
      'Autre type (Other)',
    ]);
    await ue.click(screen.getByRole('option', { name: 'Conteneur à toit ouvert (Open Top)' }));
    await ue.click(within(dialog).getByRole('button', { name: 'Rattacher' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toMatchObject({
      containerNumber: 'CSQU3054383',
      containerType: 'OPEN_TOP',
      sizeFeet: 40,
    });
  });

  it('propose un menu Actions sur chaque conteneur du dossier', async () => {
    const association = {
      id: 'a-1',
      dossierId: D,
      container: {
        id: 'k-2',
        containerNumber: 'MSCU1234565',
        containerType: 'DRY',
        sizeFeet: 20,
        tareWeightKg: null,
        maxWeightKg: null,
        createdAt: '2026-11-01T10:00:00Z',
      },
      sealNumber: 'SL-1',
      goodsDescription: null,
      grossWeightKg: null,
      packageCount: null,
      ...noFreeTime,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      version: 0,
    };
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(200, envelope([association]));
    apiMock.onDelete(`/transit/dossiers/${D}/containers/a-1`).reply(204);

    const ue = userEvent.setup();
    const readOnly = renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit={false} />),
      initialPath: '/',
    });
    // Consultation seule : la ligne mène à la fiche, sans menu Actions.
    expect(await screen.findByText('MSCU1234565')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions sur MSCU1234565' })).not.toBeInTheDocument();
    readOnly.unmount();

    renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit />),
      initialPath: '/',
    });
    await ue.click(await screen.findByRole('button', { name: 'Actions sur MSCU1234565' }));
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual([
      'Modifier',
      'Détacher du dossier',
    ]);
    await ue.click(screen.getByRole('menuitem', { name: 'Détacher du dossier' }));
    await ue.click(await screen.findByRole('button', { name: 'Détacher' }));
    await waitFor(() => expect(apiMock.history.delete).toHaveLength(1));
  });

  it('ouvre la fiche du conteneur au clic sur sa ligne', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(
      200,
      envelope([
        {
          id: 'a-1',
          dossierId: D,
          container: {
            id: 'k-2',
            containerNumber: 'MSCU1234565',
            containerType: 'DRY',
            sizeFeet: 20,
            tareWeightKg: null,
            maxWeightKg: null,
            createdAt: '2026-11-01T10:00:00Z',
          },
          sealNumber: 'SL-1',
          goodsDescription: null,
          grossWeightKg: null,
          packageCount: null,
          ...noFreeTime,
          createdAt: '2026-12-01T10:00:00Z',
          updatedAt: '2026-12-01T10:00:00Z',
          version: 0,
        },
      ]),
    );
    const { router } = renderApp({
      permissions: [],
      routes: [
        ...routeFor(<ContainersTab dossierId={D} canEdit />),
        { path: '/conteneurs/:id', element: <p>Fiche</p> },
      ],
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByText('SL-1'));
    expect(await screen.findByText('Fiche')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/conteneurs/k-2');
  });

  it('signale les franchises bientôt échues ou dépassées', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(
      200,
      envelope([
        association('MSCU1234565', {
          dischargeDate: '2026-12-07',
          demurrageFreeDays: 10,
          demurrage: {
            status: 'EXPIRING',
            lastFreeDay: '2026-12-16',
            daysRemaining: 2,
            daysExceeded: 0,
            penaltyAmount: 0,
          },
        }),
        association('CSQU3054383', {
          demurrage: {
            status: 'ENDED_IN_TIME',
            lastFreeDay: '2026-12-01',
            daysRemaining: null,
            daysExceeded: 0,
            penaltyAmount: null,
          },
          detention: {
            status: 'EXCEEDED',
            lastFreeDay: '2026-12-08',
            daysRemaining: null,
            daysExceeded: 3,
            penaltyAmount: 75000,
          },
        }),
        association('TGHU1234560'),
      ]),
    );
    renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit={false} />),
      initialPath: '/',
    });

    const warning = await screen.findByRole('alert');
    expect(within(warning).getByText('Franchise dépassée')).toBeInTheDocument();
    expect(warning).toHaveTextContent(
      /MSCU1234565 · surestaries : plus que 2 jours \(jusqu'au 16\/12\/2026\)/,
    );
    expect(warning).toHaveTextContent(
      /CSQU3054383 · détention : dépassée de 3 jours, soit 75\s000\sF\s?CFA à ce jour/,
    );
    expect(screen.getByText('Surestaries · Plus que 2 jours')).toBeInTheDocument();
    expect(screen.getByText('Surestaries · Dans la franchise')).toBeInTheDocument();
    expect(screen.getByText('Détention · Dépassée de 3 jours')).toBeInTheDocument();
    expect(screen.getByText('Non suivie')).toBeInTheDocument();
  });

  it('enregistre la franchise d’un conteneur dans l’ordre du parcours', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(200, envelope([association('MSCU1234565')]));
    apiMock
      .onPut(`/transit/dossiers/${D}/containers/a-MSCU1234565`)
      .reply(200, envelope(association('MSCU1234565')));
    renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Actions sur MSCU1234565' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Modifier' }));
    const dialog = await screen.findByRole('dialog');

    // Retour à vide sans sortie du port : refusé avant tout envoi.
    await ue.click(within(dialog).getByLabelText('Retour du vide au dépôt'));
    await ue.keyboard('{Enter}');
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(dialog).findByText("Renseignez d'abord la sortie du port.")).toBeInTheDocument();
    expect(apiMock.history.put).toHaveLength(0);

    await ue.click(within(dialog).getByRole('button', { name: 'Effacer la date' }));
    await ue.click(within(dialog).getByLabelText('Débarquement au port'));
    await ue.keyboard('{Enter}');
    await ue.type(within(dialog).getByLabelText('Franchise surestaries (jours)'), '10');
    await ue.type(within(dialog).getByLabelText('Surestaries par jour (FCFA)'), '25 000');
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(apiMock.history.put).toHaveLength(1));
    expect(JSON.parse(apiMock.history.put[0]?.data as string)).toMatchObject({
      dischargeDate: businessToday(),
      demurrageFreeDays: 10,
      demurrageDailyRate: 25000,
      portExitDate: null,
      detentionFreeDays: null,
      emptyReturnDate: null,
      version: 0,
    });
  });

  it('préremplit la franchise avec la grille de l’armateur et l’arrivée du BL', async () => {
    const today = businessToday();
    apiMock
      .onGet(`/transit/dossiers/${D}`)
      .reply(200, envelope({ id: D, shippingLine: 'MSC', arrivalDate: null }));
    apiMock
      .onGet(`/transit/dossiers/${D}/bills-of-lading`)
      .reply(
        200,
        envelope([{ id: 'bl-1', blNumber: 'MEDU123', arrivalDate: today, shippingCompany: 'MSC' }]),
      );
    apiMock.onGet('/transit/free-time-grid').reply(
      200,
      envelope([
        {
          id: 'g-1',
          shippingLine: 'msc',
          demurrageFreeDays: 10,
          demurrageDailyRate: 25000,
          detentionFreeDays: 7,
          detentionDailyRate: 15000,
          notes: null,
          updatedAt: '2026-12-01T10:00:00Z',
          version: 0,
        },
      ]),
    );
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(200, envelope([association('MSCU1234565')]));
    apiMock.onGet('/transit/containers/search').reply(200, pageOf([]));
    apiMock.onPost(`/transit/dossiers/${D}/containers`).reply(201, envelope(association('CSQU3054383')));
    apiMock
      .onPut(`/transit/dossiers/${D}/containers/a-MSCU1234565`)
      .reply(200, envelope(association('MSCU1234565')));
    renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Rattacher' }));
    let dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/Franchise préremplie avec la grille msc/)).toHaveTextContent(
      /Débarquement prérempli avec l'arrivée du BL MEDU123/,
    );
    expect(within(dialog).getByLabelText('Franchise surestaries (jours)')).toHaveValue('10');
    expect(within(dialog).getByLabelText('Détention par jour (FCFA)')).toHaveValue('15000');

    await ue.type(within(dialog).getByLabelText(/N° de conteneur/), 'CSQU3054383');
    await ue.click(within(dialog).getByRole('button', { name: 'Rattacher' }));
    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toMatchObject({
      dischargeDate: today,
      demurrageFreeDays: 10,
      demurrageDailyRate: 25000,
      detentionFreeDays: 7,
      detentionDailyRate: 15000,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Conteneur déjà rattaché sans franchise : la grille s'applique d'un clic.
    await ue.click(screen.getByRole('button', { name: 'Actions sur MSCU1234565' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Modifier' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Franchise surestaries (jours)')).toHaveValue('');
    await ue.click(within(dialog).getByRole('button', { name: 'Appliquer la grille msc' }));
    expect(within(dialog).getByLabelText('Franchise surestaries (jours)')).toHaveValue('10');
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(apiMock.history.put).toHaveLength(1));
    expect(JSON.parse(apiMock.history.put[0]?.data as string)).toMatchObject({
      dischargeDate: today,
      demurrageFreeDays: 10,
      detentionFreeDays: 7,
    });
  });

  it('signale un numéro de conteneur mal formé', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/containers`).reply(200, envelope([]));
    renderApp({
      permissions: [],
      routes: routeFor(<ContainersTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Rattacher' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/N° de conteneur/), 'ABC123');
    await ue.click(within(dialog).getByRole('button', { name: 'Rattacher' }));
    expect(await within(dialog).findByText(/4 lettres \(U, J ou Z en 4e position\)/)).toBeInTheDocument();
  });

  it("n'affiche l'affectation qu'avec les droits d'affectation et de lecture des utilisateurs", async () => {
    apiMock.onGet(`/transit/dossiers/${D}/assignments`).reply(200, envelope([]));
    const view = renderApp({
      permissions: ['TRANSIT_DOSSIER_ASSIGN'],
      routes: routeFor(<TeamTab dossierId={D} editable />),
      initialPath: '/',
    });
    expect(await screen.findByText('Aucun agent affecté')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Affecter' })).not.toBeInTheDocument();
    view.unmount();

    renderApp({
      permissions: ['TRANSIT_DOSSIER_ASSIGN', 'USER_READ'],
      routes: routeFor(<TeamTab dossierId={D} editable />),
      initialPath: '/',
    });
    expect(await screen.findByRole('button', { name: 'Affecter' })).toBeInTheDocument();
  });

  it('ajoute un frais et affiche les totaux par devise', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/fees`).replyOnce(200, envelope([]));
    apiMock.onPost(`/transit/dossiers/${D}/fees`).reply(201, envelope(fee({})));
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(
      200,
      envelope([
        fee({}),
        fee({
          id: 'fee-2',
          feeType: 'HANDLING',
          amount: 50000.5,
          paymentStatus: 'PAID',
          paidDate: '2026-12-02',
        }),
      ]),
    );
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="EXPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    expect(await screen.findByText('Aucun frais')).toBeInTheDocument();
    await ue.click(screen.getByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Devise/)).toHaveValue('XOF');
    await ue.click(within(dialog).getByLabelText(/Type de frais/));
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual([
      'Facture BAD',
      'Frais de LTA',
      'Taxe de port',
      'Manutention',
      'BSC',
      'Escorte',
      'Brigade',
      'Surestaries',
      'Détention',
      'Magasinage',
      'Autre',
    ]);
    await ue.click(screen.getByRole('option', { name: 'Taxe de port' }));
    await ue.type(within(dialog).getByLabelText(/Montant/), '100 000');
    await ue.type(within(dialog).getByLabelText(/N° de facture/), 'Q-001');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le frais' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      feeType: 'PORT_TAX',
      feeTypeOther: null,
      amount: 100000,
      badAmount: null,
      bscAmount: null,
      bescStatus: null,
      currency: 'XOF',
      reference: 'Q-001',
      payee: null,
      feeDate: null,
      paymentStatus: 'TO_PAY',
      paidDate: null,
      notes: null,
    });

    // Totaux recalculés : 150 000,50 au total, 50 000,50 réglés, 100 000 restant.
    const remaining = await screen.findByText('Reste à payer');
    expect(plain(remaining.nextElementSibling?.textContent)).toBe('100 000 F CFA');
    expect(plain(screen.getByText('Réglé', { selector: 'dt' }).nextElementSibling?.textContent)).toBe(
      '50 000,50 F CFA',
    );
    expect(plain(screen.getByText(/^Total/).nextElementSibling?.textContent)).toBe('150 000,50 F CFA');
  });

  it('saisit la facture BAD / BSC d’un import avec ses deux montants et le statut du BESC', async () => {
    const badBsc = fee({
      feeType: 'BAD_INVOICE',
      amount: 475000,
      badAmount: 450000,
      bscAmount: 25000,
      bescStatus: 'IN_PROGRESS',
    });
    apiMock.onGet(`/transit/dossiers/${D}/fees`).replyOnce(200, envelope([]));
    apiMock.onPost(`/transit/dossiers/${D}/fees`).reply(201, envelope(badBsc));
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(200, envelope([badBsc]));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="IMPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.click(within(dialog).getByLabelText(/Type de frais/));
    const options = (await screen.findAllByRole('option')).map((o) => o.textContent);
    expect(options[0]).toBe('Facture BAD / BSC');
    expect(options).not.toContain('Facture BAD');
    await ue.click(screen.getByRole('option', { name: 'Facture BAD / BSC' }));

    // Montants BAD et BSC à la place du montant unique ; le BESC démarre « En cours ».
    expect(within(dialog).queryByLabelText(/^Montant\s*\*?$/)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Statut du BESC/)).toHaveTextContent('En cours');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le frais' }));
    expect(await within(dialog).findByText('Saisissez le montant de la facture BAD.')).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);

    await ue.type(within(dialog).getByLabelText(/Montant BAD/), '450 000');
    await ue.type(within(dialog).getByLabelText(/Montant BSC/), '25 000');
    expect(plain(within(dialog).getByText('Total BAD + BSC').nextElementSibling?.textContent)).toBe(
      '475 000 F CFA',
    );
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le frais' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toMatchObject({
      feeType: 'BAD_INVOICE',
      amount: null,
      badAmount: 450000,
      bscAmount: 25000,
      bescStatus: 'IN_PROGRESS',
    });
    expect(await screen.findByRole('button', { name: 'Facture BAD / BSC' })).toBeInTheDocument();
    expect(screen.getByText('En cours')).toBeInTheDocument();
  });

  it('passe le BESC à « Validé » une fois traité par la douane ou le COSEC', async () => {
    const badBsc = fee({
      feeType: 'BAD_INVOICE',
      amount: 475000,
      badAmount: 450000,
      bscAmount: 25000,
      bescStatus: 'IN_PROGRESS',
    });
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(200, envelope([badBsc]));
    apiMock.onPut('/transit/fees/fee-1').reply(200, envelope({ ...badBsc, bescStatus: 'VALIDATED' }));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="IMPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Actions sur Facture BAD / BSC' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Modifier' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Montant BAD/)).toHaveValue('450000');
    expect(within(dialog).getByLabelText(/Montant BSC/)).toHaveValue('25000');
    await ue.click(within(dialog).getByLabelText(/Statut du BESC/));
    await ue.click(await screen.findByRole('option', { name: 'Validé' }));
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(apiMock.history.put).toHaveLength(1));
    expect(JSON.parse(apiMock.history.put[0]?.data as string)).toMatchObject({
      badAmount: 450000,
      bscAmount: 25000,
      bescStatus: 'VALIDATED',
      version: 2,
    });
  });

  it('signale le renvoi d’une facture BAD / BSC avec son motif', async () => {
    const badBsc = fee({
      feeType: 'BAD_INVOICE',
      reference: 'BAD-77',
      amount: 475000,
      badAmount: 450000,
      bscAmount: 25000,
      bescStatus: 'IN_PROGRESS',
    });
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(200, envelope([badBsc]));
    apiMock.onPost('/transit/fees/fee-1/returns').reply(200, envelope({ ...badBsc, bescStatus: 'RETURNED' }));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="IMPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Actions sur Facture BAD / BSC' }));
    expect(screen.queryByRole('menuitem', { name: 'Marquer resoumis' })).not.toBeInTheDocument();
    await ue.click(await screen.findByRole('menuitem', { name: 'Signaler un renvoi' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Renvoyé par/)).toHaveTextContent('Douane');
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer le renvoi' }));
    expect(
      await within(dialog).findByText('Indiquez ce qu’il manque pour valider la facture.'),
    ).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);

    await ue.click(within(dialog).getByLabelText(/Renvoyé par/));
    await ue.click(await screen.findByRole('option', { name: 'COSEC' }));
    await ue.type(within(dialog).getByLabelText(/Motif du renvoi/), 'Facture commerciale non signée');
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer le renvoi' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      returnedOn: businessToday(),
      returnedBy: 'COSEC',
      reason: 'Facture commerciale non signée',
    });
  });

  it('liste les BAD renvoyés avec leur motif et marque une facture resoumise', async () => {
    const returned = fee({
      feeType: 'BAD_INVOICE',
      reference: 'BAD-77',
      amount: 475000,
      badAmount: 450000,
      bscAmount: 25000,
      bescStatus: 'RETURNED',
      returns: [
        {
          id: 'r-1',
          returnedOn: '2026-11-20',
          returnedBy: 'COSEC',
          reason: 'BESC incomplet',
          resubmittedOn: '2026-11-22',
          createdAt: '2026-11-20T10:00:00Z',
        },
        {
          id: 'r-2',
          returnedOn: '2026-12-01',
          returnedBy: 'CUSTOMS',
          reason: 'Facture commerciale non signée',
          resubmittedOn: null,
          createdAt: '2026-12-01T10:00:00Z',
        },
      ],
    });
    apiMock
      .onGet(`/transit/dossiers/${D}/fees`)
      .reply(200, envelope([returned, fee({ id: 'fee-2', feeType: 'HANDLING' })]));
    apiMock
      .onPost('/transit/fees/fee-1/resubmission')
      .reply(200, envelope({ ...returned, bescStatus: 'IN_PROGRESS' }));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="IMPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    const tab = await screen.findByRole('tab', { name: /BAD renvoyés/ });
    expect(tab).toHaveTextContent('1');
    await ue.click(tab);
    const panel = screen.getByRole('tabpanel');
    const rows = within(panel).getAllByRole('row').slice(1);
    // Renvoi en attente d'abord, puis l'historique.
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Facture commerciale non signée');
    expect(rows[0]).toHaveTextContent('Douane');
    expect(rows[0]).toHaveTextContent('À compléter');
    expect(rows[1]).toHaveTextContent('BESC incomplet');
    expect(rows[1]).toHaveTextContent('Resoumis le 22/11/2026');
    expect(within(panel).queryByText('Manutention')).not.toBeInTheDocument();

    await ue.click(within(rows[0] as HTMLElement).getByRole('button', { name: 'Marquer resoumis' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Facture commerciale non signée');
    await ue.click(within(dialog).getByRole('button', { name: 'Marquer resoumis' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({ resubmittedOn: businessToday() });
  });

  it('exige la précision du type « Autre » et la date de paiement d’un frais réglé', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(200, envelope([]));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="EXPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.click(within(dialog).getByLabelText(/Type de frais/));
    await ue.click(await screen.findByRole('option', { name: 'Autre' }));
    await ue.type(within(dialog).getByLabelText(/Montant/), '0');
    await ue.click(within(dialog).getByLabelText(/Statut de paiement/));
    await ue.click(await screen.findByRole('option', { name: 'Réglé' }));
    // Passer à « Réglé » fait apparaître la date de paiement, proposée à aujourd'hui.
    expect(within(dialog).getByLabelText(/Date de paiement/)).toBeInTheDocument();
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le frais' }));

    expect(await within(dialog).findByText('Précisez la nature du frais.')).toBeInTheDocument();
    expect(within(dialog).getByText('Le montant doit être positif.')).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);
  });

  it('règle un frais depuis le menu Actions et ne supprime que les frais à payer', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(
      200,
      envelope([
        fee({}),
        fee({
          id: 'fee-2',
          feeType: 'BSC',
          paymentStatus: 'PAID',
          paidDate: '2026-12-02',
          deletable: false,
        }),
      ]),
    );
    apiMock.onPut('/transit/fees/fee-1').reply(200, envelope(fee({ paymentStatus: 'PAID' })));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="EXPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Actions sur BSC' }));
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(['Modifier']);
    await ue.keyboard('{Escape}');

    await ue.click(screen.getByRole('button', { name: 'Actions sur Taxe de port' }));
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual([
      'Marquer réglé',
      'Modifier',
      'Supprimer',
    ]);
    await ue.click(screen.getByRole('menuitem', { name: 'Marquer réglé' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Régler le frais' })).toBeInTheDocument();
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(apiMock.history.put).toHaveLength(1));
    expect(JSON.parse(apiMock.history.put[0]?.data as string)).toMatchObject({
      paymentStatus: 'PAID',
      paidDate: businessToday(),
      amount: 100000,
      version: 2,
    });
  });

  it('affiche les frais en consultation seule sans menu Actions', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(200, envelope([fee({})]));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="EXPORT" canEdit={false} />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByText('Port autonome de Dakar'));
    const sheet = await screen.findByRole('dialog');
    expect(plain(within(sheet).getByText(/F CFA/).textContent)).toBe('100 000 F CFA');
    expect(within(sheet).queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actions sur/ })).not.toBeInTheDocument();
  });

  it('envoie les documents joints une fois le frais enregistré', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/fees`).reply(200, envelope([]));
    apiMock.onPost(`/transit/dossiers/${D}/fees`).reply(201, envelope(fee({})));
    apiMock.onPost('/transit/fees/fee-1/attachments').reply(201, envelope(attachment({})));
    renderApp({
      permissions: [],
      routes: routeFor(<FeesTab dossierId={D} dossierType="EXPORT" canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup({ applyAccept: false });
    await ue.click(await screen.findByRole('button', { name: 'Ajouter' }));
    const dialog = await screen.findByRole('dialog');
    await ue.type(within(dialog).getByLabelText(/Montant/), '100000');
    const input = within(dialog).getByLabelText('Choisir des documents');
    await ue.upload(input, [pdf(), new File(['texte'], 'notes.txt', { type: 'text/plain' })]);

    // Le fichier texte est écarté avant tout envoi ; le PDF attend l'enregistrement.
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'notes.txt : seuls les fichiers PDF, PNG et JPEG sont acceptés.',
    );
    expect(within(dialog).getByText('quittance.pdf')).toBeInTheDocument();
    expect(within(dialog).getByText('À envoyer')).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);

    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le frais' }));
    await waitFor(() => expect(apiMock.history.post).toHaveLength(2));
    const upload = apiMock.history.post[1];
    expect(upload?.url).toBe('/transit/fees/fee-1/attachments');
    expect((upload?.data as FormData).get('file')).toBeInstanceOf(File);
    expect(((upload?.data as FormData).get('file') as File).name).toBe('quittance.pdf');
  });

  it('retire un document existant à l’enregistrement du BL', async () => {
    const bl: BillOfLading = {
      id: 'bl-1',
      dossierId: D,
      dossierNumber: 'ESC-2026-00001',
      blNumber: 'MEDU1',
      blType: 'ORIGINAL',
      shippingCompany: null,
      vesselName: null,
      portOfLoading: null,
      portOfDischarge: null,
      shipmentDate: null,
      arrivalDate: null,
      freightTerms: null,
      freightPayableAt: null,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      version: 1,
    };
    apiMock.onGet(`/transit/dossiers/${D}/bills-of-lading`).reply(200, envelope([bl]));
    apiMock
      .onGet('/transit/bills-of-lading/bl-1/attachments')
      .reply(
        200,
        envelope([attachment({ ownerType: 'BILL_OF_LADING', ownerId: 'bl-1', fileName: 'BL MEDU1.pdf' })]),
      );
    apiMock.onPut('/transit/bills-of-lading/bl-1').reply(200, envelope(bl));
    apiMock.onDelete('/transit/bills-of-lading/bl-1/attachments/att-1').reply(204);
    renderApp({
      permissions: [],
      routes: routeFor(<BillsOfLadingTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Actions sur MEDU1' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Modifier' }));
    const dialog = await screen.findByRole('dialog');
    await ue.click(await within(dialog).findByRole('button', { name: 'Retirer BL MEDU1.pdf' }));
    expect(within(dialog).queryByText('BL MEDU1.pdf')).not.toBeInTheDocument();
    // Rien n'est supprimé avant l'enregistrement.
    expect(apiMock.history.delete).toHaveLength(0);

    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(apiMock.history.delete).toHaveLength(1));
    expect(apiMock.history.delete[0]?.url).toBe('/transit/bills-of-lading/bl-1/attachments/att-1');
  });

  it('télécharge un document depuis les détails de la déclaration', async () => {
    apiMock.onGet(`/transit/dossiers/${D}/declarations`).reply(200, envelope([declaration({})]));
    apiMock
      .onGet('/transit/declarations/decl-1/attachments')
      .reply(
        200,
        envelope([attachment({ ownerType: 'DECLARATION', ownerId: 'decl-1', fileName: 'DMC.pdf' })]),
      );
    apiMock.onGet('/transit/attachments/att-1/content').reply(200, new Blob(['%PDF-1.7']));
    const createObjectURL = vi.fn(() => 'blob:document');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderApp({
      permissions: [],
      routes: routeFor(<DeclarationsTab dossierId={D} canEdit={false} />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByText('Dakar Port'));
    const sheet = await screen.findByRole('dialog');
    expect(await within(sheet).findByText('DMC.pdf')).toBeInTheDocument();
    await ue.click(within(sheet).getByRole('button', { name: 'Télécharger DMC.pdf' }));

    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(createObjectURL).toHaveBeenCalled();
    click.mockRestore();
    vi.unstubAllGlobals();
  });

  it("masque les ajouts quand le dossier n'est pas modifiable", async () => {
    apiMock.onGet(`/transit/dossiers/${D}/declarations`).reply(200, envelope([declaration({})]));
    renderApp({
      permissions: [],
      routes: routeFor(<DeclarationsTab dossierId={D} canEdit={false} />),
      initialPath: '/',
    });

    expect(await screen.findByText('C2026-1234')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Modifier/ })).not.toBeInTheDocument();
  });
});
