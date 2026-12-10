import { useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/common/page-header';
import { LoadingState } from '@/components/feedback/loading-state';
import { clientApi, clientKeys } from '@/features/clients/api';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { dossierPath, paths } from '@/app/router/paths';
import { dossierApi, dossierKeys, type DossierRequest } from '../api';
import { DossierForm } from '../components/dossier-form';
import { toDossierRequest } from '../dossier-schema';

export default function DossierCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  // Création depuis la fiche d'un client : `?client=<id>` le présélectionne.
  const [params] = useSearchParams();
  const clientId = params.get('client');
  const preselected = useQuery({
    queryKey: clientKeys.detail(clientId ?? ''),
    queryFn: () => clientApi.get(clientId ?? ''),
    enabled: Boolean(clientId) && can({ allOf: [Permissions.CLIENT_READ] }),
  });

  const mutation = useMutation({
    mutationFn: (request: DossierRequest) => dossierApi.create(request),
    meta: { silentError: true, successMessage: 'Dossier créé.' },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: dossierKeys.all });
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
    },
  });

  if (preselected.isLoading) return <LoadingState />;
  const client = preselected.data?.status === 'ACTIVE' ? preselected.data : null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title="Nouveau dossier"
        description="Le dossier est créé en brouillon ; ouvrez-le ensuite pour démarrer son traitement."
      />
      <DossierForm
        initialClient={client}
        submitLabel="Créer le dossier"
        cancelTo={clientId ? `${paths.clients}/${clientId}?onglet=dossiers` : paths.dossiers}
        onSubmit={async (values) => {
          const dossier = await mutation.mutateAsync(toDossierRequest(values));
          navigate(dossierPath(dossier.id), { replace: true });
        }}
      />
    </div>
  );
}
