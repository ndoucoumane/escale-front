import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/common/page-header';
import { ErrorState } from '@/components/feedback/error-state';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { LoadingState } from '@/components/feedback/loading-state';
import { dossierPath } from '@/app/router/paths';
import { dossierApi, dossierKeys } from '../api';
import { DossierForm } from '../components/dossier-form';
import { toDossierUpdateRequest, type DossierFormValues } from '../dossier-schema';

export default function DossierEditPage() {
  const { dossierId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const dossier = useQuery({
    queryKey: dossierKeys.detail(dossierId),
    queryFn: () => dossierApi.get(dossierId),
  });

  const mutation = useMutation({
    mutationFn: ({ values, version }: { values: DossierFormValues; version: number }) =>
      dossierApi.update(dossierId, toDossierUpdateRequest(values, version)),
    meta: { silentError: true, successMessage: 'Dossier enregistré.' },
    onSuccess: (updated) => {
      queryClient.setQueryData(dossierKeys.detail(dossierId), updated);
      void queryClient.invalidateQueries({ queryKey: dossierKeys.all });
    },
  });

  if (dossier.error) return <ErrorState error={dossier.error} onRetry={() => void dossier.refetch()} />;
  if (!dossier.data) return <LoadingState />;
  const current = dossier.data;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader title={`Modifier ${current.dossierNumber}`} description={current.subject} />
      {current.editable ? (
        // La version dans la clé remonte le formulaire avec les données rechargées après un conflit.
        <DossierForm
          key={current.version}
          dossier={current}
          submitLabel="Enregistrer"
          cancelTo={dossierPath(dossierId)}
          onSubmit={async (values) => {
            await mutation.mutateAsync({ values, version: current.version });
            navigate(dossierPath(dossierId));
          }}
          onReload={() => void dossier.refetch()}
        />
      ) : (
        <InlineAlert tone="info">
          Ce dossier est clôturé, annulé ou archivé : il n'est plus modifiable.
        </InlineAlert>
      )}
    </div>
  );
}
