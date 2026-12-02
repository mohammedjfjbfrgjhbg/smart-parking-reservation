# Contrat de l'API REST — Smart Parking

- **Base locale** : `http://localhost:5000/api`
- **Base production** : `https://<projet-backend>.vercel.app/api`
- **Format** : JSON, `Content-Type: application/json`
- **Authentification** : `Authorization: Bearer <JWT>`

---

## 1. Enveloppes de réponse

### Succès

```json
{
  "success": true,
  "message": "Réservation confirmée.",
  "data": { }
}
```

`message` est optionnel. Pour la liste admin paginée des réservations, la réponse est :

```json
{
  "success": true,
  "items": [],
  "pagination": { "total": 0, "page": 1, "limit": 50, "pages": 1 }
}
```

### Erreur

```json
{
  "success": false,
  "message": "Cette place est déjà réservée pour ce créneau.",
  "code": "SLOT_ALREADY_BOOKED"
}
```

Avec d'éventuels détails de validation :

```json
{
  "success": false,
  "message": "Validation échouée.",
  "code": "VALIDATION_ERROR",
  "details": [{ "field": "email", "message": "L'adresse email est invalide." }]
}
```

### Codes d'erreur principaux

| Code | HTTP | Signification |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Corps ou query invalide (Zod / Mongoose). |
| `INVALID_ID` | 400 | Identifiant MongoDB mal formé. |
| `INVALID_JSON` | 400 | JSON illisible. |
| `SLOT_REQUIRED` | 400 | Ni `date + startTime`, ni `startAt`. |
| `INVALID_DATE` / `INVALID_TIME` | 400 | Format de date/heure incorrect. |
| `SLOT_NOT_ALIGNED` | 400 | Minutes/secondes non nulles. |
| `SLOT_IN_PAST` | 400 | Créneau déjà commencé. |
| `OUTSIDE_OPENING_HOURS` | 400 | Créneau hors horaires du parking. |
| `UNAUTHORIZED` | 401 | Token absent ou utilisateur supprimé. |
| `INVALID_TOKEN` / `TOKEN_EXPIRED` | 401 | JWT invalide ou expiré. |
| `INVALID_CREDENTIALS` | 401 | Email ou mot de passe incorrect. |
| `INVALID_PASSWORD` | 401 | Mot de passe actuel incorrect (profil). |
| `FORBIDDEN` | 403 | Rôle insuffisant (admin requis). |
| `CORS_NOT_ALLOWED` | 403 | Origine non autorisée. |
| `PARKING_NOT_FOUND` / `SPOT_NOT_FOUND` / `RESERVATION_NOT_FOUND` | 404 | Ressource absente. |
| `NOT_FOUND` | 404 | Route inconnue. |
| `EMAIL_ALREADY_EXISTS` | 409 | Email déjà utilisé. |
| `SPOT_NUMBER_EXISTS` | 409 | Numéro de place déjà présent dans ce parking. |
| `SPOT_INACTIVE` / `PARKING_INACTIVE` | 409 | Ressource désactivée. |
| `SLOT_ALREADY_BOOKED` | 409 | Place déjà confirmée sur ce créneau. |
| `ALREADY_CANCELLED` | 409 | Réservation déjà annulée. |
| `ALREADY_COMPLETED` | 409 | Réservation terminée, non annulable. |
| `SLOT_STARTED` | 409 | Créneau commencé, annulation impossible. |
| `NO_SLOT_AVAILABLE` | 409 | Aucun créneau réservable dans les prochains jours. |
| `RATE_LIMITED` | 429 | Trop de requêtes. |
| `INTERNAL_ERROR` | 500 | Erreur serveur (message masqué en production). |

---

## 2. Santé

### `GET /health`

Public. Indique l'état de la connexion MongoDB.

```json
{
  "success": true,
  "data": {
    "status": "connected",
    "database": "smart_parking",
    "uptime": 42.1,
    "timestamp": "2026-12-02T16:00:00.000Z"
  }
}
```

`503` si la base n'est pas connectée.

---

## 3. Authentification

### `POST /auth/register`

Public. Crée un compte **utilisateur** (le rôle est forcé à `user`).

```json
{
  "name": "Nadia El Fassi",
  "email": "nadia@example.com",
  "password": "MotDePasse123"
}
```

`201` :

```json
{
  "success": true,
  "message": "Compte créé avec succès.",
  "data": {
    "token": "<JWT>",
    "user": { "id": "...", "name": "Nadia El Fassi", "email": "nadia@example.com", "role": "user", "createdAt": "..." }
  }
}
```

Erreurs : `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`.

### `POST /auth/login`

Public.

```json
{ "email": "yassine@smartparking.demo", "password": "Demo1234!" }
```

`200` : même enveloppe que l'inscription (`token` + `user`).

Erreurs : `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED`.

### `GET /auth/me`

Authentifié. Retourne `{ success, data: { user } }`.

---

## 4. Profil

### `GET /profile/me`

Authentifié. Retourne le profil public.

### `PUT /profile/me`

Authentifié. Champs optionnels :

| Champ | Règle |
|---|---|
| `name` | 2–60 caractères. |
| `currentPassword` | Requis si `newPassword` est fourni. |
| `newPassword` | 8–100 caractères. |

```json
{ "name": "Nadia E. F.", "currentPassword": "MotDePasse123", "newPassword": "NouveauMotDePasse456" }
```

`200` : `{ success, message: "Profil mis à jour.", data: { user } }`.

Erreurs : `401 INVALID_PASSWORD`, `400 VALIDATION_ERROR`.

---

## 5. Parkings

### `GET /parkings`

Public (token optionnel). Retourne un **tableau**.

| Query | Description |
|---|---|
| `search` | Recherche insensible à la casse sur nom, ville, adresse. |
| `city` | Filtre exact insensible à la casse. |
| `includeInactive` | `true` réservé aux admins. |

Chaque parking contient les champs du modèle + :

```json
{
  "id": "...",
  "name": "Parking Centre Commercial",
  "city": "Casablanca",
  "address": "Boulevard de la Corniche, Ain Diab",
  "latitude": 33.5553,
  "longitude": -7.6937,
  "openingTime": "09:00",
  "closingTime": "23:00",
  "timezone": "Africa/Casablanca",
  "isActive": true,
  "totalSpots": 10,
  "activeSpots": 10,
  "reservedNow": 2,
  "availableNow": 8
}
```

`availableNow` reflète les réservations **confirmées en cours** à l'instant présent.

### `GET /parkings/:id`

Public. Détail + `totalSpots`, `activeSpots`. `404 PARKING_NOT_FOUND` si absent.

### `GET /parkings/:id/spots`

Public. Places triées par étage puis numéro.

```json
{
  "success": true,
  "data": {
    "parking": { "id": "...", "name": "Parking Gare", "isActive": true },
    "spots": [
      { "_id": "...", "parkingId": "...", "spotNumber": "A01", "floor": 1, "isActive": true }
    ]
  }
}
```

> Les objets `spots` de cette route utilisent `_id` (documents Mongoose), alors que la route `availability` expose `id`.

### `GET /parkings/:id/availability`

Public. Cœur de la réservation. Paramètres optionnels :

| Param | Exemple | Comportement |
|---|---|---|
| `date` + `startTime` | `2026-12-05&startTime=10:00` | Créneau explicite. Une heure passée renvoie `400 SLOT_IN_PAST` (pas de remplacement silencieux). |
| `date` seul | `2026-12-05` | Premier créneau encore libre de cette journée, sinon prochain créneau réservable. |
| `startAt` | `2026-12-05T09:00:00.000Z` | Début ISO ; converti dans le fuseau du parking. |
| **(aucun)** | — | Le serveur choisit le prochain créneau réellement réservable. |

Le serveur est **la source de vérité** pour l'heure courante et le fuseau : le navigateur peut avoir une base tzdata différente.

`200` :

```json
{
  "success": true,
  "data": {
    "parking": {
      "id": "...",
      "name": "Parking Centre Commercial",
      "city": "Casablanca",
      "address": "Boulevard de la Corniche, Ain Diab",
      "openingTime": "09:00",
      "closingTime": "23:00",
      "timezone": "Africa/Casablanca"
    },
    "date": "2026-12-02",
    "startTime": "18:00",
    "endTime": "19:00",
    "startAt": "2026-12-02T17:00:00.000Z",
    "endAt": "2026-12-02T18:00:00.000Z",
    "slots": [
      { "startTime": "09:00", "endTime": "10:00", "isPast": true },
      { "startTime": "18:00", "endTime": "19:00", "isPast": false }
    ],
    "totalSpots": 10,
    "activeSpots": 10,
    "availableSpots": 10,
    "reservedSpots": 0,
    "spots": [
      { "id": "...", "spotNumber": "A01", "floor": 1, "isActive": true, "status": "available" }
    ]
  }
}
```

`status` d'une place : `available`, `reserved`, `inactive`.

Erreurs : `404 PARKING_NOT_FOUND`, `409 PARKING_INACTIVE`, `400 SLOT_IN_PAST`, `400 OUTSIDE_OPENING_HOURS`, `400 INVALID_TIME`, `409 NO_SLOT_AVAILABLE`.

### `POST /parkings` — Admin

```json
{
  "name": "Parking Marina",
  "description": "Parking de démonstration près de la marina.",
  "address": "Boulevard de la Marina",
  "city": "Casablanca",
  "latitude": 33.608,
  "longitude": -7.632,
  "openingTime": "08:00",
  "closingTime": "22:00",
  "timezone": "Africa/Casablanca",
  "isActive": true
}
```

`201` : `{ success, message: "Parking créé.", data: { parking } }`.

### `PUT /parkings/:id` — Admin

Mise à jour **partielle** : seuls les champs envoyés sont modifiés (aucune valeur par défaut réappliquée).

### `DELETE /parkings/:id` — Admin

Désactivation logique : `isActive = false`. Les places et réservations restent en base.

---

## 6. Places

### `POST /parkings/:id/spots` — Admin

```json
{ "spotNumber": "C01", "floor": 3, "isActive": true }
```

`201`. `409 SPOT_NUMBER_EXISTS` si le numéro existe déjà dans ce parking.

### `PUT /spots/:id` — Admin

```json
{ "floor": 2, "isActive": false }
```

Mise à jour partielle.

### `DELETE /spots/:id` — Admin

Désactivation logique (`isActive = false`).

---

## 7. Réservations

### `POST /reservations`

Authentifié. Deux formats acceptés :

```json
{ "parkingSpotId": "65f...", "date": "2026-12-05", "startTime": "10:00" }
```

ou

```json
{ "parkingSpotId": "65f...", "startAt": "2026-12-05T09:00:00.000Z" }
```

Le créneau dure **exactement 60 minutes** ; `startTime` doit être une heure pleine.

`201` :

```json
{
  "success": true,
  "message": "Réservation confirmée.",
  "data": {
    "reservation": {
      "id": "...",
      "userId": "...",
      "user": { "id": "...", "name": "Yassine Bennani", "email": "yassine@smartparking.demo" },
      "parkingSpotId": "...",
      "spot": { "id": "...", "spotNumber": "A01", "floor": 1, "isActive": true },
      "parking": { "id": "...", "name": "Parking Centre Commercial", "city": "Casablanca", "address": "...", "openingTime": "09:00", "closingTime": "23:00", "timezone": "Africa/Casablanca" },
      "startAt": "2026-12-05T09:00:00.000Z",
      "endAt": "2026-12-05T10:00:00.000Z",
      "date": "2026-12-05",
      "startTime": "10:00",
      "endTime": "11:00",
      "status": "confirmed",
      "createdAt": "...",
      "canCancel": true
    }
  }
}
```

Erreurs notables : `409 SLOT_ALREADY_BOOKED`, `409 SPOT_INACTIVE`, `409 PARKING_INACTIVE`, `400 SLOT_IN_PAST`, `400 OUTSIDE_OPENING_HOURS`.

> **Concurrence** : l'index unique partiel `{ parkingSpotId, startAt }` avec `status: "confirmed"` garantit qu'une seule requête simultanée réussit. La seconde reçoit `409` (code `11000` traduit par le gestionnaire d'erreurs).

### `GET /reservations/me`

Authentifié. Retourne un **tableau** trié par début décroissant.

| Query | Description |
|---|---|
| `status` | `confirmed`, `cancelled`, `completed`. |
| `date` | Journée locale du parking (`YYYY-MM-DD`). |

Les réservations confirmées dont le créneau est terminé passent automatiquement à `completed` à chaque lecture.

### `GET /reservations` — Admin

Toutes les réservations, paginées.

| Query | Description |
|---|---|
| `status` | Filtre statut. |
| `parkingId` | Filtre par parking. |
| `spotId` | Filtre par place (combinable avec `parkingId`). |
| `date` | Journée locale. |
| `page` | Défaut `1`. |
| `limit` | Défaut `50`, max `100`. |

Réponse : `{ success, items, pagination }`.

### `PATCH /reservations/:id/cancel`

Authentifié. Autorisé au propriétaire ou à un admin.

`200` :

```json
{
  "success": true,
  "message": "Réservation annulée. Le créneau est de nouveau disponible.",
  "data": { "reservation": { "status": "cancelled", "canCancel": false } }
}
```

Erreurs : `403 FORBIDDEN` (autre utilisateur), `409 ALREADY_CANCELLED`, `409 ALREADY_COMPLETED`, `409 SLOT_STARTED`, `404 RESERVATION_NOT_FOUND`.

---

## 8. Statistiques — Admin

### `GET /statistics`

| Query | Description |
|---|---|
| `date` | Journée de référence (défaut : aujourd'hui à Casablanca). |
| `parkingId` | Restreint les calculs à un parking. |

`200` (extrait) :

```json
{
  "success": true,
  "data": {
    "period": { "date": "2026-12-02", "startAt": "...", "endAt": "..." },
    "totals": {
      "parkings": 4,
      "activeParkings": 4,
      "spots": 40,
      "activeSpots": 40,
      "users": 4,
      "reservations": 5,
      "activeReservations": 2,
      "todayReservations": 1
    },
    "occupancy": { "reservedSpots": 1, "availableSpots": 39, "totalSpots": 40, "rate": 2.5 },
    "perParking": [
      { "id": "...", "name": "Parking Gare", "city": "Casablanca", "isActive": true, "totalSpots": 10, "reservedSpots": 0, "availableSpots": 10, "rate": 0 }
    ],
    "daily": [
      { "date": "2026-11-26", "label": "jeu. 26 nov.", "reservations": 0 }
    ],
    "statusBreakdown": [
      { "status": "confirmed", "count": 3 },
      { "status": "cancelled", "count": 1 },
      { "status": "completed", "count": 1 }
    ],
    "recent": [
      { "id": "...", "user": "Yassine Bennani", "spot": "A01", "parking": "Parking Centre Commercial", "startAt": "...", "status": "confirmed" }
    ]
  }
}
```

`403 FORBIDDEN` pour un utilisateur non admin.

---

## 9. Exemples cURL

```bash
# Santé
curl http://localhost:5000/api/health

# Connexion
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"yassine@smartparking.demo","password":"Demo1234!"}'

# Liste des parkings
curl "http://localhost:5000/api/parkings?search=centre&city=Casablanca"

# Prochain créneau réservable
curl "http://localhost:5000/api/parkings/<parkingId>/availability"

# Créer une réservation
curl -X POST http://localhost:5000/api/reservations \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"parkingSpotId":"<spotId>","date":"2026-12-05","startTime":"10:00"}'

# Annuler
curl -X PATCH http://localhost:5000/api/reservations/<id>/cancel \
  -H "Authorization: Bearer <token>"

# Statistiques admin
curl http://localhost:5000/api/statistics \
  -H "Authorization: Bearer <adminToken>"
```

---

## 10. Rate limiting

| Périmètre | Limite |
|---|---|
| `/api/*` | 400 requêtes / 15 min / IP |
| `/api/auth/*` | 40 requêtes / 15 min / IP (les succès ne comptent pas) |

En cas de dépassement : `429 RATE_LIMITED`.
