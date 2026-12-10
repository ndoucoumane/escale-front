import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/common/page-header';
import { clientPath, paths } from '@/app/router/paths';
import { clientApi, clientKeys, type ClientRequest } from '../api';
import { toClientRequest } from '../client-schema';
import { ClientForm } from '../components/client-form';

export default function ClientCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (request: ClientRequest) => clientApi.create(request),
    meta: { silentError: true, successMessage: 'Client créé.' },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: clientKeys.all }),
  });

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title="Nouveau client"
        description="Le client est actif dès sa création ; ajoutez ensuite ses contacts."
      />
      <ClientForm
        submitLabel="Créer le client"
        cancelTo={paths.clients}
        onSubmit={async (values) => {
          const client = await mutation.mutateAsync(toClientRequest(values));
          navigate(clientPath(client.id), { replace: true });
        }}
      />
    </div>
  );
}
