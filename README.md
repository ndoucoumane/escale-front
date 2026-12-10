# ESCALE — Frontend

Interface web d'ESCALE (Entreprise Sénégalaise de Conseil et Action Logistique) : transit, transport,
entreposage, consignation et fret. Consomme l'API REST `escale-backend`.

Audit du backend, correspondance endpoints ↔ écrans et plan des lots : [docs/AUDIT.md](docs/AUDIT.md).

## Stack

React 19 · TypeScript (strict) · Vite 7 · Tailwind CSS 4 · composants shadcn/ui (Radix) · TanStack Query ·
Axios · React Hook Form + Zod · Recharts · date-fns · Lucide · Vitest + Testing Library.

## Démarrage

Prérequis : Node ≥ 20.19 et le backend démarré (`make dev` dans `escale-backend`, port 8080).

```bash
npm install
cp .env.example .env.local   # facultatif : les valeurs par défaut conviennent en développement
npm run dev                  # http://localhost:5173
```

En développement, `/api` est relayé par le proxy Vite vers `API_PROXY_TARGET` : le navigateur ne voit qu'une
origine, le cookie de rafraîchissement (`SameSite=Strict`, `Path=/api/v1/auth`) est donc toujours transmis.

| Variable | Rôle | Défaut |
|---|---|---|
| `VITE_API_BASE_URL` | Base de l'API (préfixe `/api/v1` inclus), livrée au navigateur | `/api/v1` |
| `API_PROXY_TARGET` | Cible du proxy de développement (non exposée au navigateur) | `http://localhost:8080` |

En production, le frontend et l'API doivent partager le même site (ex. `app.escale.sn` / `api.escale.sn`).
Aucun secret ne doit être placé dans une variable `VITE_*`.

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Vérification TypeScript puis build de production (`dist/`) |
| `npm run typecheck` / `npm run lint` | Vérifications statiques |
| `npm test` | Tests unitaires et de composants |
| `npm run assets:logo` | Régénère les déclinaisons du logo à partir de `brand/logo_escale.jpg` |

En développement, `/design-system` présente la charte et tous les composants partagés (absent du build de production).

## Architecture

```text
src/
├── app/            router (chemins, erreurs de route), providers, layouts
├── assets/logos/   logo officiel détouré + emblème (générés, ne pas éditer)
├── components/
│   ├── ui/         primitives (Button, Input, Select, Dialog, Sheet, Tabs, Table, Badge…)
│   ├── common/     composants métier transverses (Logo, PageHeader, StatusBadge, StatCard, SearchInput)
│   ├── data-table/ pagination serveur
│   ├── forms/      FormField (libellé, aide, erreur, ARIA)
│   └── feedback/   états de chargement, vide, erreur, confirmation
├── features/       un dossier par domaine (auth, clients, transit, users) : types des DTO, constantes, API, écrans
├── hooks/          hooks génériques
├── lib/
│   ├── api/        client HTTP, jeton en mémoire, rafraîchissement sérialisé, erreurs RFC 9457
│   ├── format.ts   dates (fuseau Africa/Dakar), nombres, poids
│   └── query-client.ts  politique de cache, de réessai et notifications d'erreur
├── pages/          pages hors domaine (404, design system)
└── styles/         design tokens (Tailwind @theme)
```

### Principes

- **Jeton d'accès en mémoire uniquement** ; le jeton de rafraîchissement reste dans le cookie HttpOnly.
- Toute erreur d'API devient une `ApiError` (`status`, `code` = `errorCode` backend, `message` français,
  `fieldErrors`, `requestId`). L'interface réagit sur `code`, jamais sur le texte.
- Les permissions de `GET /auth/me` adaptent l'interface ; **le backend reste seul juge**.
- Aucune donnée fictive n'est présentée comme réelle ; une fonctionnalité non exposée par l'API n'a pas d'écran.
- Couleurs utilisées uniquement via les rôles sémantiques (`primary`, `muted`, `success`…) définis dans
  `src/styles/globals.css`.

## Identité visuelle

Le logo officiel (`brand/logo_escale.jpg`) n'est jamais redessiné : `npm run assets:logo` le rogne, convertit le
fond blanc en transparence et isole l'étoile pour la sidebar réduite et le favicon. Le fichier source fourni est
de faible résolution (565 × 350) : une version vectorielle (SVG / PDF) améliorerait la netteté sur écrans haute densité.
