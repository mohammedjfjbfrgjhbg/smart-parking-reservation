# Tests et procès-verbal d'exécution — Smart Parking

## 1. Résumé

| Suite | Outil | Résultat | Durée |
|---|---|---|---|
| Backend — 17 scénarios | `node:test` + Supertest | **17 / 17 réussis** | ~57,1 s |
| Frontend — contrat API | `node tests/smoke.mjs` (fetch) | **13 / 13 réussis** | ~2 s |
| UI — parcours navigateur | Chromium (OpenCode) | **OK** (voir §5) | manuel |

Dernière exécution : **2 décembre 2026**.

---

## 2. Backend — `npm test`

### Commande

```bash
cd backend
npm test
```

Sortie enregistrée :

```
✔ 01 — Inscription valide : rôle user imposé et JWT retourné (1815.6283ms)
✔ 02 — Connexion valide (3385.8639ms)
✔ 03 — Refus d’une connexion avec un mot de passe incorrect (4135.7086ms)
✔ 04 — Accès admin interdit à un utilisateur normal (3255.511ms)
✔ 05 — Création d’un parking par un administrateur (3315.1097ms)
✔ 06 — Réservation d’une place disponible (3373.9389ms)
✔ 07 — Refus d’une place déjà réservée sur le même créneau (3337.7409ms)
✔ 08 — Deux réservations simultanées : une seule réussit (index unique) (3368.4239ms)
✔ 09 — Deux créneaux différents sur la même place sont autorisés (3477.4684ms)
✔ 10 — Refus de réserver une place inactive (3242.8312ms)
✔ 11 — Refus d’une réservation dans le passé (3237.525ms)
✔ 12 — Refus d’une réservation hors des horaires d’ouverture (3447.5196ms)
✔ 13 — Annulation puis libération effective du créneau (3542.8333ms)
✔ 14 — Refus d’annuler une réservation appartenant à un autre utilisateur (3288.1057ms)
✔ 15 — Calcul correct du taux de réservation (3390.8823ms)
✔ 16 — Filtres parkings et réservations (3415.9372ms)
✔ 17 — Intégration frontend/backend : health, API et contrat JSON (3298.8561ms)

ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 57115.6462
```

### Détail des scénarios

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 01 | Inscription valide | `201`, rôle `user` imposé, JWT retourné | ✅ |
| 02 | Connexion valide | `200`, token + utilisateur | ✅ |
| 03 | Mauvais mot de passe | `401 INVALID_CREDENTIALS` | ✅ |
| 04 | Utilisateur normal sur route admin | `403 FORBIDDEN` | ✅ |
| 05 | Création d'un parking par admin | `201`, parking persisté | ✅ |
| 06 | Réservation d'une place libre | `201`, statut `confirmed` | ✅ |
| 07 | Même place, même créneau | `409 SLOT_ALREADY_BOOKED` | ✅ |
| 08 | **Deux requêtes simultanées** | Une seule réussit, l'autre `409`, 1 seul document | ✅ |
| 09 | Même place, créneaux différents | Les deux réservations acceptées | ✅ |
| 10 | Place inactive | `409 SPOT_INACTIVE` | ✅ |
| 11 | Créneau passé | `400 SLOT_IN_PAST` | ✅ |
| 12 | Hors horaires d'ouverture | `400 OUTSIDE_OPENING_HOURS` | ✅ |
| 13 | Annulation | `200`, statut `cancelled`, place de nouveau disponible | ✅ |
| 14 | Annulation par un autre utilisateur | `403 FORBIDDEN` | ✅ |
| 15 | Taux de réservation | Calcul exact (5 places, 2 réservées → 40 %) | ✅ |
| 16 | Filtres parkings et réservations | Résultats filtrés conformes | ✅ |
| 17 | Contrat JSON global | `/health`, listes, réservation, admin cohérents | ✅ |

### Ce que le scénario 08 prouve réellement

Deux `POST /api/reservations` sont envoyés en parallèle sur la même place et le même créneau. Le test vérifie :

- exactement une réponse `201` ;
- exactement une réponse `409` avec `SLOT_ALREADY_BOOKED` ;
- un seul document `confirmed` en base.

C'est l'index unique partiel MongoDB qui tranche, pas seulement la vérification applicative.

### Base de test

- Base : `mongodb://127.0.0.1:27017/smart_parking_test`
- `beforeEach` : `dropDatabase()` → chaque test part d'un état propre.
- Les tests utilisent `supertest(app)` sans ouvrir de port.

> ⚠️ Ne jamais exécuter ces tests contre une base de production ou Atlas : ils suppriment la base ciblée.

### Prérequis

```bash
# MongoDB local doit écouter sur 127.0.0.1:27017
# Aucun seed n'est nécessaire : les tests créent leurs propres données.
```

---

## 3. Frontend — `npm run test:smoke`

### Commande

```bash
# Terminal 1
cd backend
npm start

# Terminal 2 (base seedée)
cd frontend
npm run test:smoke
```

### Sortie enregistrée

```
✔ GET /health → 200 connected
✔ POST /auth/login (compte démo) → 200 + JWT
✔ GET /parkings → liste non vide
✔ Contrat parking (id, totalSpots, availableNow)
✔ GET /availability → 200 + grille de places
✔ Au moins une place libre pour le créneau
✔ POST /reservations → 201 confirmée
✔ Double réservation → 409 SLOT_ALREADY_BOOKED
✔ PATCH /reservations/:id/cancel → 200 annulée
✔ Créneau libéré après annulation
✔ GET /reservations/me → tableau
✔ Connexion admin (identifiants du backend) → 200
✔ GET /statistics sans rôle admin → 403

13 réussi(s), 0 échec(s)
```

Ce script valide le **contrat réel** consommé par l'interface : noms de champs, enveloppes, codes HTTP et codes métier.

Les identifiants admin ne sont **pas codés en dur** : le script lit `SMOKE_ADMIN_EMAIL` / `SMOKE_ADMIN_PASSWORD`, ou à défaut `backend/.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`). Si aucun identifiant n'est disponible, la vérification admin est ignorée avec un message explicite.

Variables optionnelles :

```bash
SMOKE_API_URL=http://localhost:5000/api npm run test:smoke
```

---

## 4. Collection Postman

Fichiers :

- `postman/smart-parking.postman_collection.json`
- `postman/local.postman_environment.json`

Les requêtes incluent des scripts de test (`pm.test`) pour :

- `201` à l'inscription et à la réservation ;
- `200` à la connexion ;
- `409 SLOT_ALREADY_BOOKED` sur le doublon ;
- `403` sur les routes admin avec un token utilisateur ;
- présence du token et de l'identifiant de parking dans l'environnement.

Lancer dans l'ordre : **Auth → Login démo**, **Auth → Login admin**, puis les dossiers Parkings / Réservations / Admin.

---

## 5. Vérifications UI effectuées (Chromium)

Après build Vite et démarrage du backend, les parcours suivants ont été exécutés dans un navigateur réel :

| Vérification | Résultat |
|---|---|
| Accueil public, titre et mise en page desktop | ✅ |
| `/login` : formulaire, champs requis, connexion démo | ✅ |
| Redirection vers `/app` et affichage du prénom | ✅ |
| `/parkings` : liste, recherche, cartes | ✅ |
| `/map` : conteneur Leaflet, tuiles OpenStreetMap (17 tuiles chargées) | ✅ |
| `/reservations` : cartes, onglets, statuts | ✅ |
| `/profile` : formulaire et statistiques | ✅ |
| Fiche parking, bouton « Choisir mon créneau » | ✅ |
| `/parkings/:id/book` : date, créneaux, grille de 10 places | ✅ |
| Réservation réelle → redirection `/confirmation/:id` | ✅ |
| Affichage de la date locale correcte (`02 déc. 2026`) malgré une base tzdata navigateur différente | ✅ |
| Annulation depuis « Mes réservations » + toast de succès | ✅ |
| Place de nouveau `available` après annulation (API) | ✅ |
| Connexion admin → `/admin` | ✅ |
| Tableau de bord : 5 graphiques Recharts rendus, aucun message console | ✅ |
| `/admin/parkings` : liste + modale « Nouveau parking » | ✅ |
| `/admin/spots` : sélecteur parking, 10 places, étages | ✅ |
| `/admin/reservations` : filtres, pagination, 5 réservations | ✅ |
| Absence de débordement horizontal sur les pages testées | ✅ |
| Console navigateur : aucune erreur sur les parcours ci-dessus | ✅ |

### Bug corrigé pendant cette phase

Le navigateur (Chromium) et Node.js n'embarquaient pas la même base tzdata pour `Africa/Casablanca` : une date calendaire `2026-12-02` s'affichait `01 déc. 2026`, et l'heure de début pouvait être calculée une heure trop tôt.

Corrections :

1. l'API renvoie désormais le **prochain créneau réservable**, `date`, `startTime`, `endTime` et la liste `slots` calculés côté serveur ;
2. `GET /availability` sans paramètre est autorisé, et le frontend synchronise son formulaire sur la réponse ;
3. `formatDate('YYYY-MM-DD')` traite les dates calendaires **sans conversion de fuseau** ;
4. un créneau explicite déjà passé renvoie `400 SLOT_IN_PAST` au lieu d'être remplacé silencieusement.

---

## 6. Rejouer l'ensemble

```bash
# 1. Tests backend
cd backend && npm test

# 2. API locale
npm start

# 3. Dans un autre terminal : seed + smoke frontend
cd ../backend && npm run seed
cd ../frontend && npm run test:smoke

# 4. Build de production
npm run build
```

Critères d'acceptation :

- `17/17` tests backend ;
- `13/13` vérifications de fumée ;
- build sans erreur ;
- parcours réservation + annulation fonctionnel depuis l'interface.
