import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/lib/api/http-client';
import { envelope, pageOf, problem, renderApp } from '@/test/render-app';
import { BillsOfLadingTab } from './components/documents/bills-of-lading-tab';
import { ContainersTab } from './components/documents/containers-tab';
import { DeclarationsTab } from './components/documents/declarations-tab';
import { TeamTab } from './components/documents/team-tab';
import type { BillOfLading, Container, CustomsDeclaration } from './types';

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
  customsReference: null,
  notes: null,
  deletable: true,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  version: 1,
  ...overrides,
});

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
      customsReference: null,
      notes: null,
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

  it('affiche les types de BL en français et envoie les valeurs techniques', async () => {
    const house: BillOfLading = {
      id: 'bl-1',
      dossierId: D,
      dossierNumber: 'ESC-2026-00001',
      blNumber: 'HBL001',
      blType: 'HOUSE',
      blTypeOther: null,
      shippingCompany: null,
      vesselName: null,
      portOfLoading: null,
      portOfDischarge: null,
      shipmentDate: null,
      arrivalDate: null,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      version: 4,
    };
    apiMock.onGet(`/transit/dossiers/${D}/bills-of-lading`).reply(200, envelope([house]));
    apiMock.onPut('/transit/bills-of-lading/bl-1').reply(200, envelope({ ...house, blType: 'MASTER' }));
    renderApp({
      permissions: [],
      routes: routeFor(<BillsOfLadingTab dossierId={D} canEdit />),
      initialPath: '/',
    });

    const ue = userEvent.setup();
    expect(await screen.findByText('Maison (House)')).toBeInTheDocument();
    await ue.click(screen.getByRole('button', { name: 'Actions sur HBL001' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Modifier' }));
    const dialog = await screen.findByRole('dialog');
    // Valeur enregistrée préremplie avec son libellé complet.
    const typeField = within(dialog).getByLabelText(/Type de connaissement \(BL\)/);
    expect(typeField).toHaveTextContent('Connaissement maison (House Bill of Lading)');

    await ue.click(typeField);
    const options = (await screen.findAllByRole('option')).map((o) => o.textContent);
    expect(options).toEqual([
      'Connaissement principal (Master Bill of Lading)',
      'Connaissement maison (House Bill of Lading)',
      'Autre',
    ]);
    await ue.click(screen.getByRole('option', { name: 'Connaissement principal (Master Bill of Lading)' }));
    await ue.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(apiMock.history.put).toHaveLength(1));
    expect(JSON.parse(apiMock.history.put[0]?.data as string)).toMatchObject({
      blType: 'MASTER',
      blTypeOther: null,
      version: 4,
    });
  });

  it('exige la précision du type « Autre » et l’efface si l’on change de type', async () => {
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
    await ue.type(within(dialog).getByLabelText(/N° de BL/), 'SWB001');
    expect(within(dialog).queryByLabelText(/Précisez le type/)).not.toBeInTheDocument();

    const chooseType = async (label: string) => {
      await ue.click(within(dialog).getByLabelText(/Type de connaissement \(BL\)/));
      await ue.click(await screen.findByRole('option', { name: label }));
    };
    await chooseType('Autre');
    const precision = within(dialog).getByPlaceholderText('Saisissez le type de connaissement');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le BL' }));
    expect(await within(dialog).findByText('Précisez le type de connaissement.')).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);

    // Quitter « Autre » masque et vide la précision ; y revenir repart d'un champ vide.
    await ue.type(precision, 'Sea Waybill');
    await chooseType('Connaissement maison (House Bill of Lading)');
    expect(within(dialog).queryByLabelText(/Précisez le type/)).not.toBeInTheDocument();
    await chooseType('Autre');
    expect(within(dialog).getByPlaceholderText('Saisissez le type de connaissement')).toHaveValue('');

    await ue.type(within(dialog).getByPlaceholderText('Saisissez le type de connaissement'), 'Sea Waybill');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter le BL' }));
    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toMatchObject({
      blType: 'OTHER',
      blTypeOther: 'Sea Waybill',
    });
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
      'Modifier le chargement',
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
