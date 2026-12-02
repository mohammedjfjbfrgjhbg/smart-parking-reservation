# 🅿️ SMART PARKING — Système intelligent de réservation de places

Application full-stack de réservation de places de parking, réalisée dans le cadre d'un projet universitaire. Les utilisateurs consultent les parkings de Casablanca, voient les places libres en temps réel, réservent un créneau d'une heure et gèrent leurs réservations. Les administrateurs disposent d'un back-office complet (parkings, places, réservations, statistiques).

> **Démo** : React + Vite · Node.js + Express · MongoDB · JWT · Leaflet · Recharts
>
> **État du projet** : fonctionnalités terminées, **17/17 tests backend** et **13/13 vérifications de fumée frontend** au vert.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Démarrage rapide](#démarrage-rapide)
- [Variables d'environnement](#variables-denvironnement)
- [Comptes de démonstration](#comptes-de-démonstration)
- [Scripts disponibles](#scripts-disponibles)
- [Tests](#tests)
- [API REST](#api-rest)
- [Sécurité](#sécurité)
- [Déploiement](#déploiement)
- [Documentation](#documentation)

---

## Fonctionnalités

### Côté utilisateur

- **Accueil public** premium en mode sombre, présentation du service.
- **Inscription / connexion** avec JWT et mots de passe hachés (bcrypt).
- **Explorer les parkings** : recherche, filtre par ville, disponibilité en direct.
- **Carte interactive** (Leaflet / OpenStreetMap) avec marqueurs et liens vers les parkings.
- **Fiche parking** : adresse, horaires, coordonnées, places par étage, disponibilité.
- **Réservation en 3 étapes** : date/heure → place sur plan → confirmation.
- **Créneaux fixes d'une heure**, calculés dans le fuseau `Africa/Casablanca` côté serveur.
- **Place grid interactive** : places libres, réservées et inactives.
- **Confirmation** avec référence, récapitulatif et impression.
- **Mes réservations** : filtres (actives, terminées, annulées) et annulation.
- **Profil** : modification du nom et du mot de passe.
- **Tableau de bord utilisateur** : prochaine réservation, activité, disponibilités.
- **UI responsive** : barre latérale sur desktop, navigation basse sur mobile.

### Côté administrateur

- **Tableau de bord** : totaux, taux d'occupation, réservations du jour, graphiques Recharts (7 jours, occupation par parking, répartition des statuts).
- **Gestion des parkings** : création, modification, désactivation logique (historique conservé).
- **Gestion des places** : création, modification, activation/désactivation par parking.
- **Gestion des réservations** : consultation, filtres, pagination, annulation.
- Toutes les routes d'administration sont **protégées côté serveur** (`requireAuth` + `requireAdmin`).

### Règles métier garanties par le serveur

| Règle | Implémentation |
|---|---|
| Créneaux d'exactement 1 heure | `resolveSlot` + validation Mongoose `pre('validate')` |
| Pas de réservation dans le passé | `assertNotInPast` |
| Respect des horaires d'ouverture | `assertSlotWithinOpeningHours` |
| Une place = un créneau confirmé | Index unique partiel MongoDB `uniq_confirmed_spot_slot` |
| Double réservation concurrente | Index atomique → `409 SLOT_ALREADY_BOOKED` |
| Rôle utilisateur non modifiable à l'inscription | `role: 'user'` forcé côté contrôleur |
| Annulation réservée au propriétaire ou admin | `cancelReservation` |

---

## Stack technique

| Couche | Technologies |
|---|---|
| Frontend | React 18, Vite 6, React Router 6, Tailwind CSS 3, Lucide React, Axios, Luxon |
| Cartographie | Leaflet 1.9, React Leaflet 4, OpenStreetMap |
| Graphiques | Recharts 2 |
| Backend | Node.js ≥ 20, Express 4, Mongoose 8, Zod, Luxon |
| Base de données | MongoDB (local en développement, MongoDB Atlas en production) |
| Authentification | JWT (`jsonwebtoken`), bcrypt (12 rounds) |
| Sécurité | Helmet, CORS allowlist, rate limiting, `express-mongo-sanitize` |
| Tests | `node:test`, Supertest, script de fumée HTTP |
| Déploiement | Vercel (2 projets : API + frontend) |

---

## Architecture

```
smart-parking-reservation/
├── backend/
│   ├── index.js              # Entrée universelle : export Vercel + serveur local
│   ├── app.js                # Express : CORS, Helmet, limites, routes, erreurs
│   ├── config/               # env.js, db.js (connexion paresseuse et cache)
│   ├── models/               # User, Parking, ParkingSpot, Reservation
│   ├── validators/           # Schémas Zod (création / mise à jour partielle)
│   ├── middlewares/          # auth, validate, erreurs centralisées
│   ├── services/             # Logique métier (parkings, réservations, stats)
│   ├── controllers/          # Contrôleurs HTTP
│   ├── routes/               # Routeurs Express
│   ├── utils/                # time.js (Luxon), pagination, AppError…
│   ├── seed/seed.js          # Données de démo idempotentes
│   └── tests/api.test.js     # 17 scénarios d'intégration
├── frontend/
│   ├── src/
│   │   ├── pages/            # 12 pages utilisateur + 4 pages admin
│   │   ├── layouts/          # Public, Auth, App (user), Admin
│   │   ├── components/       # UI commune, parking (grid, map, card)
│   │   ├── context/          # AuthContext, ToastContext
│   │   ├── services/         # Couche Axios
│   │   ├── hooks/            # useDocumentTitle
│   │   └── utils/            # format, cn
│   ├── tests/smoke.mjs       # Vérifications frontend → backend réel
│   └── vercel.json           # Rewrite SPA
├── docs/                     # API, base de données, déploiement, démo, tests
└── postman/                  # Collection + environnement Postman
```

### Flux d'une réservation

1. Le client appelle `GET /api/parkings/:id/availability` (sans paramètre au premier chargement).
2. Le serveur choisit le **prochain créneau réellement réservable** dans le fuseau du parking et renvoie la grille des places.
3. L'utilisateur choisit une place, puis `POST /api/reservations`.
4. Le serveur revalide place active, parking actif, créneau, horaires, passé, conflit.
5. L'index unique partiel tranche atomiquement en cas de course : une seule requête obtient `201`, l'autre `409`.
6. En cas d'annulation, le statut passe à `cancelled` : l'index partiel ne bloque plus le créneau, qui redevient disponible.

---

## Démarrage rapide

### Prérequis

- Node.js **≥ 20**
- npm **≥ 10**
- MongoDB local (`mongodb://127.0.0.1:27017`) **ou** une URI MongoDB Atlas

### 1. Cloner le dépôt

```bash
git clone https://github.com/DHD-04/smart-parking-reservation.git
cd smart-parking-reservation
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
# Éditer .env : MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed
npm run dev
```

L'API écoute sur `http://localhost:5000` (santé : `GET /api/health`).

### 3. Frontend

```bash
cd ../frontend
npm install
cp .env.example .env
# VITE_API_URL=http://localhost:5000/api
npm run dev
```

Le frontend est servi sur `http://localhost:5173`.

### 4. Vérifier

```bash
curl http://localhost:5000/api/health
```

---

## Variables d'environnement

### `backend/.env`

| Variable | Obligatoire | Description |
|---|---|---|
| `MONGODB_URI` | Oui en production | URI MongoDB / Atlas, base `smart_parking`. |
| `JWT_SECRET` | Oui en production | ≥ 32 caractères. Générer : `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN` | Non | Durée du token (défaut `7d`). |
| `CLIENT_URL` | Recommandé | Origine(s) frontend autorisée(s), séparées par des virgules. |
| `PORT` | Non | Port local (défaut `5000`). |
| `NODE_ENV` | Non | `development` / `production` / `test`. |
| `ADMIN_EMAIL` | Pour le seed | Email de l'administrateur initial. |
| `ADMIN_PASSWORD` | Pour le seed | Mot de passe admin (≥ 8 caractères), jamais commité. |
| `DEMO_PASSWORD` | Non | Mot de passe des comptes de démonstration (défaut `Demo1234!`). |
| `ALLOW_VERCEL_PREVIEWS` | Non | Autoriser les domaines `*.vercel.app` (défaut `true`). |

### `frontend/.env`

| Variable | Description |
|---|---|
| `VITE_API_URL` | URL publique de l'API, ex. `https://smart-parking-api.vercel.app/api`. **Aucun secret ici** : tout ce qui est préfixé `VITE_` est exposé au navigateur. |

---

## Comptes de démonstration

Créés par `npm run seed` **uniquement après avoir défini** `ADMIN_EMAIL` et `ADMIN_PASSWORD` :

| Rôle | Email | Mot de passe |
|---|---|---|
| Administrateur | valeur de `ADMIN_EMAIL` | valeur de `ADMIN_PASSWORD` |
| Utilisateur démo | `yassine@smartparking.demo` | `Demo1234!` (ou `DEMO_PASSWORD`) |
| Utilisateur démo | `salma@smartparking.demo` | idem |
| Utilisateur démo | `omar@smartparking.demo` | idem |

> Le seed est **idempotent** : il peut être relancé sans créer de doublons. Il refuse de créer un admin si `ADMIN_EMAIL`/`ADMIN_PASSWORD` sont absents ou trop faibles.

Données créées : 4 parkings à Casablanca, 10 places par parking (40 places), 3 réservations illustratives.

---

## Scripts disponibles

### Backend

| Commande | Description |
|---|---|
| `npm run dev` | Démarre l'API avec Nodemon. |
| `npm start` | Démarre l'API en mode production local. |
| `npm run seed` | Insère/met à jour les données de démonstration. |
| `npm test` | Lance les 17 scénarios d'intégration (base `smart_parking_test`). |
| `npm run test:watch` | Tests en mode watch. |

### Frontend

| Commande | Description |
|---|---|
| `npm run dev` | Serveur Vite (`http://localhost:5173`). |
| `npm run build` | Build de production dans `dist/`. |
| `npm run preview` | Prévisualise le build. |
| `npm run test:smoke` | Vérifie le contrat réel frontend → backend (backend démarré et base seedée requis). |

> ⚠️ `npm test` **supprime la base `smart_parking_test`** avant chaque test. Ne jamais pointer les tests vers une base de production.

---

## Tests

### Résultats enregistrés

- **Backend** : `17/17` scénarios réussis (~57,1 s), via `npm test`.
- **Frontend / contrat API** : `13/13` vérifications réussies, via `npm run test:smoke`.

Les scénarios couvrent : inscription, connexion, refus de mot de passe, contrôle de rôle, CRUD parking, réservation, double réservation, course concurrente, créneaux distincts, place inactive, passé, horaires, annulation, propriété, taux d'occupation, filtres, contrat JSON.

Détail complet : [`docs/TESTS.md`](docs/TESTS.md).

---

## API REST

Base locale : `http://localhost:5000/api`

| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/health` | Public | État de l'API et de la base. |
| `POST` | `/auth/register` | Public | Inscription (rôle `user`). |
| `POST` | `/auth/login` | Public | Connexion, retourne un JWT. |
| `GET` | `/auth/me` | Authentifié | Utilisateur courant. |
| `GET` | `/profile/me` | Authentifié | Profil. |
| `PUT` | `/profile/me` | Authentifié | Nom / mot de passe. |
| `GET` | `/parkings` | Public | Liste + recherche + disponibilité actuelle. |
| `GET` | `/parkings/:id` | Public | Détail d'un parking. |
| `GET` | `/parkings/:id/availability` | Public | Grille des places pour un créneau (ou prochain créneau). |
| `GET` | `/parkings/:id/spots` | Public | Places du parking. |
| `POST` | `/parkings` | Admin | Créer un parking. |
| `PUT` | `/parkings/:id` | Admin | Modifier un parking. |
| `DELETE` | `/parkings/:id` | Admin | Désactiver un parking. |
| `POST` | `/parkings/:id/spots` | Admin | Créer une place. |
| `PUT` | `/spots/:id` | Admin | Modifier une place. |
| `DELETE` | `/spots/:id` | Admin | Désactiver une place. |
| `POST` | `/reservations` | Authentifié | Créer une réservation. |
| `GET` | `/reservations/me` | Authentifié | Mes réservations. |
| `GET` | `/reservations` | Admin | Toutes les réservations (pagination). |
| `PATCH` | `/reservations/:id/cancel` | Propriétaire / Admin | Annuler. |
| `GET` | `/statistics` | Admin | Statistiques et séries pour les graphiques. |

Réponses : `{ "success": true, "data": ... }`. Erreurs : `{ "success": false, "message": "...", "code": "..." }`.

Détail des paramètres, corps et codes d'erreur : [`docs/API.md`](docs/API.md).

### Collection Postman

Importer :

- `postman/smart-parking.postman_collection.json`
- `postman/local.postman_environment.json`

Puis lancer **Auth → Login**, qui enregistre automatiquement `token` et `adminToken` dans l'environnement.

---

## Sécurité

- Mots de passe hachés avec **bcrypt** (12 rounds), jamais renvoyés dans les réponses.
- **JWT** signé, expiration configurable, vérification du rôle à chaque route sensible.
- **Validation Zod** de toutes les entrées (corps et query), y compris les mises à jour partielles.
- **Index unique partiel** MongoDB : garantie atomique anti-double-réservation.
- **Helmet**, **CORS allowlist**, **rate limiting** (400 req/15 min global, 40/15 min sur l'authentification).
- Protection contre l'injection d'opérateurs Mongo (`express-mongo-sanitize`).
- Erreurs centralisées, messages 500 masqués en production.
- Désactivation logique des parkings/places : l'historique reste intact.
- `.env` ignoré par Git ; l'admin n'est jamais codé en dur.

---

## Déploiement

Deux projets Vercel :

1. **Backend** (`backend/`) : export Express par défaut depuis `index.js`, détecté et exécuté par Vercel comme une Function unique.
2. **Frontend** (`frontend/`) : build Vite statique + rewrite SPA vers `index.html`.

Variables Vercel :

- Backend : `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `NODE_ENV=production`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (uniquement au moment du seed).
- Frontend : `VITE_API_URL` (URL publique de l'API, aucun secret).

Guide pas à pas : [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## Documentation

| Fichier | Contenu |
|---|---|
| [`docs/API.md`](docs/API.md) | Contrat REST complet, exemples, erreurs. |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Modèles, relations, index, intégrité. |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Atlas, Vercel, CORS, seed production. |
| [`docs/DEMO.md`](docs/DEMO.md) | Scénario de démonstration orale (5–8 min). |
| [`docs/TESTS.md`](docs/TESTS.md) | 17 scénarios, résultats, procédure de rejeu. |

---

## Limites connues / perspectives

- Paiement volontairement absent (projet de démonstration).
- Pas d'e-mails transactionnels ni de notifications push.
- Annulation libre jusqu'au début du créneau ; pas encore de règle de remboursement.
- Les places ne sont pas attribuées automatiquement : l'utilisateur choisit sa place.
- Le rate limiting est en mémoire — pour un déploiement multi-instances, prévoir Redis.

---

**Auteur** : Doha Hanine Daoudi — projet universitaire 2026.
