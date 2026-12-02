# Guide de déploiement — Smart Parking

Ce document décrit le déploiement de :

1. la base **MongoDB Atlas** ;
2. l'**API Express** sur Vercel ;
3. le **frontend React/Vite** sur Vercel.

Le dépôt reste unique : `https://github.com/DHD-04/smart-parking-reservation`.

---

## 0. Prérequis

| Élément | Détail |
|---|---|
| Compte MongoDB Atlas | Cluster gratuit M0 suffisant pour la démonstration. |
| Compte Vercel | Un projet pour l'API, un pour le frontend. |
| Dépôt GitHub | `DHD-04/smart-parking-reservation`, branche `main`. |
| Node.js local | ≥ 20 (pour lancer le seed et les vérifications). |
| Vercel CLI (optionnel) | `npm i -g vercel` puis `vercel login`. |

---

## 1. MongoDB Atlas

### 1.1 Créer le cluster

1. Se connecter à [MongoDB Atlas](https://cloud.mongodb.com/).
2. **Create** → **M0 Free** → région proche (ex. `eu-west-3` / Paris).
3. Créer un utilisateur de base de données :
   - username : `smart-parking`
   - mot de passe : long et aléatoire (le noter, il ne sera plus affiché).
4. **Network Access** → **Add IP Address** :
   - pour une démonstration : `0.0.0.0/0` (toutes les IP) ;
   - en production réelle : restreindre aux IP autorisées (Vercel n'expose pas d'IP sortantes fixes sur le plan gratuit).
5. **Connect** → **Drivers** → copier l'URI :

```
mongodb+srv://smart-parking:<MOT_DE_PASSE>@<cluster>.mongodb.net/smart_parking?retryWrites=true&w=majority
```

> Le nom de base `smart_parking` doit apparaître dans l'URI (avant le `?`).
> Si le mot de passe contient des caractères spéciaux (`@`, `:`, `/`, `#`), l'encoder en URL.

### 1.2 Seed initial (depuis la machine locale)

Le seed est idempotent. Il crée les 4 parkings, 40 places, les comptes démo et l'admin défini par les variables d'environnement.

**PowerShell :**

```powershell
cd backend
$env:MONGODB_URI="mongodb+srv://smart-parking:MOT_DE_PASSE@cluster.mongodb.net/smart_parking?retryWrites=true&w=majority"
$env:JWT_SECRET="<secret-de-production-32-caracteres-minimum>"
$env:ADMIN_EMAIL="admin@smartparking.local"
$env:ADMIN_PASSWORD="<mot-de-passe-admin-fort>"
$env:DEMO_PASSWORD="Demo1234!"
npm run seed
```

**Bash / macOS / Linux :**

```bash
cd backend
MONGODB_URI="mongodb+srv://..." \
JWT_SECRET="..." \
ADMIN_EMAIL="admin@smartparking.local" \
ADMIN_PASSWORD="..." \
npm run seed
```

Vérifier dans Atlas (Database → Browse Collections) :

- `parkings` : 4 documents ;
- `parkingspots` : 40 documents ;
- `users` : 4 documents (1 admin + 3 démo) ;
- `reservations` : 3 documents.

> Le seed ne crée **jamais** d'admin sans `ADMIN_EMAIL` et `ADMIN_PASSWORD`. Aucun mot de passe n'est codé en dur pour l'admin.

### 1.3 Vérifier les index

Dans Atlas → Data Explorer → onglet **Indexes** de `reservations` :

- `uniq_confirmed_spot_slot` : `{ parkingSpotId: 1, startAt: 1 }`, `unique`, `partialFilterExpression: { status: "confirmed" }`.

Cet index est indispensable. En production, `autoIndex` est désactivé, mais `connectDB()` appelle explicitement `Model.init()` pour le créer au premier démarrage.

---

## 2. Déployer l'API sur Vercel

### 2.1 Créer le projet

1. [vercel.com/new](https://vercel.com/new) → **Import Git Repository**.
2. Sélectionner `DHD-04/smart-parking-reservation`.
3. **Project Name** : `smart-parking-api` (ou un nom unique).
4. **Root Directory** : `backend`.
5. **Framework Preset** : `Express` (détection automatique) ou `Other`.
6. **Build Command / Output Directory** : laisser vide (Vercel détecte l'export Express de `backend/index.js`).
7. Ne pas déployer tout de suite : ajouter les variables (étape 2.2).

> Le backend exporte `app` par défaut depuis `index.js`. En local, il démarre aussi un serveur HTTP ; sur Vercel (`VERCEL=1`), aucun `app.listen` n'est exécuté.

### 2.2 Variables d'environnement (Production)

| Variable | Valeur | Notes |
|---|---|---|
| `MONGODB_URI` | URI Atlas complète | Obligatoire. |
| `JWT_SECRET` | ≥ 32 caractères aléatoires | **Ne jamais réutiliser** le secret local. |
| `JWT_EXPIRES_IN` | `7d` | Optionnel. |
| `CLIENT_URL` | URL du frontend Vercel | Ajouter l'URL de production, puis les previews si besoin. |
| `NODE_ENV` | `production` | Active les contrôles de sécurité. |
| `ALLOW_VERCEL_PREVIEWS` | `true` | Autorise `*.vercel.app` (CORS). |

Générer un secret :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`ADMIN_EMAIL` / `ADMIN_PASSWORD` **ne sont pas nécessaires sur Vercel** : le seed est exécuté localement contre Atlas. Si vous préférez les garder, retirez-les après le seed.

### 2.3 Déployer

Cliquer **Deploy**, ou en CLI :

```bash
cd backend
vercel link
vercel env add MONGODB_URI production
vercel env add JWT_SECRET production
vercel env add CLIENT_URL production
vercel env add NODE_ENV production
vercel --prod
```

Copier l'URL de production, par exemple :

```
https://smart-parking-api.vercel.app
```

### 2.4 Vérifier l'API

```bash
curl https://smart-parking-api.vercel.app/api/health
```

Réponse attendue :

```json
{
  "success": true,
  "data": { "status": "connected", "database": "smart_parking", "uptime": 1.2 }
}
```

Puis :

```bash
curl https://smart-parking-api.vercel.app/api/parkings
```

Si `status` vaut `disconnected` ou si Vercel renvoie `500`, consulter **Deployments → Functions → Logs** et vérifier l'URI Atlas / l'allowlist IP.

---

## 3. Déployer le frontend sur Vercel

### 3.1 Créer le projet

1. **Add New → Project** → même dépôt GitHub.
2. **Project Name** : `smart-parking` (ou `smart-parking-app`).
3. **Root Directory** : `frontend`.
4. **Framework Preset** : `Vite` (détection automatique).
5. **Build Command** : `npm run build`.
6. **Output Directory** : `dist`.
7. Ajouter la variable :

| Variable | Valeur |
|---|---|
| `VITE_API_URL` | `https://smart-parking-api.vercel.app/api` |

> ⚠️ **Aucun secret backend dans les variables `VITE_*`.** Elles sont intégrées en clair dans le bundle JavaScript et donc publiques.

8. **Deploy**.

L'URL ressemble à :

```
https://smart-parking.vercel.app
```

Le fichier `frontend/vercel.json` réécrit les routes SPA vers `index.html`, ce qui permet d'ouvrir directement `/parkings`, `/reservations` ou `/admin` sans erreur 404.

### 3.2 Mettre à jour le CORS du backend

Retourner sur le projet `smart-parking-api` → **Settings → Environment Variables** :

```
CLIENT_URL=https://smart-parking.vercel.app
```

Si plusieurs origines (previews, domaine personnalisé), les séparer par des virgules :

```
CLIENT_URL=https://smart-parking.vercel.app,https://smart-parking-git-main-dhd-04.vercel.app
```

Puis **Redeploy** le backend pour prendre en compte la variable.

`ALLOW_VERCEL_PREVIEWS=true` autorise en plus tous les domaines `*.vercel.app` (utile pour les previews).

### 3.3 Vérifier le parcours complet

1. Ouvrir `https://smart-parking.vercel.app`.
2. Se connecter avec un compte démo.
3. Explorer les parkings → carte → fiche → réservation.
4. Vérifier que les données Atlas sont bien utilisées (les parkings seedés apparaissent).
5. Se déconnecter, se reconnecter avec l'admin, ouvrir `/admin`, vérifier les graphiques et les listes.
6. Vérifier le réseau du navigateur : les appels partent vers `https://smart-parking-api.vercel.app/api/...` et renvoient `200/201`.

---

## 4. Checklist de mise en production

- [ ] Cluster Atlas créé, utilisateur DB dédié, allowlist configurée.
- [ ] URI Atlas testée en local (`npm run seed`, `npm start`).
- [ ] Index `uniq_confirmed_spot_slot` visible dans Atlas.
- [ ] `JWT_SECRET` de production ≥ 32 caractères, différent du local.
- [ ] `NODE_ENV=production` sur Vercel.
- [ ] `CLIENT_URL` contient exactement l'URL frontend (sans slash final).
- [ ] `VITE_API_URL` pointe vers `/api` et ne contient aucun secret.
- [ ] `/api/health` renvoie `connected`.
- [ ] Connexion, réservation et annulation fonctionnent depuis l'URL publique.
- [ ] Routes `/admin` protégées : un utilisateur normal est redirigé.
- [ ] `ADMIN_PASSWORD` retiré des variables Vercel après le seed (si ajouté).
- [ ] Snapshots Atlas activés avant la soutenance.

---

## 5. Redéploiements

| Modification | Action |
|---|---|
| Code backend | Push sur `main` → redéploiement automatique du projet API. |
| Code frontend | Push sur `main` → redéploiement automatique du projet frontend. |
| Variable d'environnement | Modifier dans Vercel puis **Redeploy** (les variables ne sont pas relues à chaud). |
| Nouveau seed | Relancer `npm run seed` en local avec l'URI Atlas. |

Pour forcer un redéploiement sans changement de code :

```bash
cd backend && vercel --prod
cd frontend && vercel --prod
```

---

## 6. Dépannage

### `500` au démarrage / `MONGODB_URI est obligatoire en production`

La variable `MONGODB_URI` manque sur le projet Vercel, ou le projet a été déployé avant son ajout. Ajouter la variable puis redéployer.

### `JWT_SECRET doit contenir au moins 32 caractères en production`

Secret trop court. En générer un nouveau et redéployer : tous les tokens existants seront invalidés (les utilisateurs devront se reconnecter).

### `CORS_NOT_ALLOWED` dans la console du navigateur

`CLIENT_URL` ne correspond pas exactement à l'origine appelante (protocole + domaine, sans slash final). Corriger puis redéployer le backend.

### `503` sur `/api/health`

Atlas inaccessible :

- URI / mot de passe incorrects (caractères spéciaux non encodés) ;
- adresse IP non autorisée dans **Network Access** ;
- cluster en pause (M0 se met en veille après inactivité) : le réveiller depuis Atlas.

### Les parkings n'apparaissent pas

Le seed n'a pas été exécuté sur Atlas, ou le frontend pointe vers la mauvaise API. Vérifier `VITE_API_URL` et `GET /api/parkings` directement.

### `SLOT_IN_PAST` alors que l'heure semble correcte

Le serveur utilise le fuseau du parking (`Africa/Casablanca`). Les navigateurs peuvent embarquer une base tzdata différente ; c'est pourquoi l'API renvoie elle-même `date`, `startTime`, `endTime` et `slots`. Toujours se fier à ces valeurs.

### Fonction Vercel trop lourde

Le backend reste léger (Express, Mongoose). Éviter d'ajouter des dépendances de build inutiles ; la limite est de 250 Mo par Function.

### Les routes SPA renvoient 404

Vérifier que `frontend/vercel.json` est bien déployé et que le **Root Directory** est `frontend` (et non la racine du dépôt).

---

## 7. Sécurité post-déploiement

- Ne jamais committer `backend/.env` ni `frontend/.env`.
- Ne jamais préfixer un secret par `VITE_`.
- Utiliser un utilisateur MongoDB dédié avec le minimum de privilèges sur `smart_parking`.
- Restreindre l'allowlist Atlas autant que possible.
- Activer la protection contre les déploiements preview publics si le dépôt devient public.
- Surveiller les logs Vercel (`Functions → Logs`) après la soutenance.
