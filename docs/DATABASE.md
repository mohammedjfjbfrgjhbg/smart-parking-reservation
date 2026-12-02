# Modèle de données — Smart Parking

Base MongoDB : `smart_parking` (développement) / `smart_parking` sur MongoDB Atlas (production).
Tests : `smart_parking_test`.

Quatre collections Mongoose, toutes horodatées (`createdAt`, `updatedAt`).

```
User 1 ──── n Reservation n ──── 1 ParkingSpot n ──── 1 Parking
```

- Un **utilisateur** peut avoir plusieurs réservations.
- Une **réservation** référence exactement une place et un utilisateur.
- Une **place** appartient à un parking ; son numéro est unique dans ce parking.
- Un **parking** regroupe plusieurs places.

Aucune suppression physique n'est exposée par l'API : parkings et places sont **désactivés** (`isActive = false`) afin de préserver l'historique.

---

## 1. `users`

| Champ | Type | Contraintes |
|---|---|---|
| `_id` | ObjectId | Clé primaire. |
| `name` | String | Requis, 2–60 caractères, trim. |
| `email` | String | Requis, unique, minuscules, format email, index. |
| `password` | String | Requis, 8–100 caractères, `select: false`, haché bcrypt (12 rounds) par `pre('save')`. |
| `role` | String | `user` ou `admin`, défaut `user`. |
| `createdAt` / `updatedAt` | Date | Automatiques. |

### Index

| Index | Rôle |
|---|---|
| `{ email: 1 }` unique | Un compte par adresse email. |

### Règles

- Le mot de passe n'est **jamais** sérialisé : `toPublicJSON()` renvoie `id`, `name`, `email`, `role`, `createdAt`.
- À l'inscription, le contrôleur impose `role: 'user'` ; un client ne peut pas s'auto-promouvoir.
- La comparaison utilise `bcrypt.compare` (`comparePassword`).
- L'admin initial est créé uniquement par le seed à partir de `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

### Exemple

```json
{
  "_id": "65f1c0...",
  "name": "Yassine Bennani",
  "email": "yassine@smartparking.demo",
  "role": "user",
  "createdAt": "2026-11-30T10:00:00.000Z",
  "updatedAt": "2026-11-30T10:00:00.000Z"
}
```

---

## 2. `parkings`

| Champ | Type | Contraintes |
|---|---|---|
| `_id` | ObjectId | Clé primaire. |
| `name` | String | Requis, 2–120 caractères, trim. |
| `description` | String | 0–1000 caractères, défaut `""`. |
| `address` | String | Requis, ≤ 200 caractères. |
| `city` | String | Requis, ≤ 80 caractères. |
| `latitude` | Number | Requis, −90 à 90. |
| `longitude` | Number | Requis, −180 à 180. |
| `openingTime` | String | `HH:mm`, défaut `08:00`. |
| `closingTime` | String | `HH:mm`, défaut `20:00`. |
| `timezone` | String | Fuseau IANA valide, défaut `Africa/Casablanca`. |
| `isActive` | Boolean | Défaut `true`. |
| `createdAt` / `updatedAt` | Date | Automatiques. |

### Index

| Index | Rôle |
|---|---|
| `{ city: 1 }` | Filtre par ville. |
| `{ isActive: 1, city: 1 }` | Liste des parkings actifs par ville. |
| `{ name: 1 }` | Tri / recherche. |
| `{ name: "text", city: "text", address: "text" }` | Recherche plein texte (complément de la recherche regex). |

### Règles

- Les créneaux sont calculés dans le fuseau `timezone` du parking.
- `closingTime <= openingTime` est interprété comme une fermeture après minuit (`24:00`).
- Un parking inactif est masqué de la liste publique et refuse les nouvelles réservations (`409 PARKING_INACTIVE`).
- La mise à jour est partielle : les schémas Zod de `PUT` n'appliquent **aucune valeur par défaut**.

---

## 3. `parkingspots`

| Champ | Type | Contraintes |
|---|---|---|
| `_id` | ObjectId | Clé primaire. |
| `parkingId` | ObjectId → `parkings` | Requis, index. |
| `spotNumber` | String | Requis, 1–20, trim, uppercase (`A01`). |
| `floor` | Number | Entier, −5 à 20, défaut `1`. |
| `isActive` | Boolean | Défaut `true`. |
| `createdAt` / `updatedAt` | Date | Automatiques. |

### Index

| Index | Rôle |
|---|---|
| `{ parkingId: 1, spotNumber: 1 }` **unique** | Pas deux fois `A01` dans le même parking. |
| `{ parkingId: 1, isActive: 1 }` | Places actives d'un parking. |

### Règles

- Une place inactive n'apparaît jamais comme disponible (`status: "inactive"`) et refuse les réservations (`409 SPOT_INACTIVE`).
- La désactivation est logique ; les réservations passées restent lisibles.
- Le seed crée 10 places par parking : `A01–A06` (étage 1) et `B01–B04` (étage 2).

---

## 4. `reservations`

| Champ | Type | Contraintes |
|---|---|---|
| `_id` | ObjectId | Clé primaire. |
| `userId` | ObjectId → `users` | Requis, index. |
| `parkingSpotId` | ObjectId → `parkingspots` | Requis, index. |
| `startAt` | Date | Requis (UTC). |
| `endAt` | Date | Requis, strictement > `startAt`, exactement +60 min. |
| `status` | String | `confirmed`, `cancelled` ou `completed`, défaut `confirmed`, index. |
| `createdAt` / `updatedAt` | Date | Automatiques. |

### Index

| Index | Rôle |
|---|---|
| `{ parkingSpotId: 1, startAt: 1 }` **unique partiel** `status: "confirmed"` — `uniq_confirmed_spot_slot` | **Garantie anti-double-réservation.** Les documents annulés/terminés sont exclus du filtre partiel. |
| `{ userId: 1, startAt: -1 }` | « Mes réservations », tri chronologique. |
| `{ status: 1, startAt: 1 }` | Statistiques et balayage des créneaux terminés. |
| `{ parkingSpotId: 1, status: 1, startAt: 1 }` | Détection de conflit et disponibilité. |

### Définition de l'index critique

```js
reservationSchema.index(
  { parkingSpotId: 1, startAt: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'confirmed' },
    name: 'uniq_confirmed_spot_slot',
  },
);
```

### Pourquoi un index partiel ?

- Deux réservations **confirmées** ne peuvent pas partager la même place et le même début d'heure.
- Une réservation **annulée** libère immédiatement le créneau : elle est hors du filtre `status: "confirmed"`.
- Une réservation **terminée** n'empêche pas l'historique ni une nouvelle réservation sur un autre jour.
- L'unicité est garantie **atomiquement par MongoDB**, même si deux requêtes arrivent au même instant. La pré-vérification applicative sert uniquement à produire un message clair ; l'index reste la sécurité décisive.

### Validation applicative avant insertion

1. La place existe et est active.
2. Le parking existe et est actif.
3. Le créneau respecte le format, l'heure pleine et la durée d'une heure.
4. Le créneau n'est pas dans le passé.
5. Le créneau est compris dans les horaires d'ouverture.
6. Aucune réservation confirmée ne chevauche `[startAt, endAt)`.
7. Insertion ; en cas de code `11000`, retour `409 SLOT_ALREADY_BOOKED`.

### Cycle de vie

```
confirmed ──(annulation avant le créneau)──> cancelled
confirmed ──(endAt <= maintenant)──────────> completed
```

`completed` est appliqué paresseusement par `syncCompletedReservations()` à chaque lecture des réservations ou des statistiques. Aucun cron n'est nécessaire.

### Calcul des dates locales

- Stockage : `startAt` / `endAt` en **UTC**.
- Sérialisation : `date`, `startTime`, `endTime` sont recalculés dans le fuseau du parking via Luxon (`formatLocalSlot`).
- L'API expose aussi ces champs locaux pour éviter toute conversion côté navigateur.

### Exemple

```json
{
  "_id": "65f2ab...",
  "userId": "65f1c0...",
  "parkingSpotId": "65f1d1...",
  "startAt": "2026-12-05T09:00:00.000Z",
  "endAt": "2026-12-05T10:00:00.000Z",
  "status": "confirmed",
  "createdAt": "2026-12-02T16:15:34.055Z",
  "updatedAt": "2026-12-02T16:15:34.055Z"
}
```

Sérialisé pour le client :

```json
{
  "id": "65f2ab...",
  "date": "2026-12-05",
  "startTime": "10:00",
  "endTime": "11:00",
  "status": "confirmed",
  "canCancel": true
}
```

---

## 5. Volumétrie du seed

| Collection | Quantité |
|---|---|
| `parkings` | 4 (Casablanca) |
| `parkingspots` | 40 (10 par parking) |
| `users` | 1 admin (si env définis) + 3 démo |
| `reservations` | 3 illustratives |

Le seed est **idempotent** :

- parkings et places : `findOneAndUpdate(..., { upsert: true })` ;
- utilisateurs démo : `$setOnInsert` (le mot de passe existant n'est pas écrasé) ;
- réservations : vérification d'existence avant insertion ;
- admin : créé si absent, sinon son rôle est confirmé.

---

## 6. Intégrité et exploitation

- **Pas de transactions multi-documents** : l'intégrité critique repose sur l'index unique partiel.
- **Suppression logique** : aucune route ne supprime physiquement un parking ou une place.
- **Index** : Mongoose crée les index au démarrage (`autoIndex`). En production, vérifier leur présence avec `db.reservations.getIndexes()` après le premier déploiement.
- **Sauvegardes Atlas** : activer les snapshots avant la démonstration.
- **Fuseau** : les serveurs Vercel sont en UTC ; tous les calculs métier passent explicitement par `Africa/Casablanca` ou par le fuseau du parking.
