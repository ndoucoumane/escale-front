import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/common/page-header';
import { ErrorState } from '@/components/feedback/error-state';
import { LoadingState } from '@/components/feedback/loading-state';
import { clientPath } from '@/app/router/paths';
import { clientApi, clientKeys } from '../api';
import { toClientRequest, type ClientFormValues } from '../client-schema';
import { ClientForm } from '../components/client-form';

export default function ClientEditPage() {
  const { clientId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const client = useQuery({ queryKey: clientKeys.detail(clientId), queryFn: () => clientApi.get(clientId) });

  const mutation = useMutation({
    mutationFn: ({ values, version }: { values: ClientFormValues; version: number }) =>
      clientApi.update(clientId, { ...toClientRequest(values), version }),
    meta: { silentError: true, successMessage: 'Client enregistré.' },
    onSuccess: (updated) => {
      queryClient.setQueryData(clientKeys.detail(clientId), updated);
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
    },
  });

  if (client.error) return <ErrorState error={client.error} onRetry={() => void client.refetch()} />;
  if (!client.data) return <LoadingState />;
  const current = client.data;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title={`Modifier ${current.companyName}`}
        description={<span className="font-mono">{current.code}</span>}
      />
      {/* La version dans la clé remonte le formulaire avec les données rechargées après un conflit. */}
      <ClientForm
        key={current.version}
        client={current}
        submitLabel="Enregistrer"
        cancelTo={clientPath(clientId)}
        onSubmit={async (values) => {
          await mutation.mutateAsync({ values, version: current.version });
          navigate(clientPath(clientId));
        }}
        onReload={() => void client.refetch()}
      />
    </div>
  );
}
