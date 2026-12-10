import { Link } from 'react-router';
import { KeyRound } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCurrentUser } from '@/features/auth/auth-context';
import { formatDateTime } from '@/lib/format';
import { paths } from '@/app/router/paths';

/** Accueil provisoire (profil de l'utilisateur) : remplacé par le tableau de bord au lot FRONT 3. */
export default function HomePage() {
  const user = useCurrentUser();

  const details = [
    { label: 'Nom complet', value: `${user.firstName} ${user.lastName}` },
    { label: 'Adresse e-mail', value: user.email },
    { label: 'Téléphone', value: user.phone ?? '—' },
    { label: 'Dernière connexion', value: user.lastLoginAt ? formatDateTime(user.lastLoginAt) : '—' },
    {
      label: 'Mot de passe modifié le',
      value: user.passwordChangedAt ? formatDateTime(user.passwordChangedAt) : '—',
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader title={`Bonjour, ${user.firstName}`} description="Bienvenue dans votre espace ESCALE." />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Mon profil</CardTitle>
            <CardDescription>Informations de votre compte utilisateur.</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to={paths.changePassword}>
              <KeyRound />
              Changer le mot de passe
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 border-t border-border pt-4 sm:grid-cols-2">
            {details.map((item) => (
              <div key={item.label}>
                <dt className="text-xs text-muted-foreground">{item.label}</dt>
                <dd className="mt-0.5 text-sm font-medium break-words">{item.value}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Rôles</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {user.roles.length > 0 ? (
                  user.roles.map((role) => (
                    <Badge key={role.code} tone="brand">
                      {role.name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">Aucun rôle attribué</span>
                )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
