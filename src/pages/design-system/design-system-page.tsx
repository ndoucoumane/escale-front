import * as React from 'react';
import { toast } from 'sonner';
import {
  Archive,
  Ban,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  Plus,
  Timer,
  Users,
} from 'lucide-react';
import { Logo } from '@/components/common/logo';
import { PageHeader } from '@/components/common/page-header';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { StatusBadge } from '@/components/common/status-badge';
import { Pagination } from '@/components/data-table/pagination';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { LoadingState, TableSkeleton } from '@/components/feedback/loading-state';
import { FormField } from '@/components/forms/form-field';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip } from '@/components/ui/tooltip';
import { ApiError } from '@/lib/api';
import {
  CUSTOMS_STATUS,
  DOSSIER_PRIORITY,
  DOSSIER_STATUS,
  DOSSIER_STATUSES,
  DOSSIER_TYPE_LABELS,
} from '@/features/transit/constants';
import type { DossierPriority, DossierStatus, DossierType } from '@/features/transit/types';
import { formatDate } from '@/lib/format';

/**
 * Catalogue visuel du design system ESCALE (développement uniquement).
 * Toutes les valeurs affichées ici sont des exemples d'illustration, jamais des données réelles.
 */

const palette = [
  { name: 'Vert institutionnel', token: 'primary', hex: '#165631', className: 'bg-primary' },
  { name: 'Vert profond', token: 'brand-900', hex: '#0D3B27', className: 'bg-brand-900' },
  { name: 'Vert secondaire', token: 'brand-500', hex: '#2F8A57', className: 'bg-brand-500' },
  { name: 'Vert menthe', token: 'brand-100', hex: '#DDF2E5', className: 'bg-brand-100' },
  { name: 'Vert menthe clair', token: 'brand-50', hex: '#EFF8F2', className: 'bg-brand-50' },
  { name: 'Blanc', token: 'surface', hex: '#FFFFFF', className: 'bg-surface' },
  { name: 'Gris très clair', token: 'background', hex: '#F6F8F7', className: 'bg-background' },
  { name: 'Texte', token: 'foreground', hex: '#1C2922', className: 'bg-foreground' },
  { name: 'Texte secondaire', token: 'muted-foreground', hex: '#718078', className: 'bg-muted-foreground' },
  { name: 'Or — accent', token: 'gold', hex: '#C9A34A', className: 'bg-gold' },
];

interface SampleRow {
  number: string;
  client: string;
  type: DossierType;
  status: DossierStatus;
  priority: DossierPriority;
  createdAt: string;
}

const sampleRows: SampleRow[] = [
  {
    number: 'ESC-2026-00001',
    client: 'Exemple Négoce SARL',
    type: 'IMPORT',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    createdAt: '2026-12-01',
  },
  {
    number: 'ESC-2026-00002',
    client: 'Exemple Industries SA',
    type: 'EXPORT',
    status: 'BLOCKED',
    priority: 'URGENT',
    createdAt: '2026-12-03',
  },
  {
    number: 'ESC-2026-00003',
    client: 'Client Démo',
    type: 'TRANSIT',
    status: 'COMPLETED',
    priority: 'NORMAL',
    createdAt: '2026-12-05',
  },
  {
    number: 'ESC-2026-00004',
    client: 'Client Démo',
    type: 'IMPORT',
    status: 'DRAFT',
    priority: 'LOW',
    createdAt: '2026-12-08',
  },
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(3);
  const [size, setSize] = React.useState(20);

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo className="h-10" />
          <Badge tone="brand">Design system · développement</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6">
        <PageHeader
          title="Design system ESCALE"
          description="Fondations visuelles et composants partagés. Les valeurs affichées sont des exemples d'illustration."
          actions={
            <>
              <Button variant="outline" onClick={() => toast.success('Dossier enregistré avec succès')}>
                Tester un toast
              </Button>
              <Button>
                <Plus />
                Nouveau dossier
              </Button>
            </>
          }
        />

        <Section
          title="Identité"
          description="Logo officiel (non redessiné) et emblème isolé pour les espaces réduits."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="flex h-36 items-center justify-center">
              <Logo className="h-16" />
            </Card>
            <Card className="flex h-36 items-center justify-center bg-brand-50">
              <Logo variant="mark" className="h-16" />
            </Card>
            <Card className="relative flex h-36 items-center justify-center overflow-hidden border-brand-900 bg-brand-900">
              <div className="rounded-xl bg-white px-5 py-3">
                <Logo className="h-11" />
              </div>
            </Card>
          </div>
        </Section>

        <Section
          title="Palette"
          description="Couleurs de marque, harmonisées avec le logo. L'or est réservé aux accents."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {palette.map((color) => (
              <div key={color.token} className="overflow-hidden rounded-lg border border-border bg-surface">
                <div className={`h-16 ${color.className}`} />
                <div className="px-3 py-2">
                  <p className="text-[13px] font-medium">{color.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{color.hex}</p>
                </div>
              </div>
            ))}
          </div>
          <Card className="flex items-center gap-4 p-5">
            <span className="brand-rule" aria-hidden="true" />
            <p className="text-[13px] text-muted-foreground">
              L'or se limite à de petits détails : filet décoratif, rappel de l'étoile. Jamais de bouton, de
              grand fond, de navigation ni de statut doré.
            </p>
          </Card>
        </Section>

        <Section title="Typographie">
          <Card className="space-y-3 p-6">
            <p className="font-display text-3xl font-semibold tracking-tight">
              Votre logistique, notre engagement.
            </p>
            <p className="font-display text-xl font-semibold">Titre de section — Plus Jakarta Sans</p>
            <p className="text-sm">
              Texte courant — Inter. Une gestion plus simple, plus fluide et plus performante de vos
              opérations de transit et de logistique.
            </p>
            <p className="text-[13px] text-muted-foreground">
              Texte secondaire, métadonnées et aides contextuelles.
            </p>
            <p className="tabular font-mono text-[13px]">ESC-2026-00042 · CSQU3054383 · 12 480,50 kg</p>
          </Card>
        </Section>

        <Section title="Boutons">
          <Card className="flex flex-wrap items-center gap-3 p-6">
            <Button>Se connecter</Button>
            <Button variant="secondary">Secondaire</Button>
            <Button variant="outline">Contour</Button>
            <Button variant="ghost">Discret</Button>
            <Button variant="danger">Annuler le dossier</Button>
            <Button variant="danger-ghost">Retirer</Button>
            <Button variant="link">Lien</Button>
            <Button loading>Enregistrement…</Button>
            <Button disabled>Désactivé</Button>
            <Button size="sm">Petit</Button>
            <Button size="lg">Grand</Button>
            <Tooltip content="Modifier">
              <Button variant="outline" size="icon" aria-label="Modifier">
                <Pencil />
              </Button>
            </Tooltip>
          </Card>
        </Section>

        <Section
          title="Formulaires"
          description="Libellés explicites, erreurs à proximité des champs, focus visible."
        >
          <Card className="grid gap-5 p-6 sm:grid-cols-2">
            <FormField label="Objet du dossier" required hint="200 caractères maximum.">
              {(control) => <Input placeholder="Ex. Importation de matériel agricole" {...control} />}
            </FormField>
            <FormField label="Adresse e-mail" required error="Adresse e-mail invalide.">
              {(control) => <Input type="email" defaultValue="contact@" {...control} />}
            </FormField>
            <FormField label="Type d'opération" required>
              {({ id, ...aria }) => (
                <Select defaultValue="IMPORT">
                  <SelectTrigger id={id} {...aria}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DOSSIER_TYPE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField label="Recherche">
              {(control) => <SearchInput value={search} onSearch={setSearch} {...control} />}
            </FormField>
            <FormField label="Notes" className="sm:col-span-2">
              {(control) => <Textarea placeholder="Informations complémentaires…" {...control} />}
            </FormField>
            <div className="flex items-center gap-2">
              <Checkbox id="ds-check" defaultChecked />
              <Label htmlFor="ds-check">Inclure les dossiers archivés</Label>
            </div>
          </Card>
        </Section>

        <Section
          title="Statuts"
          description="Libellé toujours visible : la couleur n'est jamais la seule information."
        >
          <Card className="space-y-4 p-6">
            <div className="flex flex-wrap gap-2">
              {DOSSIER_STATUSES.map((status) => (
                <StatusBadge key={status} status={status} presentation={DOSSIER_STATUS} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CUSTOMS_STATUS) as (keyof typeof CUSTOMS_STATUS)[]).map((status) => (
                <StatusBadge key={status} status={status} presentation={CUSTOMS_STATUS} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(DOSSIER_PRIORITY) as DossierPriority[]).map((priority) => (
                <StatusBadge
                  key={priority}
                  status={priority}
                  presentation={DOSSIER_PRIORITY}
                  withDot={false}
                />
              ))}
            </div>
          </Card>
        </Section>

        <Section title="Indicateurs" description="Cartes KPI — illustration avec des valeurs d'exemple.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Dossiers" value={128} icon={<FolderOpen />} hint="Exemple" />
            <StatCard label="En cours" value={42} icon={<Timer />} hint="Exemple" />
            <StatCard label="Bloqués" value={3} icon={<Ban />} emphasis="attention" hint="Exemple" />
            <StatCard label="Clients" value={null} icon={<Users />} loading />
          </div>
        </Section>

        <Section title="Tableau de données" description="Données d'illustration.">
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Dossier</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Priorité</TableHead>
                  <TableHead>Création</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sampleRows.map((row) => (
                  <TableRow key={row.number}>
                    <TableCell className="tabular font-medium text-brand-800">{row.number}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={row.client} size="sm" />
                        {row.client}
                      </div>
                    </TableCell>
                    <TableCell>{DOSSIER_TYPE_LABELS[row.type]}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} presentation={DOSSIER_STATUS} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.priority} presentation={DOSSIER_PRIORITY} withDot={false} />
                    </TableCell>
                    <TableCell className="tabular text-muted-foreground">
                      {formatDate(row.createdAt)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions pour ${row.number}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuLabel>{row.number}</DropdownMenuLabel>
                          <DropdownMenuItem>
                            <Eye />
                            Consulter
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Pencil />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={() => setConfirmOpen(true)}>
                            <Archive />
                            Archiver
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="border-t border-border">
              <Pagination
                page={page}
                size={size}
                totalElements={412}
                totalPages={Math.ceil(412 / size)}
                onPageChange={setPage}
                onSizeChange={(next) => {
                  setSize(next);
                  setPage(0);
                }}
              />
            </div>
          </Card>
        </Section>

        <Section title="Onglets et panneaux">
          <Card className="p-6">
            <Tabs defaultValue="general">
              <TabsList>
                <TabsTrigger value="general">
                  <ClipboardList />
                  Informations générales
                </TabsTrigger>
                <TabsTrigger value="declarations">
                  <FileText />
                  Déclarations
                </TabsTrigger>
                <TabsTrigger value="history">
                  <CheckCircle2 />
                  Suivi
                </TabsTrigger>
              </TabsList>
              <TabsContent value="general" className="flex gap-3">
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline">Ouvrir un panneau latéral</Button>
                  </SheetTrigger>
                  <SheetContent>
                    <SheetHeader>
                      <SheetTitle>Filtres avancés</SheetTitle>
                      <SheetDescription>Panneau latéral (drawer) réutilisable.</SheetDescription>
                    </SheetHeader>
                  </SheetContent>
                </Sheet>
                <Button variant="outline" onClick={() => setConfirmOpen(true)}>
                  Ouvrir une confirmation
                </Button>
              </TabsContent>
              <TabsContent value="declarations">
                <EmptyState
                  icon={<FileText />}
                  title="Aucune déclaration"
                  description="Les déclarations douanières rattachées à ce dossier apparaîtront ici."
                  action={
                    <Button size="sm">
                      <Plus />
                      Ajouter une déclaration
                    </Button>
                  }
                />
              </TabsContent>
              <TabsContent value="history">
                <LoadingState />
              </TabsContent>
            </Tabs>
          </Card>
        </Section>

        <Section title="États" description="Chargement, vide, erreurs (droits, réseau).">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Chargement</CardTitle>
                  <CardDescription>Squelette de tableau</CardDescription>
                </div>
              </CardHeader>
              <TableSkeleton rows={3} columns={3} />
            </Card>
            <Card>
              <ErrorState error={new ApiError(403, 'FORBIDDEN', 'Accès refusé')} />
            </Card>
            <Card>
              <CardContent className="pt-5">
                <ErrorState
                  error={new ApiError(0, 'NETWORK_ERROR', 'Impossible de joindre le serveur ESCALE.')}
                  onRetry={() => toast.info('Nouvelle tentative')}
                />
              </CardContent>
            </Card>
          </div>
        </Section>
      </main>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Archiver ce dossier ?"
        description="Le dossier archivé n'apparaîtra plus dans la recherche par défaut. Il reste consultable."
        confirmLabel="Archiver"
        destructive
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success('Exemple : dossier archivé');
        }}
      />
    </div>
  );
}
