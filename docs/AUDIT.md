# Audit et plan — frontend ESCALE

Réalisé le 10/12/2026 sur le backend `escale-transit/escale-backend` (LOT 1 à 6) et le dépôt `escale-front` (vide).

## 1. État des lieux technique

| Élément | Constat |
|---|---|
| Dépôt frontend | Vide (README seul) → projet créé : React 19, TypeScript strict, Vite 7, Tailwind 4, composants shadcn (Radix), TanStack Query, Axios, React Hook Form, Zod, Recharts, date-fns, Lucide. |
| Backend | Spring Boot 3.5, Java 21, PostgreSQL 16. Préfixe `/api/v1`. Swagger en profil `dev`. |
| Enveloppe de succès | `{ success, message, data, timestamp }` |
| Pagination | `data = { content, page (base 0), size, totalElements, totalPages, first, last }`, `?page&size(≤100)&sort=champ,dir` |
| Erreurs | RFC 9457 `application/problem+json` + `errorCode` stable + `errors[{field,message}]` + en-tête `X-Request-Id` |
| Requêtes | Champ JSON inconnu → `400 MALFORMED_REQUEST` : les formulaires n'envoient que les champs du DTO. |
| Concurrence | `version` obligatoire sur les modifications (`409 CONCURRENT_MODIFICATION`). |
| Dates | Instants ISO UTC ; dates `AAAA-MM-JJ` ; fuseau métier `Africa/Dakar`. |

### Authentification (contrat respecté par le frontend)

- `POST /auth/login` `{email, password}` → `{accessToken, tokenType, expiresIn, expiresAt}` ; jeton de rafraîchissement dans un cookie `HttpOnly; SameSite=Strict; Path=/api/v1/auth`.
- Jeton d'accès JWT de 15 min, gardé **en mémoire** côté frontend (jamais dans le stockage du navigateur).
- `401 TOKEN_EXPIRED` → `POST /auth/refresh` **sérialisé** (une seule requête partagée), puis rejeu ; `SESSION_REVOKED`, `INVALID_TOKEN`, `INVALID_REFRESH_TOKEN` → retour à la connexion.
- Restauration de session au rechargement : `POST /auth/refresh` (le cookie dure 7 jours, glissant).
- `GET /auth/me` → profil, rôles, **permissions effectives** (pilotent la navigation).
- `POST /auth/logout` (idempotent), `POST /auth/change-password`.
- Erreurs de connexion : `INVALID_CREDENTIALS` (indiscernable volontairement), `ACCOUNT_LOCKED` (5 échecs → 15 min).

## 2. Fonctionnalités backend disponibles

| Module | Disponible |
|---|---|
| Auth / session | ✅ complet |
| Utilisateurs | ✅ CRUD, activation, rôles, réinitialisation de mot de passe |
| Rôles / permissions | ✅ CRUD rôles, catalogue des permissions |
| Clients | ✅ CRUD (sans suppression), activation, contacts, dossiers du client |
| Dossiers de transit | ✅ recherche multicritère, création, modification, cycle de vie (`allowedTransitions`), archivage, historique, synthèse |
| Déclarations douanières | ✅ par dossier + recherche par numéro |
| Connaissements (BL) | ✅ par dossier + recherche par numéro |
| Conteneurs | ✅ rattachement (ISO 6346), recherche, fiche avec historique d'utilisation |
| Affectations | ✅ LEAD / SUPPORT, historique |

### Non exposé par l'API (aucun écran ne sera simulé)

| Besoin du cahier des charges | Situation | Endpoint à prévoir côté backend |
|---|---|---|
| Mot de passe oublié | ❌ absent | `POST /auth/password-reset-request` + `POST /auth/password-reset` (lien e-mail). En attendant : message « contactez votre administrateur ». |
| « Se souvenir de moi » | Non pertinent : la session dure toujours 7 jours via cookie | Option `rememberMe` sur `/auth/login` (durée du cookie) si souhaité. |
| KPI du dashboard | ⚠️ pas d'endpoint statistique | `GET /transit/dossiers/stats?from&to` (compte par statut, type, période). Provisoirement : comptages **exacts** via `totalElements` de recherches filtrées `size=1` (une requête par indicateur). |
| Évolution des dossiers par période | ⚠️ idem | même endpoint `stats` avec regroupement mensuel. Provisoire : une requête `createdFrom/createdTo` par mois. |
| Documents (fichiers) | ⚠️ pièces jointes des déclarations, BL et frais (migration V7 : PDF, PNG, JPEG, 10 Mo, 20 par élément) | Pas encore de GED transverse (catégories, documents du dossier ou du client). KPI « documents en attente » non affiché. |
| Activité récente globale | ⚠️ historique par dossier uniquement | `GET /audit/events` ou `GET /transit/history?limit=`. Provisoire : derniers dossiers modifiés (`sort=updatedAt,desc`). |
| Journal d'audit | ❌ | module `audit`. |
| Notifications | ❌ | module `notification`. |
| Recherche globale | ⚠️ partielle | Possible sur dossiers (numéro, déclaration, BL, conteneur) et clients (`q`). |
| Frais du dossier (Facture BAD, taxe de port, manutention, BSC, escorte, brigade…) | ✅ ajouté au backend (migration V6, `/transit/dossiers/{id}/fees`, `/transit/fees/{id}`) | Permission dédiée `TRANSIT_FEE_MANAGE` (agent, responsable, comptable). Totaux par devise dans `GET /summary` (`fees`). Onglet « Frais » livré au FRONT 8. |
| Circuit douane (vert, jaune, rouge) | ✅ ajouté au backend (`customsCircuit` sur la déclaration, migration V6) | Interdit sur un brouillon. Champ, colonne et détail livrés au FRONT 8. |
| Fournisseurs, finances, stocks, entrepôts | ❌ | modules à venir. Masqués dans la navigation. |
| Liste globale des conteneurs | ⚠️ recherche par numéro uniquement (`number` obligatoire) | `GET /transit/containers` paginé si une liste complète est souhaitée. |

## 3. Correspondance endpoints ↔ écrans

| Écran | Endpoints | Permission |
|---|---|---|
| Connexion | `POST /auth/login`, `/auth/refresh`, `GET /auth/me` | public |
| Profil / mot de passe | `GET /auth/me`, `POST /auth/change-password`, `/auth/logout` | authentifié |
| Vue d'ensemble | `GET /transit/dossiers?status=…&size=1` (comptages), `GET /clients?size=1`, `GET /transit/dossiers?sort=updatedAt,desc` | `TRANSIT_DOSSIER_READ`, `CLIENT_READ` |
| Dossiers — liste | `GET /transit/dossiers` (+ filtres, tri, pagination) | `TRANSIT_DOSSIER_READ` |
| Dossiers — création / modification | `POST /transit/dossiers`, `PUT /transit/dossiers/{id}`, `GET /clients?q=`, `GET /users?q=` | `…_CREATE`, `…_UPDATE` (+ `…_ASSIGN`) |
| Dossier — détail | `GET /{id}`, `/summary`, `/history`, `PATCH /status`, `PATCH /archive` | `…_READ`, `…_UPDATE`, `…_CLOSE`, `…_ARCHIVE` |
| Dossier — onglets | `/declarations`, `/bills-of-lading`, `/containers`, `/assignments?includeHistory=true` | `…_READ` / `…_UPDATE` / `…_ASSIGN` |
| Déclarations / BL / conteneurs (recherche transverse) | `GET /transit/declarations?number=`, `/bills-of-lading?number=`, `/containers/search?number=`, `/containers/{id}` | `TRANSIT_DOSSIER_READ` |
| Clients | `GET/POST/PUT /clients`, `PATCH activate/deactivate`, `/contacts`, `/clients/{id}/dossiers` | `CLIENT_*` |
| Utilisateurs | `/users…` | `USER_*` |
| Rôles et permissions | `/roles…`, `/permissions` | `ROLE_READ`, `ROLE_MANAGE` |

## 4. Plan d'exécution

Les lots suivent l'ordre du backend : un dossier exige un client existant et ses affectations exigent des utilisateurs.

| Lot | Contenu | État |
|---|---|---|
| FRONT 1 — Fondations | Projet, design tokens, composants, assets du logo, client API, erreurs, routage, tests | ✅ livré |
| FRONT 2 — Authentification | Page de connexion, `AuthProvider` (restauration via refresh, `/me`), routes protégées, garde de permissions, déconnexion, changement de mot de passe | ✅ livré |
| FRONT 3 — Layout et dashboard | Sidebar filtrée par permissions, header, fil d'Ariane, KPI (comptages réels), graphiques, derniers dossiers | ✅ livré (recherche globale livrée au FRONT 6) |
| FRONT 4 — Utilisateurs et rôles (backend LOT 2) | Utilisateurs : liste, création, modification, activation, rôles, réinitialisation du mot de passe. Rôles : liste, création, permissions | ✅ livré |
| FRONT 5 — Clients (backend LOT 3) | Liste, recherche, création / modification, activation, contacts, dossiers du client | ✅ livré |
| FRONT 6 — Dossiers de transit (backend LOT 4) | Liste, filtres, recherche globale, création / modification, détail, cycle de vie, historique, archivage | ✅ livré |
| FRONT 7 — Douane, BL, conteneurs, affectations (backend LOT 5) | Onglets du dossier, recherches transverses par numéro, fiche conteneur | ✅ livré |
| FRONT 8 — Frais, circuit douane, pièces jointes (évolutions backend V6, V7) | Onglet « Frais » (saisie, règlement, totaux par devise), circuit douane des déclarations, carte « Frais » de la synthèse, documents joints aux déclarations, BL et frais | ✅ livré |
| FRONT 9 — Finalisation (backend LOT 6) | Responsive, accessibilité, performance, parcours de bout en bout, documentation | à venir |
